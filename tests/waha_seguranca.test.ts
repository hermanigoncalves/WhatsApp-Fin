import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { linhaEvento } from '../lib/hotmart/linhas.ts';

type N8nNode = {
  name: string;
  type: string;
  onError?: string;
  parameters: Record<string, unknown>;
  credentials?: Record<string, unknown>;
};

type N8nWorkflow = {
  nodes: N8nNode[];
  connections: Record<string, { main?: Array<Array<{ node: string; type: string; index: number }>> }>;
};

const RAIZ = resolve(import.meta.dirname, '..');
const lerTexto = (rel: string) => readFileSync(resolve(RAIZ, rel), 'utf8');
const lerJson = <T = unknown>(rel: string): T => JSON.parse(lerTexto(rel)) as T;

const dateTimeStub = {
  now: () => {
    const inst = {
      setZone: () => inst,
      setLocale: () => inst,
      toFormat: (fmt: string) => (fmt === 'yyyy-MM-dd' ? '2026-11-25' : fmt === 'yyyy-MM' ? '2026-11' : '2026-11-25T10:00:00-03:00'),
    };
    return inst;
  },
};

describe('🔒 Segurança WAHA, n8n e sanitização de payload Hotmart', () => {
  it('fluxos WAHA (finalzap-waha.json, finalzap-supabase.json e finalzap-supabase-PRONTO.json) são idênticos', () => {
    const waha = lerTexto('n8n/finalzap-waha.json');
    const supa = lerTexto('n8n/finalzap-supabase.json');
    const pronto = lerTexto('n8n/finalzap-supabase-PRONTO.json');
    assert.strictEqual(waha, supa);
    assert.strictEqual(waha, pronto);
  });

  it('fluxos WAHA não contêm nós Meta whatsApp/whatsAppTrigger e arquivos legados foram removidos', () => {
    for (const arquivo of [
      'n8n/finalzap-waha.json',
      'n8n/finalzap-supabase.json',
      'n8n/finalzap-supabase-PRONTO.json',
    ]) {
      const wf = lerJson<N8nWorkflow>(arquivo);
      const nosMeta = wf.nodes.filter((n) => /whatsApp/i.test(n.type));
      assert.deepStrictEqual(nosMeta, [], `Nós Meta encontrados em ${arquivo}`);
    }

    for (const ausente of [
      'api/whatsapp/meta.ts',
      'api/whatsapp/metricas.ts',
      'supabase/conferir_simone.sql',
      'conferir_simone.sql',
      'supabase/criar_assinatura_simone.sql',
      'criar_assinatura_simone.sql',
      'n8n/whatsapp-fin-ai-agent.json',
      'whatsapp-fin-ai-agent.json',
      'n8n/whatsapp-fin-alertas.json',
      'whatsapp-fin-alertas.json',
    ]) {
      assert.strictEqual(existsSync(resolve(RAIZ, ausente)), false, `${ausente} não deve existir`);
    }
  });

  it('nó "Mensagem no WhatsApp" exige autenticação headerAuth com credencial httpHeaderAuth', () => {
    const wf = lerJson<N8nWorkflow>('n8n/finalzap-waha.json');
    const webhook = wf.nodes.find((n) => n.name === 'Mensagem no WhatsApp');
    assert.ok(webhook, 'Nó Mensagem no WhatsApp deve existir');
    assert.strictEqual(webhook.parameters.authentication, 'headerAuth');
    assert.ok(webhook.credentials?.httpHeaderAuth, 'Credencial httpHeaderAuth obrigatória');
  });

  it('nó "Normalizar mensagem" usa /\\D/g, normaliza BR 12/13 dígitos e rejeita estrangeiro 11 dígitos e @lid sem alt', () => {
    const wf = lerJson<N8nWorkflow>('n8n/finalzap-waha.json');
    const normalizar = wf.nodes.find((n) => n.name === 'Normalizar mensagem');
    assert.ok(normalizar, 'Nó Normalizar mensagem deve existir');

    const jsCode = String(normalizar.parameters.jsCode ?? '');
    assert.match(jsCode, /\/\\D\/g/);

    const executar = new Function('$input', 'DateTime', jsCode) as (
      input: { first: () => { json: unknown } },
      dt: typeof dateTimeStub
    ) => Array<{ json: Record<string, unknown> }>;

    const rodar = (payload: Record<string, unknown>) =>
      executar({ first: () => ({ json: { body: { payload } } }) }, dateTimeStub);

    const br12 = rodar({ id: 'm1', from: '551188887777@c.us', body: 'oi' });
    assert.strictEqual(br12.length, 1);
    assert.strictEqual(br12[0].json.telefone, '5511988887777');
    assert.strictEqual(br12[0].json.telefone_alt, '551188887777');

    const br13 = rodar({ id: 'm2', from: '5511988887777@c.us', body: 'oi' });
    assert.strictEqual(br13.length, 1);
    assert.strictEqual(br13[0].json.telefone, '5511988887777');
    assert.strictEqual(br13[0].json.telefone_alt, '551188887777');

    const estrangeiro11 = rodar({ id: 'm3', from: '13105551234@c.us', body: 'hi' });
    assert.deepStrictEqual(estrangeiro11, []);

    const lidSemAlt = rodar({ id: 'm4', from: '987654321@lid', body: 'oi' });
    assert.deepStrictEqual(lidSemAlt, []);

    const lidComAlt = rodar({
      id: 'm5',
      from: '987654321@lid',
      body: 'oi',
      _data: { key: { remoteJidAlt: '5511988887777@s.whatsapp.net' } },
    });
    assert.strictEqual(lidComAlt.length, 1);
    assert.strictEqual(lidComAlt[0].json.telefone, '5511988887777');

    // Payload real WAHA/2026.10.1 (engine GOWS) com SenderAlt + sufixo :23 e áudio PTT
    const gowsLid = rodar({
      id: 'false_133110096236612@lid_3EB0B0089BA9DE4E42F0BE',
      from: '133110096236612@lid',
      hasMedia: true,
      media: { url: 'http://localhost:3000/api/files/FinalZap/AUDIO1.oga?token=abc', mimetype: 'audio/ogg; codecs=opus' },
      _data: { Info: { SenderAlt: '553384282601:23@s.whatsapp.net', MediaType: 'ptt' } },
    });
    assert.strictEqual(gowsLid.length, 1);
    assert.strictEqual(gowsLid[0].json.telefone, '5533984282601');
    assert.strictEqual(gowsLid[0].json.telefone_alt, '553384282601');
    assert.strictEqual(gowsLid[0].json.chat_id, '553384282601@c.us');
    assert.strictEqual(gowsLid[0].json.tipo, 'audio');
    assert.strictEqual(
      gowsLid[0].json.audio_url,
      'https://finalzap-waha.w2n09k.easypanel.host/api/files/FinalZap/AUDIO1.oga?token=abc',
    );

    // @s.whatsapp.net direto e áudio sem media.url nunca entra como tipo 'audio'
    const sWhatsappNet = rodar({ id: 'm7', from: '5511988887777@s.whatsapp.net', body: 'oi' });
    assert.strictEqual(sWhatsappNet.length, 1);
    assert.strictEqual(sWhatsappNet[0].json.chat_id, '5511988887777@c.us');

    const audioSemUrl = rodar({
      id: 'm8',
      from: '5511988887777@c.us',
      hasMedia: true,
      media: { mimetype: 'audio/ogg' },
    });
    assert.strictEqual(audioSemUrl.length, 1);
    assert.strictEqual(audioSemUrl[0].json.tipo, 'outro');
    assert.strictEqual(audioSemUrl[0].json.audio_url, null);
  });

  it('portão inicial aceita @c.us, @s.whatsapp.net e @lid, bloqueia IsGroup e converte LID ao normalizar', () => {
    const wf = lerJson<N8nWorkflow>('n8n/finalzap-waha.json');
    const gate = wf.nodes.find((n) => n.name === 'É mensagem de usuário?');
    assert.ok(gate);
    const exprRaw = String((gate.parameters.conditions as { conditions: Array<{ leftValue: string }> }).conditions[0].leftValue);
    const expr = exprRaw.trim().replace(/^=\{\{\s*/, '').replace(/\s*\}\}$/, '');
    const fn = new Function('$json', `return (${expr});`) as (j: unknown) => string;

    assert.strictEqual(fn({ body: { event: 'message', payload: { id: '1', fromMe: false, from: '55119@c.us' } } }), '1');
    assert.strictEqual(fn({ body: { event: 'message', payload: { id: '2', fromMe: false, from: '55119@s.whatsapp.net' } } }), '2');
    assert.strictEqual(fn({ body: { event: 'message', payload: { id: '3', fromMe: false, from: '123@lid' } } }), '3');
    assert.strictEqual(
      fn({ body: { event: 'message', payload: { id: '4', fromMe: false, from: '123@c.us', _data: { Info: { IsGroup: true } } } } }),
      '',
    );

    // LID vira telefone dentro do Normalizar mensagem, sem IF nem chamada extra ao WAHA
    assert.strictEqual(wf.connections['É mensagem de usuário?']?.main?.[0]?.[0]?.node, 'Normalizar mensagem');
    assert.ok(!wf.nodes.some((n) => n.name === 'É mensagem de LID?' || n.name === 'Resolver LID no WAHA'));
  });

  it('fluxo usa HTTP Request nativo (sem community node WAHA), loop anti-ban nos lembretes e $1 em atualizar_orcamento', () => {
    const wf = lerJson<N8nWorkflow>('n8n/finalzap-waha.json');
    const lembretes = lerJson<N8nWorkflow>('n8n/finalzap-lembretes.json');
    for (const f of [wf, lembretes]) assert.deepStrictEqual(f.nodes.filter((n) => /n8n-nodes-waha/i.test(n.type)), []);
    // Lembrete diário mora só no fluxo próprio: no principal sairia em dobro.
    assert.ok(!wf.nodes.some((n) => n.type === 'n8n-nodes-base.scheduleTrigger' || /lembrete/i.test(n.name)));

    assert.strictEqual(lembretes.connections['Contas a lembrar']?.main?.[0]?.[0]?.node, 'Compromissos de hoje');
    assert.strictEqual(lembretes.connections['Compromissos de hoje']?.main?.[0]?.[0]?.node, 'Assinaturas ativas');
    assert.strictEqual(lembretes.connections['Enviar lembrete no WhatsApp']?.main?.[0]?.[0]?.node, 'Marcar lembrete enviado');
    assert.strictEqual(lembretes.connections['Marcar lembrete enviado']?.main?.[0]?.[0]?.node, 'Calcular pausa anti-ban');
    assert.strictEqual(lembretes.connections['Registrar falha do lembrete']?.main?.[0]?.[0]?.node, 'Processar lembretes');
    for (const n of ['Marcar lembrete enviado', 'Registrar falha do lembrete'])
      assert.match(String(lembretes.nodes.find((x) => x.name === n)?.parameters.url), /rpc\/registrar_lembrete_do_dia$/);
    // Aviso 1h antes: o banco reivindica (marca antes de enviar), então execuções sobrepostas não repetem.
    const cadeia1h = ['A cada 10 minutos', 'Compromissos da próxima hora', 'Montar aviso 1h', 'Processar avisos 1h'];
    cadeia1h.slice(0, -1).forEach((n, i) => assert.strictEqual(lembretes.connections[n]?.main?.[0]?.[0]?.node, cadeia1h[i + 1]));
    assert.match(String(lembretes.nodes.find((x) => x.name === 'Compromissos da próxima hora')?.parameters.url), /rpc\/reivindicar_avisos_1h$/);
    assert.strictEqual(lembretes.connections['Processar avisos 1h']?.main?.[1]?.[0]?.node, 'Verificar WhatsApp do aviso 1h');
    assert.deepStrictEqual(lembretes.connections['Enviar aviso 1h no WhatsApp']?.main?.map((o) => o[0].node), ['Registrar aviso 1h enviado', 'Registrar falha do aviso 1h']);
    assert.strictEqual(lembretes.connections['Aguardar aviso 1h']?.main?.[0]?.[0]?.node, 'Processar avisos 1h');
    assert.strictEqual(lembretes.connections['Montar lembretes']?.main?.[0]?.[0]?.node, 'Processar lembretes');
    assert.strictEqual(lembretes.connections['Processar lembretes']?.main?.[1]?.[0]?.node, 'Verificar WhatsApp do lembrete');
    assert.strictEqual(lembretes.connections['Verificar WhatsApp do lembrete']?.main?.[0]?.[0]?.node, 'Número tem WhatsApp?');
    assert.strictEqual(lembretes.connections['Número tem WhatsApp?']?.main?.[0]?.[0]?.node, 'Enviar lembrete no WhatsApp');
    assert.strictEqual(lembretes.connections['Número tem WhatsApp?']?.main?.[1]?.[0]?.node, 'Registrar falha do lembrete');
    assert.strictEqual(lembretes.connections['Calcular pausa anti-ban']?.main?.[0]?.[0]?.node, 'Aguardar cadência');
    assert.strictEqual(lembretes.connections['Aguardar cadência']?.main?.[0]?.[0]?.node, 'Processar lembretes');

    const updOrc = wf.nodes.find((n) => n.name === 'atualizar_orcamento');
    assert.ok(updOrc);
    assert.match(String(updOrc.parameters.filterString), /categoria=eq\.\$1/);
    assert.doesNotMatch(String(updOrc.parameters.filterString), /encodeURIComponent/);
    const params = updOrc.parameters.filterStringParameters as { values?: Array<{ value: string }> } | undefined;
    assert.strictEqual(params?.values?.length, 3);
    assert.match(params?.values?.[1]?.value ?? '', /Normalizar mensagem/);
    assert.match(params?.values?.[2]?.value ?? '', /Normalizar mensagem/);
  });

  it('nó "Enviar lembrete no WhatsApp" usa onError continueErrorOutput e conecta em "Registrar falha do lembrete"', () => {
    const wf = lerJson<N8nWorkflow>('n8n/finalzap-lembretes.json');
    const enviar = wf.nodes.find((n) => n.name === 'Enviar lembrete no WhatsApp');
    assert.ok(enviar, 'Nó Enviar lembrete no WhatsApp deve existir');
    assert.strictEqual(enviar.onError, 'continueErrorOutput');

    const saidas = wf.connections['Enviar lembrete no WhatsApp']?.main ?? [];
    assert.ok(saidas.length >= 2, 'Deve possuir saída de sucesso e saída de erro');
    const destinosErro = saidas[1].map((c) => c.node);
    assert.ok(destinosErro.includes('Registrar falha do lembrete'));
  });

  it('finalzap-email-convite.json escapa HTML (&, <, >, ", \') e exige https:// em link', () => {
    const wf = lerJson<N8nWorkflow>('n8n/finalzap-email-convite.json');
    const webhook = wf.nodes.find((n) => n.name === 'Receber convite');
    assert.equal(webhook?.parameters.authentication, 'headerAuth', 'Segredo vem da credencial Header Auth, não de $env');
    assert.doesNotMatch(JSON.stringify(wf), /\$env/);
    const gate = wf.nodes.find((n) => n.name === 'Link é https?');
    assert.ok(gate, 'Nó Link é https? deve existir');
    const conditions = (gate.parameters.conditions as { conditions: Array<{ leftValue: string; rightValue: string; operator: { operation: string } }> }).conditions;
    const condHttps = conditions.find(
      (c) => c.leftValue.includes('body.link') && c.operator?.operation === 'startsWith' && c.rightValue === 'https://'
    );
    assert.ok(condHttps, 'Deve exigir https:// no link');

    const gmail = wf.nodes.find((n) => n.name === 'Enviar e-mail (Gmail)');
    assert.ok(gmail, 'Nó Enviar e-mail (Gmail) deve existir');
    const msg = String(gmail.parameters.message ?? '');
    for (const entidade of ['&amp;', '&lt;', '&gt;', '&quot;', '&#39;']) {
      assert.ok(msg.includes(entidade), `Template deve escapar para ${entidade}`);
    }
    assert.ok(msg.includes('.replace(/&/g'));
    assert.ok(msg.includes('.replace(/</g'));
    assert.ok(msg.includes('.replace(/>/g'));
    assert.ok(msg.includes('.replace(/"/g'));
    assert.ok(msg.includes(".replace(/'/g"));
  });

  it('linhaEvento não persiste document, checkout_phone ou address em texto claro', () => {
    const evento = { tipo: 'PURCHASE_APPROVED', transacao: 'HP999', assinanteCodigo: 'SUB999' };
    const payload = {
      email: 'comprador@dominio.com',
      buyer: {
        name: 'Maria Silva',
        email: 'comprador@dominio.com',
        document: '12345678901',
        documents: [{ value: '12345678901' }],
        checkout_phone: '11999990000',
        address: { street: 'Rua Secreta, 100', zipcode: '01000-000' },
      },
      data: {
        buyer: {
          name: 'Maria Silva',
          email: 'comprador@dominio.com',
          document: '12345678901',
          checkout_phone: '11999990000',
          address: { city: 'São Paulo' },
        },
        subscriber: {
          email: 'comprador@dominio.com',
          document: '99988877766',
          checkout_phone: '11988887777',
          address: { street: 'Av Paulista, 1' },
        },
      },
    };

    const linha = linhaEvento('chave-teste', evento, payload);
    const serializado = JSON.stringify(linha.payload);

    assert.doesNotMatch(serializado, /"document"/);
    assert.doesNotMatch(serializado, /"documents"/);
    assert.doesNotMatch(serializado, /"checkout_phone"/);
    assert.doesNotMatch(serializado, /"address"/);
    assert.doesNotMatch(serializado, /12345678901|99988877766|Rua Secreta|Av Paulista|11999990000|11988887777/);
    assert.doesNotMatch(serializado, /comprador@dominio\.com/);
    assert.match(serializado, /co\*\*\*@dominio\.com/);
  });

  it('dados do WAHA vêm exclusivamente do banco (credenciais_servico) sem formulário na tela', () => {
    const adminFront = lerTexto('frontend/src/pages/AssinaturasAdmin.tsx');
    assert.doesNotMatch(adminFront, /WAHA_URL|WAHA_API_KEY|WAHA_WEBHOOK_SECRET|wahaHook/);

    const apiWaha = lerTexto('api/admin/waha.ts');
    for (const chave of ['WAHA_URL', 'WAHA_API_KEY', 'WAHA_WEBHOOK_SECRET', 'WAHA_WEBHOOK_URL', 'WAHA_SESSION']) {
      assert.ok(apiWaha.includes(`lerCredencial(supabase, '${chave}')`), `api/admin/waha.ts deve ler ${chave} do banco`);
    }
    assert.ok(apiWaha.includes("'FinalZap'"), 'api/admin/waha.ts deve usar FinalZap como instância padrão');
    assert.match(apiWaha, /estadoAtual === 'FAILED'/);
    assert.match(apiWaha, /\/restart/);
    assert.match(adminFront, /=== 'STARTING'/);

    const wahaWf = lerTexto('n8n/finalzap-waha.json');
    assert.doesNotMatch(wahaWf, /session:\s*'default'/);
    assert.match(lerTexto('n8n/finalzap-lembretes.json'), /session:\s*'FinalZap'/);
  });
});
