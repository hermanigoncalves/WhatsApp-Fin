import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  detectarConflitos,
  extrairErroConflito,
  formatarDataHoraSP,
  montarIntervaloSP,
  temTermino,
} from '../frontend/src/features/agenda/regras.ts';
import type { Compromisso } from '../frontend/src/features/agenda/tipos.ts';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lerJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(raiz, rel), 'utf8'));

type DbClient = {
  exec: (sql: string) => Promise<unknown>;
  query: <T = Record<string, unknown>>(sql: string) => Promise<{ rows: T[] }>;
};

let PGliteCtor: (new () => DbClient) | null = null;
try {
  const mod = await import('@electric-sql/pglite');
  PGliteCtor = mod.PGlite as unknown as new () => DbClient;
} catch {
  PGliteCtor = null;
}

const migDir = path.join(raiz, 'supabase/migrations');
const cadeia = [
  '20261116000001_tabelas_pt.sql',
  '20261116000002_funcoes_pt.sql',
  '20261116000003_hotmart.sql',
  '20261117000001_seguranca_rls.sql',
  '20261118000001_n8n_no_supabase.sql',
  '20261118000002_correcoes_qa.sql',
  '20261118000003_credenciais_servico.sql',
  '20261118000004_entradas_dashboard_admin.sql',
  '20261118000005_taxas_hotmart_custos_usd.sql',
  '20261118000006_resumo_admin_periodo.sql',
  '20261118000007_handle_new_user_definer.sql',
  '20261119000001_endurece_funcoes_indices.sql',
  '20261119000002_chave_conta_do_dono.sql',
  '20261119000003_vinculo_whatsapp.sql',
  '20261119000004_contas_idempotency.sql',
  '20261119000005_recorrentes_idempotency.sql',
  '20261123000001_compromissos.sql',
  '20261125000001_credenciais_waha.sql',
  '20261125000002_hardening_producao.sql',
  '20261125000003_waha_webhook_url_banco.sql',
  '20261128000001_realtime_usuario.sql',
  '20261203000001_compromissos_sem_termino.sql',
  '20261207000001_compromissos_conflito_definitivo.sql',
];

function alcancaveis(connections: Record<string, { main?: Array<Array<{ node: string }>> }>, origem: string): Set<string> {
  const visitados = new Set<string>();
  const fila = [origem];
  while (fila.length) {
    const atual = fila.shift()!;
    if (visitados.has(atual)) continue;
    visitados.add(atual);
    for (const ramo of connections[atual]?.main ?? []) {
      for (const destino of ramo) fila.push(destino.node);
    }
  }
  return visitados;
}

describe('Regras puras e fluxos n8n da Agenda', () => {
  it('[R-001] gerenciar_agenda fica ligado ao Assistente FINALZAP apenas após Assinatura ativa', () => {
    const wf = lerJson('n8n/finalzap-supabase.json');
    const tool = wf.nodes.find((n: { name: string }) => n.name === 'gerenciar_agenda');
    assert.ok(tool, 'nó gerenciar_agenda ausente');
    assert.equal(tool.type, '@n8n/n8n-nodes-langchain.toolWorkflow');
    assert.equal(wf.connections.gerenciar_agenda?.ai_tool?.[0]?.[0]?.node, 'Assistente FINALZAP');

    const ramoAtivo = wf.connections['Assinatura ativa?']?.main?.[0]?.[0]?.node;
    const ramoInativo = wf.connections['Assinatura ativa?']?.main?.[1]?.[0]?.node;
    assert.ok(ramoAtivo && ramoInativo);
    assert.equal(alcancaveis(wf.connections, ramoAtivo).has('Assistente FINALZAP'), true);
    assert.equal(alcancaveis(wf.connections, ramoInativo).has('Assistente FINALZAP'), false);
  });

  it('[R-002] telefone e filtros vêm sempre do webhook, nunca de $fromAI', () => {
    const mainWf = lerJson('n8n/finalzap-supabase.json');
    const agendaWf = lerJson('n8n/finalzap-agente-agenda.json');

    const toolMain = mainWf.nodes.find((n: { name: string }) => n.name === 'gerenciar_agenda');
    const inputs = toolMain.parameters.workflowInputs.value;
    assert.match(inputs.telefone, /\$\('Normalizar mensagem'\)/);
    assert.match(inputs.telefone_alt, /\$\('Normalizar mensagem'\)/);
    assert.doesNotMatch(inputs.telefone, /\$fromAI/);
    assert.doesNotMatch(inputs.telefone_alt, /\$fromAI/);

    const toolsAgenda = agendaWf.nodes.filter((n: { type: string }) => n.type === 'n8n-nodes-base.supabaseTool');
    assert.equal(toolsAgenda.length, 5);
    for (const t of toolsAgenda) {
      const serializado = JSON.stringify(t.parameters);
      assert.match(serializado, /\$\('Quando chamado pelo FINALZAP'\)/, t.name);
      const campoTel = t.parameters.fieldsUi?.fieldValues?.find((f: { fieldId: string }) => f.fieldId === 'telefone');
      if (campoTel) assert.doesNotMatch(campoTel.fieldValue, /\$fromAI/, t.name);
    }
  });

  it('[R-003] Assistente FINALZAP integra registrar_movimentacao e gerenciar_agenda no mesmo número', () => {
    const wf = lerJson('n8n/finalzap-supabase.json');
    const assistente = wf.nodes.find((n: { name: string }) => n.name === 'Assistente FINALZAP');
    assert.equal(wf.connections.registrar_movimentacao?.ai_tool?.[0]?.[0]?.node, 'Assistente FINALZAP');
    assert.equal(wf.connections.gerenciar_agenda?.ai_tool?.[0]?.[0]?.node, 'Assistente FINALZAP');
    assert.match(assistente.parameters.options.systemMessage, /gerenciar_agenda/);
  });

  it('[R-004] montarIntervaloSP usa America/Sao_Paulo, respeita término informado e sem término grava inicio + 1 minuto', () => {
    const comTermino = montarIntervaloSP('2026-12-10', '15:00', '16:30');
    assert.deepEqual(comTermino, { inicio: '2026-12-10T15:00:00-03:00', fim: '2026-12-10T16:30:00-03:00' });
    assert.equal(temTermino(comTermino), true);
    assert.equal(temTermino(montarIntervaloSP('2026-12-10', '15:00', '')), false);
    assert.throws(() => montarIntervaloSP('2026-12-10', '15:00', '14:00'));
    assert.throws(() => montarIntervaloSP('2026-12-10', '15:00', '15:00'));

    const noite = montarIntervaloSP('2026-12-10', '22:30');
    assert.deepEqual(noite, {
      inicio: '2026-12-10T22:30:00-03:00',
      fim: '2026-12-10T22:31:00-03:00',
    });

    const virada = montarIntervaloSP('2026-12-10', '23:59');
    assert.deepEqual(virada, {
      inicio: '2026-12-10T23:59:00-03:00',
      fim: '2026-12-11T00:00:00-03:00',
    });

    const logoApos = montarIntervaloSP('2026-12-10', '22:31');
    assert.equal(detectarConflitos({ ...logoApos }, [{ ...noite, id: 'x', status: 'agendado' } as Compromisso]).length, 0);
    assert.equal(detectarConflitos({ ...noite }, [{ ...noite, id: 'x', status: 'agendado' } as Compromisso]).length, 1);

    assert.deepEqual(formatarDataHoraSP('2026-12-10T22:30:00-03:00'), {
      data: '10/12/2026',
      hora: '22:30',
      dataISO: '2026-12-10',
    });

    assert.throws(() => montarIntervaloSP('2026-12-10', '25:00'));
    assert.throws(() => montarIntervaloSP('2026-02-30', '15:00'));
  });

  it('[R-005] detectarConflitos bloqueia sobreposição e ignora adjacentes, cancelados e o próprio id', () => {
    const base: Compromisso[] = [
      {
        id: 'c1',
        telefone: '5511987654321',
        titulo: 'Dentista',
        descricao: null,
        local: null,
        inicio: '2026-12-10T14:00:00-03:00',
        fim: '2026-12-10T15:00:00-03:00',
        status: 'agendado',
        permitir_conflito: false,
        fonte: 'whatsapp',
        created_at: '2026-11-23T10:00:00Z',
        updated_at: '2026-11-23T10:00:00Z',
      },
      {
        id: 'c2',
        telefone: '5511987654321',
        titulo: 'Cancelado',
        descricao: null,
        local: null,
        inicio: '2026-12-10T15:00:00-03:00',
        fim: '2026-12-10T16:00:00-03:00',
        status: 'cancelado',
        permitir_conflito: false,
        fonte: 'painel',
        created_at: '2026-11-23T10:00:00Z',
        updated_at: '2026-11-23T10:00:00Z',
      },
    ];

    assert.equal(detectarConflitos({ inicio: '2026-12-10T14:30:00-03:00', fim: '2026-12-10T15:30:00-03:00' }, base).length, 1);
    assert.equal(detectarConflitos({ inicio: '2026-12-10T15:00:00-03:00', fim: '2026-12-10T16:00:00-03:00' }, base).length, 0);
    assert.equal(detectarConflitos({ id: 'c1', inicio: '2026-12-10T14:30:00-03:00', fim: '2026-12-10T15:30:00-03:00' }, base).length, 0);
    assert.equal(
      extrairErroConflito(new Error('CONFLITO_HORARIO: Já existe compromisso neste horário: Dentista (10/12/2026 14:00-15:00).')),
      'Já existe compromisso neste horário: Dentista (10/12/2026 14:00-15:00).',
    );
  });

  it('[R-006] remarcar e cancelar exigem id, filtro do próprio telefone, status agendado, fuso -03:00 e bloqueio de permitir_conflito', () => {
    const mainWf = lerJson('n8n/finalzap-supabase.json');
    const agendaWf = lerJson('n8n/finalzap-agente-agenda.json');
    const agente = agendaWf.nodes.find((n: { name: string }) => n.name === 'Agente de Agenda');
    assert.match(agente.parameters.options.systemMessage, /consultar_compromissos/);

    const gerenciarAgenda = mainWf.nodes.find((n: { name: string }) => n.name === 'gerenciar_agenda');
    assert.equal(gerenciarAgenda.parameters.workflowInputs.value.confirmar_conflito, '={{ false }}');

    for (const nome of ['remarcar_compromisso', 'cancelar_compromisso']) {
      const no = agendaWf.nodes.find((n: { name: string }) => n.name === nome);
      assert.ok(no, nome);
      const filtro = no.parameters.filterString as string;
      assert.match(filtro, /id=eq\./, nome);
      assert.match(filtro, /titulo=eq\./, nome);
      assert.match(JSON.stringify(no.parameters.filterStringParameters), /titulo_original/, nome);
      assert.doesNotMatch(filtro, /encodeURIComponent/, nome);
      assert.match(filtro, /telefone=in\.\(/, nome);
      assert.match(filtro, /status=eq\.agendado/, nome);
    }

    for (const nome of ['agendar_compromisso', 'remarcar_compromisso']) {
      const no = agendaWf.nodes.find((n: { name: string }) => n.name === nome);
      const campos = no.parameters.fieldsUi.fieldValues as Array<{ fieldId: string; fieldValue: string }>;
      const permitir = campos.find((f) => f.fieldId === 'permitir_conflito');
      const inicio = campos.find((f) => f.fieldId === 'inicio');
      const fim = campos.find((f) => f.fieldId === 'fim');
      assert.equal(permitir?.fieldValue, '={{ false }}', nome);
      assert.match(inicio?.fieldValue ?? '', /-03:00/, nome);
      assert.match(fim?.fieldValue ?? '', /-03:00/, nome);
    }
  });

  it('[R-007] áudio segue o mesmo fluxo do texto e agendamento envia idempotency_key wa:<msg>', () => {
    const mainWf = lerJson('n8n/finalzap-supabase.json');
    const agendaWf = lerJson('n8n/finalzap-agente-agenda.json');
    assert.ok(alcancaveis(mainWf.connections, 'Transcrever áudio').has('Assistente FINALZAP'));

    const criar = agendaWf.nodes.find((n: { name: string }) => n.name === 'agendar_compromisso');
    const idem = criar.parameters.fieldsUi.fieldValues.find((f: { fieldId: string }) => f.fieldId === 'idempotency_key');
    assert.ok(idem);
    assert.match(idem.fieldValue, /wa:/);
    assert.match(idem.fieldValue, /message_id/);
  });

});

describe('Banco de dados e RLS de compromissos (PGlite)', { skip: !PGliteCtor && 'pglite não instalado' }, () => {
  let db: DbClient;
  const q = async <T = Record<string, unknown>>(sql: string) => (await db.query<T>(sql)).rows;
  const T_A_13 = '5511987654321';
  const T_A_12 = '551187654321';
  const T_B = '5511911112222';
  const UID_A = '11111111-1111-1111-1111-111111111111';
  const UID_B = '22222222-2222-2222-2222-222222222222';

  before(async () => {
    db = new PGliteCtor!();
    await db.exec(`
      create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
      create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
      grant usage on schema public, auth to anon, authenticated, service_role;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
      alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
      create publication supabase_realtime;`);
    for (const f of cadeia) {
      await db.exec(fs.readFileSync(path.join(migDir, f), 'utf8'));
    }
    await db.exec(`
      insert into auth.users(id, email) values ('${UID_A}', 'a@t.local'), ('${UID_B}', 'b@t.local');
      insert into public.perfis(auth_id, telefone, nome) values ('${UID_A}', '${T_A_13}', 'Ana'), ('${UID_B}', '${T_B}', 'Beto');
      insert into public.assinaturas(telefone, nome, email, status, data_vencimento)
      values ('${T_A_13}', 'Ana', 'a@t.local', 'Ativo', now() + interval '30 days');
    `);
  });

  it('[R-002] [R-003] canoniza telefone no INSERT, não cria linhas financeiras e isola por RLS', async () => {
    await db.exec('reset role');
    await db.exec(`
      insert into public.compromissos(telefone, titulo, inicio, fim, fonte)
      values ('${T_A_12}', 'Dentista', '2026-12-10T14:00:00-03:00', '2026-12-10T15:00:00-03:00', 'whatsapp');
    `);
    const rows = await q<{ telefone: string }>(`select telefone from public.compromissos where titulo='Dentista'`);
    assert.equal(rows[0]?.telefone, T_A_13);
    assert.equal((await q<{ n: number }>(`select count(*)::int n from public.movimentacoes`))[0]?.n, 0);
    assert.equal((await q<{ n: number }>(`select count(*)::int n from public.contas_a_pagar`))[0]?.n, 0);

    await db.exec(`set role authenticated; set request.jwt.claim.sub='${UID_B}'`);
    assert.equal((await q<{ n: number }>(`select count(*)::int n from public.compromissos`))[0]?.n, 0);
    await assert.rejects(
      () => db.exec(`insert into public.compromissos(telefone, titulo, inicio, fim, fonte) values ('${T_A_13}', 'Invasão', '2026-12-11T10:00:00-03:00', '2026-12-11T11:00:00-03:00', 'painel')`),
      /row-level security/,
    );

    await db.exec(`set request.jwt.claim.sub='${UID_A}'`);
    assert.equal((await q<{ n: number }>(`select count(*)::int n from public.compromissos`))[0]?.n, 1);

    await db.exec('reset role; set role anon');
    await assert.rejects(() => q(`select * from public.compromissos`), /permission denied/);
    await db.exec('reset role');
  });

  it('[R-004] [R-005] banco bloqueia fim <= inicio e conflito (inclusive com permitir_conflito=true sem autorização), aceita adjacente e exceção controlada no banco', async () => {
    await db.exec('reset role');
    await assert.rejects(
      () => db.exec(`insert into public.compromissos(telefone, titulo, inicio, fim) values ('${T_A_13}', 'Inválido', '2026-12-10T15:00:00-03:00', '2026-12-10T15:00:00-03:00')`),
      /compromissos_fim_maior_inicio/,
    );

    await assert.rejects(
      () => db.exec(`insert into public.compromissos(telefone, titulo, inicio, fim) values ('${T_A_12}', 'Choque', '2026-12-10T14:30:00-03:00', '2026-12-10T15:30:00-03:00')`),
      /CONFLITO_HORARIO/,
    );

    await db.exec(`insert into public.compromissos(telefone, titulo, inicio, fim) values ('${T_A_13}', 'Adjacente', '2026-12-10T15:00:00-03:00', '2026-12-10T16:00:00-03:00')`);

    const dentista = (await q<{ id: string }>(`select id from public.compromissos where titulo='Dentista'`))[0]!;
    await db.exec(`update public.compromissos set inicio='2026-12-10T14:15:00-03:00', fim='2026-12-10T14:45:00-03:00' where id='${dentista.id}'`);

    const adjAntes = (await q<{ inicio: string; fim: string }>(`select inicio::text, fim::text from public.compromissos where titulo='Adjacente'`))[0]!;
    await assert.rejects(
      () => db.exec(`update public.compromissos set inicio='2026-12-10T14:15:00-03:00', fim='2026-12-10T15:15:00-03:00', permitir_conflito=false where titulo='Adjacente'`),
      /CONFLITO_HORARIO/,
    );
    const adjDepois = (await q<{ inicio: string; fim: string }>(`select inicio::text, fim::text from public.compromissos where titulo='Adjacente'`))[0]!;
    assert.deepEqual(adjDepois, adjAntes);

    // Mesmo enviando permitir_conflito=true, authenticated e service_role não conseguem furar o bloqueio
    await assert.rejects(
      () => db.exec(`insert into public.compromissos(telefone, titulo, inicio, fim, permitir_conflito) values ('${T_A_13}', 'Bypass Negado', '2026-12-10T14:20:00-03:00', '2026-12-10T14:50:00-03:00', true)`),
      /CONFLITO_HORARIO/,
    );

    await db.exec(`set role service_role`);
    await assert.rejects(
      () => db.exec(`insert into public.compromissos(telefone, titulo, inicio, fim, permitir_conflito) values ('${T_A_13}', 'Bypass Service Negado', '2026-12-10T14:20:00-03:00', '2026-12-10T14:50:00-03:00', true)`),
      /CONFLITO_HORARIO/,
    );
    await db.exec('reset role');

    // Somente com autorização controlada no banco (GUC + role privilegiada) a exceção é aceita
    await db.exec(`
      begin;
      set local app.autorizar_conflito_agenda = 'AUTORIZADO';
      insert into public.compromissos(telefone, titulo, inicio, fim, permitir_conflito)
      values ('${T_A_13}', 'Confirmado', '2026-12-10T14:20:00-03:00', '2026-12-10T14:50:00-03:00', true);
      commit;
    `);
    await db.exec(`update public.compromissos set status='cancelado' where titulo='Confirmado'`);
  });

  it('[R-006] [R-007] usuário B não altera nem cancela compromisso de A e idempotency_key bloqueia duplicação no WhatsApp', async () => {
    await db.exec('reset role');
    const alvo = (await q<{ id: string }>(`select id from public.compromissos where titulo='Dentista'`))[0]!;

    await db.exec(`set role authenticated; set request.jwt.claim.sub='${UID_B}'`);
    const upd = await q(`update public.compromissos set status='cancelado' where id='${alvo.id}' returning id`);
    assert.equal(upd.length, 0);

    await db.exec('reset role');
    await db.exec(`
      insert into public.compromissos(telefone, titulo, inicio, fim, fonte, idempotency_key)
      values ('${T_B}', 'Call', '2026-12-12T09:00:00-03:00', '2026-12-12T10:00:00-03:00', 'whatsapp', 'wa:wamid-1:abc');
    `);
    await assert.rejects(
      () => db.exec(`
        insert into public.compromissos(telefone, titulo, inicio, fim, fonte, idempotency_key)
        values ('${T_B}', 'Call', '2026-12-12T11:00:00-03:00', '2026-12-12T12:00:00-03:00', 'whatsapp', 'wa:wamid-1:abc');
      `),
      /duplicate key/,
    );

    await db.exec(`
      insert into public.compromissos(telefone, titulo, inicio, fim, fonte, idempotency_key)
      values
        ('${T_B}', 'Painel 1', '2026-12-13T09:00:00-03:00', '2026-12-13T10:00:00-03:00', 'painel', null),
        ('${T_B}', 'Painel 2', '2026-12-13T10:00:00-03:00', '2026-12-13T11:00:00-03:00', 'painel', null);
    `);
  });

  it('[R-004] migração encurta só os agendados com 60 min deduzidos, mantém término informado e reativa o gatilho de conflito', async () => {
    await db.exec('reset role');
    await db.exec(`insert into public.compromissos(telefone, titulo, inicio, fim) values ('${T_B}', 'Antigo', '2026-12-20T09:00:00-03:00', '2026-12-20T10:00:00-03:00')`);
    await db.exec(`insert into public.compromissos(telefone, titulo, inicio, fim) values ('${T_B}', 'Com término', '2026-12-21T15:00:00-03:00', '2026-12-21T16:30:00-03:00')`);
    await db.exec(fs.readFileSync(path.join(migDir, '20261203000001_compromissos_sem_termino.sql'), 'utf8'));
    const duracao = async (titulo: string) =>
      (await q<{ min: number }>(`select extract(epoch from fim - inicio)::int / 60 as min from public.compromissos where titulo='${titulo}'`))[0]?.min;
    assert.equal(await duracao('Antigo'), 1);
    assert.equal(await duracao('Com término'), 90);
    await db.exec(`insert into public.compromissos(telefone, titulo, inicio, fim) values ('${T_B}', 'Logo após', '2026-12-20T09:30:00-03:00', '2026-12-20T09:31:00-03:00')`);
    await assert.rejects(
      () => db.exec(`insert into public.compromissos(telefone, titulo, inicio, fim) values ('${T_B}', 'Mesmo início', '2026-12-20T09:00:00-03:00', '2026-12-20T09:01:00-03:00')`),
      /CONFLITO_HORARIO/,
    );
  });

  it('[DSEC-04] assinatura Inativo bloqueia leitura e escrita em compromissos via RLS', async () => {
    await db.exec('reset role');
    await db.exec(`update public.assinaturas set status='Inativo' where telefone='${T_A_13}'`);
    try {
      await db.exec(`set role authenticated; set request.jwt.claim.sub='${UID_A}'`);
      assert.equal((await q<{ n: number }>(`select count(*)::int n from public.compromissos`))[0]?.n, 0);
      await assert.rejects(
        () => db.exec(`insert into public.compromissos(telefone, titulo, inicio, fim, fonte) values ('${T_A_13}', 'Bloqueado', '2026-12-14T10:00:00-03:00', '2026-12-14T11:00:00-03:00', 'painel')`),
        /row-level security/,
      );
      const upd = await q(`update public.compromissos set status='cancelado' where telefone='${T_A_13}' returning id`);
      assert.equal(upd.length, 0);
    } finally {
      await db.exec('reset role');
      await db.exec(`update public.assinaturas set status='Ativo' where telefone='${T_A_13}'`);
    }
  });

  it('[R-004] [R-005] [R-006] executa os 10 cenários obrigatórios de conflito, reagendamento, fuso e concorrência', async () => {
    await db.exec('reset role');
    const TEL_CASE = '5511977776959';
    const TEL_CASE_12 = '551177776959';
    const TEL_OUTRO = '5511966661700';

    // Setup dos casos em 08/12/2026: Juliana 16:00-17:00 e Paula 17:00-18:00
    const juliana = (await q<{ id: string }>(`
      insert into public.compromissos(telefone, titulo, inicio, fim, fonte)
      values ('${TEL_CASE}', 'Escova para Juliana', '2026-12-08T16:00:00-03:00', '2026-12-08T17:00:00-03:00', 'whatsapp')
      returning id
    `))[0]!;
    const paula = (await q<{ id: string }>(`
      insert into public.compromissos(telefone, titulo, inicio, fim, fonte)
      values ('${TEL_CASE}', 'Fazer as unhas para Paula', '2026-12-08T17:00:00-03:00', '2026-12-08T18:00:00-03:00', 'whatsapp')
      returning id
    `))[0]!;

    // TESTE 3: Remarcar Paula para o mesmo horário 17:00-18:00 não gera auto-conflito
    const t3 = await q<{ inicio: string; fim: string }>(`
      update public.compromissos
         set inicio = '2026-12-08T17:00:00-03:00', fim = '2026-12-08T18:00:00-03:00'
       where id = '${paula.id}'
      returning inicio::text, fim::text
    `);
    assert.equal(t3.length, 1);

    // TESTE 2: Remarcar Paula para 16:30-17:30 deve ser BLOQUEADO (conflita com Juliana 16:00-17:00) e preservar Paula
    await assert.rejects(
      () => db.exec(`
        update public.compromissos
           set inicio = '2026-12-08T16:30:00-03:00', fim = '2026-12-08T17:30:00-03:00'
         where id = '${paula.id}'
      `),
      /CONFLITO_HORARIO.*Escova para Juliana/,
    );
    const paulaPosErro = (await q<{ ini_sp: string; fim_sp: string }>(`
      select to_char(timezone('America/Sao_Paulo', inicio), 'HH24:MI') as ini_sp,
             to_char(timezone('America/Sao_Paulo', fim), 'HH24:MI') as fim_sp
        from public.compromissos where id = '${paula.id}'
    `))[0]!;
    assert.deepEqual(paulaPosErro, { ini_sp: '17:00', fim_sp: '18:00' });

    // TESTE 1: Remarcar Paula de 17:00-18:00 para 18:30-19:30 deve ser PERMITIDO
    const t1 = await q<{ ini_sp: string; fim_sp: string }>(`
      update public.compromissos
         set inicio = '2026-12-08T18:30:00-03:00', fim = '2026-12-08T19:30:00-03:00'
       where id = '${paula.id}'
      returning to_char(timezone('America/Sao_Paulo', inicio), 'HH24:MI') as ini_sp,
                to_char(timezone('America/Sao_Paulo', fim), 'HH24:MI') as fim_sp
    `);
    assert.deepEqual(t1[0], { ini_sp: '18:30', fim_sp: '19:30' });

    // TESTE 10: Atualizar compromisso sem alterar horário não gera conflito consigo mesmo
    const t10 = await q<{ local: string }>(`
      update public.compromissos
         set local = 'Salão Centro'
       where id = '${juliana.id}'
      returning local
    `);
    assert.equal(t10[0]?.local, 'Salão Centro');

    // TESTE 4 e 5: 14:00-15:00 + adjacente 15:00-16:00 (permitido) + sobreposto 14:30-15:30 (bloqueado)
    await db.exec(`
      insert into public.compromissos(telefone, titulo, inicio, fim)
      values ('${TEL_CASE}', 'Base 14h', '2026-12-09T14:00:00-03:00', '2026-12-09T15:00:00-03:00');
      insert into public.compromissos(telefone, titulo, inicio, fim)
      values ('${TEL_CASE}', 'Adjacente 15h', '2026-12-09T15:00:00-03:00', '2026-12-09T16:00:00-03:00');
    `);
    await assert.rejects(
      () => db.exec(`
        insert into public.compromissos(telefone, titulo, inicio, fim)
        values ('${TEL_CASE}', 'Sobreposto 14h30', '2026-12-09T14:30:00-03:00', '2026-12-09T15:30:00-03:00')
      `),
      /CONFLITO_HORARIO.*Base 14h/,
    );

    // TESTE 6: Compromisso cancelado (e concluído) 14:00-15:00 não bloqueia novo 14:30-15:30
    await db.exec(`
      insert into public.compromissos(telefone, titulo, inicio, fim, status)
      values
        ('${TEL_CASE}', 'Cancelado 14h', '2026-12-10T14:00:00-03:00', '2026-12-10T15:00:00-03:00', 'cancelado'),
        ('${TEL_CASE}', 'Concluido 14h', '2026-12-10T14:00:00-03:00', '2026-12-10T15:00:00-03:00', 'concluido');
      insert into public.compromissos(telefone, titulo, inicio, fim)
      values ('${TEL_CASE}', 'Livre 14h30', '2026-12-10T14:30:00-03:00', '2026-12-10T15:30:00-03:00');
    `);

    // TESTE 7: Compromisso sem término às 14:00 (14:00-14:01) permite 14:01 e bloqueia 14:00 sem expor 14:01
    await db.exec(`
      insert into public.compromissos(telefone, titulo, inicio, fim)
      values
        ('${TEL_CASE}', 'Sem Termino 14h', '2026-12-11T14:00:00-03:00', '2026-12-11T14:01:00-03:00'),
        ('${TEL_CASE}', 'Logo Depois 14h01', '2026-12-11T14:01:00-03:00', '2026-12-11T14:02:00-03:00');
    `);
    await assert.rejects(
      () => db.exec(`
        insert into public.compromissos(telefone, titulo, inicio, fim)
        values ('${TEL_CASE}', 'Choque 14h', '2026-12-11T14:00:00-03:00', '2026-12-11T14:01:00-03:00')
      `),
      (err: Error) => /CONFLITO_HORARIO.*Sem Termino 14h/.test(err.message) && !/14:01/.test(err.message),
    );

    // TESTE 8: Dois usuários diferentes no mesmo horário não se bloqueiam
    await db.exec(`
      insert into public.compromissos(telefone, titulo, inicio, fim)
      values ('${TEL_OUTRO}', 'Outro Usuario 16h', '2026-12-08T16:00:00-03:00', '2026-12-08T17:00:00-03:00')
    `);

    // TESTE 9: Duas tentativas para o mesmo horário/usuário (mesmo com telefone 12 vs 13 dígitos) — apenas uma conclui
    const r9 = await Promise.allSettled([
      db.exec(`insert into public.compromissos(telefone, titulo, inicio, fim) values ('${TEL_CASE}', 'Corrida A', '2026-12-12T10:00:00-03:00', '2026-12-12T11:00:00-03:00')`),
      db.exec(`insert into public.compromissos(telefone, titulo, inicio, fim) values ('${TEL_CASE_12}', 'Corrida B', '2026-12-12T10:00:00-03:00', '2026-12-12T11:00:00-03:00')`),
    ]);
    assert.equal(r9.filter((x) => x.status === 'fulfilled').length, 1);
    assert.equal(r9.filter((x) => x.status === 'rejected').length, 1);
    const totalCorrida = (await q<{ n: number }>(`select count(*)::int as n from public.compromissos where telefone='${TEL_CASE}' and inicio='2026-12-12T10:00:00-03:00'`))[0]!;
    assert.equal(totalCorrida.n, 1);
  });
});
