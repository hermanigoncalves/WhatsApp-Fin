import type { SupabaseClient } from '@supabase/supabase-js';
import { validateJwtAuth } from '../auth/jwtAuth';
import { clienteServico } from '../serverEnv';
import { prepararLeitura } from './cifra';

export const CHAVES_CREDENCIAL = [
  'OPENAI_ADMIN_KEY', 'WAHA_URL', 'WAHA_API_KEY', 'WAHA_WEBHOOK_SECRET', 'WAHA_WEBHOOK_URL', 'WAHA_SESSION',
  'WAHA_PEDEAI_URL', 'WAHA_PEDEAI_API_KEY', 'WAHA_PEDEAI_SESSION',
  'SUPABASE_BACKUP_TOKEN',
] as const;
export type ChaveCredencial = (typeof CHAVES_CREDENCIAL)[number];

export async function lerCredencial(supabase: SupabaseClient, chave: ChaveCredencial): Promise<string | undefined> {
  const { data, error } = await supabase.from('credenciais_servico').select('valor').eq('chave', chave).maybeSingle();
  if (error) throw error;
  const { valor, recifrar } = prepararLeitura(data?.valor, process.env[chave], process.env.CREDENCIAIS_ENCRYPTION_KEY);
  if (recifrar) {
    const { error: erroGravacao } = await supabase.from('credenciais_servico').update({ valor: recifrar, atualizado_em: new Date().toISOString() }).eq('chave', chave).eq('valor', data!.valor);
    if (erroGravacao) console.error('[credenciais] recifrar falhou:', chave);
  }
  return valor;
}

export async function exigirAdmin(req: any, res: any): Promise<SupabaseClient | null> {
  const auth = await validateJwtAuth(req);
  if (!auth.user) {
    res.status(auth.statusCode).json({ error: auth.error });
    return null;
  }
  // O papel é lido do banco com a chave de serviço, nunca do navegador.
  const supabase = clienteServico();
  const { data: perfil, error: erroPerfil } = await supabase.from('perfis').select('role').eq('auth_id', auth.user.id).maybeSingle();
  if (erroPerfil) {
    console.error('[exigirAdmin] falha ao ler perfis:', erroPerfil.message);
    res.status(500).json({ error: 'Falha ao verificar permissão de administrador.' });
    return null;
  }
  if (perfil?.role !== 'admin') {
    res.status(403).json({ error: 'Acesso negado.' });
    return null;
  }
  return supabase;
}
