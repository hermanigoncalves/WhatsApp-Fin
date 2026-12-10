import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const fluxo=JSON.parse(readFileSync(new URL('../n8n/finalzap-backup-receber.json',import.meta.url),'utf8'));
test('[R-011] ZIP contorna Crypto e volta com checksum antes do upload',()=>{
  const entradas=fluxo.connections['Compactar backup em ZIP'].main[0];
  assert.ok(entradas.some(c=>c.node==='Juntar ZIP e checksum' && c.index===0));
  assert.ok(fluxo.connections['Calcular hash do ZIP'].main[0].some(c=>c.node==='Juntar ZIP e checksum' && c.index===1));
  const medir=fluxo.nodes.find(n=>n.name==='Medir ZIP nativo');
  assert.equal(medir.parameters.options.stripBinary,false);
  const formula=medir.parameters.jsonOutput.replace(/^=\{\{|\}\}$/g,'');
  const calcular=new Function('$json','$','return ('+formula+')');
  for(let n=1;n<=32;n++){
    const r=calcular({zip_base64:Buffer.alloc(n).toString('base64')},()=>({first:()=>({json:{zip_md5:'a'.repeat(32)}})}));
    assert.equal(r.size,n);
  }
});
test('[R-013] receptor nunca persiste o conteúdo do pacote no histórico',()=>{
  assert.equal(fluxo.settings.saveDataSuccessExecution,'none');
  assert.equal(fluxo.settings.saveDataErrorExecution,'none');
  assert.equal(fluxo.settings.saveManualExecutions,false);
});
