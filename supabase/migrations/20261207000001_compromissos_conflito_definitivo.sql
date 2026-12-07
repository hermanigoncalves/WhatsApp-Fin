-- ============================================================
-- FINALZAP: correção definitiva de conflitos na tabela public.compromissos
-- Idempotente e aditiva. Não apaga registros, não altera IDs e preserva RLS/dados.
-- ============================================================

-- 1. Função de validação transacional de conflitos (INSERT e UPDATE)
CREATE OR REPLACE FUNCTION public.tr_compromissos_conflito()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_tel_norm TEXT;
  v_old_tel_norm TEXT;
  v_excecao_autorizada BOOLEAN;
  v_conflito RECORD;
  v_horario_fmt TEXT;
BEGIN
  -- Preserva a rejeição nativa da constraint CHECK (fim > inicio).
  IF NEW.fim IS NULL OR NEW.inicio IS NULL OR NEW.fim <= NEW.inicio THEN
    RETURN NEW;
  END IF;

  -- Exceção de conflito só é aceita mediante autorização explícita controlada no banco.
  v_excecao_autorizada := COALESCE(
    COALESCE(NEW.permitir_conflito, FALSE) IS TRUE
    AND COALESCE(current_setting('app.autorizar_conflito_agenda', true), '') = 'AUTORIZADO'
    AND current_user IN ('postgres', 'supabase_admin'),
    FALSE
  );

  IF NOT v_excecao_autorizada THEN
    NEW.permitir_conflito := FALSE;
  END IF;

  -- Registros cancelados ou concluídos não participam da verificação de conflito ativo.
  IF NEW.status IS DISTINCT FROM 'agendado' THEN
    RETURN NEW;
  END IF;

  v_tel_norm := COALESCE(public.normalizar_telefone_br(NEW.telefone), NEW.telefone);

  -- Lock transacional por usuário (telefone normalizado) para evitar condição de corrida.
  IF TG_OP = 'UPDATE' THEN
    v_old_tel_norm := COALESCE(public.normalizar_telefone_br(OLD.telefone), OLD.telefone);
    IF v_old_tel_norm IS DISTINCT FROM v_tel_norm THEN
      PERFORM pg_advisory_xact_lock(
        hashtextextended('compromissos_conflito:' || LEAST(v_old_tel_norm, v_tel_norm), 0)
      );
      PERFORM pg_advisory_xact_lock(
        hashtextextended('compromissos_conflito:' || GREATEST(v_old_tel_norm, v_tel_norm), 0)
      );
    ELSE
      PERFORM pg_advisory_xact_lock(
        hashtextextended('compromissos_conflito:' || v_tel_norm, 0)
      );
    END IF;
  ELSE
    PERFORM pg_advisory_xact_lock(
      hashtextextended('compromissos_conflito:' || v_tel_norm, 0)
    );
  END IF;

  IF NOT v_excecao_autorizada THEN
    SELECT
      c.id,
      c.titulo,
      c.inicio,
      c.fim
    INTO v_conflito
    FROM public.compromissos c
    WHERE COALESCE(public.normalizar_telefone_br(c.telefone), c.telefone) = v_tel_norm
      AND c.status = 'agendado'
      AND (TG_OP = 'INSERT' OR c.id <> OLD.id)
      AND c.inicio < NEW.fim
      AND c.fim > NEW.inicio
    ORDER BY c.inicio ASC
    LIMIT 1;

    IF FOUND THEN
      IF (v_conflito.fim - v_conflito.inicio) <= interval '1 minute' THEN
        v_horario_fmt := to_char(timezone('America/Sao_Paulo', v_conflito.inicio), 'DD/MM/YYYY HH24:MI');
      ELSE
        v_horario_fmt :=
          to_char(timezone('America/Sao_Paulo', v_conflito.inicio), 'DD/MM/YYYY HH24:MI')
          || '-' ||
          to_char(timezone('America/Sao_Paulo', v_conflito.fim), 'HH24:MI');
      END IF;

      RAISE EXCEPTION 'CONFLITO_HORARIO: Já existe compromisso neste horário: % (%).',
        v_conflito.titulo, v_horario_fmt
        USING ERRCODE = 'exclusion_violation',
              DETAIL = format('compromisso_conflitante_id=%s', v_conflito.id);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 2. Trigger de conflito (preserva tr_compromissos_a_telefone e tr_compromissos_updated)
DROP TRIGGER IF EXISTS tr_compromissos_b_conflito ON public.compromissos;
CREATE TRIGGER tr_compromissos_b_conflito
  BEFORE INSERT OR UPDATE OF telefone, inicio, fim, status, permitir_conflito
  ON public.compromissos
  FOR EACH ROW
  EXECUTE FUNCTION public.tr_compromissos_conflito();

-- 3. Índice parcial B-tree funcional para consulta de conflitos por telefone normalizado
CREATE INDEX IF NOT EXISTS idx_compromissos_tel_norm_periodo
  ON public.compromissos ((COALESCE(public.normalizar_telefone_br(telefone), telefone)), inicio, fim)
  WHERE status = 'agendado';

-- 4. Constraint física EXCLUDE USING gist (quando btree_gist estiver disponível)
DO $$
DECLARE
  v_ext_schema TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'btree_gist') THEN
    CREATE EXTENSION IF NOT EXISTS btree_gist;

    SELECT n.nspname
      INTO v_ext_schema
      FROM pg_extension e
      JOIN pg_namespace n ON n.oid = e.extnamespace
     WHERE e.extname = 'btree_gist';

    IF v_ext_schema IS NOT NULL THEN
      EXECUTE format('SET LOCAL search_path = public, %I, pg_catalog', v_ext_schema);
    END IF;

    IF NOT EXISTS (
      SELECT 1
        FROM pg_constraint
       WHERE conrelid = 'public.compromissos'::regclass
         AND conname = 'compromissos_sem_conflito_horario_excl'
    ) THEN
      ALTER TABLE public.compromissos
        ADD CONSTRAINT compromissos_sem_conflito_horario_excl
        EXCLUDE USING gist (
          (COALESCE(public.normalizar_telefone_br(telefone), telefone)) WITH =,
          tstzrange(inicio, fim, '[)') WITH &&
        )
        WHERE (status = 'agendado' AND NOT permitir_conflito);
    END IF;
  ELSE
    RAISE NOTICE 'Extensão btree_gist indisponível neste ambiente; proteção mantida via lock transacional e trigger.';
  END IF;
END $$;
