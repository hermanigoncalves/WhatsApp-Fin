# WhatsApp-Fin

Projeto de gestão financeira com interface web, sincronização com Supabase e um serviço separado de integração com WhatsApp.

## Funcionalidades presentes no projeto

- Telas para contas, transações, lançamentos recorrentes e recibos
- Relatórios, orçamento e metas de economia
- Assistente e gerenciamento de instâncias do WhatsApp
- Serviço de bot separado, baseado em Node.js e Baileys
- Testes para parser financeiro, autenticação, schema/RLS e normalização de dados de integração financeira

## Tecnologias

React, TypeScript, Vite, Supabase, Node.js, Express e Baileys.

## Estrutura e comandos

O repositório separa a interface em `frontend/` e o serviço do bot em `bot-server/`. A raiz disponibiliza os scripts:

- `npm run dev` — inicia a interface
- `npm run build` — compila a interface
- `npm test` — executa testes Node
- `npm run bot:dev` — inicia o bot em desenvolvimento
- `npm run bot:start` — inicia o bot

Configure as variáveis de ambiente localmente antes de iniciar os serviços. Mantenha arquivos `.env` fora do Git.

> Projeto demonstrativo/em desenvolvimento. Antes de conectar contas ou dados financeiros reais, revise autenticação, políticas RLS, integrações e configuração do servidor.
