-- ============================================================
-- FINALZAP: lembrete diário (contas + compromissos numa mensagem só)
-- Aditiva e reexecutável. Rodar depois de 20261128000004_contas_fixas_dia_1.sql.
-- ============================================================

ALTER TABLE public.compromissos ADD COLUMN IF NOT EXISTS lembrete_enviado_em TIMESTAMPTZ;

-- Uma chamada por mensagem: grava o log e, se enviou, marca contas e compromissos avisados.
CREATE OR REPLACE FUNCTION public.registrar_lembrete_do_dia(
  p_telefone TEXT,
  p_status TEXT,
  p_tipo TEXT,
  p_conta_ids UUID[] DEFAULT '{}',
  p_compromisso_ids UUID[] DEFAULT '{}',
  p_erro TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF p_status = 'enviado' THEN
    UPDATE public.contas_a_pagar SET lembrete_enviado_em = now()
     WHERE id = ANY(COALESCE(p_conta_ids, '{}')) AND telefone = p_telefone;
    UPDATE public.compromissos SET lembrete_enviado_em = now()
     WHERE id = ANY(COALESCE(p_compromisso_ids, '{}')) AND telefone = p_telefone;
  END IF;

  INSERT INTO public.logs_lembrete (telefone, conta_id, tipo_lembrete, status, erro, detalhes)
  VALUES (
    p_telefone,
    (SELECT id FROM public.contas_a_pagar WHERE id = (COALESCE(p_conta_ids, '{}'))[1]),
    p_tipo,
    p_status,
    p_erro,
    jsonb_build_object('conta_ids', COALESCE(p_conta_ids, '{}'), 'compromisso_ids', COALESCE(p_compromisso_ids, '{}'))
  );
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_lembrete_do_dia(TEXT, TEXT, TEXT, UUID[], UUID[], TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_lembrete_do_dia(TEXT, TEXT, TEXT, UUID[], UUID[], TEXT) TO service_role;
