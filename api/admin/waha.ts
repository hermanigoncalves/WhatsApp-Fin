import { aplicarCors } from '../../lib/serverEnv';
import { exigirAdmin, lerCredencial } from '../../lib/admin/credenciais';
import { ErroCifra, MENSAGEM_ERRO_CIFRA } from '../../lib/admin/cifra';

const SESSAO_PADRAO = 'FinalZap';
const ACOES: Record<string, string> = { start: 'start', stop: 'stop', logout: 'logout' };

/** GET: status + QR Code da sessão no WAHA. POST { acao }: start/stop/logout. Só admin. */
export default async function handler(req: any, res: any) {
  aplicarCors(req, res, 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const supabase = await exigirAdmin(req, res);
    if (!supabase) return;

    const prazo = AbortSignal.timeout(25_000);

    let baseBruta, chave, sessaoBruta;
    try {
      [baseBruta, chave, sessaoBruta] = await Promise.all([
        lerCredencial(supabase, 'WAHA_URL'),
        lerCredencial(supabase, 'WAHA_API_KEY'),
        lerCredencial(supabase, 'WAHA_SESSION'),
      ]);
    } catch (e) {
      if (e instanceof ErroCifra) throw e;
      console.error('[waha] falha ao ler credenciais:', e instanceof Error ? e.name : typeof e);
      return res.status(500).json({ error: 'Erro interno ao ler a configuração.' });
    }
    const base = baseBruta?.replace(/\/+$/, '');
    if (!base || !chave || !/^https?:\/\//.test(base)) {
      return res.status(400).json({ error: 'Configure WAHA_URL e WAHA_API_KEY na tabela credenciais_servico do banco.' });
    }
    const sessao = sessaoBruta?.trim() || SESSAO_PADRAO;
    const sessaoPath = encodeURIComponent(sessao);
    let aviso: string | undefined;

    const waha = (caminho: string, init: RequestInit = {}) =>
      fetch(`${base}${caminho}`, {
        ...init,
        headers: { 'X-Api-Key': chave, Accept: 'application/json', ...init.headers },
        signal: prazo,
      });

    if (req.method === 'POST') {
      const acao = ACOES[req.body?.acao];
      if (!acao) return res.status(400).json({ error: 'Ação inválida.' });

      if (acao === 'start') {
        const atual = await waha(`/api/sessions/${sessaoPath}`);
        if (atual.status === 404) {
          const rCriar = await waha('/api/sessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: sessao, start: true }),
          });
          if (!rCriar.ok && rCriar.status !== 422) return res.status(502).json({ error: `WAHA respondeu ${rCriar.status}.` });
        } else if (atual.ok) {
          const estadoAtual = (await atual.json().catch(() => null))?.status;
          if (estadoAtual === 'FAILED') {
            let r = await waha(`/api/sessions/${sessaoPath}/restart`, { method: 'POST' });
            if (!r.ok && r.status !== 422) {
              await waha(`/api/sessions/${sessaoPath}/stop`, { method: 'POST' });
              r = await waha(`/api/sessions/${sessaoPath}/start`, { method: 'POST' });
            }
            if (!r.ok && r.status !== 422) return res.status(502).json({ error: `WAHA respondeu ${r.status}.` });
          } else if (estadoAtual !== 'WORKING' && estadoAtual !== 'SCAN_QR_CODE' && estadoAtual !== 'STARTING') {
            let r = await waha(`/api/sessions/${sessaoPath}/start`, { method: 'POST' });
            if (r.status === 422) r = await waha(`/api/sessions/${sessaoPath}/restart`, { method: 'POST' });
            if (!r.ok && r.status !== 422) return res.status(502).json({ error: `WAHA respondeu ${r.status}.` });
          }
        } else if (atual.status === 401 || atual.status === 403) {
          return res.status(502).json({ error: 'Chave do WAHA recusada.' });
        } else {
          return res.status(502).json({ error: `WAHA respondeu ${atual.status}.` });
        }
      } else {
        const r = await waha(`/api/sessions/${sessaoPath}/${acao}`, { method: 'POST' });
        if (!r.ok && r.status !== 422) return res.status(502).json({ error: `WAHA respondeu ${r.status}.` });
      }

      if (acao === 'start') {
        let urlBanco, segredoWebhook;
        let leu = true;
        try {
          [urlBanco, segredoWebhook] = (
            await Promise.all([lerCredencial(supabase, 'WAHA_WEBHOOK_URL'), lerCredencial(supabase, 'WAHA_WEBHOOK_SECRET')])
          ).map((v) => v?.trim());
        } catch (e) {
          leu = false;
          if (e instanceof ErroCifra) aviso = MENSAGEM_ERRO_CIFRA[e.codigo];
          else {
            console.error('[waha] falha ao ler credenciais:', e instanceof Error ? e.name : typeof e);
            aviso = 'Sessão iniciada, mas não foi possível ler a configuração do webhook.';
          }
        }
        if (leu && !(urlBanco && /^https:\/\/[^\s]+$/.test(urlBanco))) {
          aviso = 'Webhook não reconfigurado. Defina WAHA_WEBHOOK_URL (https) em credenciais_servico.';
        } else if (leu) {
          if (!segredoWebhook) {
            aviso = 'Webhook não reconfigurado. Defina WAHA_WEBHOOK_SECRET em credenciais_servico, crie no n8n uma credencial Header Auth separada (só para o nó de entrada) com o mesmo valor e clique em Conectar de novo.';
          } else {
            const atual = await waha(`/api/sessions/${sessaoPath}`);
            if (!atual.ok) {
              aviso = `Sessão iniciada, mas não foi possível ler a configuração atual no WAHA (HTTP ${atual.status}).`;
            } else {
              const config = {
                ...((await atual.json()).config ?? {}),
                webhooks: [{ url: urlBanco, events: ['message'], customHeaders: [{ name: 'X-Api-Key', value: segredoWebhook }] }],
              };
              const r = await waha(`/api/sessions/${sessaoPath}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: sessao, config }),
              });
              if (!r.ok) aviso = `Sessão iniciada, mas o WAHA recusou o webhook (HTTP ${r.status}).`;
            }
          }
        }
      }
    }

    const rs = await waha(`/api/sessions/${sessaoPath}`);
    if (rs.status === 401 || rs.status === 403) return res.status(502).json({ error: 'Chave do WAHA recusada.' });
    if (rs.status === 404) return res.status(200).json({ session: sessao, status: 'STOPPED', me: null, qr: null, ...(aviso && { aviso }) });
    if (!rs.ok) return res.status(502).json({ error: `WAHA respondeu ${rs.status}.` });
    const sessaoDados = await rs.json();

    let qr: string | null = null;
    if (sessaoDados.status === 'SCAN_QR_CODE') {
      const rq = await waha(`/api/${sessaoPath}/auth/qr`);
      if (rq.ok) {
        const j = await rq.json().catch(() => null);
        if (j?.data) qr = `data:${j.mimetype || 'image/png'};base64,${j.data}`;
      }
    }
    return res.status(200).json({ session: sessao, status: sessaoDados.status, me: sessaoDados.me ?? null, qr, ...(aviso && { aviso }) });
  } catch (e: any) {
    if (e instanceof ErroCifra) return res.status(500).json({ error: MENSAGEM_ERRO_CIFRA[e.codigo] });
    if (e?.name === 'TimeoutError') return res.status(504).json({ error: 'O WAHA não respondeu em 25 s. Clique em Atualizar.' });
    console.error('[waha] falha:', e?.name);
    return res.status(502).json({ error: 'Não foi possível falar com o WAHA.' });
  }
}
