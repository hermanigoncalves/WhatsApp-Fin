import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock, ShieldCheck } from 'lucide-react';
import LayoutPublico from '../components/landing/LayoutPublico';
import { GUIAS_SEO } from '../content/guiasSeo';
import { PRECO_MENSAL } from '../components/landing/dadosLanding';
import { montarLinkCheckout, useSeoMeta } from '../lib/seo';
import { SEO_GUIAS_INDEX } from '../lib/seoRotas';
import { rastrearCliqueAssinatura } from '../lib/analytics';

export default function GuiasIndexPage() {
  useSeoMeta(SEO_GUIAS_INDEX);

  return (
    <LayoutPublico origemMobileCta="guias_mobile">
      <section className="bg-[#07291F] lp-grid-dark py-14 sm:py-20 text-white border-b border-brand-gold-500/20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="text-xs text-[#CFE2D8]">
            <ol className="flex items-center gap-2">
              <li>
                <Link to="/" className="hover:text-brand-gold-400 transition-colors">
                  Início
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li className="font-semibold text-brand-gold-400">Guias</li>
            </ol>
          </nav>

          <div className="mt-5 max-w-3xl space-y-4">
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.025em] text-white">
              Guias práticos para organizar dinheiro e agenda pelo WhatsApp
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-[#D2E4DB]">
              Conteúdos diretos e aplicáveis para quem quer parar de abandonar planilhas, evitar
              multas de boletos e registrar despesas e compromissos com agilidade no dia a dia.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={montarLinkCheckout('guias_hub_topo')}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => rastrearCliqueAssinatura('guias_hub_topo')}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-gold-500 px-5 py-3 text-sm font-extrabold text-[#062119] transition-colors hover:bg-brand-gold-400"
              >
                <span>Quero organizar minha vida agora</span>
                <ArrowRight size={16} aria-hidden="true" />
              </a>
              <Link
                to="/#simulador"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-brand-gold-400"
              >
                <span>Testar demonstração ao vivo</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#F5F8F4] lp-grid-light py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {GUIAS_SEO.map((guia) => (
              <article
                key={guia.slug}
                className="flex flex-col justify-between rounded-2xl border border-[#D4E1D9] bg-white p-6 shadow-[0_14px_34px_-24px_rgba(11,61,46,0.22)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#0B3D2E] px-2.5 py-1 font-semibold text-brand-gold-400">
                      <BookOpen size={12} aria-hidden="true" />
                      {guia.categoria}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#425E53]">
                      <Clock size={12} aria-hidden="true" />
                      {guia.tempoLeitura}
                    </span>
                  </div>

                  <h2 className="mt-4 text-xl font-extrabold leading-snug text-brand-green-900">
                    <Link
                      to={`/guias/${guia.slug}`}
                      className="hover:text-brand-gold-600 transition-colors"
                    >
                      {guia.titulo}
                    </Link>
                  </h2>

                  <p className="mt-3 text-sm leading-relaxed text-[#3E594E]">
                    {guia.resumoDireto}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#E6EFE9]">
                  <Link
                    to={`/guias/${guia.slug}`}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-green-900 hover:text-brand-gold-600 transition-colors"
                  >
                    <span>Ler guia completo</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-14 rounded-2xl border border-brand-gold-500/40 bg-[#0B3D2E] p-6 sm:p-10 text-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                Coloque tudo em prática direto no seu WhatsApp
              </h2>
              <p className="text-sm sm:text-base text-[#D2E4DB]">
                Mande texto, áudio ou foto do recibo e acompanhe saldo, contas às 8h, orçamentos e
                agenda no painel em tempo real por R$ {PRECO_MENSAL}/mês.
              </p>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-gold-400">
                <ShieldCheck size={15} aria-hidden="true" />
                <span>Sem fidelidade • Garantia de 7 dias na Hotmart</span>
              </p>
            </div>
            <a
              href={montarLinkCheckout('guias_hub_rodape')}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => rastrearCliqueAssinatura('guias_hub_rodape')}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-brand-gold-500 px-6 py-4 text-sm sm:text-base font-extrabold text-[#062119] transition-colors hover:bg-brand-gold-400"
            >
              <span>Assinar FINALZAP R$ {PRECO_MENSAL}/mês</span>
              <ArrowRight size={18} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </LayoutPublico>
  );
}
