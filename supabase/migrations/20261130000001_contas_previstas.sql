-- Contas a pagar com os vencimentos futuros das contas fixas.
-- contas_a_pagar só recebe a conta fixa no dia 1 do mês do vencimento; esta view soma as próximas
-- ocorrências (até 12 meses depois do mês atual) calculadas de lancamentos_recorrentes, sem gravar nada.
-- status 'pendente' = conta real (tem id, pode ser paga); 'prevista' = ainda não gerada (id nulo).

CREATE OR REPLACE VIEW public.vw_contas_previstas WITH (security_invoker = true) AS
WITH RECURSIVE
  limites AS (
    SELECT (timezone('America/Sao_Paulo', now()))::date AS hoje,
           (date_trunc('month', timezone('America/Sao_Paulo', now())) + interval '13 months')::date AS horizonte
  ),
  ocorrencias AS (
    SELECT r.id AS recorrente_id, r.telefone, r.descricao, r.valor, r.categoria, r.frequencia,
           coalesce(r.dia_mes, extract(day FROM r.proxima_execucao)::int) AS dia,
           r.proxima_execucao AS vencimento
      FROM public.lancamentos_recorrentes r, limites l
     WHERE r.ativo AND r.tipo = 'despesa' AND r.proxima_execucao < l.horizonte
    UNION ALL
    SELECT o.recorrente_id, o.telefone, o.descricao, o.valor, o.categoria, o.frequencia, o.dia,
           public.proxima_data_recorrente(o.vencimento, o.dia, o.frequencia)
      FROM ocorrencias o, limites l
     WHERE public.proxima_data_recorrente(o.vencimento, o.dia, o.frequencia) < l.horizonte
  )
SELECT c.id, NULL::uuid AS recorrente_id, c.telefone, c.descricao, c.valor, c.vencimento,
       to_char(c.vencimento, 'YYYY-MM') AS mes, c.categoria, 'pendente'::text AS status
  FROM public.contas_a_pagar c
 WHERE c.status = 'pendente'
UNION ALL
SELECT NULL::uuid, o.recorrente_id, o.telefone, o.descricao, o.valor, o.vencimento,
       to_char(o.vencimento, 'YYYY-MM'), o.categoria, 'prevista'::text
  FROM ocorrencias o, limites l
 WHERE o.vencimento >= l.hoje
   AND NOT EXISTS (
     SELECT 1 FROM public.contas_a_pagar c
      WHERE c.idempotency_key = 'rec_' || o.recorrente_id::text || '_' || o.vencimento::text
   );

REVOKE ALL ON public.vw_contas_previstas FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.vw_contas_previstas TO service_role;
