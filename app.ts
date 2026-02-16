import express, { Request, Response } from 'express';
import cors from 'cors';

/**
 * ==============================================================================
 * CONFIGURAÇÃO E TIPAGEM
 * ==============================================================================
 */

// Interface para o objeto de E-mail que a API vai receber
interface EmailPayload {
  id?: string;
  sender: string;
  recipient: string;
  subject: string;
  bodySnippet?: string; // Um trecho do corpo para ajudar na classificação
  direction: 'sent' | 'received';
  timestamp?: Date;
}

// Interface para o objeto armazenado (já classificado)
interface ProcessedEmail extends EmailPayload {
  category: string; // Ex: 'Financeiro', 'Suporte', 'Marketing'
  processedAt: Date;
}

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(cors());

/**
 * ==============================================================================
 * SIMULAÇÃO DE BANCO DE DADOS (IN-MEMORY)
 * Nota: Em produção, substituir por PostgreSQL, MongoDB ou Firebase.
 * ==============================================================================
 */
const emailDatabase: ProcessedEmail[] = [];

/**
 * ==============================================================================
 * LÓGICA DE NEGÓCIO & CLASSIFICAÇÃO (CORE DA SUA API)
 * ==============================================================================
 */

// Simula uma IA ou algoritmo de classificação de texto
const classifyEmailContent = (subject: string, body: string = ''): string => {
  const text = `${subject} ${body}`.toLowerCase();

  if (text.includes('fatura') || text.includes('pagamento') || text.includes('nota fiscal')) return 'Financeiro';
  if (text.includes('erro') || text.includes('bug') || text.includes('ajuda') || text.includes('não funciona')) return 'Suporte Técnico';
  if (text.includes('proposta') || text.includes('orçamento') || text.includes('desconto')) return 'Vendas';
  if (text.includes('reunião') || text.includes('invite') || text.includes('agenda')) return 'Agenda/Reunião';
  
  return 'Geral/Outros';
};

/**
 * ==============================================================================
 * ENDPOINTS (ROTAS)
 * ==============================================================================
 */

// Rota Raiz
app.get('/', (req: Request, res: Response) => {
  res.json({
    message: 'Bem-vindo à Email Analytics API',
    endpoints: [
      { method: 'POST', path: '/api/track', description: 'Registra um novo e-mail' },
      { method: 'GET', path: '/api/stats/general', description: 'Estatísticas gerais de volume' },
      { method: 'GET', path: '/api/stats/ranking', description: 'Ranking de assuntos e categorias' }
    ]
  });
});

/**
 * 1. Endpoint para TRACKING (Registrar e-mail)
 * Este é o endpoint que os devs vão chamar quando o sistema deles enviar/receber um e-mail.
 */
app.post('/api/track', (req: Request, res: Response) => {
  try {
    const { sender, recipient, subject, bodySnippet, direction } = req.body;

    // Validação básica
    if (!sender || !recipient || !subject || !direction) {
      return res.status(400).json({ error: 'Campos obrigatórios: sender, recipient, subject, direction' });
    }

    // Classificação automática
    const category = classifyEmailContent(subject, bodySnippet);

    const newLog: ProcessedEmail = {
      id: Math.random().toString(36).substr(2, 9),
      sender,
      recipient,
      subject,
      bodySnippet,
      direction,
      category,
      timestamp: new Date(),
      processedAt: new Date()
    };

    // Salva no "banco"
    emailDatabase.push(newLog);

    console.log(`[NOVO EMAIL] Direção: ${direction} | Categoria: ${category}`);

    return res.status(201).json({
      success: true,
      data: {
        id: newLog.id,
        categoryDetected: category,
        message: 'E-mail rastreado e classificado com sucesso.'
      }
    });

  } catch (error) {
    return res.status(500).json({ error: 'Erro interno ao processar e-mail' });
  }
});

/**
 * 2. Endpoint para ESTATÍSTICAS GERAIS
 * Retorna contagem de enviados vs recebidos.
 */
app.get('/api/stats/general', (req: Request, res: Response) => {
  const total = emailDatabase.length;
  const sent = emailDatabase.filter(e => e.direction === 'sent').length;
  const received = emailDatabase.filter(e => e.direction === 'received').length;

  res.json({
    total,
    breakdown: {
      sent,
      received,
      sentPercentage: total > 0 ? ((sent / total) * 100).toFixed(1) + '%' : '0%',
      receivedPercentage: total > 0 ? ((received / total) * 100).toFixed(1) + '%' : '0%'
    }
  });
});

/**
 * 3. Endpoint para RANKING DE ASSUNTOS (TOPICS)
 * Gera o ranking que você pediu.
 */
app.get('/api/stats/ranking', (req: Request, res: Response) => {
  // Agrupar por Categoria
  const categoryCount: Record<string, number> = {};
  
  emailDatabase.forEach(email => {
    categoryCount[email.category] = (categoryCount[email.category] || 0) + 1;
  });

  // Converter para array e ordenar
  const ranking = Object.entries(categoryCount)
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count); // Maior para o menor

  // Top remetentes (quem mais manda e-mail)
  const senderCount: Record<string, number> = {};
  emailDatabase.filter(e => e.direction === 'received').forEach(e => {
    senderCount[e.sender] = (senderCount[e.sender] || 0) + 1;
  });

  const topSenders = Object.entries(senderCount)
    .map(([email, count]) => ({ email, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5); // Top 5

  res.json({
    topCategories: ranking,
    topSenders: topSenders
  });
});

// Inicialização do Servidor
app.listen(PORT, () => {
  console.log(`🚀 API de Email Analytics rodando em http://localhost:${PORT}`);
  console.log(`📝 Dica: Envie um POST para /api/track para testar.`);
});