import express, { Request, Response } from 'express';
import cors from 'cors';

/**
 * ==============================================================================
 * CONFIGURAÇÃO E TIPAGEM
 * ==============================================================================
 */

interface EmailPayload {
  id?: string;
  sender: string;
  recipient: string;
  subject: string;
  bodySnippet?: string;
  direction: 'sent' | 'received';
  timestamp?: Date;
}

interface ProcessedEmail extends EmailPayload {
  category: string;
  processedAt: Date;
}

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(cors());

const emailDatabase: ProcessedEmail[] = [];

/**
 * ==============================================================================
 * LÓGICA DE NEGÓCIO AVANÇADA
 * ==============================================================================
 */

// Classificador Inteligente com Dicionário de Palavras-Chave
const classifyEmailContent = (subject: string, body: string = ''): string => {
  const text = `${subject} ${body}`.toLowerCase();

  // Dicionário de categorias e seus gatilhos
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

  // Verifica cada categoria
  for (const [category, words] of Object.entries(keywords)) {
    // Se encontrar ALGUMA das palavras da categoria no texto, retorna ela
    if (words.some(word => text.includes(word))) {
      return category;
    }
  }
  
  return 'Geral/Outros';
};

/**
 * ==============================================================================
 * ENDPOINTS
 * ==============================================================================
 */

app.get('/', (req: Request, res: Response) => {
  res.json({ message: 'Bem-vindo à Email Analytics API 2.0 (Smarter)' });
});

app.post('/api/track', (req: Request, res: Response) => {
  try {
    const { sender, recipient, subject, bodySnippet, direction, timestamp } = req.body;

    if (!sender || !recipient || !subject || !direction) {
      return res.status(400).json({ error: 'Campos obrigatórios ausentes' });
    }

    const category = classifyEmailContent(subject, bodySnippet);

    const newLog: ProcessedEmail = {
      id: Math.random().toString(36).substr(2, 9),
      sender,
      recipient,
      subject,
      bodySnippet,
      direction,
      category,
      timestamp: timestamp ? new Date(timestamp) : new Date(),
      processedAt: new Date()
    };

    emailDatabase.push(newLog);

    console.log(`[NOVO EMAIL] ${direction.toUpperCase()} | Cat: ${category} | Assunto: ${subject.substring(0, 30)}...`);

    return res.status(201).json({ success: true, categoryDetected: category });

  } catch (error) {
    return res.status(500).json({ error: 'Erro interno' });
  }
});

app.get('/api/stats/general', (req: Request, res: Response) => {
  const total = emailDatabase.length;
  const sent = emailDatabase.filter(e => e.direction === 'sent').length;
  const received = emailDatabase.filter(e => e.direction === 'received').length;

  res.json({
    total,
    breakdown: { sent, received }
  });
});

app.get('/api/stats/ranking', (req: Request, res: Response) => {
  const categoryCount: Record<string, number> = {};
  emailDatabase.forEach(email => {
    categoryCount[email.category] = (categoryCount[email.category] || 0) + 1;
  });

  const ranking = Object.entries(categoryCount)
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  res.json({ topCategories: ranking });
});

app.get('/api/stats/history', (req: Request, res: Response) => {
  const monthsToTrack = 12;
  const history = [];
  const now = new Date();

  for (let i = 0; i < monthsToTrack; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthLabel = d.toLocaleString('pt-BR', { month: 'short', year: 'numeric' });

    const emailsInMonth = emailDatabase.filter(email => {
      const emailDate = new Date(email.timestamp as Date);
      return emailDate.getMonth() === d.getMonth() && 
             emailDate.getFullYear() === d.getFullYear();
    });

    const sentCount = emailsInMonth.filter(e => e.direction === 'sent').length;
    const receivedCount = emailsInMonth.filter(e => e.direction === 'received').length;

    history.push({
      month: monthLabel,
      sent: sentCount,
      received: receivedCount,
      total: sentCount + receivedCount
    });
  }
  res.json(history.reverse());
});

app.listen(PORT, () => {
  console.log(`🚀 API Inteligente rodando em http://localhost:${PORT}`);
});