-- ============================================================
-- FINALZAP: aviso de compromisso 1 hora antes
-- Aditiva e reexecutável. Rodar depois de 20261129000001_lembrete_diario.sql.
-- ============================================================

ALTER TABLE public.compromissos ADD COLUMN IF NOT EXISTS lembrete_1h_enviado_em TIMESTAMPTZ;

-- Pega e já marca os compromissos da próxima hora: duas execuções seguidas do n8n nunca avisam o mesmo.
CREATE OR REPLACE FUNCTION public.reivindicar_avisos_1h(p_minutos INT DEFAULT 60)
RETURNS TABLE (id UUID, telefone TEXT, titulo TEXT, local TEXT, inicio TIMESTAMPTZ)
LANGUAGE sql
SET search_path = public
AS $$
  UPDATE public.compromissos c
     SET lembrete_1h_enviado_em = now()
   WHERE c.id IN (
     SELECT x.id FROM public.compromissos x
      WHERE x.status = 'agendado'
        AND x.lembrete_1h_enviado_em IS NULL
        AND x.inicio > now()
        AND x.inicio <= now() + make_interval(mins => p_minutos)
        AND public.verificar_assinatura_ativa(x.telefone)
      FOR UPDATE SKIP LOCKED)
  RETURNING c.id, c.telefone, c.titulo, c.local, c.inicio;
$$;

CREATE OR REPLACE FUNCTION public.registrar_aviso_1h(
  p_telefone TEXT,
  p_compromisso_id UUID,
  p_status TEXT,
  p_erro TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE sql
SET search_path = public
AS $$
  INSERT INTO public.logs_lembrete (telefone, tipo_lembrete, status, erro, detalhes)
  VALUES (p_telefone, 'lembrete_personalizado', p_status, p_erro,
          jsonb_build_object('aviso', '1h', 'compromisso_id', p_compromisso_id));
  SELECT TRUE;
$$;

REVOKE ALL ON FUNCTION public.reivindicar_avisos_1h(INT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.registrar_aviso_1h(TEXT, UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reivindicar_avisos_1h(INT) TO service_role;
GRANT EXECUTE ON FUNCTION public.registrar_aviso_1h(TEXT, UUID, TEXT, TEXT) TO service_role;
