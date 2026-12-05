import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui';
import { resumo_admin_mensal, resumo_admin_periodo, type ResumoAdminMes, type ResumoAdminPeriodo } from '../lib/financeService';
import { supabase } from '../lib/supabase';
import { formatCurrency } from '../utils/formatters';
import { buscarCotacaoDolar, calcularMes, COTACAO_PADRAO, periodoValido, taxaCancelamento, type Periodo } from '../lib/dashboardAdmin';

const usd = (v: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(v);

const rotuloMes = (mes: string) =>
  new Date(`${mes}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');

/** Dashboard do admin: entradas (vendas Hotmart) x custos (fixos + uso de serviços), últimos 6 meses. */
export default function AdminDashboard({ periodo }: { periodo: Periodo }) {
  const [meses, setMeses] = useState<ResumoAdminMes[] | null>(null);
  const [dadosPeriodo, setDadosPeriodo] = useState<ResumoAdminPeriodo | null>(null);
  const [ativas, setAtivas] = useState(0);
  const [canceladas, setCanceladas] = useState(0);
  const [inadimplentes, setInadimplentes] = useState(0);
  const [inativos, setInativos] = useState(0);
  const [outraMoeda, setOutraMoeda] = useState<{ chave: string; valor: number | 'falhou' } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [cotacao, setCotacao] = useState<{ valor: number; em: Date | null; falhou: boolean }>({ valor: COTACAO_PADRAO, em: null, falhou: false });

  const valido = periodoValido(periodo);
  useEffect(() => {
    if (!valido) return;
    let ativo = true;
    const chave = `${periodo.inicio}|${periodo.fim}`;
    resumo_admin_periodo(periodo.inicio, periodo.fim)
      .then((r) => ativo && (setDadosPeriodo(r), setErro(null)))
      .catch((e) => ativo && setErro(e instanceof Error ? e.message : 'Falha ao carregar o período.'));
    Promise.resolve(supabase.from('entradas').select('transacao', { count: 'exact', head: true }).neq('moeda', 'BRL').gte('data', periodo.inicio).lte('data', periodo.fim))
      .then((r) => ativo && setOutraMoeda({ chave, valor: r.error ? 'falhou' : r.count ?? 0 }))
      .catch(() => ativo && setOutraMoeda({ chave, valor: 'falhou' }));
    return () => { ativo = false; };
  }, [periodo, valido]);

  useEffect(() => {
    let ativo = true;
    Promise.all([
      resumo_admin_mensal(6),
      supabase.from('assinaturas').select('id', { count: 'exact', head: true }).eq('status', 'Ativo'),
      supabase.from('assinaturas').select('id', { count: 'exact', head: true }).eq('status', 'Cancelado'),
      supabase.from('assinaturas').select('id', { count: 'exact', head: true }).eq('status', 'Inadimplente'),
      supabase.from('assinaturas').select('id', { count: 'exact', head: true }).eq('status', 'Inativo'),
    ])
      .then(([resumo, ok, canc, inad, inat]) => {
        if (!ativo) return;
        if (ok.error) throw ok.error;
        if (canc.error) throw canc.error;
        if (inad.error) throw inad.error;
        if (inat.error) throw inat.error;
        setMeses(resumo);
        setAtivas(ok.count ?? 0);
        setCanceladas(canc.count ?? 0);
        setInadimplentes(inad.count ?? 0);
        setInativos(inat.count ?? 0);
      })
      .catch((e) => ativo && setErro(e instanceof Error ? e.message : 'Falha ao carregar o dashboard.'));
    buscarCotacaoDolar()
      .then((c) => ativo && setCotacao({ valor: c.valor, em: c.em, falhou: false }))
      .catch(() => ativo && setCotacao({ valor: COTACAO_PADRAO, em: null, falhou: true }));
    return () => { ativo = false; };
  }, []);

  const outraMoedaAtual = outraMoeda?.chave === `${periodo.inicio}|${periodo.fim}` ? outraMoeda.valor : null;
  if (erro) {
    return <div role="alert" className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/40 text-red-700 dark:text-red-400 text-sm">{erro}</div>;
  }
  if (!valido) return <p role="alert" className="text-sm text-amber-600 dark:text-amber-400">Período inválido: a data inicial precisa ser anterior ou igual à final.</p>;
  if (!meses || !dadosPeriodo) return <p className="text-sm text-slate-500">Carregando...</p>;

  const dados = meses.map((x) => ({ ...x, ...calcularMes(x, cotacao.valor), nome: rotuloMes(x.mes) }));
  const atual = { ...dadosPeriodo, ...calcularMes(dadosPeriodo, cotacao.valor) };
  const custoMedio = ativas > 0 ? atual.despesas / ativas : 0;
  const { taxa: churn, base } = taxaCancelamento({ ativos: ativas, cancelados: canceladas, inadimplentes, inativos });
  // shortcut: previsão = ativas x ticket médio (do período; senão 6 meses); plano anual não renova todo mês. Trocar por preço por plano se importar.
  const totalVendas = dados.reduce((t, x) => t + x.qtd_entradas, 0);
  const ticket = atual.qtd_entradas > 0
    ? atual.entradas / atual.qtd_entradas
    : totalVendas > 0 ? dados.reduce((t, x) => t + x.entradas, 0) / totalVendas : 0;
  const previsao = ativas * ticket;
  // Só os serviços mostram também US$ (equivalente pela cotação do dia); o resto é só R$.
  const r = (brl: number) => ({ valor: formatCurrency(brl) });
  const m = (brl: number) => ({ valor: formatCurrency(brl), valorUsd: usd(brl / cotacao.valor) });
  const cards: { titulo: string; valor: string; valorUsd?: string; dica: string; cor?: string }[] = [
    { titulo: 'Receita bruta do período', ...r(atual.entradas), dica: `${atual.qtd_entradas} venda(s) aprovada(s) na Hotmart (BRL)` },
    { titulo: 'Taxas da Hotmart', ...r(atual.taxas_hotmart), dica: 'Descontadas da receita bruta' },
    { titulo: 'Custos fixos', ...r(atual.custos_fixos), dica: 'Servidor, ferramentas, marketing... (não cancelados)' },
    { titulo: 'Serviços (OpenAI etc.)', ...m(atual.servicosBrl), dica: `${usd(atual.custo_servicos_usd)} cobrados em dólar${atual.custo_servicos_brl ? ` + ${formatCurrency(atual.custo_servicos_brl)} já em R$` : ''}` },
    { titulo: 'Total de despesas', ...r(atual.despesas), dica: 'Taxas + custos fixos + serviços' },
    { titulo: 'Lucro líquido do período', ...r(atual.lucro), dica: 'Receita bruta − total de despesas', cor: atual.lucro >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400' },
    { titulo: 'Custo médio por assinante', ...r(custoMedio), dica: 'Despesas do período ÷ assinantes ativos' },
    { titulo: 'Assinantes ativos', valor: String(ativas), dica: 'Status Ativo agora (não depende do período)' },
    { titulo: 'Assinantes cancelados', valor: String(canceladas), dica: 'Status Cancelado' },
    { titulo: 'Inadimplentes', valor: String(inadimplentes), dica: 'Status Inadimplente agora' },
    { titulo: 'Taxa de cancelamento', valor: `${churn.toFixed(1).replace('.', ',')}%`, dica: `${canceladas} cancelado(s) de ${base} assinaturas (todos os status)`, cor: churn > 10 ? 'text-red-600 dark:text-red-400' : undefined },
    { titulo: 'Previsão próximo mês', ...r(previsao), dica: `${ativas} ativos × ticket médio ${formatCurrency(ticket)}` },
  ];

  return (
    <>
      {outraMoedaAtual === 'falhou' && <p className="text-xs text-amber-600 dark:text-amber-400">Não foi possível verificar vendas em outra moeda no período.</p>}
      {typeof outraMoedaAtual === 'number' && outraMoedaAtual > 0 && <p className="text-xs text-amber-600 dark:text-amber-400">{`${outraMoedaAtual} venda(s) em outra moeda no período não entram na receita.`}</p>}
      <p className={`text-xs ${cotacao.falhou ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500'}`}>
        {cotacao.falhou
          ? `Cotação do dólar indisponível agora: usando US$ 1 = ${formatCurrency(cotacao.valor)} (valor padrão).`
          : `Cotação do dólar: US$ 1 = ${formatCurrency(cotacao.valor)}${cotacao.em ? ` (${cotacao.em.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })})` : ''}`}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <Card key={c.titulo}>
            <CardContent className="p-6">
              <p className="text-sm text-slate-500 mb-1">{c.titulo}</p>
              <p className={`text-2xl font-bold text-slate-900 dark:text-white ${c.cor ?? ''}`}>{c.valor}</p>
              {c.valorUsd && <p className={`text-xl font-bold text-slate-600 dark:text-slate-300 ${c.cor ?? ''}`}>{c.valorUsd}</p>}
              <p className="text-xs text-slate-400 mt-1">{c.dica}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader><CardTitle>Receita x despesas (últimos 6 meses)</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={dados} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
              <XAxis dataKey="nome" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
              <Tooltip
                formatter={(v) => formatCurrency(Number(v))}
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
              />
              <Legend />
              <Bar dataKey="entradas" name="Entradas" fill="#10A36A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="despesas" name="Despesas" fill="#EF4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <p className="text-xs text-slate-400 mt-3">
            Despesas = taxas da Hotmart + custos fixos não cancelados (por vencimento) + serviços registrados (USD convertido pela cotação de hoje, também nos meses anteriores). O gasto real da OpenAI/Meta fica na aba Tokens / Uso.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
