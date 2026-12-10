import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  Camera,
  Check,
  ChevronDown,
  LayoutDashboard,
  Lightbulb,
  Lock,
  Menu,
  MessageSquareText,
  Mic,
  RefreshCw,
  ShieldCheck,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import Brand from '../components/Brand';
import { useAuth } from '../hooks/useAuth';
import MesaVivaSimulador from '../components/landing/MesaVivaSimulador';
import CardsProblemasSolucoes from '../components/landing/CardsProblemasSolucoes';
import {
  HOTMART_CHECKOUT_URL,
  ITENS_INCLUSOS_PLANO,
  PASSOS_ATIVACAO,
  PERGUNTAS_FAQ,
  PRECO_DIARIO,
  PRECO_MENSAL,
} from '../components/landing/dadosLanding';

const NAV_LINKS = [
  { href: '#como-funciona', label: 'Como funciona' },
  { href: '#recursos', label: 'Recursos' },
  { href: '#oferta', label: 'Preço' },
  { href: '#duvidas', label: 'Dúvidas' },
];

export default function LandingPage() {
  const { user } = useAuth();
  const [menuAberto, setMenuAberto] = useState(false);
  const [faqAberto, setFaqAberto] = useState<number | null>(0);

  return (
    <div className="lp-root min-h-screen flex flex-col">
      {/* Skip link para acessibilidade por teclado */}
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-brand-gold-500 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[#062119]"
      >
        Ir para o conteúdo principal
      </a>

      {/* Header fixo em verde-floresta profundo com CTA dourado */}
      <header className="sticky top-0 z-50 border-b border-brand-gold-500/20 bg-[#07291F]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <a href="#topo" aria-label="FINALZAP by Sueli’s — Início" className="shrink-0">
            <Brand compact light />
          </a>

          <nav aria-label="Navegação principal" className="hidden md:flex items-center gap-7">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-[#CFE2D8] transition-colors hover:text-brand-gold-400"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <Link
              to={user ? '/dashboard' : '/login'}
              className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold text-white transition-colors hover:border-brand-gold-400/60 hover:text-brand-gold-400"
            >
              {user ? 'Ir para o painel' : 'Entrar'}
            </Link>
            <a
              href={HOTMART_CHECKOUT_URL}
              target="_blank"
              rel="noopener noreferrer"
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
            className="inline-flex md:hidden h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-white hover:bg-white/10 cursor-pointer"
          >
            {menuAberto ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>

        {/* Drawer Mobile */}
        {menuAberto && (
          <div className="md:hidden border-t border-white/10 bg-[#062119] px-4 py-4 space-y-3">
            <nav aria-label="Navegação mobile" className="flex flex-col space-y-2">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuAberto(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#D6E6DE] hover:bg-white/5 hover:text-brand-gold-400"
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
              <Link
                to={user ? '/dashboard' : '/login'}
                onClick={() => setMenuAberto(false)}
                className="flex items-center justify-center rounded-lg border border-white/20 px-3 py-2.5 text-sm font-semibold text-white"
              >
                {user ? 'Ir ao painel' : 'Entrar'}
              </Link>
              <a
                href={HOTMART_CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center rounded-lg bg-brand-gold-500 px-3 py-2.5 text-sm font-bold text-[#062119]"
              >
                Assinar R$ {PRECO_MENSAL}
              </a>
            </div>
          </div>
        )}
      </header>

      <main id="conteudo-principal" className="flex-1">
        {/* HERO — Verde-floresta profundo + malha dourada + Mesa Viva interativa */}
        <section
          id="topo"
          className="relative overflow-hidden bg-[#07291F] lp-grid-dark text-white"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-gold-500/60 to-transparent"
          />

          <div className="mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:px-8 lg:pt-16 lg:pb-22">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-10">
              {/* Coluna de Copy + Conversão Direta */}
              <div className="lg:col-span-5 space-y-6">
                <h1 className="text-[2.25rem] sm:text-5xl lg:text-[3.25rem] font-extrabold leading-[1.06] tracking-[-0.03em] text-white">
                  Seu dinheiro e sua agenda sob controle{' '}
                  <span className="text-brand-gold-400">direto no WhatsApp.</span>
                </h1>

                <p className="max-w-xl text-base sm:text-lg leading-relaxed text-[#D2E4DB]">
                  Mande um texto, um áudio de 4 segundos ou a foto da nota fiscal. A inteligência
                  artificial do <strong className="font-semibold text-white">FINALZAP</strong>{' '}
                  lança seus gastos, lembra suas contas todo dia às 8h, organiza seus compromissos e
                  atualiza seu painel em tempo real.
                </p>

                {/* Bloco de preço âncora + CTAs */}
                <div className="space-y-4 pt-1">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <a
                      href={HOTMART_CHECKOUT_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-brand-gold-500 px-5 py-3.5 text-sm sm:text-[15px] font-extrabold text-[#062119] shadow-[0_18px_40px_-12px_rgba(212,164,23,0.55)] transition-all hover:bg-brand-gold-400 hover:-translate-y-0.5"
                    >
                      <span>Assinar por R$ {PRECO_MENSAL}/mês</span>
                      <ArrowRight size={17} aria-hidden="true" />
                    </a>

                    <a
                      href="#como-funciona"
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-xl border border-white/20 bg-white/5 px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:border-brand-gold-400/50 hover:bg-white/10"
                    >
                      Ver como funciona
                    </a>
                  </div>

                  {/* Provas verificáveis de risco zero */}
                  <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#B7D2C5]">
                    <li className="inline-flex items-center gap-1.5">
                      <ShieldCheck size={15} className="text-brand-gold-400 shrink-0" aria-hidden="true" />
                      <span>Garantia de 7 dias na Hotmart</span>
                    </li>
                    <li className="inline-flex items-center gap-1.5">
                      <Check size={15} className="text-brand-green-500 shrink-0" aria-hidden="true" />
                      <span>Sem fidelidade · Cancele no WhatsApp</span>
                    </li>
                    <li className="inline-flex items-center gap-1.5">
                      <Lock size={15} className="text-brand-gold-400 shrink-0" aria-hidden="true" />
                      <span>Acesso imediato pós-pagamento</span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Coluna da Mesa Viva Interativa */}
              <div className="lg:col-span-7">
                <MesaVivaSimulador />
              </div>
            </div>
          </div>
        </section>

        {/* FAIXA DE CONSOLIDAÇÃO — Resumo rápido do mecanismo sem ruído */}
        <section className="border-y border-[#D4E0D8] bg-[#ECF3EE]">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: Mic,
                  titulo: 'Texto, áudio ou foto',
                  detalhe: 'Fale natural ou fotografe o recibo no caixa',
                },
                {
                  icon: BellRing,
                  titulo: 'Lembrete diário às 8h',
                  detalhe: 'Aviso de contas a pagar direto no WhatsApp',
                },
                {
                  icon: CalendarClock,
                  titulo: 'Agenda inteligente',
                  detalhe: 'Compromissos avulsos e recorrências com prévia',
                },
                {
                  icon: LayoutDashboard,
                  titulo: 'Painel em tempo real',
                  detalhe: 'Saldo, gráficos, orçamentos e dicas de economia',
                },
              ].map((item) => (
                <div key={item.titulo} className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-green-900 text-brand-gold-400">
                    <item.icon size={19} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-brand-green-900">{item.titulo}</p>
                    <p className="text-xs leading-relaxed text-[#425E53]">{item.detalhe}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CARDS INTERATIVOS — Problemas que o FINALZAP resolve */}
        <CardsProblemasSolucoes />

        {/* RECURSOS REAIS — Composição Bento Assimétrica (verde, dourado e papel claro) */}
        <section id="recursos" className="bg-[#F5F8F4] lp-grid-light py-20 sm:py-24 border-t border-[#DFE8E2]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl">
                <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] text-brand-green-900">
                  Um ecossistema completo por trás de uma conversa simples
                </h2>
                <p className="mt-3 text-base sm:text-lg leading-relaxed text-[#3B564B]">
                  Cada recurso abaixo já vem liberado na sua assinatura de R$ {PRECO_MENSAL}/mês —
                  sem módulos pagos à parte.
                </p>
              </div>
              <a
                href={HOTMART_CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 self-start lg:self-auto rounded-xl bg-brand-green-900 px-5 py-3 text-sm font-bold text-brand-gold-400 transition-colors hover:bg-[#082F24]"
              >
                <span>Liberar todos os recursos</span>
                <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>

            {/* Grade Assimétrica */}
            <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Bloco 1 (8 colunas): Texto, Áudio e Foto de Recibo */}
              <article className="lg:col-span-8 rounded-2xl border border-[#D4E1D9] bg-[#F6FAF7] p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="max-w-xl">
                  <h3 className="text-2xl font-extrabold text-brand-green-900">
                    Envie do jeito mais rápido na hora: texto, voz ou foto do cupom
                  </h3>
                  <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#3E594E]">
                    Saiu do mercado ou do posto? Fale um áudio rápido ou fotografe o comprovante. A
                    IA entende valor, descrição, tipo (entrada ou saída) e categoria — e ainda deixa
                    você corrigir ou excluir qualquer lançamento pela própria conversa.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-[#D7E4DC] bg-white p-4">
                    <div className="flex items-center gap-2 text-brand-green-900 font-bold text-sm">
                      <MessageSquareText size={17} className="text-brand-green-600" aria-hidden="true" />
                      <span>Texto livre</span>
                    </div>
                    <p className="mt-2 lp-mono text-xs text-[#244538] bg-[#F2F7F4] rounded-lg px-2.5 py-2">
                      “Recebi 650 de projeto hoje”
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#D7E4DC] bg-white p-4">
                    <div className="flex items-center gap-2 text-brand-green-900 font-bold text-sm">
                      <Mic size={17} className="text-brand-green-600" aria-hidden="true" />
                      <span>Áudio transcrito</span>
                    </div>
                    <p className="mt-2 lp-mono text-xs text-[#244538] bg-[#F2F7F4] rounded-lg px-2.5 py-2">
                      “Almoço de 42 reais no débito”
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#D7E4DC] bg-white p-4">
                    <div className="flex items-center gap-2 text-brand-green-900 font-bold text-sm">
                      <Camera size={17} className="text-brand-green-600" aria-hidden="true" />
                      <span>Foto do recibo</span>
                    </div>
                    <p className="mt-2 lp-mono text-xs text-[#244538] bg-[#F2F7F4] rounded-lg px-2.5 py-2">
                      Nota lida · R$ 150,00 · Posto
                    </p>
                  </div>
                </div>
              </article>

              {/* Bloco 2 (4 colunas): Destaque Verde-Floresta & Ouro — Lembretes às 8h */}
              <article className="lg:col-span-4 rounded-2xl border border-brand-gold-500/40 bg-[#0B3D2E] p-6 sm:p-8 text-white flex flex-col justify-between gap-6">
                <div>
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-gold-500 text-[#062119]">
                    <BellRing size={22} aria-hidden="true" />
                  </div>
                  <h3 className="mt-5 text-2xl font-extrabold text-white">
                    Lembrete diário às 8h para zerar multas e atrasos
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#CFE3D9]">
                    Cadastre contas a pagar e lançamentos fixos. O FINALZAP te avisa no WhatsApp
                    antes de vencer e você marca como paga com uma resposta curta.
                  </p>
                </div>

                <div className="rounded-xl border border-white/15 bg-[#07291F] p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-brand-gold-400">Aviso automático · 08:00</span>
                    <span className="lp-mono text-[#9EC4B3]">Hoje</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#E3EFE9]">
                    Você tem 2 contas previstas: Internet (R$ 119,90) e Condomínio (R$ 420,00).
                    Deseja marcar alguma como paga?
                  </p>
                </div>
              </article>

              {/* Bloco 3 (5 colunas): Agenda Inteligente com Prévia e Recorrência */}
              <article className="lg:col-span-5 rounded-2xl border border-[#D4E1D9] bg-[#07291F] p-6 sm:p-8 text-white flex flex-col justify-between gap-6">
                <div>
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-brand-gold-400">
                    <CalendarClock size={22} aria-hidden="true" />
                  </div>
                  <h3 className="mt-5 text-2xl font-extrabold text-white">
                    Agenda de compromissos integrada ao mesmo chat
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#CFE3D9]">
                    Agende compromissos avulsos ou recorrências semanais pelo WhatsApp, consulte sua
                    semana, remarque ou cancele. Em séries recorrentes, o sistema mostra a prévia
                    exata das datas e pede sua confirmação antes de gravar.
                  </p>
                </div>

                <div className="rounded-xl border border-brand-gold-500/30 bg-[#0B3D2E] p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-brand-gold-400">
                    <span>Próximos compromissos no painel</span>
                    <RefreshCw size={13} aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between rounded-lg bg-[#07291F] px-3 py-2">
                      <span className="font-medium text-white">Reunião cliente</span>
                      <span className="lp-mono text-[#A6D9C0]">Seg · 10:00</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-[#07291F] px-3 py-2">
                      <span className="font-medium text-white">Fisioterapia (recorrente)</span>
                      <span className="lp-mono text-brand-gold-400">Ter · 15:00</span>
                    </div>
                  </div>
                </div>
              </article>

              {/* Bloco 4 (7 colunas): Painel Web + Orçamentos + Dicas de Economia */}
              <article className="lg:col-span-7 rounded-2xl border border-[#D4E1D9] bg-[#F6FAF7] p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div>
                  <h3 className="text-2xl font-extrabold text-brand-green-900">
                    Painel web em tempo real com orçamentos e dicas de economia
                  </h3>
                  <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#3E594E]">
                    Tudo o que você manda no WhatsApp organiza automaticamente sua Visão Geral,
                    Transações, Contas a Pagar, Agenda, Orçamentos por categoria e Dicas de Economia
                    calculadas sobre seus gastos reais do mês.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Orçamentos por categoria */}
                  <div className="rounded-xl border border-[#D5E2DA] bg-white p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-brand-green-900">
                      <Target size={16} className="text-brand-green-600" aria-hidden="true" />
                      <span>Limites por categoria</span>
                    </div>
                    {[
                      { nome: 'Alimentação', pct: 68, cor: 'bg-brand-green-600', valor: 'R$ 680 / R$ 1.000' },
                      { nome: 'Transporte', pct: 72, cor: 'bg-brand-gold-500', valor: 'R$ 470 / R$ 650' },
                      { nome: 'Lazer', pct: 40, cor: 'bg-brand-green-600', valor: 'R$ 160 / R$ 400' },
                    ].map((cat) => (
                      <div key={cat.nome} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-[#17352A]">{cat.nome}</span>
                          <span className="lp-mono text-[#4B665B]">{cat.valor}</span>
                        </div>
                        <div className="h-2 rounded-full bg-[#E5EEE8] overflow-hidden">
                          <div className={`h-full rounded-full ${cat.cor}`} style={{ width: `${cat.pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Dicas de Economia + Fluxo */}
                  <div className="rounded-xl border border-[#D5E2DA] bg-white p-4 flex flex-col justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-brand-green-900">
                      <Lightbulb size={16} className="text-brand-gold-600" aria-hidden="true" />
                      <span>Dicas sobre seus gastos reais</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#3F5A4F]">
                      O painel cruza seus lançamentos do mês com os limites definidos e destaca em
                      prioridade onde vale ajustar antes da fatura fechar.
                    </p>
                    <div className="rounded-lg bg-[#FFF8DF] border border-brand-gold-500/35 px-3 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#5C4504]">
                      <TrendingUp size={15} className="shrink-0 text-brand-gold-600" aria-hidden="true" />
                      <span>Resumo mensal e saldo total atualizados ao vivo</span>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* COMO FUNCIONA EM 3 MINUTOS */}
        <section id="como-funciona" className="bg-white py-20 sm:py-24 border-t border-[#DFE8E2]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] text-brand-green-900">
                Do checkout ao primeiro lançamento em menos de 3 minutos
              </h2>
              <p className="mt-3 text-base sm:text-lg leading-relaxed text-[#3B564B]">
                Sem planilhas para configurar, sem cadastro burocrático e sem curva de aprendizado.
              </p>
            </div>

            <ol className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
              {PASSOS_ATIVACAO.map((passo) => (
                <li
                  key={passo.etapa}
                  className="rounded-2xl border border-[#D0DDD5] bg-white p-6 sm:p-7 flex flex-col justify-between gap-4 shadow-[0_14px_34px_-24px_rgba(11,61,46,0.22)]"
                >
                  <div>
                    <span className="inline-block rounded-md bg-[#0B3D2E] px-2.5 py-1 lp-mono text-xs font-semibold text-brand-gold-400">
                      {passo.etapa}
                    </span>
                    <h3 className="mt-4 text-xl font-extrabold text-brand-green-900">
                      {passo.titulo}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#425D52]">
                      {passo.descricao}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* OFERTA IRRESISTÍVEL — R$ 24,90/mês com checkout Hotmart */}
        <section
          id="oferta"
          className="relative bg-[#07291F] lp-grid-dark py-20 sm:py-24 text-white border-t border-brand-gold-500/25"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
              {/* Esquerda: Ancoragem de Valor & Garantia */}
              <div className="lg:col-span-6 space-y-6">
                <h2 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold leading-[1.08] tracking-[-0.025em] text-white">
                  Um único boleto atrasado já custa mais do que{' '}
                  <span className="text-brand-gold-400">um mês inteiro de FINALZAP.</span>
                </h2>

                <p className="text-base sm:text-lg leading-relaxed text-[#D0E3DA]">
                  Em vez de pagar caro por vários aplicativos que você acaba esquecendo de abrir,
                  você tem assistente financeiro com IA, leitura de recibos e áudios, lembretes
                  diários, agenda inteligente e painel web completo em uma única assinatura.
                </p>

                {/* Bloco de Garantia de 7 Dias */}
                <div className="rounded-2xl border border-brand-gold-500/35 bg-[#0B3D2E] p-5 sm:p-6 flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-gold-500 text-[#062119]">
                    <ShieldCheck size={24} aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold text-white">
                      Teste sem risco por 7 dias na Hotmart
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#CFE3D9]">
                      Use o FINALZAP na sua rotina real durante uma semana inteira. Se não sentir
                      clareza imediata no seu dinheiro e nos seus compromissos, peça o reembolso
                      integral dentro de 7 dias direto pela Hotmart — sem burocracia.
                    </p>
                  </div>
                </div>
              </div>

              {/* Direita: Cartão da Oferta Única */}
              <div className="lg:col-span-6">
                <div className="rounded-3xl border-2 border-brand-gold-500 bg-[#0B3D2E] p-6 sm:p-8 lg:p-10 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.65)]">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-6">
                    <div>
                      <h3 className="text-2xl font-extrabold text-white">Plano Único Completo</h3>
                      <p className="mt-1 text-sm text-[#BBD6C9]">
                        Tudo liberado · WhatsApp IA + Painel Web + Agenda
                      </p>
                    </div>
                    <span className="rounded-lg bg-brand-gold-500/20 border border-brand-gold-500/45 px-3 py-1 text-xs font-bold text-brand-gold-400">
                      Sem fidelidade
                    </span>
                  </div>

                  {/* Preço monumental tabular */}
                  <div className="mt-6 flex flex-wrap items-baseline gap-2">
                    <span className="text-lg font-bold text-[#CFE3D9]">R$</span>
                    <span className="lp-display lp-tabular text-5xl sm:text-6xl font-extrabold tracking-tight text-brand-gold-400">
                      {PRECO_MENSAL}
                    </span>
                    <span className="text-base font-medium text-[#CFE3D9]">/mês</span>
                  </div>
                  <p className="mt-2 text-sm font-medium text-[#A9E8CA]">
                    Equivale a menos de R$ {PRECO_DIARIO} por dia para manter suas finanças e sua
                    agenda sempre em ordem.
                  </p>

                  {/* Checklist completa do que está incluso */}
                  <ul className="mt-6 space-y-3 border-t border-white/12 pt-6">
                    {ITENS_INCLUSOS_PLANO.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-[#E7F2EC]">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-green-600/25 text-brand-green-400">
                          <Check size={13} aria-hidden="true" />
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  {/* CTA Principal para Checkout Hotmart */}
                  <div className="mt-8 space-y-3">
                    <a
                      href={HOTMART_CHECKOUT_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-brand-gold-500 px-6 py-4 text-base sm:text-lg font-extrabold text-[#062119] shadow-[0_18px_40px_-10px_rgba(212,164,23,0.6)] transition-all hover:bg-brand-gold-400 hover:-translate-y-0.5"
                    >
                      <span>Assinar FINALZAP agora por R$ {PRECO_MENSAL}/mês</span>
                      <ArrowRight size={20} aria-hidden="true" />
                    </a>

                    <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs text-[#B6D1C4]">
                      <span className="inline-flex items-center gap-1">
                        <Lock size={13} className="text-brand-gold-400" aria-hidden="true" />
                        Pagamento 100% seguro via Hotmart
                      </span>
                      <span>·</span>
                      <span>Cartão ou Pix conforme disponibilidade no checkout</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ — Quebra completa das 5 grandes objeções */}
        <section id="duvidas" className="bg-[#F5F8F4] py-20 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] text-brand-green-900">
                Dúvidas frequentes antes de começar
              </h2>
              <p className="mt-3 text-base text-[#3D584D]">
                Respostas diretas sobre como o FINALZAP funciona no dia a dia, garantia e
                cancelamento.
              </p>
            </div>

            <div className="mt-10 divide-y divide-[#D5E1D9] rounded-2xl border border-[#D0DDD5] bg-white overflow-hidden">
              {PERGUNTAS_FAQ.map((item, idx) => {
                const aberto = faqAberto === idx;
                const painelId = `faq-painel-${idx}`;
                return (
                  <div key={item.pergunta}>
                    <h3>
                      <button
                        type="button"
                        aria-expanded={aberto}
                        aria-controls={painelId}
                        onClick={() => setFaqAberto(aberto ? null : idx)}
                        className="flex w-full items-center justify-between gap-4 px-5 py-5 sm:px-6 text-left text-base font-bold text-brand-green-900 transition-colors hover:bg-[#F7FBF8] cursor-pointer"
                      >
                        <span>{item.pergunta}</span>
                        <ChevronDown
                          size={19}
                          aria-hidden="true"
                          className={`shrink-0 text-brand-gold-600 transition-transform duration-200 ${
                            aberto ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </h3>
                    {aberto && (
                      <div
                        id={painelId}
                        className="px-5 pb-5 sm:px-6 text-sm sm:text-[15px] leading-relaxed text-[#3E584D]"
                      >
                        {item.resposta}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* CHAMADA FINAL DE FECHAMENTO */}
        <section className="bg-[#0B3D2E] py-16 sm:py-20 text-white border-t border-brand-gold-500/25">
          <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8 space-y-6">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.025em] text-white">
              Comece hoje a organizar seu mês em segundos pelo WhatsApp
            </h2>
            <p className="mx-auto max-w-2xl text-base sm:text-lg text-[#CFE3D9]">
              Organize. Controle. Planeje. Evolua. Tudo liberado por R$ {PRECO_MENSAL}/mês com
              checkout imediato e garantia de 7 dias na Hotmart.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <a
                href={HOTMART_CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2.5 rounded-xl bg-brand-gold-500 px-8 py-4 text-base font-extrabold text-[#062119] shadow-[0_18px_40px_-10px_rgba(212,164,23,0.55)] transition-all hover:bg-brand-gold-400"
              >
                <span>Garantir meu acesso por R$ {PRECO_MENSAL}/mês</span>
                <ArrowRight size={18} aria-hidden="true" />
              </a>
              <Link
                to={user ? '/dashboard' : '/login'}
                className="inline-flex w-full sm:w-auto items-center justify-center rounded-xl border border-white/25 px-6 py-4 text-sm font-semibold text-white transition-colors hover:border-brand-gold-400 hover:text-brand-gold-400"
              >
                {user ? 'Acessar meu painel' : 'Já sou assinante · Entrar'}
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* RODAPÉ */}
      <footer className="bg-[#062119] text-[#B7D0C4] border-t border-white/10 pb-24 md:pb-10">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <Brand compact light />
              <p className="mt-2 text-xs text-[#91B0A2]">
                Assistente financeiro e agenda no WhatsApp · Organize. Controle. Planeje. Evolua.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-sm">
              <a href="#como-funciona" className="hover:text-brand-gold-400 transition-colors">
                Como funciona
              </a>
              <a href="#recursos" className="hover:text-brand-gold-400 transition-colors">
                Recursos
              </a>
              <a href="#oferta" className="hover:text-brand-gold-400 transition-colors">
                Plano R$ {PRECO_MENSAL}/mês
              </a>
              <a href="#duvidas" className="hover:text-brand-gold-400 transition-colors">
                Dúvidas
              </a>
              <Link
                to={user ? '/dashboard' : '/login'}
                className="font-semibold text-white hover:text-brand-gold-400 transition-colors"
              >
                {user ? 'Meu painel' : 'Área do assinante'}
              </Link>
            </div>
          </div>

          <div className="mt-8 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#89A89A]">
            <p>© {new Date().getFullYear()} FINALZAP by Sueli’s. Todos os direitos reservados.</p>
            <p>Checkout e garantia de 7 dias processados com segurança pela Hotmart.</p>
          </div>
        </div>
      </footer>

      {/* BARRA FIXA DE CONVERSÃO MOBILE */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-brand-gold-500/35 bg-[#062119]/95 px-4 py-3 backdrop-blur-md md:hidden">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-[#B6D1C4]">Plano único completo</p>
            <p className="lp-mono text-base font-extrabold text-brand-gold-400">
              R$ {PRECO_MENSAL}/mês
            </p>
          </div>
          <a
            href={HOTMART_CHECKOUT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-gold-500 px-5 py-3 text-sm font-extrabold text-[#062119] shadow-md"
          >
            <span>Assinar agora</span>
            <ArrowRight size={15} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
