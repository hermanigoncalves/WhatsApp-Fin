CREATE TABLE IF NOT EXISTS public.waha_eventos_dedup (
  message_id TEXT NOT NULL,
  telefone TEXT NOT NULL,
  recebido_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  expira_em TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (telefone, message_id)
);

CREATE INDEX IF NOT EXISTS idx_waha_eventos_dedup_expira_em
  ON public.waha_eventos_dedup (expira_em);

ALTER TABLE public.waha_eventos_dedup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.waha_eventos_dedup FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.waha_eventos_dedup TO service_role;

CREATE OR REPLACE FUNCTION public.registrar_evento_waha_dedup(
  p_message_id TEXT,
  p_telefone TEXT,
  p_ttl_horas INTEGER DEFAULT 24
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_message_id TEXT := nullif(btrim(p_message_id), '');
  v_telefone TEXT := nullif(btrim(p_telefone), '');
  v_ttl_horas INTEGER := greatest(1, least(coalesce(p_ttl_horas, 24), 168));
  v_novo_evento BOOLEAN;
BEGIN
  -- Sem a chave completa não há como deduplicar com segurança: deixa seguir.
  IF v_message_id IS NULL OR v_telefone IS NULL THEN
    RETURN TRUE;
  END IF;

  DELETE FROM public.waha_eventos_dedup
   WHERE expira_em <= now();

  INSERT INTO public.waha_eventos_dedup AS evento (
    message_id, telefone, recebido_em, expira_em
  )
  VALUES (
    v_message_id,
    v_telefone,
    now(),
    now() + make_interval(hours => v_ttl_horas)
  )
  ON CONFLICT (telefone, message_id)
  DO UPDATE SET
    recebido_em = EXCLUDED.recebido_em,
    expira_em = EXCLUDED.expira_em
  WHERE evento.expira_em <= now()
  RETURNING TRUE INTO v_novo_evento;

  RETURN coalesce(v_novo_evento, FALSE);
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_evento_waha_dedup(TEXT, TEXT, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_evento_waha_dedup(TEXT, TEXT, INTEGER)
  TO service_role;

NOTIFY pgrst, 'reload schema';
