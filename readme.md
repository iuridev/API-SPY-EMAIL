# **📧 Email Analytics API**

API inteligente para monitoramento, classificação e análise de tráfego de e-mails em tempo real. Compatível com Gmail, Outlook e servidores IMAP personalizados. Agora com suporte a persistência de dados via **Supabase**.

## **⚡ Funcionalidades**

* **Dashboard em Tempo Real**: Visualização gráfica de envios e recebimentos.  
* **Classificação Inteligente**: Categoriza automaticamente (Financeiro, Suporte, Vendas, RH, etc.) baseada em palavras-chave.  
* **Histórico Progressivo**: Carrega dados dos últimos 12 meses sem travar o servidor.  
* **Multi-Provedor**: Detecta e configura automaticamente Gmail e Outlook.  
* **Banco de Dados em Nuvem**: Armazena estatísticas agregadas no Supabase (apenas números, garantindo privacidade).

## **🚀 Como instalar e usar**

Para rodar este projeto na sua máquina, siga os passos abaixo:

### **1\. Clone o repositório**

git clone \[https://github.com/SEU-USUARIO/API-SPY-EMAIL.git\](https://github.com/SEU-USUARIO/API-SPY-EMAIL.git)  
cd API-SPY-EMAIL

### **2\. Instale as dependências**

npm install

### **3\. Configuração (.env)**

Crie um arquivo .env na raiz do projeto (use o .env.example como base).

**Exemplo de configuração:**

\# Configurações de E-mail  
EMAIL\_USER=seu-email@gmail.com  
EMAIL\_PASSWORD=sua-senha-de-app-sem-espacos

\# Configurações do Supabase (Banco de Dados)  
SUPABASE\_URL=\[https://seusite.supabase.co\](https://seusite.supabase.co)  
SUPABASE\_KEY=sua-chave-anon-publica

### **4\. Configuração do Banco de Dados**

Para que o histórico funcione, você precisa criar a tabela no seu Supabase.

1. Crie um novo projeto no [Supabase](https://supabase.com).  
2. Acesse o **SQL Editor** no menu lateral.  
3. Copie o conteúdo do arquivo create\_table.sql (que está na raiz deste projeto).  
4. Cole no editor e clique em **Run** para criar a tabela email\_analytics.

### **5\. Rodando o Projeto**

Você precisará de **dois terminais** abertos:

**Terminal 1 (API Server):**

npm run dev

*A API ficará disponível em http://localhost:3000*

**Terminal 2 (Monitor de E-mails):**

npx ts-node email\_listener.ts

*Este script conecta no seu e-mail e envia os dados para a API.*

## **📊 Acessando o Dashboard**

Com a API rodando, abra o arquivo dashboard.html no seu navegador ou acesse através do VS Code com "Live Server".

## **🛠️ Endpoints da API**

| Método | Rota | Descrição |
| :---- | :---- | :---- |
| POST | /api/track | Registra um novo e-mail (usado pelo listener). |
| GET | /api/stats/general | Retorna totais e porcentagens. |
| GET | /api/stats/ranking | Retorna o ranking de categorias e top remetentes. |
| GET | /api/stats/history | Retorna o histórico mensal (últimos 12 meses). |

## **🤝 Contribuição**

Sinta-se livre para enviar Pull Requests ou abrir Issues para melhorar o sistema de classificação de palavras-chave\!

Desenvolvido com 💙 por \[Seu Nome\]