import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

dotenv.config();

// --- CONFIGURAÇÃO SUPABASE ---
// Certifique-se de ter SUPABASE_URL e SUPABASE_KEY no seu ficheiro .env
const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(cors());

// --- LÓGICA DE CLASSIFICAÇÃO (A mesma de antes) ---
const classifyEmailContent = (subject: string, body: string = ''): string => {
  const text = `${subject} ${body}`.toLowerCase();
  const keywords: Record<string, string[]> = {
    'Financeiro': ['fatura', 'pagamento', 'boleto', 'nota fiscal', 'comprovante', 'recibo', 'banco', 'pix', 'transferência', 'cobrança', 'vencimento', 'nf-e', 'valores', 'custo', 'gastos'],
    'Suporte Técnico': ['erro', 'bug', 'falha', 'problema', 'ajuda', 'suporte', 'não funciona', 'travou', 'acesso', 'login', 'senha', 'sistema', 'chamado', 'ticket', 'offline', 'lento', 'indisponível'],
    'Vendas/Comercial': ['proposta', 'orçamento', 'desconto', 'cotação', 'pedido', 'compra', 'venda', 'cliente', 'contrato', 'parceria', 'comercial', 'preço', 'serviço', 'interesse', 'negócio'],
    'RH/Vagas': ['currículo', 'vaga', 'entrevista', 'contratação', 'admissão', 'demissão', 'férias', 'holerite', 'rh', 'recursos humanos', 'candidato', 'processo seletivo', 'benefícios'],
    'Marketing': ['newsletter', 'novidade', 'lançamento', 'webinar', 'convite', 'promoção', 'oferta', 'marketing', 'divulgação', 'post', 'rede social', 'evento', 'brinde'],
    'Agenda/Reunião': ['reunião', 'invite', 'agenda', 'call', 'daily', 'sprint', 'meet', 'zoom', 'teams', 'horário', 'agendar', 'confirmação', 'convite:', 'remarcada'],
    'Segurança': ['alerta', 'aviso', 'segurança', 'bloqueio', 'suspeita', 'código de verificação', 'autenticação', 'senha', 'fraude', 'phishing'],
    'Projetos/Tarefas': ['projeto', 'tarefa', 'prazo', 'entrega', 'relatório', 'status', 'cronograma', 'update', 'homologação', 'deploy', 'task', 'jira', 'trello'],
    'Notificações Auto': ['não responda', 'no-reply', 'automático', 'confirmação de cadastro', 'bem-vindo', 'verify']
  };

  for (const [category, words] of Object.entries(keywords)) {
    if (words.some(word => text.includes(word))) return category;
  }
  return 'Geral/Outros';
};

// --- ENDPOINTS ---

app.get('/', (req, res) => {
  res.json({ message: 'Email Analytics API (Supabase Version)' });
});

// 1. REGISTRAR E-MAIL (INCREMENTA CONTADOR NO BANCO)
app.post('/api/track', async (req: Request, res: Response) => {
  try {
    const { sender, recipient, subject, bodySnippet, direction, timestamp } = req.body;

    if (!direction) return res.status(400).json({ error: 'Faltam dados' });

    // 1. Classifica
    const category = classifyEmailContent(subject, bodySnippet);

    // 2. Define a chave do mês (Ex: "2025-04")
    const dateObj = timestamp ? new Date(timestamp) : new Date();
    const monthKey = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;

    // 3. Atualiza o banco de dados (Upsert: Cria ou Incrementa)
    // Primeiro verificamos se já existe um registro para esse Mês + Categoria + Direção
    const { data: existing, error: fetchError } = await supabase
      .from('email_analytics')
      .select('*')
      .eq('month_key', monthKey)
      .eq('category', category)
      .eq('direction', direction)
      .single();

    if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 significa "não encontrado", o que é ok
       console.error("Erro Supabase Fetch:", fetchError);
    }

    if (existing) {
      // Se existe, soma +1
      await supabase
        .from('email_analytics')
        .update({ count: existing.count + 1 })
        .eq('id', existing.id);
    } else {
      // Se não existe, cria com contagem 1
      await supabase
        .from('email_analytics')
        .insert([{ 
            month_key: monthKey, 
            category, 
            direction, 
            count: 1 
        }]);
    }

    console.log(`[DB SAVE] ${monthKey} | ${category} | ${direction} (+1)`);
    return res.status(201).json({ success: true, category });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Erro interno' });
  }
});

// 2. ESTATÍSTICAS GERAIS (Total de toda a tabela)
app.get('/api/stats/general', async (req, res) => {
  const { data, error } = await supabase.from('email_analytics').select('*');

  if (error) return res.status(500).json({ error: error.message });

  let total = 0;
  let sent = 0;
  let received = 0;

  data.forEach((row: any) => {
    total += row.count;
    if (row.direction === 'sent') sent += row.count;
    else received += row.count;
  });

  res.json({ total, breakdown: { sent, received } });
});

// 3. RANKING (Agrupado por categoria)
app.get('/api/stats/ranking', async (req, res) => {
  const { data, error } = await supabase.from('email_analytics').select('*');

  if (error) return res.status(500).json({ error: error.message });

  const categoryMap: Record<string, number> = {};

  data.forEach((row: any) => {
    categoryMap[row.category] = (categoryMap[row.category] || 0) + row.count;
  });

  const ranking = Object.entries(categoryMap)
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  res.json({ topCategories: ranking });
});

// 4. HISTÓRICO (Para o gráfico)
app.get('/api/stats/history', async (req, res) => {
  // Busca tudo (em produção real, usaríamos um filtro 'gte' para pegar só os ultimos 12 meses)
  const { data, error } = await supabase.from('email_analytics').select('*');

  if (error) return res.status(500).json({ error: error.message });

  const historyMap: Record<string, { sent: number, received: number }> = {};

  // Agrupa dados brutos por mês
  data.forEach((row: any) => {
    if (!historyMap[row.month_key]) {
      historyMap[row.month_key] = { sent: 0, received: 0 };
    }
    if (row.direction === 'sent') historyMap[row.month_key].sent += row.count;
    else historyMap[row.month_key].received += row.count;
  });

  // Formata para o gráfico (Array ordenado)
  const historyArray = Object.entries(historyMap)
    .map(([monthKey, stats]) => {
        const [year, month] = monthKey.split('-');
        // Converte "2025-04" para "abr. 2025"
        const date = new Date(parseInt(year), parseInt(month) - 1, 1);
        return {
            month: date.toLocaleString('pt-BR', { month: 'short', year: 'numeric' }),
            key: monthKey, // usado para ordenação
            sent: stats.sent,
            received: stats.received
        };
    })
    .sort((a, b) => a.key.localeCompare(b.key)); // Ordena por data

  // Pega apenas os últimos 12 (caso tenha mais no banco)
  res.json(historyArray.slice(-12));
});

app.listen(PORT, () => {
  console.log(`🚀 API Supabase rodando em http://localhost:${PORT}`);
});