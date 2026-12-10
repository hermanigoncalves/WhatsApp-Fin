import { useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CalendarCheck2,
  CalendarX2,
  Check,
  CheckCircle2,
  Clock,
  Frown,
  Shuffle,
  Target,
  TrendingDown,
  Zap,
} from 'lucide-react';
import { PROBLEMAS_SOLUCOES, type CardProblemaSolucao } from './dadosLanding';

const ICONES_PROBLEMA: Record<CardProblemaSolucao['iconeProblema'], typeof Clock> = {
  clock: Clock,
  shuffle: Shuffle,
  'calendar-off': CalendarX2,
  frown: Frown,
  'trending-down': TrendingDown,
};

const ICONES_SOLUCAO: Record<CardProblemaSolucao['iconeSolucao'], typeof Zap> = {
  zap: Zap,
  'check-circle': CheckCircle2,
  bell: BellRing,
  target: Target,
  'calendar-check': CalendarCheck2,
};

export default function CardsProblemasSolucoes() {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [fixados, setFixados] = useState<Record<string, boolean>>({});

  const alternarCard = (id: string) => {
    setFixados((anterior) => ({
      ...anterior,
      [id]: !anterior[id],
    }));
  };

  return (
    <section className="bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold tracking-[-0.025em] text-[#0B221B]">
            Problemas que o FINALZAP resolve no seu dia a dia
          </h2>
          <p className="mt-4 text-base sm:text-lg leading-relaxed text-[#526B61]">
            Passe o mouse (ou toque) nos cards para ver como transformamos problemas comuns em
            benefícios reais.
          </p>
        </div>

        {/* 3 cards em cima + 2 cards centralizados embaixo com flip 3D sem flicker */}
        <div className="mt-12 flex flex-wrap justify-center gap-6">
          {PROBLEMAS_SOLUCOES.map((card) => {
            const virado = hoverId === card.id || Boolean(fixados[card.id]);
            const IconeProblema = ICONES_PROBLEMA[card.iconeProblema];
            const IconeSolucao = ICONES_SOLUCAO[card.iconeSolucao];

            return (
              <button
                key={card.id}
                type="button"
                aria-pressed={virado}
                aria-label={`${card.problemaTitulo} — ${virado ? card.solucaoTitulo : 'ver solução FINALZAP'}`}
                onMouseEnter={() => setHoverId(card.id)}
                onMouseLeave={() => setHoverId((atual) => (atual === card.id ? null : atual))}
                onFocus={() => setHoverId(card.id)}
                onBlur={() => setHoverId((atual) => (atual === card.id ? null : atual))}
                onClick={() => alternarCard(card.id)}
                className="lp-flip-scene w-full sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] h-[296px] sm:h-[304px] rounded-2xl text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-gold-500"
              >
                <div className={`lp-flip-card ${virado ? 'is-flipped' : ''}`}>
                  {/* Face frontal — PROBLEMA */}
                  <div className="lp-flip-face lp-flip-front flex flex-col justify-between rounded-2xl border border-[#F6DED9] bg-[#FFF5F2] p-7 shadow-[0_12px_30px_-16px_rgba(15,27,23,0.14)]">
                    <div>
                      <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#FDE2DE] text-[#D9383A]">
                        <IconeProblema size={22} strokeWidth={2.2} aria-hidden="true" />
                      </div>

                      <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#D9383A]">
                        PROBLEMA
                      </p>

                      <h3 className="mt-1.5 text-lg font-extrabold tracking-[-0.015em] text-[#0F1B17]">
                        {card.problemaTitulo}
                      </h3>

                      <p className="mt-2.5 text-sm leading-relaxed text-[#4D635A]">
                        {card.problemaDescricao}
                      </p>
                    </div>

                    <div className="pt-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D9383A]">
                        <span className="hidden sm:inline">Passe o mouse para ver a solução</span>
                        <span className="sm:hidden">Toque para ver a solução</span>
                        <ArrowRight size={13} aria-hidden="true" />
                      </span>
                    </div>
                  </div>

                  {/* Face traseira — SOLUÇÃO FINALZAP */}
                  <div className="lp-flip-face lp-flip-back flex flex-col justify-between rounded-2xl border border-[#9CE2C1] bg-[#EAFAF2] p-7 shadow-[0_20px_42px_-18px_rgba(16,163,106,0.28)]">
                    <div>
                      <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#CEF2E0] text-[#0E945F]">
                        <IconeSolucao size={22} strokeWidth={2.2} aria-hidden="true" />
                      </div>

                      <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#0E945F]">
                        SOLUÇÃO FINALZAP
                      </p>

                      <h3 className="mt-1.5 text-lg font-extrabold tracking-[-0.015em] text-[#0B3D2E]">
                        {card.solucaoTitulo}
                      </h3>

                      <p className="mt-2.5 text-sm leading-relaxed text-[#2F5345]">
                        {card.solucaoDescricao}
                      </p>
                    </div>

                    <div className="pt-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0E945F]">
                        <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                        <span>Resolvido com sucesso</span>
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
