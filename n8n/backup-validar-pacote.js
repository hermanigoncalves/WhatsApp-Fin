const b = $input.first().json.body;
if (!b || b.manifest?.project !== 'xtpdfqvjffpukiwqciso' || b.manifest?.version !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(b.manifest.day)) throw new Error('Pacote de backup inválido');
if (!/^[a-f0-9-]{36}$/.test(b.id) || !/^[a-f0-9-]{36}$/.test(b.lease_token)) throw new Error('Identificação da execução inválida');
for (const k of ['tables','functions','triggers','policies','columns','constraints','indexes','views','types','sequences','schemas','extensions','grants','inventory']) if (!Array.isArray(b.banco?.[k])) throw new Error('Componente do banco ausente: '+k);
if (!Array.isArray(b.edge_functions) || !Array.isArray(b.storage_objects) || !b.banco.tables.length || b.banco.tables.length !== b.manifest.tables || b.banco.inventory.length !== b.banco.tables.length || b.edge_functions.length !== b.manifest.edge_functions || b.storage_objects.length !== b.manifest.storage_objects) throw new Error('Contagem de componentes divergente');
for (const t of b.banco.tables) if (String(JSON.parse(t.rows_json).length) !== String(t.count)) throw new Error('Tabela truncada');
const content = JSON.stringify(b);
if (Buffer.byteLength(content) > 3000000) throw new Error('Backup excede limite configurado');
return [{json:{id:b.id,lease_token:b.lease_token,day:b.manifest.day,test:b.manifest.test === true,content}}];
