import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = name => JSON.parse(fs.readFileSync(new URL('../n8n/' + name, import.meta.url)));
const agenda = read('finalzap-agente-agenda.json');
const main = read('finalzap-waha.json');
const get = (wf, name) => wf.nodes.find(n => n.name === name);
const execute = (code, items = {}, input = {}) => new Function('$', '$input', code)(name => ({ first: () => ({ json: items[name] || {} }) }), { first: () => ({ json: input }) });

test('[R-004] recorrência preserva período explícito, três dias semanais e título real', () => {
  const pedido = 'Crie uma série TESTE QA Treino toda segunda, quarta e sexta das 9h às 10h, começando em 14/12/2026 e terminando em 25/12/2026.';
  const result = execute(get(agenda, 'Interpretar recorrência semanal').parameters.jsCode, {
    'Quando chamado pelo FINALZAP': { pedido: 'Treino segunda quarta sexta', mensagem_original: pedido, hoje: '2026-12-09' },
    'Resolver datas relativas e validar dia': { pedido_resolvido: pedido },
  })[0].json;
  assert.equal(result.startDate, '2026-12-14');
  assert.equal(result.endDate, '2026-12-25');
  assert.deepEqual(result.weekdays, [1, 3, 5]);
  assert.equal(result.title, 'TESTE QA Treino');
  assert.equal(result.isRecurring, true);
});

test('[R-006] alteração e desativação nunca passam no guard de cadastrar recorrente', () => {
  const expression = get(main, 'cadastrar_recorrente').parameters.fieldsUi.fieldValues.find(f => f.fieldId === 'idempotency_key').fieldValue.slice(3, -3);
  for (const texto of ['Desative o aluguel mensal', 'Cancele a conta recorrente', 'Altere o aluguel para 1350', 'Reajuste o aluguel']) {
    assert.throws(() => new Function('$', '$fromAI', 'return ' + expression)(() => ({first: () => ({json: {texto}})}), () => ''), /cadastro bloqueado/);
  }
});

test('[R-006] resposta da agenda usa registros confirmados sem repetir texto contraditório do agente', () => {
  const row = {id: '1', titulo: 'Unhas Fernanda', inicio: '2026-12-17T19:30:00Z', fim: '2026-12-17T20:30:00Z', status: 'agendado'};
  const input = {output: 'Não consegui. Remarcado! Remarcado!', intermediateSteps: [
    {action: {tool: 'remarcar_compromisso'}, observation: JSON.stringify([{json: row}])},
    {action: {tool: 'remarcar_compromisso'}, observation: JSON.stringify([{json: row}])},
  ]};
  const result = execute(get(agenda, 'Consolidar resultado da agenda').parameters.jsCode, {}, input)[0].json;
  assert.match(result.resposta, /17\/12\/2026 — 16:30 às 17:30/);
  assert.equal(result.resposta.match(/Unhas Fernanda/g).length, 1);
  assert.doesNotMatch(result.resposta, /Não consegui|Remarcado!/);
});

test('[R-006] retorno vazio de alteração nunca confirma sucesso', () => {
  const input = {output: 'Cancelado com sucesso!', intermediateSteps: [{action: {tool: 'cancelar_compromisso'}, observation: '[]'}]};
  const result = execute(get(agenda, 'Consolidar resultado da agenda').parameters.jsCode, {}, input)[0].json;
  assert.equal(result.ok, false);
  assert.doesNotMatch(result.resposta, /sucesso|cancelado/i);
});

test('[R-002] desativação exige ID, descrição e telefone fixado pelo webhook', () => {
  const params = get(main, 'desativar_recorrente').parameters;
  assert.equal(params.operation, 'update');
  assert.equal(params.tableId, 'lancamentos_recorrentes');
  assert.match(params.filterString, /id=eq\.\$1.*telefone=in\.\(\$2,\$3\).*descricao=eq\.\$4/);
  const values = params.filterStringParameters.values;
  assert.doesNotMatch(values[1].value + values[2].value, /fromAI/);
});
