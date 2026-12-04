import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const fonte = () => readFileSync('frontend/src/pages/AssinaturasAdmin.tsx', 'utf8');

test('telefone não é editável na edição de assinatura (o valor seria descartado)', () => {
  assert.match(fonte(), /type="tel"[^>]*readOnly=\{!!editId\}/);
  assert.match(fonte(), /Telefone não pode ser alterado aqui/);
});
