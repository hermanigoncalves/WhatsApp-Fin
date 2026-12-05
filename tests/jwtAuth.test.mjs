import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateJwtAuth } from '../lib/auth/jwtAuth.ts';

const CHAVES = [
  'NODE_ENV', 'ALLOW_DEV_MOCK_AUTH', 'VERCEL',
  'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY',
];

// Define o ambiente do caso (undefined apaga a chave) e restaura o original no finally.
async function comEnv(env, fn) {
  const original = Object.fromEntries(CHAVES.map((k) => [k, process.env[k]]));
  try {
    for (const k of CHAVES) delete process.env[k];
    for (const [k, v] of Object.entries(env)) if (v !== undefined) process.env[k] = v;
    return await fn();
  } finally {
    for (const k of CHAVES) {
      if (original[k] === undefined) delete process.env[k];
      else process.env[k] = original[k];
    }
  }
}

describe('Middleware JWT (módulo real lib/auth/jwtAuth.ts)', () => {
  it('Dev + ALLOW_DEV_MOCK_AUTH=true + sem VERCEL usa x-mock-user-id', async () => {
    const res = await comEnv({ NODE_ENV: 'development', ALLOW_DEV_MOCK_AUTH: 'true' }, () =>
      validateJwtAuth({ headers: { 'x-mock-user-id': 'user-123' } }));
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.user?.id, 'user-123');
    assert.strictEqual(res.error, null);
  });

  it('Mock nunca vale na Vercel, mesmo com dev + ALLOW_DEV_MOCK_AUTH=true', async () => {
    const res = await comEnv({ NODE_ENV: 'development', ALLOW_DEV_MOCK_AUTH: 'true', VERCEL: '1' }, () =>
      validateJwtAuth({ headers: { 'x-mock-user-id': 'user-123' } }));
    assert.strictEqual(res.statusCode, 401);
    assert.strictEqual(res.user, null);
  });

  it('Produção sem Authorization retorna 401', async () => {
    const res = await comEnv({ NODE_ENV: 'production' }, () => validateJwtAuth({ headers: {} }));
    assert.strictEqual(res.statusCode, 401);
    assert.strictEqual(res.user, null);
    assert.match(res.error, /Authorization/);
  });

  it('Cabeçalho sem prefixo Bearer retorna 401', async () => {
    const res = await comEnv({ NODE_ENV: 'production' }, () =>
      validateJwtAuth({ headers: { authorization: 'Basic 123456' } }));
    assert.strictEqual(res.statusCode, 401);
    assert.strictEqual(res.user, null);
  });

  it('Bearer vazio retorna 401', async () => {
    const res = await comEnv({ NODE_ENV: 'production' }, () =>
      validateJwtAuth({ headers: { authorization: 'Bearer   ' } }));
    assert.strictEqual(res.statusCode, 401);
    assert.strictEqual(res.user, null);
  });

  it('Bearer sem variáveis do Supabase retorna 500', async () => {
    const res = await comEnv({ NODE_ENV: 'production' }, () =>
      validateJwtAuth({ headers: { authorization: 'Bearer x' } }));
    assert.strictEqual(res.statusCode, 500);
    assert.strictEqual(res.user, null);
  });
});
