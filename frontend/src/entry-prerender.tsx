/* eslint-disable react-refresh/only-export-components -- ponto de entrada SSR usado apenas no build estático */
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import RotasPublicas from './RotasPublicas';
import { GUIAS_SEO } from './content/guiasSeo';
import {
  gerarSeoGuia,
  SEO_GUIAS_INDEX,
  SEO_LANDING,
  SEO_LOGIN,
  SEO_NOT_FOUND,
  SEO_PRIVACIDADE,
  SEO_TERMOS,
} from './lib/seoRotas';
import type { SeoConfig } from './lib/seo';

export interface RotaPrerender {
  rota: string;
  seo: SeoConfig;
}

export const ROTAS_PRERENDER: RotaPrerender[] = [
  { rota: '/', seo: SEO_LANDING },
  { rota: '/guias', seo: SEO_GUIAS_INDEX },
  ...GUIAS_SEO.map((guia) => ({
    rota: `/guias/${guia.slug}`,
    seo: gerarSeoGuia(guia),
  })),
  { rota: '/privacidade', seo: SEO_PRIVACIDADE },
  { rota: '/termos', seo: SEO_TERMOS },
  { rota: '/404', seo: SEO_NOT_FOUND },
];

export { SEO_LOGIN };

export function renderizarRota(url: string): string {
  return renderToString(
    <StaticRouter location={url}>
      <RotasPublicas />
    </StaticRouter>
  );
}
