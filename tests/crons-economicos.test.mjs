// Gasto de CPU na Vercel: crons que só acordam com trabalho, commit só quando muda, rotas baratas.
// Banco em memória e servidor local; nada de produção, rede externa ou .env.
import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { IntegrationManager } from "../lib/integration-manager.mjs";
import { pastas, gravarJSON } from "../lib/util.mjs";
import { localParaUtc, proximoOficial, temPendencia, impressaoEstado } from "../lib/contexto-agenda.mjs";

const ler = (f) => fs.readFile(new URL("../" + f, import.meta.url), "utf8");
const CHAVES = ["usuario_id", "integracao_id", "conta_id"];

function bancoMemoria({ semAgenda = false } = {}) {
  const tables = { estudio_integracoes: [], estudio_contextos: [], estudio_contexto_agenda: [] }, escritas = [];
  return { tables, escritas, from(name) {
    let op = "read", values, one = false, ret = false; const filters = [];
    const q = { select() { ret = true; return q; }, order() { return q; }, eq(k, v) { filters.push([k, v]); return q; }, maybeSingle() { one = true; return q; }, single() { one = true; return q; },
      insert(v) { op = "insert"; values = v; return q; }, update(v) { op = "update"; values = v; return q; }, upsert(v) { op = "upsert"; values = v; return q; },
      then(resolve, reject) {
        try {
          if (semAgenda && name === "estudio_contexto_agenda") return Promise.resolve({ data: null, error: { code: "42P01", message: "relation estudio_contexto_agenda does not exist" } }).then(resolve, reject);
          let rows = tables[name].filter((r) => filters.every(([k, v]) => r[k] === v));
          if (op !== "read") escritas.push(name + ":" + op);
          if (op === "insert") { rows = [structuredClone(values)]; tables[name].push(rows[0]); }
          if (op === "update") rows.forEach((r) => Object.assign(r, structuredClone(values)));
          if (op === "upsert") { const i = tables[name].findIndex((r) => CHAVES.every((k) => r[k] === values[k])); if (i >= 0) tables[name][i] = structuredClone(values); else tables[name].push(structuredClone(values)); }
          return Promise.resolve({ data: one ? structuredClone(rows[0] || null) : ret ? structuredClone(rows) : null, error: null }).then(resolve, reject);
        } catch (e) { return Promise.reject(e).then(resolve, reject); }
      } };
    return q;
  } };
}
async function nuvem(t, opcoes) {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "estudio-cron-test-")), db = bancoMemoria(opcoes), raizes = [];
  t.after(async () => { for (const r of [...raizes, base]) await fs.rm(r, { recursive: true, force: true }); });
  const env = { VERCEL: "1", ZERNIO_TOKEN_ENCRYPTION_KEY: "fixture-segredo-longo-12345678901234567890" };
  const manager = new IntegrationManager(pastas(base), { env, client: db, makeClient: () => ({ contas: async () => [{ _id: "acct", platform: "instagram", username: "ana" }], perfis: async () => [] }) });
  const r = await manager.criar("owner", { nome: "Nuvem", token: "fixture-token-1234567890" });
  const abrir = async () => { const c = await manager.contexto("owner", r.id, "acct"); raizes.push(c.raiz); return c; };
  const escritasContexto = () => db.escritas.filter((e) => e.startsWith("estudio_contextos")).length;
  return { manager, db, r, abrir, escritasContexto };
}

// ---------- índice (lib/contexto-agenda.mjs) ----------
test("horário local do post vira UTC no fuso da conta", () => {
  assert.equal(new Date(localParaUtc("2026-11-27T20:30", "America/Sao_Paulo")).toISOString(), "2026-11-27T23:30:00.000Z");
  assert.equal(new Date(localParaUtc("2026-07-01T09:00", "Europe/Lisbon")).toISOString(), "2026-07-01T08:00:00.000Z");
  assert.equal(new Date(localParaUtc("2026-11-27T20:30", "Fuso/Inexistente")).toISOString(), "2026-11-27T23:30:00.000Z", "fuso inválido cai em São Paulo");
  assert.equal(localParaUtc("amanhã"), null);
});
test("próximo post oficial: menor data entre agendados e publicando; cancelados e publicados não contam", () => {
  const c = { status: "cancelled", body: { scheduledFor: "2026-11-01T00:00" } };
  const posts = {
    a: { status: "scheduled", createdAt: "2026-11-27T10:00:00Z", body: { scheduledFor: "2026-11-28T09:00", timezone: "America/Sao_Paulo" } },
    b: { status: "scheduled", createdAt: "2026-11-27T10:00:00Z", body: { scheduledFor: "2026-11-27T21:00", timezone: "America/Sao_Paulo" } },
    c, d: { status: "published", body: { scheduledFor: "2026-11-01T00:00" } },
  };
  assert.equal(proximoOficial({ posts }), "2026-11-28T00:00:00.000Z");
  assert.equal(proximoOficial({ posts: { x: { status: "publishing", createdAt: "2026-11-27T12:00:00Z", body: { publishNow: true } } } }), "2026-11-27T12:00:00.000Z", "estável: usa a criação, não 'agora'");
  assert.equal(proximoOficial({ posts: { c } }), null); assert.equal(proximoOficial(undefined), null);
});
test("pendência: agendado, entrega na fila, maturador automático ou post oficial; vazio = sem pendência", () => {
  assert.equal(temPendencia({ itens: [{ status: "publicado" }, { status: "pronto" }], extras: { "notificacoes.json": { entregas: [] } }, config: {} }), false);
  for (const e of [{ itens: [{ status: "agendado" }] }, { extras: { "notificacoes.json": { entregas: [{ id: 1 }] } } }, { config: { maturador: { fluxos: [{ status: "ativo", execucao: { modo: "automatico" } }] } } }, { config: { officialState: { posts: { a: { status: "scheduled", body: { publishNow: true } } } } } }])
    assert.equal(temPendencia(e), true, JSON.stringify(e));
  assert.equal(temPendencia(null), true, "na dúvida, confere");
});
test("impressão ignora só a hora da última consulta de alertas", () => {
  const e = (h, n) => ({ extras: { "notificacoes.json": { ultimaVerificacao: h, estadoAlertas: { n } } } });
  assert.equal(impressaoEstado(e("2026-11-27T10:00Z", 1)), impressaoEstado(e("2026-11-27T11:00Z", 1)));
  assert.notEqual(impressaoEstado(e("2026-11-27T10:00Z", 1)), impressaoEstado(e("2026-11-27T10:00Z", 2)));
});

// ---------- commit só quando muda (lib/integration-manager.mjs) ----------
test("commit grava na 1ª vez e quando muda; sem mudança (ou só ultimaVerificacao) não grava o workspace", async (t) => {
  const x = await nuvem(t);
  const a = await x.abrir(); assert.equal(await x.manager.commit(a), true, "primeira gravação cria a linha"); assert.equal(x.escritasContexto(), 1);
  assert.equal(await x.manager.commit(a), false); assert.equal(x.escritasContexto(), 1, "repetir commit não regrava");
  const b = await x.abrir(); assert.equal(await x.manager.commit(b), false, "abrir e fechar sem mudar não regrava"); assert.equal(x.escritasContexto(), 1);
  const arq = path.join(b.estudio.p.dados, "notificacoes.json");
  await gravarJSON(arq, { estadoAlertas: { fila: false }, ultimaVerificacao: "2026-11-27T10:00:00.000Z" }); assert.equal(await x.manager.commit(b), true, "alerta novo grava");
  await gravarJSON(arq, { estadoAlertas: { fila: false }, ultimaVerificacao: "2026-11-27T10:05:00.000Z" });
  assert.equal(await x.manager.commit(b), false, "só a hora da consulta mudou"); assert.equal(x.escritasContexto(), 2);
  await b.estudio.gravarMarca({ nome: "Nova marca" }); assert.equal(await x.manager.commit(b), true); assert.equal(x.escritasContexto(), 3);
  assert.equal(x.db.tables.estudio_contextos[0].revision, 3);
  const c = await x.abrir(); assert.equal((await c.estudio.marca()).nome, "Nova marca"); assert.equal(c.revision, 3);
  const d = await x.abrir(); await c.estudio.gravarMarca({ nome: "Da janela C" }); await d.estudio.gravarMarca({ nome: "Da janela D" });
  await x.manager.commit(c); await assert.rejects(x.manager.commit(d), (e) => e.status === 409, "conflito entre janelas continua protegido");
});
test("índice dos crons: pendente e próximo post oficial, gravados só quando mudam (ou quando o cron força)", async (t) => {
  const x = await nuvem(t), agenda = () => x.db.tables.estudio_contexto_agenda, upserts = () => x.db.escritas.filter((e) => e === "estudio_contexto_agenda:upsert").length;
  const a = await x.abrir(); await x.manager.commit(a);
  assert.equal(agenda().length, 1); assert.equal(agenda()[0].pendente, false); assert.equal(agenda()[0].oficial, false);
  for (const k of Object.keys(agenda()[0])) assert.ok(["usuario_id", "integracao_id", "conta_id", "oficial", "proximo_oficial", "pendente", "atualizado_em"].includes(k), "só datas e flags: " + k);
  await x.manager.commit(a); assert.equal(upserts(), 1, "nada mudou: não regrava o índice");
  await x.manager.commit(a, { agenda: true }); assert.equal(upserts(), 2, "cron força a conferência do índice");
  await a.estudio.itens.salvar({ id: "post-agendado", titulo: "x", status: "agendado", quando: "2026-11-28T10:00", zernio: { postId: "z1" }, midias: [], redes: { instagram: true } });
  await x.manager.commit(a); assert.equal(agenda()[0].pendente, true);
  const b = await x.abrir(); b.officialConnectionId = "conexao";
  await b.estudio.gravarConfig({ ...await b.estudio.config(), officialState: { posts: { p: { status: "scheduled", createdAt: "2026-11-27T10:00:00Z", body: { scheduledFor: "2026-11-27T20:30", timezone: "America/Sao_Paulo" } } } } });
  await x.manager.commit(b); assert.equal(agenda()[0].oficial, true); assert.equal(agenda()[0].proximo_oficial, "2026-11-27T23:30:00.000Z");
  assert.ok(!JSON.stringify(agenda()).includes("fixture-token"), "índice sem token");
});
test("sem a migração 024 o commit continua funcionando e o cron confere todas as contas", async (t) => {
  const x = await nuvem(t, { semAgenda: true }), erros = []; const original = console.error; console.error = (...a) => erros.push(a.join(" ")); t.after(() => { console.error = original; });
  const a = await x.abrir(); await a.estudio.gravarMarca({ nome: "Sem 024" }); assert.equal(await x.manager.commit(a), true);
  await x.manager.commit(a, { agenda: true }); assert.equal(erros.length, 1, "aviso uma vez só");
  assert.equal((await x.manager.semPendencia()).size, 0);
  const vistos = []; for await (const c of x.manager.todosContextos({ soPendentes: true })) vistos.push(c.accountId); assert.deepEqual(vistos, ["acct"]);
});
test("cron de hora em hora pula contas sem pendência; o diário (sem filtro) confere todas", async (t) => {
  const x = await nuvem(t); const a = await x.abrir(); await x.manager.commit(a);
  assert.equal(x.db.tables.estudio_contexto_agenda[0].pendente, false);
  const listar = async (o) => { const v = []; for await (const c of x.manager.todosContextos(o)) v.push(c.accountId); return v; };
  assert.deepEqual(await listar({ soPendentes: true }), []); assert.deepEqual(await listar(), ["acct"]);
  x.db.tables.estudio_contexto_agenda[0].pendente = true; assert.deepEqual(await listar({ soPendentes: true }), ["acct"]);
});

// ---------- servidor ----------
for (const key of ["VERCEL", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY"]) process.env[key] = "";
const { iniciar } = await import("../server.mjs");
test("/api/postar na nuvem responde antes de login e workspace", async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "estudio-postar-test-")); t.after(() => fs.rm(base, { recursive: true, force: true }));
  const real = new IntegrationManager(pastas(base), { env: {} }); real.cloud = true;
  const acessos = []; let gravando = false;
  const integracoes = new Proxy(real, { get(alvo, k, r) { if (gravando && typeof k === "string") acessos.push(k); return Reflect.get(alvo, k, r); } });
  const { srv, porta } = await iniciar(0, 0, { integracoes }); t.after(() => { srv.closeAllConnections(); srv.close(); });
  gravando = true; const antes = acessos.length;
  const headers = { "x-estudio": "1" }; // o painel real manda; a trava anti-CSRF (barata) continua na frente
  const g = await fetch(`http://127.0.0.1:${porta}/api/postar?desde=0`, { headers }), p = await fetch(`http://127.0.0.1:${porta}/api/postar`, { method: "POST", headers });
  assert.equal(g.status, 200); assert.equal(p.status, 200);
  const jg = await g.json(); assert.deepEqual(jg.novos, []); assert.equal(jg.nuvem, true); assert.equal(typeof jg.agora, "number");
  assert.deepEqual((await p.json()).novos, []); assert.equal(g.headers.get("cache-control"), "no-store");
  assert.deepEqual([...new Set(acessos.slice(antes))], ["cloud"], "não abriu contexto, registros nem login");
});
test("servidor: commit do tick oficial fora do comentário, cron com ?pendentes=1, entrega só com alerta novo, cache versionado", async () => {
  const s = await ler("server.mjs");
  assert.doesNotMatch(s, /\/\/[^\n]*integracoes\.commit\(ctx\)/, "nenhum commit escondido em comentário");
  const tick = s.slice(s.indexOf("caminho === '/api/instagram/cron'"), s.indexOf("caminho === '/api/instagram/webhook'"));
  assert.match(tick, /\n\s*await integracoes\.commit\(ctx, \{ agenda: true \}\);/);
  assert.match(s, /atualizarContextos\(\{ soPendentes: url\.searchParams\.get\("pendentes"\) === "1" \}\)/);
  assert.match(s, /conferido\?\.eventos > 0\) contextoHTTP\.getStore\(\)\.entregarAlertas = estudio/);
  assert.match(s, /const CACHE_VERSIONADO = "public, max-age=31536000, s-maxage=31536000, immutable"/);
  assert.match(s, /bio-midia[^\n]*CACHE_VERSIONADO\)/); assert.match(s, /bio-img[\s\S]{0,400}"Cache-Control":CACHE_VERSIONADO/);
  const i = s.indexOf('caminho.startsWith("/bio/")'), bio = s.slice(i, i + 400);
  assert.doesNotMatch(bio, /immutable/, "a página da bio continua com cache curto");
});
test("workflow de alertas de hora em hora e só contas com pendência", async () => {
  const y = await ler(".github/workflows/alertas.yml");
  assert.match(y, /cron: '23 \* \* \* \*'/); assert.doesNotMatch(y, /\*\/5/); assert.match(y, /caminho='\/api\/cron\?pendentes=1'/); assert.match(y, /date -u \+%H[\s\S]*caminho='\/api\/cron'/);
});
test("migração 024: Instagram só com post vencido (ou de hora em hora), vendas só com fila ou às 20h, URL no Vault", async () => {
  const sql = await ler("supabase/migracao-024-crons-economicos.sql");
  assert.match(sql, /create table if not exists public\.estudio_contexto_agenda/); assert.match(sql, /enable row level security/); assert.match(sql, /revoke all on public\.estudio_contexto_agenda from anon, authenticated/);
  assert.match(sql, /cron\.unschedule\(jobname\)[\s\S]*'estudio-instagram-official-minute'[\s\S]*'estudio-vendas-push'/);
  const vencidos = sql.slice(sql.indexOf("cron.schedule('estudio-instagram-official-vencidos'"), sql.indexOf("cron.schedule('estudio-instagram-official-hora'"));
  assert.match(vencidos, /proximo_oficial <= now\(\)/); assert.match(vencidos, /interval '5 minutes'/); assert.match(vencidos, /limit 20/); assert.match(vencidos, /from vencidos/);
  assert.match(vencidos, /name = 'estudio_site_url'/); assert.match(vencidos, /\/api\/instagram\/cron/);
  assert.match(sql, /'estudio-instagram-official-hora', '7 \* \* \* \*'/);
  const vendas = sql.slice(sql.indexOf("'estudio-vendas-push', '* * * * *'"));
  assert.match(vendas, /where exists \(select 1 from public\.estudio_venda_push_entregas where estado = 'pendente' and proxima_em <= now\(\)\)/);
  assert.match(vendas, /America\/Sao_Paulo', 'HH24:MI'\) between '20:00' and '20:02'/);
  assert.match(sql, /vault\.update_secret\(\(select id from vault\.secrets where name = 'estudio_site_url'\)/, "como trocar a URL");
  assert.doesNotMatch(sql, /Bearer [A-Za-z0-9]{16,}|eyJ[A-Za-z0-9_-]{10,}/, "sem segredo literal");
  for (const antiga of ["supabase/migracao-010-instagram-official-cron.sql", "supabase/migracao-022-vendas-push-agendamento.sql"]) assert.match(await ler(antiga), /\* \* \* \* \*/, "antigas intactas: " + antiga);
});
