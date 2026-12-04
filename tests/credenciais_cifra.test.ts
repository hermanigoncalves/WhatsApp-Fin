import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cifrarValor, decifrarValor, prepararLeitura, ErroCifra } from '../lib/admin/cifra.ts';

const S = 'segredo-de-teste-fixo';
const VETOR = 'enc:v1:F5bFE4FJ3D9XqumD:v82rTTIMegNEqUnRoxJ0Rw==:fP1XdMoToAjAQ6FvbyFI';
const codigo = (c: string) => (e: unknown) => e instanceof ErroCifra && e.codigo === c;

test('decifra valor gravado pelo código antigo (compatibilidade)', () => {
  assert.equal(decifrarValor(VETOR, S), 'sk-admin-abc123');
});
test('ida e volta com IV aleatório', () => {
  const a = cifrarValor('x', S), b = cifrarValor('x', S);
  assert.notEqual(a, b);
  assert.match(a, /^enc:v1:/);
  assert.equal(decifrarValor(a, S), 'x');
});
test('sem segredo: cifrar recusa em vez de gravar texto puro', () => {
  assert.throws(() => cifrarValor('x', undefined), codigo('SEM_CHAVE'));
  assert.throws(() => cifrarValor('x', ''), codigo('SEM_CHAVE'));
});
test('valor cifrado sem segredo não vira "chave" de lixo', () => {
  assert.throws(() => decifrarValor(VETOR, undefined), codigo('SEM_CHAVE'));
});
test('segredo trocado dá CHAVE_INCORRETA; formato quebrado dá FORMATO', () => {
  assert.throws(() => decifrarValor(VETOR, 'outro'), codigo('CHAVE_INCORRETA'));
  assert.throws(() => decifrarValor('enc:v1:abc', S), codigo('FORMATO'));
  assert.throws(() => decifrarValor('enc:v1:::', S), codigo('FORMATO'));
});
test('texto puro passa direto', () => {
  assert.equal(decifrarValor('http://waha:3000', undefined), 'http://waha:3000');
});
test('prepararLeitura: texto puro do banco é lido e marcado para recifrar', () => {
  const r = prepararLeitura('chave-plana', undefined, S);
  assert.equal(r.valor, 'chave-plana');
  assert.equal(decifrarValor(r.recifrar!, S), 'chave-plana');
});
test('prepararLeitura: já cifrado ou vindo da env não recifra; sem segredo não recifra', () => {
  assert.deepEqual(prepararLeitura(VETOR, undefined, S), { valor: 'sk-admin-abc123', recifrar: null });
  assert.deepEqual(prepararLeitura(undefined, 'env', S), { valor: 'env', recifrar: null });
  assert.deepEqual(prepararLeitura('plana', undefined, undefined), { valor: 'plana', recifrar: null });
  assert.deepEqual(prepararLeitura(undefined, undefined, S), { valor: undefined, recifrar: null });
});
