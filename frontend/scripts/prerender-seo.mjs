import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const frontendDir = resolve(__dirname, '..');
const distDir = resolve(frontendDir, 'dist');
const ssrDir = resolve(frontendDir, 'dist-ssr');

const { renderizarRota, ROTAS_PRERENDER, SEO_LOGIN } = await import('../dist-ssr/entry-prerender.js');
const template = readFileSync(resolve(distDir, 'index.html'), 'utf8');

function escaparAttr(valor) {
  return String(valor)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escaparTexto(valor) {
  return String(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function normalizarCanonica(pathRota) {
  const limpo = pathRota.startsWith('/') ? pathRota : `/${pathRota}`;
  if (limpo === '/') return 'https://finalzap.vercel.app/';
  return `https://finalzap.vercel.app${limpo.replace(/\/+$/, '')}`;
}

function aplicarSeoNoHtml(htmlBase, seo, appHtml) {
  const canonical = normalizarCanonica(seo.canonicalPath);
  const robots = seo.robots ?? 'index, follow';
  const ogType = seo.ogType ?? 'website';

  let out = htmlBase;
  out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${escaparTexto(seo.title)}</title>`);
  out = out.replace(
    /<meta\s+name="description"[^>]*>/,
    `<meta name="description" content="${escaparAttr(seo.description)}" />`
  );
  out = out.replace(
    /<meta\s+name="robots"[^>]*>/,
    `<meta name="robots" content="${escaparAttr(robots)}" />`
  );
  out = out.replace(
    /<link\s+rel="canonical"[^>]*>/,
    `<link rel="canonical" href="${escaparAttr(canonical)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:type"[^>]*>/,
    `<meta property="og:type" content="${escaparAttr(ogType)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:url"[^>]*>/,
    `<meta property="og:url" content="${escaparAttr(canonical)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:title"[^>]*>/,
    `<meta property="og:title" content="${escaparAttr(seo.title)}" />`
  );
  out = out.replace(
    /<meta\s+property="og:description"[^>]*>/,
    `<meta property="og:description" content="${escaparAttr(seo.description)}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:title"[^>]*>/,
    `<meta name="twitter:title" content="${escaparAttr(seo.title)}" />`
  );
  out = out.replace(
    /<meta\s+name="twitter:description"[^>]*>/,
    `<meta name="twitter:description" content="${escaparAttr(seo.description)}" />`
  );

  if (seo.jsonLd) {
    const jsonSeguro = JSON.stringify(seo.jsonLd).replace(/</g, '\\u003c');
    out = out.replace(
      /<script\s+id="finalzap-jsonld"\s+type="application\/ld\+json">[\s\S]*?<\/script>/,
      `<script id="finalzap-jsonld" type="application/ld+json">${jsonSeguro}</script>`
    );
  } else {
    out = out.replace(
      /<script\s+id="finalzap-jsonld"\s+type="application\/ld\+json">[\s\S]*?<\/script>\s*/,
      ''
    );
  }

  out = out.replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`);
  return out;
}

function gravarArquivoRota(rota, conteudo) {
  if (rota === '/') {
    writeFileSync(resolve(distDir, 'index.html'), conteudo, 'utf8');
    return;
  }
  if (rota === '/404') {
    writeFileSync(resolve(distDir, '404.html'), conteudo, 'utf8');
    return;
  }
  const dirAlvo = resolve(distDir, rota.replace(/^\/+/, ''));
  mkdirSync(dirAlvo, { recursive: true });
  writeFileSync(resolve(dirAlvo, 'index.html'), conteudo, 'utf8');
}

for (const item of ROTAS_PRERENDER) {
  const appHtml = renderizarRota(item.rota);
  const htmlFinal = aplicarSeoNoHtml(template, item.seo, appHtml);
  gravarArquivoRota(item.rota, htmlFinal);
  console.log('Prerendered:', item.rota);
}

const loginHtml = aplicarSeoNoHtml(template, SEO_LOGIN, '');
gravarArquivoRota('/login', loginHtml);
console.log('Prerendered metadata only:', '/login');

rmSync(ssrDir, { recursive: true, force: true });
