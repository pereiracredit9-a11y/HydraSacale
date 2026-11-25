import test from "node:test";
import assert from "node:assert/strict";
import { IntegrationManager } from "../lib/integration-manager.mjs";

function gerente(conta, conexao) {
  const m = Object.create(IntegrationManager.prototype);
  const row = { id: "i1", usuario_id: "u1", nome: "Instagram · API oficial", mascara: "abc…xyz", contas: [conta] };
  m.cloud = false; m.registros = async () => [row]; m.official = { store: { list: async () => [conexao] } };
  return m;
}
const FUTURO = new Date(Date.now() + 30 * 86400000).toISOString();

test("lista de contas: o @ e a foto vêm da conexão (relida ao vivo), não do valor antigo guardado na integração", async () => {
  const m = gerente(
    { _id: "1784", platform: "instagram", username: "donna77antigo", provider: "instagram", officialConnectionId: "c1", isActive: true },
    { id: "c1", instagram_user_id: "1784", username: "kauanaruanindio02", profile_picture_url: "https://cdn.exemplo/nova.jpg", status: "connected", expires_at: FUTURO });
  const [integ] = await m.listar("u1");
  const c = integ.contas[0];
  assert.equal(c.usuario, "kauanaruanindio02");                     // antes: continuava "donna77antigo" na faixa Suas contas
  assert.equal(c.foto, "https://cdn.exemplo/nova.jpg");
  assert.equal(c.connectionId, "c1");assert.equal(c.ativa, true);
});
test("lista de contas: conexão sem @ lido mantém o guardado e conta sem conexão fica como estava", async () => {
  const m = gerente(
    { _id: "1784", platform: "instagram", username: "guardado", provider: "instagram", officialConnectionId: "c1", isActive: true },
    { id: "c1", instagram_user_id: "1784", username: "", profile_picture_url: null, status: "connected", expires_at: FUTURO });
  assert.equal((await m.listar("u1"))[0].contas[0].usuario, "guardado");
});
