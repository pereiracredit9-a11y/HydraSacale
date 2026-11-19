import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
const ctx = vm.createContext({ chrome: { runtime: { id: "x", onMessage: { addListener() {} }, getURL: () => "chrome-extension://x/" }, tabs: { onUpdated: { addListener() {} } }, storage: { local: { get: async () => ({}), set: async () => {}, remove: async () => {} } } }, crypto: { getRandomValues: (a) => a, randomUUID: () => "u" }, setTimeout, Date, Number, String, Error, Promise, Set, Map, JSON, BigInt, Uint32Array, Math });
ctx.globalThis = ctx; vm.runInContext(readFileSync(new URL("../extensao-story/telegram-direct-background.js", import.meta.url), "utf8"), ctx);
const { unidades: unidadesVm, planejar: planejarVm } = ctx.EstudioTelegramDiretoPlano, deVm = (v) => JSON.parse(JSON.stringify(v)), unidades = (i) => deVm(unidadesVm(i)), planejar = (i, q) => deVm(planejarVm(i, q));
const itens = [{ id: "1", tipo: "video" }, { id: "2", tipo: "imagem", grupo: "A" }, { id: "3", tipo: "video", grupo: "A" }, { id: "4", tipo: "imagem", grupo: "A" }, { id: "5", tipo: "video" }, { id: "6", tipo: "imagem", grupo: "B" }, { id: "7", tipo: "video", grupo: "B" }];

test("mídias do mesmo grupo viram uma unidade só e as soltas ficam sozinhas, na ordem", () => {
  assert.deepEqual(unidades(itens).map((u) => u.ids.join("+")), ["1", "2+3+4", "5", "6+7"]);
  assert.equal(unidades(itens)[1].grupo, "A"); assert.equal(unidades(itens)[0].grupo, undefined);
});
test("a quantidade conta mídias mas nunca corta um álbum no meio", () => {
  assert.deepEqual(planejar(itens, "").plano.length, 4); assert.equal(planejar(itens, "").escolhidas, 7);
  const p2 = planejar(itens, "2"); assert.deepEqual(p2.plano.map((u) => u.ids.join("+")), ["1", "2+3+4"]); assert.equal(p2.escolhidas, 4); // passa um pouco para não partir o álbum
  assert.equal(planejar(itens, "1").escolhidas, 1);
});

// Caminho completo popup -> serviço de fundo -> página: as opções de limpeza precisam chegar até o envio.
function fundoComPagina() {
  const enviados = []; let ouvinte, armazenado = {};
  const chrome = {
    runtime: { id: "x", getURL: () => "chrome-extension://x/", onMessage: { addListener: (f) => (ouvinte = f) } },
    tabs: { get: async () => ({ url: "https://web.telegram.org/k/" }), onUpdated: { addListener() {} } },
    storage: { local: { get: async () => armazenado, set: async (v) => Object.assign(armazenado, v), remove: async (k) => { delete armazenado[k]; } } },
    scripting: { executeScript: async (o) => {
      if (o.files) return [];
      const [acao, d] = o.args; let r = { ok: true };
      if (acao === "conectar") r = { ok: true, contexto: "ctx", grupos: [] };
      else if (acao === "pagina") r = { ok: true, contexto: "ctx", total: 1, itens: [{ id: "10", tipo: "video" }], offset: 0 };
      else if (acao === "enviar") { enviados.push(d); r = { ok: true, id: 5, destino: d.destino, legenda: "x" }; }
      return [{ result: r }];
    } },
  };
  const ctx = vm.createContext({ chrome, crypto: { getRandomValues: (a) => { a[0] = 1; a[1] = 2; return a; }, randomUUID: () => "u" }, setTimeout, Date, Number, String, Error, Promise, Set, Map, JSON, BigInt, Uint32Array, Math, URL });
  ctx.globalThis = ctx; vm.runInContext(readFileSync(new URL("../extensao-story/telegram-direct-background.js", import.meta.url), "utf8"), ctx);
  const msg = (m) => new Promise((ok) => ouvinte({ tipo: "ESTUDIO_TELEGRAM_DIRETO", tabId: 1, ...m }, { id: "x", url: "chrome-extension://x/popup.html" }, ok));
  return { enviados, msg };
}
const esperarFase = async (h, fase) => { for (let i = 0; i < 60; i++) { const r = await h.msg({ acao: "estado" }); if (r.estado?.fase === fase) return r; await new Promise((o) => setTimeout(o, 50)); } const u = await h.msg({ acao: "estado" }); throw new Error("fase não chegou: " + fase + " | agora: " + JSON.stringify(u.estado)); };
test("as opções de limpeza chegam do popup até o envio na página (modo original)", async () => {
  const h = fundoComPagina();
  assert.equal((await h.msg({ acao: "carregar", origem: "-11", filtro: "ambos", quantidade: "" })).ok, true); await esperarFase(h, "pronto");
  const r = await h.msg({ acao: "iniciar", origem: "-11", destino: "-22", filtro: "ambos", quantidade: "", legenda: "", legendaModo: "original", limpar: { mencoes: true, valores: true, links: false, minhaMencao: "@minhaloja" }, pedido: "p1" });
  assert.equal(r.ok, true); await esperarFase(h, "concluido");
  assert.equal(h.enviados.length, 1); const d = h.enviados[0];
  assert.equal(d.legendaModo, "original"); assert.equal(d.limpar.valores, true); assert.equal(d.limpar.mencoes, true); assert.equal(d.limpar.links, false); assert.equal(d.limpar.minhaMencao, "@minhaloja");
  assert.equal(r.estado.params.legendaModo, "original");
});
test("modo texto fixo não leva opções de limpeza e mantém a legenda digitada", async () => {
  const h = fundoComPagina();
  await h.msg({ acao: "carregar", origem: "-11", filtro: "ambos", quantidade: "" }); await esperarFase(h, "pronto");
  await h.msg({ acao: "iniciar", origem: "-11", destino: "-22", filtro: "ambos", quantidade: "", legenda: "Meu texto", legendaModo: "fixa", limpar: { valores: true }, pedido: "p2" }); await esperarFase(h, "concluido");
  const d = h.enviados[0]; assert.equal(d.legendaModo, "fixa"); assert.equal(d.legenda, "Meu texto"); assert.deepEqual(JSON.parse(JSON.stringify(d.limpar)), {});
});
