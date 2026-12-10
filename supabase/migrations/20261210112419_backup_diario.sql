CREATE TABLE IF NOT EXISTS public.backup_execucoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  projeto text NOT NULL CHECK (projeto = 'xtpdfqvjffpukiwqciso'),
  dia date NOT NULL,
  status text NOT NULL CHECK (status IN ('executando','concluido','falhou')),
  lease_token uuid NOT NULL,
  iniciado_em timestamptz NOT NULL DEFAULT now(),
  finalizado_em timestamptz,
  arquivo_id text,
  arquivo_nome text,
  tamanho bigint,
  md5 text,
  erro_codigo text,
  alertas jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (projeto, dia),
  CHECK (status <> 'concluido' OR (arquivo_id IS NOT NULL AND tamanho IS NOT NULL AND tamanho > 0 AND md5 IS NOT NULL AND md5 ~ '^[a-f0-9]{32}$' AND finalizado_em IS NOT NULL))
);
ALTER TABLE public.backup_execucoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.backup_execucoes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.backup_execucoes TO service_role;
ALTER TABLE public.credenciais_servico DROP CONSTRAINT IF EXISTS credenciais_servico_chave_check;
ALTER TABLE public.credenciais_servico ADD CONSTRAINT credenciais_servico_chave_check CHECK (chave IN (
 'OPENAI_ADMIN_KEY','WAHA_URL','WAHA_API_KEY','WAHA_WEBHOOK_SECRET','WAHA_WEBHOOK_URL','WAHA_SESSION',
 'WAHA_PEDEAI_URL','WAHA_PEDEAI_API_KEY','WAHA_PEDEAI_SESSION','SUPABASE_BACKUP_TOKEN'
));
NOTIFY pgrst, 'reload schema';
