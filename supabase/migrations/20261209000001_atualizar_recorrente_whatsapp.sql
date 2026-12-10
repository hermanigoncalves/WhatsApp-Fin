-- Suporta reajuste programado sem perder nem substituir vencimentos anteriores.
ALTER TABLE public.lancamentos_recorrentes
  ADD COLUMN IF NOT EXISTS valor_futuro numeric(12,2),
  ADD COLUMN IF NOT EXISTS valor_futuro_a_partir date;

CREATE OR REPLACE VIEW public.vw_recorrentes_whatsapp WITH (security_invoker = true) AS
SELECT id, telefone, tipo, valor, categoria, descricao, frequencia, proxima_execucao, dia_mes, ativo,
       idempotency_key, created_at, updated_at, valor_futuro, valor_futuro_a_partir
  FROM public.lancamentos_recorrentes;

CREATE OR REPLACE FUNCTION public.recorrente_whatsapp_inserir()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO public.lancamentos_recorrentes
    (telefone, tipo, valor, categoria, descricao, frequencia, proxima_execucao, dia_mes, ativo, idempotency_key)
  VALUES
    (NEW.telefone, NEW.tipo, NEW.valor, NEW.categoria, NEW.descricao, coalesce(NEW.frequencia, 'mensal'),
     NEW.proxima_execucao, NEW.dia_mes, coalesce(NEW.ativo, true), NEW.idempotency_key)
  ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    SELECT r.id INTO v_id
      FROM public.lancamentos_recorrentes r
     WHERE r.idempotency_key = NEW.idempotency_key
       AND public.normalizar_telefone_br(r.telefone) = public.normalizar_telefone_br(NEW.telefone);
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'idempotency_key já usada por outro telefone' USING ERRCODE = 'unique_violation';
    END IF;
  END IF;

  SELECT r.id, r.telefone, r.tipo, r.valor, r.categoria, r.descricao, r.frequencia, r.proxima_execucao, r.dia_mes,
         r.ativo, r.idempotency_key, r.created_at, r.updated_at, r.valor_futuro, r.valor_futuro_a_partir
    INTO NEW
    FROM public.lancamentos_recorrentes r
   WHERE r.id = v_id;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.recorrente_whatsapp_atualizar()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.telefone IS DISTINCT FROM OLD.telefone THEN
    RAISE EXCEPTION 'id e telefone da recorrência não podem ser alterados';
  END IF;
  IF NEW.valor_futuro IS NULL OR NEW.valor_futuro_a_partir IS NULL THEN
    RAISE EXCEPTION 'informe o novo valor e a data efetiva';
  END IF;
  IF NEW.valor_futuro <= 0 THEN
    RAISE EXCEPTION 'o novo valor deve ser positivo';
  END IF;
  IF NEW.valor_futuro_a_partir < (timezone('America/Sao_Paulo', now()))::date THEN
    RAISE EXCEPTION 'a data efetiva não pode estar no passado';
  END IF;

  UPDATE public.lancamentos_recorrentes AS r
     SET valor_futuro = NEW.valor_futuro,
         valor_futuro_a_partir = NEW.valor_futuro_a_partir,
         updated_at = now()
   WHERE r.id = OLD.id
     AND r.telefone = OLD.telefone
   RETURNING r.id, r.telefone, r.tipo, r.valor, r.categoria, r.descricao, r.frequencia,
             r.proxima_execucao, r.dia_mes, r.ativo, r.idempotency_key, r.created_at, r.updated_at,
             r.valor_futuro, r.valor_futuro_a_partir
        INTO NEW;

  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_recorrente_whatsapp_atualizar ON public.vw_recorrentes_whatsapp;
CREATE TRIGGER tr_recorrente_whatsapp_atualizar
  INSTEAD OF UPDATE ON public.vw_recorrentes_whatsapp
  FOR EACH ROW EXECUTE FUNCTION public.recorrente_whatsapp_atualizar();

GRANT SELECT, INSERT, UPDATE ON public.vw_recorrentes_whatsapp TO service_role;
REVOKE ALL ON FUNCTION public.recorrente_whatsapp_atualizar() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.processar_recorrente(p_id uuid, p_hoje date)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  r public.lancamentos_recorrentes%ROWTYPE;
  v_data date;
  v_dia int;
  v_chave text;
  v_n int;
  v_gerados integer := 0;
  v_valor numeric(12,2);
BEGIN
  SELECT * INTO r FROM public.lancamentos_recorrentes
   WHERE id = p_id AND ativo
     AND public.data_geracao_recorrente(tipo, frequencia, proxima_execucao) <= p_hoje
   FOR UPDATE SKIP LOCKED;
  IF NOT FOUND THEN RETURN 0; END IF;

  v_data := r.proxima_execucao;
  v_dia := coalesce(r.dia_mes, extract(day FROM r.proxima_execucao)::int);
  WHILE public.data_geracao_recorrente(r.tipo, r.frequencia, v_data) <= p_hoje LOOP
    v_valor := CASE
      WHEN r.valor_futuro IS NOT NULL AND r.valor_futuro_a_partir <= v_data THEN r.valor_futuro
      ELSE r.valor
    END;
    IF v_data > p_hoje - 31 THEN
      v_chave := 'rec_' || r.id::text || '_' || v_data::text;
      IF r.tipo = 'receita' THEN
        INSERT INTO public.movimentacoes (telefone, tipo, valor, categoria, descricao, data, fonte, idempotency_key)
        VALUES (r.telefone, 'receita', v_valor, r.categoria, r.descricao, v_data, 'recorrente', v_chave)
        ON CONFLICT (idempotency_key) DO NOTHING;
      ELSE
        INSERT INTO public.contas_a_pagar (telefone, descricao, valor, vencimento, categoria, status, idempotency_key)
        VALUES (r.telefone, r.descricao, v_valor, v_data, r.categoria, 'pendente', v_chave)
        ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING;
      END IF;
      GET DIAGNOSTICS v_n = ROW_COUNT;
      v_gerados := v_gerados + v_n;
    END IF;
    v_data := public.proxima_data_recorrente(v_data, v_dia, r.frequencia);
  END LOOP;

  UPDATE public.lancamentos_recorrentes
     SET proxima_execucao = v_data,
         valor = CASE WHEN valor_futuro IS NOT NULL AND valor_futuro_a_partir < v_data THEN valor_futuro ELSE valor END,
         valor_futuro = CASE WHEN valor_futuro_a_partir < v_data THEN NULL ELSE valor_futuro END,
         valor_futuro_a_partir = CASE WHEN valor_futuro_a_partir < v_data THEN NULL ELSE valor_futuro_a_partir END,
         updated_at = now()
   WHERE id = r.id;
  RETURN v_gerados;
END;
$$;

CREATE OR REPLACE VIEW public.vw_contas_previstas WITH (security_invoker = true) AS
WITH RECURSIVE
  limites AS (
    SELECT (timezone('America/Sao_Paulo', now()))::date AS hoje,
           (date_trunc('month', timezone('America/Sao_Paulo', now())) + interval '13 months')::date AS horizonte
  ),
  ocorrencias AS (
    SELECT r.id AS recorrente_id, r.telefone, r.descricao,
           CASE WHEN r.valor_futuro IS NOT NULL AND r.valor_futuro_a_partir <= r.proxima_execucao THEN r.valor_futuro ELSE r.valor END AS valor,
           r.categoria, r.frequencia,
           coalesce(r.dia_mes, extract(day FROM r.proxima_execucao)::int) AS dia,
           r.proxima_execucao AS vencimento
      FROM public.lancamentos_recorrentes r, limites l
     WHERE r.ativo AND r.tipo = 'despesa' AND r.proxima_execucao < l.horizonte
    UNION ALL
    SELECT o.recorrente_id, o.telefone, o.descricao,
           CASE WHEN lr.valor_futuro IS NOT NULL AND lr.valor_futuro_a_partir <= public.proxima_data_recorrente(o.vencimento, o.dia, o.frequencia) THEN lr.valor_futuro ELSE lr.valor END,
           o.categoria, o.frequencia, o.dia,
           public.proxima_data_recorrente(o.vencimento, o.dia, o.frequencia)
      FROM ocorrencias o
      JOIN public.lancamentos_recorrentes lr ON lr.id = o.recorrente_id
      CROSS JOIN limites l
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

NOTIFY pgrst, 'reload schema';
