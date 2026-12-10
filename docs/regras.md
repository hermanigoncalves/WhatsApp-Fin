# Regras do produto

Cada regra tem um ID. **Toda regra precisa de pelo menos um teste ou lint que cite o ID**,
senão `npm run regras` falha. Regra sem checagem é só prosa, e o agente pode ignorar prosa.

Para criar uma regra: adicione aqui como `### R-001 Título`, escreva o teste com `[R-001]`
no nome e só então implemente.

## Negócio

### R-001 Agenda exige assinatura ativa do FINALZAP

O atendimento de compromissos usa a mesma trava de assinatura ativa do fluxo financeiro (`Ativo` com vencimento nulo ou futuro, ou `Cancelado` dentro do período pago). Número sem assinatura recebe apenas o convite da Hotmart e não alcança a ferramenta `gerenciar_agenda`.

### R-002 Telefone vem sempre do webhook e é isolado por dono

`gerenciar_agenda` e as ferramentas de compromissos recebem `telefone` e `telefone_alt` do fluxo do webhook (nunca do modelo). A tabela `public.compromissos` canoniza o telefone no banco (`tr_canoniza_telefone`) e restringe leitura/escrita pela RLS `telefone = (SELECT public.telefone_do_usuario())`.

### R-003 Pedidos mistos finanças e agenda funcionam na mesma mensagem sem cruzar tabelas

O `Assistente FINALZAP` mantém `registrar_movimentacao` e `gerenciar_agenda` no mesmo número para atender mensagens mistas; criar ou alterar compromissos nunca insere registros em `movimentacoes` nem em `contas_a_pagar`.

### R-004 Horários sempre em America/Sao_Paulo e término opcional, nunca deduzido

Horários são tratados em `America/Sao_Paulo` (`-03:00`) sem virada de data por UTC após 21h. O término só é gravado quando o usuário informa o horário de término ou a duração; ninguém pergunta nem deduz. Sem término, o `fim` gravado é `inicio + 1 minuto` (o banco exige `fim > inicio`) e só o início é mostrado. Data sem hora exige pergunta antes de gravar.

### R-005 Conflito de horário bloqueia obrigatoriamente no banco

Sobreposição (`inicio < outro.fim` e `fim > outro.inicio`) entre compromissos com `status = 'agendado'` do mesmo telefone normalizado é bloqueada diretamente no banco de dados (`CONFLITO_HORARIO`) com trava transacional por usuário e constraint de exclusão, ignorando cancelados, concluídos, o próprio `OLD.id` na remarcação e horários adjacentes. Nem o agente de WhatsApp nem o cliente autenticado podem liberar sobreposições via `permitir_conflito`; exceções só ocorrem mediante autorização administrativa explícita controlada no banco.

### R-006 Remarcar e cancelar exigem identificação segura do compromisso do próprio usuário

Remarcar ou cancelar exige consulta prévia, pergunta em caso de ambiguidade (2+ candidatos) e filtro com `id`, `telefone` do próprio usuário e `status = 'agendado'`.

### R-007 Agendamento via WhatsApp é idempotente e suporta texto e áudio

Mensagens de áudio transcritas seguem para o mesmo agente de agenda que mensagens de texto, e `agendar_compromisso` grava `idempotency_key` prefixada por `wa:<message_id>:` para impedir duplicação em reenvios da Meta sem restringir agendamentos feitos pelo painel (`NULL`).

### R-008 Cancelamento de assinatura pelo WhatsApp efetiva na Hotmart antes de confirmar

O cancelamento de assinatura pelo WhatsApp usa o sub-workflow dedicado (`cancelar_assinatura`) com `telefone` e `telefone_alt` vindos exclusivamente do webhook (`R-002`), exige confirmação explícita em 2 etapas (`confirmacao_explicita = true`), chama `POST /payments/api/v1/subscriptions/{subscriber_code}/cancel` na Hotmart (`send_mail: true`) com credencial dedicada (sem segredos no JSON) e só atualiza `assinaturas.status = 'Cancelado'` (preservando `data_vencimento` e `ultimo_evento_em`) e confirma sucesso ao cliente após a Hotmart confirmar efetivação.

## Arquitetura

### R-009 Backup diário às 03h de Brasília sem sobreposição

O backup usa o projeto FinalZap fixo e o dia em America/Sao_Paulo. Uma execução por projeto/dia controla retentativas e impede que uma confirmação antiga conclua uma tentativa nova.

### R-010 Backup preserva dados e estrutura e falha se faltar componente

A exportação lê os dados em um único snapshot SQL e preserva números grandes no JSON original. Inclui inventário e definições do banco, Edge Functions e arquivos do Storage. Erro de autorização, componente ausente, limite de tamanho ou contagem divergente impede a confirmação.

### R-011 Sucesso de backup exige conferência do arquivo privado no Drive

Sucesso só ocorre após a conferência de pasta, nome, tamanho e checksum do ZIP remoto no Drive da cliente. Receber o webhook ou gerar um arquivo local não confirma backup.

### R-012 Ausência do backup diário gera alerta para os dois responsáveis

Falha ou ausência de cópia confirmada após a janela diária gera alerta para os números configurados de Hermani e Sueli. O verificador de ausência deve rodar fora do workflow de geração; detectar queda de toda a instância requer um verificador externo ao n8n.

### R-013 Restauração de backup é verificada fora da produção

A restauração é exercitada com dados fictícios em ambiente isolado. Backup, credenciais e conteúdo exportado não são gravados no Git nem nos logs de execução; a rotina não apaga cópias antigas automaticamente.
