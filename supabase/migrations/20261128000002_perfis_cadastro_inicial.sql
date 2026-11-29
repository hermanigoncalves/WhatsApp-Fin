-- Estado do cadastro inicial (ganhos e contas fixas) feito pelo agente no WhatsApp.
ALTER TABLE public.perfis ADD COLUMN IF NOT EXISTS cadastro_inicial TEXT NOT NULL DEFAULT 'pendente';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'perfis_cadastro_inicial_check') THEN
    ALTER TABLE public.perfis
      ADD CONSTRAINT perfis_cadastro_inicial_check CHECK (cadastro_inicial IN ('pendente', 'concluido', 'pulado'));
  END IF;
END $$;

UPDATE public.perfis p
   SET cadastro_inicial = 'concluido'
 WHERE p.cadastro_inicial = 'pendente'
   AND (EXISTS (SELECT 1 FROM public.lancamentos_recorrentes r
                 WHERE public.normalizar_telefone_br(r.telefone) = public.normalizar_telefone_br(p.telefone))
     OR EXISTS (SELECT 1 FROM public.movimentacoes m
                 WHERE public.normalizar_telefone_br(m.telefone) = public.normalizar_telefone_br(p.telefone)));
