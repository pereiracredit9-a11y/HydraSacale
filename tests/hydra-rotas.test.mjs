import test from "node:test";
import assert from "node:assert/strict";
import { rotaHydra } from "../lib/hydra-rotas.mjs";
const montar = () => {
  const chamadas = [], eco = (n) => async (...a) => { chamadas.push([n, ...a]); return { n }; };
  const carteira = Object.fromEntries(["resumo", "recarregar", "conferirRecarga", "definirRecebedor", "listar", "comprar", "consultar", "cancelar", "reutilizar", "precos", "precoCadastro", "recebedor"].map((n) => [n, eco(n)]));
  const smsbear = { configurado: () => true, saldo: async () => ({ centavos: 9999 }) };
  const chamar = (m, rota, { admin = false, body = {}, q = {} } = {}) => rotaHydra({ m, seg: rota.split("/"), userId: "u1", admin, body, q: (k) => q[k] || "", origin: "https://x.test", carteira, smsbear, registrar: () => {} });
  return { chamar, chamadas };
};
test("saldo do SMS Bear é uma conta só: todos veem o valor real, sem dado sigiloso", async () => {
  const s = montar();
  for (const admin of [false, true]) assert.deepEqual((await s.chamar("GET", "hydrasms/saldo", { admin }))[1].centavos, 9999);
  const [, d] = await s.chamar("GET", "hydrasms/saldo");
  assert.deepEqual([d.publico, d.configurado], [true, true]);
});
test("recebedor é recusado para quem não é administrador", async () => {
  const s = montar(); assert.equal((await s.chamar("POST", "hydrasms/carteira/recebedor", { body: { integracaoId: "i" } }))[0], 403); assert.equal(s.chamadas.length, 0);
});
test("o navegador não escolhe dono nem vira administrador", async () => {
  const s = montar(); await s.chamar("POST", "hydrasms/email/comprar", { body: { owner: "outro", admin: true, tipo: "sms", site: "a.com" } });
  const [, d] = s.chamadas[0]; assert.deepEqual([d.owner, d.admin, d.tipo, d.site], ["u1", false, "email", "a.com"]);
});
test("rotas da carteira e dos pedidos chegam ao serviço", async () => {
  const s = montar(), id = "abc";
  for (const [m, r] of [["GET", "hydrasms/carteira"], ["POST", "hydrasms/carteira/recarga"], ["GET", "hydrasms/carteira/recarga/abc"], ["GET", "hydrasms/pedidos"], ["GET", "hydrasms/sms/precos"], ["GET", "hydrasms/sms/pedido/" + id], ["POST", "hydrasms/email/cancelar/" + id], ["POST", "hydrasms/email/reutilizar/" + id]]) assert.equal((await s.chamar(m, r))[0], 200, r);
  assert.deepEqual(s.chamadas.map((c) => c[0]), ["resumo", "recarregar", "conferirRecarga", "listar", "precos", "consultar", "cancelar", "reutilizar"]);
  assert.equal((await s.chamar("GET", "hydrasms/nada"))[0], 404);
});

test("preço do e-mail do cadastro (Gmail) sai pela rota de preços com o papel da sessão", async () => {
  const s = montar();
  assert.deepEqual(await s.chamar("GET", "hydrasms/email/precos", { q: { uso: "cadastro", domain: "gmail.com" } }), [200, { n: "precoCadastro" }]);
  assert.deepEqual(s.chamadas.at(-1), ["precoCadastro", false, "gmail.com"]);
  await s.chamar("GET", "hydrasms/email/precos", { q: { site: "instagram.com" } }); assert.equal(s.chamadas.at(-1)[0], "precos");
});

test("resumo da carteira recebe o papel da sessão (admin vê precoCadastroGmail = 0)", async () => {
  const s = montar();
  await s.chamar("GET", "hydrasms/carteira", { admin: false }); assert.deepEqual(s.chamadas.at(-1), ["resumo", "u1", false]);
  await s.chamar("GET", "hydrasms/carteira", { admin: true }); assert.deepEqual(s.chamadas.filter((c) => c[0] === "resumo").at(-1), ["resumo", "u1", true]);
});
