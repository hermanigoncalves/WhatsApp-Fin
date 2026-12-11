import { useEffect } from 'react';
import { HOTMART_CHECKOUT_URL } from '../components/landing/dadosLanding';

export const SITE_URL = 'https://finalzap.vercel.app';
export const OG_IMAGE_URL = `${SITE_URL}/og-finalzap.png`;

export interface SeoConfig {
  title: string;
  description: string;
  canonicalPath: string;
  robots?: string;
  ogType?: 'website' | 'article';
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

function garantirMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function garantirCanonical(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function atualizarJsonLd(jsonLd?: Record<string, unknown> | Record<string, unknown>[]): void {
  const existente = document.getElementById('finalzap-jsonld');
  if (!jsonLd) {
    existente?.remove();
    return;
  }
  const el = existente ?? document.createElement('script');
  el.id = 'finalzap-jsonld';
  el.setAttribute('type', 'application/ld+json');
  el.textContent = JSON.stringify(jsonLd);
  if (!existente) {
    document.head.appendChild(el);
  }
}

export function normalizarUrlCanonica(canonicalPath: string): string {
  const limpo = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
  if (limpo === '/') return `${SITE_URL}/`;
  return `${SITE_URL}${limpo.replace(/\/+$/, '')}`;
}

export function useSeoMeta(config: SeoConfig): void {
  const canonicalUrl = normalizarUrlCanonica(config.canonicalPath);
  const robots = config.robots ?? 'index, follow';
  const ogType = config.ogType ?? 'website';
  const jsonLdTexto = config.jsonLd ? JSON.stringify(config.jsonLd) : '';

  useEffect(() => {
    document.title = config.title;
    garantirMetaTag('name', 'description', config.description);
    garantirMetaTag('name', 'robots', robots);
    garantirCanonical(canonicalUrl);
    garantirMetaTag('property', 'og:type', ogType);
    garantirMetaTag('property', 'og:title', config.title);
    garantirMetaTag('property', 'og:description', config.description);
    garantirMetaTag('property', 'og:url', canonicalUrl);
    garantirMetaTag('property', 'og:image', OG_IMAGE_URL);
    garantirMetaTag('name', 'twitter:title', config.title);
    garantirMetaTag('name', 'twitter:description', config.description);
    garantirMetaTag('name', 'twitter:image', OG_IMAGE_URL);
    atualizarJsonLd(jsonLdTexto ? (JSON.parse(jsonLdTexto) as Record<string, unknown>) : undefined);
  }, [config.title, config.description, canonicalUrl, robots, ogType, jsonLdTexto]);
}

export function montarLinkCheckout(origemCta: string): string {
  const sck = origemCta
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64) || 'site';

  const url = new URL(HOTMART_CHECKOUT_URL);
  url.searchParams.set('sck', sck);

  if (typeof window !== 'undefined' && window.location.search) {
    const atual = new URLSearchParams(window.location.search);
    const utmSource = atual.get('utm_source');
    const utmCampaign = atual.get('utm_campaign');
    const srcValor = [utmSource, utmCampaign].filter(Boolean).join('_').slice(0, 64);
    if (srcValor) {
      url.searchParams.set('src', srcValor);
    }
  }

  return url.toString();
}
