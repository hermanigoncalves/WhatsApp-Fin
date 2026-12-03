-- Compromisso não tem horário de término (R-004): o fim interno passa a ser inicio + 1 minuto.
-- Encurta os compromissos agendados antigos (gravados com 60 min) e guarda o fim anterior para desfazer.
-- Desfazer: UPDATE public.compromissos c SET fim = b.fim FROM public.backup_compromissos_fim_20261203 b WHERE c.id = b.id;

CREATE TABLE IF NOT EXISTS public.backup_compromissos_fim_20261203 AS
  SELECT id, fim FROM public.compromissos
   WHERE status = 'agendado' AND fim <> inicio + interval '1 minute';
ALTER TABLE public.backup_compromissos_fim_20261203 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.backup_compromissos_fim_20261203 FROM PUBLIC, anon, authenticated;

-- Encurtar nunca cria sobreposição nova; sem o gatilho, dois compromissos antigos já confirmados no mesmo início não travam o UPDATE.
ALTER TABLE public.compromissos DISABLE TRIGGER tr_compromissos_b_conflito;
UPDATE public.compromissos
   SET fim = inicio + interval '1 minute'
 WHERE status = 'agendado' AND fim <> inicio + interval '1 minute';
ALTER TABLE public.compromissos ENABLE TRIGGER tr_compromissos_b_conflito;
