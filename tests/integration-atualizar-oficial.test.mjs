import test from "node:test";
import assert from "node:assert/strict";
import { IntegrationManager } from "../lib/integration-manager.mjs";

const FUTURO = new Date(Date.now() + 30 * 86400000).toISOString();

function gerente({ falha } = {}) {
  const m = Object.create(IntegrationManager.prototype);
  const row = { id: "i1", usuario_id: "u1", nome: "Instagram · API oficial", mascara: "abc…xyz", contas: [
    { _id: "1784", platform: "instagram", username: "antigo", provider: "instagram", officialConnectionId: "c1", isActive: true, fotoMaturador: "data:image/jpeg;base64,/9j/", fotoMaturadorEm: 1 },
  ] };
  const conexao = { id: "c1", instagram_user_id: "1784", username: "antigo", profile_picture_url: "https://cdn.exemplo/antiga.jpg", status: "connected", expires_at: FUTURO };
  const dados = { registros: [row] };
  m.cloud = false; m.registros = async () => dados.registros; m.local = async (fn) => fn(dados); m.instancias = new Map();
  m.official = {
    store: { list: async () => [conexao] },
    sync: async (owner, id) => {
      assert.equal(owner, "u1"); assert.equal(id, "c1");
      if (falha) throw Object.assign(Error(falha), { code: falha });
      Object.assign(conexao, { username: "novo", profile_picture_url: "https://cdn.exemplo/nova.jpg" });
    },
  };
  return { m, row };
}

test("Atualizar conexão relê @ e foto no Instagram e descarta a foto antiga do Maturador", async () => {
  const { m, row } = gerente();
  const c = (await m.atualizar("u1", "i1")).contas[0];
  assert.equal(c.usuario, "novo");
  assert.equal(c.foto, "https://cdn.exemplo/nova.jpg");
  assert.equal(row.contas[0].username, "novo");          // o registro guardado acompanha o @ (a sincronização de foto compara por ele)
  assert.equal(row.contas[0].fotoMaturador, undefined);
});

test("Atualizar conexão avisa quando o Instagram não responde e preserva o que havia", async () => {
  const { m, row } = gerente({ falha: "sync_failed" });
  await assert.rejects(m.atualizar("u1", "i1"), /Instagram não respondeu/);
  assert.equal(row.contas[0].fotoMaturador, "data:image/jpeg;base64,/9j/");
});

test("Atualizar conexão desconectada continua devolvendo a conta (para pedir reconexão)", async () => {
  const { m } = gerente({ falha: "not_found" });
  assert.equal((await m.atualizar("u1", "i1")).contas.length, 1);
});
