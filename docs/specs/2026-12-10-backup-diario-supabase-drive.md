# Backup diário do FinalZap no Google Drive

**Status:** aprovada pelo solicitante em 10/12/2026; configuração publicada, exportação em validação e rotina diária inativa.
**Solicitante:** Hermani Gonçalves.
**Projeto Supabase:** xtpdfqvjffpukiwqciso.
**Horário:** todos os dias às 03h, America/Sao_Paulo.
**Desenho solicitado:** FinalZap exporta o banco, envia por webhook ao n8n; n8n compacta e grava no Google Drive da cliente, na pasta Backup Banco de Dados.

## Problema

Não existe um backup do banco com cobertura e restauração comprovadas no fluxo disponível. Há um workflow chamado Backup de fluxos, mas ele não está disponível para leitura no MCP e não comprova backup do Supabase. O backup precisa incluir dados e estrutura e detectar a ausência da execução diária.

## Comportamento esperado

- [ ] CA1: às 03h de Brasília, iniciar uma execução identificada por projeto e data. Impedir sobreposição e registrar a tentativa; permitir retentativa da mesma data sem declarar duas cópias como dois sucessos.
- [ ] CA2: gerar exportação lógica com registros em JSON e estrutura do banco: schemas da aplicação, tabelas, funções SQL, gatilhos, views, tipos, sequências, constraints, índices, RLS, grants e histórico de migrações. Incluir dados de Auth e metadados do Storage conforme as permissões administrativas necessárias, sem confundir acesso service_role REST com acesso irrestrito ao Postgres.
- [ ] CA3: incluir inventário e conteúdo das Edge Functions obtidos do projeto real pela API administrativa. Falha de autorização, download incompleto ou componente ausente impede marcar o pacote como completo.
- [ ] CA4: incluir os objetos do Storage separadamente de seus metadados quando existirem. Um dump do banco não contém os arquivos dos buckets.
- [ ] CA5: enviar o pacote ao webhook autenticado do n8n e produzir ZIP com nome datado, por exemplo finalzap-2026-12-11.zip. Incluir manifesto com projeto, versão do formato, início/fim, componentes, contagens, tamanhos e hashes.
- [ ] CA6: criar ou reutilizar uma única pasta Backup Banco de Dados no Drive da cliente, após conferir a identidade da conta. Manter acesso privado e não criar links públicos.
- [ ] CA7: confirmar o upload por leitura dos metadados e checksum do arquivo no Drive. Marcar sucesso somente depois de conferir o arquivo remoto; exportação local, webhook recebido e execução verde isoladamente não bastam.
- [ ] CA8: emitir alertas em caso de falha e verificar até 04h se existe backup confirmado da data corrente. Ausência de execução, falha de upload, ZIP vazio, dados truncados e divergência de checksum devem gerar alerta para os dois destinatários.
- [ ] CA9: a verificação de ausência deve executar fora do workflow de geração. Para detectar o n8n inteiro indisponível, usar verificação externa ao n8n; uma Schedule Trigger na mesma instância não oferece essa cobertura.
- [ ] CA10: testar restauração em ambiente descartável, com dados fictícios, conferindo registros, funções, gatilhos, constraints, sequências e políticas. Não restaurar sobre o banco real.
- [ ] CA11: executar uma primeira cópia real e confirmar o arquivo no Drive autorizado. Não declarar a rotina ativa antes desse teste e da conferência da próxima execução agendada.
- [ ] CA12: não apagar backups antigos automaticamente nesta primeira entrega. Retenção e exclusão precisam de uma política aprovada.

## Regras propostas

Regras aprovadas: R-009 (agenda e idempotência do backup), R-010 (cobertura e consistência), R-011 (arquivo remoto verificado), R-012 (alerta de ausência), R-013 (restauração e confidencialidade), registradas em docs/regras.md.

**Interações com regras existentes:** backup não é uma operação de usuário final e não depende da assinatura do cliente. A exportação fica limitada ao servidor e ao projeto correto; não deve abrir leitura global aos papéis anon ou authenticated nem permitir escolher um projeto/URL arbitrário pelo webhook.

## Arquitetura prevista

1. Agendamento às 03h inicia o exportador no backend do FinalZap. Credenciais em variáveis protegidas do servidor, sem segredos no código ou logs.
2. O exportador produz os componentes e o manifesto e chama o webhook autenticado do n8n. Se limites de tamanho/tempo impedirem a exportação consistente no backend atual, usar executor dedicado; não truncar a cópia para caber na função serverless.
3. O n8n converte os arquivos, compacta com o nó nativo Compression e envia com o nó Google Drive. Confere o arquivo e registra a confirmação durável.
4. Um Error Trigger dedicado trata falhas imediatas sem depender de IA. Um verificador externo confere a confirmação diária até 04h e envia os alertas pelo WhatsApp.
5. Guardar os segredos necessários à recuperação separadamente do ZIP. Valores de segredos das Edge Functions e chaves raiz de criptografia não são recuperados automaticamente por um dump; inventariar e configurar a cópia protegida das chaves administradas pela aplicação.
6. Falha no canal WhatsApp é registrada e retentada. O envio depende de ao menos um serviço de mensageria disponível; não prometer entrega enquanto o próprio canal estiver fora do ar.

## Destinatários e conexões localizadas

- Hermani: +55 33 98428-2601.
- Sueli: +55 33 99967-6959, localizado no workflow existente de alertas.
- n8n: https://finalzap-n8n.w2n09k.easypanel.host.
- Credencial Google Drive existente na instância: Google Drive account. Pasta privada Backup Banco de Dados criada e conta da cliente conferida; ID 1Igu5pyjm81BuHuvCGOgp-nmqms91Y3AM.
- WAHA: reutilizar a credencial Waha e a sessão FinalZap para os alertas, sem revelar ou copiar sua chave para o workflow.
- Banco conferido em modo somente leitura: Postgres 17.11, 16 MB, 35 tabelas públicas e um bucket. Isso não mede o tamanho final da exportação nem comprova acesso a todos os componentes.

## Acessos que precisam ser verificados

O SQL Editor do projeto FinalZap está acessível no navegador e há uma credencial service_role usada no n8n. O conector Supabase desta sessão ainda lista somente PedeAI e erphb. Não foi localizada uma credencial Postgres/SSH nem uma credencial administrativa Supabase para exportar Edge Functions. Essas diferenças precisam ser resolvidas por configuração protegida, conforme a forma de exportação escolhida; senhas e tokens não devem ser enviados na conversa.

## Fora do escopo

Restauração destrutiva no ambiente real, publicação pública dos backups, exclusão de cópias existentes, cópia de credenciais em texto puro para o Git ou para logs, e assumir que um JSON de linhas substitui todas as funções de um backup lógico completo.

## Evidência esperada

- testes com entrada válida, inválida, duplicada, componente ausente, upload interrompido, checksum divergente e dia sem execução;
- ZIP restaurado em ambiente isolado;
- primeiro arquivo real confirmado no Drive da cliente;
- agendamentos e fuso conferidos;
- teste dos dois destinos de alerta, identificado como teste;
- testes do projeto e verificação independente ao final;
- workflow e código sem segredos versionados no Git.

## Referências

- Supabase: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
- Escopo dos backups e Storage: https://supabase.com/docs/guides/platform/backups
