import { createHash } from 'node:crypto';
import { INVENTARIO_SQL, consultaSnapshot, validarSnapshot, coletarEdgeFunctions, PROJETO_BACKUP, diaBackup } from './exportacao.ts';

export async function gerarPacote(deps: {
  token: string;
  sql: (sql: string) => Promise<any>;
  storage: (banco: any) => Promise<any[]>;
  edgeFetch?: (url: string, init?: RequestInit) => Promise<Response>;
  agora?: Date;
}) {
  if (!deps.token) throw new Error('TOKEN_BACKUP_AUSENTE');
  const inventario = await deps.sql(INVENTARIO_SQL);
  if (!Array.isArray(inventario) || !inventario.length) throw new Error('INVENTARIO_INVALIDO');
  const tabelas = inventario.filter((t: any) => t.kind !== 'S');
  const sequencias = inventario.filter((t: any) => t.kind === 'S');
  const rows = await deps.sql(consultaSnapshot(tabelas,sequencias));
  const banco = validarSnapshot(rows?.[0]?.backup);
  const edge = await coletarEdgeFunctions(deps.token, deps.edgeFetch);
  const storage = await deps.storage(banco);
  const payload = {
    manifest: { version: 1, project: PROJETO_BACKUP, day: diaBackup(deps.agora), created_at: new Date().toISOString(),
      tables: banco.tables.length, edge_functions: edge.length, storage_objects: storage.length,
      banco_sha256: createHash('sha256').update(JSON.stringify(banco)).digest('hex') },
    banco, edge_functions: edge, storage_objects: storage,
  };
  if (Buffer.byteLength(JSON.stringify(payload)) > 3_000_000) throw new Error('PACOTE_EXCEDE_LIMITE_SERVERLESS');
  return payload;
}

export async function coletarStorage(supabase: any, banco: any) {
  const bucketRows = banco.tables.find((t: any) => t.schema === 'storage' && t.name === 'buckets');
  const objectRows = banco.tables.find((t: any) => t.schema === 'storage' && t.name === 'objects');
  if (!bucketRows || !objectRows) throw new Error('STORAGE_INVENTARIO_INCOMPLETO');
  const buckets = bucketRows ? JSON.parse(bucketRows.rows_json) : [];
  const objetos = objectRows ? JSON.parse(objectRows.rows_json) : [];
  if (!Array.isArray(buckets) || !Array.isArray(objetos) || objetos.some((o: any) => !buckets.some((b: any) => b.id === o.bucket_id))) throw new Error('STORAGE_INVENTARIO_INCOMPLETO');
  const result = [];
  let bytes = 0;
  for (const objeto of objetos) {
    const { data, error } = await supabase.storage.from(objeto.bucket_id).download(objeto.name);
    if (error || !data) throw new Error('STORAGE_DOWNLOAD_FALHOU');
    const buffer = Buffer.from(await data.arrayBuffer());
    bytes += buffer.length;
    if (bytes > 2_000_000) throw new Error('STORAGE_EXCEDE_LIMITE_SERVERLESS');
    result.push({ bucket: objeto.bucket_id, name: objeto.name, size: buffer.length,
      sha256: createHash('sha256').update(buffer).digest('hex'), body_base64: buffer.toString('base64') });
  }
  return result;
}
