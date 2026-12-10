import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enviarAlertas, resolverChatAlerta } from '../lib/backup/alertas.ts';

test('[R-012] envia aos dois responsáveis, preserva sucesso parcial e retenta somente o destino pendente', async () => {
  const enviados = new Set<string>();
  const chamadas: string[] = [];
  const deps = {claim:async (p:string)=>!enviados.has(p),finalizar:async(p:string,ok:boolean)=>{if(ok)enviados.add(p);},
    enviar:async(p:string)=>{chamadas.push(p);if(p==='b' && chamadas.length===2)throw new Error('canal fora');}};
  await assert.rejects(enviarAlertas(['a','b'],deps),/ALERTA_ENVIO_FALHOU/);
  assert.deepEqual([...enviados],['a']);
  await enviarAlertas(['a','b'],deps);
  assert.deepEqual(chamadas,['a','b','b']);
  assert.equal(enviados.size,2);
});

test('[R-012] usa o chatId confirmado pelo WAHA para o mesmo número brasileiro com ou sem nono dígito', async()=>{
  const chamadas=[];
  const destino=await resolverChatAlerta('https://finalzap-waha.w2n09k.easypanel.host','FinalZap','ficticio','5533984282601',async url=>{
    chamadas.push(new URL(url).searchParams.get('phone'));
    return new Response(JSON.stringify(chamadas.length===1?{numberExists:false}:{numberExists:true,chatId:'123456789@lid',pn:'553384282601@c.us'}));
  });
  assert.equal(destino,'123456789@lid');
  assert.deepEqual(chamadas,['5533984282601','553384282601']);
});

test('[R-012] não envia para número não confirmado, grupo ou telefone divergente', async()=>{
  for(const resposta of [{numberExists:false},{numberExists:true,chatId:'123@g.us'},{numberExists:true,chatId:'5511999990000@c.us'}]){
    await assert.rejects(resolverChatAlerta('https://finalzap-waha.w2n09k.easypanel.host','FinalZap','ficticio','5533984282601',async()=>new Response(JSON.stringify(resposta))));
  }
});

test('[R-012] não envia sem reivindicar o destino e não declara sucesso quando não grava confirmação', async () => {
  let chamadas = 0;
  await enviarAlertas(['a'],{claim:async()=>false,enviar:async()=>{chamadas++;},finalizar:async()=>{}});
  assert.equal(chamadas,0);
  await assert.rejects(enviarAlertas(['a'],{claim:async()=>true,enviar:async()=>{},finalizar:async()=>{throw new Error('banco indisponível');}}),/ALERTA_ENVIO_FALHOU/);
});
