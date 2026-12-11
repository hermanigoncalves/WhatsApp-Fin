import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Check, Clock, MessageSquareText, ShieldCheck } from 'lucide-react';
import LayoutPublico from '../components/landing/LayoutPublico';
import { buscarGuiaPorSlug, GUIAS_SEO, type GuiaSeo } from '../content/guiasSeo';
import { PRECO_MENSAL } from '../components/landing/dadosLanding';
import { montarLinkCheckout, useSeoMeta } from '../lib/seo';
import { gerarSeoGuia, SEO_NOT_FOUND } from '../lib/seoRotas';
import { rastrearCliqueAssinatura } from '../lib/analytics';
import NotFoundPage from './NotFoundPage';

export default function GuiaArtigoPage({ slugOverride }: { slugOverride?: string }) {
  const { slug } = useParams();
  const slugResolvido = slugOverride ?? slug ?? '';
  const guia = buscarGuiaPorSlug(slugResolvido);

  useSeoMeta(guia ? gerarSeoGuia(guia) : SEO_NOT_FOUND);

  if (!guia) {
    return <NotFoundPage />;
  }

  const relacionados = guia.guiasRelacionados
    .map((relSlug) => GUIAS_SEO.find((g) => g.slug === relSlug))
    .filter((g): g is GuiaSeo => Boolean(g));

  return (
    <LayoutPublico origemMobileCta={`guia_mobile_${guia.slug}`}>
      <article>
        <header className="bg-[#07291F] lp-grid-dark py-12 sm:py-16 text-white border-b border-brand-gold-500/20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <nav aria-label="Breadcrumb" className="text-xs text-[#CFE2D8]">
              <ol className="flex flex-wrap items-center gap-2">
                <li>
                  <Link to="/" className="hover:text-brand-gold-400 transition-colors">
                    Início
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li>
                  <Link to="/guias" className="hover:text-brand-gold-400 transition-colors">
                    Guias
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li className="font-semibold text-brand-gold-400">{guia.tituloCurto}</li>
              </ol>
            </nav>

            <div className="mt-5 flex flex-wrap items-center gap-3 text-xs">
              <span className="rounded-md bg-brand-gold-500 px-2.5 py-1 font-bold text-[#062119]">
                {guia.categoria}
              </span>
              <span className="inline-flex items-center gap-1 text-[#CFE2D8]">
                <Clock size={13} aria-hidden="true" />
                {guia.tempoLeitura}
              </span>
              <span className="text-[#B7D0C4]">Atualizado em 11/12/2026</span>
            </div>

            <h1 className="mt-4 text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold leading-[1.12] tracking-[-0.025em] text-white">
              {guia.titulo}
            </h1>

            <div className="mt-6 rounded-2xl border border-brand-gold-500/35 bg-[#0B3D2E] p-5 sm:p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-gold-400">
                Resumo direto
              </p>
              <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#E7F2EC]">
                {guia.resumoDireto}
              </p>
            </div>
          </div>
        </header>

        <div className="bg-[#F5F8F4] py-12 sm:py-16">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-12">
            <nav
              aria-label="Índice do artigo"
              className="rounded-2xl border border-[#D4E1D9] bg-white p-5 sm:p-6"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-brand-green-900">
                Neste guia
              </p>
              <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                <li>
                  <a href="#passo-a-passo" className="font-medium text-[#244538] hover:text-brand-gold-600 underline-offset-2 hover:underline">
                    Passo a passo rápido
                  </a>
                </li>
                {guia.secoes.map((sec) => (
                  <li key={sec.id}>
                    <a
                      href={`#${sec.id}`}
                      className="font-medium text-[#244538] hover:text-brand-gold-600 underline-offset-2 hover:underline"
                    >
                      {sec.titulo}
                    </a>
                  </li>
                ))}
                <li>
                  <a href="#exemplos-whatsapp" className="font-medium text-[#244538] hover:text-brand-gold-600 underline-offset-2 hover:underline">
                    Exemplos reais no WhatsApp
                  </a>
                </li>
                <li>
                  <a href="#faq-guia" className="font-medium text-[#244538] hover:text-brand-gold-600 underline-offset-2 hover:underline">
                    Perguntas frequentes
                  </a>
                </li>
              </ul>
            </nav>

            <section id="passo-a-passo" className="space-y-4">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-green-900">
                Passo a passo prático
              </h2>
              <ol className="space-y-3">
                {guia.passosHowTo.map((passo, idx) => (
                  <li
                    key={passo.titulo}
                    className="rounded-2xl border border-[#D4E1D9] bg-white p-5 flex items-start gap-4"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0B3D2E] lp-mono text-sm font-bold text-brand-gold-400">
                      {idx + 1}
                    </span>
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-brand-green-900">
                        {passo.titulo}
                      </h3>
                      <p className="mt-1 text-sm sm:text-base leading-relaxed text-[#3E594E]">
                        {passo.descricao}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            {guia.secoes.map((secao) => (
              <section key={secao.id} id={secao.id} className="space-y-4">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-green-900">
                  {secao.titulo}
                </h2>
                {secao.paragrafos.map((paragrafo) => (
                  <p key={paragrafo} className="text-base leading-relaxed text-[#244538]">
                    {paragrafo}
                  </p>
                ))}
                {secao.subtopicos && (
                  <div className="grid grid-cols-1 gap-4 pt-2">
                    {secao.subtopicos.map((sub) => (
                      <div
                        key={sub.titulo}
                        className="rounded-xl border border-[#D4E1D9] bg-white p-5"
                      >
                        <h3 className="text-lg font-extrabold text-brand-green-900">
                          {sub.titulo}
                        </h3>
                        <p className="mt-1.5 text-sm sm:text-base leading-relaxed text-[#3E594E]">
                          {sub.texto}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ))}

            <section id="exemplos-whatsapp" className="space-y-4">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-green-900">
                Exemplos de mensagens que funcionam no WhatsApp
              </h2>
              <div className="grid grid-cols-1 gap-4">
                {guia.exemplosWhatsapp.map((ex) => (
                  <div
                    key={ex.rotulo}
                    className="rounded-2xl border border-[#D4E1D9] bg-[#07291F] p-5 text-white space-y-3"
                  >
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-gold-400">
                      <MessageSquareText size={14} aria-hidden="true" />
                      {ex.rotulo}
                    </p>
                    <div className="rounded-xl bg-[#10A36A] px-3.5 py-2.5 text-sm font-semibold text-[#062119]">
                      Você: “{ex.comando}”
                    </div>
                    <div className="rounded-xl border border-brand-gold-500/30 bg-[#0B3D2E] px-3.5 py-2.5 text-sm text-[#E7F2EC]">
                      FINALZAP IA: {ex.resposta}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <div className="rounded-2xl border-2 border-brand-gold-500 bg-[#0B3D2E] p-6 sm:p-8 text-white space-y-4">
              <h2 className="text-2xl font-extrabold text-white">
                Organize finanças e compromissos direto no WhatsApp com o FINALZAP
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-[#D2E4DB]">
                Mande texto, áudio ou foto do comprovante e tenha lembretes às 8h, orçamentos por
                categoria, agenda inteligente e painel web em tempo real por R$ {PRECO_MENSAL}/mês.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={montarLinkCheckout(`guia_${guia.slug}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => rastrearCliqueAssinatura(`guia_${guia.slug}`)}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-gold-500 px-6 py-3.5 text-sm sm:text-base font-extrabold text-[#062119] transition-colors hover:bg-brand-gold-400"
                >
                  <span>Quero organizar minha vida agora</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </a>
                <Link
                  to="/"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-5 py-3.5 text-sm font-semibold text-white hover:border-brand-gold-400"
                >
                  <span>Ver página principal e simulador</span>
                </Link>
              </div>
              <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#CFE2D8]">
                <li className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-brand-gold-400" aria-hidden="true" />
                  Garantia de 7 dias na Hotmart
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Check size={14} className="text-brand-green-500" aria-hidden="true" />
                  Sem fidelidade • Não pede senha bancária
                </li>
              </ul>
            </div>

            <section id="faq-guia" className="space-y-4">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-brand-green-900">
                Perguntas frequentes sobre {guia.palavraChavePrincipal}
              </h2>
              <div className="space-y-3">
                {guia.faq.map((item) => (
                  <div key={item.pergunta} className="rounded-2xl border border-[#D4E1D9] bg-white p-5">
                    <h3 className="text-base sm:text-lg font-extrabold text-brand-green-900">
                      {item.pergunta}
                    </h3>
                    <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#3E594E]">
                      {item.resposta}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-4 border-t border-[#D4E1D9] pt-8">
              <h2 className="text-2xl font-extrabold text-brand-green-900">
                Continue lendo outros guias
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {relacionados.map((rel) => (
                  <Link
                    key={rel.slug}
                    to={`/guias/${rel.slug}`}
                    className="rounded-2xl border border-[#D4E1D9] bg-white p-5 hover:border-brand-gold-500 transition-colors flex flex-col justify-between gap-3"
                  >
                    <div>
                      <span className="text-xs font-bold text-brand-gold-600">{rel.categoria}</span>
                      <h3 className="mt-1.5 text-base font-extrabold text-brand-green-900">
                        {rel.tituloCurto}
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-green-900">
                      Ler guia <ArrowRight size={13} aria-hidden="true" />
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          </div>
        </div>
      </article>
    </LayoutPublico>
  );
}
