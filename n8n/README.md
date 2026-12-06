# Fluxo n8n do FINALZAP (WAHA + Supabase)

O fluxo principal do FINALZAP utiliza **WAHA (WhatsApp HTTP API)** para a camada de mensageria WhatsApp e o **Supabase** nativo para persistência e regras de negócio.

- **Arquivo principal:** `finalzap-waha.json` (ou `finalzap-supabase.json`, que agora é espelho da versão WAHA).
- **Workflow no n8n Cloud:** `FINALZAP - Controle de Gastos e Agenda` (`Rwm2NFEP4TPyJUyb`).

---

## 1. Arquitetura das APIs no Fluxo

| Componente | API Utilizada | Como funciona |
| :--- | :--- | :--- |
| **WhatsApp (Gatilho)** | Webhook n8n (`finalzap-waha`) | Recebe eventos `message` disparados pelo WAHA, autenticado via Header Auth (`X-Api-Key`) |
| **WhatsApp (Envio)** | WAHA HTTP API | `POST https://finalzap-waha.w2n09k.easypanel.host/api/sendText` |
| **WhatsApp (Áudio)** | WAHA Media Download | `GET` na URL do arquivo com header `X-Api-Key` |
| **Banco de Dados** | Supabase REST / Nós nativos | Tabelas `perfis`, `assinaturas`, `movimentacoes`, etc. |
| **IA / LLM & Transcrição** | OpenAI API | GPT-4o / GPT-4o-mini (LangChain) + Whisper (áudio) |
| **Sub-workflow Agenda** | `finalzap-agente-agenda.json` (`g6a84rRrWOoUuHfm`) | Supabase (`compromissos`) + OpenAI |
| **Sub-workflow Cancelamento** | `finalzap-cancelar-assinatura-hotmart.json` (`c3Pv5Uvyx0lA2v48`) | Hotmart Developers API + Supabase |

---

## 2. Configuração do Webhook no WAHA

1. No n8n, a credencial de Header Auth **`Waha api`** (ID: `6zD5FMHPIMgyYzW4`, header **`X-Api-Key`**) guarda a API key do WAHA e é usada nas chamadas de saída. Crie uma credencial Header Auth separada, **`Waha webhook`** (header `X-Api-Key`, valor = `WAHA_WEBHOOK_SECRET`), e selecione-a **só** no nó de entrada `Mensagem no WhatsApp`. Não troque o valor de `Waha api`: isso derruba as respostas.
   Ordem: (1) criar `Waha webhook` e trocar a credencial do nó de entrada, salvar e ativar o workflow; (2) gravar `WAHA_WEBHOOK_SECRET` no banco (`credenciais_servico`); (3) clicar em Conectar no painel admin. Enquanto o passo 1 não estiver feito, não defina `WAHA_WEBHOOK_SECRET`: o recebimento de mensagens para de funcionar. Faça os passos 1 a 3 em sequência: entre o passo 1 e o 3, o WAHA ainda envia o header antigo e as mensagens recebidas são recusadas.
2. A URL de produção do webhook no n8n é:
   ```
   https://meu-n8n.xiekee.easypanel.host/webhook/finalzap-waha
   ```
3. No painel do WAHA (ou via API do WAHA), configure o webhook na sessão desejada (`default`):
   - **URL:** `https://meu-n8n.xiekee.easypanel.host/webhook/finalzap-waha`
   - **Events:** `message`
   - **Custom Headers:** `X-Api-Key: <valor de WAHA_WEBHOOK_SECRET, igual ao da credencial "Waha webhook" do n8n>`

---

## 3. Disparo Diário de Lembretes (8h)

Fica no workflow próprio `finalzap-lembretes.json` (fora do fluxo principal) e **não necessita de templates aprovados pela Meta**:
- **`Contas a lembrar`** e **`Compromissos de hoje`** buscam contas que vencem em até 3 dias (ou vencidas e nunca avisadas) e compromissos agendados para hoje.
- O nó **`Montar lembretes`** junta tudo numa mensagem por cliente com assinatura ativa.
- O nó **`Enviar lembrete no WhatsApp`** faz `POST /api/sendText` para `${telefone}@c.us`.
- Em seguida, a RPC `registrar_lembrete_do_dia` marca `lembrete_enviado_em` e grava o histórico em `logs_lembrete`.

No mesmo workflow, **`A cada 10 minutos`** chama a RPC `reivindicar_avisos_1h`, que devolve e já marca os compromissos agendados da próxima hora (de quem tem assinatura ativa). Cada um vira um aviso no WhatsApp, e `registrar_aviso_1h` grava o resultado em `logs_lembrete`.
