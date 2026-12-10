# Validação do backup diário — 10/12/2026

## Veredito

Configuração protegida: APROVADA e publicada. Rotina completa: NÃO LIBERADA.

O commit 8812700 adiciona o campo de token no painel e sua permissão no servidor. A migração 20261210112419 foi aplicada em transação pelo SQL Editor do projeto FinalZap. Conferência real: RLS=true, SELECT para anon=false, SELECT para authenticated=false, INSERT para service_role=true, nova chave permitida=true. O projeto não possui a tabela supabase_migrations.schema_migrations; esta aplicação manual está registrada neste relatório.

Publicação isolada: dpl_F9hTi7P53RqAfVuxudkkFSpqpPM8, READY em https://finalzap.vercel.app. O exportador e os agendamentos não fazem parte desta publicação.

## Evidências

- Painel e APIs: 19/19 E2E, incluindo salvar token fictício, conferir requisição e retorno mascarado. Screenshot local TC010-admin-token-backup.png inspecionado.
- Revisão independente: gravação cifrada enc:v1, leitura apenas do final e recusa a usuário comum verificadas no handler real com transporte simulado.
- Banco descartável: 32 testes SQL. Unicidade por dia, isolamento e recusa a conclusão sem tamanho/checksum, incluindo valores NULL.
- Exportação: testes de catálogo, inventário, truncamento, limite e erros de download; falha de Edge Functions não equivale a lista vazia.
- Recuperação fictícia entre dois Postgres descartáveis: bigint exato, PK, função, gatilho, RLS e próximo número da sequência. CHECKs de DOMAIN, estado is_called e vínculo OWNED BY incluídos no catálogo após revisão. Isso não comprova recuperação integral de um projeto Supabase real.
- Alertas simulados: tentativa nos dois destinos, erro parcial e retentativa apenas do pendente. Reserva concorrente e registro por destino implementados.
- Teste real de canal: o envio direto aos números com nono dígito falhou nos dois destinos, sem ID de mensagem. A API oficial check-exists confirmou os mesmos contatos com telefone no formato legado e chatId LID. O backend passou a resolver o destino antes de enviar, recusando grupos e telefones divergentes. Execução 1428 retornou IDs de mensagem nos dois avisos explicitamente identificados como TESTE; a automação diária de falha ainda precisa ser exercitada de ponta a ponta.
- Conferência dos mesmos IDs pela API, execução 1429: Hermani ack=3/READ e Sueli ack=2/DEVICE, mensagens fromMe=true e corpo identificado como TESTE. O utilitário foi arquivado, sem novos envios.
- Verificação final local: npm run verificar aprovado com 311 testes, lint, tipos, higiene, cobertura de regras e build. E2E 19/19 e screenshot conferido. Isso não substitui a primeira exportação real nem a restauração integral.
- Drive: identidade da conta da cliente conferida e pasta privada Backup Banco de Dados criada. Nenhum ZIP de backup real foi confirmado.
- Receptor: o teste autenticado pelo próprio n8n com a credencial Convite passou na execução 1421. Arquivo fictício TESTE-finalzap-2026-12-10.zip, ID 1xeY0C3HVp8EP9ka7lyNIml5uSh-aAOl_. Nome, pasta, titular, privacidade, tamanho e MD5 foram conferidos por leitura remota.
- Recuperação do ZIP remoto: execução 1423 baixou o arquivo de teste, descompactou e validou o JSON original e sua linha fictícia. Nenhuma restauração ocorreu no banco real. O teste não comprova recuperação integral do projeto.
- Bugs encontrados no caminho real: Crypto retirava o binário; o helper de bytes do Code não fornecia a leitura utilizável nesta instância. Correção com Merge para preservar o ZIP, Extract From File e Edit Fields nativos, seguidos de validação antes do upload. Regressão verifica as duas entradas do Merge, preservação do binário e tamanho exato com diferentes preenchimentos base64.
- Chamada externa sem autenticação recusada com 403. A tentativa local com variáveis obtidas pelo CLI também recebeu 403; isso não demonstra que a credencial do n8n esteja errada. O cabeçalho x-webhook-secret foi conferido no painel sem revelar seu valor. Falta testar a ligação do backend publicado com o receptor usando as configurações reais do servidor.
- Receptor despublicado após os testes. Utilitários manuais de envio e recuperação arquivados.
- Conteúdo dos backups não é salvo no histórico de execução do n8n. A revisão automática rejeitou habilitar essa persistência; a proteção foi mantida.

## Fluxos preparados e inativos

| Fluxo | ID | Situação |
|---|---|---|
| Receber ZIP e conferir Drive | jO3laaZX1YQ3ivG8 | Despublicado, autenticação e caminho completo pendentes |
| Backup diário 03h | 8sjcWop4ynOxlQ7w | Rascunho, America/Sao_Paulo, credencial pendente |
| Conferência 04h | RovVrsHPjjuaEuLd | Rascunho, America/Sao_Paulo, credencial pendente |

Os dois fluxos utilitários de preparação/conferência foram arquivados. O fluxo antigo Backup de fluxos não foi alterado e não serve como prova de backup do banco.

## Pendências obrigatórias antes da ativação

1. Configurar SUPABASE_BACKUP_TOKEN no campo protegido do painel com acesso ao projeto xtpdfqvjffpukiwqciso. Consulta real confirmou zero registros para essa chave e zero execuções de backup real. Não enviar o token no chat. Verificar consulta administrativa e download das Edge Functions com esse acesso.
2. Validar a ligação autenticada entre exportador, receptor, confirmação e agendamentos. O painel n8n está acessível e a credencial do receptor funcionou no teste autenticado. Não substituir uma credencial compartilhada com convites sem verificar seu uso.
3. Completar testes de pacote inválido, duplicação e falhas pelo webhook. Pacote fictício, ZIP remoto, checksum e leitura do conteúdo recuperado já foram comprovados.
4. Completar o procedimento de recuperação do inventário real, incluindo objetos gerenciados e dependências. Teste sintético de catálogo não substitui restauração integral.
5. Executar primeira cópia real e confirmar o arquivo privado na pasta da cliente. Medir tamanho: limite atual de pacote 3 MB e arquivos Storage 2 MB; exceder o limite deve falhar explicitamente. Se o projeto exceder, migrar o executor; não truncar dados.
6. Completar o teste de falha automática pelo backend e configurar tratamento de erro dos agendamentos. O envio manual identificado como teste aos dois destinos já retornou IDs no WAHA.
7. Implementar e testar monitor independente do n8n antes de publicar os agendamentos. A verificação 04h na mesma instância não detecta queda de toda a instância. Nenhum cron externo foi ativado nesta rodada.
8. Publicar o backend validado e só então habilitar BACKUP_ENABLED=true, agendamentos e monitor externo. O padrão do exportador é permanecer desabilitado.

Chaves raiz de criptografia e segredos das Edge Functions exigem guarda protegida separada. Não são recuperados por exportar somente o catálogo e o código das funções. Nenhuma política de retenção/exclusão foi ativada.
