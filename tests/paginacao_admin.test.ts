import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerTodasPaginas } from '../frontend/src/lib/paginacao.ts';

const fonte = (total: number) => {
  const chamadas: [number, number][] = [];
  const buscar = async (de: number, ate: number) => {
    chamadas.push([de, ate]);
    const fim = Math.min(ate + 1, total);
    return { data: Array.from({ length: Math.max(0, fim - de) }, (_, i) => de + i), error: null };
  };
  return { chamadas, buscar };
};

test('lerTodasPaginas: 2500 linhas em 3 páginas de 1000', async () => {
  const f = fonte(2500);
  const r = await lerTodasPaginas(f.buscar);
  assert.equal(r.length, 2500);
  assert.deepEqual(f.chamadas, [[0, 999], [1000, 1999], [2000, 2999]]);
});
test('lerTodasPaginas: exatamente 1000 pede a 2ª página e para', async () => {
  const f = fonte(1000);
  assert.equal((await lerTodasPaginas(f.buscar)).length, 1000);
  assert.equal(f.chamadas.length, 2);
});
test('lerTodasPaginas: vazio devolve []', async () => {
  assert.deepEqual(await lerTodasPaginas(fonte(0).buscar), []);
});
test('lerTodasPaginas: erro na 2ª página lança, sem lista parcial', async () => {
  let n = 0;
  const erro = new Error('falhou');
  await assert.rejects(
    lerTodasPaginas(async () => (n++ === 0 ? { data: Array(1000).fill(0), error: null } : { data: null, error: erro })),
    erro,
  );
});
