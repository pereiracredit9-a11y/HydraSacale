import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdtempSync } from "node:fs";
import { Motor, normalizarConfig, compilar, normalizarFluxo, problemas, modeloConfig, configVazia } from "../lib/telegram-motor.mjs";
import { TelegramBots } from "../lib/telegram-bots.mjs";

const DIA = 86400000;
function falsos(config) {
  const envios = []; let relogio = Date.parse("2026-11-17T12:00:00Z"), n = 0;
  const api = {
    enviarTexto: async (chat, texto, extra) => { envios.push({ t: "texto", chat, texto, extra }); },
    enviarMidia: async (chat, tipo, m) => { envios.push({ t: "midia", chat, tipo, m }); },
    criarConvite: async () => ({ invite_link: "https://t.me/+convite" + (++n) }),
    removerMembro: async (c, u) => { envios.push({ t: "remover", c, u }); },
  };
  const pedidos = [], pix = { criar: async ({ centavos, etapa, descricao }) => { const p = { pedidoId: "ped-" + (pedidos.length + 1), codigo: "PIX" + (pedidos.length + 1), centavos, etapa, descricao }; pedidos.push(p); return p; } };
  const motor = () => new Motor({ bot: { vip_chat_id: "-100", fluxo: normalizarFluxo(config) }, api, pix, agora: () => new Date(relogio) });
  return { envios, pedidos, motor, mover: (min) => { relogio += min * 60000; }, agora: () => relogio };
}
const lead = () => ({ id: "l1", chat_id: "55", nome: "Maria Silva", estado: {} });
const botoes = (envio) => envio.extra.reply_markup.inline_keyboard.flat();
const cfg = (extra = {}) => ({
  versao: 2, boasVindas: [{ tipo: "mensagem", texto: "Oi {nome}!" }], previas: [{ tipo: "midia", texto: "Prévia", midia: { tipo: "foto", url: "https://x.com/a.jpg" } }],
  oferta: { texto: "Escolha:", textoPix: "Pague:", aoPagar: "Entre: {link}", planos: [{ id: "p1", nome: "Mensal", centavos: 4990, dias: 30 }, { id: "p2", nome: "Vitalício", centavos: 14990, dias: 0 }],
    packs: [{ id: "k1", nome: "Pack fotos", centavos: 1990, texto: "Seu pack!", midias: [{ tipo: "foto", url: "https://x.com/1.jpg" }, { tipo: "video", fileId: "AAA" }] }], followups: [{ minutos: 10, texto: "Ainda aí, {nome}?" }] },
  ...extra,
});

test("configuração por seção vira etapas e valida o que falta", () => {
  const c = normalizarConfig(cfg()), f = compilar(c);
  assert.deepEqual(f.etapas.map((e) => e.tipo), ["mensagem", "midia", "ofertas"]);
  assert.equal(f.etapas[2].itens.length, 3);
  assert.deepEqual(problemas(f, {}).filter((x) => /VIP/.test(x)).length, 1); // sem grupo vinculado
  assert.deepEqual(problemas(f, { vip_chat_id: "-1" }), []);
  assert.equal(normalizarConfig({ suporte: "  @@meu.suporte " }).suporte, "@meu.suporte");
  const vazio = problemas(compilar(configVazia()), {}); assert.match(vazio[0], /boas-vindas ou um plano/);
  assert.deepEqual(problemas(compilar(modeloConfig()), { vip_chat_id: "-1" }), []); // o modelo pronto é válido
});

test("plano com order bump: soma o valor, entrega o bônus e libera o VIP com validade", async () => {
  const c = cfg(); c.oferta.bump = { ativo: true, nome: "Bônus", centavos: 1000, texto: "Leva o bônus por {valor}?", entrega: "Seu bônus 🎁", midias: [] };
  const { envios, pedidos, motor } = falsos(c), m = motor(), l = lead();
  await m.iniciar(l);
  const menu = envios.at(-1); assert.equal(l.estado.status, "clique");
  assert.deepEqual(botoes(menu).map((b) => b.callback_data), ["o:2:0", "o:2:1", "o:2:2"]);
  assert.match(botoes(menu)[0].text, /Mensal — R\$\s?49,90 \(30 dias\)/);
  await m.clicarOferta(l, 2, 0);
  assert.equal(l.estado.fase, "bump"); assert.match(envios.at(-1).texto, /R\$\s?10,00/);
  assert.equal(await m.clicarOferta(l, 2, 1), false); // o menu já foi respondido
  await m.clicarBump(l, 2, true);
  assert.equal(pedidos[0].centavos, 5990); assert.equal(pedidos[0].etapa, 2); assert.match(pedidos[0].descricao, /Mensal \+ Bônus/);
  assert.equal(l.estado.status, "pix");
  await m.pago(l, { id: pedidos[0].pedidoId, etapa: 2 });
  assert.match(envios.some((e) => /Entre: https:\/\/t\.me\/\+convite1/.test(e.texto || "")) && "ok", /ok/);
  assert.ok(envios.some((e) => e.texto === "Seu bônus 🎁"));
  assert.equal(l.estado.status, "fim");
  assert.equal(l.estado.vipExpiraEm, new Date(Date.parse("2026-11-17T12:00:00Z") + 30 * DIA).toISOString());
  const n = envios.length; await m.pago(l, { id: pedidos[0].pedidoId, etapa: 2 }); assert.equal(envios.length, n); // aviso repetido não entrega de novo
});

test("pack entrega texto e mídias; sem bump o Pix sai direto; vitalício não expira", async () => {
  const { envios, pedidos, motor } = falsos(cfg()), m = motor(), l = lead();
  await m.iniciar(l); await m.clicarOferta(l, 2, 2);
  assert.equal(pedidos[0].centavos, 1990);
  await m.pago(l, { id: pedidos[0].pedidoId, etapa: 2 });
  assert.deepEqual(envios.slice(-3).map((e) => e.t === "midia" ? e.m : e.texto), ["Seu pack!", "https://x.com/1.jpg", "AAA"]);
  const g = falsos(cfg()), mv = g.motor(), lv = lead();
  await mv.iniciar(lv); await mv.clicarOferta(lv, 2, 1); await mv.pago(lv, { id: g.pedidos[0].pedidoId, etapa: 2 });
  assert.equal(lv.estado.vipExpiraEm, null); assert.equal(lv.proximo_em, null);
});

test("upsell recusado leva ao downsell; aceitar gera Pix e entrega a oferta", async () => {
  const c = cfg({ upsell: { ativo: true, texto: "Quer extra?", nome: "Extra", centavos: 3000, entrega: "Extra liberado", botaoSim: "Quero extra", botaoNao: "Não" },
    downsell: { ativo: true, texto: "Que tal por menos?", nome: "Extra lite", centavos: 1500, entrega: "Lite liberado" } });
  const { envios, pedidos, motor } = falsos(c), m = motor(), l = lead();
  await m.iniciar(l); await m.clicarOferta(l, 2, 0); await m.pago(l, { id: pedidos[0].pedidoId, etapa: 2 });
  assert.equal(l.estado.status, "clique"); assert.match(envios.at(-1).texto, /Quer extra\?/);
  assert.deepEqual(botoes(envios.at(-1)).map((b) => b.callback_data), ["o:3:0", "o:3:n"]);
  await m.clicarOferta(l, 3, "n");
  assert.match(envios.at(-1).texto, /menos/); assert.equal(l.estado.i, 4);
  await m.clicarOferta(l, 4, 0);
  assert.equal(pedidos[1].centavos, 1500);
  await m.pago(l, { id: pedidos[1].pedidoId, etapa: 4 });
  assert.equal(envios.at(-1).texto, "Lite liberado"); assert.equal(l.estado.status, "fim");
  assert.equal(l.estado.cliq["up:nao"], 1); assert.equal(l.estado.cliq["down:sim"], 1);
});

test("quem aceita o upsell não vê o downsell", async () => {
  const c = cfg({ upsell: { ativo: true, texto: "Extra?", nome: "Extra", centavos: 3000, entrega: "Extra liberado" }, downsell: { ativo: true, texto: "Lite?", nome: "Lite", centavos: 1500, entrega: "Lite liberado" } });
  const { envios, pedidos, motor } = falsos(c), m = motor(), l = lead();
  await m.iniciar(l); await m.clicarOferta(l, 2, 0); await m.pago(l, { id: pedidos[0].pedidoId, etapa: 2 });
  await m.clicarOferta(l, 3, 0); await m.pago(l, { id: pedidos[1].pedidoId, etapa: 3 });
  assert.ok(!envios.some((e) => /Lite\?/.test(e.texto || ""))); assert.equal(l.estado.status, "fim");
});

test("downsell por tempo: quem não paga a oferta principal recebe a oferta menor; o Pix antigo continua valendo", async () => {
  const c = cfg({ downsell: { ativo: true, texto: "Lite por menos?", nome: "Lite", centavos: 1500, entrega: "Lite liberado", apos: 60 } });
  const { envios, pedidos, motor, mover } = falsos(c), m = motor(), l = lead();
  await m.iniciar(l); await m.clicarOferta(l, 2, 0);
  mover(10); await m.tempo(l); assert.ok(envios.some((e) => /Ainda aí, Maria\?/.test(e.texto || ""))); // follow-up antes do downsell
  assert.ok(Date.parse(l.proximo_em) > 0);
  mover(55); await m.tempo(l);
  assert.match(envios.at(-1).texto, /Lite por menos\?/); assert.equal(l.estado.status, "clique"); assert.equal(l.estado.i, 3);
  await m.pago(l, { id: pedidos[0].pedidoId, etapa: 2 }); // pagou o Pix original depois
  assert.match(envios.some((e) => /Entre: /.test(e.texto || "")) && "ok", /ok/); assert.equal(l.estado.status, "fim"); // downsell some
});

test("assinatura: avisa com Pix antes de vencer, renova ao pagar, e depois de vencer remove e reconvida", async () => {
  const c = cfg({ assinatura: { renovar: true, avisoDias: 3, texto: "Renove: " } });
  const { envios, pedidos, motor, mover, agora } = falsos(c), m = motor(), l = lead();
  await m.iniciar(l); await m.clicarOferta(l, 2, 0); await m.pago(l, { id: pedidos[0].pedidoId, etapa: 2 });
  const vence = Date.parse(l.estado.vipExpiraEm);
  assert.equal(Date.parse(l.proximo_em), vence - 3 * DIA);
  mover(27 * 24 * 60 + 1); await m.tempo(l);
  assert.equal(pedidos[1].etapa, -1); assert.equal(pedidos[1].centavos, 4990); assert.match(envios.at(-1).texto, /Renove: /);
  await m.tempo(l); assert.equal(pedidos.length, 2); // aviso só uma vez
  await m.pago(l, { id: pedidos[1].pedidoId, etapa: -1 });
  assert.equal(Date.parse(l.estado.vipExpiraEm), vence + 30 * DIA); assert.match(envios.at(-1).texto, /renovada até/);
  // outra pessoa deixa vencer: é removida e, ao pagar a renovação, recebe convite novo
  const g = falsos(c), mg = g.motor(), lg = lead();
  await mg.iniciar(lg); await mg.clicarOferta(lg, 2, 0); await mg.pago(lg, { id: g.pedidos[0].pedidoId, etapa: 2 });
  g.mover(31 * 24 * 60); await mg.tempo(lg);
  assert.ok(g.envios.some((e) => e.t === "remover")); assert.equal(lg.estado.vipRevogado, true);
  await mg.pago(lg, { id: g.pedidos[1].pedidoId, etapa: -1 });
  assert.equal(lg.estado.vipRevogado, false); assert.match(g.envios.at(-1).texto, /convite\d+/);
});

// ---------- serviço: fluxos, vínculo de bots e análise ----------
const OWNER = "11111111-1111-4111-8111-111111111111", TOKEN = "123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
function servico() {
  const envios = [], api = new Proxy({}, { get: (_, n) => n === "then" ? undefined : async (...a) => { if (n === "getMe") return { username: "b_bot", first_name: "B" }; if (n === "criarConvite") return { invite_link: "https://t.me/+u" }; if (n === "enviarTexto") envios.push({ chat: a[0], texto: a[1], extra: a[2] }); return {}; } });
  const manager = { base: { dados: mkdtempSync(path.join(os.tmpdir(), "tgf-")) }, cloud: false, db: null, segredo: async () => "s".repeat(40) };
  const integ = { id: "22222222-2222-4222-8222-222222222222", usuario_id: OWNER, provedor: "nxgate", ativa: true, ambiente: "sandbox" };
  let pago = false;
  const pg = { store: { integracoes: async () => [integ], integracao: async () => integ }, credenciais: async () => ({ chave: "k" }),
    makeClient: () => ({ criar: async ({ centavos }) => ({ idTransaction: "TX" + centavos, paymentCode: "COPIA" + centavos }), consultar: async () => ({ transaction_id: "TX4990", currency: "BRL", amount: 49.9, status: pago ? "paid" : "waiting" }) }) };
  return { svc: new TelegramBots(manager, pg, { makeApi: () => api, dormir: async () => {} }), envios, pagar: () => { pago = true; } };
}
const upd = (texto, chat = 900, tipo = "private") => ({ message: { text: texto, chat: { id: chat, type: tipo }, from: { first_name: "Ana", username: "ana" } } });

test("fluxo compartilhado por dois bots: ativação, venda pelo menu e análise", async () => {
  const { svc, envios, pagar } = servico(), O = "https://x.vercel.app";
  const { bot: b1 } = await svc.criar(OWNER, { token: TOKEN }, O);
  await assert.rejects(svc.salvar(OWNER, b1.id, { ativo: true }, O), /Escolha um fluxo/);
  const { fluxo } = await svc.criarFluxo(OWNER, { nome: "Meu funil", modelo: true });
  await svc.salvar(OWNER, b1.id, { fluxoId: fluxo.id }, O);
  await assert.rejects(svc.salvar(OWNER, b1.id, { ativo: true }, O), /vincule o grupo/);
  const row = await svc.store.bot(b1.id); row.vip_chat_id = "-100"; await svc.store.salvarBot(row);
  await svc.salvar(OWNER, b1.id, { ativo: true }, O);
  await assert.rejects(svc.salvarFluxo("99999999-9999-4999-8999-999999999999", fluxo.id, { nome: "x" }), /não encontrado/i);

  const lista = await svc.listar(OWNER); assert.equal(lista.fluxos[0].botIds[0], b1.id); assert.equal(lista.bots[0].fluxoId, fluxo.id);
  await svc.webhook(row.id, row.segredo, row.segredo, upd("/start"), O);
  const menu = envios.find((e) => e.extra?.reply_markup?.inline_keyboard?.[0]?.[0]?.callback_data?.startsWith("o:"));
  assert.ok(menu, "mostrou o menu de planos");
  const cb = (data) => ({ callback_query: { id: "c", data, message: { chat: { id: 900 }, message_id: 5 } } });
  const idx = menu.extra.reply_markup.inline_keyboard[0][0].callback_data.split(":")[1];
  await svc.webhook(row.id, row.segredo, row.segredo, cb(`o:${idx}:1`), O); // escolhe o plano mensal (R$ 49,90) → pergunta do bump
  await svc.webhook(row.id, row.segredo, row.segredo, cb(`b:${idx}:0`), O); // recusa o bump → Pix de R$ 49,90
  assert.match(envios.at(-1).texto, /COPIA4990/);
  await svc.webhook(row.id, row.segredo, row.segredo, cb(`p:${idx}`), O);
  assert.match(envios.at(-1).texto, /Ainda não identificamos/);
  pagar(); await svc.webhook(row.id, row.segredo, row.segredo, cb(`p:${idx}`), O);
  assert.ok(envios.some((e) => /t\.me\/\+u/.test(e.texto || "")), "recebeu o convite");

  const a = await svc.analise(OWNER, fluxo.id);
  assert.equal(a.resumo.vendas, 1); assert.equal(a.resumo.receitaCentavos, 4990); assert.equal(a.resumo.vips, 1);
  assert.equal(a.conversoes.at(-1).total, 1); assert.equal(a.ranking[0].totalCentavos, 4990);
  assert.ok(a.botoes.some((b) => /Plano: VIP mensal/.test(b.nome)) && a.botoes.some((b) => b.chave === "bump:nao"));

  await svc.removerFluxo(OWNER, fluxo.id);
  const depois = (await svc.listar(OWNER)).bots[0]; assert.equal(depois.fluxoId, null); assert.equal(depois.ativo, false);
});

test("tempo em segundos, minutos, horas e dias: pausa curta é imediata, longa é agendada, follow-up respeita segundos", async () => {
  const c = cfg(); c.boasVindas = [{ tipo: "mensagem", texto: "A" }, { tipo: "espera", segundos: 5 }, { tipo: "mensagem", texto: "B" }, { tipo: "espera", segundos: 2 * 86400 }, { tipo: "mensagem", texto: "C" }];
  c.oferta.followups = [{ segundos: 90, texto: "Passaram 90 segundos" }];
  const g = falsos(c), dormidos = [], m = g.motor(); m.dormir = async (ms) => { dormidos.push(ms); };
  assert.equal(normalizarConfig(c).boasVindas[3].segundos, 172800); assert.equal(normalizarConfig({ boasVindas: [{ tipo: "espera", minutos: 3 }] }).boasVindas[0].segundos, 180); // fluxos antigos em minutos
  const l = lead(); await m.iniciar(l);
  assert.deepEqual(dormidos, [5000]); // pausa de 5 s: espera de verdade e segue
  assert.equal(l.estado.status, "espera"); assert.equal(l.estado.retomarEm, new Date(Date.parse("2026-11-17T12:00:00Z") + 2 * 86400000).toISOString());
  assert.deepEqual(g.envios.map((e) => e.texto), ["A", "B"]);
});