-- Cadastro de recorrente pelo agente do WhatsApp sem erro na chamada repetida.
-- O nó do n8n (Supabase, insert) grava nesta view em vez da tabela. Se a idempotency_key já existe para o
-- mesmo telefone, nada é gravado e a view devolve a linha existente, como se tivesse acabado de criar.
-- Antes, a segunda chamada batia no índice único e o agente respondia "não consegui", mesmo com o item salvo.

CREATE OR REPLACE VIEW public.vw_recorrentes_whatsapp WITH (security_invoker = true) AS
SELECT id, telefone, tipo, valor, categoria, descricao, frequencia, proxima_execucao, dia_mes, ativo,
       idempotency_key, created_at, updated_at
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
         r.ativo, r.idempotency_key, r.created_at, r.updated_at
    INTO NEW
    FROM public.lancamentos_recorrentes r
   WHERE r.id = v_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_recorrente_whatsapp_inserir ON public.vw_recorrentes_whatsapp;
CREATE TRIGGER tr_recorrente_whatsapp_inserir INSTEAD OF INSERT ON public.vw_recorrentes_whatsapp
  FOR EACH ROW EXECUTE FUNCTION public.recorrente_whatsapp_inserir();

REVOKE ALL ON public.vw_recorrentes_whatsapp FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.vw_recorrentes_whatsapp TO service_role;
REVOKE ALL ON FUNCTION public.recorrente_whatsapp_inserir() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
