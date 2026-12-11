import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import LayoutPublico from '../components/landing/LayoutPublico';
import { useSeoMeta } from '../lib/seo';
import { SEO_NOT_FOUND } from '../lib/seoRotas';

export default function NotFoundPage() {
  useSeoMeta(SEO_NOT_FOUND);

  return (
    <LayoutPublico origemMobileCta="erro_404_mobile">
      <section className="bg-[#07291F] lp-grid-dark py-20 sm:py-28 text-white">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <p className="lp-mono text-sm font-bold uppercase tracking-widest text-brand-gold-400">
            Erro 404
          </p>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white">
            Página não encontrada (Erro 404)
          </h1>
          <p className="text-base sm:text-lg text-[#D2E4DB]">
            O link que você tentou acessar não existe ou foi movido. Volte para a página inicial ou
            explore nossos guias práticos.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-gold-500 px-6 py-3.5 text-sm font-extrabold text-[#062119] hover:bg-brand-gold-400 transition-colors"
            >
              <span>Voltar para a página inicial</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link
              to="/guias"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white hover:border-brand-gold-400"
            >
              <span>Ver guias práticos</span>
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-6 py-3.5 text-sm font-semibold text-[#CFE2D8] hover:text-white"
            >
              <span>Entrar no painel</span>
            </Link>
          </div>
        </div>
      </section>
    </LayoutPublico>
  );
}
