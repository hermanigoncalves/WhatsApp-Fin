import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const fonte = () => readFileSync('frontend/src/pages/AssinaturasAdmin.tsx', 'utf8');

test('telefone não é editável na edição de assinatura (o valor seria descartado)', () => {
  assert.match(fonte(), /type="tel"[^>]*readOnly=\{!!editId\}/);
  assert.match(fonte(), /Telefone não pode ser alterado aqui/);
});

const waha = () => readFileSync('api/admin/waha.ts', 'utf8');

test('webhook do WAHA nunca usa a WAHA_API_KEY como segredo', () => {
  assert.doesNotMatch(waha(), /WAHA_WEBHOOK_SECRET'\)\)\s*\|\|\s*chave/);
});
test('sem WAHA_WEBHOOK_SECRET o start não reconfigura o webhook e avisa', () => {
  assert.match(waha(), /aviso/);
  assert.match(waha(), /Defina WAHA_WEBHOOK_SECRET/);
});
test('ação "webhook" (sem uso na tela) foi removida', () => {
  assert.doesNotMatch(waha(), /acao === 'webhook'/);
});
test('todas as chamadas ao WAHA dividem um prazo de 25 s e o estouro vira 504', () => {
  assert.match(waha(), /AbortSignal\.timeout\(25_000\)/);
  assert.doesNotMatch(waha(), /timeout\(20_000\)/);
  assert.match(waha(), /TimeoutError/);
  assert.match(waha(), /status\(504\)/);
});
test('tela mostra o aviso do WAHA', () => {
  assert.match(fonte(), /waha\.aviso/);
});
test('falha ao ler a configuração não vira erro de WAHA', () => {
  assert.match(waha(), /Erro interno ao ler a configuração/);
});
test('credenciais do webhook só são lidas no ramo do start (polling não as lê)', () => {
  const f = waha();
  const ini = f.indexOf("acao === 'start'");
  assert.ok(ini > 0);
  assert.ok(f.indexOf("'WAHA_WEBHOOK_URL'") > ini);
  assert.ok(f.indexOf("'WAHA_WEBHOOK_SECRET'") > ini);
  assert.match(f, /Promise\.all/);
});
test('o aviso do WAHA é preservado entre consultas sem ação', () => {
  assert.match(fonte(), /prev\?\.aviso/);
});
test('credencial ilegível não trava a lista e a mensagem da cifra chega à tela', () => {
  const c = readFileSync('api/admin/credenciais.ts', 'utf8');
  assert.match(c, /configurada: true, final: null/);
  assert.match(c, /MENSAGEM_ERRO_CIFRA/);
  assert.doesNotMatch(fonte(), /e\.message === 'Sessão expirada\.' \? 'Sessão expirada\.'/);
  assert.match(fonte(), /typeof json\.erro === 'string'/);
});
test('start avisa quando o webhook não é reconfigurado', () => {
  assert.match(waha(), /Defina WAHA_WEBHOOK_URL \(https\)/);
  assert.match(waha(), /não foi possível ler a configuração atual no WAHA \(HTTP/);
  assert.match(waha(), /Sessão iniciada, mas não foi possível ler a configuração do webhook\./);
  assert.match(waha(), /crie no n8n uma credencial Header Auth separada/);
});
