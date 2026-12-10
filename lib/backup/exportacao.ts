export const PROJETO_BACKUP = 'xtpdfqvjffpukiwqciso';
export const PASTA_BACKUP = '1Igu5pyjm81BuHuvCGOgp-nmqms91Y3AM';
export const ALERTAS_BACKUP = ['5533984282601', '5533999676959'];
const namespace = "n.nspname <> 'information_schema' AND n.nspname !~ '^pg_'";
const relations = "c.relkind IN ('r','p') AND NOT c.relispartition";
export type TabelaBackup = { schema: string; name: string; oid: string };
const identificador = (s: string) => '"' + s.replace(/"/g, '""') + '"';
const literal = (s: string) => "'" + s.replace(/'/g, "''") + "'";
export const INVENTARIO_SQL = `SELECT n.nspname AS schema, c.relname AS name, c.oid::text AS oid, c.relkind AS kind FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE ${namespace} AND ((${relations}) OR c.relkind='S') ORDER BY n.nspname,c.relname`;
export const diaBackup = (agora = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);

export function backupPendente(job: { dia: string; status: string } | null, agora = new Date()) {
  const hora = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }).format(agora));
  return hora >= 4 && (!job || job.dia !== diaBackup(agora) || job.status !== 'concluido');
}

export function consultaSnapshot(tabelas: TabelaBackup[], sequencias: TabelaBackup[] = []) {
  if (!tabelas.length) throw new Error('Inventário de tabelas vazio');
  const dados = tabelas.map(t => `SELECT jsonb_build_object('schema',${literal(t.schema)},'name',${literal(t.name)},'oid',${literal(t.oid)},'count',count(*)::text,'rows_json',coalesce(json_agg(t),'[]'::json)::text) AS item FROM ${identificador(t.schema)}.${identificador(t.name)} t`).join(' UNION ALL ');
  const lista = (q: string) => `(SELECT coalesce(jsonb_agg(x),'[]'::jsonb) FROM (${q}) x)`;
  const estados = sequencias.map(s => `SELECT ${literal(s.schema)} AS schema,${literal(s.name)} AS name,last_value::text,is_called FROM ${identificador(s.schema)}.${identificador(s.name)}`).join(' UNION ALL ');
  const partes: Record<string, string> = {
    version: '1', created_at: 'to_jsonb(statement_timestamp())',
    tables: `(SELECT jsonb_agg(item) FROM (${dados}) dados)`,
    inventory: `(SELECT coalesce(jsonb_agg(c.oid::text),'[]'::jsonb) FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE ${namespace} AND ${relations})`,
    schemas: lista(`SELECT n.nspname AS name,n.nspacl AS acl,pg_get_userbyid(n.nspowner) AS owner FROM pg_namespace n WHERE ${namespace}`),
    columns: lista(`SELECT n.nspname AS schema,c.relname AS table_name,a.attname AS name,a.attnum AS position,format_type(a.atttypid,a.atttypmod) AS type,a.attnotnull AS not_null,a.attidentity AS identity,a.attgenerated AS generated,pg_get_expr(d.adbin,d.adrelid) AS default_expression,col_description(c.oid,a.attnum) AS comment FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum WHERE ${namespace} AND c.relkind IN ('r','p','v','m','S','c') AND a.attnum>0 AND NOT a.attisdropped ORDER BY n.nspname,c.relname,a.attnum`),
    functions: lista(`SELECT n.nspname AS schema,p.proname AS name,pg_get_function_identity_arguments(p.oid) AS arguments,pg_get_functiondef(p.oid) AS definition,p.proacl AS acl,pg_get_userbyid(p.proowner) AS owner FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE ${namespace} AND p.prokind IN ('f','p','w') ORDER BY p.oid`),
    triggers: lista(`SELECT n.nspname AS schema,c.relname AS table_name,t.tgname AS name,pg_get_triggerdef(t.oid,true) AS definition,t.tgenabled AS enabled FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE ${namespace} AND NOT t.tgisinternal`),
    constraints: lista(`SELECT n.nspname AS schema,c.relname AS table_name,k.conname AS name,k.contype AS type,pg_get_constraintdef(k.oid,true) AS definition FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE ${namespace}`),
    indexes: lista(`SELECT n.nspname AS schema,c.relname AS table_name,i.indexrelid::regclass::text AS name,pg_get_indexdef(i.indexrelid) AS definition,EXISTS(SELECT 1 FROM pg_constraint k WHERE k.conindid=i.indexrelid) AS constraint_index FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE ${namespace}`),
    policies: lista(`SELECT p.* FROM pg_policies p JOIN pg_namespace n ON n.nspname=p.schemaname WHERE ${namespace}`),
    views: lista(`SELECT n.nspname AS schema,c.relname AS name,c.relkind AS kind,pg_get_viewdef(c.oid,true) AS definition,c.reloptions AS options FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE ${namespace} AND c.relkind IN ('v','m')`),
    types: lista(`SELECT n.nspname AS schema,t.typname AS name,t.typtype AS kind,format_type(t.typbasetype,t.typtypmod) AS base_type,t.typnotnull AS not_null,t.typdefault AS default_expression,t.typrelid::regclass::text AS relation,(SELECT jsonb_agg(jsonb_build_object('name',k.conname,'definition',pg_get_constraintdef(k.oid,true))) FROM pg_constraint k WHERE k.contypid=t.oid) AS constraints,(SELECT jsonb_agg(e.enumlabel ORDER BY e.enumsortorder) FROM pg_enum e WHERE e.enumtypid=t.oid) AS enum_labels FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE ${namespace} AND t.typtype IN ('e','d','c')`),
    sequence_states: estados ? lista(estados) : "'[]'::jsonb",
    sequences: lista(`SELECT schemaname AS schema,sequencename AS name,sequenceowner AS owner,data_type,start_value::text,increment_by::text,max_value::text,min_value::text,cache_size::text,cycle,last_value::text,(SELECT jsonb_agg(jsonb_build_object('schema',rn.nspname,'table',rc.relname,'column',a.attname)) FROM pg_depend d JOIN pg_class rc ON rc.oid=d.refobjid JOIN pg_namespace rn ON rn.oid=rc.relnamespace JOIN pg_attribute a ON a.attrelid=rc.oid AND a.attnum=d.refobjsubid WHERE d.classid='pg_class'::regclass AND d.objid=(quote_ident(s.schemaname)||'.'||quote_ident(s.sequencename))::regclass AND d.deptype IN ('a','i')) AS owned_by FROM pg_sequences s JOIN pg_namespace n ON n.nspname=s.schemaname WHERE ${namespace}`),
    extensions: lista('SELECT e.extname AS name,e.extversion AS version,n.nspname AS schema FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace'),
    grants: lista(`SELECT n.nspname AS schema,c.relname AS name,c.relkind AS kind,c.relacl AS acl,c.reloptions AS options,c.relrowsecurity AS rls,c.relforcerowsecurity AS force_rls,pg_get_userbyid(c.relowner) AS owner,obj_description(c.oid,'pg_class') AS comment,CASE WHEN c.relispartition THEN pg_get_expr(c.relpartbound,c.oid) END AS partition_bound FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE ${namespace} AND c.relkind IN ('r','p','v','m','S')`),
    roles: lista('SELECT rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls,rolconfig FROM pg_roles'),
    default_privileges: lista('SELECT d.defaclrole::regrole::text AS role,n.nspname AS schema,d.defaclobjtype AS type,d.defaclacl AS acl FROM pg_default_acl d LEFT JOIN pg_namespace n ON n.oid=d.defaclnamespace'),
    event_triggers: lista('SELECT evtname,evtevent,evtfoid::regprocedure::text AS function,evtenabled,evttags FROM pg_event_trigger'),
    rules: lista(`SELECT r.schemaname,r.tablename,r.rulename,r.definition FROM pg_rules r JOIN pg_namespace n ON n.nspname=r.schemaname WHERE ${namespace}`),
  };
  return 'SELECT jsonb_build_object(' + Object.entries(partes).map(([k,v]) => literal(k) + ',' + v).join(',') + ') AS backup';
}

export function validarSnapshot(b: any) {
  for (const chave of ['tables','inventory','schemas','columns','functions','triggers','constraints','indexes','policies','views','types','sequences','extensions','grants']) {
    if (!Array.isArray(b?.[chave])) throw new Error('Snapshot sem componente: ' + chave);
  }
  if (b.version !== 1 || b.tables.length !== b.inventory.length || !b.tables.length ||
      new Set(b.tables.map((t: any) => String(t.oid))).size !== b.tables.length ||
      b.inventory.some((id: string) => !b.tables.some((t: any) => String(t.oid) === id))) throw new Error('Inventário mudou durante a exportação');
  if (b.sequences.length && (!Array.isArray(b.sequence_states) || b.sequence_states.length !== b.sequences.length ||
      b.sequences.some((s: any) => !b.sequence_states.some((e: any) => e.schema===s.schema && e.name===s.name && typeof e.is_called==='boolean' && /^-?\d+$/.test(e.last_value))))) throw new Error('Estado de sequências incompleto');
  for (const t of b.tables) {
    const linhas = JSON.parse(t.rows_json);
    if (!Array.isArray(linhas) || String(linhas.length) !== String(t.count)) throw new Error('Contagem de linhas divergente');
  }
  return b;
}

type Requisitar = (url: string, init?: RequestInit) => Promise<Response>;
export async function consultaAdministrativa(token: string, sql: string, requisitar: Requisitar = fetch) {
  if (!token) throw new Error('Token administrativo do backup não configurado');
  const r = await requisitar(`https://api.supabase.com/v1/projects/${PROJETO_BACKUP}/database/query`, {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql, read_only: true }), signal: AbortSignal.timeout(60000), redirect: 'error',
  });
  if (!r.ok) throw new Error('Exportação SQL recusada: HTTP ' + r.status);
  return r.json();
}

export async function coletarEdgeFunctions(token: string, requisitar: Requisitar = fetch) {
  if (!token) throw new Error('Token administrativo do backup não configurado');
  const base = `https://api.supabase.com/v1/projects/${PROJETO_BACKUP}/functions`;
  const init = { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(30000), redirect: 'error' as const };
  const r = await requisitar(base, init);
  if (!r.ok) throw new Error('Inventário Edge Functions recusado: HTTP ' + r.status);
  const funcoes = await r.json();
  if (!Array.isArray(funcoes)) throw new Error('Inventário Edge Functions inválido');
  const resultado = [];
  for (const f of funcoes) {
    if (typeof f.slug !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(f.slug)) throw new Error('Nome de Edge Function inválido');
    const body = await requisitar(base + '/' + f.slug + '/body', { ...init, signal: AbortSignal.timeout(30000) });
    if (!body.ok) throw new Error('Download Edge Function recusado: HTTP ' + body.status);
    const bytes = Buffer.from(await body.arrayBuffer());
    if (!bytes.length) throw new Error('Edge Function vazia');
    resultado.push({ ...f, content_type: body.headers.get('content-type'), body_base64: bytes.toString('base64') });
  }
  return resultado;
}

export function validarArquivoDrive(f: any, esperado: { folder: string; name: string; size: number; md5: string }) {
  if (!f?.id || f.name !== esperado.name || !f.parents?.includes(esperado.folder) || f.trashed !== false || f.shared !== false ||
      Number(f.size) !== esperado.size || esperado.size <= 0 || !/^[a-f0-9]{32}$/.test(esperado.md5) || f.md5Checksum !== esperado.md5) {
    throw new Error('Arquivo do Drive não corresponde ao backup enviado');
  }
}
