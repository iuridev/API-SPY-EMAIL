import imap, { ImapSimpleOptions } from 'imap-simple';
import { simpleParser } from 'mailparser';
import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const API_URL = 'http://localhost:3000/api/track';
const processedEmails = new Set<string>(); 

// Variáveis de controle
let monthsBack = 0; 
const MAX_MONTHS_HISTORY = 12;
const BATCH_SIZE = 50; 

function getImapConfig(): ImapSimpleOptions {
    const user = process.env.EMAIL_USER;
    const password = process.env.EMAIL_PASSWORD?.replace(/\s/g, '');

    if (!user || !password) {
        console.error('❌ ERRO: Falta EMAIL_USER ou EMAIL_PASSWORD no .env');
        process.exit(1);
    }

    return {
        imap: {
            user,
            password,
            host: process.env.IMAP_HOST || 'imap.gmail.com',
            port: 993,
            tls: true,
            authTimeout: 20000,
            tlsOptions: { rejectUnauthorized: false }
        }
    };
}

// NOVA FUNÇÃO AUXILIAR: Busca mensagens diretamente por UID (Bypassing search)
// Isso resolve o problema de retornar apenas 1 e-mail por lote
function fetchMessages(connection: any, uids: number[]): Promise<any[]> {
    return new Promise((resolve, reject) => {
        if (uids.length === 0) return resolve([]);

        // Usa a função .fetch() nativa do node-imap (acessível via connection.imap)
        const fetch = connection.imap.fetch(uids, {
            bodies: [''], // Traz o corpo completo
            markSeen: false,
            struct: true
        });

        const results: any[] = [];

        fetch.on('message', (msg: any) => {
            const item: any = { parts: [], attributes: {} };
            
            msg.on('attributes', (attrs: any) => {
                item.attributes = attrs;
            });
            
            msg.on('body', (stream: any, info: any) => {
                let buffer = '';
                stream.on('data', (chunk: any) => buffer += chunk.toString('utf8'));
                stream.once('end', () => {
                    item.parts.push({ which: info.which, body: buffer });
                });
            });

            msg.once('end', () => {
                results.push(item);
            });
        });

        fetch.once('error', (err: any) => reject(err));
        fetch.once('end', () => resolve(results));
    });
}

function getAllBoxPaths(boxes: any, parentPath: string = ''): string[] {
    let paths: string[] = [];
    for (const key in boxes) {
        const box = boxes[key];
        const delimiter = box.delimiter || '/';
        const fullPath = parentPath ? `${parentPath}${delimiter}${key}` : key;
        paths.push(fullPath);
        if (box.children) paths = paths.concat(getAllBoxPaths(box.children, fullPath));
    }
    return paths;
}

function getAddressText(address: any): string {
    if (!address) return '';
    if (Array.isArray(address)) return address.map((a: any) => a.text).join(', ');
    return address.text || '';
}

async function fetchEmails() {
    let config;
    try { config = getImapConfig(); } catch (e) { return; }

    let connection: any;

    try {
        const endDate = new Date();
        const startDate = new Date();
        let modo = "";

        if (monthsBack < MAX_MONTHS_HISTORY) {
            endDate.setDate(endDate.getDate() - (monthsBack * 30));
            startDate.setDate(startDate.getDate() - ((monthsBack + 1) * 30));
            modo = `🕒 RECUPERANDO HISTÓRICO: Mês ${monthsBack + 1} de ${MAX_MONTHS_HISTORY} (${startDate.toLocaleDateString()} a ${endDate.toLocaleDateString()})`;
        } else {
            startDate.setDate(startDate.getDate() - 2); 
            modo = `👀 MONITORAMENTO: Verificando e-mails recentes...`;
        }

        console.log(`\n[${new Date().toLocaleTimeString()}] ${modo}`);

        connection = await imap.connect(config);

        const allBoxes = await connection.getBoxes();
        const allPaths = getAllBoxPaths(allBoxes);
        
        const sentFolder = allPaths.find(p => 
            p.toLowerCase().match(/(sent|enviados|itens enviados)/)
        );

        const foldersToCheck = [{ name: 'INBOX', type: 'received' }];
        if (sentFolder && sentFolder !== 'INBOX') {
            foldersToCheck.push({ name: sentFolder, type: 'sent' });
        }

        for (const folder of foldersToCheck) {
            try {
                await connection.openBox(folder.name);
                
                const searchCriteria = [
                    ['SINCE', startDate],
                    ['BEFORE', endDate]
                ];
                
                if (monthsBack >= MAX_MONTHS_HISTORY) searchCriteria.pop(); 

                // 1. Busca APENAS os IDs primeiro (Rápido)
                const allUIDs = await connection.search(searchCriteria, { bodies: ['HEADER.FIELDS (MESSAGE-ID)'] });
                const newUIDs = allUIDs.filter((msg: any) => !processedEmails.has(String(msg.attributes.uid) + folder.type));

                if (newUIDs.length > 0) {
                    console.log(`   📂 Pasta "${folder.name}" (${folder.type}): Encontrados ${newUIDs.length} e-mails novos.`);
                    
                    // 2. Processa em Lotes de 50
                    for (let i = 0; i < newUIDs.length; i += BATCH_SIZE) {
                        const chunk = newUIDs.slice(i, i + BATCH_SIZE);
                        const uidsToFetch = chunk.map((msg: any) => msg.attributes.uid);
                        
                        process.stdout.write(`      ⬇️ Baixando lote ${i} a ${i + chunk.length}... `);
                        
                        // CORREÇÃO: Usa a função fetchMessages direta em vez de search
                        const messages = await fetchMessages(connection, uidsToFetch);
                        
                        console.log(`Recebidos: ${messages.length}/${chunk.length}`);

                        let sucessos = 0;
                        let falhas = 0;

                        for (const item of messages) {
                            const uid = String(item.attributes.uid);
                            try {
                                const all = item.parts.find((part: any) => part.which === '');
                                if (!all) throw new Error("Corpo vazio");

                                const idHeader = "Imap-Id: "+uid+"\r\n";
                                const parsed = await simpleParser(idHeader + all.body);

                                const sender = folder.type === 'sent' ? config.imap.user : (getAddressText(parsed.from) || 'Desconhecido');
                                const recipient = folder.type === 'sent' ? (getAddressText(parsed.to) || 'Vários') : config.imap.user;

                                await axios.post(API_URL, {
                                    sender: sender,
                                    recipient: recipient,
                                    subject: parsed.subject || '(Sem Assunto)',
                                    bodySnippet: parsed.text?.substring(0, 500) || '',
                                    direction: folder.type,
                                    timestamp: parsed.date || new Date()
                                });
                                
                                processedEmails.add(uid + folder.type);
                                sucessos++;
                            } catch (e: any) {
                                falhas++;
                            }
                        }
                        console.log(`      ✅ Processados: ${sucessos} | ❌ Falhas: ${falhas}`);
                        
                        if (global.gc) global.gc();
                    }
                }
            } catch (err: any) {
                console.log(`   ⚠️ Pulei pasta ${folder.name}: ${err.message}`);
            }
        }

        if (monthsBack < MAX_MONTHS_HISTORY) monthsBack++;

    } catch (error: any) {
        console.error('❌ ERRO CRÍTICO:', error.message);
    } finally {
        if (connection) {
            try { connection.end(); } catch(e){}
        }
    }
}

async function runLoop() {
    while (true) {
        await fetchEmails();
        console.log('💤 Aguardando 20 segundos para o próximo ciclo...');
        await new Promise(resolve => setTimeout(resolve, 20000));
    }
}

runLoop();