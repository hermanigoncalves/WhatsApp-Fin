import { randomUUID } from 'node:crypto';
import { clienteServico, segredoConfere } from '../../lib/serverEnv';
import { lerCredencial } from '../../lib/admin/credenciais';
import { gerarPacote, coletarStorage } from '../../lib/backup/pacote';
import { enviarAlertas, resolverChatAlerta } from '../../lib/backup/alertas';
import { PROJETO_BACKUP, PASTA_BACKUP, diaBackup, consultaAdministrativa, validarArquivoDrive, ALERTAS_BACKUP, backupPendente } from '../../lib/backup/exportacao';

const HOOK = 'https://finalzap-n8n.w2n09k.easypanel.host/webhook/finalzap-backup-receber';
const segredo = () => process.env.N8N_EMAIL_WEBHOOK_SECRET;
const tabela = (s: any) => s.from('backup_execucoes');
export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET','POST'].includes(req.method)) return res.status(405).json({ error: 'Método não permitido' });
  const cron = segredoConfere(req.headers?.authorization, process.env.CRON_SECRET ? 'Bearer ' + process.env.CRON_SECRET : undefined);
  if (!cron && !segredoConfere(req.headers?.['x-webhook-secret'], segredo())) return res.status(401).json({ error: 'Não autorizado' });
  if (process.env.BACKUP_ENABLED !== 'true') return res.status(503).json({ ok: false, error: 'BACKUP_AGUARDANDO_VALIDACAO' });
  let s: ReturnType<typeof clienteServico> | undefined;
  const dia = diaBackup();
  const action = req.method === 'GET' ? (cron ? 'monitorar' : 'executar') : req.body?.action;
  let jobId: string | undefined;
  let lease: string | undefined;
  try {
    s = clienteServico();
    if (action === 'confirmar') {
      const { id, lease_token, arquivo, expected } = req.body;
      if (typeof id !== 'string' || typeof lease_token !== 'string') return res.status(400).json({ error: 'Identificação ausente' });
      const { data: job, error } = await tabela(s).select('*').eq('id',id).eq('projeto',PROJETO_BACKUP).eq('lease_token',lease_token).single();
      if (error || !job) return res.status(409).json({ error: 'Tentativa não está ativa' });
      if (job.status === 'concluido' && job.arquivo_id === arquivo?.id && job.md5 === arquivo?.md5Checksum) return res.status(200).json({ ok: true, id: job.id, repetido: true });
      if (job.status !== 'executando') return res.status(409).json({ error: 'Tentativa não está ativa' });
      validarArquivoDrive(arquivo, { folder: PASTA_BACKUP, name: 'finalzap-' + job.dia + '.zip', size: expected?.size, md5: expected?.md5 });
      const { data, error: updateError } = await tabela(s).update({ status: 'concluido', finalizado_em: new Date().toISOString(),
        arquivo_id: arquivo.id, arquivo_nome: arquivo.name, tamanho: Number(arquivo.size), md5: arquivo.md5Checksum })
        .eq('id',id).eq('lease_token',lease_token).eq('status','executando').select('id');
      if (updateError || !data?.length) throw new Error('CONFIRMACAO_NAO_GRAVADA');
      return res.status(200).json({ ok: true, id: job.id });
    }
    if (action === 'monitorar') {
      const { data, error } = await tabela(s).select('*').eq('projeto',PROJETO_BACKUP).eq('dia',dia).maybeSingle();
      if (error) throw new Error('MONITOR_LEITURA_FALHOU');
      if (data?.status === 'concluido') return res.status(200).json({ ok: true, dia, backup: 'concluido' });
      if (!backupPendente(data)) return res.status(200).json({ ok: true, dia, backup: 'aguardando_janela' });
      const { error: insertError } = await tabela(s).upsert({ projeto: PROJETO_BACKUP, dia, status: 'falhou', lease_token: randomUUID(), erro_codigo: 'BACKUP_NAO_CONFIRMADO' },
        { onConflict: 'projeto,dia', ignoreDuplicates: true });
      if (insertError) throw new Error('MONITOR_REGISTRO_FALHOU');
      await alertar(s, dia);
      return res.status(200).json({ ok: false, dia, backup: 'nao_confirmado' });
    }
    if (action !== 'executar') return res.status(400).json({ error: 'Ação inválida' });
    lease = randomUUID();
    const id = randomUUID();
    const { data: criado, error: insertError } = await tabela(s).upsert({ id, projeto: PROJETO_BACKUP, dia, status:'executando', lease_token:lease },
      { onConflict: 'projeto,dia', ignoreDuplicates: true }).select('*');
    if (insertError) throw new Error('CONTROLE_BACKUP_INDISPONIVEL');
    let job = criado?.[0];
    if (!job) {
      const { data: anterior, error } = await tabela(s).select('*').eq('projeto',PROJETO_BACKUP).eq('dia',dia).single();
      if (error || !anterior) throw new Error('CONTROLE_BACKUP_INDISPONIVEL');
      if (anterior.status === 'concluido') return res.status(200).json({ ok: true, repetido: true, arquivo_id: anterior.arquivo_id });
      if (anterior.status === 'executando' && Date.now() - Date.parse(anterior.iniciado_em) < 30*60000) return res.status(202).json({ ok: true, em_andamento: true });
      const { data: retomado, error: erroRetomada } = await tabela(s).update({ status:'executando', lease_token:lease, iniciado_em:new Date().toISOString(), finalizado_em:null, erro_codigo:null })
        .eq('id',anterior.id).eq('lease_token',anterior.lease_token).eq('status',anterior.status).select('*');
      if (erroRetomada || !retomado?.length) return res.status(409).json({ error:'Execução já reivindicada' });
      job = retomado[0];
    }
    jobId = job.id;
    const token = await lerCredencial(s, 'SUPABASE_BACKUP_TOKEN');
    if (!token) throw new Error('TOKEN_BACKUP_AUSENTE');
    const payload = await gerarPacote({ token, sql: sql => consultaAdministrativa(token,sql), storage: banco => coletarStorage(s,banco) });
    const response = await fetch(HOOK, { method:'POST',headers:{'Content-Type':'application/json','x-webhook-secret':segredo()!},
      body:JSON.stringify({ id:job.id, lease_token:lease, ...payload }),signal:AbortSignal.timeout(120000),redirect:'error' });
    if (!response.ok) throw new Error('ENVIO_N8N_FALHOU');
    const { data: confirmado, error } = await tabela(s).select('status,arquivo_id').eq('id',job.id).eq('lease_token',lease).single();
    if (error || confirmado?.status !== 'concluido') throw new Error('ARQUIVO_DRIVE_NAO_CONFIRMADO');
    return res.status(200).json({ ok:true, id:job.id, arquivo_id:confirmado.arquivo_id });
  } catch (e: any) {
    const codigo = /^[A-Z0-9_]+$/.test(e?.message ?? '') ? e.message : 'BACKUP_FALHOU';
    if (s && jobId && lease) await tabela(s).update({status:'falhou',erro_codigo:codigo,finalizado_em:new Date().toISOString()})
      .eq('id',jobId).eq('lease_token',lease).eq('status','executando');
    if (s && jobId) {
      try { await alertar(s,dia); }
      catch { console.error('[backup]', 'ALERTA_ENVIO_FALHOU'); }
    }
    console.error('[backup]', codigo);
    return res.status(503).json({ ok:false, error:codigo });
  }
}

async function alertar(s: any, dia: string) {
  const [base,key,session] = await Promise.all([lerCredencial(s,'WAHA_URL'),lerCredencial(s,'WAHA_API_KEY'),lerCredencial(s,'WAHA_SESSION')]);
  if (!base || !key || new URL(base).origin !== 'https://finalzap-waha.w2n09k.easypanel.host') throw new Error('CANAL_ALERTA_INDISPONIVEL');
  const token = randomUUID();
  const ler = async () => {
    const { data, error } = await tabela(s).select('id,alertas,status').eq('projeto',PROJETO_BACKUP).eq('dia',dia).single();
    if (error || !data) throw new Error('ALERTA_CONTROLE_FALHOU');
    return data;
  };
  const gravar = async (atual: any, alertas: any) => {
    const { data, error } = await tabela(s).update({alertas}).eq('id',atual.id).eq('alertas',JSON.stringify(atual.alertas)).neq('status','concluido').select('id');
    if (error) throw new Error('ALERTA_REGISTRO_FALHOU');
    return Boolean(data?.length);
  };
  await enviarAlertas(ALERTAS_BACKUP, {
    claim: async telefone => {
      for (let tentativa=0; tentativa<3; tentativa++) {
        const atual = await ler();
        const estado = atual.alertas?.[telefone];
        if (atual.status==='concluido' || typeof estado==='string' || estado?.status==='enviado' ||
            (estado?.status==='enviando' && Date.now()-Date.parse(estado.desde)<120000)) return false;
        if (await gravar(atual,{...atual.alertas,[telefone]:{status:'enviando',token,desde:new Date().toISOString()}})) return true;
      }
      throw new Error('ALERTA_CONCORRENTE');
    },
    enviar: async telefone => {
      const chatId=await resolverChatAlerta(base,session || 'FinalZap',key,telefone);
      const r = await fetch(new URL('/api/sendText',base), { method:'POST',headers:{'X-Api-Key':key,'Content-Type':'application/json'},
      body:JSON.stringify({ session:session || 'FinalZap',chatId,text:'⚠️ FinalZap: o backup de '+dia+' ainda não foi confirmado no Google Drive. Verifique o fluxo de backup no n8n.' }),
      signal:AbortSignal.timeout(15000),redirect:'error' });
      if (!r.ok) throw new Error('ALERTA_ENVIO_FALHOU');
    },
    finalizar: async (telefone, enviado) => {
      for (let tentativa=0; tentativa<3; tentativa++) {
        const atual = await ler();
        if (atual.status==='concluido') return;
        if (atual.alertas?.[telefone]?.token!==token) throw new Error('ALERTA_LEASE_DIVERGENTE');
        const alertas = {...atual.alertas};
        if (enviado) alertas[telefone]={status:'enviado',em:new Date().toISOString()};
        else delete alertas[telefone];
        if (await gravar(atual,alertas)) return;
      }
      throw new Error('ALERTA_REGISTRO_FALHOU');
    },
  });
}
