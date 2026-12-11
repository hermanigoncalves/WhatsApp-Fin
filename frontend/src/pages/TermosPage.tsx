import { Link } from 'react-router-dom';
import LayoutPublico from '../components/landing/LayoutPublico';
import { PRECO_MENSAL } from '../components/landing/dadosLanding';
import { useSeoMeta } from '../lib/seo';
import { SEO_TERMOS } from '../lib/seoRotas';

export default function TermosPage() {
  useSeoMeta(SEO_TERMOS);

  return (
    <LayoutPublico origemMobileCta="termos_mobile">
      <section className="bg-[#07291F] py-12 text-white border-b border-brand-gold-500/20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-3">
          <nav aria-label="Breadcrumb" className="text-xs text-[#CFE2D8]">
            <Link to="/" className="hover:text-brand-gold-400">
              Início
            </Link>{' '}
            / <span className="text-brand-gold-400 font-semibold">Termos de Uso</span>
          </nav>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white">Termos de Uso — FINALZAP</h1>
          <p className="text-sm text-[#D2E4DB]">Última atualização: 11 de dezembro de 2026</p>
        </div>
      </section>

      <section className="bg-[#F5F8F4] py-12 sm:py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8 text-[#244538]">
          <div className="rounded-2xl border border-[#D4E1D9] bg-white p-6 space-y-3">
            <h2 className="text-xl font-extrabold text-brand-green-900">1. Objeto do serviço</h2>
            <p className="text-sm sm:text-base leading-relaxed">
              O FINALZAP by Sueli’s oferece ferramenta de organização financeira pessoal e gestão de
              compromissos operando por WhatsApp e painel web em tempo real. O serviço auxilia no
              controle informativo e não presta consultoria de investimentos, contábil ou jurídica.
            </p>
          </div>

          <div className="rounded-2xl border border-[#D4E1D9] bg-white p-6 space-y-3">
            <h2 className="text-xl font-extrabold text-brand-green-900">
              2. Assinatura, garantia e cancelamento
            </h2>
            <p className="text-sm sm:text-base leading-relaxed">
              O plano único completo custa R$ {PRECO_MENSAL}/mês com contratação processada pela
              Hotmart. A compra conta com garantia incondicional de 7 dias e não possui fidelidade,
              podendo ser cancelada pela Hotmart ou diretamente via solicitação no WhatsApp.
            </p>
          </div>

          <div className="rounded-2xl border border-[#D4E1D9] bg-white p-6 space-y-3">
            <h2 className="text-xl font-extrabold text-brand-green-900">
              3. Uso adequado e vinculação individual
            </h2>
            <p className="text-sm sm:text-base leading-relaxed">
              Cada assinatura destina-se ao vínculo exclusivo de um número de WhatsApp e uma conta
              autenticada no painel web, sendo responsabilidade do usuário manter suas credenciais
              protegidas e revisar lançamentos interpretados a partir de áudios ou imagens.
            </p>
          </div>
        </div>
      </section>
    </LayoutPublico>
  );
}
