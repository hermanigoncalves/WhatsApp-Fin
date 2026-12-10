import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { register } from 'node:module';
import { diaBackup, consultaSnapshot, validarSnapshot, validarArquivoDrive, coletarEdgeFunctions, backupPendente } from '../lib/backup/exportacao.ts';
register('data:text/javascript,'+encodeURIComponent(`export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(e.code==='ERR_MODULE_NOT_FOUND' && s.startsWith('.') && !/\\.[cm]?[jt]s$/.test(s))return n(s+'.ts',c);throw e}}`));
const { gerarPacote, coletarStorage } = await import('../lib/backup/pacote.ts');

test('[R-012] alerta só depois da janela e backup de ontem não cobre o de hoje', () => {
  assert.equal(backupPendente(null, new Date('2026-12-10T06:59:00Z')), false);
  const agora = new Date('2026-12-10T07:00:00Z');
  assert.equal(backupPendente(null, agora), true);
  assert.equal(backupPendente({ dia:'2026-12-09',status:'concluido' }, agora), true);
  assert.equal(backupPendente({ dia:'2026-12-10',status:'concluido' }, agora), false);
  assert.equal(backupPendente({ dia:'2026-12-10',status:'falhou' }, agora), true);
});

test('[R-009] data do backup usa Brasília, incluindo a virada do dia', () => {
  assert.equal(diaBackup(new Date('2026-12-11T02:59:00Z')), '2026-12-10');
  assert.equal(diaBackup(new Date('2026-12-11T06:00:00Z')), '2026-12-11');
});

test('[R-010] snapshot preserva JSON das linhas como texto e escapa nomes SQL', () => {
  const sql = consultaSnapshot([{ schema: 'public', name: 'dados"clientes', oid: '42' }]);
  assert.match(sql, /"public"\."dados""clientes"/);
  assert.match(sql, /rows_json/);
  assert.match(sql, /::text/);
  assert.doesNotMatch(sql, /\b(INSERT|UPDATE|DELETE|DROP)\b/i);
});

test('[R-010] consulta do snapshot roda em Postgres e inclui dados, função, gatilho e RLS', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE TABLE public.exemplo(id bigint PRIMARY KEY, nome text); INSERT INTO public.exemplo VALUES (9007199254740993,'João');
      CREATE FUNCTION public.validar_exemplo() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
      CREATE TRIGGER exemplo_tr BEFORE INSERT ON public.exemplo FOR EACH ROW EXECUTE FUNCTION public.validar_exemplo();
      ALTER TABLE public.exemplo ENABLE ROW LEVEL SECURITY;
      CREATE POLICY exemplo_owner ON public.exemplo USING (false);`);
    const tables = (await db.query("SELECT n.nspname AS schema,c.relname AS name,c.oid::text AS oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relname='exemplo'")).rows as any;
    const rows = (await db.query(consultaSnapshot(tables))).rows as any;
    const b = validarSnapshot(rows[0].backup);
    assert.match(b.tables[0].rows_json, /9007199254740993/);
    assert.ok(b.functions.some((f: any) => f.name === 'validar_exemplo'));
    assert.ok(b.triggers.some((t: any) => t.name === 'exemplo_tr'));
    assert.ok(b.policies.some((p: any) => p.policyname === 'exemplo_owner'));
  } finally { await db.close(); }
});

test('[R-013] recupera registros e definições exportadas em outro Postgres sem perder bigint, gatilho ou RLS', async () => {
  const origem = new PGlite(), destino = new PGlite();
  try {
    await origem.exec(`CREATE TABLE public.recuperacao(id bigint PRIMARY KEY, nome text NOT NULL);
      INSERT INTO public.recuperacao VALUES (9007199254740993,'João');
      CREATE FUNCTION public.nome_maiusculo() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.nome=upper(NEW.nome); RETURN NEW; END $$;
      CREATE TRIGGER recuperar_tr BEFORE INSERT ON public.recuperacao FOR EACH ROW EXECUTE FUNCTION public.nome_maiusculo();
      ALTER TABLE public.recuperacao ENABLE ROW LEVEL SECURITY;
      CREATE POLICY recuperar_policy ON public.recuperacao USING (false);`);
    await origem.exec("CREATE DOMAIN public.valor_positivo AS numeric CHECK (VALUE>0); CREATE SEQUENCE public.numero_protocolo START 50 OWNED BY public.recuperacao.id; SELECT nextval('public.numero_protocolo');");
    const tabelas = (await origem.query("SELECT 'public' AS schema,'recuperacao' AS name,'public.recuperacao'::regclass::oid::text AS oid")).rows as any;
    const b = validarSnapshot(((await origem.query(consultaSnapshot(tabelas,[{schema:'public',name:'numero_protocolo',oid:'0'}]))).rows[0] as any).backup);
    const dominio = b.types.find((t:any)=>t.name==='valor_positivo');
    assert.match(dominio.constraints[0].definition,/VALUE > 0/);
    const sequencia = b.sequences.find((s:any)=>s.name==='numero_protocolo');
    assert.equal(sequencia.owned_by[0].column,'id');
    assert.throws(()=>validarSnapshot({...b,sequence_states:[]}),/sequências incompleto/);
    const estado = b.sequence_states.find((s:any)=>s.name==='numero_protocolo');
    await destino.exec('CREATE SEQUENCE public.numero_protocolo START '+sequencia.start_value+' INCREMENT '+sequencia.increment_by);
    await destino.query("SELECT setval('public.numero_protocolo',$1::bigint,$2)",[estado.last_value,estado.is_called]);
    assert.equal(((await destino.query("SELECT nextval('public.numero_protocolo')::text AS proximo")).rows[0] as any).proximo,'51');
    const quote = (s:string) => '"'+s.replace(/"/g,'""')+'"';
    const colunas = b.columns.filter((c:any)=>c.schema==='public' && c.table_name==='recuperacao');
    await destino.exec('CREATE TABLE public.recuperacao('+colunas.map((c:any)=>quote(c.name)+' '+c.type+(c.not_null?' NOT NULL':'')).join(',')+')');
    await destino.query('INSERT INTO public.recuperacao SELECT * FROM json_populate_recordset(NULL::public.recuperacao,$1::json)',[b.tables[0].rows_json]);
    for (const f of b.functions.filter((f:any)=>f.schema==='public')) await destino.exec(f.definition);
    for (const c of b.constraints) await destino.exec('ALTER TABLE public.recuperacao ADD CONSTRAINT '+quote(c.name)+' '+c.definition);
    for (const t of b.triggers) await destino.exec(t.definition);
    const g = b.grants.find((g:any)=>g.schema==='public' && g.name==='recuperacao');
    if(g.rls) await destino.exec('ALTER TABLE public.recuperacao ENABLE ROW LEVEL SECURITY');
    for(const p of b.policies) await destino.exec('CREATE POLICY '+quote(p.policyname)+' ON public.recuperacao USING ('+p.qual+')');
    assert.equal(((await destino.query('SELECT id::text,nome FROM public.recuperacao')).rows[0] as any).id,'9007199254740993');
    await destino.exec("INSERT INTO public.recuperacao VALUES (2,'maria')");
    assert.equal(((await destino.query('SELECT nome FROM public.recuperacao WHERE id=2')).rows[0] as any).nome,'MARIA');
    await assert.rejects(destino.exec("INSERT INTO public.recuperacao VALUES(2,'duplicado')"),/duplicate key/);
    assert.equal((await destino.query("SELECT * FROM pg_policies WHERE policyname='recuperar_policy'")).rows.length,1);
    assert.equal(((await destino.query("SELECT relrowsecurity FROM pg_class WHERE oid='public.recuperacao'::regclass")).rows[0] as any).relrowsecurity,true);
  } finally { await origem.close(); await destino.close(); }
});

test('[R-010] tabela criada durante exportação, registro truncado e metadados ausentes não viram sucesso', () => {
  const b = { version: 1, tables: [{ oid: '42', rows_json: '[{"id":9007199254740993}]', count: '1' }], inventory: ['42'], functions: [], triggers: [], columns: [], constraints: [], indexes: [], policies: [], views: [], types: [], sequences: [], schemas: [], extensions: [], grants: [] };
  assert.equal(validarSnapshot(b).tables[0].rows_json, '[{"id":9007199254740993}]');
  assert.throws(() => validarSnapshot({ ...b, inventory: ['42', '43'] }), /inventário/i);
  assert.throws(() => validarSnapshot({ ...b, tables: [{ ...b.tables[0], count: '2' }] }), /contagem/i);
  assert.throws(() => validarSnapshot({ ...b, functions: undefined }), /functions/);
});

test('[R-011] confirmação exige arquivo privado na pasta certa, tamanho e hash conferidos', () => {
  const f = { id: 'abc', name: 'finalzap-2026-12-10.zip', parents: ['folder'], size: '100', md5Checksum: 'a'.repeat(32), trashed: false, shared: false };
  validarArquivoDrive(f, { folder: 'folder', name: f.name, size: 100, md5: 'a'.repeat(32) });
  for (const patch of [{ size: '0' }, { parents: ['outra'] }, { md5Checksum: 'b'.repeat(32) }, { trashed: true }, { shared: true }]) {
    assert.throws(() => validarArquivoDrive({ ...f, ...patch }, { folder: 'folder', name: f.name, size: 100, md5: 'a'.repeat(32) }));
  }
});

test('[R-010] falha ao consultar Edge Functions nunca é interpretada como lista vazia', async () => {
  await assert.rejects(coletarEdgeFunctions('segredo', async () => new Response('{}', { status: 403 })), /403/);
  await assert.rejects(coletarEdgeFunctions('', async () => new Response('[]')), /token/i);
  const calls: string[] = [];
  const f = await coletarEdgeFunctions('segredo', async (url: string) => {
    calls.push(url);
    return new Response(calls.length === 1 ? '[{"slug":"exemplo","version":1}]' : 'conteudo');
  });
  assert.equal(f.length, 1);
  assert.equal(f[0].body_base64, Buffer.from('conteudo').toString('base64'));
  assert.match(calls[1], /functions\/exemplo\/body$/);
});

test('[R-010] Storage ausente do inventário nunca equivale a um Storage vazio', async () => {
  await assert.rejects(coletarStorage({}, {tables:[]}), /STORAGE_INVENTARIO_INCOMPLETO/);
});

test('[R-010] falha no download de um objeto impede completar o pacote', async () => {
  const banco = {tables:[{schema:'storage',name:'buckets',rows_json:'[{"id":"privado"}]'},
    {schema:'storage',name:'objects',rows_json:'[{"bucket_id":"privado","name":"arquivo.pdf"}]'}]};
  const s = {storage:{from:()=>({download:async()=>({error:new Error('recusado')})})}};
  await assert.rejects(coletarStorage(s,banco), /STORAGE_DOWNLOAD_FALHOU/);
});

test('[R-010] pacote só é gerado após conferir banco, Edge Functions e Storage', async () => {
  const db = new PGlite();
  try {
    await db.exec('CREATE TABLE exemplo(id bigint); INSERT INTO exemplo VALUES(9007199254740993);');
    const p = await gerarPacote({token:'ficticio',sql:async sql=>(await db.query(sql)).rows,
      storage:async()=>[],edgeFetch:async()=>new Response('[]'),agora:new Date('2026-12-10T06:00:00Z')});
    assert.equal(p.manifest.day,'2026-12-10');
    assert.match(p.manifest.banco_sha256,/^[a-f0-9]{64}$/);
    assert.match(p.banco.tables[0].rows_json,/9007199254740993/);
    await assert.rejects(gerarPacote({token:'',sql:async()=>[],storage:async()=>[]}),/TOKEN_BACKUP_AUSENTE/);
    await assert.rejects(gerarPacote({token:'ficticio',sql:async sql=>(await db.query(sql)).rows,
      storage:async()=>[],edgeFetch:async()=>new Response('{}',{status:403})}),/403/);
  } finally { await db.close(); }
});
