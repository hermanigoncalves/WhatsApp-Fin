export type DecisaoConsentimento = 'granted' | 'denied';

const CHAVE_CONSENTIMENTO = 'finalzap_lgpd_consent';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function obterIdsAnalytics(): { gtmId: string; ga4Id: string } {
  const gtmId = (import.meta.env?.VITE_GTM_ID as string | undefined)?.trim() ?? '';
  const ga4Id = (import.meta.env?.VITE_GA4_ID as string | undefined)?.trim() ?? '';
  return { gtmId, ga4Id };
}

export function temConfiguracaoAnalytics(): boolean {
  const { gtmId, ga4Id } = obterIdsAnalytics();
  return Boolean(gtmId || ga4Id);
}

export function lerConsentimentoLgpd(): DecisaoConsentimento | null {
  if (typeof window === 'undefined') return null;
  try {
    const valor = window.localStorage.getItem(CHAVE_CONSENTIMENTO);
    if (valor === 'granted' || valor === 'denied') return valor;
    return null;
  } catch {
    return null;
  }
}

function injetarScriptExterno(id: string, src: string): void {
  if (typeof document === 'undefined' || document.getElementById(id)) return;
  const script = document.createElement('script');
  script.id = id;
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

export function inicializarAnalyticsSeConsentido(): void {
  if (typeof window === 'undefined') return;
  if (lerConsentimentoLgpd() !== 'granted') return;

  const { gtmId, ga4Id } = obterIdsAnalytics();
  if (!gtmId && !ga4Id) return;

  window.dataLayer = window.dataLayer || [];

  if (gtmId) {
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    injetarScriptExterno('finalzap-gtm-script', `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`);
    return;
  }

  if (ga4Id) {
    window.gtag =
      window.gtag ||
      function gtag(...args: unknown[]) {
        window.dataLayer?.push(args);
      };
    window.gtag('js', new Date());
    window.gtag('config', ga4Id, { anonymize_ip: true });
    injetarScriptExterno('finalzap-ga4-script', `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`);
  }
}

export function salvarConsentimentoLgpd(decisao: DecisaoConsentimento): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CHAVE_CONSENTIMENTO, decisao);
  } catch {
    return;
  }
  if (decisao === 'granted') {
    inicializarAnalyticsSeConsentido();
  }
  window.dispatchEvent(new CustomEvent('finalzap:consentimento-alterado', { detail: decisao }));
}

export function limparConsentimentoLgpd(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CHAVE_CONSENTIMENTO);
  } catch {
    return;
  }
  window.dispatchEvent(new CustomEvent('finalzap:consentimento-alterado', { detail: null }));
}

export function rastrearEvento(
  evento: string,
  params?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined') return;
  if (lerConsentimentoLgpd() !== 'granted') return;

  const { gtmId, ga4Id } = obterIdsAnalytics();
  if (!gtmId && !ga4Id) return;

  window.dataLayer = window.dataLayer || [];
  if (gtmId) {
    window.dataLayer.push({ event: evento, ...(params ?? {}) });
  } else if (typeof window.gtag === 'function') {
    window.gtag('event', evento, params ?? {});
  }
}

export function rastrearCliqueAssinatura(origemCta: string): void {
  rastrearEvento('begin_checkout', {
    origem_cta: origemCta,
    destino: 'hotmart',
    currency: 'BRL',
    value: 24.9,
  });
}
