import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdtempSync, writeFileSync } from "node:fs";
import { TelegramBots } from "../lib/telegram-bots.mjs";
import { TelegramStore } from "../lib/telegram-store.mjs";
import { janela, agregarDados, registrarFollowup, nomePlano, diaBR, LIM_ULTIMAS } from "../lib/telegram-dados.mjs";

const EU = "11111111-1111-4111-8111-111111111111", OUTRO = "99999999-9999-4999-8999-999999999999";
const B1 = "b1000000-0000-4000-8000-000000000001", B2 = "b2000000-0000-4000-8000-000000000002", BX = "bx000000-0000-4000-8000-00000000000x";
const AGORA = Date.parse("2026-12-02T15:00:00Z"); // 12h em Brasília
const iso = (s) => new Date(s).toISOString();
const bots = [{ id: B1, usuario_id: EU, nome: "Bot A", username: "a_bot" }, { id: B2, usuario_id: EU, nome: "Bot B", username: "b_bot" }, { id: BX, usuario_id: OUTRO, nome: "Alheio", username: "x" }];
const lead = (id, bot, criado, estado = {}, dono = EU) => ({ id, bot_id: bot, usuario_id: dono, criado_em: iso(criado), atualizado_em: iso(criado), estado });
const ped = (id, bot, leadId, centavos, status, criado, pago = null, extra = {}) => ({ id, bot_id: bot, lead_id: leadId, usuario_id: extra.dono || EU, etapa: 0, centavos, transaction_id: extra.tx || "TX" + id, status, criado_em: iso(criado), pago_em: pago && iso(pago) });

test("janela: períodos começam à meia-noite de Brasília e período inválido vira 30d", () => {
  assert.equal(janela("hoje", AGORA).desde, "2026-12-02T03:00:00.000Z");
  assert.equal(janela("7d", AGORA).desde, "2026-11-26T03:00:00.000Z");
  assert.equal(janela("tudo", AGORA).desde, null);
  assert.equal(janela("xyz", AGORA).periodo, "30d");
  assert.equal(janela(null, AGORA).desde, "2026-11-03T03:00:00.000Z");
  // 23h30 de Brasília do dia 1 ainda é dia 1 (já é dia 2 em UTC)
  assert.equal(diaBR(Date.parse("2026-12-02T02:30:00Z")), "2026-12-01");
  assert.equal(janela("hoje", Date.parse("2026-12-02T02:30:00Z")).desde, "2026-12-01T03:00:00.000Z");
});

test("contagens: starts, Pix, vendas, abandono, pendentes, conversão e ticket", () => {
  const leads = [
    lead("L1", B1, "2026-12-01T12:00:00Z"),               // gerou Pix e pagou
    lead("L2", B1, "2026-12-01T13:00:00Z"),               // gerou Pix e não pagou (pendente, < 24h)
    lead("L3", B2, "2026-12-02T10:00:00Z"),               // não gerou Pix
    lead("L4", B2, "2026-11-28T10:00:00Z"),               // gerou Pix antigo (expirado) e não pagou
    lead("L5", B2, "2026-11-28T11:00:00Z", { pago: ["antigo"] }), // pago registrado no estado
    lead("L0", B1, "2026-10-01T10:00:00Z"),               // fora do período de 7d
  ];
  const pedidos = [
    ped("P1", B1, "L1", 2990, "paid", "2026-12-01T12:05:00Z", "2026-12-01T12:06:00Z"),
    ped("P2", B1, "L2", 1990, "waiting", "2026-12-02T01:00:00Z"),
    ped("P3", B2, "L4", 4990, "waiting", "2026-11-28T10:10:00Z"),
    ped("P4", B1, "L0", 1000, "paid", "2026-10-01T10:00:00Z", "2026-11-30T10:00:00Z"), // criado antes, pago no período
    ped("P5", B2, "L5", 5000, "paid", "2026-11-29T10:00:00Z", "2026-11-29T10:01:00Z", { tx: "rvl:USD:abc" }), // outra moeda
  ];
  const r = agregarDados({ owner: EU, ...janela("7d", AGORA), agora: AGORA, bots, leads, pedidos, planoDe: (p) => (p.centavos === 2990 ? "Mensal" : "Outro") });
  const t = r.totais;
  assert.equal(t.starts, 5);
  assert.equal(t.pixGerados, 3);          // P1, P2, P3 (P5 não é Pix; P4 foi criado fora)
  assert.equal(t.pixPagos, 1);
  assert.equal(t.conversaoPct, 33.3);
  assert.equal(t.vendas, 3);              // P1, P4, P5
  assert.equal(t.receitaCentavos, 3990);  // só BRL: P1 + P4
  assert.equal(t.ticketMedioCentavos, 1995);
  assert.equal(t.abandono, 3);            // L2 e L4 (Pix sem pagar) + L3 (sem Pix)
  assert.equal(t.abandonoPct, 60);
  assert.equal(t.pendentes, 1);           // P2; P3 já passou de 24h
  assert.equal(t.pendentesCentavos, 1990);
  assert.equal(r.serie.length, 7);
  assert.deepEqual(r.serie.at(-1), { dia: "2026-12-02", starts: 1, pixGerados: 0, vendas: 0, receitaCentavos: 0 });
  assert.equal(r.serie.find((d) => d.dia === "2026-12-01").pixGerados, 2); // P1 + P2 (P2 às 01h UTC do dia 2 = 22h do dia 1 em Brasília)
  assert.equal(r.serie.find((d) => d.dia === "2026-12-02").pixGerados, 0);
  assert.deepEqual(r.porBot.find((b) => b.botId === B1), { botId: B1, nome: "Bot A", username: "a_bot", starts: 2, pixGerados: 2, vendas: 2, receitaCentavos: 3990 });
  assert.deepEqual(r.financeiro.porPlano[0], { nome: "Mensal", vendas: 1, receitaCentavos: 2990 });
  assert.deepEqual(r.financeiro.ultimas.map((u) => u.status), ["pendente", "pago", "pago", "pago", "expirado"]);
  assert.equal(r.financeiro.ultimas[0].botNome, "Bot A");
});

test("follow-ups: campanhas (estado.rmk) e automáticos (estado.fupDias) só dentro do período", () => {
  const e = {}; registrarFollowup(e, Date.parse("2026-12-02T02:00:00Z")); registrarFollowup(e, Date.parse("2026-12-02T12:00:00Z"));
  assert.deepEqual(e.fupDias, { "2026-12-01": 1, "2026-12-02": 1 });
  const l = lead("L1", B1, "2026-10-01T00:00:00Z", { rmk: { camp1: "2026-12-02T11:00:00.000Z", velha: "2026-10-01T00:00:00.000Z", voltou: 2, voltouEm: "2026-12-02T11:00:00.000Z" }, ...e });
  assert.equal(agregarDados({ owner: EU, ...janela("hoje", AGORA), agora: AGORA, bots, leads: [l] }).totais.followups, 2);
  assert.equal(agregarDados({ owner: EU, ...janela("7d", AGORA), agora: AGORA, bots, leads: [l] }).totais.followups, 3);
  assert.equal(agregarDados({ owner: EU, ...janela("tudo", AGORA), agora: AGORA, bots, leads: [l] }).totais.followups, 4);
  const muitos = {}; for (let i = 0; i < 130; i++) registrarFollowup(muitos, AGORA - i * 86400_000);
  assert.equal(Object.keys(muitos.fupDias).length, 120);
});

test("isolamento: bots, leads e pedidos de outra conta não entram", () => {
  const leads = [lead("L1", B1, "2026-12-02T10:00:00Z"), lead("LX", BX, "2026-12-02T10:00:00Z", {}, OUTRO), lead("LY", B1, "2026-12-02T10:00:00Z", {}, OUTRO)];
  const pedidos = [ped("P1", BX, "LX", 9990, "paid", "2026-12-02T10:00:00Z", "2026-12-02T10:00:00Z", { dono: OUTRO })];
  const r = agregarDados({ owner: EU, ...janela("hoje", AGORA), agora: AGORA, bots, leads, pedidos });
  assert.equal(r.totais.starts, 1);
  assert.equal(r.totais.vendas, 0);
  assert.deepEqual(r.porBot.map((b) => b.botId).sort(), [B1, B2]);
});

test("nome do plano: fluxo linear (com bump), grafo e renovação", () => {
  const lin = { etapas: [{ tipo: "ofertas", bump: { nome: "Extra", centavos: 500 }, itens: [{ nome: "Mensal", centavos: 1990 }, { nome: "Anual", centavos: 9990 }] }] };
  assert.equal(nomePlano({ etapa: 0, centavos: 9990 }, lin), "Anual");
  assert.equal(nomePlano({ etapa: 0, centavos: 2490 }, lin), "Mensal + Extra");
  assert.equal(nomePlano({ etapa: -1, centavos: 1990 }, lin), "Renovação");
  assert.equal(nomePlano({ etapa: 3, centavos: 1 }, lin), "Plano sem nome");
  const gr = { grafo: { nos: [{ tipo: "mensagem" }, { tipo: "pix", nome: "VIP", centavos: 2990 }] } };
  assert.equal(nomePlano({ etapa: 1, centavos: 2990 }, gr), "VIP");
  assert.equal(nomePlano({ etapa: 0, centavos: 2990 }, gr), "VIP");
  assert.equal(nomePlano({ etapa: 0, centavos: 1 }, null), "Plano sem nome");
});

// Supabase falso que, como o PostgREST real, devolve no máximo 1000 linhas por consulta mesmo com .limit() alto.
function supabaseFalso(tabelas) {
  return {
    from(tabela) {
      const f = [], st = { de: 0, ate: Infinity, cols: "*" };
      const q = {
        select(c) { st.cols = c; return q; },
        eq(k, v) { f.push((r) => r[k] === v); return q; },
        gte(k, v) { f.push((r) => r[k] != null && r[k] >= v); return q; },
        or(expr) { const partes = expr.split(",").map((s) => { const [, k, v] = s.match(/^([^.]+)\.gte\.(.*)$/); return { k, v: v.replace(/^"|"$/g, "") }; }); f.push((r) => partes.some(({ k, v }) => r[k] != null && r[k] >= v)); return q; },
        order(k) { st.ordem = k; return q; },
        range(a, b) { st.de = a; st.ate = b; return q; },
        limit() { return q; },
        then(ok, erro) {
          let linhas = (tabelas[tabela] || []).filter((r) => f.every((fn) => fn(r)));
          if (st.ordem) linhas = [...linhas].sort((a, b) => String(a[st.ordem]).localeCompare(String(b[st.ordem])));
          linhas = linhas.slice(st.de, Math.min(st.ate + 1, st.de + 1000)); // corte de 1000 linhas
          if (st.cols !== "*") linhas = linhas.map((r) => Object.fromEntries(st.cols.split(",").map((c) => { const [al, exp] = c.includes(":") ? c.split(":") : [c, c]; const [col, chave] = exp.split("->"); return [al, chave ? r[col]?.[chave] ?? null : r[col]]; })));
          return Promise.resolve({ data: linhas, error: null }).then(ok, erro);
        },
      };
      return q;
    },
  };
}

test("mais de 1000 linhas: a leitura na nuvem pagina e não perde dados", async () => {
  const leads = [], pedidos = [];
  for (let i = 0; i < 2500; i++) {
    const id = "L" + String(i).padStart(5, "0");
    leads.push(lead(id, B1, "2026-12-02T10:00:00Z", { rmk: { c1: "2026-12-02T11:00:00.000Z" }, segredo: "não deve vir" }));
    if (i < 1700) pedidos.push(ped("P" + String(i).padStart(5, "0"), B1, id, 1000, i < 1200 ? "paid" : "waiting", "2026-12-02T10:30:00Z", i < 1200 ? "2026-12-02T10:31:00Z" : null));
  }
  leads.push(lead("LX", BX, "2026-12-02T10:00:00Z", {}, OUTRO));
  const db = supabaseFalso({ estudio_telegram_bots: bots, estudio_telegram_leads: leads, estudio_telegram_pedidos: pedidos });
  const manager = { base: { dados: mkdtempSync(path.join(os.tmpdir(), "tgd-")) }, cloud: true, db, segredo: async () => "s".repeat(40) };
  const store = new TelegramStore(manager);
  const ls = await store.leadsParaDados(EU, "2026-12-02T03:00:00.000Z");
  assert.equal(ls.linhas.length, 2500);
  assert.equal(ls.completo, true);
  assert.equal(ls.linhas[0].estado.segredo, undefined); // só rmk, fupDias e pago vêm do estado
  assert.equal(ls.linhas[0].estado.rmk.c1, "2026-12-02T11:00:00.000Z");
  const svc = new TelegramBots(manager, { store: { integracoes: async () => [] } }, { store, makeApi: () => ({}), agora: () => new Date(AGORA) });
  const r = await svc.dados(EU, "hoje");
  assert.equal(r.totais.starts, 2500);
  assert.equal(r.totais.pixGerados, 1700);
  assert.equal(r.totais.vendas, 1200);
  assert.equal(r.totais.receitaCentavos, 1_200_000);
  assert.equal(r.totais.followups, 2500);
  assert.equal(r.totais.abandono, 1300);
  assert.equal(r.totais.pendentes, 500);
  assert.equal(r.financeiro.ultimas.length, LIM_ULTIMAS);
  assert.equal(r.incompleto, undefined);
});

test("modo local: dono logado vê só os próprios dados, e período antigo fica de fora", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "tgd-local-"));
  writeFileSync(path.join(dir, "telegram-bots.json"), JSON.stringify({
    bots: bots.map((b) => ({ ...b, fluxo: { etapas: [] } })),
    leads: [lead("L1", B1, "2026-12-02T10:00:00Z"), lead("L2", B2, "2026-09-01T10:00:00Z"), lead("LX", BX, "2026-12-02T10:00:00Z", {}, OUTRO)],
    pedidos: [ped("P1", B1, "L1", 1990, "paid", "2026-12-02T10:10:00Z", "2026-12-02T10:11:00Z"), ped("PX", BX, "LX", 9990, "paid", "2026-12-02T10:10:00Z", "2026-12-02T10:11:00Z", { dono: OUTRO })],
    fluxos: [], codigos: [], biblioteca: [],
  }));
  const manager = { base: { dados: dir }, cloud: false, db: null, segredo: async () => "s".repeat(40) };
  const svc = new TelegramBots(manager, { store: { integracoes: async () => [] } }, { makeApi: () => ({}), agora: () => new Date(AGORA) });
  const r = await svc.dados(EU, "30d");
  assert.equal(r.periodo, "30d");
  assert.equal(r.totais.starts, 1);
  assert.equal(r.totais.vendas, 1);
  assert.equal(r.totais.receitaCentavos, 1990);
  assert.equal(r.porBot.length, 2);
  assert.equal(r.serie.length, 30);
  const tudo = await svc.dados(EU, "tudo");
  assert.equal(tudo.totais.starts, 2);
  assert.equal(tudo.serie[0].dia, "2026-09-01");
  const outro = await svc.dados(OUTRO, "30d");
  assert.equal(outro.totais.receitaCentavos, 9990);
  assert.equal(outro.porBot.length, 1);
});
