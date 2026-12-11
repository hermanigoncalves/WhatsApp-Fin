import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  lerConsentimentoLgpd,
  salvarConsentimentoLgpd,
  temConfiguracaoAnalytics,
} from '../../lib/analytics';

export default function BannerConsentimentoLgpd() {
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    const atualizar = () => {
      setVisivel(temConfiguracaoAnalytics() && lerConsentimentoLgpd() === null);
    };
    const timerId = window.setTimeout(atualizar, 0);
    window.addEventListener('finalzap:consentimento-alterado', atualizar);
    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener('finalzap:consentimento-alterado', atualizar);
    };
  }, []);

  if (!visivel) return null;

  return (
    <aside
      aria-label="Preferências de privacidade e cookies"
      className="fixed bottom-20 left-4 right-4 z-50 md:bottom-5 md:left-6 md:right-auto md:max-w-md rounded-2xl border border-brand-gold-500/40 bg-[#062119] p-4 text-[#F7F9F6] shadow-[0_24px_60px_-16px_rgba(0,0,0,0.75)]"
    >
      <p className="text-sm font-bold text-white">Privacidade e medição (LGPD)</p>
      <p className="mt-1 text-xs leading-relaxed text-[#CFE2D8]">
        Usamos cookies de análise apenas com o seu consentimento para medir acessos e cliques nos
        botões de assinatura. Leia a{' '}
        <Link to="/privacidade" className="font-semibold text-brand-gold-400 underline underline-offset-2">
          Política de Privacidade
        </Link>
        .
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            salvarConsentimentoLgpd('granted');
            setVisivel(false);
          }}
          className="rounded-lg bg-brand-gold-500 px-3.5 py-2 text-xs font-extrabold text-[#062119] transition-colors hover:bg-brand-gold-400 cursor-pointer"
        >
          Aceitar análise
        </button>
        <button
          type="button"
          onClick={() => {
            salvarConsentimentoLgpd('denied');
            setVisivel(false);
          }}
          className="rounded-lg border border-white/20 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10 cursor-pointer"
        >
          Recusar
        </button>
      </div>
    </aside>
  );
}
