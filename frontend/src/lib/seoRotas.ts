import { HOTMART_CHECKOUT_URL, PERGUNTAS_FAQ } from '../components/landing/dadosLanding';
import { GUIAS_SEO, type GuiaSeo } from '../content/guiasSeo';
import { OG_IMAGE_URL, SITE_URL, type SeoConfig } from './seo';

export const SEO_LANDING: SeoConfig = {
  title: 'FINALZAP — Controle Financeiro e Agenda no WhatsApp com IA',
  description:
    'Controle gastos, receitas, contas a pagar e agenda direto no WhatsApp por texto, áudio ou foto do cupom. Painel em tempo real por R$ 24,90/mês.',
  canonicalPath: '/',
  ogType: 'website',
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: 'FINALZAP by Sueli’s',
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/finalzap-symbol.svg`,
        description:
          'Assistente financeiro e agenda inteligente pelo WhatsApp com painel web em tempo real.',
      },
      {
        '@type': 'WebSite',
        name: 'FINALZAP',
        url: `${SITE_URL}/`,
        inLanguage: 'pt-BR',
      },
      {
        '@type': 'SoftwareApplication',
        name: 'FINALZAP by Sueli’s',
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Web, WhatsApp',
        inLanguage: 'pt-BR',
        image: OG_IMAGE_URL,
        description:
          'Assistente financeiro com IA no WhatsApp que registra gastos e receitas por texto, áudio ou foto de comprovante, envia lembretes diários de contas a pagar às 8h, acompanha orçamentos, organiza agenda de compromissos e sincroniza tudo com um painel web em tempo real.',
        offers: {
          '@type': 'Offer',
          price: '24.90',
          priceCurrency: 'BRL',
          availability: 'https://schema.org/InStock',
          url: HOTMART_CHECKOUT_URL,
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: PERGUNTAS_FAQ.map((item) => ({
          '@type': 'Question',
          name: item.pergunta,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.resposta,
          },
        })),
      },
    ],
  },
};

export const SEO_GUIAS_INDEX: SeoConfig = {
  title: 'Guias de Controle Financeiro e Agenda no WhatsApp | FINALZAP',
  description:
    'Aprenda na prática como controlar gastos pelo WhatsApp, organizar finanças sem planilhas, evitar boletos atrasados e usar IA no dia a dia.',
  canonicalPath: '/guias',
  ogType: 'website',
  jsonLd: {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: 'Guias práticos de controle financeiro e agenda no WhatsApp',
        description:
          'Biblioteca educativa do FINALZAP sobre controle financeiro pessoal, lembretes de contas a pagar, IA para finanças e agenda pelo WhatsApp.',
        url: `${SITE_URL}/guias`,
        inLanguage: 'pt-BR',
        image: OG_IMAGE_URL,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Início', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Guias', item: `${SITE_URL}/guias` },
        ],
      },
      {
        '@type': 'ItemList',
        itemListElement: GUIAS_SEO.map((guia, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: guia.titulo,
          url: `${SITE_URL}/guias/${guia.slug}`,
        })),
      },
    ],
  },
};

export function gerarSeoGuia(guia: GuiaSeo): SeoConfig {
  const urlGuia = `${SITE_URL}/guias/${guia.slug}`;
  return {
    title: guia.metaTitle,
    description: guia.metaDescription,
    canonicalPath: `/guias/${guia.slug}`,
    ogType: 'article',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Article',
          headline: guia.titulo,
          description: guia.metaDescription,
          datePublished: guia.dataPublicacao,
          dateModified: guia.dataPublicacao,
          inLanguage: 'pt-BR',
          mainEntityOfPage: urlGuia,
          image: OG_IMAGE_URL,
          author: {
            '@type': 'Organization',
            name: 'FINALZAP by Sueli’s',
            url: `${SITE_URL}/`,
          },
          publisher: {
            '@type': 'Organization',
            name: 'FINALZAP by Sueli’s',
            url: `${SITE_URL}/`,
            logo: {
              '@type': 'ImageObject',
              url: `${SITE_URL}/finalzap-symbol.svg`,
            },
          },
        },
        {
          '@type': 'HowTo',
          name: guia.titulo,
          description: guia.resumoDireto,
          inLanguage: 'pt-BR',
          step: guia.passosHowTo.map((passo, idx) => ({
            '@type': 'HowToStep',
            position: idx + 1,
            name: passo.titulo,
            text: passo.descricao,
          })),
        },
        {
          '@type': 'FAQPage',
          mainEntity: guia.faq.map((item) => ({
            '@type': 'Question',
            name: item.pergunta,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.resposta,
            },
          })),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Início', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Guias', item: `${SITE_URL}/guias` },
            { '@type': 'ListItem', position: 3, name: guia.tituloCurto, item: urlGuia },
          ],
        },
      ],
    },
  };
}

export const SEO_PRIVACIDADE: SeoConfig = {
  title: 'Política de Privacidade e LGPD | FINALZAP',
  description:
    'Entenda como o FINALZAP trata dados de conta, mensagens financeiras no WhatsApp, isolamento por usuário, cookies e direitos previstos na LGPD.',
  canonicalPath: '/privacidade',
  ogType: 'website',
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Política de Privacidade e LGPD — FINALZAP',
    url: `${SITE_URL}/privacidade`,
    inLanguage: 'pt-BR',
  },
};

export const SEO_TERMOS: SeoConfig = {
  title: 'Termos de Uso | FINALZAP',
  description:
    'Condições de uso da plataforma FINALZAP, assinatura mensal via Hotmart, garantia de 7 dias, cancelamento sem fidelidade e responsabilidades.',
  canonicalPath: '/termos',
  ogType: 'website',
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Termos de Uso — FINALZAP',
    url: `${SITE_URL}/termos`,
    inLanguage: 'pt-BR',
  },
};

export const SEO_NOT_FOUND: SeoConfig = {
  title: 'Página não encontrada | FINALZAP',
  description: 'O endereço acessado não foi encontrado no FINALZAP.',
  canonicalPath: '/404',
  robots: 'noindex, nofollow',
};

export const SEO_LOGIN: SeoConfig = {
  title: 'Área do Assinante | FINALZAP',
  description: 'Acesse o painel financeiro e a agenda do FINALZAP.',
  canonicalPath: '/login',
  robots: 'noindex, nofollow',
};
