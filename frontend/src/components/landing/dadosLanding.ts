export const HOTMART_CHECKOUT_URL = 'https://pay.hotmart.com/N108346496T';
export const PRECO_MENSAL = '24,90';
export const PRECO_DIARIO = '0,83';

export type TipoEntradaSimulador = 'texto' | 'audio' | 'foto' | 'conta' | 'agenda';

export type ModuloDestaque = 'extrato' | 'orcamento' | 'contas' | 'agenda';

export interface CenarioSimulador {
  id: TipoEntradaSimulador;
  rotuloCurto: string;
  tipoMidiaLabel: string;
  mensagemUsuario: string;
  detalheMidia?: string;
  respostaBot: string[];
  moduloImpactado: ModuloDestaque;
  horario: string;
  impactoSaldo: number;
  novoLancamento?: {
    descricao: string;
    categoria: string;
    valor: number;
    tipo: 'despesa' | 'receita';
    data: string;
  };
  novaConta?: {
    titulo: string;
    vencimento: string;
    valor: number;
  };
  novoCompromisso?: {
    titulo: string;
    horario: string;
    recorrencia: string;
  };
  orcamentoAtualizado?: {
    categoria: string;
    usado: number;
    limite: number;
  };
}

export const CENARIOS_SIMULADOR: CenarioSimulador[] = [
  {
    id: 'texto',
    rotuloCurto: 'Texto',
    tipoMidiaLabel: 'Mensagem de texto',
    mensagemUsuario: 'Gastei 84,50 no mercado agora',
    respostaBot: [
      'Anotado na hora!',
      'Mercado — R$ 84,50 (Alimentação)',
      'Seu saldo e o orçamento de Alimentação já foram atualizados no painel.',
    ],
    moduloImpactado: 'extrato',
    horario: '14:12',
    impactoSaldo: -84.5,
    novoLancamento: {
      descricao: 'Mercado',
      categoria: 'Alimentação',
      valor: 84.5,
      tipo: 'despesa',
      data: 'Hoje, 14:12',
    },
    orcamentoAtualizado: {
      categoria: 'Alimentação',
      usado: 684.5,
      limite: 1000,
    },
  },
  {
    id: 'audio',
    rotuloCurto: 'Áudio',
    tipoMidiaLabel: 'Áudio transcrito pela IA (0:04)',
    mensagemUsuario: '“Paguei cento e oitenta reais da conta de luz hoje”',
    detalheMidia: 'Áudio 0:04 · transcrito automaticamente',
    respostaBot: [
      'Áudio entendido e lançado!',
      'Conta de luz — R$ 180,00 (Moradia) marcada como paga.',
      'Você economizou tempo e seu resumo mensal está em dia.',
    ],
    moduloImpactado: 'orcamento',
    horario: '14:15',
    impactoSaldo: -180,
    novoLancamento: {
      descricao: 'Conta de luz',
      categoria: 'Moradia',
      valor: 180,
      tipo: 'despesa',
      data: 'Hoje, 14:15',
    },
    orcamentoAtualizado: {
      categoria: 'Moradia',
      usado: 1580,
      limite: 1900,
    },
  },
  {
    id: 'foto',
    rotuloCurto: 'Foto do cupom',
    tipoMidiaLabel: 'Leitura de comprovante por IA',
    mensagemUsuario: 'Foto enviada: Cupom fiscal — Posto Shell',
    detalheMidia: 'Comprovante lido · R$ 150,00 · Transporte',
    respostaBot: [
      'Recibo lido com sucesso!',
      'Posto Shell — R$ 150,00 (Transporte)',
      'Se quiser corrigir valor ou categoria, basta me responder aqui.',
    ],
    moduloImpactado: 'extrato',
    horario: '14:18',
    impactoSaldo: -150,
    novoLancamento: {
      descricao: 'Posto Shell (cupom)',
      categoria: 'Transporte',
      valor: 150,
      tipo: 'despesa',
      data: 'Hoje, 14:18',
    },
    orcamentoAtualizado: {
      categoria: 'Transporte',
      usado: 470,
      limite: 650,
    },
  },
  {
    id: 'conta',
    rotuloCurto: 'Conta a pagar',
    tipoMidiaLabel: 'Alerta automático de vencimento',
    mensagemUsuario: 'Me lembra de pagar a internet de 119,90 dia 18',
    respostaBot: [
      'Conta cadastrada com lembrete ativo!',
      'Internet — R$ 119,90 · Vence dia 18.',
      'Vou te avisar no WhatsApp às 8h para você nunca pagar juros por esquecimento.',
    ],
    moduloImpactado: 'contas',
    horario: '14:21',
    impactoSaldo: 0,
    novaConta: {
      titulo: 'Internet fibra',
      vencimento: 'Vence dia 18 · Lembrete 08:00',
      valor: 119.9,
    },
  },
  {
    id: 'agenda',
    rotuloCurto: 'Agenda',
    tipoMidiaLabel: 'Compromisso com confirmação',
    mensagemUsuario: 'Agenda fisioterapia toda terça às 15h por 4 semanas',
    respostaBot: [
      'Prévia pronta antes de salvar (4 terças-feiras às 15:00):',
      '15/12, 22/12, 29/12 e 05/01 — Fisioterapia.',
      'Responda “confirmar” para gravar na sua agenda do WhatsApp e do painel.',
    ],
    moduloImpactado: 'agenda',
    horario: '14:24',
    impactoSaldo: 0,
    novoCompromisso: {
      titulo: 'Fisioterapia (série confirmável)',
      horario: 'Terças · 15:00',
      recorrencia: '4 datas validadas',
    },
  },
];

export interface CardProblemaSolucao {
  id: string;
  iconeProblema: 'clock' | 'shuffle' | 'calendar-off' | 'frown' | 'trending-down';
  iconeSolucao: 'zap' | 'check-circle' | 'bell' | 'target' | 'calendar-check';
  problemaTitulo: string;
  problemaDescricao: string;
  solucaoTitulo: string;
  solucaoDescricao: string;
}

export const PROBLEMAS_SOLUCOES: CardProblemaSolucao[] = [
  {
    id: 'esquecer-gastos',
    iconeProblema: 'clock',
    iconeSolucao: 'zap',
    problemaTitulo: 'Demora para anotar gastos',
    problemaDescricao:
      'Abrir planilha ou aplicativo cheio de campos na correria faz você deixar para depois e esquecer.',
    solucaoTitulo: 'Registro em segundos no WhatsApp',
    solucaoDescricao:
      'Mande um texto, um áudio de 4 segundos ou a foto do cupom fiscal. A IA lança e categoriza na hora.',
  },
  {
    id: 'boletos-esquecidos',
    iconeProblema: 'shuffle',
    iconeSolucao: 'check-circle',
    problemaTitulo: 'Boleto vencido e multa',
    problemaDescricao:
      'Contas espalhadas no e-mail e no celular acabam passando do vencimento com juros evitáveis.',
    solucaoTitulo: 'Lembrete automático às 8h',
    solucaoDescricao:
      'O FINALZAP avisa suas contas a pagar direto no WhatsApp e você marca como paga com uma resposta.',
  },
  {
    id: 'agenda-espalhada',
    iconeProblema: 'calendar-off',
    iconeSolucao: 'calendar-check',
    problemaTitulo: 'Rotina e agenda desencontradas',
    problemaDescricao:
      'Finanças em um lugar, compromissos em outro e horários recorrentes anotados em recados soltos.',
    solucaoTitulo: 'Agenda integrada no mesmo chat',
    solucaoDescricao:
      'Agende, remarque ou cancele compromissos e recorrências com prévia confirmada no WhatsApp e no painel.',
  },
  {
    id: 'estouro-orcamento',
    iconeProblema: 'frown',
    iconeSolucao: 'target',
    problemaTitulo: 'Orçamento estourando sem aviso',
    problemaDescricao:
      'Você só descobre que gastou demais em mercado, delivery ou lazer quando a fatura já fechou.',
    solucaoTitulo: 'Limites claros e dicas reais',
    solucaoDescricao:
      'Acompanhe o consumo por categoria no painel e receba dicas de economia sobre seus gastos do mês.',
  },
  {
    id: 'sem-clareza-saldo',
    iconeProblema: 'trending-down',
    iconeSolucao: 'bell',
    problemaTitulo: 'Dinheiro sumindo no fim do mês',
    problemaDescricao:
      'Sem visão consolidada de entradas e saídas, fica impossível saber quanto realmente sobrou.',
    solucaoTitulo: 'Painel em tempo real e resumo',
    solucaoDescricao:
      'Pergunte “quanto gastei este mês?” no WhatsApp ou visualize saldo, fluxo de caixa e extrato ao vivo.',
  },
];

export const PASSOS_ATIVACAO = [
  {
    etapa: 'Passo 1',
    titulo: 'Garanta seu acesso na Hotmart',
    descricao:
      'Finalize a assinatura de R$ 24,90/mês no checkout seguro da Hotmart. Assim que o pagamento aprova, seu acesso é liberado automaticamente.',
  },
  {
    etapa: 'Passo 2',
    titulo: 'Vincule seu WhatsApp com um código',
    descricao:
      'Entre no painel com Google ou e-mail e envie seu código único (ex.: FZ-8A41C2B9) para o número do FINALZAP. Leva menos de 1 minuto.',
  },
  {
    etapa: 'Passo 3',
    titulo: 'Mande sua primeira mensagem e acompanhe',
    descricao:
      'Digite, grave um áudio ou fotografe um recibo. Tudo aparece imediatamente no seu painel web com saldo, contas, orçamentos e agenda.',
  },
];

export const ITENS_INCLUSOS_PLANO = [
  'Assistente de IA no WhatsApp 24h (texto, áudio e foto de recibo/comprovante)',
  'Registro, consulta, correção e exclusão de gastos e receitas em segundos',
  'Painel web completo em tempo real (celular e computador)',
  'Contas a pagar, lançamentos fixos e lembretes diários às 8h no WhatsApp',
  'Orçamentos por categoria com acompanhamento visual de consumo',
  'Dicas de economia geradas a partir dos seus gastos e limites reais',
  'Agenda inteligente de compromissos avulsos e recorrências semanais',
  'Cancelamento simples e sem fidelidade (pela Hotmart ou direto no WhatsApp)',
];

export const PERGUNTAS_FAQ = [
  {
    pergunta: 'Preciso instalar algum aplicativo novo no celular?',
    resposta:
      'Não. Você conversa com o FINALZAP no WhatsApp que já está instalado no seu celular. E quando quiser ver gráficos, extrato completo, orçamentos e agenda em tela maior, basta abrir o painel web pelo navegador.',
  },
  {
    pergunta: 'Ele entende mesmo áudio e foto de cupom fiscal ou comprovante?',
    resposta:
      'Sim. O FINALZAP transcreve mensagens de voz e analisa imagens de notas fiscais e comprovantes para extrair valor, descrição e categoria. Se precisar ajustar qualquer detalhe depois, basta pedir no próprio chat ou editar no painel.',
  },
  {
    pergunta: 'O que acontece se eu mandar uma recorrência na agenda?',
    resposta:
      'Antes de salvar vários compromissos repetidos, o FINALZAP valida as datas, monta uma prévia clara e pede sua confirmação no WhatsApp. Assim nada fica duplicado ou marcado no dia errado.',
  },
  {
    pergunta: 'O valor de R$ 24,90/mês inclui tudo mesmo ou tem plano mais caro?',
    resposta:
      'Inclui tudo. Não existe plano básico limitado nem cobrança escondida para liberar áudio, foto de recibo, agenda ou painel web. É uma única assinatura mensal de R$ 24,90 na Hotmart.',
  },
  {
    pergunta: 'Como funciona a garantia de 7 dias e o cancelamento?',
    resposta:
      'A compra é processada pela Hotmart com garantia incondicional de 7 dias. Além disso, não há fidelidade nem multa: você pode cancelar sua renovação quando quiser pela Hotmart ou solicitando direto pelo WhatsApp, mantendo acesso até o fim do período já pago.',
  },
  {
    pergunta: 'Serve tanto para finanças pessoais quanto para quem trabalha por conta?',
    resposta:
      'Sim. Quem cuida das contas de casa usa para controlar mercado, boletos, orçamento mensal e compromissos da família. Autônomos e prestadores de serviço aproveitam a agilidade do áudio/foto na rua e a agenda integrada para não perder recebimentos nem horários.',
  },
  {
    pergunta: 'Meus dados financeiros ficam misturados com os de outras pessoas?',
    resposta:
      'Não. Cada conta é vinculada de forma exclusiva ao seu login e ao seu número de WhatsApp por um código individual, com isolamento de dados por usuário no banco de dados.',
  },
  {
    pergunta: 'Preciso informar minha senha bancária para usar o FINALZAP?',
    resposta:
      'Não. O FINALZAP nunca pede senha de banco nem acesso para movimentar sua conta. Você registra seus gastos e receitas por texto, áudio ou foto de comprovante no WhatsApp, com total controle no painel web.',
  },
];
