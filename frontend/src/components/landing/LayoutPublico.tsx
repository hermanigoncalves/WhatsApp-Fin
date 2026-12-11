import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import Brand from '../Brand';
import BannerConsentimentoLgpd from './BannerConsentimentoLgpd';
import { PRECO_MENSAL } from './dadosLanding';
import { GUIAS_SEO } from '../../content/guiasSeo';
import { montarLinkCheckout } from '../../lib/seo';
import { rastrearCliqueAssinatura } from '../../lib/analytics';

interface LayoutPublicoProps {
  children: ReactNode;
  isHome?: boolean;
  origemMobileCta?: string;
}

const ANCORAS_HOME = [
  { ancora: '#como-funciona', label: 'Como funciona' },
  { ancora: '#recursos', label: 'Recursos' },
  { ancora: '#comparativo', label: 'Comparativo' },
  { ancora: '#oferta', label: 'Preço' },
  { ancora: '#duvidas', label: 'Dúvidas' },
];

function detectarSessaoSalva(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const chave = window.localStorage.key(i);
      if (chave && /^sb-.*-auth-token$/.test(chave)) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

export default function LayoutPublico({
  children,
  isHome = false,
  origemMobileCta = 'barra_mobile',
}: LayoutPublicoProps) {
  const [menuAberto, setMenuAberto] = useState(false);
  const [temSessao, setTemSessao] = useState(false);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      setTemSessao(detectarSessaoSalva());
    }, 0);
    return () => window.clearTimeout(timerId);
  }, []);

  const hrefAncora = (ancora: string) => (isHome ? ancora : `/${ancora}`);

  return (
    <div className="lp-root min-h-screen flex flex-col">
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-lg focus:bg-brand-gold-500 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[#062119]"
      >
        Ir para o conteúdo principal
      </a>

      <header className="sticky top-0 z-50 border-b border-brand-gold-500/20 bg-[#07291F]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" aria-label="FINALZAP by Sueli’s — Página inicial" className="shrink-0">
            <Brand compact light />
          </Link>

          <nav aria-label="Navegação principal" className="hidden lg:flex items-center gap-6">
            {ANCORAS_HOME.map((item) => (
              <a
                key={item.ancora}
                href={hrefAncora(item.ancora)}
                className="text-sm font-medium text-[#CFE2D8] transition-colors hover:text-brand-gold-400"
              >
                {item.label}
              </a>
            ))}
            <Link
              to="/guias"
              className="text-sm font-semibold text-brand-gold-400 transition-colors hover:text-white"
            >
              Guias
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <Link
              to={temSessao ? '/dashboard' : '/login'}
              className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold text-white transition-colors hover:border-brand-gold-400/60 hover:text-brand-gold-400"
            >
              {temSessao ? 'Ir para o painel' : 'Entrar'}
            </Link>
            <a
              href={montarLinkCheckout('header')}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => rastrearCliqueAssinatura('header')}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-gold-500 px-4 py-2 text-sm font-bold text-[#062119] shadow-[0_10px_24px_-8px_rgba(212,164,23,0.55)] transition-colors hover:bg-brand-gold-400"
            >
              <span>Assinar R$ {PRECO_MENSAL}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </a>
          </div>

          <button
            type="button"
            onClick={() => setMenuAberto((v) => !v)}
            aria-expanded={menuAberto}
            aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
            className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-white hover:bg-white/10 cursor-pointer"
          >
            {menuAberto ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>

        {menuAberto && (
          <div className="lg:hidden border-t border-white/10 bg-[#062119] px-4 py-4 space-y-3">
            <nav aria-label="Navegação mobile" className="flex flex-col space-y-1.5">
              {ANCORAS_HOME.map((item) => (
                <a
                  key={item.ancora}
                  href={hrefAncora(item.ancora)}
                  onClick={() => setMenuAberto(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#D6E6DE] hover:bg-white/5 hover:text-brand-gold-400"
                >
                  {item.label}
                </a>
              ))}
              <Link
                to="/guias"
                onClick={() => setMenuAberto(false)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-brand-gold-400 hover:bg-white/5"
              >
                Guias práticos
              </Link>
            </nav>
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
              <Link
                to={temSessao ? '/dashboard' : '/login'}
                onClick={() => setMenuAberto(false)}
                className="flex items-center justify-center rounded-lg border border-white/20 px-3 py-2.5 text-sm font-semibold text-white"
              >
                {temSessao ? 'Ir ao painel' : 'Entrar'}
              </Link>
              <a
                href={montarLinkCheckout('header_mobile')}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => rastrearCliqueAssinatura('header_mobile')}
                className="flex items-center justify-center rounded-lg bg-brand-gold-500 px-3 py-2.5 text-sm font-bold text-[#062119]"
              >
                Assinar R$ {PRECO_MENSAL}
              </a>
            </div>
          </div>
        )}
      </header>

      <main id="conteudo-principal" className="flex-1">
        {children}
      </main>

      <footer className="bg-[#062119] text-[#CFE2D8] border-t border-white/10 pb-24 md:pb-12">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            <div className="md:col-span-4 space-y-3">
              <Brand compact light />
              <p className="text-xs leading-relaxed text-[#B7D0C4]">
                Assistente financeiro e agenda inteligente pelo WhatsApp com painel web em tempo
                real. Organize. Controle. Planeje. Evolua.
              </p>
              <p className="text-xs text-[#A3C0B2]">
                Plano único de R$ {PRECO_MENSAL}/mês via Hotmart, sem fidelidade e com garantia de
                7 dias.
              </p>
            </div>

            <div className="md:col-span-3 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-gold-400">
                Produto
              </p>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href={hrefAncora('#como-funciona')} className="hover:text-brand-gold-400 transition-colors">
                    Como funciona
                  </a>
                </li>
                <li>
                  <a href={hrefAncora('#recursos')} className="hover:text-brand-gold-400 transition-colors">
                    Recursos completos
                  </a>
                </li>
                <li>
                  <a href={hrefAncora('#comparativo')} className="hover:text-brand-gold-400 transition-colors">
                    Comparativo com planilhas
                  </a>
                </li>
                <li>
                  <a href={hrefAncora('#oferta')} className="hover:text-brand-gold-400 transition-colors">
                    Plano R$ {PRECO_MENSAL}/mês
                  </a>
                </li>
                <li>
                  <a href={hrefAncora('#duvidas')} className="hover:text-brand-gold-400 transition-colors">
                    Dúvidas frequentes
                  </a>
                </li>
                <li>
                  <Link
                    to={temSessao ? '/dashboard' : '/login'}
                    className="font-semibold text-white hover:text-brand-gold-400 transition-colors"
                  >
                    {temSessao ? 'Meu painel' : 'Área do assinante'}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-gold-400">
                Guias práticos e transparência
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <li>
                  <Link to="/guias" className="font-semibold text-white hover:text-brand-gold-400 transition-colors">
                    Todos os guias financeiros
                  </Link>
                </li>
                {GUIAS_SEO.map((guia) => (
                  <li key={guia.slug}>
                    <Link
                      to={`/guias/${guia.slug}`}
                      className="hover:text-brand-gold-400 transition-colors"
                    >
                      {guia.tituloCurto}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link to="/privacidade" className="hover:text-brand-gold-400 transition-colors">
                    Política de Privacidade (LGPD)
                  </Link>
                </li>
                <li>
                  <Link to="/termos" className="hover:text-brand-gold-400 transition-colors">
                    Termos de Uso
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#A3C0B2]">
            <p>© 2026 FINALZAP by Sueli’s. Todos os direitos reservados.</p>
            <p>Checkout e garantia de 7 dias processados com segurança pela Hotmart.</p>
          </div>
        </div>
      </footer>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-brand-gold-500/35 bg-[#062119]/95 px-4 py-3 backdrop-blur-md md:hidden">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-[#CFE2D8]">Plano único completo</p>
            <p className="lp-mono text-base font-extrabold text-brand-gold-400">
              R$ {PRECO_MENSAL}/mês
            </p>
          </div>
          <a
            href={montarLinkCheckout(origemMobileCta)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => rastrearCliqueAssinatura(origemMobileCta)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-gold-500 px-5 py-3 text-sm font-extrabold text-[#062119] shadow-md"
          >
            <span>Assinar agora</span>
            <ArrowRight size={15} aria-hidden="true" />
          </a>
        </div>
      </div>

      <BannerConsentimentoLgpd />
    </div>
  );
}
