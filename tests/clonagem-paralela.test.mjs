import test from "node:test";
import assert from "node:assert/strict";
import { executarPlano, montarPlano } from "../public/js/profile-batch.mjs";

test("clonagem: contas em paralelo, cada conta em ordem, mídias do carrossel juntas", async () => {
  const d = { perfil: { usuario: "o" }, abrir: async (n) => ({ name: n, size: 5, type: "image/jpeg", arrayBuffer: async () => new ArrayBuffer(5) }), posts: [1, 2, 3].map((i) => ({ id: "p" + i, tipo: "post", legenda: "L", midias: ["a" + i + ".jpg", "b" + i + ".jpg"], selecionado: true })) };
  const contas = ["mae", "f1", "f2"].map((c) => ({ integracao: "i", conta: c, usuario: c, rede: "instagram" }));
  const plano = montarPlano([d], contas, { 0: ["i/mae", "i/f1", "i/f2"] }, { modo: "agora" }); for (const x of plano) x.config = { uploadDireto: false };
  const log = []; let ativos = 0, pico = 0, midiasJuntas = 0, emMidia = 0;
  const api = async (rota, o = {}) => {
    const conta = o.cabecalhos["x-estudio-conta"]; await new Promise((r) => setTimeout(r, 2));
    if (rota === "importacao-perfil/rascunho") { log.push(conta + ":" + o.corpo.origemId); ativos++; pico = Math.max(pico, ativos); return { id: conta + o.corpo.origemId, midias: 0 }; }
    if (rota.includes("/midia")) { emMidia++; midiasJuntas = Math.max(midiasJuntas, emMidia); await new Promise((r) => setTimeout(r, 5)); emMidia--; }
    if (rota.endsWith("/agendar")) ativos--;
    return {};
  };
  const res = await executarPlano(plano, api, {});
  assert.equal(res.length, 9);
  assert.ok(pico >= 2, "contas diferentes devem andar juntas");
  assert.ok(midiasJuntas >= 2, "as duas fotos do carrossel sobem juntas");
  for (const c of ["mae", "f1", "f2"]) assert.deepEqual(log.filter((l) => l.startsWith(c)).map((l) => l.split(":")[1]), ["p1", "p2", "p3"]); // ordem dentro de cada conta
  assert.ok(log[0].startsWith("mae"), "a conta mãe abre a fila");
});