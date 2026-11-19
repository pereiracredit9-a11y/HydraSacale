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
