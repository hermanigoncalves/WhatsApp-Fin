import { aplicarCors } from '../../lib/serverEnv';
import { exigirAdmin, lerCredencial } from '../../lib/admin/credenciais';
import { ErroCifra, MENSAGEM_ERRO_CIFRA } from '../../lib/admin/cifra';

const SESSION_DEFAULT = 'PedeAI';

function validarUrl(raw?: string) {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.endsWith('.easypanel.host')) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export default async function handler(req: any, res: any) {
  aplicarCors(req, res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const supabase = await exigirAdmin(req, res);
    if (!supabase) return;

    const [urlBruta, apiKey, sessionBruta] = await Promise.all([
      lerCredencial(supabase, 'WAHA_PEDEAI_URL'),
      lerCredencial(supabase, 'WAHA_PEDEAI_API_KEY'),
      lerCredencial(supabase, 'WAHA_PEDEAI_SESSION'),
    ]);
    const base = validarUrl(urlBruta?.trim());
    if (!base || !apiKey) return res.status(400).json({ error: 'Configure a URL e a chave da instância PedeAI.' });

    const session = sessionBruta?.trim() || SESSION_DEFAULT;
    const prazo = AbortSignal.timeout(15_000);
    const waha = (path: string, init: RequestInit = {}) => fetch(`${base}${path}`, {
      ...init,
      headers: { 'X-Api-Key': apiKey, Accept: 'application/json', ...init.headers },
      signal: prazo,
    });

    if (req.method === 'POST') {
      const phone = typeof req.body?.phone === 'string' ? req.body.phone.replace(/\D/g, '') : '';
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      if (!/^\d{10,15}$/.test(phone)) return res.status(400).json({ error: 'Informe um telefone com DDI e DDD, somente números.' });
      if (!text || text.length > 1500) return res.status(400).json({ error: 'A mensagem precisa ter de 1 a 1500 caracteres.' });

      const result = await waha('/api/sendText', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session, chatId: `${phone}@c.us`, text }),
      });
      if (result.status === 401 || result.status === 403) return res.status(502).json({ error: 'A chave da instância PedeAI foi recusada.' });
      if (!result.ok) return res.status(502).json({ error: `A instância PedeAI respondeu HTTP ${result.status}.` });
      return res.status(200).json({ sent: true });
    }

    const result = await waha(`/api/sessions/${encodeURIComponent(session)}`);
    if (result.status === 401 || result.status === 403) return res.status(502).json({ error: 'A chave da instância PedeAI foi recusada.' });
    if (result.status === 404) return res.status(200).json({ session, status: 'STOPPED', me: null });
    if (!result.ok) return res.status(502).json({ error: `A instância PedeAI respondeu HTTP ${result.status}.` });
    const data = await result.json();
    return res.status(200).json({ session, status: data.status, me: data.me ?? null });
  } catch (error: any) {
    if (error instanceof ErroCifra) return res.status(500).json({ error: MENSAGEM_ERRO_CIFRA[error.codigo] });
    if (error?.name === 'TimeoutError') return res.status(504).json({ error: 'A instância PedeAI não respondeu em 15 segundos.' });
    console.error('[waha-pedeai] falha:', error?.name);
    return res.status(502).json({ error: 'Não foi possível falar com a instância PedeAI.' });
  }
}
