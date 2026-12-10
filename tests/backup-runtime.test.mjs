import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const requireFrontend = createRequire(new URL('../frontend/package.json', import.meta.url));
const ts = requireFrontend('typescript');

test('[R-010] exportador compilado carrega as dependências JavaScript usadas no servidor', () => {
  const prefixo = join(tmpdir(), 'finalzap-backup-runtime-');
  const pasta = mkdtempSync(prefixo);
  try {
    for (const nome of ['exportacao', 'pacote']) {
      const fonte = readFileSync(new URL('../lib/backup/' + nome + '.ts', import.meta.url), 'utf8');
      const { outputText } = ts.transpileModule(fonte, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
      });
      writeFileSync(join(pasta, nome + '.js'), outputText);
    }
    const pacote = createRequire(import.meta.url)(join(pasta, 'pacote.js'));
    assert.equal(typeof pacote.gerarPacote, 'function');
    assert.equal(typeof pacote.coletarStorage, 'function');
  } finally {
    assert.ok(resolve(pasta).startsWith(resolve(prefixo)));
    rmSync(pasta, { recursive: true });
  }
});
