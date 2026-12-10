# Conferência dos webhooks da Hotmart — 10/12/2026

## Acesso e autorização

Acesso de colaborador à central da Sueli confirmado pelo painel. Permissões concedidas: Webhook (API e Notificações), Integrações e Visualizar Produtos. Gestão de Assinaturas, Gestão de Vendas e Credenciais Hotmart não estão concedidas. Nenhuma permissão foi ampliada.

A aprovação automática bloqueou inicialmente o envio em lote por atingir produção. O solicitante autorizou explicitamente os 16 eventos fictícios da configuração FINALZAP - Vercel; somente depois disso o botão oficial foi acionado. Nenhuma compra, cobrança, reembolso ou cancelamento de assinatura real foi solicitado na Hotmart.

## Resultado observado

O painel confirmou o envio do teste. Os 16 registros de 10/12/2026 entre 12:02:05 e 12:02:13, horário exibido pela Hotmart, apontam para https://finalzap.vercel.app/api/hotmart/webhook e mostram 200 - Processado.

Eventos do lote: compra aprovada, completa, cancelada, atrasada, expirada, reembolsada, aguardando pagamento, pedido de reembolso, chargeback, cancelamento de assinatura, troca de plano, atualização da data de cobrança, primeiro acesso, módulo completo, abandono de carrinho e dados logísticos.

Conferência real no Supabase após 15:02 UTC: zero registros novos em hotmart_eventos, zero assinaturas atualizadas e zero entradas financeiras criadas. Logo, o retorno 200 comprova entrega e resposta do endpoint, mas não comprova ativação, convite ou cancelamento dentro do FinalZap. O handler também responde 200 quando ignora corpo, produto ou evento; o filtro de produção continua restrito ao produto 8889619. A razão específica do descarte precisa ser confirmada pelo payload/retorno detalhado antes de alterar a integração.

O painel não abriu os detalhes do evento nesta rodada; o console apresentou TypeError relacionado a unshift. Nenhum dado de autenticação foi revelado para contornar a leitura. Não se presume o conteúdo do payload a partir do status HTTP.

## Correção operacional autorizada

Havia duas configurações ativas. FINALZAP - Plano Mensal apontava para o n8n Cloud antigo; um registro de 29/11/2026 às 01:34:47 e outros envios de novembro mostravam 404 - Em retentativa nesse mesmo destino.

A desativação foi inicialmente bloqueada pela aprovação automática. O solicitante autorizou explicitamente desativar somente essa configuração. Resultado conferido no painel:

- 28acd363-e1c5-46a0-b933-db60dbd4213a: inativa, ação disponível Ativar.
- 5d9ee25d-dfe5-4329-9feb-b5f485691a5a, FINALZAP - Vercel: ativa, ação disponível Desativar.

Histórico preservado. Nenhum evento financeiro antigo foi reprocessado deliberadamente. A configuração pode ser reativada pelo painel se for necessário.

## Cobertura local e pendências

66 testes de parser, autenticação, processamento e cancelamento passaram. Cobrem eventos conhecidos, formato de cancelamento, idempotência, eventos antigos, falha de convite, erros de processamento e confirmação efetiva pela API antes de confirmar cancelamento.

Para concluir o teste de ponta a ponta, ainda é necessário um cenário isolado/controlado que efetivamente passe pelo processamento, com sequência verificável: aprovação → assinatura ativa → convite → acesso → cancelamento → preservação do período pago → vencimento/bloqueio. O teste oficial de entrega não substitui essa evidência. Não alterar HOTMART_PRODUTO_ID em produção para aceitar o produto fictício, pois isso pode impedir o processamento das vendas reais.

## Referências oficiais

- [Configuração, testes e histórico](https://suportehotmart.zendesk.com/hc/pt-br/articles/360001491352-Como-configurar-a-API-do-meu-produto-usando-o-Webhook-Postback)
- [Evento de cancelamento de assinatura](https://developers.hotmart.com/docs/en/2.0.0/webhook/cancel-subscription-webhook/)
- [API de cancelamento](https://developers.hotmart.com/docs/en/v1/subscription/cancel-subscription/)
