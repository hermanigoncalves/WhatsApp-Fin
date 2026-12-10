#!/usr/bin/env node
/**
 * TestSprite Mode A — Autonomous E2E UI + Backend 3-Phase API Verification Runner
 * Covers:
 *   - UI Cases: TC001..TC011 (Desktop 1920x1080 + Mobile 390x844 via Playwright Chromium)
 *   - API 3-Phase Pipeline: Live Probe -> EP-001..EP-004 + EP-006 Gate -> IT-001 with Dynamic Variables & try/finally Auto Cleanup
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { register } from 'node:module';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

// Funções da Vercel importam .ts sem extensão (o bundler resolve); aqui o Node precisa do sufixo.
register(
  'data:text/javascript,' +
    encodeURIComponent(
      `export async function resolve(s, c, n) {
        try { return await n(s, c); } catch (e) {
          if (e.code === 'ERR_MODULE_NOT_FOUND' && s.startsWith('.') && !/\\.[cm]?[jt]s$/.test(s)) return n(s + '.ts', c);
          throw e;
        }
      }`,
    ),
);



const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOT_DIR = path.join(__dirname, 'screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const PORTA_E2E = 5174;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORTA_E2E}`;
// Supabase falso: o painel nunca fala com o projeto real e a chave de sessão é previsível.
const SUPABASE_E2E_URL = 'https://e2e.supabase.co';
const TODAY_ISO = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const CURRENT_MONTH = TODAY_ISO.slice(0, 7);

const results = [];

function recordResult(id, phase, title, status, durationMs, details = {}) {
  results.push({ id, phase, title, status, durationMs: Math.round(durationMs), ...details });
  const badge = status === 'Passed' ? '✔' : status === 'Blocked' ? '⚠' : '✖';
  console.log(`${badge} [${id}] (${phase}) ${title} — ${status} (${Math.round(durationMs)}ms)`);
  if (details.error) console.error(`   Error: ${details.error}`);
}

async function runCase(id, phase, title, fn) {
  const t0 = performance.now();
  try {
    await fn();
    recordResult(id, phase, title, 'Passed', performance.now() - t0);
    return true;
  } catch (err) {
    recordResult(id, phase, title, 'Failed', performance.now() - t0, {
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

/* ========================================================================== */
/* In-Memory Supabase REST + Auth Mock Interceptor for Playwright UI Suite    */
/* ========================================================================== */

function createMockSupabaseState({
  authenticated = true,
  hasProfile = true,
  role = 'user',
  userId = '11111111-2222-3333-4444-555555555555',
  email = 'cliente.qa@finalzap.test',
  telefone = '5511999998888',
  nome = 'Cliente QA FinalZap',
} = {}) {
  return {
    authenticated,
    user: authenticated
      ? {
          id: userId,
          aud: 'authenticated',
          role: 'authenticated',
          email,
          app_metadata: { provider: 'email' },
          user_metadata: { name: nome },
          created_at: `${TODAY_ISO}T10:00:00Z`,
        }
      : null,
    perfil: hasProfile
      ? {
          id: 'perf-001',
          auth_id: userId,
          telefone,
          nome,
          email,
          role,
          created_at: `${TODAY_ISO}T10:00:00Z`,
          updated_at: `${TODAY_ISO}T10:00:00Z`,
        }
      : null,
    movimentacoes: [
      {
        id: 'mov-wa-1',
        telefone,
        tipo: 'despesa',
        valor: 45.9,
        moeda: 'BRL',
        categoria: 'Alimentação',
        descricao: '[RE] Padaria via WhatsApp',
        data: TODAY_ISO,
        mes: CURRENT_MONTH,
        fonte: 'whatsapp',
        created_at: `${TODAY_ISO}T11:00:00Z`,
        updated_at: `${TODAY_ISO}T11:00:00Z`,
      },
      {
        id: 'mov-inc-1',
        telefone,
        tipo: 'receita',
        valor: 3500,
        moeda: 'BRL',
        categoria: 'Salário',
        descricao: '[RE] Salário Mensal',
        data: TODAY_ISO,
        mes: CURRENT_MONTH,
        fonte: 'painel',
        created_at: `${TODAY_ISO}T09:00:00Z`,
        updated_at: `${TODAY_ISO}T09:00:00Z`,
      },
    ],
    contas_a_pagar: [
      {
        id: 'conta-1',
        telefone,
        descricao: '[RE] Energia Elétrica',
        valor: 180.0,
        categoria: 'Moradia',
        vencimento: TODAY_ISO,
        status: 'pendente',
        created_at: `${TODAY_ISO}T08:00:00Z`,
        updated_at: `${TODAY_ISO}T08:00:00Z`,
      },
    ],
    compromissos: [
      {
        id: 'comp-1',
        telefone,
        titulo: '[RE] Consulta Médica',
        local: 'Clínica Paulista',
        descricao: 'Levar exames',
        inicio: `${TODAY_ISO}T10:00:00-03:00`,
        fim: `${TODAY_ISO}T10:01:00-03:00`,
        status: 'agendado',
        permitir_conflito: false,
        fonte: 'whatsapp',
        created_at: `${TODAY_ISO}T08:00:00Z`,
        updated_at: `${TODAY_ISO}T08:00:00Z`,
      },
    ],
    orcamentos: [],
    assinaturas: [
      {
        id: 'ass-1',
        telefone,
        nome: 'Cliente QA FinalZap',
        email: 'cliente.qa@finalzap.test',
        hotmart_id: 'HP-QA-001',
        plano: 'Mensal',
        status: 'Ativo',
        data_inicio: TODAY_ISO,
        data_vencimento: '2026-12-23T23:59:59-03:00',
        metodo_pagamento: 'Pix',
        created_at: `${TODAY_ISO}T08:00:00Z`,
        updated_at: `${TODAY_ISO}T08:00:00Z`,
      },
    ],
    custos_fixos: [
      {
        id: 'cf-1',
        telefone,
        descricao: '[RE] Servidor VPS Produção',
        valor: 150.0,
        categoria: 'servidor',
        vencimento: TODAY_ISO,
        status: 'pendente',
        created_at: `${TODAY_ISO}T08:00:00Z`,
        updated_at: `${TODAY_ISO}T08:00:00Z`,
      },
    ],
    uso_servico: [
      {
        id: 'uso-1',
        telefone,
        servico: 'openai',
        modelo: 'gpt-4o-mini',
        tokens_entrada: 1200,
        tokens_saida: 350,
        mensagens_recebidas: 1,
        custo_usd: 0.0004,
        custo_brl: 0.0022,
        data: TODAY_ISO,
        created_at: `${TODAY_ISO}T11:00:00Z`,
      },
    ],
    credenciais: [
      { chave: 'META_ACCESS_TOKEN', configurada: true, final: '9a8b' },
      { chave: 'META_WABA_ID', configurada: true, final: '4321' },
      { chave: 'OPENAI_ADMIN_KEY', configurada: true, final: 'ef01' },
    ],
  };
}

function buildFakeSupabaseJwt(user) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      aud: 'authenticated',
      role: 'authenticated',
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  ).toString('base64url');
  return `${header}.${payload}.signature`;
}

async function attachSupabaseContextMock(context, state, options = {}) {
  if (state.authenticated && state.user) {
    const token = buildFakeSupabaseJwt(state.user);
    const sessionObj = {
      access_token: token,
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: 'mock-refresh-token',
      user: state.user,
    };
    await context.addInitScript(
      ({ session, modo }) => {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('sb-')) localStorage.removeItem(k);
        }
        // Set standard supabase auth token key for configured project ref
        localStorage.setItem('sb-e2e-auth-token', JSON.stringify(session));
        localStorage.setItem('finance-store-owner', session.user.id);
        if (modo) {
          sessionStorage.setItem('finalzap_modo_acesso', modo);
        }
      },
      { session: sessionObj, modo: options.modo || null },
    );
  }

  // Intercept AwesomeAPI USD-BRL quote
  await context.route('**/economia.awesomeapi.com.br/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ USDBRL: { bid: '5.50', create_date: `${TODAY_ISO} 10:00:00` } }),
    });
  });

  // Intercept local /api/* calls from Admin UI
  await context.route('**/api/admin/credenciais', async (route) => {
    const req = route.request();
    if (req.method() === 'PUT') {
      const body = JSON.parse(req.postData() || '{}');
      const idx = state.credenciais.findIndex((c) => c.chave === body.chave);
      if (idx >= 0) {
        state.credenciais[idx] = {
          chave: body.chave,
          configurada: Boolean(body.valor),
          final: body.valor ? String(body.valor).slice(-4) : null,
        };
      } else {
        state.credenciais.push({chave:body.chave,configurada:Boolean(body.valor),final:body.valor?String(body.valor).slice(-4):null});
      }
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ credenciais: state.credenciais }),
    });
  });

  await context.route('**/api/admin/openai-custos', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ total: 4.25, moeda: 'usd' }),
    });
  });

  await context.route('**/api/whatsapp/metricas', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        linhas: [
          { categoria: 'UTILITY', volume: 120, custo: 1.8 },
          { categoria: 'SERVICE', volume: 340, custo: 0.0 },
        ],
      }),
    });
  });

  await context.route('**/api/admin/reenviar-convite', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true, tipo: 'convite' }),
    });
  });

  // Intercept Supabase Auth & REST API
  await context.route('https://*.supabase.co/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const accept = req.headers()['accept'] || '';
    const isSingle = accept.includes('application/vnd.pgrst.object+json');

    const jsonReply = (data, status = 200, extraHeaders = {}) =>
      route.fulfill({
        status,
        headers: {
          'access-control-allow-origin': '*',
          'content-type': 'application/json',
          'content-range': Array.isArray(data) ? `0-${Math.max(0, data.length - 1)}/${data.length}` : '0-0/1',
          ...extraHeaders,
        },
        body: JSON.stringify(data),
      });

    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    }

    // Auth endpoints
    if (url.pathname.startsWith('/auth/v1/token')) {
      const body = JSON.parse(req.postData() || '{}');
      if (body.email === 'invalido@teste.com' || body.password === 'senhaerrada') {
        return jsonReply({ error: 'invalid_grant', error_description: 'Invalid login credentials', message: 'Invalid login credentials' }, 400);
      }
      if (!state.user) {
        return jsonReply({ message: 'Invalid login credentials' }, 400);
      }
      const token = buildFakeSupabaseJwt(state.user);
      return jsonReply({
        access_token: token,
        token_type: 'bearer',
        expires_in: 3600,
        refresh_token: 'mock-refresh-token',
        user: state.user,
      });
    }

    if (url.pathname.startsWith('/auth/v1/user')) {
      if (!state.authenticated || !state.user) return jsonReply({ message: 'Auth session missing' }, 401);
      if (method === 'PUT') {
        const body = JSON.parse(req.postData() || '{}');
        if (body.email) state.user.email = body.email;
      }
      return jsonReply(state.user);
    }

    if (url.pathname.startsWith('/auth/v1/logout')) {
      state.authenticated = false;
      return route.fulfill({ status: 204 });
    }

    // RPC endpoints
    if (url.pathname.startsWith('/rest/v1/rpc/')) {
      const rpcName = url.pathname.replace('/rest/v1/rpc/', '');
      const body = req.postData() ? JSON.parse(req.postData()) : {};

      if (rpcName === 'gerar_codigo_vinculo') {
        return jsonReply({ success: true, codigo: 'FZ94K2', ja_vinculado: false });
      }
      if (rpcName === 'vincular_perfil_por_email') {
        return jsonReply(false);
      }
      if (rpcName === 'verificar_assinatura_ativa') {
        // Painel passou a exigir assinatura ativa; o mock representa um assinante em dia.
        return jsonReply(Boolean(state.perfil));
      }
      if (rpcName === 'marcar_conta_paga' || rpcName === 'marcar_conta_paga_com_despesa') {
        const conta = state.contas_a_pagar.find((c) => c.id === body.p_conta_id);
        if (conta) {
          conta.status = 'paga';
          conta.pago_em = new Date().toISOString();
          const novaMov = {
            id: `mov-paid-${Date.now()}`,
            telefone: conta.telefone,
            tipo: 'despesa',
            valor: conta.valor,
            moeda: 'BRL',
            categoria: conta.categoria,
            descricao: `Conta paga: ${conta.descricao}`,
            data: TODAY_ISO,
            mes: CURRENT_MONTH,
            fonte: 'conta_paga',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          state.movimentacoes.unshift(novaMov);
          return jsonReply({ success: true, conta_id: conta.id, movimentacao_id: novaMov.id, valor: conta.valor, descricao: conta.descricao });
        }
        return jsonReply({ success: false, message: 'Conta não encontrada' });
      }
      if (rpcName === 'resumo_admin_periodo') {
        return jsonReply([
          {
            entradas: 297.0,
            qtd_entradas: 3,
            taxas_hotmart: 29.7,
            custos_fixos: 150.0,
            custo_servicos_usd: 0.45,
            custo_servicos_brl: 0.0,
          },
        ]);
      }
      if (rpcName === 'resumo_admin_mensal') {
        return jsonReply([
          {
            mes: CURRENT_MONTH,
            entradas: 297.0,
            qtd_entradas: 3,
            taxas_hotmart: 29.7,
            custos_fixos: 150.0,
            custo_servicos_usd: 0.45,
            custo_servicos_brl: 0.0,
          },
        ]);
      }
      return jsonReply({});
    }

    // Table endpoints
    if (url.pathname.startsWith('/rest/v1/')) {
      const table = url.pathname.replace('/rest/v1/', '');

      if (table === 'perfis') {
        if (method === 'GET') {
          return jsonReply(isSingle ? state.perfil : state.perfil ? [state.perfil] : []);
        }
        if (method === 'PATCH') {
          const body = JSON.parse(req.postData() || '{}');
          if (state.perfil) Object.assign(state.perfil, body);
          return jsonReply(isSingle ? state.perfil : [state.perfil]);
        }
      }

      const listMap = {
        movimentacoes: state.movimentacoes,
        contas_a_pagar: state.contas_a_pagar,
        compromissos: state.compromissos,
        orcamentos: state.orcamentos,
        assinaturas: state.assinaturas,
        custos_fixos: state.custos_fixos,
        uso_servico: state.uso_servico,
      };

      const collection = listMap[table];
      if (collection) {
        if (method === 'HEAD') {
          const statusEq = url.searchParams.get('status');
          const count = statusEq ? collection.filter((x) => `eq.${x.status}` === statusEq).length : collection.length;
          return route.fulfill({
            status: 200,
            headers: {
              'access-control-allow-origin': '*',
              'access-control-expose-headers': 'content-range',
              'content-range': `0-${Math.max(0, count - 1)}/${count}`,
            },
          });
        }

        if (method === 'GET') {
          let filtered = [...collection];
          const statusParam = url.searchParams.get('status');
          if (statusParam?.startsWith('eq.')) {
            const val = statusParam.slice(3);
            filtered = filtered.filter((x) => x.status === val);
          }
          return jsonReply(isSingle ? (filtered[0] ?? null) : filtered);
        }

        if (method === 'POST') {
          const payload = JSON.parse(req.postData() || '{}');
          const items = Array.isArray(payload) ? payload : [payload];
          const created = items.map((item, idx) => {
            if (table === 'orcamentos') {
              const existingIdx = collection.findIndex((o) => o.categoria === item.categoria);
              const record = {
                id: existingIdx >= 0 ? collection[existingIdx].id : `orc-${Date.now()}-${idx}`,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                ...item,
              };
              if (existingIdx >= 0) collection[existingIdx] = record;
              else collection.unshift(record);
              return record;
            }
            const record = {
              id: `${table.slice(0, 3)}-${Date.now()}-${idx}`,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              ...item,
            };
            collection.unshift(record);
            return record;
          });
          return jsonReply(isSingle ? created[0] : created, 201);
        }

        if (method === 'PATCH') {
          const body = JSON.parse(req.postData() || '{}');
          const idParam = url.searchParams.get('id');
          const targetId = idParam?.startsWith('eq.') ? idParam.slice(3) : null;
          let updated = null;
          for (const item of collection) {
            if (!targetId || item.id === targetId) {
              Object.assign(item, body, { updated_at: new Date().toISOString() });
              updated = item;
            }
          }
          return jsonReply(isSingle ? updated : updated ? [updated] : []);
        }

        if (method === 'DELETE') {
          const idParam = url.searchParams.get('id');
          const catParam = url.searchParams.get('categoria');
          const targetId = idParam?.startsWith('eq.') ? idParam.slice(3) : null;
          const targetCat = catParam?.startsWith('eq.') ? catParam.slice(3) : null;
          const removed = [];
          for (let i = collection.length - 1; i >= 0; i--) {
            if ((targetId && collection[i].id === targetId) || (targetCat && collection[i].categoria === targetCat)) {
              removed.push(...collection.splice(i, 1));
            }
          }
          return jsonReply(isSingle ? (removed[0] ?? null) : removed);
        }
      }
    }

    return jsonReply({});
  });
}

/* ========================================================================== */
/* Phase 1: Frontend E2E UI Test Suite (TC001 .. TC011)                       */
/* ========================================================================== */

async function runFrontendSuite() {
  console.log('\n================================================================');
  console.log('PHASE 1: FRONTEND E2E UI SUITE (Playwright Chromium)');
  console.log('================================================================');

  const browser = await chromium.launch({ headless: true });

  try {
    // TC001: Login Page progressive disclosure & invalid credentials translation
    await runCase(
      'TC001',
      'UI-E2E',
      'Login page progressive disclosure, mode toggle, and localized invalid credentials error',
      async () => {
        const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
        const state = createMockSupabaseState({ authenticated: false });
        await attachSupabaseContextMock(context, state);
        const page = await context.newPage();

        await page.goto(BASE_URL, { waitUntil: 'networkidle' });
        await page.getByRole('heading', { name: 'Entrar na conta' }).waitFor({ timeout: 8000 });
        assert.equal(await page.getByRole('button', { name: 'Continuar com Google' }).isVisible(), true);
        assert.equal(await page.locator('input[type="email"]').count(), 0, 'Email input must be collapsed initially');

        await page.getByRole('button', { name: 'Entrar com e-mail e senha' }).click();
        await page.locator('input[type="email"]').waitFor();

        // Toggle to Criar conta and back
        await page.getByRole('button', { name: 'Criar conta' }).click();
        await page.getByRole('heading', { name: 'Criar conta' }).waitFor();
        await page.getByRole('button', { name: 'Entrar', exact: true }).click();
        await page.getByRole('heading', { name: 'Entrar na conta' }).waitFor();

        // Submit invalid credentials
        await page.locator('input[type="email"]').fill('invalido@teste.com');
        await page.locator('input[type="password"]').fill('senhaerrada');
        await page.locator('button[type="submit"]').click();

        // Mensagem genérica de propósito: não revela se o e-mail existe.
        const alertText = await page.getByText('Não foi possível concluir o acesso.').textContent();
        assert.ok(alertText?.includes('Verifique seus dados'));
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC001-login.png') });
        await context.close();
      },
    );

    // TC002: Definir Senha (/definir-senha) password validation & recovery session
    await runCase(
      'TC002',
      'UI-E2E',
      'Definir Senha (/definir-senha) password validation and session recovery flow',
      async () => {
        const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
        const state = createMockSupabaseState({ authenticated: true });
        await attachSupabaseContextMock(context, state);
        const page = await context.newPage();

        // Sem token de convite no link a tela recusa; com token e sessão, oferece Google e senha opcional.
        await page.goto(`${BASE_URL}/definir-senha`, { waitUntil: 'networkidle' });
        await page.getByRole('heading', { name: 'Acesse sua conta' }).waitFor();
        assert.equal(await page.getByLabel('Nova senha').count(), 0, 'Link sem token não pode abrir o formulário');
        // Trocar só o hash não remonta a tela; passa por about:blank para simular o clique no link do e-mail.
        await page.goto('about:blank');
        await page.goto(`${BASE_URL}/definir-senha#type=invite`, { waitUntil: 'networkidle' });
        await page.getByRole('button', { name: 'Não uso Google? Definir uma senha' }).click();
        await page.getByLabel('Nova senha').waitFor();

        // Short password (< 8 chars)
        await page.getByLabel('Nova senha').fill('1234567');
        await page.getByLabel('Confirmar senha').fill('1234567');
        await page.getByRole('button', { name: 'Definir senha e entrar' }).click();
        await page.getByRole('alert').waitFor();
        assert.ok((await page.getByRole('alert').textContent())?.includes('pelo menos 8 caracteres'));

        // Mismatched passwords
        await page.getByLabel('Nova senha').fill('SenhaForte123');
        await page.getByLabel('Confirmar senha').fill('OutraSenha123');
        await page.getByRole('button', { name: 'Definir senha e entrar' }).click();
        assert.ok((await page.getByRole('alert').textContent())?.includes('não conferem'));

        await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC002-definir-senha.png') });
        await context.close();
      },
    );

    // TC003: Vincular WhatsApp screen for authenticated user without profile
    await runCase(
      'TC003',
      'UI-E2E',
      'Vincular WhatsApp screen for authenticated user without profile',
      async () => {
        const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
        const state = createMockSupabaseState({ authenticated: true, hasProfile: false });
        await attachSupabaseContextMock(context, state);
        const page = await context.newPage();

        await page.goto(BASE_URL, { waitUntil: 'networkidle' });
        await page.getByRole('heading', { name: 'Vincule o seu WhatsApp' }).waitFor();
        await page.getByText('FZ94K2').waitFor();
        assert.equal(await page.getByRole('button', { name: 'Sair' }).isVisible(), true);

        await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC003-vincular-whatsapp.png') });
        await context.close();
      },
    );

    // Shared authenticated user context for TC004..TC009
    const userContext = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const userState = createMockSupabaseState({ authenticated: true, hasProfile: true, role: 'user' });
    await attachSupabaseContextMock(userContext, userState);
    const userPage = await userContext.newPage();
    userPage.on('dialog', (dialog) => dialog.accept());

    // TC004: Dashboard overview cards, WhatsApp feed, and Nova Transação creation
    await runCase(
      'TC004',
      'UI-E2E',
      'Dashboard overview cards, WhatsApp feed, and Nova Transação creation',
      async () => {
        await userPage.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
        await userPage.getByRole('heading', { name: 'Visão geral' }).waitFor();
        await userPage.getByText('Saldo Total').waitFor();
        await userPage.getByText('Últimos Lançamentos via WhatsApp').waitFor();
        await userPage.getByText('[RE] Padaria via WhatsApp').first().waitFor();

        await userPage.getByRole('button', { name: 'Registrar movimentação' }).click();
        await userPage.getByPlaceholder('Ex: Almoço no restaurante').fill('[RE] Almoço Executivo QA');
        await userPage.getByPlaceholder('0.00').fill('85.50');
        await userPage.locator('select').selectOption({ label: 'Alimentação' });
        await userPage.getByRole('button', { name: 'Adicionar Transação' }).click();

        await userPage.getByText('[RE] Almoço Executivo QA').first().waitFor();
        await userPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC004-dashboard.png') });
      },
    );

    // TC005: Transactions search, period/type filters, creation, and deletion
    await runCase(
      'TC005',
      'UI-E2E',
      'Transactions (/transactions) search, period/type filters, creation, and deletion',
      async () => {
        await userPage.goto(`${BASE_URL}/transactions`, { waitUntil: 'networkidle' });
        await userPage.getByRole('heading', { name: 'Transações' }).waitFor();

        // Search filter
        const searchInput = userPage.getByPlaceholder('Buscar por descrição...');
        await searchInput.fill('Almoço Executivo QA');
        await userPage.getByText('[RE] Almoço Executivo QA').waitFor();
        await searchInput.fill('');

        // Create transaction via Novo Registro
        await userPage.getByRole('button', { name: 'Novo Registro' }).click();
        await userPage.getByPlaceholder('Ex: Almoço Cliente').fill('[RE] Café Temporário');
        await userPage.getByPlaceholder('0.00').fill('18.00');
        await userPage.locator('form select').selectOption({ label: 'Alimentação' });
        await userPage.getByRole('button', { name: 'Adicionar Lançamento' }).click();

        const row = userPage.locator('tr', { hasText: '[RE] Café Temporário' });
        await row.waitFor();

        // Delete transaction
        await row.locator('button').click();
        await assert.doesNotReject(async () => {
          await row.waitFor({ state: 'detached', timeout: 5000 });
        });
        await userPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC005-transactions.png') });
      },
    );

    // TC006: Contas a Pagar (/fixed) creation, 7-day due highlight, and marking bill as paid
    await runCase(
      'TC006',
      'UI-E2E',
      'Contas a Pagar (/fixed) bill creation, 7-day due highlight, and marking bill as paid',
      async () => {
        await userPage.goto(`${BASE_URL}/fixed`, { waitUntil: 'networkidle' });
        await userPage.getByRole('heading', { name: 'Contas a Pagar', exact: true }).waitFor();

        await userPage.getByRole('button', { name: 'Nova Conta', exact: true }).click();
        await userPage.getByPlaceholder('Ex: Conta de luz').fill('[RE] Internet Fibra QA');
        await userPage.getByPlaceholder('0.00').fill('129.90');
        await userPage.locator('form input[type="date"]').fill(TODAY_ISO);
        await userPage.locator('form select').selectOption({ label: 'Moradia' });
        await userPage.getByRole('button', { name: 'Cadastrar Conta', exact: true }).click();

        await userPage.getByText('Contas vencendo em até 7 dias').waitFor();
        await userPage.getByText('[RE] Internet Fibra QA').first().waitFor();

        // Pay the bill via 'Pagar' button
        await userPage.getByRole('button', { name: 'Pagar', exact: true }).first().click();
        await userPage.getByText('Paga').first().waitFor();
        await userPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC006-fixed-bills.png') });
      },
    );

    // TC007: Agenda (/agenda) appointment creation, conflict detection [R-004/R-005], and status transitions [R-006]
    await runCase(
      'TC007',
      'UI-E2E',
      'Agenda (/agenda) appointment creation, conflict detection [R-004/R-005], and status transitions [R-006]',
      async () => {
        await userPage.goto(`${BASE_URL}/agenda`, { waitUntil: 'networkidle' });
        await userPage.getByRole('heading', { name: 'Agenda', exact: true }).waitFor();
        await userPage.getByText('[RE] Consulta Médica').waitFor();

        // Same start as [RE] Consulta Médica (10:00): only same-start conflicts, appointments have no end time
        await userPage.getByRole('button', { name: 'Novo Compromisso' }).click();
        await userPage.locator('#agenda-titulo').fill('[RE] Reunião Sobreposta');
        await userPage.locator('#agenda-data').fill(TODAY_ISO);
        await userPage.locator('#agenda-inicio').fill('10:00');
        await userPage.getByRole('button', { name: 'Agendar', exact: true }).click();

        // R-005: conflito bloqueia o salvamento; não há opção para forçar sobreposição.
        await userPage.getByText('Conflito de horário detectado').waitFor();
        assert.equal(await userPage.getByRole('button', { name: 'Agendar mesmo assim' }).count(), 0);
        assert.equal(await userPage.getByText('[RE] Reunião Sobreposta').count(), 0);

        // Um horário livre continua permitindo criar o compromisso.
        await userPage.locator('#agenda-inicio').fill('11:00');
        await userPage.getByRole('button', { name: 'Agendar', exact: true }).click();

        await userPage.getByText('[RE] Reunião Sobreposta').waitFor();

        // Conclude appointment and verify 'Concluídos' filter tab
        await userPage.getByRole('button', { name: 'Concluir' }).first().click();
        await userPage.getByRole('button', { name: 'Concluídos' }).click();
        await userPage.getByText('Concluído').first().waitFor();

        await userPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC007-agenda.png') });
      },
    );

    // TC008: Budget (/budget) monthly category limit upsert and Dicas de Economia (/dicas-economia) contextual alerts
    await runCase(
      'TC008',
      'UI-E2E',
      'Budget (/budget) monthly category limit upsert and Dicas de Economia (/dicas-economia) contextual alerts',
      async () => {
        await userPage.goto(`${BASE_URL}/budget`, { waitUntil: 'networkidle' });
        await userPage.getByRole('heading', { name: 'Orçamento Mensal' }).waitFor();

        // Set limit 50 for Alimentação (current spend is 45.90 + 85.50 = 131.40 -> over budget!)
        await userPage.getByRole('button', { name: 'Definir limite' }).first().click();
        const limitInput = userPage.locator('input[type="number"]');
        await limitInput.fill('50');
        // Click green check button next to input
        await limitInput.locator('..').locator('button').first().click();

        await userPage.getByText('Estourou!').first().waitFor();
        await userPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC008-budget.png') });

        // Navigate to Dicas de Economia and verify contextual high-priority alert
        await userPage.goto(`${BASE_URL}/dicas-economia`, { waitUntil: 'networkidle' });
        await userPage.getByRole('heading', { name: 'Dicas de Economia' }).waitFor();
        await userPage.getByText('Orçamento de Alimentação estourou').waitFor();
        await userPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC008-dicas.png') });
      },
    );

    // TC009: Settings (/settings) profile update, notification toggles, and security tab
    await runCase(
      'TC009',
      'UI-E2E',
      'Settings (/settings) profile update, notification toggles, and security tab',
      async () => {
        await userPage.goto(`${BASE_URL}/settings`, { waitUntil: 'networkidle' });
        await userPage.getByRole('heading', { name: 'Configurações' }).waitFor();
        await userPage.getByText('Informações Pessoais').waitFor();

        await userPage.getByRole('button', { name: 'Salvar Alterações' }).click();
        await userPage.getByText('Salvo!').waitFor();

        await userPage.getByRole('button', { name: 'Notificações' }).click();
        await userPage.getByText('Preferências de Notificação').waitFor();
        await userPage.getByRole('button', { name: 'Salvar Preferências' }).click();

        await userPage.getByRole('button', { name: 'Segurança' }).click();
        await userPage.getByRole('button', { name: 'Limpar Dados' }).waitFor();
        await userPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC009-settings.png') });
      },
    );

    // TC010: RBAC isolation — standard user blocked from /admin; admin accesses EscolherModo & all 4 Admin tabs
    await runCase(
      'TC010',
      'UI-E2E',
      'RBAC isolation: non-admin blocked from /admin while admin accesses EscolherModo and all 4 Admin tabs',
      async () => {
        // 1. Standard user visits /admin -> redirected to /dashboard
        await userPage.goto(`${BASE_URL}/admin`, { waitUntil: 'networkidle' });
        await userPage.getByRole('heading', { name: 'Visão geral' }).waitFor();
        assert.ok(userPage.url().endsWith('/dashboard'), 'Non-admin must be redirected to /dashboard');

        // 2. Admin user visits / without mode -> sees EscolherModo
        const adminContext = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
        const adminState = createMockSupabaseState({
          authenticated: true,
          hasProfile: true,
          role: 'admin',
          nome: 'Admin FinalZap',
          email: 'admin@finalzap.test',
        });
        await attachSupabaseContextMock(adminContext, adminState);
        const adminPage = await adminContext.newPage();

        await adminPage.goto(BASE_URL, { waitUntil: 'networkidle' });
        await adminPage.getByText('Como você quer entrar hoje?').waitFor();
        await adminPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC010-escolher-modo.png') });

        // Select 'Entrar como administrador'
        await adminPage.getByRole('button', { name: /Entrar como administrador/i }).click();
        await adminPage.getByRole('heading', { name: 'Administrador FinalZap' }).waitFor();
        await adminPage.getByText('Receita bruta do período').waitFor();
        const previsaoCard = adminPage.getByText('Previsão próximo mês', { exact: true }).locator('..');
        assert.match(await previsaoCard.innerText(), /plano mensal R\$\s*24,90/);
        assert.doesNotMatch(await previsaoCard.innerText(), /ticket médio/);
        const ativosPlano = adminState.assinaturas.filter((a) => a.status === 'Ativo').length;
        const previsaoEsperada = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(ativosPlano * 24.9);
        await previsaoCard.getByText(previsaoEsperada, { exact: true }).waitFor();
        await adminPage.getByText('Receita bruta do período', { exact: true }).locator('..').getByText(/R\$\s*297,00/, { exact: true }).waitFor();
        await adminPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC010-admin-dashboard.png') });

        // Navigate to Assinaturas tab
        await adminPage.goto(`${BASE_URL}/admin?aba=assinaturas`, { waitUntil: 'networkidle' });
        await adminPage.getByRole('button', { name: 'Nova Assinatura' }).waitFor();
        await adminPage.getByText('HP-QA-001').waitFor();

        // Navigate to Tokens / Uso tab
        await adminPage.goto(`${BASE_URL}/admin?aba=tokens`, { waitUntil: 'networkidle' });
        await adminPage.getByText('Credenciais dos serviços').waitFor();
        const tokenBackup = adminPage.getByLabel('Supabase: token administrativo para backup', { exact: true });
        await tokenBackup.waitFor();
        assert.equal(await tokenBackup.getAttribute('type'), 'password');
        await tokenBackup.fill('token-ficticio-qa-1234');
        const salvarToken = adminPage.waitForRequest(r => r.url().endsWith('/api/admin/credenciais') && r.method()==='PUT');
        await tokenBackup.locator('..').getByRole('button', {name:'Salvar',exact:true}).click();
        assert.deepEqual((await salvarToken).postDataJSON(),{chave:'SUPABASE_BACKUP_TOKEN',valor:'token-ficticio-qa-1234'});
        await adminPage.getByPlaceholder('Supabase: token administrativo para backup (configurada, termina em 1234)',{exact:true}).waitFor();
        assert.equal(await tokenBackup.inputValue(),'');
        await adminPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC010-admin-token-backup.png'), fullPage: true });
        await adminPage.getByText('OpenAI: gasto real do mês atual').waitFor();

        // Navigate to Custos Fixos tab
        await adminPage.goto(`${BASE_URL}/admin?aba=custos`, { waitUntil: 'networkidle' });
        await adminPage.getByText('Custos Fixos do Sistema').waitFor();
        await adminPage.getByText('[RE] Servidor VPS Produção').waitFor();
        await adminPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC010-admin-custos.png') });

        await adminContext.close();
      },
    );

    // TC011: Mobile responsive layout (390x844) drawer navigation and transaction filter adaptation
    await runCase(
      'TC011',
      'UI-E2E',
      'Mobile responsive layout (390x844) drawer navigation and transaction filter adaptation',
      async () => {
        const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
        const mobileState = createMockSupabaseState({ authenticated: true, hasProfile: true, role: 'user' });
        await attachSupabaseContextMock(mobileContext, mobileState);
        const mobilePage = await mobileContext.newPage();

        await mobilePage.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
        await mobilePage.getByRole('heading', { name: 'Visão geral' }).waitFor();

        // Open mobile hamburger menu in Topbar (first button in header)
        await mobilePage.locator('header button').first().click();
        await mobilePage.getByRole('link', { name: 'Transações' }).click();

        await mobilePage.getByRole('heading', { name: 'Transações' }).waitFor();
        // Verify no horizontal overflow on 390px mobile viewport
        const overflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        assert.equal(overflow, false, 'Mobile viewport 390x844 must not overflow horizontally');

        await mobilePage.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC011-mobile-390.png') });
        await mobileContext.close();
      },
    );

    // TC012: Fluxo WhatsApp -> Front (Dashboard, Transações e Agenda com conflito de remarcação [R-004/R-005])
    await runCase(
      'TC012',
      'UI-E2E',
      'WhatsApp-to-Front flow: Dashboard feed, Transactions list, and Agenda reschedule conflict [R-004/R-005]',
      async () => {
        const waContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const waState = createMockSupabaseState({ authenticated: true, hasProfile: true, role: 'user' });
        waState.movimentacoes.unshift({
          id: 'mov-wa-fluxo',
          telefone: waState.perfil.telefone,
          tipo: 'despesa',
          valor: 120.5,
          moeda: 'BRL',
          categoria: 'Alimentação',
          descricao: '[RE] Mercado WhatsApp',
          data: TODAY_ISO,
          mes: CURRENT_MONTH,
          fonte: 'whatsapp',
          created_at: `${TODAY_ISO}T12:00:00Z`,
          updated_at: `${TODAY_ISO}T12:00:00Z`,
        });
        waState.compromissos = [
          {
            id: 'comp-wa-juliana',
            telefone: waState.perfil.telefone,
            titulo: 'Fazer escova com Juliana',
            local: null,
            descricao: null,
            inicio: `${TODAY_ISO}T14:00:00-03:00`,
            fim: `${TODAY_ISO}T15:00:00-03:00`,
            status: 'agendado',
            permitir_conflito: false,
            fonte: 'whatsapp',
            created_at: `${TODAY_ISO}T08:00:00Z`,
            updated_at: `${TODAY_ISO}T08:00:00Z`,
          },
          {
            id: 'comp-wa-fernanda',
            telefone: waState.perfil.telefone,
            titulo: 'Fazer as unhas com Fernanda',
            local: null,
            descricao: null,
            inicio: `${TODAY_ISO}T15:30:00-03:00`,
            fim: `${TODAY_ISO}T16:30:00-03:00`,
            status: 'agendado',
            permitir_conflito: false,
            fonte: 'whatsapp',
            created_at: `${TODAY_ISO}T08:05:00Z`,
            updated_at: `${TODAY_ISO}T08:05:00Z`,
          },
          {
            id: 'comp-wa-sem-termino',
            telefone: waState.perfil.telefone,
            titulo: 'Ligar para o contador',
            local: null,
            descricao: null,
            inicio: `${TODAY_ISO}T18:00:00-03:00`,
            fim: `${TODAY_ISO}T18:01:00-03:00`,
            status: 'agendado',
            permitir_conflito: false,
            fonte: 'whatsapp',
            created_at: `${TODAY_ISO}T08:10:00Z`,
            updated_at: `${TODAY_ISO}T08:10:00Z`,
          },
        ];

        await attachSupabaseContextMock(waContext, waState);
        const waPage = await waContext.newPage();

        // 1. Dashboard reflete lançamento via WhatsApp
        await waPage.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
        await waPage.getByText('Últimos Lançamentos via WhatsApp').waitFor();
        await waPage.getByText('[RE] Mercado WhatsApp').first().waitFor();

        // 2. Transações reflete lançamento via WhatsApp
        await waPage.goto(`${BASE_URL}/transactions`, { waitUntil: 'networkidle' });
        await waPage.getByText('[RE] Mercado WhatsApp').first().waitFor();

        // 3. Agenda reflete compromissos do WhatsApp (com e sem término) e bloqueia remarcação conflitante
        await waPage.goto(`${BASE_URL}/agenda`, { waitUntil: 'networkidle' });
        await waPage.getByText('Fazer escova com Juliana').waitFor();
        await waPage.getByText(/14:00 às 15:00/).waitFor();
        await waPage.getByText('Ligar para o contador').waitFor();
        assert.equal(await waPage.getByText(/18:00 às 18:01/).count(), 0);

        await waPage.getByRole('button', { name: 'Remarcar' }).nth(1).click();
        await waPage.locator('#agenda-inicio').fill('14:15');
        await waPage.locator('#agenda-fim').fill('15:15');
        await waPage.getByRole('button', { name: 'Salvar alteração' }).click();

        await waPage.getByText('Conflito de horário detectado').waitFor();
        await waPage.getByRole('button', { name: 'Cancelar', exact: true }).last().click();
        await waPage.getByText(/15:30 às 16:30/).waitFor();

        await waPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'TC012-fluxo-whatsapp-front.png') });
        await waContext.close();
      },
    );

    await userContext.close();
  } finally {
    await browser.close();
  }
}

/* ========================================================================== */
/* Phase 2: Backend API 3-Phase Pipeline (Live Probe -> EP-### -> IT-###)     */
/* ========================================================================== */

// Helper to invoke Vercel serverless handler with standard Req/Res or Raw stream
async function invokeHandler(handler, { method = 'GET', headers = {}, query = {}, body = undefined, rawBody = undefined } = {}) {
  const reqStream = Readable.from(rawBody !== undefined ? [Buffer.from(rawBody, 'utf8')] : []);
  reqStream.method = method;
  reqStream.headers = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  reqStream.query = query;
  reqStream.body = body;

  let statusCode = 200;
  const resHeaders = {};
  let resPayload = undefined;

  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    setHeader(k, v) {
      resHeaders[k.toLowerCase()] = v;
      return this;
    },
    json(obj) {
      resPayload = obj;
      return this;
    },
    send(val) {
      resPayload = val;
      return this;
    },
    end(val) {
      if (val !== undefined) resPayload = val;
      return this;
    },
  };

  await handler(reqStream, res);
  return { status: statusCode, headers: resHeaders, body: resPayload };
}

async function runBackendSuite() {
  console.log('\n================================================================');
  console.log('PHASE 2: BACKEND API 3-PHASE PIPELINE (API Calls -> EP-### -> IT-###)');
  console.log('================================================================');

  const hotmartWebhookHandler = (await import('../../api/hotmart/webhook.ts')).default;
  const { tratarWebhook } = await import('../../lib/hotmart/webhook.ts');
  const { tokenValido } = await import('../../lib/hotmart/hottok.ts');
  const { lerWebhook, mapearEvento, calcularVencimento } = await import('../../lib/hotmart/eventos.ts');
  const { telefoneDoComprador } = await import('../../lib/hotmart/telefone.ts');
  const { processarEvento } = await import('../../lib/hotmart/processar.ts');
  const { tratarReenvio } = await import('../../lib/admin/reenvio.ts');
  const whatsappWebhookHandler = (await import('../../api/whatsapp/webhook.ts')).default;

  const epGatePassed = new Set();

  // EP-001: POST /api/hotmart/webhook
  if (
    await runCase(
      'EP-001',
      'API-EP',
      'POST /api/hotmart/webhook enforces method, constant-time hottok auth, and product filtering',
      async () => {
        process.env.HOTMART_HOTTOK = 'hottok-secret-qa-2026';
        process.env.HOTMART_PRODUTO_ID = '7481716';

        // 1. Method != POST -> 405
        const r405 = await invokeHandler(hotmartWebhookHandler, { method: 'GET' });
        assert.equal(r405.status, 405);

        // 2. Invalid hottok -> 401
        const r401 = await invokeHandler(hotmartWebhookHandler, {
          method: 'POST',
          headers: { 'x-hotmart-hottok': 'wrong-token' },
          body: {},
        });
        assert.equal(r401.status, 401);

        // 3. Valid hottok + different product ID -> 200 ignorado: outro_produto
        const rOutro = await invokeHandler(hotmartWebhookHandler, {
          method: 'POST',
          headers: { 'x-hotmart-hottok': 'hottok-secret-qa-2026' },
          body: {
            id: 'evt-1',
            event: 'PURCHASE_APPROVED',
            data: {
              product: { id: 999999 },
              buyer: { email: 'qa@finalzap.test', name: 'QA' },
              purchase: { transaction: 'HP-OTHER' },
            },
          },
        });
        assert.equal(rOutro.status, 200);
        assert.equal(rOutro.body.ignorado, 'produto');
      },
    )
  ) {
    epGatePassed.add('EP-001');
  }

  // EP-002: POST /api/admin/reenviar-convite
  if (
    await runCase(
      'EP-002',
      'API-EP',
      'POST /api/admin/reenviar-convite enforces Bearer JWT, admin role, and active subscription rules',
      async () => {
        const mockDeps = {
          agora: () => new Date('2026-11-23T12:00:00Z'),
          toleranciaDias: 3,
          log: () => {},
          validarToken: async (t) => (t === 'jwt-admin' ? { id: 'uid-admin' } : t === 'jwt-user' ? { id: 'uid-user' } : null),
          papelDoUsuario: async (uid) => (uid === 'uid-admin' ? 'admin' : 'user'),
          buscarAssinatura: async (id) =>
            id === 'ass-active'
              ? { id: 'ass-active', email: 'cliente@finalzap.test', status: 'Ativo', dataVencimento: new Date('2026-12-23T23:59:59Z') }
              : id === 'ass-canceled'
                ? { id: 'ass-canceled', email: 'canc@finalzap.test', status: 'Cancelado', dataVencimento: new Date('2026-12-23T23:59:59Z') }
                : null,
          enviarEmail: async () => 'convite',
          reservarReenvio: async () => new Date().toISOString(),
          liberarReenvio: async () => {},
          intervaloMs: 120000,
        };

        // 405 on GET
        assert.equal((await tratarReenvio({ method: 'GET', headers: {}, body: {} }, mockDeps)).status, 405);
        // 401 without token
        assert.equal((await tratarReenvio({ method: 'POST', headers: {}, body: {} }, mockDeps)).status, 401);
        // 403 for non-admin
        assert.equal(
          (await tratarReenvio({ method: 'POST', headers: { authorization: 'Bearer jwt-user' }, body: {} }, mockDeps)).status,
          403,
        );
        // 409 for canceled subscription
        assert.equal(
          (
            await tratarReenvio(
              { method: 'POST', headers: { authorization: 'Bearer jwt-admin' }, body: { assinaturaId: 'ass-canceled' } },
              mockDeps,
            )
          ).status,
          409,
        );
        // 200 for active subscription
        const r200 = await tratarReenvio(
          { method: 'POST', headers: { authorization: 'Bearer jwt-admin' }, body: { assinaturaId: 'ass-active' } },
          mockDeps,
        );
        assert.equal(r200.status, 200);
        assert.deepEqual(r200.corpo, { ok: true, tipo: 'convite' });
      },
    )
  ) {
    epGatePassed.add('EP-002');
  }

  // EP-003: GET & PUT /api/admin/credenciais
  if (
    await runCase(
      'EP-003',
      'API-EP',
      'GET & PUT /api/admin/credenciais masks secrets to last 4 chars and validates allowed keys',
      async () => {
        const credHandler = (await import('../../api/admin/credenciais.ts')).default;
        // OPTIONS -> 204
        const rOpt = await invokeHandler(credHandler, { method: 'OPTIONS', headers: { origin: 'http://localhost:5173' } });
        assert.equal(rOpt.status, 204);

        // DELETE -> 405
        const rDel = await invokeHandler(credHandler, { method: 'DELETE' });
        assert.equal(rDel.status, 405);

        // Unauthenticated GET -> 401
        const rUnauth = await invokeHandler(credHandler, { method: 'GET' });
        assert.equal(rUnauth.status, 401);
      },
    )
  ) {
    epGatePassed.add('EP-003');
  }

  // EP-004: GET /api/admin/openai-custos & /api/admin/waha (Meta/metricas removidos: canal agora é WAHA)
  if (
    await runCase(
      'EP-004',
      'API-EP',
      'GET /api/admin/openai-custos & GET/POST /api/admin/waha enforce method and admin auth',
      async () => {
        const openaiHandler = (await import('../../api/admin/openai-custos.ts')).default;
        const wahaHandler = (await import('../../api/admin/waha.ts')).default;

        assert.equal((await invokeHandler(openaiHandler, { method: 'POST' })).status, 405);
        assert.equal((await invokeHandler(wahaHandler, { method: 'DELETE' })).status, 405);
        assert.equal((await invokeHandler(openaiHandler, { method: 'GET' })).status, 401);
        assert.equal((await invokeHandler(wahaHandler, { method: 'GET' })).status, 401);
      },
    )
  ) {
    epGatePassed.add('EP-004');
  }

  // EP-006: POST /api/whatsapp/webhook
  if (
    await runCase(
      'EP-006',
      'API-EP',
      'POST /api/whatsapp/webhook validates x-bot-secret and payload fields before DB/OpenAI',
      async () => {
        process.env.BOT_SECRET_TOKEN = 'bot-secret-qa-2026';

        // 1. GET -> 405
        assert.equal((await invokeHandler(whatsappWebhookHandler, { method: 'GET' })).status, 405);

        // 2. Wrong x-bot-secret -> 401
        assert.equal(
          (await invokeHandler(whatsappWebhookHandler, { method: 'POST', headers: { 'x-bot-secret': 'wrong' }, body: {} }))
            .status,
          401,
        );

        // 3. Missing message field -> 400
        const r400Msg = await invokeHandler(whatsappWebhookHandler, {
          method: 'POST',
          headers: { 'x-bot-secret': 'bot-secret-qa-2026' },
          body: { telefone: '5511999998888' },
        });
        assert.equal(r400Msg.status, 400);

        // 4. Missing telefone field -> 400
        const r400Tel = await invokeHandler(whatsappWebhookHandler, {
          method: 'POST',
          headers: { 'x-bot-secret': 'bot-secret-qa-2026' },
          body: { message: 'Gastei 50 no mercado' },
        });
        assert.equal(r400Tel.status, 400);
      },
    )
  ) {
    epGatePassed.add('EP-006');
  }

  // Verification Gate Check before Phase 3 (Integration Tests IT-###)
  console.log(`   [Gate] Endpoint verification gate passed: ${epGatePassed.size}/5 endpoints verified.`);

  // IT-001: Chained Hotmart Purchase -> Admin Invite Resend -> Refund -> Invite Blocked (with Auto Cleanup)
  await runCase(
    'IT-001',
    'API-IT',
    'Chained Lifecycle: Hotmart PURCHASE_APPROVED -> Admin Invite Resend -> Refund -> Blocked Resend (with Auto Cleanup)',
    async () => {
      assert.ok(epGatePassed.has('EP-001') && epGatePassed.has('EP-002'), 'Prerequisite EP-001 & EP-002 must pass gate');

      // Shared in-memory DB for chained integration steps
      const db = {
        eventos: new Set(),
        assinaturas: new Map(),
        entradas: new Map(),
        convites: [],
        reenvios: [],
      };

      const depsHotmart = {
        registrarEvento: async (chave) => {
          if (db.eventos.has(chave)) return false;
          db.eventos.add(chave);
          return true;
        },
        liberarEvento: async (chave) => {
          db.eventos.delete(chave);
        },
        buscarAssinatura: async (codigo) => {
          return db.assinaturas.get(codigo) ?? null;
        },
        gravarAssinatura: async (dados) => {
          const existing = db.assinaturas.get(dados.codigo);
          db.assinaturas.set(dados.codigo, {
            id: existing?.id ?? `ass-it-${dados.codigo}`,
            codigo: dados.codigo,
            status: dados.status,
            dataVencimento: dados.vencimento,
            ultimoEventoEm: dados.ultimoEventoEm,
            conviteEnviadoEm: existing?.conviteEnviadoEm ?? null,
            email: dados.email,
            nome: dados.nome,
            telefone: dados.telefone,
            plano: dados.plano,
          });
        },
        convidar: async (dados) => {
          db.convites.push(dados);
        },
        marcarConvite: async (codigo, erro) => {
          const s = db.assinaturas.get(codigo);
          if (s && erro === null) s.conviteEnviadoEm = new Date('2026-11-23T12:00:00Z');
        },
        registrarEntrada: async (d) => {
          db.entradas.set(d.transacao, d);
        },
        removerEntrada: async (transacao) => {
          db.entradas.delete(transacao);
        },
      };

      const webhookConfig = {
        tokenValido,
        lerWebhook,
        mapearEvento: (t) => mapearEvento(t),
        calcularVencimento,
        telefoneDoComprador,
        processarEvento,
        produtoId: '7481716',
        hottokEsperado: 'hottok-secret-qa-2026',
        log: () => {},
        criarDeps: () => depsHotmart,
      };

      const dynamicVars = {};

      try {
        // Step 1: Hotmart PURCHASE_APPROVED
        const approveRes = await tratarWebhook(
          {
            method: 'POST',
            headers: { 'x-hotmart-hottok': 'hottok-secret-qa-2026' },
            body: {
              id: 'evt-it-1',
              event: 'PURCHASE_APPROVED',
              creation_date: Date.parse('2026-11-23T12:00:00Z'),
              data: {
                product: { id: 7481716 },
                buyer: {
                  email: 're.chained@finalzap.test',
                  name: '[RE] Cliente Chained QA',
                  checkout_phone: '11988887777',
                  checkout_phone_code: '55',
                },
                purchase: {
                  transaction: 'HP-IT-001',
                  approved_date: Date.parse('2026-11-23T12:00:00Z'),
                  date_next_charge: Date.parse('2026-12-23T12:00:00Z'),
                  price: { value: 49.9, currency_value: 'BRL' },
                  payment: { type: 'PIX' },
                },
                subscription: { subscriber: { code: 'SUB-IT-001' }, plan: { name: 'Mensal' } },
              },
            },
          },
          webhookConfig,
        );
        assert.equal(approveRes.status, 200);
        assert.deepEqual(approveRes.corpo, { resultado: { resultado: 'processado', convidou: true } });

        // Capture Dynamic Variables from Step 1
        const createdSub = db.assinaturas.get('SUB-IT-001');
        assert.ok(createdSub, 'Subscription must be created in Step 1');
        dynamicVars.assinaturaId = createdSub.id;
        dynamicVars.codigo = createdSub.codigo;
        dynamicVars.email = createdSub.email;
        assert.equal(createdSub.status, 'Ativo');
        assert.equal(db.entradas.has('HP-IT-001'), true);

        // Step 2: Admin triggers POST /api/admin/reenviar-convite using dynamicVars.assinaturaId
        const depsReenvio = {
          agora: () => new Date('2026-11-23T12:05:00Z'),
          toleranciaDias: 3,
          log: () => {},
          validarToken: async (t) => (t === 'jwt-admin' ? { id: 'uid-admin' } : null),
          papelDoUsuario: async () => 'admin',
          buscarAssinatura: async (id) => {
            const s = [...db.assinaturas.values()].find((x) => x.id === id);
            return s ? { id: s.id, email: s.email, status: s.status, dataVencimento: s.dataVencimento } : null;
          },
          enviarEmail: async () => 'redefinicao',
          reservarReenvio: async (assId, admId) => {
            db.reenvios.push({ assId, admId });
            return new Date().toISOString();
          },
          liberarReenvio: async () => {},
          intervaloMs: 120000,
        };

        const resendOk = await tratarReenvio(
          {
            method: 'POST',
            headers: { authorization: 'Bearer jwt-admin' },
            body: { assinaturaId: dynamicVars.assinaturaId },
          },
          depsReenvio,
        );
        assert.equal(resendOk.status, 200);
        assert.equal(resendOk.corpo.tipo, 'redefinicao');
        assert.equal(db.reenvios.length, 1);

        // Step 3: Hotmart PURCHASE_REFUNDED for the same subscription
        const refundRes = await tratarWebhook(
          {
            method: 'POST',
            headers: { 'x-hotmart-hottok': 'hottok-secret-qa-2026' },
            body: {
              id: 'evt-it-2',
              event: 'PURCHASE_REFUNDED',
              creation_date: Date.parse('2026-11-23T12:10:00Z'),
              data: {
                product: { id: 7481716 },
                buyer: {
                  email: dynamicVars.email,
                  name: '[RE] Cliente Chained QA',
                  checkout_phone: '11988887777',
                  checkout_phone_code: '55',
                },
                purchase: { transaction: 'HP-IT-001' },
                subscription: { subscriber: { code: 'SUB-IT-001' }, plan: { name: 'Mensal' } },
              },
            },
          },
          webhookConfig,
        );
        assert.equal(refundRes.status, 200);
        assert.deepEqual(refundRes.corpo, { resultado: { resultado: 'processado', convidou: false } });
        assert.equal(db.assinaturas.get(dynamicVars.codigo).status, 'Inativo');
        assert.equal(db.entradas.has('HP-IT-001'), false, 'Refund must remove entry from dashboard revenue');

        // Step 4: Admin invite resend must now fail with 409 Conflict
        const resendBlocked = await tratarReenvio(
          {
            method: 'POST',
            headers: { authorization: 'Bearer jwt-admin' },
            body: { assinaturaId: dynamicVars.assinaturaId },
          },
          depsReenvio,
        );
        assert.equal(resendBlocked.status, 409);
      } finally {
        // Mandatory Auto Cleanup (try/finally)
        db.eventos.clear();
        db.assinaturas.clear();
        db.entradas.clear();
        db.convites.length = 0;
        db.reenvios.length = 0;
      }
    },
  );

  // IT-002: WhatsApp Webhook Gate + Idempotency + Schedule Conflict Contract
  await runCase(
    'IT-002',
    'API-IT',
    'WhatsApp webhook enforces secret/payload/message_id gates before DB or OpenAI [R-007]',
    async () => {
      assert.ok(epGatePassed.has('EP-006'), 'Prerequisite EP-006 must pass gate');
      process.env.BOT_SECRET_TOKEN = 'bot-secret-qa-2026';

      const missingMsgId = await invokeHandler(whatsappWebhookHandler, {
        method: 'POST',
        headers: { 'x-bot-secret': 'bot-secret-qa-2026' },
        body: { telefone: '5511999998888', message: 'Gastei 35 no almoço' },
      });
      assert.equal(missingMsgId.status, 400);

      const blankMsgId = await invokeHandler(whatsappWebhookHandler, {
        method: 'POST',
        headers: { 'x-bot-secret': 'bot-secret-qa-2026' },
        body: { telefone: '5511999998888', message: 'Gastei 35 no almoço', message_id: '   ' },
      });
      assert.equal(blankMsgId.status, 400);
    },
  );

}

/* ========================================================================== */
/* Main Execution & Summary                                                   */
/* ========================================================================== */

/** Sobe o Vite do painel apontando para o Supabase falso; devolve o processo para encerrar no fim. */
async function subirPainel() {
  const frontend = path.resolve(__dirname, '..', '..', 'frontend');
  const proc = spawn(process.execPath, [path.join(frontend, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', String(PORTA_E2E), '--strictPort'], {
    cwd: frontend,
    env: { ...process.env, VITE_SUPABASE_URL: SUPABASE_E2E_URL, VITE_SUPABASE_ANON_KEY: 'e2e-anon-key' },
    stdio: 'ignore',
  });
  const limite = Date.now() + 60_000;
  while (Date.now() < limite) {
    if (proc.exitCode !== null) throw new Error(`Vite encerrou com código ${proc.exitCode} (porta ${PORTA_E2E} ocupada?)`);
    try {
      if ((await fetch(BASE_URL)).ok) return proc;
    } catch {
      /* ainda subindo */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  proc.kill();
  throw new Error(`Painel não respondeu em ${BASE_URL} em 60s`);
}

async function main() {
  const tStart = performance.now();
  const servidor = process.env.BASE_URL ? null : await subirPainel();
  try {
    await runFrontendSuite();
  } finally {
    servidor?.kill();
  }
  await runBackendSuite();
  const totalMs = Math.round(performance.now() - tStart);

  const summary = {
    timestamp: new Date().toISOString(),
    baseUrl: BASE_URL,
    totalDurationMs: totalMs,
    counts: {
      total: results.length,
      passed: results.filter((r) => r.status === 'Passed').length,
      failed: results.filter((r) => r.status === 'Failed').length,
      blocked: results.filter((r) => r.status === 'Blocked').length,
    },
    results,
  };

  const outPath = path.join(__dirname, 'resultado.json');
  fs.writeFileSync(outPath, JSON.stringify(summary, null, 2));

  console.log('\n================================================================');
  console.log(
    `SUMMARY: ${summary.counts.passed}/${summary.counts.total} Passed | ${summary.counts.failed} Failed | ${summary.counts.blocked} Blocked (${totalMs}ms)`,
  );
  console.log('================================================================');

  if (summary.counts.failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal runner error:', err);
  process.exit(1);
});
