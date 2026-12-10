export async function enviarAlertas(destinos: readonly string[], deps: {
  claim: (telefone: string) => Promise<boolean>;
  enviar: (telefone: string) => Promise<void>;
  finalizar: (telefone: string, enviado: boolean) => Promise<void>;
}) {
  let falhou = false;
  for (const telefone of destinos) {
    try {
      if (!await deps.claim(telefone)) continue;
      let enviado = false;
      try { await deps.enviar(telefone); enviado = true; }
      finally { await deps.finalizar(telefone, enviado); }
    } catch { falhou = true; }
  }
  if (falhou) throw new Error('ALERTA_ENVIO_FALHOU');
}

export async function resolverChatAlerta(base: string, session: string, key: string, telefone: string,
  requisitar: (url: string, init?: RequestInit) => Promise<Response> = fetch) {
  if (new URL(base).origin!=='https://finalzap-waha.w2n09k.easypanel.host' || !/^55\d{11}$/.test(telefone)) throw new Error('ALERTA_DESTINO_INVALIDO');
  const normalizar=(n: string)=>n.length===12 && n.startsWith('55')?n.slice(0,4)+'9'+n.slice(4):n;
  const variantes=[telefone];
  if(telefone[4]==='9') variantes.push(telefone.slice(0,4)+telefone.slice(5));
  for(const phone of variantes){
    const url=new URL('/api/contacts/check-exists',base);
    url.searchParams.set('phone',phone);url.searchParams.set('session',session);
    const r=await requisitar(url.toString(),{headers:{'X-Api-Key':key},signal:AbortSignal.timeout(15000),redirect:'error'});
    if(!r.ok)throw new Error('ALERTA_CONSULTA_DESTINO_FALHOU');
    const contato=await r.json();
    if(contato.numberExists===false)continue;
    if(contato.numberExists!==true || typeof contato.chatId!=='string' || !/^\d+@(c\.us|s\.whatsapp\.net|lid)$/.test(contato.chatId))throw new Error('ALERTA_DESTINO_INVALIDO');
    const pn=contato.pn ?? (!contato.chatId.endsWith('@lid')?contato.chatId:null);
    if(pn && (typeof pn!=='string' || !/^\d+@(c\.us|s\.whatsapp\.net)$/.test(pn) || normalizar(pn.split('@')[0])!==telefone))throw new Error('ALERTA_DESTINO_DIVERGENTE');
    return contato.chatId;
  }
  throw new Error('ALERTA_DESTINO_NAO_REGISTRADO');
}
