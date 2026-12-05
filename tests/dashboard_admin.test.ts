import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularMes, limitesDoMes } from '../frontend/src/lib/dashboardAdmin.ts';

test('calcularMes: converte USD pela cotação e desconta taxas, custos fixos e serviços do lucro', () => {
  const r = calcularMes(
    { entradas: 1000, qtd_entradas: 10, taxas_hotmart: 99.9, custos_fixos: 200, custo_servicos_usd: 10, custo_servicos_brl: 4 },
    5.5,
  );
  assert.equal(r.servicosBrl, 59); // 10 USD x 5,5 + R$ 4
  assert.equal(r.despesas, 358.9); // 200 fixos + 59 serviços + 99,90 taxas
  assert.equal(r.lucro, 641.1);
});

test('calcularMes: mês sem vendas dá prejuízo igual às despesas', () => {
  const r = calcularMes(
    { entradas: 0, qtd_entradas: 0, taxas_hotmart: 0, custos_fixos: 50, custo_servicos_usd: 0, custo_servicos_brl: 0 },
    5,
  );
  assert.equal(r.lucro, -50);
});

test('limitesDoMes: primeiro e último dia, inclusive fevereiro bissexto e dezembro', () => {
  assert.deepEqual(limitesDoMes('2026-11-18'), { inicio: '2026-11-01', fim: '2026-11-30' });
  assert.deepEqual(limitesDoMes('2028-02-10'), { inicio: '2028-02-01', fim: '2028-02-29' });
  assert.deepEqual(limitesDoMes('2026-12-31'), { inicio: '2026-12-01', fim: '2026-12-31' });
});

test('noPeriodo: início e fim inclusivos, aceita timestamp, rejeita vazio; periodoValido', async () => {
  const { noPeriodo, periodoValido } = await import('../frontend/src/lib/dashboardAdmin.ts');
  const p = { inicio: '2026-11-01', fim: '2026-11-30' };
  assert.ok(noPeriodo('2026-11-01', p) && noPeriodo('2026-11-30', p) && noPeriodo('2026-11-15T10:00:00Z', p));
  assert.ok(!noPeriodo('2026-10-31', p) && !noPeriodo('2026-12-01', p) && !noPeriodo(null, p));
  assert.ok(periodoValido(p) && !periodoValido({ inicio: '2026-11-10', fim: '2026-11-01' }) && !periodoValido({ inicio: '', fim: '2026-11-01' }));
});

test('naFaixa: sem filtro passa tudo; com de/até inclusivos; data vazia só passa sem filtro', async () => {
  const { naFaixa } = await import('../frontend/src/lib/dashboardAdmin.ts');
  assert.ok(naFaixa(null, '', '') && naFaixa('2020-01-01', '', ''));
  assert.ok(naFaixa('2026-12-01', '2026-12-01', '') && naFaixa('2026-12-31', '', '2026-12-31') && naFaixa('2026-12-15', '2026-12-01', '2026-12-31'));
  assert.ok(!naFaixa('2026-11-30', '2026-12-01', '') && !naFaixa('2027-01-01', '', '2026-12-31') && !naFaixa(null, '2026-12-01', ''));
});

test('diaSP: timestamp vira o dia em Brasília; data pura fica igual', async () => {
  const { diaSP } = await import('../frontend/src/lib/datas.ts');
  assert.equal(diaSP('2026-12-11T02:59:59+00:00'), '2026-12-10'); // 23:59:59 de 10/12 em SP
  assert.equal(diaSP('2026-12-10'), '2026-12-10');
});

test('vencimentosMensais: mesmo dia, mês curto usa o último dia, vira o ano', async () => {
  const { vencimentosMensais } = await import('../frontend/src/lib/datas.ts');
  assert.deepEqual(vencimentosMensais('2026-11-15', 3), ['2026-11-15', '2026-12-15', '2027-01-15']);
  assert.deepEqual(vencimentosMensais('2026-01-31', 4), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
  assert.deepEqual(vencimentosMensais('2028-01-31', 2), ['2028-01-31', '2028-02-29']);
});

test('taxaCancelamento: cancelados sobre todos os status', async () => {
  const { taxaCancelamento } = await import('../frontend/src/lib/dashboardAdmin.ts');
  assert.deepEqual(taxaCancelamento({ ativos: 70, cancelados: 10, inadimplentes: 15, inativos: 5 }), { taxa: 10, base: 100 });
  assert.deepEqual(taxaCancelamento({ ativos: 0, cancelados: 0, inadimplentes: 0, inativos: 0 }), { taxa: 0, base: 0 });
});

test('resumirUsoPorServico: mesma regra da RPC (USD pela cotação; só BRL quando não há USD)', async () => {
  const { resumirUsoPorServico, calcularMes } = await import('../frontend/src/lib/dashboardAdmin.ts');
  const usos = [
    { servico: 'openai', custo_usd: 2, custo_brl: 11, tokens_entrada: 100, tokens_saida: 50 },
    { servico: 'openai', custo_usd: 0, custo_brl: 3, tokens_entrada: 10, tokens_saida: 0 },
    { servico: 'whatsapp', custo_usd: null, custo_brl: null, tokens_entrada: null, tokens_saida: null },
  ];
  const r = resumirUsoPorServico(usos, 5);
  assert.deepEqual(r.openai, { custoUsd: 2, custoBrl: 13, tokens: 160 }); // 2×5 + 3; o 11 gravado é ignorado
  assert.deepEqual(r.whatsapp, { custoUsd: 0, custoBrl: 0, tokens: 0 });
  const mes = calcularMes({ entradas: 0, qtd_entradas: 0, taxas_hotmart: 0, custos_fixos: 0, custo_servicos_usd: 2, custo_servicos_brl: 3 }, 5);
  assert.equal(mes.servicosBrl, r.openai.custoBrl + r.whatsapp.custoBrl);
});
