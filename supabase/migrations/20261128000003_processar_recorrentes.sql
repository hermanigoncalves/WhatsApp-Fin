-- Recorrentes: guarda o dia do mês, calcula a primeira data no mês atual e lança no dia.
-- Ganho fixo vira receita em movimentacoes; conta fixa vira conta pendente em contas_a_pagar.
-- Idempotente pela chave rec_<id>_<data>; ocorrências com mais de 31 dias de atraso não são geradas.

ALTER TABLE public.lancamentos_recorrentes ADD COLUMN IF NOT EXISTS dia_mes SMALLINT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lancamentos_recorrentes_dia_mes_check') THEN
    ALTER TABLE public.lancamentos_recorrentes
      ADD CONSTRAINT lancamentos_recorrentes_dia_mes_check CHECK (dia_mes IS NULL OR dia_mes BETWEEN 1 AND 31);
  END IF;
END $$;

UPDATE public.lancamentos_recorrentes
   SET dia_mes = extract(day FROM proxima_execucao)::smallint
 WHERE dia_mes IS NULL;

CREATE OR REPLACE FUNCTION public.data_no_mes(p_ano INT, p_mes INT, p_dia INT)
RETURNS DATE
LANGUAGE sql IMMUTABLE
SET search_path = ''
AS $$
  SELECT make_date(p_ano, p_mes, least(p_dia,
    extract(day FROM (make_date(p_ano, p_mes, 1) + interval '1 month - 1 day'))::int));
$$;

CREATE OR REPLACE FUNCTION public.proxima_data_recorrente(p_atual DATE, p_dia INT, p_frequencia TEXT)
RETURNS DATE
LANGUAGE plpgsql IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_seguinte DATE;
BEGIN
  IF p_frequencia = 'semanal' THEN RETURN p_atual + 7; END IF;
  IF p_frequencia = 'quinzenal' THEN RETURN p_atual + 14; END IF;
  IF p_frequencia = 'anual' THEN
    RETURN public.data_no_mes(extract(year FROM p_atual)::int + 1, extract(month FROM p_atual)::int, p_dia);
  END IF;
  v_seguinte := (date_trunc('month', p_atual) + interval '1 month')::date;
  RETURN public.data_no_mes(extract(year FROM v_seguinte)::int, extract(month FROM v_seguinte)::int, p_dia);
END;
$$;

CREATE OR REPLACE FUNCTION public.recorrente_define_datas()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_hoje DATE := (timezone('America/Sao_Paulo', now()))::date;
BEGIN
  IF NEW.dia_mes IS NULL AND NEW.proxima_execucao IS NOT NULL THEN
    NEW.dia_mes := extract(day FROM NEW.proxima_execucao)::smallint;
  END IF;
  IF NEW.proxima_execucao IS NULL THEN
    NEW.proxima_execucao := CASE
      WHEN NEW.dia_mes IS NULL OR NEW.frequencia IN ('semanal', 'quinzenal') THEN v_hoje
      ELSE public.data_no_mes(extract(year FROM v_hoje)::int, extract(month FROM v_hoje)::int, NEW.dia_mes)
    END;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_recorrente_define_datas ON public.lancamentos_recorrentes;
CREATE TRIGGER tr_recorrente_define_datas BEFORE INSERT ON public.lancamentos_recorrentes
  FOR EACH ROW EXECUTE FUNCTION public.recorrente_define_datas();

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
   WHERE id = p_id AND ativo AND proxima_execucao <= p_hoje
   FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN RETURN 0; END IF;

  v_data := r.proxima_execucao;
  v_dia := coalesce(r.dia_mes, extract(day FROM r.proxima_execucao)::int);
  WHILE v_data <= p_hoje LOOP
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
    SELECT id FROM public.lancamentos_recorrentes WHERE ativo AND proxima_execucao <= p_hoje ORDER BY proxima_execucao
  LOOP
    v_total := v_total + public.processar_recorrente(v_id, p_hoje);
  END LOOP;
  RETURN v_total;
END;
$$;

CREATE OR REPLACE FUNCTION public.recorrente_processa_ao_cadastrar()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.processar_recorrente(NEW.id, (timezone('America/Sao_Paulo', now()))::date);
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS tr_recorrente_processa_ao_cadastrar ON public.lancamentos_recorrentes;
CREATE TRIGGER tr_recorrente_processa_ao_cadastrar AFTER INSERT ON public.lancamentos_recorrentes
  FOR EACH ROW EXECUTE FUNCTION public.recorrente_processa_ao_cadastrar();

REVOKE ALL ON FUNCTION public.processar_recorrente(UUID, DATE) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.processar_recorrentes(DATE) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.recorrente_processa_ao_cadastrar() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.processar_recorrentes(DATE) TO service_role;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule('finalzap-processar-recorrentes', '0 9 * * *', 'SELECT public.processar_recorrentes()');
  END IF;
END $$;
