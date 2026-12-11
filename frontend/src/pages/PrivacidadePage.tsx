import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LayoutPublico from '../components/landing/LayoutPublico';
import {
  lerConsentimentoLgpd,
  limparConsentimentoLgpd,
  salvarConsentimentoLgpd,
  type DecisaoConsentimento,
} from '../lib/analytics';
import { useSeoMeta } from '../lib/seo';
import { SEO_PRIVACIDADE } from '../lib/seoRotas';

export default function PrivacidadePage() {
  useSeoMeta(SEO_PRIVACIDADE);
  const [consentimento, setConsentimento] = useState<DecisaoConsentimento | null>(null);

  useEffect(() => {
    const atualizar = () => setConsentimento(lerConsentimentoLgpd());
    const timerId = window.setTimeout(atualizar, 0);
    window.addEventListener('finalzap:consentimento-alterado', atualizar);
    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener('finalzap:consentimento-alterado', atualizar);
    };
  }, []);

  return (
    <LayoutPublico origemMobileCta="privacidade_mobile">
      <section className="bg-[#07291F] py-12 text-white border-b border-brand-gold-500/20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-3">
          <nav aria-label="Breadcrumb" className="text-xs text-[#CFE2D8]">
            <Link to="/" className="hover:text-brand-gold-400">
              Início
            </Link>{' '}
            / <span className="text-brand-gold-400 font-semibold">Privacidade e LGPD</span>
          </nav>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
            Política de Privacidade e Proteção de Dados (LGPD)
          </h1>
          <p className="text-sm text-[#D2E4DB]">Última atualização: 11 de dezembro de 2026</p>
        </div>
      </section>

      <section className="bg-[#F5F8F4] py-12 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8 text-[#244538]">
          <div className="rounded-2xl border border-[#D4E1D9] bg-white p-6 space-y-3">
            <h2 className="text-xl font-extrabold text-brand-green-900">
              1. Dados tratados e finalidade
            </h2>
            <p className="text-sm sm:text-base leading-relaxed">
              O FINALZAP by Sueli’s trata apenas os dados necessários para operar o assistente
              financeiro e a agenda inteligente no WhatsApp e no painel web: nome, e-mail de acesso,
              telefone vinculado por código único e os lançamentos, contas, orçamentos e compromissos
              enviados por você.
            </p>
            <p className="text-sm sm:text-base leading-relaxed">
              Não solicitamos nem armazenamos senhas bancárias. Pagamentos de assinatura são
              processados diretamente pela plataforma Hotmart.
            </p>
          </div>

          <div className="rounded-2xl border border-[#D4E1D9] bg-white p-6 space-y-3">
            <h2 className="text-xl font-extrabold text-brand-green-900">
              2. Isolamento e segurança das informações
            </h2>
            <p className="text-sm sm:text-base leading-relaxed">
              Os registros financeiros e de agenda são vinculados exclusivamente ao usuário dono da
              conta e isolados por políticas de segurança no banco de dados (Row Level Security),
              impedindo mistura de informações entre assinantes.
            </p>
          </div>

          <div className="rounded-2xl border border-[#D4E1D9] bg-white p-6 space-y-4">
            <h2 className="text-xl font-extrabold text-brand-green-900">
              3. Cookies de medição e consentimento (LGPD)
            </h2>
            <p className="text-sm sm:text-base leading-relaxed">
              Scripts opcionais de análise (Google Analytics 4 / Google Tag Manager) só são carregados
              quando você aceita explicitamente no aviso de privacidade. Nenhum rastreador de
              análise é ativado sem consentimento prévio.
            </p>
            <p className="text-xs font-semibold text-brand-green-900">
              Estado atual neste navegador:{' '}
              {consentimento === 'granted'
                ? 'Análise autorizada'
                : consentimento === 'denied'
                ? 'Análise recusada'
                : 'Ainda não definido'}
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => salvarConsentimentoLgpd('granted')}
                className="rounded-lg bg-brand-green-900 px-4 py-2 text-xs font-bold text-brand-gold-400 hover:bg-[#082F24] cursor-pointer"
              >
                Permitir cookies de análise
              </button>
              <button
                type="button"
                onClick={() => salvarConsentimentoLgpd('denied')}
                className="rounded-lg border border-[#D0DDD5] bg-white px-4 py-2 text-xs font-bold text-brand-green-900 hover:bg-[#F5F8F4] cursor-pointer"
              >
                Recusar cookies de análise
              </button>
              <button
                type="button"
                onClick={() => limparConsentimentoLgpd()}
                className="rounded-lg border border-[#D0DDD5] bg-white px-4 py-2 text-xs font-medium text-[#3E594E] hover:bg-[#F5F8F4] cursor-pointer"
              >
                Redefinir escolha
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#D4E1D9] bg-white p-6 space-y-3">
            <h2 className="text-xl font-extrabold text-brand-green-900">
              4. Direitos do titular e cancelamento
            </h2>
            <p className="text-sm sm:text-base leading-relaxed">
              Nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018), você pode
              confirmar, corrigir ou excluir lançamentos diretamente no painel web ou pelo WhatsApp,
              bem como cancelar a assinatura a qualquer momento pela Hotmart ou pelo chat.
            </p>
          </div>
        </div>
      </section>
    </LayoutPublico>
  );
}
