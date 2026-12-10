const item = $input.first()?.json ?? {};
const steps = Array.isArray(item.intermediateSteps) ? item.intermediateSteps : [];
function rows(value, depth=0) {
 if(depth>8 || value==null) return [];
 if(typeof value==='string'){try{return rows(JSON.parse(value),depth+1);}catch{return [];}}
 if(Array.isArray(value)) return value.flatMap(x=>rows(x,depth+1));
 if(typeof value!=='object') return [];
 if(value.id && value.titulo && value.inicio) return [value];
 return ['json','data','result','output','response'].flatMap(k=>rows(value[k],depth+1));
}
const writeNames = new Set(['agendar_compromisso','remarcar_compromisso','cancelar_compromisso','cancelar_recorrencia_em_bloco']);
const writes = steps.filter(s=>writeNames.has(s.action?.tool));
const selected = writes.length ? writes : steps.filter(s=>s.action?.tool==='consultar_compromissos').slice(-1);
const records = [...new Map(selected.flatMap(s=>rows(s.observation)).map(r=>[r.id,r])).values()].sort((a,b)=>a.inicio.localeCompare(b.inicio));
const date = s => new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(s));
const time = s => new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(s));
let resposta;
if(records.length){
 const label = writes.length ? (records.every(r=>r.status==='cancelado')?'Compromissos cancelados':'Operação concluída') : 'Sua agenda';
 resposta=label+':\n\n'+records.map(r=>'- '+date(r.inicio)+' — '+time(r.inicio)+(r.fim&&Date.parse(r.fim)-Date.parse(r.inicio)>60000?' às '+time(r.fim):'')+' — '+r.titulo+' — '+r.status).join('\n')+'\n\nTotal: '+records.length+'.';
 const failed=writes.filter(s=>!rows(s.observation).length);
 if(failed.length && !records.every(r=>r.status==='cancelado')) resposta+='\nAlgumas operações não retornaram confirmação; confira os itens listados antes de repetir.';
}else if(writes.length){
 resposta='Não recebi confirmação de alteração de nenhum compromisso. Confira o título, a data e o horário antes de tentar novamente.';
 if(String(item.output||'').includes('ocupado')||JSON.stringify(steps).includes('CONFLITO_HORARIO')) resposta='Esse horário já está ocupado. Nenhum novo compromisso foi confirmado nesse horário.';
}else if(selected.length){
 resposta='Não encontrei compromissos com os filtros consultados.';
}else{
 resposta=String(item.output||'Não consegui concluir a operação.').trim();
}
return [{json:{ok:records.length>0||!writes.length,acao:'agenda_avulsa',solicitacao_id:'',aguardando_confirmacao:false,resposta}}];
