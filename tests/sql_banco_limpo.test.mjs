// Roda a cadeia de migrações em português num Postgres de verdade (PGlite, em memória)
// e testa as RPCs e a RLS. Pula sozinho se @electric-sql/pglite não estiver instalado:
//   npm i --no-save @electric-sql/pglite && node --test tests/sql_banco_limpo.test.mjs
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../supabase/migrations');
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
  '20261128000002_perfis_cadastro_inicial.sql',
  '20261128000003_processar_recorrentes.sql',
  '20261128000004_contas_fixas_dia_1.sql',
  '20261129000001_lembrete_diario.sql',
  '20261129000002_aviso_compromisso_1h.sql',
  '20261130000001_contas_previstas.sql',
  '20261130000002_recorrente_whatsapp_idempotente.sql',
  '20261207000001_compromissos_conflito_definitivo.sql',
  '20261208000001_waha_event_dedup.sql',
  '20261209000001_atualizar_recorrente_whatsapp.sql',
  '20261209000002_waha_pedeai_credentials.sql',
  '20261210112419_backup_diario.sql',
];

let PGlite;
try {
  ({ PGlite } = await import('@electric-sql/pglite'));
} catch {
  /* sem pglite: testes pulados */
}

describe('Banco limpo: schema mestre + RPCs + RLS', { skip: !PGlite && 'pglite não instalado' }, () => {
  let db;
  const q = async (sql) => (await db.query(sql)).rows;
  // Literais inline: parâmetros sem tipo não resolvem funções sobrecarregáveis no PGlite.
  const lit = (v) =>
    v === null ? 'null' : Array.isArray(v) ? `array[${v.map(lit).join(',')}]::uuid[]`
    : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
  const rpc = async (fn, ...args) => (await q(`select public.${fn}(${args.map(lit).join(',')}) r`))[0].r;
  const T = '5511987654321';
  const T12 = '551187654321'; // mesmo celular sem o 9º dígito
  const A = '11111111-1111-1111-1111-111111111111';
  const B = '22222222-2222-2222-2222-222222222222';

  before(async () => {
    db = new PGlite();
    // Stubs do que o Supabase fornece.
    await db.exec(`
      create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
      create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
      grant usage on schema public, auth to anon, authenticated, service_role;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
      alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
      create publication supabase_realtime;`);
  });

  it('a cadeia roda sem erro e a nova migração pode rodar duas vezes seguidas', async () => {
    const idxHardening = cadeia.indexOf('20261125000002_hardening_producao.sql');
    const preHardening = cadeia.slice(0, idxHardening);
    const posHardening = cadeia.slice(idxHardening);
    for (let rodada = 0; rodada < 2; rodada++) {
      for (const f of preHardening) await db.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
    }
    for (const f of posHardening) await db.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
    await db.exec(fs.readFileSync(path.join(dir, posHardening.at(-1)), 'utf8'));
    const t = await q(`select count(*)::int c from pg_tables where schemaname='public'`);
    assert.equal(t[0].c, 16);
  });

  it('[R-009] [R-011] controle de backup é privado, único por dia e não aceita sucesso vazio', async () => {
    await db.exec('set role anon');
    await assert.rejects(q('select * from public.backup_execucoes'), /permission denied/);
    await db.exec('set role authenticated');
    await assert.rejects(q('select * from public.backup_execucoes'), /permission denied/);
    await db.exec('set role service_role');
    await q("insert into public.backup_execucoes(projeto,dia,status,lease_token) values ('xtpdfqvjffpukiwqciso','2026-12-10','executando',gen_random_uuid())");
    await q("insert into public.credenciais_servico(chave,valor) values('SUPABASE_BACKUP_TOKEN','enc:ficticio') on conflict(chave) do update set valor=excluded.valor");
    assert.equal((await q("select chave from public.credenciais_servico where chave='SUPABASE_BACKUP_TOKEN'"))[0].chave,'SUPABASE_BACKUP_TOKEN');
    await assert.rejects(q("insert into public.backup_execucoes(projeto,dia,status,lease_token) values ('xtpdfqvjffpukiwqciso','2026-12-10','executando',gen_random_uuid())"), /duplicate key/);
    await assert.rejects(q("update public.backup_execucoes set status='concluido'"), /check constraint/);
    await assert.rejects(q("update public.backup_execucoes set status='concluido',arquivo_id='arquivo',finalizado_em=now(),tamanho=NULL,md5='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'"), /check constraint/);
    await assert.rejects(q("update public.backup_execucoes set status='concluido',arquivo_id='arquivo',finalizado_em=now(),tamanho=100,md5=NULL"), /check constraint/);
    await db.exec('reset role');
  });

  it('deduplicação WAHA: primeira mensagem nova, repetida bloqueada e expirada aceita novamente', async () => {
    await db.exec('set role service_role');
    assert.equal(await rpc('registrar_evento_waha_dedup', 'msg-1', T, 24), true);
    assert.equal(await rpc('registrar_evento_waha_dedup', 'msg-1', T, 24), false);
    assert.equal(await rpc('registrar_evento_waha_dedup', 'msg-1', T12, 24), true, 'escopo também considera telefone');
    assert.equal(await rpc('registrar_evento_waha_dedup', null, T, 24), true, 'sem ID não bloqueia a mensagem');
    assert.equal((await q(`select count(*)::int c from public.waha_eventos_dedup`))[0].c, 2);

    await q(`update public.waha_eventos_dedup set expira_em=now()-interval '1 second'
             where telefone='${T}' and message_id='msg-1'`);
    assert.equal(await rpc('registrar_evento_waha_dedup', 'msg-1', T, 24), true);

    await db.exec('reset role; set role anon');
    await assert.rejects(rpc('registrar_evento_waha_dedup', 'msg-anon', T, 24), /permission denied/i);
    await db.exec('reset role');
  });

  it('normaliza telefone BR', async () => {
    assert.equal((await rpc('normalizar_telefone_br', '(11) 8765-4321')), T);
    assert.equal((await rpc('normalizar_telefone_br', '+55 11 3333-4444')), '551133334444'); // fixo não ganha 9
    assert.equal((await rpc('normalizar_telefone_br', '011987654321')), T); // zero de tronco
    assert.equal((await rpc('normalizar_telefone_br', null)), null);
    assert.equal((await rpc('normalizar_telefone_br', '123')), null);
  });

  it('registrar_movimentacao: idempotência, telefone 12 x 13 dígitos, validações, mes do banco', async () => {
    await db.exec('set role service_role');
    assert.equal((await rpc('registrar_movimentacao', T, 'despesa', 50.5, 'Mercado', 'arroz', null, 'k1')).duplicado, false);
    assert.equal((await rpc('registrar_movimentacao', T12, 'despesa', 50.5, 'Mercado', 'arroz', null, 'k1')).duplicado, true);
    assert.equal((await rpc('registrar_movimentacao', T, 'despesa', 50.5, 'Mercado', 'arroz', null, 'k2')).duplicado, false);
    await rpc('registrar_movimentacao', T, 'receita', 1000, 'Salário', null, '2026-11-05', 'k3');
    assert.equal((await q(`select mes from movimentacoes where idempotency_key='k3'`))[0].mes, '2026-11');
    for (const args of [[T, 'xx', 1, 'a'], [T, 'despesa', -1, 'a'], ['123', 'despesa', 1, 'a'], [T, 'despesa', 1, ' ']]) {
      assert.equal((await rpc('registrar_movimentacao', ...args)).success, false);
    }
  });

  it('orçamento não duplica (mes nulo) e valida entrada', async () => {
    await rpc('definir_orcamento', T, 'Mercado', 300);
    await rpc('definir_orcamento', T12, 'Mercado', 400);
    assert.equal((await q(`select count(*)::int c from orcamentos`))[0].c, 1);
    assert.equal((await rpc('definir_orcamento', T, 'x', 0)).success, false);
    assert.equal((await rpc('definir_orcamento', T, 'x', 5, 'novembro')).success, false);
  });

  it('resumo_mensal e saldo_total', async () => {
    assert.equal((await rpc('resumo_mensal', T, '2026-11')).receitas, 1000);
    const hoje = (await q(`select to_char(timezone('America/Sao_Paulo',now()),'YYYY-MM') m`))[0].m;
    const r = await rpc('resumo_mensal', T, hoje);
    assert.equal(r.despesas, 101);
    assert.equal(r.orcamentos[0].gasto, 101);
    assert.equal((await rpc('resumo_mensal', T, 'novembro')).success, false);
    assert.equal((await rpc('saldo_total', T)).saldo, 899);
    assert.equal((await rpc('consultar_saldo_por_usuario', T)).sucesso, true);
    assert.equal((await rpc('filtrar_movimentacoes_periodo', T, '2026-01')).total, 3);
  });

  it('conta a pagar: valida data, deduplica, lembra, paga sem duplicar despesa', async () => {
    let r = await rpc('cadastrar_conta_a_pagar', T, 'Luz', 120, '2026-11-20', 'Casa');
    assert.equal(r.duplicado, false);
    const id = r.conta_id;
    assert.equal((await rpc('cadastrar_conta_a_pagar', T12, 'luz', 120, '2026-11-20')).duplicado, true);
    assert.equal((await rpc('cadastrar_conta_a_pagar', T, 'x', 1, '2026-02-30')).success, false);
    assert.equal((await rpc('cadastrar_conta_a_pagar', T, 'x', 1, 'amanhã')).success, false);

    await db.exec('reset role');
    await db.exec(`insert into assinaturas(telefone,status,data_vencimento)
                   values ('${T}','Ativo', now()+interval '10 days'), (null,'Ativo',null)`);
    await db.exec('set role service_role');
    assert.equal(await rpc('verificar_assinatura_ativa', T12), true);
    assert.equal(await rpc('verificar_assinatura_ativa', ''), false);
    assert.equal(await rpc('verificar_assinatura_ativa', null), false); // telefone NULL nunca casa
    assert.equal(await rpc('verificar_assinatura_ativa', '5511900000000'), false);

    r = await rpc('contas_para_lembrar', '2026-11-18');
    assert.equal(r.length, 1);
    assert.equal(r[0].contas.length, 1);

    // conta vencida: lembra uma única vez
    await db.exec(`update contas_a_pagar set vencimento=(timezone('America/Sao_Paulo',now()))::date-2, lembrete_enviado_em=null`);
    assert.equal((await rpc('contas_para_lembrar', null)).length, 1);
    assert.equal(await rpc('marcar_lembretes_enviados', [id]), 1);
    assert.equal((await rpc('contas_para_lembrar', null)).length, 0);

    r = await rpc('marcar_conta_paga_com_despesa', id, T);
    assert.equal(r.success, true);
    assert.equal(r.sucesso, true);
    const r2 = await rpc('marcar_conta_paga_com_despesa', id, T);
    assert.match(r2.message, /já estava/);
    assert.equal(r2.movimentacao_id, r.movimentacao_id);
    assert.equal((await rpc('marcar_conta_paga_com_despesa', id, '5511999999999')).success, false);
    assert.equal((await q(`select count(*)::int c from movimentacoes where idempotency_key='conta_${id}'`))[0].c, 1);
  });

  it('RLS: usuário B não vê nem paga conta de A; anon e authenticated sem RPC de escrita', async () => {
    await db.exec('reset role');
    const c = (await q(`select id from contas_a_pagar limit 1`))[0].id;
    await db.exec(`insert into auth.users(id,email) values ('${A}','a@x'),('${B}','b@x');
      insert into perfis(auth_id,telefone) values ('${A}','${T}'),('${B}','5511911112222');
      update contas_a_pagar set status='pendente', movimentacao_id=null;`);
    await db.exec(`set role authenticated; set request.jwt.claim.sub='${B}'`);
    assert.equal((await q(`select count(*)::int c from movimentacoes`))[0].c, 0);
    assert.equal((await rpc('marcar_conta_paga_com_despesa', c, T)).success, false);
    await assert.rejects(() => rpc('registrar_movimentacao', T, 'despesa', 1, 'a'), /permission denied/);
    await db.exec(`set request.jwt.claim.sub='${A}'`);
    // 3, não 4: o setup acima volta uma conta 'paga' para 'pendente', e isso agora remove a despesa gerada (B8).
    assert.equal((await q(`select count(*)::int c from movimentacoes`))[0].c, 3);
    assert.equal((await rpc('marcar_conta_paga_com_despesa', c, T)).success, true);
    await db.exec('reset role; set role anon');
    await assert.rejects(() => q('select count(*) from movimentacoes'), /permission denied/); // anon sem privilégio
    await db.exec('reset role');
  });
  it('nó nativo do n8n: INSERT direto, trigger de conta paga, views e grants', async () => {
    await db.exec('reset role; set role service_role');
    const T2 = '551195555444'; // 12 dígitos: o trigger grava o canônico (13)
    const T2c = '5511995555444';
    await db.exec(`insert into movimentacoes(telefone,tipo,valor,categoria,data,idempotency_key)
                   values ('${T2}','despesa',20,'Mercado','2026-05-09','n8n:1'), ('${T2}','receita',100,'Salário','2026-05-01','n8n:2')`);
    const m = (await q(`select telefone, mes from movimentacoes where idempotency_key='n8n:1'`))[0];
    assert.deepEqual(m, { telefone: T2c, mes: '2026-05' });
    await assert.rejects(() => db.exec(`insert into movimentacoes(telefone,tipo,valor,categoria,idempotency_key) values ('${T2c}','despesa',1,'a','n8n:1')`),
      /movimentacoes_idempotency_key_key/); // 23505
    await assert.rejects(() => db.exec(`insert into movimentacoes(telefone,tipo,valor,categoria) values ('${T2c}','gasto',1,'a')`), /tipo_check/);

    await db.exec(`insert into contas_a_pagar(telefone,descricao,valor,vencimento) values ('${T2}','Luz n8n',50,'2026-06-01')`);
    const c = (await q(`select id, status, telefone from contas_a_pagar where descricao='Luz n8n'`))[0];
    assert.equal(c.status, 'pendente');
    assert.equal(c.telefone, T2c);
    await db.exec(`update contas_a_pagar set status='Pago' where id='${c.id}'`); // legado normaliza e paga
    await db.exec(`update contas_a_pagar set status='paga' where id='${c.id}'`); // 2ª vez: sem efeito
    const p = (await q(`select status, pago_em, movimentacao_id from contas_a_pagar where id='${c.id}'`))[0];
    assert.equal(p.status, 'paga');
    assert.ok(p.pago_em && p.movimentacao_id);
    assert.equal((await q(`select count(*)::int n from movimentacoes where idempotency_key='conta_${c.id}'`))[0].n, 1);
    assert.equal((await rpc('marcar_conta_paga_com_despesa', c.id, T2)).success, true); // RPC e trigger não duplicam
    assert.equal((await q(`select count(*)::int n from movimentacoes where idempotency_key='conta_${c.id}'`))[0].n, 1);

    await db.exec(`insert into contas_a_pagar(telefone,descricao,valor,vencimento,status) values ('${T2c}','Velha',5,'2026-06-01','Cancelada')`);
    await assert.rejects(() => db.exec(`update contas_a_pagar set status='paga' where descricao='Velha'`), /cancelada não pode ser paga/);

    const s1 = (await q(`select receitas::float r, despesas::float d, saldo::float s from vw_saldo where telefone='${T2c}'`))[0];
    assert.deepEqual(s1, { r: 100, d: 70, s: 30 });
    assert.equal((await q(`select count(*)::int n from vw_resumo_mensal where telefone='${T2c}' and mes='2026-05'`))[0].n, 2);

    await db.exec('reset role; set role authenticated');
    await assert.rejects(() => q('select * from vw_saldo'), /permission denied/);
    await db.exec('reset role; set role anon');
    await assert.rejects(() => q('select * from vw_resumo_mensal'), /permission denied/);
    await assert.rejects(() => q('select * from contas_a_pagar'), /permission denied/);
    await db.exec('reset role');
  });
  it('QA M2: custo de uma chamada de IA (fração de centavo) não arredonda para zero', async () => {
    await q(`insert into public.uso_servico(telefone, servico, custo_usd, custo_brl) values ('${T}','openai',0.000045,0.000248)`);
    const r = await q(`select custo_usd::float8 u, custo_brl::float8 b from public.uso_servico where telefone='${T}' and servico='openai' order by created_at desc limit 1`);
    assert.ok(r[0].u > 0 && r[0].b > 0);
  });

  it('QA M3: assinatura e perfil gravam o telefone canônico (13 dígitos)', async () => {
    await q(`insert into public.assinaturas(telefone, nome, email) values ('(11) 98765-1234','Teste QA','qa@teste.local')`);
    const r = await q(`select telefone from public.assinaturas where email='qa@teste.local'`);
    assert.equal(r[0].telefone, '5511987651234');
  });
  it('QA B8: desfazer o pagamento remove a despesa; apagar a despesa reabre a conta', async () => {
    const TB = '5511955550001';
    await q(`insert into public.contas_a_pagar(telefone, descricao, valor, vencimento, status) values ('${TB}','Conta B8',50,current_date,'pendente')`);
    const id = (await q(`select id from public.contas_a_pagar where telefone='${TB}'`))[0].id;
    const despesas = async () => (await q(`select count(*)::int n from public.movimentacoes where telefone='${TB}'`))[0].n;

    await q(`update public.contas_a_pagar set status='paga' where id='${id}'`);
    assert.equal(await despesas(), 1);

    // a) voltar para pendente: some a despesa e o vínculo
    await q(`update public.contas_a_pagar set status='pendente' where id='${id}'`);
    assert.equal(await despesas(), 0);
    const c1 = (await q(`select status, movimentacao_id, pago_em from public.contas_a_pagar where id='${id}'`))[0];
    assert.deepEqual(c1, { status: 'pendente', movimentacao_id: null, pago_em: null });

    // pagar de novo cria uma despesa nova (sem duplicar)
    await q(`update public.contas_a_pagar set status='paga' where id='${id}'`);
    assert.equal(await despesas(), 1);

    // b) apagar a despesa: a conta volta a pendente
    await q(`delete from public.movimentacoes where telefone='${TB}'`);
    const c2 = (await q(`select status, movimentacao_id from public.contas_a_pagar where id='${id}'`))[0];
    assert.deepEqual(c2, { status: 'pendente', movimentacao_id: null });
  });
  it('QA acesso mensal: Ativo até vencer; Cancelado só dentro do período pago; Inativo/Inadimplente nunca', async () => {
    const casos = [
      ['Ativo', `now() + interval '5 days'`, true],
      ['Ativo', `now() - interval '1 day'`, false], // sem renovação: bloqueia após o período
      ['Cancelado', `now() + interval '5 days'`, true], // cancelou, mas o mês pago continua
      ['Cancelado', `now() - interval '1 day'`, false],
      ['Cancelado', 'null', false],
      ['Inativo', `now() + interval '5 days'`, false], // reembolso/chargeback
      ['Inadimplente', `now() + interval '5 days'`, false],
    ];
    for (const [i, [status, venc, esperado]] of casos.entries()) {
      const tel = `55119777700${String(i).padStart(2, '0')}`;
      await q(`insert into public.assinaturas(telefone, nome, email, status, data_vencimento) values ('${tel}','Acesso','acesso${i}@t.local','${status}',${venc})`);
      assert.equal(await rpc('verificar_assinatura_ativa', tel), esperado, `${status} / ${venc}`);
    }
  });
  it('Login Google: religa perfil órfão só por e-mail verificado; não rouba perfil de outro nem aceita anon', async () => {
    const G = 'a3a3a3a3-0000-4000-8000-000000000001'; // Google, e-mail verificado
    const U = 'a4a4a4a4-0000-4000-8000-000000000002'; // e-mail não verificado
    const D = '55555555-5555-5555-5555-555555555555'; // dono de um perfil já ligado
    await db.exec('reset role');
    await db.exec(`
      insert into auth.users(id,email,email_confirmed_at) values
        ('${G}','cliente@x.com', now()), ('${U}','naoverificado@x.com', null), ('${D}','dono@x.com', now());
      insert into public.perfis(auth_id, telefone, email) values
        (null,'5511966660001','Cliente@X.com'),   -- órfão do cliente Google
        (null,'5511966660002','naoverificado@x.com'),
        ('${D}','5511966660003','dono@x.com');`);

    await db.exec(`set role authenticated; set request.jwt.claim.sub='${G}'`);
    assert.equal(await rpc('vincular_perfil_por_email'), true);
    await db.exec('reset role');
    assert.equal((await q(`select auth_id from public.perfis where telefone='5511966660001'`))[0].auth_id, G);

    await db.exec(`set role authenticated; set request.jwt.claim.sub='${U}'`);
    assert.equal(await rpc('vincular_perfil_por_email'), false); // e-mail não verificado: não liga
    await db.exec('reset role');
    assert.equal((await q(`select auth_id from public.perfis where telefone='5511966660002'`))[0].auth_id, null);

    // perfil que já tem dono nunca é trocado
    await db.exec(`insert into auth.users(id,email,email_confirmed_at) values ('66666666-6666-6666-6666-666666666666','dono@x.com', now())`);
    await db.exec(`set role authenticated; set request.jwt.claim.sub='66666666-6666-6666-6666-666666666666'`);
    assert.equal(await rpc('vincular_perfil_por_email'), false);
    await db.exec('reset role; set role anon');
    await assert.rejects(() => rpc('vincular_perfil_por_email'), /permission denied/);
    await db.exec('reset role');
    assert.equal((await q(`select auth_id from public.perfis where telefone='5511966660003'`))[0].auth_id, D);
  });
  it('resumo_admin_mensal: só admin enxerga; soma entradas BRL, custos fixos e uso do mês', async () => {
    const ADM = '77777777-7777-7777-7777-777777777777';
    const USR = '88888888-8888-8888-8888-888888888888';
    // O banco grava datas no fuso de Brasília; current_date (UTC) quebra o teste entre 21h e 0h.
    const HOJE_SP = "(timezone('America/Sao_Paulo', now()))::date";
    await db.exec(`
      insert into auth.users(id,email) values ('${ADM}','adm@x.com'), ('${USR}','usr@x.com');
      insert into public.perfis(auth_id, telefone, email, role) values
        ('${ADM}','5511955550001','adm@x.com','admin'), ('${USR}','5511955550002','usr@x.com','user');
      insert into public.entradas(transacao, valor, moeda, taxa) values ('HP-A', 100, 'BRL', 7), ('HP-B', 50, 'USD', 3);
      insert into public.custos_fixos(telefone, descricao, valor, categoria, vencimento) values
        ('5511955550001','VPS', 30, 'servidor', ${HOJE_SP}),
        ('5511955550001','Cancelado', 99, 'outro', ${HOJE_SP});
      update public.custos_fixos set status='cancelado' where descricao='Cancelado';
      insert into public.uso_servico(telefone, servico, custo_usd, custo_brl) values ('5511955550001','openai', 2, 11), ('5511955550001','whatsapp', 0, 4);`);

    await db.exec(`set role authenticated; set request.jwt.claim.sub='${USR}'`);
    assert.equal((await q(`select count(*)::int c from public.entradas`))[0].c, 0); // RLS: cliente não vê
    await assert.rejects(() => q(`select * from public.resumo_admin_mensal(6)`), /Acesso negado|42501/i);

    await db.exec(`set request.jwt.claim.sub='${ADM}'`);
    const linhas = await q(`select * from public.resumo_admin_mensal(6)`);
    assert.equal(linhas.length, 6);
    const atual = linhas[linhas.length - 1];
    assert.equal(atual.qtd_entradas, 1);
    assert.equal(Number(atual.entradas), 100); // USD não entra na soma em reais
    assert.equal(Number(atual.custos_fixos), 30); // cancelado fora
    assert.equal(Number(atual.taxas_hotmart), 7); // taxa em USD fora
    assert.ok(Math.abs(Number(atual.custo_servicos_usd) - 2) < 0.01); // inclui uso de outros testes
    assert.ok(Math.abs(Number(atual.custo_servicos_brl) - 4) < 0.01); // linha com USD não conta em BRL
    // período: início e fim inclusivos; fora do intervalo não conta
    const p = (await q(`select * from public.resumo_admin_periodo(${HOJE_SP}, ${HOJE_SP})`))[0];
    assert.equal(Number(p.entradas), 100);
    assert.equal(Number(p.taxas_hotmart), 7);
    assert.equal(Number(p.custos_fixos), 30);
    const vazio = (await q(`select * from public.resumo_admin_periodo(${HOJE_SP} - 40, ${HOJE_SP} - 30)`))[0];
    assert.equal(Number(vazio.entradas) + Number(vazio.custos_fixos), 0);
    await db.exec('reset role; set role anon');
    await assert.rejects(() => q(`select * from public.resumo_admin_mensal(6)`), /permission denied/);
    await db.exec('reset role');
  });
  it('SEC-7: apagar despesa de outro dono com a chave conta_<id> não reabre a conta de A', async () => {
    await db.exec('reset role');
    const TA = '5511944440001';
    const TB = '5511944440002';
    await q(`insert into public.contas_a_pagar(telefone, descricao, valor, vencimento) values ('${TA}','Conta SEC7',10,current_date)`);
    const id = (await q(`select id from public.contas_a_pagar where descricao='Conta SEC7'`))[0].id;
    // Simula linha de B gravada antes da trava 20261119000002 (que hoje recusaria o insert).
    await db.exec('alter table public.movimentacoes disable trigger tr_movimentacoes_valida_chave_conta');
    await q(`insert into public.movimentacoes(telefone,tipo,valor,categoria,fonte,idempotency_key)
             values ('${TB}','despesa',1,'x','conta_paga','conta_${id}')`);
    await db.exec('alter table public.movimentacoes enable trigger tr_movimentacoes_valida_chave_conta');
    await q(`update public.contas_a_pagar set status='paga' where id='${id}'`);
    await q(`delete from public.movimentacoes where telefone='${TB}'`);
    assert.equal((await q(`select status from public.contas_a_pagar where id='${id}'`))[0].status, 'paga');
  });
  it('chave conta_<id> só pelo dono: B não sequestra a despesa da conta de A', async () => {
    await db.exec('reset role');
    const TA = '5511944440003';
    const TB = '5511944440004';
    await q(`insert into public.contas_a_pagar(telefone, descricao, valor, vencimento) values ('${TA}','Conta chave',25,current_date)`);
    const id = (await q(`select id from public.contas_a_pagar where descricao='Conta chave'`))[0].id;
    await assert.rejects(
      () => q(`insert into public.movimentacoes(telefone,tipo,valor,categoria,fonte,idempotency_key)
               values ('${TB}','despesa',1,'x','painel','conta_${id}')`),
      /dono da conta/,
    );
    await q(`update public.contas_a_pagar set status='paga' where id='${id}'`);
    const mov = await q(`select telefone, valor from public.movimentacoes where idempotency_key='conta_${id}'`);
    assert.equal(mov.length, 1);
    assert.equal(mov[0].telefone, TA);
    assert.equal(Number(mov[0].valor), 25);
  });
  it('SEC-5: funções DEFINER legadas com search_path fixo e sem EXECUTE para anon/authenticated', async () => {
    await db.exec('reset role');
    // modelo legado (só existe no banco real) + reaplica a migração de endurecimento
    for (const f of ['20260311000001_create_profiles.sql', '20260311000002_create_categories.sql',
      '20261118000007_handle_new_user_definer.sql', '20261119000001_endurece_funcoes_indices.sql']) {
      await db.exec(fs.readFileSync(path.join(dir, f), 'utf8'));
    }
    const fn = 'public.seed_default_categories(uuid)';
    assert.deepEqual((await q(`select proconfig from pg_proc where oid='${fn}'::regprocedure`))[0].proconfig, ['search_path=public']);
    for (const r of ['anon', 'authenticated']) {
      assert.equal((await q(`select has_function_privilege('${r}','${fn}','execute') ok`))[0].ok, false, r);
    }
    assert.equal((await q(`select has_function_privilege('service_role','${fn}','execute') ok`))[0].ok, true);
    await db.exec('set role anon');
    await assert.rejects(() => rpc('seed_default_categories', A), /permission denied/);
    await db.exec('reset role');
  });
  it('vínculo do WhatsApp por código: compra sem telefone', async () => {
    await db.exec('reset role');
    const U = 'b7b7b7b7-0000-4000-8000-000000000011';
    const OUTRO = 'b8b8b8b8-0000-4000-8000-000000000012';
    const TEL = '5511933330001';
    await q(`insert into auth.users(id,email,email_confirmed_at) values ('${U}','cliente@vinculo.com',now()),('${OUTRO}','intruso@vinculo.com',now())`);
    await q(`insert into public.assinaturas(email,nome,status,hotmart_assinante_codigo) values ('cliente@vinculo.com','Cliente','Ativo','VINC1')`);

    // sem assinatura para o e-mail: não gera código
    await db.exec(`set role authenticated; set request.jwt.claim.sub='${OUTRO}'`);
    assert.equal((await rpc('gerar_codigo_vinculo')).success, false);
    // anon não executa; authenticated não lê a tabela nem consome o código
    await db.exec(`set request.jwt.claim.sub='${U}'`);
    const g = await rpc('gerar_codigo_vinculo');
    assert.equal(g.success, true);
    assert.match(g.codigo, /^FZ-[0-9A-F]{8}$/);
    assert.equal((await rpc('gerar_codigo_vinculo')).codigo, g.codigo); // reaproveita o ainda válido
    await assert.rejects(() => q(`select * from public.vinculos_whatsapp`), /permission denied/);
    await assert.rejects(() => rpc('vincular_whatsapp', TEL, g.codigo), /permission denied/);
    await db.exec('reset role; set role anon');
    await assert.rejects(() => rpc('gerar_codigo_vinculo'), /permission denied/);

    // n8n (service_role): código errado falha; certo cria perfil e grava o telefone na assinatura
    await db.exec('reset role; set role service_role');
    assert.equal((await rpc('vincular_whatsapp', TEL, 'FZ-00000000')).success, false);
    const ok = await rpc('vincular_whatsapp', TEL, g.codigo.toLowerCase());
    assert.equal(ok.success, true);
    const perfil = (await q(`select telefone, auth_id, role from public.perfis where auth_id='${U}'`))[0];
    assert.equal(perfil.telefone, TEL);
    assert.equal(perfil.role, 'user');
    assert.equal((await q(`select telefone from public.assinaturas where hotmart_assinante_codigo='VINC1'`))[0].telefone, TEL);
    // uso único
    assert.equal((await rpc('vincular_whatsapp', '5511933330002', g.codigo)).success, false);
    // código expirado
    await db.exec('reset role');
    await q(`insert into public.vinculos_whatsapp(codigo,auth_id,expira_em) values ('FZ-EXPIRADO',
             '${OUTRO}', now() - interval '1 minute')`);
    await db.exec('set role service_role');
    assert.equal((await rpc('vincular_whatsapp', '5511933330003', 'FZ-EXPIRADO')).success, false);
    await db.exec('reset role');
  });

  it('[DSEC-04] RLS bloqueia usuário após assinatura mudar para Inativo ou vencer', async () => {
    await db.exec('reset role');
    const U = 'c1c1c1c1-0000-4000-8000-000000000001';
    const TEL = '5511922220001';
    await q(`insert into auth.users(id,email,email_confirmed_at) values ('${U}','dsec04@x.com',now())`);
    await q(`insert into public.perfis(auth_id,telefone,nome,email) values ('${U}','${TEL}','DSEC04','dsec04@x.com')`);
    await q(`insert into public.assinaturas(telefone,nome,email,status,data_vencimento) values ('${TEL}','DSEC04','dsec04@x.com','Ativo',now()+interval '5 days')`);
    await q(`insert into public.movimentacoes(telefone,tipo,valor,categoria,fonte) values ('${TEL}','despesa',10,'Mercado','painel')`);

    await db.exec(`set role authenticated; set request.jwt.claim.sub='${U}'`);
    assert.equal((await q(`select count(*)::int c from public.movimentacoes`))[0].c, 1);

    // Reembolso -> Inativo: bloqueia leitura e escrita
    await db.exec('reset role');
    await q(`update public.assinaturas set status='Inativo' where telefone='${TEL}'`);
    await db.exec(`set role authenticated; set request.jwt.claim.sub='${U}'`);
    assert.equal((await q(`select count(*)::int c from public.movimentacoes`))[0].c, 0);
    await assert.rejects(
      () => db.exec(`insert into public.movimentacoes(telefone,tipo,valor,categoria,fonte) values ('${TEL}','despesa',15,'Mercado','painel')`),
      /row-level security/,
    );

    // Vencida -> Ativo com data_vencimento no passado: também bloqueia
    await db.exec('reset role');
    await q(`update public.assinaturas set status='Ativo', data_vencimento=now()-interval '1 minute' where telefone='${TEL}'`);
    await db.exec(`set role authenticated; set request.jwt.claim.sub='${U}'`);
    assert.equal((await q(`select count(*)::int c from public.movimentacoes`))[0].c, 0);
    await assert.rejects(
      () => db.exec(`insert into public.contas_a_pagar(telefone,descricao,valor,vencimento) values ('${TEL}','Luz',50,current_date)`),
      /row-level security/,
    );
    await db.exec('reset role');
  });

  it('[DSEC-06] vincular_perfil_por_email() recusa perfil admin órfão', async () => {
    await db.exec('reset role');
    const U_ADM_ORFAO = 'c2c2c2c2-0000-4000-8000-000000000002';
    await q(`insert into auth.users(id,email,email_confirmed_at) values ('${U_ADM_ORFAO}','adm-orfao@x.com',now())`);
    await q(`insert into public.perfis(auth_id,telefone,nome,email,role) values (null,'5511922220002','Admin Orfao','adm-orfao@x.com','admin')`);

    await db.exec(`set role authenticated; set request.jwt.claim.sub='${U_ADM_ORFAO}'`);
    assert.equal(await rpc('vincular_perfil_por_email'), false);
    await db.exec('reset role');
    assert.equal((await q(`select auth_id from public.perfis where telefone='5511922220002'`))[0].auth_id, null);
  });

  it('[DSEC-14] gerar_codigo_vinculo() recusa assinatura vencida', async () => {
    await db.exec('reset role');
    const U_VENC = 'c3c3c3c3-0000-4000-8000-000000000003';
    await q(`insert into auth.users(id,email,email_confirmed_at) values ('${U_VENC}','vencido@vinculo.com',now())`);
    await q(`insert into public.assinaturas(email,nome,status,data_vencimento) values ('vencido@vinculo.com','Vencido','Ativo',now()-interval '1 hour')`);

    await db.exec(`set role authenticated; set request.jwt.claim.sub='${U_VENC}'`);
    assert.equal((await rpc('gerar_codigo_vinculo')).success, false);
    await db.exec('reset role');
  });

  it('[DSEC-07] excluir_minha_conta() apaga registros do usuário, anonimiza perfil e recusa admin', async () => {
    await db.exec('reset role');
    const U_LGPD = 'c4c4c4c4-0000-4000-8000-000000000004';
    const U_ADM_LGPD = 'c5c5c5c5-0000-4000-8000-000000000005';
    const TEL_LGPD = '5511922220003';
    const TEL_ADM = '5511922220004';
    await q(`insert into auth.users(id,email,email_confirmed_at) values ('${U_LGPD}','lgpd@x.com',now()),('${U_ADM_LGPD}','adm-lgpd@x.com',now())`);
    await q(`insert into public.perfis(auth_id,telefone,nome,email,role) values ('${U_LGPD}','${TEL_LGPD}','Usuario LGPD','lgpd@x.com','user'),('${U_ADM_LGPD}','${TEL_ADM}','Admin LGPD','adm-lgpd@x.com','admin')`);
    await q(`insert into public.movimentacoes(telefone,tipo,valor,categoria) values ('${TEL_LGPD}','despesa',42,'Lazer')`);
    await q(`insert into public.orcamentos(telefone,categoria,limite_mensal) values ('${TEL_LGPD}','Lazer',200)`);
    await q(`insert into public.contas_a_pagar(telefone,descricao,valor,vencimento) values ('${TEL_LGPD}','Internet',100,current_date)`);
    const contaId = (await q(`select id from public.contas_a_pagar where telefone='${TEL_LGPD}'`))[0].id;
    await q(`insert into public.logs_lembrete(telefone,conta_id,tipo_lembrete,status) values ('${TEL_LGPD}','${contaId}','vencimento_proximo','enviado')`);
    await q(`insert into public.lancamentos_recorrentes(telefone,tipo,valor,categoria,descricao,proxima_execucao) values ('${TEL_LGPD}','despesa',80,'Assinatura','Streaming',current_date)`);
    await q(`insert into public.compromissos(telefone,titulo,inicio,fim) values ('${TEL_LGPD}','Reunião','2026-12-20T10:00:00-03:00','2026-12-20T11:00:00-03:00')`);
    await q(`insert into public.vinculos_whatsapp(codigo,auth_id,expira_em) values ('FZ-LGPD0001','${U_LGPD}',now()+interval '30 minutes')`);

    await db.exec('set role anon');
    await assert.rejects(() => rpc('excluir_minha_conta'), /permission denied/);

    await db.exec(`reset role; set role authenticated; set request.jwt.claim.sub='${U_LGPD}'`);
    const res = await rpc('excluir_minha_conta');
    assert.equal(res.success, true);

    await db.exec('reset role');
    for (const tbl of ['movimentacoes', 'orcamentos', 'contas_a_pagar', 'lancamentos_recorrentes', 'compromissos', 'logs_lembrete']) {
      assert.equal((await q(`select count(*)::int c from public.${tbl} where telefone='${TEL_LGPD}'`))[0].c, 0, tbl);
    }
    assert.equal((await q(`select count(*)::int c from public.vinculos_whatsapp where auth_id='${U_LGPD}'`))[0].c, 0);
    const p = (await q(`select nome, email, auth_id from public.perfis where telefone='${TEL_LGPD}'`))[0];
    assert.deepEqual(p, { nome: 'Conta excluída', email: null, auth_id: null });

    // Admin é recusado
    await db.exec(`set role authenticated; set request.jwt.claim.sub='${U_ADM_LGPD}'`);
    const resAdm = await rpc('excluir_minha_conta');
    assert.equal(resAdm.success, false);
    await db.exec('reset role');
    assert.equal((await q(`select auth_id from public.perfis where telefone='${TEL_ADM}'`))[0].auth_id, U_ADM_LGPD);
  });

  it('realtime do usuário: publicação supabase_realtime e REPLICA IDENTITY FULL nas tabelas do cliente', async () => {
    await db.exec('reset role');
    const tabelas = ['movimentacoes', 'contas_a_pagar', 'orcamentos', 'compromissos', 'perfis', 'assinaturas'];
    const pub = await q(`select tablename from pg_publication_tables where pubname='supabase_realtime' and schemaname='public'`);
    const nomesPub = new Set(pub.map((r) => r.tablename));
    for (const t of tabelas) {
      assert.equal(nomesPub.has(t), true, `tabela ${t} ausente em supabase_realtime`);
    }
    const reps = await q(`
      select c.relname, c.relreplident
        from pg_class c
        join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public'
         and c.relname = any(array['movimentacoes','contas_a_pagar','orcamentos','compromissos','perfis','assinaturas'])
    `);
    assert.equal(reps.length, tabelas.length);
    for (const r of reps) {
      assert.equal(r.relreplident, 'f', `tabela ${r.relname} sem REPLICA IDENTITY FULL`);
    }
  });

  it('cadastro inicial: nasce pendente, só aceita estados válidos, cliente não altera e quem já tem dados vira concluido', async () => {
    await db.exec('reset role');
    const novo = '5521990001111';
    const antigo = '5521990002222';
    await q(`insert into public.perfis(telefone, nome) values ('${novo}', 'Novo'), ('${antigo}', 'Antigo')`);
    await q(`insert into public.lancamentos_recorrentes(telefone, tipo, valor, categoria, descricao, proxima_execucao)
             values ('552190002222', 'receita', 1500, 'Salário', 'Salário', current_date)`);
    await db.exec(fs.readFileSync(path.join(dir, '20261128000002_perfis_cadastro_inicial.sql'), 'utf8'));
    const estado = async (t) => (await q(`select cadastro_inicial e from public.perfis where telefone='${t}'`))[0].e;
    assert.equal(await estado(novo), 'pendente');
    assert.equal(await estado(antigo), 'concluido');
    await assert.rejects(q(`update public.perfis set cadastro_inicial='qualquer' where telefone='${novo}'`));
    await q(`update public.perfis set cadastro_inicial='pulado' where telefone='${novo}'`);
    assert.equal(await estado(novo), 'pulado');
    await db.exec('set role authenticated');
    await assert.rejects(q(`update public.perfis set cadastro_inicial='concluido' where telefone='${novo}'`));
    await db.exec('reset role');
  });

  it('recorrentes: dia do mês vira data no mês atual, lança no dia sem duplicar e não gera atraso antigo', async () => {
    await db.exec('reset role');
    const tel = '5531990003333';
    const um = async (sql) => (await q(sql))[0];
    assert.equal((await um(`select public.data_no_mes(2028, 2, 30)::text d`)).d, '2028-02-29');
    assert.equal((await um(`select public.proxima_data_recorrente('2027-01-31', 31, 'mensal')::text d`)).d, '2027-02-28');
    assert.equal((await um(`select public.proxima_data_recorrente('2027-02-28', 31, 'mensal')::text d`)).d, '2027-03-31');

    const hoje = (await um(`select (timezone('America/Sao_Paulo', now()))::date::text d`)).d;
    const primeiroDoMes = `${hoje.slice(0, 8)}01`;
    await q(`insert into public.lancamentos_recorrentes(telefone, tipo, valor, categoria, descricao, dia_mes)
             values ('${tel}', 'receita', 2500, 'Salário', 'Salário', 1)`);
    const ganho = await um(`select proxima_execucao::text p, dia_mes from public.lancamentos_recorrentes where telefone='${tel}' and tipo='receita'`);
    assert.equal(ganho.dia_mes, 1);
    assert.ok(ganho.p > hoje, 'a data avança para o próximo mês depois de lançar');
    const rec = await q(`select data::text d, fonte from public.movimentacoes where telefone='${tel}'`);
    assert.deepEqual(rec, [{ d: primeiroDoMes, fonte: 'recorrente' }]);

    await q(`insert into public.lancamentos_recorrentes(telefone, tipo, valor, categoria, descricao, dia_mes, proxima_execucao)
             values ('${tel}', 'despesa', 651, 'Moradia', 'Aluguel', 31, '2099-01-31')`);
    const idConta = (await um(`select id from public.lancamentos_recorrentes where descricao='Aluguel' and telefone='${tel}'`)).id;
    const processar = async (d) => (await um(`select public.processar_recorrente('${idConta}'::uuid, '${d}'::date) n`)).n;
    // Conta fixa mensal nasce no dia 1 do mês do vencimento.
    assert.equal(await processar('2098-12-31'), 0);
    assert.equal(await processar('2099-01-01'), 1);
    assert.equal(await processar('2099-01-31'), 0);
    const contas = await q(`select vencimento::text v, status from public.contas_a_pagar where telefone='${tel}'`);
    assert.deepEqual(contas, [{ v: '2099-01-31', status: 'pendente' }]);
    assert.equal((await um(`select proxima_execucao::text p from public.lancamentos_recorrentes where descricao='Aluguel' and telefone='${tel}'`)).p, '2099-02-28');

    await q(`insert into public.lancamentos_recorrentes(telefone, tipo, valor, categoria, descricao, proxima_execucao)
             values ('${tel}', 'receita', 230, 'Outros', 'Antigo', '2023-11-07')`);
    const antigos = await um(`select count(*)::int c from public.movimentacoes where telefone='${tel}' and descricao='Antigo'`);
    assert.ok(antigos.c <= 2, `gerou ${antigos.c} lançamentos atrasados`);
    const prox = await um(`select proxima_execucao::text p from public.lancamentos_recorrentes where descricao='Antigo'`);
    assert.ok(prox.p > hoje);

    // Conta semanal continua no próprio dia; o lote diário usa a mesma regra do dia 1.
    await q(`insert into public.lancamentos_recorrentes(telefone, tipo, valor, categoria, descricao, frequencia, proxima_execucao)
             values ('${tel}', 'despesa', 50, 'Outros', 'Diarista', 'semanal', '2099-03-10')`);
    const idSemanal = (await um(`select id from public.lancamentos_recorrentes where descricao='Diarista'`)).id;
    assert.equal((await um(`select public.processar_recorrente('${idSemanal}'::uuid, '2099-03-09') n`)).n, 0);
    assert.equal((await um(`select public.processar_recorrente('${idSemanal}'::uuid, '2099-03-10') n`)).n, 1);
    await q(`insert into public.lancamentos_recorrentes(telefone, tipo, valor, categoria, descricao, proxima_execucao)
             values ('${tel}', 'despesa', 120, 'Contas', 'Internet', '2099-05-20')`);
    await q(`select public.processar_recorrentes('2099-05-01')`);
    const internet = await q(`select vencimento::text v from public.contas_a_pagar where descricao='Internet'`);
    assert.deepEqual(internet, [{ v: '2099-05-20' }]);

    await db.exec('set role authenticated');
    await assert.rejects(q(`select public.processar_recorrentes()`));
    await db.exec('reset role');
  });
  it('lembrete diário: marca só o que é do telefone, grava um log por mensagem e só o service_role chama', async () => {
    const tel = '5531990004444';
    const outro = '5531990005555';
    const um = async (sql) => (await q(sql))[0];
    await db.exec('reset role');
    const conta = (await um(`insert into public.contas_a_pagar(telefone, descricao, valor, vencimento) values ('${tel}', 'Luz', 90, '2099-07-01') returning id`)).id;
    const contaOutro = (await um(`insert into public.contas_a_pagar(telefone, descricao, valor, vencimento) values ('${outro}', 'Gás', 40, '2099-07-01') returning id`)).id;
    const comp = (await um(`insert into public.compromissos(telefone, titulo, inicio, fim) values ('${tel}', 'Dentista', '2099-07-01 14:00-03', '2099-07-01 15:00-03') returning id`)).id;
    await db.exec('set role service_role');
    await q(`select public.registrar_lembrete_do_dia('${tel}', 'falhou', 'vencimento_proximo', array['${conta}']::uuid[], array['${comp}']::uuid[], 'sem WhatsApp')`);
    assert.equal((await um(`select lembrete_enviado_em from public.compromissos where id='${comp}'`)).lembrete_enviado_em, null, 'falha não marca');
    await q(`select public.registrar_lembrete_do_dia('${tel}', 'enviado', 'vencimento_proximo', array['${conta}','${contaOutro}']::uuid[], array['${comp}']::uuid[])`);
    assert.ok((await um(`select lembrete_enviado_em from public.contas_a_pagar where id='${conta}'`)).lembrete_enviado_em);
    assert.ok((await um(`select lembrete_enviado_em from public.compromissos where id='${comp}'`)).lembrete_enviado_em);
    assert.equal((await um(`select lembrete_enviado_em from public.contas_a_pagar where id='${contaOutro}'`)).lembrete_enviado_em, null, 'conta de outro telefone não é marcada');
    await q(`select public.registrar_lembrete_do_dia('${tel}', 'enviado', 'lembrete_personalizado', '{}'::uuid[], array['${comp}']::uuid[])`);
    const logs = await q(`select status, conta_id, detalhes->'compromisso_ids'->>0 c from public.logs_lembrete where telefone='${tel}' order by created_at, status`);
    assert.equal(logs.length, 3);
    assert.ok(logs.some((l) => l.conta_id === null && l.c === comp), 'mensagem só com compromisso grava log sem conta');
    await db.exec('reset role; set role authenticated');
    await assert.rejects(q(`select public.registrar_lembrete_do_dia('${tel}', 'enviado', 'vencimento_proximo')`));
    await db.exec('reset role');
  });
  it('aviso 1h antes: só compromisso agendado da próxima hora, de assinante ativo, e nunca duas vezes', async () => {
    const tel = '5531990006666';
    const semAssinatura = '5531990007777';
    const um = async (sql) => (await q(sql))[0];
    await db.exec('reset role');
    await db.exec(`insert into public.assinaturas(telefone, status, data_vencimento) values ('${tel}', 'Ativo', now() + interval '30 days')`);
    const ins = async (t, titulo, min, status = 'agendado') => (await um(`insert into public.compromissos(telefone, titulo, inicio, fim, status)
      values ('${t}', '${titulo}', now() + interval '${min} minutes', now() + interval '${min + 30} minutes', '${status}') returning id`)).id;
    const certo = await ins(tel, 'Dentista', 50);
    await ins(tel, 'Longe', 90);
    await ins(tel, 'Passou', -10);
    await ins(tel, 'Cancelado', 40, 'cancelado');
    await ins(semAssinatura, 'Sem assinatura', 30);
    await db.exec('set role service_role');
    const pegos = await q('select id, titulo from public.reivindicar_avisos_1h()');
    assert.deepEqual(pegos.map((r) => r.titulo), ['Dentista']);
    assert.equal(pegos[0].id, certo);
    assert.equal((await q('select id from public.reivindicar_avisos_1h()')).length, 0, 'segunda execução não repete');
    await q(`select public.registrar_aviso_1h('${tel}', '${certo}', 'enviado')`);
    const log = await um(`select tipo_lembrete, status, detalhes->>'compromisso_id' c from public.logs_lembrete where telefone='${tel}'`);
    assert.deepEqual(log, { tipo_lembrete: 'lembrete_personalizado', status: 'enviado', c: certo });
    await db.exec('reset role; set role authenticated');
    await assert.rejects(q('select * from public.reivindicar_avisos_1h()'));
    await db.exec('reset role');
  });

  it('contas previstas: conta fixa aparece nos 12 meses seguintes sem duplicar a conta já gerada', async () => {
    await db.exec('reset role');
    const tel = '5531990008888';
    const um = async (sql) => (await q(sql))[0];
    const hoje = (await um(`select (timezone('America/Sao_Paulo', now()))::date::text d`)).d;
    const proxMes = (await um(`select public.data_no_mes(extract(year from d)::int, extract(month from d)::int, 10)::text p
                                 from (select (date_trunc('month', '${hoje}'::date) + interval '1 month')::date d) x`)).p;
    await q(`insert into public.lancamentos_recorrentes(telefone, tipo, valor, categoria, descricao, dia_mes, proxima_execucao)
             values ('${tel}', 'despesa', 1200, 'Moradia', 'Aluguel', 10, '${proxMes}')`);
    const idAluguel = (await um(`select id from public.lancamentos_recorrentes where telefone='${tel}'`)).id;
    const ver = async () => {
      await db.exec('set role service_role');
      const r = await q(`select vencimento::text v, mes, status, valor::float valor from public.vw_contas_previstas
                          where telefone='${tel}' order by vencimento`);
      await db.exec('reset role');
      return r;
    };

    let linhas = await ver();
    assert.equal(linhas.length, 12, 'um vencimento por mês, do próximo mês até 12 meses depois');
    assert.ok(linhas.every((l) => l.status === 'prevista' && l.valor === 1200 && l.v.endsWith('-10')));
    assert.equal(linhas[0].v, proxMes);
    assert.equal(new Set(linhas.map((l) => l.mes)).size, 12);

    // No dia 1 a conta vira pendente real; a view não repete o mesmo vencimento.
    await q(`select public.processar_recorrente('${idAluguel}'::uuid, '${proxMes.slice(0, 8)}01'::date)`);
    linhas = await ver();
    assert.equal(linhas.length, 12);
    assert.deepEqual(linhas[0], { v: proxMes, mes: proxMes.slice(0, 7), status: 'pendente', valor: 1200 });
    assert.equal(linhas.filter((l) => l.v === proxMes).length, 1);

    // Desativada: as futuras somem; a pendente já gerada continua.
    await q(`update public.lancamentos_recorrentes set ativo=false where id='${idAluguel}'`);
    linhas = await ver();
    assert.deepEqual(linhas.map((l) => l.status), ['pendente']);

    await db.exec('set role authenticated');
    await assert.rejects(q('select * from public.vw_contas_previstas'), /permission denied/);
    await db.exec('reset role');
  });

  it('reajuste programado preserva vencimentos e aplica valor só a partir do mês pedido', async () => {
    await db.exec('reset role');
    const tel = '5531990011234';
    const [dates] = await q(`select
      (date_trunc('month', timezone('America/Sao_Paulo', now())) + interval '1 month')::date::text inicio,
      (date_trunc('month', timezone('America/Sao_Paulo', now())) + interval '1 month 9 days')::date::text primeiro,
      (date_trunc('month', timezone('America/Sao_Paulo', now())) + interval '2 months')::date::text reajuste`);
    const [r] = await q(`insert into public.lancamentos_recorrentes(telefone,tipo,valor,categoria,descricao,frequencia,dia_mes,proxima_execucao)
      values('${tel}','despesa',1200,'Moradia','Aluguel reajuste QA','mensal',10,'${dates.primeiro}') returning id`);
    await db.exec('set role service_role');
    await q(`update public.vw_recorrentes_whatsapp set valor_futuro=1350,valor_futuro_a_partir='${dates.reajuste}' where id='${r.id}'`);
    const previstas = await q(`select vencimento::text d,valor::float v from public.vw_contas_previstas where telefone='${tel}' order by vencimento`);
    assert.equal(previstas[0].v,1200);
    assert.ok(previstas.slice(1).every(x=>x.v===1350));
    assert.ok(previstas.every(x=>x.d.endsWith('-10')));
    await assert.rejects(q(`update public.vw_recorrentes_whatsapp set valor_futuro=-1 where id='${r.id}'`), /positivo/);
    await q(`select public.processar_recorrente('${r.id}','${dates.inicio}')`);
    const [conta] = await q(`select valor::float v from public.contas_a_pagar where telefone='${tel}' order by vencimento limit 1`);
    assert.equal(conta.v,1200);
    await q(`select public.processar_recorrente('${r.id}','${dates.reajuste}')`);
    const geradas = await q(`select valor::float v from public.contas_a_pagar where telefone='${tel}' order by vencimento`);
    assert.deepEqual(geradas.map(x=>x.v),[1200,1350]);
    await db.exec('reset role');
  });

  it('recorrente pelo WhatsApp: chamada repetida devolve a linha existente sem erro e sem duplicar', async () => {
    const tel = '5533984280000';
    const inserir = (t, desc) => q(`insert into public.vw_recorrentes_whatsapp(telefone, tipo, valor, categoria, descricao, frequencia, dia_mes, ativo, idempotency_key)
      values ('${t}', 'despesa', 150, 'Contas', '${desc}', 'mensal', 30, true, 'wa:msg1:abc') returning id, descricao, dia_mes, proxima_execucao`);
    await db.exec('set role service_role');
    const [primeira] = await inserir(tel, 'Internet');
    const [segunda] = await inserir(tel, 'Internet');
    assert.ok(primeira.id);
    assert.equal(segunda.id, primeira.id, 'a repetida devolve a mesma linha');
    assert.equal(segunda.dia_mes, 30);
    assert.ok(segunda.proxima_execucao, 'datas calculadas pelo gatilho da tabela');
    assert.equal((await q(`select count(*)::int c from public.lancamentos_recorrentes where telefone='${tel}'`))[0].c, 1);
    assert.equal((await q(`select count(*)::int c from public.contas_a_pagar where telefone='${tel}'`))[0].c, 1, 'conta do mês gerada uma vez');
    await assert.rejects(inserir('5511900000000', 'Outro'), /outro telefone/);
    await db.exec('reset role');

    await db.exec('set role authenticated');
    await assert.rejects(inserir(tel, 'Internet'), /permission denied/);
    await db.exec('reset role');
  });
});
