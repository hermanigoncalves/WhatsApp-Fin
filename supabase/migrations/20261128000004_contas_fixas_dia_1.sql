-- Conta fixa mensal ou anual entra em contas_a_pagar no dia 1 do mês do vencimento (vencimento continua no dia certo).
-- Ganho fixo e conta semanal/quinzenal continuam lançados no próprio dia.

CREATE OR REPLACE FUNCTION public.data_geracao_recorrente(p_tipo TEXT, p_frequencia TEXT, p_data DATE)
RETURNS DATE
LANGUAGE sql IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_tipo = 'despesa' AND p_frequencia IN ('mensal', 'anual') THEN date_trunc('month', p_data)::date
    ELSE p_data
  END;
$$;

CREATE OR REPLACE FUNCTION public.processar_recorrente(p_id UUID, p_hoje DATE)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  r public.lancamentos_recorrentes%ROWTYPE;
  v_data DATE;
  v_dia INT;
  v_chave TEXT;
  v_n INT;
  v_gerados INT := 0;
BEGIN
  SELECT * INTO r FROM public.lancamentos_recorrentes
   WHERE id = p_id AND ativo
     AND public.data_geracao_recorrente(tipo, frequencia, proxima_execucao) <= p_hoje
   FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN RETURN 0; END IF;

  v_data := r.proxima_execucao;
  v_dia := coalesce(r.dia_mes, extract(day FROM r.proxima_execucao)::int);
  WHILE public.data_geracao_recorrente(r.tipo, r.frequencia, v_data) <= p_hoje LOOP
    IF v_data > p_hoje - 31 THEN
      v_chave := 'rec_' || r.id::text || '_' || v_data::text;
      IF r.tipo = 'receita' THEN
        INSERT INTO public.movimentacoes (telefone, tipo, valor, categoria, descricao, data, fonte, idempotency_key)
        VALUES (r.telefone, 'receita', r.valor, r.categoria, r.descricao, v_data, 'recorrente', v_chave)
        ON CONFLICT (idempotency_key) DO NOTHING;
      ELSE
        INSERT INTO public.contas_a_pagar (telefone, descricao, valor, vencimento, categoria, status, idempotency_key)
        VALUES (r.telefone, r.descricao, r.valor, v_data, r.categoria, 'pendente', v_chave)
        ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING;
      END IF;
      GET DIAGNOSTICS v_n = ROW_COUNT;
      v_gerados := v_gerados + v_n;
    END IF;
    v_data := public.proxima_data_recorrente(v_data, v_dia, r.frequencia);
  END LOOP;

  UPDATE public.lancamentos_recorrentes SET proxima_execucao = v_data, updated_at = now() WHERE id = r.id;
  RETURN v_gerados;
END;
$$;

CREATE OR REPLACE FUNCTION public.processar_recorrentes(
  p_hoje DATE DEFAULT (timezone('America/Sao_Paulo', now()))::date
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id UUID;
  v_total INT := 0;
BEGIN
  FOR v_id IN
    SELECT id FROM public.lancamentos_recorrentes
     WHERE ativo AND public.data_geracao_recorrente(tipo, frequencia, proxima_execucao) <= p_hoje
     ORDER BY proxima_execucao
  LOOP
    v_total := v_total + public.processar_recorrente(v_id, p_hoje);
  END LOOP;
  RETURN v_total;
END;
$$;

REVOKE ALL ON FUNCTION public.processar_recorrente(UUID, DATE) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.processar_recorrentes(DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.processar_recorrentes(DATE) TO service_role;
