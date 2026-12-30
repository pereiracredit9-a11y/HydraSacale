import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";
import { ClonadorTelegram } from "../lib/telegram-clonador.mjs";

async function motor(t, { protegida = false } = {}) {
  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), "clonador-"));
  t.after(() => fs.rm(pasta, { recursive: true, force: true }));
  const c = new ClonadorTelegram(pasta);
  const enviados = [];
  c.client = {
    getMessages: async (_, { ids }) => ids.map((id) => ({ id, message: "" })),
    forwardMessages: async (destino, { messages }) => { enviados.push([destino, messages[0].id]); return [{ id: 1 }]; },
    editMessage: async () => {},
  };
  c.conectar = async () => c.client;
  c.peer = (chave) => chave;
  c.registrar = () => {};
  c.dialogs = [{ chave: "canal:1", nome: "Origem", protegido: protegida }];
  c.estado.delays = { copy_min: 0, copy_max: 0 };
  return { c, enviados };
}

const terminar = async (c, id) => {
  for (let i = 0; i < 100; i++) {
    const j = c.verJob(id);
    if (j.situacao !== "rodando") return j;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw Error("o envio não terminou");
};

test("cada destino recebe todas as mídias uma vez, na ordem pedida", async (t) => {
  const { c, enviados } = await motor(t);
  const { id } = await c.criarJob({ origem: "canal:1", ids: [7, 5, 7], destinos: ["a", "b"], pausa: 0.5, ordenarPorTamanho: false });
  const j = await terminar(c, id);
  assert.deepEqual(enviados, [["a", 7], ["a", 5], ["b", 7], ["b", 5]]);
  assert.equal(j.situacao, "concluido");
  assert.equal(j.feito, 4);
  assert.equal(j.erros, 0);
});

test("origem protegida é recusada antes de criar o envio", async (t) => {
  const { c, enviados } = await motor(t, { protegida: true });
  await assert.rejects(c.criarJob({ origem: "canal:1", ids: [1], destinos: ["a"] }), { codigo: "PROTEGIDA" });
  assert.equal(enviados.length, 0);
});
