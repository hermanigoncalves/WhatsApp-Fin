import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const migDir = path.join(raiz, 'supabase/migrations');
const lerJson = (rel: string) => JSON.parse(fs.readFileSync(path.join(raiz, rel), 'utf8'));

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

describe('Faixa de Teste — Fluxo completo pelo WhatsApp (Contrato n8n + Banco Real)', () => {
  it('[R-001] [R-002] [R-003] [R-007] fluxos n8n garantem trava de assinatura, telefone do webhook e idempotência', () => {
    const mainWf = lerJson('n8n/finalzap-supabase.json');
    const agendaWf = lerJson('n8n/finalzap-agente-agenda.json');

    assert.equal(mainWf.connections['Assinatura ativa?']?.main?.[0]?.[0]?.node !== undefined, true);
    assert.equal(mainWf.connections.registrar_movimentacao?.ai_tool?.[0]?.[0]?.node, 'Assistente FINALZAP');
    assert.equal(mainWf.connections.gerenciar_agenda?.ai_tool?.[0]?.[0]?.node, 'Assistente FINALZAP');

    for (const nome of ['agendar_compromisso', 'remarcar_compromisso']) {
      const no = agendaWf.nodes.find((n: { name: string }) => n.name === nome);
      assert.ok(no, nome);
      const campo = no.parameters.fieldsUi.fieldValues.find((f: { fieldId: string }) => f.fieldId === 'permitir_conflito');
      assert.ok(campo);
      assert.equal(campo.fieldValue, '={{ false }}');
    }
  });
});

describe(
  'Faixa de Teste — Fluxo completo pelo WhatsApp (Ponta a Ponta no Banco PGlite)',
  { skip: !PGliteCtor && 'pglite não instalado' },
  () => {
    let db: DbClient;
    const q = async <T = Record<string, unknown>>(sql: string) => (await db.query<T>(sql)).rows;

    const TEL_A_12 = '551187654321';
    const TEL_A_13 = '5511987654321';
    const TEL_B_13 = '5511911112222';
    const UID_A = 'aaaa1111-1111-1111-1111-111111111111';
    const UID_B = 'bbbb2222-2222-2222-2222-222222222222';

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
        insert into auth.users(id, email) values ('${UID_A}', 'ana@finalzap.test'), ('${UID_B}', 'beto@finalzap.test');
        insert into public.perfis(auth_id, telefone, nome) values ('${UID_A}', '${TEL_A_13}', 'Ana'), ('${UID_B}', '${TEL_B_13}', 'Beto');
        insert into public.assinaturas(telefone, nome, email, status, data_vencimento)
        values
          ('${TEL_A_13}', 'Ana', 'ana@finalzap.test', 'Ativo', now() + interval '30 days'),
          ('${TEL_B_13}', 'Beto', 'beto@finalzap.test', 'Inativo', now() - interval '1 day');
      `);
    });

    it('[R-001] [R-002] valida assinatura ativa no WhatsApp e bloqueia usuário inativo', async () => {
      await db.exec('reset role');
      const ativaA = (await q<{ ok: boolean }>(`select public.verificar_assinatura_ativa('${TEL_A_12}') as ok`))[0]?.ok;
      const ativaB = (await q<{ ok: boolean }>(`select public.verificar_assinatura_ativa('${TEL_B_13}') as ok`))[0]?.ok;
      assert.equal(ativaA, true);
      assert.equal(ativaB, false);
    });

    it('[R-003] [R-007] fluxo financeiro via WhatsApp grava receita/despesa com idempotência e reflete no front via RLS', async () => {
      await db.exec('reset role');
      const r1 = (
        await q<{ res: { success: boolean } }>(
          `select public.registrar_movimentacao(
            p_telefone := '${TEL_A_12}',
            p_tipo := 'despesa',
            p_valor := 45.90,
            p_categoria := 'Alimentação',
            p_descricao := 'Padaria WhatsApp',
            p_idempotency_key := 'wa:msg-fin-1',
            p_fonte := 'whatsapp'
          ) as res`,
        )
      )[0]?.res;
      assert.equal(r1?.success, true);

      await q(
        `select public.registrar_movimentacao(
          p_telefone := '${TEL_A_12}',
          p_tipo := 'despesa',
          p_valor := 45.90,
          p_categoria := 'Alimentação',
          p_descricao := 'Padaria WhatsApp',
          p_idempotency_key := 'wa:msg-fin-1',
          p_fonte := 'whatsapp'
        ) as res`,
      );

      await q(
        `select public.registrar_movimentacao(
          p_telefone := '${TEL_A_13}',
          p_tipo := 'receita',
          p_valor := 1200.00,
          p_categoria := 'Freelance',
          p_descricao := 'Projeto WhatsApp',
          p_idempotency_key := 'wa:msg-fin-2',
          p_fonte := 'whatsapp'
        ) as res`,
      );

      await db.exec(`set role authenticated; set request.jwt.claim.sub='${UID_A}'`);
      const movs = await q<{ descricao: string; valor: string; fonte: string }>(
        `select descricao, valor::text, fonte from public.movimentacoes order by created_at asc`,
      );
      assert.equal(movs.length, 2);
      assert.equal(movs[0]?.fonte, 'whatsapp');
      assert.equal(movs[0]?.descricao, 'Padaria WhatsApp');

      await db.exec(`set request.jwt.claim.sub='${UID_B}'`);
      const movsB = await q(`select id from public.movimentacoes`);
      assert.equal(movsB.length, 0);
      await db.exec('reset role');
    });

    it('[R-004] [R-005] [R-006] fluxo de agenda via WhatsApp: cria, bloqueia remarcação com conflito, aceita adjacente, cancela e reflete no front', async () => {
      await db.exec('reset role');

      await db.exec(`
        insert into public.compromissos(telefone, titulo, inicio, fim, fonte, idempotency_key)
        values
          ('${TEL_A_12}', 'Escova com Juliana', '2026-12-15T14:00:00-03:00', '2026-12-15T15:00:00-03:00', 'whatsapp', 'wa:msg-ag-1:j'),
          ('${TEL_A_13}', 'Unhas com Fernanda', '2026-12-15T15:30:00-03:00', '2026-12-15T16:30:00-03:00', 'whatsapp', 'wa:msg-ag-2:f'),
          ('${TEL_A_13}', 'Lembrete sem término', '2026-12-15T18:00:00-03:00', '2026-12-15T18:01:00-03:00', 'whatsapp', 'wa:msg-ag-3:l');
      `);

      // Remarcação de Fernanda para 14:15–15:15 deve ser recusada (conflita com Juliana 14:00–15:00) e manter 15:30–16:30
      const antes = (
        await q<{ inicio: string; fim: string }>(
          `select inicio::text, fim::text from public.compromissos where titulo='Unhas com Fernanda'`,
        )
      )[0]!;
      await assert.rejects(
        () =>
          db.exec(`
            update public.compromissos
               set inicio='2026-12-15T14:15:00-03:00', fim='2026-12-15T15:15:00-03:00', permitir_conflito=false
             where titulo='Unhas com Fernanda' and telefone='${TEL_A_13}' and status='agendado'
          `),
        /CONFLITO_HORARIO/,
      );
      const depoisRecusa = (
        await q<{ inicio: string; fim: string }>(
          `select inicio::text, fim::text from public.compromissos where titulo='Unhas com Fernanda'`,
        )
      )[0]!;
      assert.deepEqual(depoisRecusa, antes);

      // Remarcação adjacente (15:00–16:00) deve ser aceita
      await db.exec(`
        update public.compromissos
           set inicio='2026-12-15T15:00:00-03:00', fim='2026-12-15T16:00:00-03:00', permitir_conflito=false
         where titulo='Unhas com Fernanda' and telefone='${TEL_A_13}' and status='agendado'
      `);

      // Cancelar Juliana libera 14:00–15:00 para outro compromisso
      await db.exec(`
        update public.compromissos
           set status='cancelado'
         where titulo='Escova com Juliana' and telefone='${TEL_A_13}' and status='agendado'
      `);
      await db.exec(`
        insert into public.compromissos(telefone, titulo, inicio, fim, fonte, idempotency_key)
        values ('${TEL_A_13}', 'Novo horário 14h15', '2026-12-15T14:15:00-03:00', '2026-12-15T15:00:00-03:00', 'whatsapp', 'wa:msg-ag-4:n')
      `);

      // Front (usuário autenticado A) enxerga apenas os compromissos do próprio dono e sem cruzar para financeiro
      await db.exec(`set role authenticated; set request.jwt.claim.sub='${UID_A}'`);
      const ativosA = await q<{ titulo: string }>(
        `select titulo from public.compromissos where status='agendado' order by inicio asc`,
      );
      assert.deepEqual(
        ativosA.map((r) => r.titulo),
        ['Novo horário 14h15', 'Unhas com Fernanda', 'Lembrete sem término'],
      );
      const movsA = await q<{ n: number }>(`select count(*)::int as n from public.movimentacoes`);
      assert.equal(movsA[0]?.n, 2);

      // Usuário B não consegue alterar nem visualizar compromissos de A
      await db.exec(`set request.jwt.claim.sub='${UID_B}'`);
      const visivelB = await q(`select id from public.compromissos`);
      assert.equal(visivelB.length, 0);
      await db.exec('reset role');
    });
  },
);
