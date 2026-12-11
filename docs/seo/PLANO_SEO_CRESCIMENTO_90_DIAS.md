# Plano de SEO Técnico, Conteúdo, Autoridade e Crescimento Orgânico (90 Dias) — FINALZAP

**Domínio analisado:** `https://finalzap.vercel.app/`  
**Data da auditoria e entrega:** 11 de dezembro de 2026  
**Produto:** FINALZAP by Sueli’s (`R$ 24,90/mês` na Hotmart, garantia de 7 dias, sem fidelidade)

> **Nota de transparência metodológica:** Nenhum volume de busca mensal, taxa de conversão futura ou garantia de posição nº 1 foi inventado neste documento. Indexação (o Google conhecer a URL), posicionamento (a posição no ranking para uma consulta), tráfego orgânico (cliques recebidos) e conversão (assinaturas confirmadas na Hotmart) são etapas distintas que dependem da execução contínua de autoridade e medição real no Google Search Console e GA4.

---

## 1. Diagnóstico Inicial (Linha de Base Antes das Otimizações)

### 1.1 Arquitetura e Indexação Observadas em 11/12/2026
- **Stack:** React 19 + Vite 7 + TypeScript + Tailwind CSS v4 + `@supabase/supabase-js` hospedado na Vercel (`WhatsApp-Fin/frontend`).
- **Indexação no Google (`site:finalzap.vercel.app`):** **0 páginas indexadas** encontradas na busca pública na data da auditoria.
- **Problemas técnicos críticos identificados antes das mudanças:**
  1. `sitemap.xml` apontava para placeholder fictício (`https://SEU-DOMINIO.com.br/`).
  2. `robots.txt` usava caminho relativo (`Sitemap: /sitemap.xml`) e não bloqueava `/login`.
  3. `vercel.json` reescrevia todas as rotas (`"/((?!api/).*)"`) para `/`, transformando URLs inexistentes em **Soft-404** (HTTP 200 servindo tela de login do `AuthGate`).
  4. `index.html` servia apenas `<div id="root"></div>` vazio (CSR puro); além disso, `main.tsx` carregava `App.tsx` dinamicamente e `App.tsx` importava `AuthGate` + `@supabase/supabase-js` na raiz, atrasando a primeira pintura e a renderização rastreável.
  5. `og:image` e `twitter:image` apontavam para `/og-finalzap.svg` relativo (WhatsApp, Facebook, LinkedIn e X não exibem `.svg` em previews sociais e exigem URL absoluta `https://...` em PNG/JPG/WebP).
  6. A hero anterior havia sido substituída por animação pesada dependente de `gsap` com `visibility: hidden` inicial no `<h1>`, `3600px` de scroll-jacking e ausência do simulador interativo `MesaVivaSimulador` na primeira dobra.
  7. Não havia páginas educativas dedicadas para capturar buscas informacionais e comerciais de cauda longa (existia apenas a `/`).
  8. Não havia marcação `canonical`, `WebSite`, nem consentimento LGPD para medição de funil até a Hotmart (`sck` / `src`).

### 1.2 Mapa de Concorrentes Diretos Identificados na SERP Brasileira
Pesquisas reais para *"controle financeiro pelo whatsapp ia assistente financeiro brasil"* e *"organizar gastos pelo whatsapp inteligencia artificial app brasil"* retornam:
- **Poupa.ai** (`poupa.ai`) — foco em registro por texto, áudio e foto com painel web.
- **ZapGastos** (`zapgastos.com`) — foco em despesas, faturas e painel visual.
- **Financinha** (`financinha.com.br`) — foco em IA no WhatsApp com integração Open Finance.
- **FinZap AI / FinWapp / Calculando Riquezas / Meu Planner Financeiro** — concorrentes diretos posicionados por conteúdo de blog e comparativos.
- **Risco de marca:** A consulta `"finalzap"` sem qualificadores frequentemente traz resultados de **FinZap** (`finzapai.com`) pela similaridade fonética. Diferencial defensável do **FINALZAP**: união de **finanças + agenda inteligente com prévia de recorrências + lembretes diários às 8h + preço único transparente de R$ 24,90/mês sem pedir senha bancária**.

---

## 2. Comparativo Antes vs. Depois (Executado no Repositório)

| Aspecto | Antes | Depois |
|---|---|---|
| **Renderização para Googlebot** | CSR puro (`<div id="root"></div>` vazio) | Pré-renderização estática (`vite build --ssr` + `prerender-seo.mjs`) gerando HTML completo para 10 URLs públicas + `404.html` |
| **Bundle público inicial** | `App.tsx` carregava `AuthGate` + Supabase no caminho crítico | `RotasPublicas.tsx` isolado; `AuthApp.tsx` (Supabase e painel) carregado apenas sob demanda em rotas privadas |
| **Hero e LCP** | GSAP + imagens externas + `visibility: hidden` | Hero em CSS puro com paleta verde-floresta/Gold original, H1 visível imediato, CTA dourado e `MesaVivaSimulador` ao vivo |
| **Páginas públicas indexáveis** | 1 URL (`/`) | 10 URLs indexáveis (`/`, `/guias`, 6 guias pilares em `/guias/<slug>`, `/privacidade`, `/termos`) |
| **Sitemap & Robots** | `SEU-DOMINIO.com.br` e `/sitemap.xml` relativo | `https://finalzap.vercel.app/sitemap.xml` absoluto com 10 URLs; `robots.txt` protegendo `/login`, `/dashboard/*`, `/admin`, `/api/` |
| **Tratamento de 404** | Catch-all servia `/` com HTTP 200 (Soft-404) | `vercel.json` com rewrite restrito às rotas autenticadas e `dist/404.html` com `noindex, nofollow` |
| **Open Graph Social** | `/og-finalzap.svg` relativo | `https://finalzap.vercel.app/og-finalzap.png` (`1200x630`, 49 KB) |
| **Acessibilidade (contraste)** | Balão do usuário em `#10A36A` com texto branco (~3,25:1) e `aria-controls` ausente nas abas | Texto `#062119` sobre `#10A36A` (~5,21:1 WCAG AA), `aria-controls` + `role="tabpanel"` no simulador |
| **Dados estruturados** | Apenas na raiz estática | JSON-LD dinâmico + pré-renderizado por rota (`Organization`, `WebSite`, `SoftwareApplication`, `CollectionPage`, `Article`, `HowTo`, `FAQPage`, `BreadcrumbList`) |
| **Rastreamento & LGPD** | Sem medição de cliques até Hotmart | `sck`/`src` automático nos links Hotmart + GA4/GTM condicional a consentimento explícito em `localStorage` |

---

## 3. Estratégia de Palavras-Chave (Sem Métricas Inventadas)

### Cluster 1 — Transacional / Alta Intenção Comercial (Landing `/`)
- **Primária:** controle financeiro pelo WhatsApp
- **Secundárias:** assistente financeiro pelo WhatsApp, assistente financeiro com IA, controle de gastos pelo WhatsApp, organizador financeiro pessoal

### Cluster 2 — Guias Educativos com Intenção Comercial (`/guias/<slug>`)
1. **`/guias/como-controlar-gastos-pelo-whatsapp`**  
   Foco: *como controlar gastos pelo WhatsApp*, *controlar despesas no WhatsApp*, *controle financeiro pelo WhatsApp*
2. **`/guias/como-organizar-financas-pessoais`**  
   Foco: *como organizar as finanças pessoais*, *organizador financeiro pessoal*, *controle de orçamento pessoal*
3. **`/guias/como-registrar-despesas-com-inteligencia-artificial`**  
   Foco: *inteligência artificial para finanças pessoais*, *assistente financeiro com IA*, *leitura de nota fiscal por IA*
4. **`/guias/como-evitar-esquecer-contas-a-pagar`**  
   Foco: *lembretes de contas a pagar*, *como evitar esquecer contas a pagar*, *organizar contas fixas mensais*
5. **`/guias/como-controlar-receitas-e-despesas-sem-planilhas`**  
   Foco: *como controlar receitas e despesas sem planilhas*, *controle financeiro sem planilha*, *substituir planilha de gastos*
6. **`/guias/como-organizar-compromissos-pelo-whatsapp`**  
   Foco: *agenda inteligente pelo WhatsApp*, *como organizar compromissos pelo WhatsApp*, *agenda no WhatsApp com IA*

### Cluster 3 — Defesa de Marca
- **Termos:** FINALZAP, FINALZAP by Sueli’s, FINALZAP WhatsApp, FINALZAP é seguro, FINALZAP preço

---

## 4. Configuração das Ferramentas Gratuitas do Google e Hotmart

### 4.1 Google Search Console (GSC)
1. Acesse [Google Search Console](https://search.google.com/search-console) e adicione a propriedade de **Prefixo de URL**: `https://finalzap.vercel.app/`.
2. **Verificação recomendada (sem alterar código-fonte se usar tag HTML ou arquivo):**
   - Método 1: Enviar o arquivo `google<codigo>.html` para `WhatsApp-Fin/frontend/public/` e publicar na Vercel; ou
   - Método 2: Usar a meta tag `<meta name="google-site-verification" content="..." />` no `index.html`.
3. Após verificar, acesse **Sitemaps** e envie: `https://finalzap.vercel.app/sitemap.xml`.
4. Use **Inspeção de URL** -> **Solicitar indexação** nesta ordem de prioridade:
   1. `https://finalzap.vercel.app/`
   2. `https://finalzap.vercel.app/guias`
   3. `https://finalzap.vercel.app/guias/como-controlar-gastos-pelo-whatsapp`
   4. `https://finalzap.vercel.app/guias/como-registrar-despesas-com-inteligencia-artificial`
   5. `https://finalzap.vercel.app/guias/como-evitar-esquecer-contas-a-pagar`
   6. `https://finalzap.vercel.app/guias/como-organizar-financas-pessoais`
   7. `https://finalzap.vercel.app/guias/como-controlar-receitas-e-despesas-sem-planilhas`
   8. `https://finalzap.vercel.app/guias/como-organizar-compromissos-pelo-whatsapp`

### 4.2 Google Analytics 4 (GA4) e Google Tag Manager (GTM) com LGPD
O código já está pronto em `frontend/src/lib/analytics.ts` e `BannerConsentimentoLgpd.tsx`, bloqueado até consentimento explícito do usuário:
- **Opção A (GTM):** Defina `VITE_GTM_ID=GTM-XXXXXXX` nas Environment Variables da Vercel (Production). No GTM, crie a tag `GA4 Configuration` e um acionador de evento personalizado `begin_checkout` capturando `origem_cta`, `currency` e `value`.
- **Opção B (GA4 direto):** Defina `VITE_GA4_ID=G-XXXXXXXXXX` na Vercel. Os eventos `begin_checkout` serão enviados com `anonymize_ip: true` e parâmetro `origem_cta` (`hero_primario`, `header`, `barra_mobile`, `oferta_card`, `guia_<slug>`, `fechamento`).
- **Acompanhamento de conversões confirmadas (Hotmart):**
  - Todos os links de checkout gerados por `montarLinkCheckout()` enviam `?sck=<origem_cta>` (e `&src=<utm_source>_<utm_campaign>` quando houver UTMs na URL).
  - Na Hotmart, consulte **Relatórios -> Vendas por Origem (SCK / SRC)** para cruzar diretamente quais páginas de SEO e botões geraram compras reais, além de configurar o **Pixel de Rastreamento (Google Analytics 4)** diretamente no painel do produto na Hotmart para fechar o funil `begin_checkout` -> `purchase`.

### 4.3 Validações Pós-Deploy (Gratuitas)
- **PageSpeed Insights:** testar `https://finalzap.vercel.app/` e `/guias/como-controlar-gastos-pelo-whatsapp` em Mobile e Desktop após o deploy. Metas-alvo: Performance ≥ 90, Accessibility ≥ 95, SEO ≥ 95, LCP ≤ 2,5s, INP ≤ 200ms, CLS ≤ 0,1.
- **Google Rich Results Test:** validar `https://finalzap.vercel.app/` (`SoftwareApplication`, `FAQPage`, `Organization`) e um artigo de guia (`Article`, `HowTo`, `FAQPage`, `BreadcrumbList`).

---

## 5. Autoridade, Backlinks Legítimos e Avaliação de Domínio Próprio

### 5.1 Avaliação de Domínio Próprio (`.com.br` ou `.com`)
- **Recomendação estratégica:** Adquirir **`finalzap.com.br`** (via Registro.br, custo anual baixo) ou domínio curto equivalente assim que viável.
- **Por quê:** Subdomínios gratuitos `.vercel.app` têm menor memorabilidade de marca, sofrem concorrência de confiança frente a domínios `.com.br` estabelecidos (`financinha.com.br`, `calculandoriquezas.com.br`) e acumulam autoridade em um domínio de terceiros.
- **Migração segura quando adquirir o domínio:** Configurar redirecionamento **301 permanente** de `https://finalzap.vercel.app/*` para `https://finalzap.com.br/*` e atualizar `SITE_URL`, `sitemap.xml`, `robots.txt` e `index.html` no mesmo deploy, registrando mudança de endereço no Google Search Console.

### 5.2 Estratégia Gratuita de Backlinks Legítimos e Presença Digital
1. **Perfis institucionais consistentes (`sameAs`):** Criar perfis oficiais com o nome exato **FINALZAP** e link para a URL canônica no YouTube (vídeos curtos demonstrando o áudio e leitura de cupom), Instagram, LinkedIn (página da empresa), TikTok e GitHub/Product Hunt (quando aplicável).
2. **Diretórios gratuitos de ferramentas e IA:** Submeter descrição original do FINALZAP em diretórios brasileiros e internacionais de SaaS e ferramentas de IA que aceitam listagem gratuita sem compra de links.
3. **Comunidades e conteúdo útil (sem spam):** Responder dúvidas genuínas sobre controle de gastos, organização de boletos e produtividade em fóruns, comentários educativos e grupos de autônomos/MEIs compartilhando os guias práticos apenas quando respondem diretamente à dúvida.
4. **Parcerias micro-locais e criadores de educação financeira:** Oferecer demonstração transparente para educadores financeiros, contadores de MEI e criadores de produtividade avaliarem o fluxo real de texto/áudio/cupom + lembrete às 8h.

---

## 6. Plano de Crescimento Orgânico de 90 Dias (12 Semanas)

### Mês 1 — Fundação Técnica, Indexação e Validação de Sinais (Semanas 1 a 4)
- **Semana 1 (Deploy + Indexação):** Publicar alterações na Vercel; validar HTTP 200 nas 10 URLs públicas e HTTP 404 real em URL inexistente; validar Rich Results Test e PageSpeed Insights; configurar GSC + enviar `sitemap.xml`; solicitar indexação manual das 8 URLs principais.
- **Semana 2 (Medição LGPD + Hotmart):** Configurar `VITE_GA4_ID` ou `VITE_GTM_ID` na Vercel; testar aceite/recusa no `BannerConsentimentoLgpd`; verificar disparo de `begin_checkout` com `origem_cta`; ativar GA4 no painel da Hotmart e validar relatório de `sck`.
- **Semana 3 (Ativos de Autoridade & Marca):** Gravar 2 vídeos curtos reais (30–45s) mostrando o envio de áudio + foto de cupom no WhatsApp atualizando o painel ao vivo; publicar no YouTube Shorts e Instagram com link para `/` e `/guias/como-controlar-gastos-pelo-whatsapp`.
- **Semana 4 (Auditoria de Cobertura GSC):** Verificar no Search Console quais URLs foram rastreadas vs. indexadas; corrigir eventuais avisos de cobertura; iniciar cadastros em diretórios gratuitos de ferramentas de produtividade/IA.

### Mês 2 — Expansão Semântica, Cauda Longa e Conversão (Semanas 5 a 8)
- **Semana 5 (Novo Conteúdo Cluster Autônomos):** Publicar guia dedicado para autônomos e prestadores de serviço (*"Como separar contas pessoais e recebimentos de autônomo no WhatsApp"*) com links internos para `/guias/como-controlar-receitas-e-despesas-sem-planilhas` e `/#oferta`.
- **Semana 6 (Novo Conteúdo Comparativo):** Publicar página comparativa honesta e verificável (*"Planilha vs. App Tradicional vs. Assistente no WhatsApp: qual você realmente mantém?"*) ligada ao `#comparativo` da home.
- **Semana 7 (Otimização de CTR no GSC):** Analisar as primeiras impressões no Search Console; identificar consultas com alta impressão e CTR baixo; refinar `metaTitle` e `metaDescription` dos guias com maior potencial de clique.
- **Semana 8 (Distribuição Orgânica e Parcerias):** Apresentar os guias educativos e vídeos demonstrativos a 5–10 criadores de finanças práticas/MEI para reviews orgânicos sem troca paga por link.

### Mês 3 — Consolidação de Ranqueamento, Domínio e Otimização de Funil (Semanas 9 a 12)
- **Semana 9 (Novo Conteúdo Casais/Família & Fatura):** Publicar guia prático sobre organização de contas da casa e boletos mensais com lembretes automáticos; reforçar links internos bidirecionais entre os 8+ artigos.
- **Semana 10 (Análise de Funil GA4 + Hotmart):** Cruzar quais páginas `/guias/*` geram mais eventos `begin_checkout` e vendas confirmadas via `sck`; reforçar CTAs contextuais nos artigos de maior intenção comercial.
- **Semana 11 (Avaliação de Domínio Próprio `.com.br`):** Avaliar aquisição e apontamento de `finalzap.com.br` (ou equivalente) com redirecionamento 301 preservando todos os slugs `/guias/*`.
- **Semana 12 (Revisão Trimestral de 90 Dias):** Consolidar KPIs reais (páginas indexadas, impressões, cliques orgânicos, CTR médio, posição média por cluster, cliques em assinatura e compras confirmadas) e definir o próximo ciclo editorial de 90 dias.

---

## 7. Pendências Externas que Dependem Exclusivamente do Responsável
1. **Google Search Console:** Verificar a propriedade `https://finalzap.vercel.app/` e enviar `https://finalzap.vercel.app/sitemap.xml`.
2. **Google Analytics 4 / Tag Manager:** Informar e cadastrar `VITE_GA4_ID` (`G-...`) ou `VITE_GTM_ID` (`GTM-...`) nas variáveis de ambiente da Vercel e configurar o Pixel/GA4 dentro do produto na Hotmart.
3. **Domínio Próprio (Recomendado):** Avaliar o registro de `finalzap.com.br` para fortalecer marca e autoridade de longo prazo.
4. **Perfis Sociais Oficiais:** Criar/vincular perfis oficiais da marca e gravar vídeos reais do produto em uso (não fabricados).
