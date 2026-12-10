const f = $input.first().json;
const p = $('Validar pacote recebido').first().json;
const esperado = $('Medir ZIP nativo').first().json;
const name = (p.test ? 'TESTE-' : '')+'finalzap-'+p.day+'.zip';
if (!f.id || f.name !== name || !f.parents?.includes('1Igu5pyjm81BuHuvCGOgp-nmqms91Y3AM') || f.shared !== false || f.trashed !== false || Number(f.size)!==esperado.size || f.md5Checksum!==esperado.md5 || !f.owners?.some(o=>o.emailAddress==='suelymirandasu@gmail.com')) throw new Error('Integridade ou destino do arquivo divergente');
return [{json:{action:'confirmar',id:p.id,lease_token:p.lease_token,arquivo:f,expected:esperado,test:p.test}}];
