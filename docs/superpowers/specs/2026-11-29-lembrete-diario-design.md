# Lembrete diário: contas e compromissos num disparo só

## Por quê
O cliente deve receber, às 8h, um único resumo no WhatsApp com os compromissos do dia e as contas a vencer. Hoje só existe o aviso de contas (uma mensagem por conta) e nenhum aviso de compromisso.

## Objetivo, fora de escopo
- Objetivo: uma mensagem por cliente às 8h com compromissos de hoje e contas a vencer.
- Fora de escopo: aviso X minutos antes do compromisso; compromisso criado depois das 8h para o mesmo dia não é avisado.
- Falha seria: mandar a mesma coisa duas vezes no dia, ou avisar cliente sem assinatura ativa.

## Abordagens
1. **Ampliar o disparo das 8h do fluxo principal (escolhida pelo usuário).** Um gatilho só, reaproveita envio WAHA, anti-ban e log.
2. Workflow novo e desligar o gatilho antigo: risco de aviso em dobro se o antigo ficar ligado.

## Decisões
- **Banco (migração nova):** `compromissos.lembrete_enviado_em` e a função `marcar_lembretes_do_dia(p_conta_ids uuid[], p_compromisso_ids uuid[])`, só para `service_role`, que marca os dois de uma vez e aceita lista vazia.
- **n8n (`finalzap-waha.json` e as duas cópias idênticas):**
  - `Contas a lembrar`: mesma regra de hoje (vence em até 3 dias, ou vencida e nunca avisada); passa a seguir adiante mesmo sem contas.
  - Nó novo `Compromissos de hoje`: `status = agendado`, início hoje (fuso de Brasília), `lembrete_enviado_em` nulo; roda uma vez.
  - `Montar lembretes`: agrupa por cliente com assinatura ativa e monta uma mensagem com as seções Compromissos e Contas; quem não tem nada não recebe.
  - `Marcar lembrete enviado`: chama a função do banco.
  - `Registrar log do lembrete` e `Registrar falha do lembrete`: uma linha por mensagem em `logs_lembrete`, com os ids em `detalhes`.
  - Gatilho, verificação do número, envio e pausa anti-ban ficam iguais.
- **Testes:** função no Postgres local (PGlite) e estrutura do fluxo nos testes existentes.

## Fica com o construtor
Texto exato da mensagem, nomes internos e posição dos nós no canvas.
