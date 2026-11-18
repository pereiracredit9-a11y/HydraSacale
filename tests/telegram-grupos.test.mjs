import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdtempSync } from "node:fs";
import { TelegramBots } from "../lib/telegram-bots.mjs";

const DONO = "11111111-1111-4111-8111-111111111111", OUTRO = "22222222-2222-4222-8222-222222222222", TOKEN = "123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", O = "https://x.vercel.app";

async function montar() {
  const copias = [], textos = []; let comportamento = null;
  const api = new Proxy({}, { get: (_, nome) => nome === "then" ? undefined : async (...a) => {
    if (nome === "getMe") return { username: "meubot_bot", first_name: "Meu Bot" };
    if (nome === "enviarTexto") { textos.push({ chat: a[0], texto: a[1] }); return {}; }
    if (nome === "copiarMensagens") { copias.push({ destino: a[0], origem: a[1], de: a[2][0], ate: a[2].at(-1), n: a[2].length }); if (comportamento) return comportamento(a); return a[2].filter((id) => id <= 250).map((id) => ({ message_id: id })); } // só existem as mensagens até o ID 250
    return {};
  } });
  const manager = { base: { dados: mkdtempSync(path.join(os.tmpdir(), "grp-")) }, cloud: false, db: null, segredo: async () => "s".repeat(40) };
  const svc = new TelegramBots(manager, { store: {}, credenciais: async () => ({}), makeClient: () => ({}) }, { makeApi: () => api });
  const { bot } = await svc.criar(DONO, { token: TOKEN }, O), row = await svc.store.bot(bot.id);
  const upd = (chat, extra) => ({ message: { chat, from: { first_name: "Dono" }, ...extra } });
  const enviar = (u) => svc.webhook(row.id, row.segredo, row.segredo, u, O);
  return { svc, bot, row, copias, textos, enviar, upd, definir: (f) => { comportamento = f; } };
}
const GA = { id: -1001, type: "supergroup", title: "Meu grupo A" }, GB = { id: -1002, type: "supergroup", title: "Meu grupo B" };

test("vincular grupos com /grupo CÓDIGO: código errado é ignorado; media atualiza o último ID visto", async () => {
  const { svc, bot, row, textos, enviar, upd } = await montar();
  await enviar(upd(GA, { text: "/grupo CODIGOERRADO", message_id: 5 })); assert.equal((await svc.listarGrupos(DONO, bot.id)).grupos.length, 0);
  await enviar(upd(GA, { text: `/grupo ${row.codigo_admin}`, message_id: 10 })); await enviar(upd(GB, { text: `/grupo ${row.codigo_admin.toLowerCase()}`, message_id: 3 }));
  const l = (await svc.listarGrupos(DONO, bot.id)).grupos; assert.deepEqual(l.map((g) => [g.id, g.nome, g.ultimoId]), [["-1001", "Meu grupo A", 10], ["-1002", "Meu grupo B", 3]]);
  assert.ok(textos.some((t) => /adicionado à lista/.test(t.texto)));
  await enviar(upd(GA, { photo: [{ file_id: "x" }], message_id: 15 })); assert.equal((await svc.listarGrupos(DONO, bot.id)).grupos[0].ultimoId, 10, "pequenos avanços não gravam a cada mensagem");
  await enviar(upd(GA, { photo: [{ file_id: "x" }], message_id: 250 })); assert.equal((await svc.listarGrupos(DONO, bot.id)).grupos[0].ultimoId, 250); // mensagem só com mídia (sem texto)
  await enviar(upd({ id: -1999, type: "supergroup", title: "Estranho" }, { photo: [{}], message_id: 900 })); assert.equal((await svc.listarGrupos(DONO, bot.id)).grupos.length, 2); // grupo não vinculado é ignorado
});

test("copiar entre grupos: lotes de 100, cursor, pausa do Telegram e travas", async () => {
  const { svc, bot, row, copias, enviar, upd, definir } = await montar();
  for (const g of [GA, GB]) await enviar(upd(g, { text: `/grupo ${row.codigo_admin}`, message_id: g === GA ? 250 : 1 }));
  // intervalo curto: 51..330 em 3 lotes, numa chamada só; só 200 mensagens existem (IDs 51..250)
  const r1 = await svc.copiarGrupo(DONO, bot.id, { origem: "-1001", destino: "-1002", quantidade: 200 });
  assert.deepEqual([r1.copiadas, r1.fim, r1.de, r1.ate], [200, true, 51, 330]); assert.deepEqual(copias.map((c) => [c.de, c.ate, c.n]), [[51, 150, 100], [151, 250, 100], [251, 330, 80]]);
  assert.ok(copias.every((c) => c.origem === "-1001" && c.destino === "-1002"), "copia da origem para o destino, nunca o contrário");
  // intervalo longo: duas chamadas, retomando do cursor
  copias.length = 0; const a = await svc.copiarGrupo(DONO, bot.id, { origem: "-1001", destino: "-1002", de: 1, ate: 700 });
  assert.deepEqual([a.fim, a.proximo, copias.length], [false, 301, 3]); const b = await svc.copiarGrupo(DONO, bot.id, { origem: "-1001", destino: "-1002", de: 1, ate: 700, proximo: a.proximo }); assert.deepEqual([b.fim, b.proximo], [false, 601]);
  const c = await svc.copiarGrupo(DONO, bot.id, { origem: "-1001", destino: "-1002", de: 1, ate: 700, proximo: b.proximo }); assert.equal(c.fim, true);
  // limite do Telegram: devolve a pausa e não avança
  definir(() => { throw Object.assign(new Error("429"), { espera: 3, descricao: "Too Many Requests: retry after 3" }); });
  const p = await svc.copiarGrupo(DONO, bot.id, { origem: "-1001", destino: "-1002", de: 1, ate: 300 }); assert.deepEqual([p.espera, p.proximo, p.copiadas, p.fim], [3, 1, 0, false]);
  // conteúdo protegido: o Telegram recusa e a recusa é respeitada
  definir(() => { throw Object.assign(new Error("recusou"), { descricao: "Bad Request: CHAT_FORWARDS_RESTRICTED" }); });
  await assert.rejects(svc.copiarGrupo(DONO, bot.id, { origem: "-1001", destino: "-1002", de: 1, ate: 100 }), /protege o conteúdo/);
  definir(() => { throw Object.assign(new Error("x"), { descricao: "Forbidden: bot is not a member of the supergroup chat" }); });
  await assert.rejects(svc.copiarGrupo(DONO, bot.id, { origem: "-1001", destino: "-1002", de: 1, ate: 100 }), /administrador dos dois grupos/);
  definir(null);
  // travas
  await assert.rejects(svc.copiarGrupo(DONO, bot.id, { origem: "-1001", destino: "-1001" }), /diferentes/);
  await assert.rejects(svc.copiarGrupo(DONO, bot.id, { origem: "-1001", destino: "-1777" }), /vinculados a este bot/); // grupo que não foi vinculado com o código do bot
  await assert.rejects(svc.copiarGrupo(DONO, bot.id, { origem: "-1001", destino: "-1002", de: 1, ate: 99999 }), /grande demais/);
  await assert.rejects(svc.copiarGrupo(OUTRO, bot.id, { origem: "-1001", destino: "-1002" }), /não encontrado/i); // só o dono do bot
  await svc.removerGrupo(DONO, bot.id, "-1002"); assert.equal((await svc.listarGrupos(DONO, bot.id)).grupos.length, 1);
});
