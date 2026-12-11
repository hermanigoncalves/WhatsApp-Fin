import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const RAIZ = process.cwd();

const ROTAS_PUBLICAS_ESPERADAS = [
  { rota: '/', arquivo: 'frontend/dist/index.html', canonical: 'https://finalzap.vercel.app/' },
  { rota: '/guias', arquivo: 'frontend/dist/guias/index.html', canonical: 'https://finalzap.vercel.app/guias' },
  {
    rota: '/guias/como-controlar-gastos-pelo-whatsapp',
    arquivo: 'frontend/dist/guias/como-controlar-gastos-pelo-whatsapp/index.html',
    canonical: 'https://finalzap.vercel.app/guias/como-controlar-gastos-pelo-whatsapp',
  },
  {
    rota: '/guias/como-organizar-financas-pessoais',
    arquivo: 'frontend/dist/guias/como-organizar-financas-pessoais/index.html',
    canonical: 'https://finalzap.vercel.app/guias/como-organizar-financas-pessoais',
  },
  {
    rota: '/guias/como-registrar-despesas-com-inteligencia-artificial',
    arquivo: 'frontend/dist/guias/como-registrar-despesas-com-inteligencia-artificial/index.html',
    canonical: 'https://finalzap.vercel.app/guias/como-registrar-despesas-com-inteligencia-artificial',
  },
  {
    rota: '/guias/como-evitar-esquecer-contas-a-pagar',
    arquivo: 'frontend/dist/guias/como-evitar-esquecer-contas-a-pagar/index.html',
    canonical: 'https://finalzap.vercel.app/guias/como-evitar-esquecer-contas-a-pagar',
  },
  {
    rota: '/guias/como-controlar-receitas-e-despesas-sem-planilhas',
    arquivo: 'frontend/dist/guias/como-controlar-receitas-e-despesas-sem-planilhas/index.html',
    canonical: 'https://finalzap.vercel.app/guias/como-controlar-receitas-e-despesas-sem-planilhas',
  },
  {
    rota: '/guias/como-organizar-compromissos-pelo-whatsapp',
    arquivo: 'frontend/dist/guias/como-organizar-compromissos-pelo-whatsapp/index.html',
    canonical: 'https://finalzap.vercel.app/guias/como-organizar-compromissos-pelo-whatsapp',
  },
  {
    rota: '/privacidade',
    arquivo: 'frontend/dist/privacidade/index.html',
    canonical: 'https://finalzap.vercel.app/privacidade',
  },
  {
    rota: '/termos',
    arquivo: 'frontend/dist/termos/index.html',
    canonical: 'https://finalzap.vercel.app/termos',
  },
];

const CORES_ORIGINAIS = [
  '#062119',
  '#0B3D2E',
  '#0E4B39',
  '#10A36A',
  '#15B878',
  '#F0C646',
  '#D4A417',
  '#B4870E',
  '#C84545',
  '#F7F9F6',
  '#0F1B17',
  '#FFFFFF',
  '#081F18',
];

test('sitemap.xml contém todas as 10 URLs públicas reais sem placeholder', () => {
  const sitemap = readFileSync(resolve(RAIZ, 'frontend/public/sitemap.xml'), 'utf8');
  assert.equal(sitemap.includes('SEU-DOMINIO'), false);
  for (const item of ROTAS_PUBLICAS_ESPERADAS) {
    assert.equal(sitemap.includes(`<loc>${item.canonical}</loc>`), true, `Faltando URL no sitemap: ${item.canonical}`);
  }
});

test('robots.txt aponta para sitemap absoluto e bloqueia rotas privadas', () => {
  const robots = readFileSync(resolve(RAIZ, 'frontend/public/robots.txt'), 'utf8');
  assert.equal(robots.includes('Sitemap: https://finalzap.vercel.app/sitemap.xml'), true);
  assert.equal(robots.includes('Disallow: /login'), true);
  assert.equal(robots.includes('Disallow: /dashboard'), true);
  assert.equal(robots.includes('Allow: /guias'), true);
});

test('og-finalzap.png existe e possui assinatura PNG válida', () => {
  const caminho = resolve(RAIZ, 'frontend/public/og-finalzap.png');
  assert.equal(existsSync(caminho), true);
  const bytes = readFileSync(caminho);
  assert.equal(bytes[0], 0x89);
  assert.equal(bytes[1], 0x50);
  assert.equal(bytes[2], 0x4e);
  assert.equal(bytes[3], 0x47);
});

test('paleta de cores original permanece intacta em frontend/src/index.css', () => {
  const css = readFileSync(resolve(RAIZ, 'frontend/src/index.css'), 'utf8').toUpperCase();
  for (const cor of CORES_ORIGINAIS) {
    assert.equal(css.includes(cor.toUpperCase()), true, `Token de cor ausente: ${cor}`);
  }
});

test('build pré-renderizado gera HTML semântico exclusivo para todas as rotas públicas, 404 e login', () => {
  const titulos = new Set<string>();
  const descricoes = new Set<string>();

  for (const item of ROTAS_PUBLICAS_ESPERADAS) {
    const caminho = resolve(RAIZ, item.arquivo);
    assert.equal(existsSync(caminho), true, `HTML pré-renderizado ausente: ${item.arquivo}`);
    const html = readFileSync(caminho, 'utf8');

    assert.equal(html.includes('<html lang="pt-BR">'), true, `lang pt-BR ausente em ${item.rota}`);
    assert.equal(html.includes(`<link rel="canonical" href="${item.canonical}" />`), true, `canonical incorreta em ${item.rota}`);
    assert.equal(html.includes('<meta name="robots" content="index, follow" />'), true, `robots index ausente em ${item.rota}`);
    assert.equal(html.includes('https://finalzap.vercel.app/og-finalzap.png'), true, `og:image PNG ausente em ${item.rota}`);

    const titleMatch = html.match(/<title>([^<]+)<\/title>/);
    assert.ok(titleMatch?.[1], `title ausente em ${item.rota}`);
    assert.equal(titulos.has(titleMatch[1]), false, `title duplicado: ${titleMatch[1]}`);
    titulos.add(titleMatch[1]);

    const descMatch = html.match(/<meta name="description" content="([^"]+)"/);
    assert.ok(descMatch?.[1], `description ausente em ${item.rota}`);
    assert.equal(descricoes.has(descMatch[1]), false, `description duplicada em ${item.rota}`);
    descricoes.add(descMatch[1]);

    const h1Matches = html.match(/<h1[\s>]/g) ?? [];
    assert.equal(h1Matches.length, 1, `Esperado exatamente 1 <h1> em ${item.rota}, encontrado ${h1Matches.length}`);

    const ldMatch = html.match(/<script id="finalzap-jsonld" type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert.ok(ldMatch?.[1], `JSON-LD ausente em ${item.rota}`);
    assert.doesNotThrow(() => JSON.parse(ldMatch[1]), `JSON-LD inválido em ${item.rota}`);
  }

  const html404 = readFileSync(resolve(RAIZ, 'frontend/dist/404.html'), 'utf8');
  assert.equal(html404.includes('<meta name="robots" content="noindex, nofollow" />'), true);
  assert.equal((html404.match(/<h1[\s>]/g) ?? []).length, 1);

  const htmlLogin = readFileSync(resolve(RAIZ, 'frontend/dist/login/index.html'), 'utf8');
  assert.equal(htmlLogin.includes('<meta name="robots" content="noindex, nofollow" />'), true);
  assert.equal(htmlLogin.includes('<link rel="canonical" href="https://finalzap.vercel.app/login" />'), true);
});
