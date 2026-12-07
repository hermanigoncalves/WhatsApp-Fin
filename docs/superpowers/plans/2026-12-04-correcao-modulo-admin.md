# Correção do módulo admin — Plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development (recomendado) ou superpowers:executing-plans para executar tarefa por tarefa. Os passos usam checkbox (`- [ ]`).

**Objetivo:** corrigir os 15 problemas confirmados na análise do módulo admin, sem mudar o schema do banco nem adicionar dependências.

**Arquitetura:** toda lógica nova fica em **módulos puros** (sem import de arquivo do projeto), porque o Node não resolve os imports sem extensão de `api/` e `lib/` nos testes: `import('./lib/admin/credenciais.ts')` falha com `ERR_MODULE_NOT_FOUND ... lib/auth/jwtAuth`. Os handlers e componentes só chamam essas funções. O que não tem como ser isolado é testado no padrão da casa: asserções sobre o código-fonte, como em `tests/waha_seguranca.test.ts`.

**Stack:** Node 24 (`node --test`, testes `.ts` importados **com extensão**), React + Vite, supabase-js 2, Vercel Functions, e2e com Playwright (`npm run e2e`).

**Origem:** análise do módulo admin feita nesta sessão (itens numerados de 1 a 16 abaixo).

## Mapa: item da análise → tarefa

| Item | Problema | Tarefa |
|---|---|---|
| 1 | Aba Tokens corta em 1000 linhas | 1 |
| 13 | Assinaturas e custos sem paginação | 1 |
| 2 | Criptografia falha aberta | 2 |
| 3 | WAHA_* gravados em texto puro / DEPLOY.md contraditório | 2 |
| 4 | Telefone editável mas descartado | 3 |
| 5 | WAHA_API_KEY reutilizada como segredo do webhook | 4 |
| 6 | Ação `webhook` morta | 4 |
| 7 | Chamadas ao WAHA estouram `maxDuration` | 4 |
| 10 | Reenvio duplica e-mail / sem limite | 5 |
| 9 | Vendas em outra moeda somem sem aviso | 6 |
| 14 | "Carregando..." eterno com período inválido | 6 |
| 15 | Churn ignora Inadimplente/Inativo | 6 |
| 8 | Custo de serviços diverge entre Dashboard e Tokens | 7 |
| 12 | Mock de auth ativável por env + teste que testa uma cópia | 8 |
| 11 | Datas vazias na edição | **Descartado:** `atualizar_assinatura` já converte `''` em `null` (`financeService.ts:684-685`) |
| 16 | `AssinaturasAdmin.tsx` com 990 linhas | **Fora do escopo:** é refatoração, não bug. Peça um plano próprio se quiser |

## Decisões que são suas (AGENTS.md: auth, credenciais e regra de produto)

O plano usa o **padrão recomendado**. Troque antes de executar, se quiser.

| # | Decisão | Padrão recomendado | Alternativa |
|---|---|---|---|
| D1 | Telefone na edição de assinatura | Somente leitura (o telefone liga a assinatura ao bot; trocá-lo move o acesso de número) | Permitir editar (exige incluir `telefone` em `AtualizarAssinaturaInput`) |
| D2 | WAHA_* em texto puro no banco | Cifrar automaticamente na primeira leitura | Script manual de migração |
| D3 | Segredo do webhook sem `WAHA_WEBHOOK_SECRET` | Não reconfigura o webhook e avisa na tela; o webhook atual continua funcionando | Bloquear o "Conectar" até configurar |
| D4 | Fórmula do churn | Cancelados ÷ (Ativos + Cancelados + Inadimplentes + Inativos) | Manter a atual |
| D5 | Mock de auth em desenvolvimento | Recusar o mock sempre que `VERCEL` estiver definida | Remover o mock |
| D6 | Vendas em outra moeda | Mostrar aviso com a quantidade de vendas fora da receita | Converter pela cotação (exige migração) |

## Restrições globais

- Sem migração nova e sem dependência nova. Todas as tarefas usam colunas que já existem.
- Mensagens ao usuário em pt-BR. Respostas da API nunca incluem e-mail, token, chave nem `message` de exceção.
- Teste de lógica importa o módulo puro com extensão `.ts` (`from '../lib/admin/cifra.ts'`).
- Formato cifrado imutável: `enc:v1:<iv b64>:<tag b64>:<dados b64>`, AES-256-GCM, chave = SHA-256 de `CREDENCIAIS_ENCRYPTION_KEY`. Valores já salvos em produção precisam continuar legíveis.
- Branch de trabalho: `fix/modulo-admin`, criado a partir de `publicar`.
- **Não faça stage de** `DEPLOY.md`, `n8n/*` nem `tests/correcoes_qa.test.ts` / `tests/sql_banco_limpo.test.mjs`: eles têm alterações suas ainda não commitadas. Edite `DEPLOY.md` no lugar e avise; nunca use `git add -A`.
- Commits terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Gate final: `npm run verificar` e `npm run e2e` passando.

## Pontos de atenção na revisão

1. **Credencial já cifrada em produção continua legível depois do refactor.** Teste com vetor fixo gerado pelo código atual (Tarefa 2).
2. **Paginação na fronteira:** exatamente 1000 linhas pede uma 2ª página vazia e para. Erro na página 2 lança, sem devolver lista parcial (Tarefa 1).
3. **Produção sem `WAHA_WEBHOOK_SECRET`:** clicar "Conectar" não pode sobrescrever o webhook atual (senão o bot para) nem enviar a `WAHA_API_KEY` (Tarefa 4).
4. **Falha no envio do e-mail libera a reserva do reenvio**, para o admin tentar de novo na hora (Tarefa 5).
5. **Cotação indisponível:** Dashboard e aba Tokens usam o mesmo `COTACAO_PADRAO` e mostram o mesmo valor (Tarefa 7).

---

### Task 0 (Tarefa 0): Branch de trabalho

- [ ] **Passo 1:** `git switch -c fix/modulo-admin`. Esperado: `Switched to a new branch`. As alterações não commitadas vão junto e continuam sem stage.

---

### Task 1 (Tarefa 1): Paginação das listas do admin (itens 1 e 13)

**Arquivos:**
- Criar: `frontend/src/lib/paginacao.ts`
- Modificar: `frontend/src/lib/financeService.ts` (`listar_todas_assinaturas` ~636, `listar_todo_uso_servico` ~749, `listar_todos_custos_fixos` ~852)
- Modificar: `frontend/src/pages/AssinaturasAdmin.tsx` (`carregar`, linhas 96-106)
- Teste: `tests/paginacao_admin.test.ts`

**Interfaces:**
- Produz: `lerTodasPaginas<T>(buscar: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>, tamanho?: number): Promise<T[]>` (padrão `tamanho = 1000`; lança o `error` recebido).

- [ ] **Passo 1: Escrever o teste que falha** em `tests/paginacao_admin.test.ts`:

```ts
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
```

- [ ] **Passo 2:** `node --test tests/paginacao_admin.test.ts`. Esperado: FAIL (`ERR_MODULE_NOT_FOUND` em `paginacao.ts`).
- [ ] **Passo 3: Implementar `lerTodasPaginas`** em `frontend/src/lib/paginacao.ts`, sem imports. Mesmo laço de `consultar_movimentacoes` (`financeService.ts:299-305`): para quando a página vier com menos de `tamanho` linhas.
- [ ] **Passo 4:** `node --test tests/paginacao_admin.test.ts`. Esperado: 4 PASS.
- [ ] **Passo 5: Usar nas três listas.** Cada `montar()` recebe `.order('id')` como desempate, senão linhas se repetem ou somem entre as páginas.
  - `listar_todo_uso_servico`: remover `.limit(1000)` e selecionar só `servico, custo_usd, custo_brl, tokens_entrada, tokens_saida, data, id`. Acima do `.select`, comentário: `// shortcut: soma no navegador; trocar por RPC de agregação se o período passar de ~20 mil linhas.`
  - `listar_todas_assinaturas` e `listar_todos_custos_fixos`: mesmo padrão, `select('*')`.
- [ ] **Passo 6: Guarda de corrida em `carregar`** (`AssinaturasAdmin.tsx:96`): `const geracao = useRef(0)`. Cada chamada faz `const minha = ++geracao.current`, busca as três listas com `Promise.all` e só chama os `set*` se `minha === geracao.current`.
- [ ] **Passo 7:** `npm run typecheck && npm test`. Esperado: tudo PASS.
- [ ] **Passo 8: Commit**

```bash
git add frontend/src/lib/paginacao.ts frontend/src/lib/financeService.ts frontend/src/pages/AssinaturasAdmin.tsx tests/paginacao_admin.test.ts
git commit -m "fix(admin): pagina uso_servico, assinaturas e custos além de 1000 linhas"
```

---

### Task 2 (Tarefa 2): Criptografia que falha fechada e cifra o que estiver em texto puro (itens 2 e 3; decisão D2)

**Arquivos:**
- Criar: `lib/admin/cifra.ts` (puro, só `node:crypto`)
- Modificar: `lib/admin/credenciais.ts` (remove `cifrarValor`/`decifrarValor`/`obterChaveCripto` e passa a importar de `./cifra`; ajusta `lerCredencial`)
- Modificar: `api/admin/credenciais.ts`, `api/admin/openai-custos.ts`, `api/admin/waha.ts` (tratar `ErroCifra`)
- Modificar (sem stage): `DEPLOY.md:113`
- Teste: `tests/credenciais_cifra.test.ts`

**Interfaces:**
- Produz:
  - `class ErroCifra extends Error { codigo: 'SEM_CHAVE' | 'CHAVE_INCORRETA' | 'FORMATO' }`
  - `cifrarValor(valor: string, segredo: string | undefined): string` lança `ErroCifra('SEM_CHAVE')` sem segredo
  - `decifrarValor(valor: string, segredo: string | undefined): string` devolve texto puro como está; para valor `enc:v1:` sem segredo lança `SEM_CHAVE`, com tag inválida lança `CHAVE_INCORRETA`, com menos de 3 partes lança `FORMATO`
  - `prepararLeitura(valorBanco: string | undefined, valorEnv: string | undefined, segredo: string | undefined): { valor: string | undefined; recifrar: string | null }`. O `recifrar` vem preenchido só quando `valorBanco` está em texto puro e há segredo.
  - `MENSAGEM_ERRO_CIFRA: Record<ErroCifra['codigo'], string>`
- Consome: nada.

- [ ] **Passo 1: Escrever o teste que falha** em `tests/credenciais_cifra.test.ts`. O vetor abaixo foi gerado com o código atual, chave `segredo-de-teste-fixo`, texto `sk-admin-abc123`:

```ts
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
```

- [ ] **Passo 2:** `node --test tests/credenciais_cifra.test.ts`. Esperado: FAIL (módulo inexistente).
- [ ] **Passo 3: Implementar `lib/admin/cifra.ts`** movendo o algoritmo de `lib/admin/credenciais.ts:9-38` sem mudar formato nem derivação da chave. A falha do `decipher.final()` vira `ErroCifra('CHAVE_INCORRETA')`. Mensagens:
  - `SEM_CHAVE`: `'CREDENCIAIS_ENCRYPTION_KEY não está configurada no servidor.'`
  - `CHAVE_INCORRETA`: `'As credenciais foram cifradas com outra CREDENCIAIS_ENCRYPTION_KEY. Restaure a chave anterior ou salve as credenciais de novo.'`
  - `FORMATO`: `'Credencial cifrada em formato inválido no banco.'`
- [ ] **Passo 4:** `node --test tests/credenciais_cifra.test.ts`. Esperado: 8 PASS.
- [ ] **Passo 5: Ligar em `lib/admin/credenciais.ts`.**
  - `lerCredencial` passa a usar `prepararLeitura(data?.valor, process.env[chave], process.env.CREDENCIAIS_ENCRYPTION_KEY)`.
  - Se vier `recifrar`, faz `upsert({ chave, valor: recifrar, atualizado_em })`. Se essa gravação falhar, só registra `console.error('[credenciais] recifrar falhou:', chave)` e devolve o valor mesmo assim.
  - O erro da leitura do banco (`error` do `select`) passa a ser lançado. Hoje ele é ignorado e cai na env sem avisar.
- [ ] **Passo 6: Mensagem clara nas três APIs.** No `catch` de cada handler: `if (e instanceof ErroCifra) return res.status(500).json({ error: MENSAGEM_ERRO_CIFRA[e.codigo] })`. Em `api/admin/credenciais.ts` o PUT chama `cifrarValor(texto, process.env.CREDENCIAIS_ENCRYPTION_KEY)`, então sem chave nada é gravado. O GET usa `decifrarValor(bruto, segredo)`.
- [ ] **Passo 7: Corrigir `DEPLOY.md:113` (não fazer stage).** Substituir "No painel admin do FinalZap (aba de credenciais), salve..." por: "Insira `WAHA_URL`, `WAHA_API_KEY`, `WAHA_WEBHOOK_SECRET` e `WAHA_WEBHOOK_URL` em `credenciais_servico` pelo SQL Editor. Na primeira leitura o servidor cifra cada valor com `CREDENCIAIS_ENCRYPTION_KEY`."
- [ ] **Passo 8:** `npm test`. Esperado: tudo PASS, inclusive `waha_seguranca` (as chamadas `lerCredencial(supabase, 'WAHA_...')` continuam no código).
- [ ] **Passo 9: Commit**

```bash
git add lib/admin/cifra.ts lib/admin/credenciais.ts api/admin/credenciais.ts api/admin/openai-custos.ts api/admin/waha.ts tests/credenciais_cifra.test.ts
git commit -m "fix(admin): credenciais falham fechado sem chave e texto puro é cifrado na leitura"
```

---

### Task 3 (Tarefa 3): Telefone somente leitura na edição (item 4; decisão D1)

**Arquivos:**
- Modificar: `frontend/src/pages/AssinaturasAdmin.tsx:541-544`
- Teste: `tests/admin_painel.test.ts` (novo; asserções sobre o código-fonte, padrão de `waha_seguranca.test.ts`)

- [ ] **Passo 1: Escrever o teste que falha**

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const fonte = () => readFileSync('frontend/src/pages/AssinaturasAdmin.tsx', 'utf8');

test('telefone não é editável na edição de assinatura (o valor seria descartado)', () => {
  assert.match(fonte(), /type="tel"[^>]*readOnly=\{!!editId\}/);
  assert.match(fonte(), /Telefone não pode ser alterado aqui/);
});
```

- [ ] **Passo 2:** `node --test tests/admin_painel.test.ts`. Esperado: FAIL.
- [ ] **Passo 3: Implementar.** No `<input type="tel">`, colocar `readOnly={!!editId}` antes de `value` (a regex do teste depende dessa ordem). Somar a `className` existente `read-only:bg-slate-100 read-only:cursor-not-allowed dark:read-only:bg-slate-800`. Quando `editId` existir, mostrar abaixo `<p className="text-xs text-slate-400 mt-1">Telefone não pode ser alterado aqui: ele liga a assinatura ao WhatsApp.</p>`.
- [ ] **Passo 4:** `node --test tests/admin_painel.test.ts && npm run typecheck`. Esperado: PASS.
- [ ] **Passo 5: Commit**

```bash
git add frontend/src/pages/AssinaturasAdmin.tsx tests/admin_painel.test.ts
git commit -m "fix(admin): telefone somente leitura ao editar assinatura"
```

---

### Task 4 (Tarefa 4): WAHA sem reuso de chave, sem código morto e com prazo total (itens 5, 6 e 7; decisão D3)

**Arquivos:**
- Modificar: `api/admin/waha.ts`
- Modificar: `frontend/src/pages/AssinaturasAdmin.tsx` (tipo do estado `waha` e exibição de `aviso`)
- Teste: `tests/admin_painel.test.ts` (acrescentar)

**Interfaces:**
- Produz: a resposta de `GET/POST /api/admin/waha` ganha `aviso?: string`. O resto do contrato continua igual.

- [ ] **Passo 1: Escrever os testes que falham** (acrescentar em `tests/admin_painel.test.ts`):

```ts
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
```

- [ ] **Passo 2:** `node --test tests/admin_painel.test.ts`. Esperado: os 5 novos FAIL.
- [ ] **Passo 3: Implementar em `api/admin/waha.ts`:**
  - Logo após `exigirAdmin`, criar `const prazo = AbortSignal.timeout(25_000)` e usar `signal: prazo` em `waha()`. Fica abaixo do `maxDuration: 30` do `vercel.json`.
  - Apagar o ramo `if (req.method === 'POST' && req.body?.acao === 'webhook') {...}` (linhas 32-48). O `else if` seguinte vira `if`.
  - No bloco do webhook após `start`, ler `WAHA_WEBHOOK_SECRET` sem fallback. Sem segredo: não faz o PUT e define `aviso = 'Webhook não reconfigurado. Defina WAHA_WEBHOOK_SECRET em credenciais_servico e clique em Conectar de novo.'`. Com segredo: se o PUT não for `ok`, define `aviso = \`Sessão iniciada, mas o WAHA recusou o webhook (HTTP ${r.status}).\``.
  - Incluir `aviso` (quando houver) nos `res.status(200).json(...)` finais (linhas 105 e 117).
  - No `catch`: `if (e?.name === 'TimeoutError') return res.status(504).json({ error: 'O WAHA não respondeu em 25 s. Clique em Atualizar.' })`. Fica depois do tratamento de `ErroCifra` da Tarefa 2.
- [ ] **Passo 4: Tela.** No tipo do estado `waha` (`AssinaturasAdmin.tsx:62`), acrescentar `aviso?: string`. Abaixo do status, mostrar `{waha.aviso && <p role="status" className="text-sm text-amber-600 dark:text-amber-400">{waha.aviso}</p>}`.
- [ ] **Passo 5:** `npm test && npm run typecheck`. Esperado: tudo PASS, inclusive o teste existente `dados do WAHA vêm exclusivamente do banco`.
- [ ] **Passo 6: Commit**

```bash
git add api/admin/waha.ts frontend/src/pages/AssinaturasAdmin.tsx tests/admin_painel.test.ts
git commit -m "fix(admin): webhook WAHA sem reuso da API key, prazo único de 25 s e remoção da ação morta"
```

> **Passo operacional seu, depois do deploy** (não bloqueia o código): gere um segredo aleatório, grave em `credenciais_servico` como `WAHA_WEBHOOK_SECRET`, coloque o mesmo valor na credencial `httpHeaderAuth` do nó "Mensagem no WhatsApp" no n8n e clique em **Conectar**. Até lá o webhook atual segue funcionando, e o painel mostra o aviso.

---

### Task 5 (Tarefa 5): Reenvio de convite com reserva atômica (item 10)

**Arquivos:**
- Modificar: `lib/admin/reenvio.ts`
- Modificar: `lib/supabaseAdmin.ts` (`criarDepsReenvio`, linhas 187-237)
- Modificar: `api/admin/reenviar-convite.ts` (passar `intervaloMs`)
- Modificar: `frontend/src/lib/reenvio.ts` (traduzir 429)
- Modificar: `frontend/src/pages/AssinaturasAdmin.tsx` (`handleReenviar`: estado `reenviando`)
- Teste: `tests/admin_reenvio.test.ts`, `tests/reenvio_front.test.ts`, `tests/e2e/suite.mjs` (linhas 1046 e 1298 usam `registrarReenvio`)

**Interfaces:**
- Produz em `lib/admin/reenvio.ts`:
  - `export const INTERVALO_REENVIO_MS = 2 * 60 * 1000`
  - `AssinaturaReenvio` ganha `reenviadoEm: Date | null; reenviadoPor: string | null`
  - `ContextoReenvio`: troca `registrarReenvio` por `reservarReenvio(assinaturaId: string, adminId: string, limite: Date): Promise<boolean>` e `liberarReenvio(assinaturaId: string, anterior: { em: Date | null; por: string | null }): Promise<void>`; ganha `intervaloMs: number`
  - Nova resposta: `429 { erro: 'Convite reenviado há instantes. Aguarde 2 minutos.' }`

- [ ] **Passo 1: Escrever/ajustar os testes que falham** em `tests/admin_reenvio.test.ts`. No contexto fake de `tratarReenvio` (linha ~73), trocar `registrarReenvio` por `reservarReenvio` (padrão `async () => true`, registrando chamadas) e `liberarReenvio`, e acrescentar `intervaloMs: INTERVALO_REENVIO_MS`. Casos novos:
  - `reservarReenvio` devolve `false` → `{ status: 429, corpo: { erro: 'Convite reenviado há instantes. Aguarde 2 minutos.' } }` e `enviarEmail` não é chamado.
  - `reservarReenvio` recebe `limite = agora − intervaloMs` (com `agora = AGORA`: `new Date(AGORA.getTime() - 120000)`) e é chamado **antes** de `enviarEmail` (conferir a ordem num array de chamadas).
  - `enviarEmail` lança → status 500, `liberarReenvio` chamado com `{ em: <reenviadoEm da assinatura>, por: <reenviadoPor> }`, log com `etapa: 'enviar'`.
  - O teste antigo "500 quando registrarReenvio lanca" (linha 210) vira: `reservarReenvio` lança → 500 com `etapa: 'reservar'`, sem envio.
  - Em `tests/reenvio_front.test.ts`: `traduzirRespostaReenvio(429, { erro: 'Convite reenviado há instantes. Aguarde 2 minutos.' })` → `{ ok: false, motivo: 'Convite reenviado há instantes. Aguarde 2 minutos.' }`.
- [ ] **Passo 2:** `node --test tests/admin_reenvio.test.ts tests/reenvio_front.test.ts`. Esperado: FAIL nos casos novos.
- [ ] **Passo 3: Implementar `tratarReenvio`.** Ordem: `buscar` → `decidirReenvio` → `reservar` (se `false`, 429) → `enviar` (se lançar, `liberarReenvio` dentro de try/catch próprio e depois 500) → 200. `etapa` assume `'buscar' | 'reservar' | 'enviar' | 'liberar'`.
- [ ] **Passo 4: Implementar em `criarDepsReenvio`.**
  - `buscarAssinatura` também seleciona `convite_reenviado_em, convite_reenviado_por`.
  - `reservarReenvio`: update condicional atômico que devolve se reservou:

```ts
const { data, error } = await db.from('assinaturas')
  .update({ convite_reenviado_por: adminId, convite_reenviado_em: new Date().toISOString() })
  .eq('id', assinaturaId)
  .or(`convite_reenviado_em.is.null,convite_reenviado_em.lt.${limite.toISOString()}`)
  .select('id');
if (error) throw new Error(erroSeguro('Falha ao reservar reenvio', error));
return (data ?? []).length > 0;
```

  - O teste unitário usa contexto fake, então o filtro `.or(...)` só é exercitado contra o Supabase real. Antes do commit, confira num banco de teste que a 2ª chamada em menos de 2 min devolve `[]`. Se o PostgREST recusar o timestamp, coloque o valor entre aspas: `convite_reenviado_em.lt."${iso}"`.
  - `liberarReenvio`: `update({ convite_reenviado_em: anterior.em?.toISOString() ?? null, convite_reenviado_por: anterior.por })` com `.eq('id', assinaturaId)`.
  - Remover `registrarReenvio`.
- [ ] **Passo 5:** em `api/admin/reenviar-convite.ts`, passar `intervaloMs: INTERVALO_REENVIO_MS` no contexto. Em `frontend/src/lib/reenvio.ts`, tratar 429 igual ao 409 (motivo do corpo).
- [ ] **Passo 6: Tela.** Criar `const [reenviando, setReenviando] = useState<string | null>(null)`. `handleReenviar` retorna logo se `reenviando`; faz `setReenviando(id)` antes do fetch e `setReenviando(null)` no `finally`. O botão de e-mail fica com `disabled={reenviando === a.id}`.
- [ ] **Passo 7: e2e.** Em `tests/e2e/suite.mjs:1046` e `:1298`, trocar `registrarReenvio` pelos fakes `reservarReenvio`/`liberarReenvio` com a mesma intenção do teste (o de 1298 registra `assId`/`admId` em `reservarReenvio`) e acrescentar `intervaloMs`.
- [ ] **Passo 8:** `npm test && npm run typecheck`. Esperado: tudo PASS.
- [ ] **Passo 9: Commit**

```bash
git add lib/admin/reenvio.ts lib/supabaseAdmin.ts api/admin/reenviar-convite.ts frontend/src/lib/reenvio.ts frontend/src/pages/AssinaturasAdmin.tsx tests/admin_reenvio.test.ts tests/reenvio_front.test.ts tests/e2e/suite.mjs
git commit -m "fix(admin): reenvio de convite com reserva atômica e intervalo de 2 minutos"
```

---

### Task 6 (Tarefa 6): Dashboard: moeda, período inválido e churn (itens 9, 14 e 15; decisões D4 e D6)

**Arquivos:**
- Modificar: `frontend/src/lib/dashboardAdmin.ts`
- Modificar: `frontend/src/pages/AdminDashboard.tsx`
- Teste: `tests/dashboard_admin.test.ts` (acrescentar), `tests/e2e/suite.mjs` (mocks, se faltarem)

**Interfaces:**
- Produz: `taxaCancelamento(c: { ativos: number; cancelados: number; inadimplentes: number; inativos: number }): { taxa: number; base: number }` (`taxa` em %, 0 quando `base` = 0).

- [ ] **Passo 1: Escrever o teste que falha**

```ts
test('taxaCancelamento: cancelados sobre todos os status', async () => {
  const { taxaCancelamento } = await import('../frontend/src/lib/dashboardAdmin.ts');
  assert.deepEqual(taxaCancelamento({ ativos: 70, cancelados: 10, inadimplentes: 15, inativos: 5 }), { taxa: 10, base: 100 });
  assert.deepEqual(taxaCancelamento({ ativos: 0, cancelados: 0, inadimplentes: 0, inativos: 0 }), { taxa: 0, base: 0 });
});
```

- [ ] **Passo 2:** `node --test tests/dashboard_admin.test.ts`. Esperado: FAIL.
- [ ] **Passo 3: Implementar `taxaCancelamento`** em `dashboardAdmin.ts`.
- [ ] **Passo 4: `AdminDashboard.tsx`.**
  - **Contagens:** trocar as 2 contagens por 4 (`Ativo`, `Cancelado`, `Inadimplente`, `Inativo`) no mesmo `Promise.all`, todas `head: true`. O card "Taxa de cancelamento" usa `taxaCancelamento` com a dica `` `${canceladas} cancelado(s) de ${base} assinaturas (todos os status)` ``. Acrescentar o card "Inadimplentes" (`dica: 'Status Inadimplente agora'`).
  - **Moeda:** no efeito do período, junto de `resumo_admin_periodo`, contar `supabase.from('entradas').select('transacao', { count: 'exact', head: true }).neq('moeda', 'BRL').gte('data', periodo.inicio).lte('data', periodo.fim)`. Se `count > 0`, mostrar acima dos cards: `` `${count} venda(s) em outra moeda no período não entram na receita.` `` (classe âmbar, igual ao aviso da cotação).
  - **Período inválido:** antes do `if (!meses || !dadosPeriodo)`, colocar `if (!valido) return <p role="alert" className="text-sm text-amber-600 dark:text-amber-400">Período inválido: a data inicial precisa ser anterior ou igual à final.</p>`.
- [ ] **Passo 5:** `npm test && npm run typecheck`. Esperado: PASS.
- [ ] **Passo 6:** `npm run e2e`. Se o dashboard quebrar por falta de mock de `entradas`/contagens, acrescentar o caso no roteador de `/rest/v1/` (`tests/e2e/suite.mjs:444`), devolvendo `content-range: */0`. Esperado: suíte verde e screenshot do dashboard sem erro.
- [ ] **Passo 7: Commit**

```bash
git add frontend/src/lib/dashboardAdmin.ts frontend/src/pages/AdminDashboard.tsx tests/dashboard_admin.test.ts tests/e2e/suite.mjs
git commit -m "fix(admin): churn com todos os status, aviso de vendas em outra moeda e período inválido"
```

---

### Task 7 (Tarefa 7): Mesmo custo de serviços no Dashboard e na aba Tokens (item 8)

O bot grava `custo_brl` com cotação fixa (`USD_BRL` ou 5,5: `lib/financeiro/usoOpenAI.ts:25-28`). O Dashboard converte `custo_usd` pela cotação do dia. A aba Tokens passa a usar a mesma regra da RPC `resumo_admin_periodo`: linhas com `custo_usd > 0` convertidas pela cotação do dia; as demais, `custo_brl`.

**Arquivos:**
- Modificar: `frontend/src/lib/dashboardAdmin.ts`
- Modificar: `frontend/src/pages/AssinaturasAdmin.tsx` (`resumoUso`, linhas 390-397; cards da aba Tokens, 734-748; efeito da aba Tokens, 176-180)
- Teste: `tests/dashboard_admin.test.ts`

**Interfaces:**
- Consome: `buscarCotacaoDolar`, `COTACAO_PADRAO` (já existem).
- Produz: `resumirUsoPorServico(usos: { servico: string; custo_usd: number | null; custo_brl: number | null; tokens_entrada: number | null; tokens_saida: number | null }[], cotacao: number): Record<string, { custoUsd: number; custoBrl: number; tokens: number }>` (`custoBrl` arredondado a centavos).

- [ ] **Passo 1: Escrever o teste que falha**

```ts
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
  // bate com o Dashboard para os mesmos dados
  const mes = calcularMes({ entradas: 0, qtd_entradas: 0, taxas_hotmart: 0, custos_fixos: 0, custo_servicos_usd: 2, custo_servicos_brl: 3 }, 5);
  assert.equal(mes.servicosBrl, r.openai.custoBrl + r.whatsapp.custoBrl);
});
```

- [ ] **Passo 2:** `node --test tests/dashboard_admin.test.ts`. Esperado: FAIL.
- [ ] **Passo 3: Implementar `resumirUsoPorServico`** em `dashboardAdmin.ts`.
- [ ] **Passo 4: Tela.**
  - Estado `cotacao` igual ao do `AdminDashboard` (`{ valor, em, falhou }`, inicial `COTACAO_PADRAO`), carregado com `buscarCotacaoDolar()` no efeito da aba `tokens`.
  - `resumoUso = resumirUsoPorServico(usos, cotacao.valor)`. Cada card mostra `formatar_moeda_brl(r.custoBrl)` e, abaixo, `US$ r.custoUsd.toFixed(2)`.
  - Acima dos cards, a mesma linha de cotação do Dashboard (âmbar quando `falhou`).
- [ ] **Passo 5:** `npm test && npm run typecheck`. Esperado: PASS.
- [ ] **Passo 6: Commit**

```bash
git add frontend/src/lib/dashboardAdmin.ts frontend/src/pages/AssinaturasAdmin.tsx tests/dashboard_admin.test.ts
git commit -m "fix(admin): aba Tokens usa a mesma conversão de custos do Dashboard"
```

---

### Task 8 (Tarefa 8): Mock de autenticação nunca ativo na Vercel (item 12; decisão D5)

Hoje `tests/jwtAuth.test.mjs` testa uma **cópia** da função, não `lib/auth/jwtAuth.ts`, então qualquer mudança real passa despercebida. `jwtAuth.ts` só importa `@supabase/supabase-js`, então pode ser importado direto.

**Arquivos:**
- Modificar: `lib/auth/jwtAuth.ts:17`
- Teste: `tests/jwtAuth.test.mjs` (trocar a cópia pelo import real)

- [ ] **Passo 1: Reescrever o teste para o módulo real.** Apagar `validateJwtAuthTest` e importar `import { validateJwtAuth } from '../lib/auth/jwtAuth.ts'`. Cada caso define `process.env` e restaura no `finally`. Casos:
  - Dev + `ALLOW_DEV_MOCK_AUTH=true` + sem `VERCEL` → `user.id` = `x-mock-user-id`.
  - **Novo:** dev + `ALLOW_DEV_MOCK_AUTH=true` + `VERCEL='1'` + sem Authorization → `statusCode` 401.
  - Produção sem Authorization → 401.
  - `Bearer ` vazio → 401.
  - Com `Authorization: Bearer x` e sem `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (apagar as quatro) → 500.
- [ ] **Passo 2:** `node --test tests/jwtAuth.test.mjs`. Esperado: só o caso `VERCEL` FAIL.
- [ ] **Passo 3: Implementar.** A condição da linha 17 ganha `&& !process.env.VERCEL`.
- [ ] **Passo 4:** `node --test tests/jwtAuth.test.mjs`. Esperado: tudo PASS.
- [ ] **Passo 5: Commit**

```bash
git add lib/auth/jwtAuth.ts tests/jwtAuth.test.mjs
git commit -m "fix(auth): mock de desenvolvimento nunca vale na Vercel; teste usa o módulo real"
```

---

### Task 9 (Tarefa 9): Verificação final

- [ ] **Passo 1:** `npm run verificar`. Esperado: lint, typecheck, higiene, regras, testes e build sem erro.
- [ ] **Passo 2:** `npm run e2e`. Esperado: suíte verde. Conferir os screenshots das abas Dashboard, Assinaturas (modal de edição com telefone travado), Tokens (cotação + US$) e Conexão WhatsApp.
- [ ] **Passo 3:** `git status --short`. Esperado: só `DEPLOY.md` (alteração da Tarefa 2 somada às suas), `n8n/*` e os dois testes que já estavam modificados, nenhum deles em stage.
- [ ] **Passo 4: Relatório ao usuário:**
  - commits feitos;
  - edição pendente em `DEPLOY.md`;
  - passos operacionais: `CREDENCIAIS_ENCRYPTION_KEY` configurada na Vercel antes do deploy (sem ela, salvar credencial agora falha de propósito) e `WAHA_WEBHOOK_SECRET` + credencial do n8n (Tarefa 4);
  - o que não foi verificado: banco de produção e o WAHA real.

## Achado fora do escopo (avisar, não corrigir)

`npm run typecheck` só verifica `frontend/src` (`frontend/tsconfig.app.json:27`). `api/` e `lib/` **não passam por checagem de tipos**. Ligar isso pode revelar erros antigos; fica para um plano separado, se você quiser.
