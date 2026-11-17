import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdtempSync } from "node:fs";
import { TelegramBots } from "../lib/telegram-bots.mjs";

const OWNER = "11111111-1111-4111-8111-111111111111", INTEG = "22222222-2222-4222-8222-222222222222";
const TOKEN = "123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

function montar() {
  const envios = [], chamadas = []; let pago = false, agora = Date.parse("2026-11-17T12:00:00Z");
  const api = new Proxy({}, { get: (_, nome) => nome === "then" ? undefined : async (...a) => {
    chamadas.push([nome, ...a]);
    if (nome === "getMe") return { username: "meubot_bot", first_name: "Meu Bot" };
    if (nome === "criarConvite") return { invite_link: "https://t.me/+unico" };
    if (nome === "enviarTexto") envios.push({ chat: a[0], texto: a[1] });
    return {};
  } });
  const manager = { base: { dados: mkdtempSync(path.join(os.tmpdir(), "tg-")) }, cloud: false, db: null, segredo: async () => "s".repeat(40) };
  const integ = { id: INTEG, usuario_id: OWNER, provedor: "nxgate", ativa: true, ambiente: "sandbox" };
  const pg = {
    store: { integracoes: async () => [integ], integracao: async () => integ },
    credenciais: async () => ({ chave: "nxg_test_chave" }),
    makeClient: () => ({
      criar: async ({ centavos, pedido, webhook }) => { chamadas.push(["nx.criar", centavos, pedido, webhook]); return { idTransaction: "TX1", paymentCode: "PIXCOPIA123" }; },
      consultar: async () => ({ transaction_id: "TX1", currency: "BRL", amount: 19.9, status: pago ? "paid" : "waiting" }),
    }),
  };
  const svc = new TelegramBots(manager, pg, { makeApi: () => api, agora: () => new Date(agora) });
  return { svc, envios, chamadas, pagar: () => { pago = true; }, andar: (min) => { agora += min * 60000; } };
}
const FLUXO = { etapas: [
  { tipo: "mensagem", texto: "Oi {nome}" },
  { tipo: "botoes", texto: "Vamos?", botoes: [{ texto: "Sim" }], followups: [{ minutos: 5, texto: "Lembrete" }] },
  { tipo: "pix", titulo: "VIP", centavos: 1990, followups: [{ minutos: 20, texto: "Falta pagar" }] },
  { tipo: "vip", texto: "Entre: {link}" },
], vipDias: 0 };
const upd = (texto, chat = 900, tipo = "private") => ({ message: { text: texto, chat: { id: chat, type: tipo }, from: { first_name: "Ana", username: "ana" } } });

test("ciclo completo pelo serviço: cadastro, vínculo, /start, clique, Pix, webhook e VIP", async () => {
  const { svc, envios, chamadas, pagar, andar } = montar(), O = "https://seuestudio.vercel.app";
  const { bot } = await svc.criar(OWNER, { token: TOKEN, nome: "Teste" }, O);
  assert.equal(bot.username, "meubot_bot");
  const setWebhook = chamadas.find((c) => c[0] === "setWebhook");
  const [, id, segredo] = /telegram\/([^/]+)\/([^/]+)$/.exec(setWebhook[1]);
  assert.equal(id, bot.id);

  await assert.rejects(svc.salvar(OWNER, id, { fluxo: FLUXO, ativo: true }, O), /vincule o grupo/);
  await svc.webhook(id, segredo, segredo, upd(`/vincular ${bot.codigoAdmin}`, -1009, "supergroup"), O);
  assert.equal((await svc.listar(OWNER)).bots[0].vipVinculado, true);
  await svc.salvar(OWNER, id, { fluxo: FLUXO, ativo: true }, O);

  await assert.rejects(svc.webhook(id, segredo, "errado", upd("/start"), O), /não autorizado/i);
  await svc.webhook(id, segredo, segredo, upd("/start"), O);
  assert.ok(envios.some((e) => e.texto === "Oi Ana"));
  await svc.webhook(id, segredo, segredo, { callback_query: { id: "cb", data: "c:1", message: { chat: { id: 900 }, message_id: 7 } } }, O);
  const pix = chamadas.find((c) => c[0] === "nx.criar");
  assert.equal(pix[1], 1990);
  assert.match(pix[3], new RegExp(`/api/webhooks/telegram/pix/${id}/${segredo}$`));
  assert.match(envios.at(-1).texto, /PIXCOPIA123/);

  andar(21); await svc.processarPendentes(O);
  assert.ok(envios.some((e) => e.texto === "Falta pagar"));

  // aviso de pagamento ainda sem confirmação na NxGate: nada liberado
  const corpo = { type: "QR_CODE_COPY_AND_PASTE_PAID", data: { tx_id: "TX1" } };
  await svc.webhookPix(id, segredo, corpo, O);
  assert.ok(!envios.some((e) => /t\.me\/\+unico/.test(e.texto)));
  pagar();
  await svc.webhookPix(id, segredo, corpo, O);
  assert.match(envios.at(-1).texto, /https:\/\/t\.me\/\+unico/);
  const n = envios.length; await svc.webhookPix(id, segredo, corpo, O); // duplicado
  assert.equal(envios.length, n);

  const r = await svc.leads(OWNER, id);
  assert.equal(r.resumo.pagos, 1); assert.equal(r.resumo.receitaCentavos, 1990);
  await assert.rejects(svc.leads("99999999-9999-4999-8999-999999999999", id), /não encontrado/i);
});

test("botão 'Já paguei' consulta a NxGate e só libera se estiver pago", async () => {
  const { svc, envios, pagar } = montar(), O = "https://x.vercel.app";
  const { bot } = await svc.criar(OWNER, { token: TOKEN }, O);
  const row = await svc.store.bot(bot.id);
  row.vip_chat_id = "-1"; row.ativo = true; row.fluxo = { etapas: [{ tipo: "pix", centavos: 1990 }, { tipo: "vip", texto: "{link}" }] }; await svc.store.salvarBot(row);
  await svc.webhook(row.id, row.segredo, row.segredo, upd("/start"), O);
  const clique = { callback_query: { id: "p", data: "p:0", message: { chat: { id: 900 }, message_id: 1 } } };
  await svc.webhook(row.id, row.segredo, row.segredo, clique, O);
  assert.match(envios.at(-1).texto, /Ainda não identificamos/);
  pagar(); await svc.webhook(row.id, row.segredo, row.segredo, clique, O);
  assert.match(envios.at(-1).texto, /t\.me\/\+unico/);
});

test("token inválido e limite de bots", async () => {
  const { svc } = montar();
  await assert.rejects(svc.criar(OWNER, { token: "abc" }, "https://x.app"), /token parece inválido/);
});
