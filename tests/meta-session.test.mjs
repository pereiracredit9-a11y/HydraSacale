import test from "node:test";
import assert from "node:assert/strict";
import { cifrarSessaoMeta, decifrarSessaoMeta } from "../lib/meta-session.mjs";

test("cifra e decifra a sessao Meta usando segredo do servidor", () => {
  const sessao = { userToken: "token-user", selecionada: { instagramId: "ig-1", pageAccessToken: "page-token" } };
  const cookie = cifrarSessaoMeta(sessao, "app-secret-test");
  assert.notEqual(cookie, JSON.stringify(sessao));
  assert.deepEqual(decifrarSessaoMeta(cookie, "app-secret-test"), sessao);
});

test("rejeita sessao cifrada adulterada ou chave incorreta", () => {
  const cookie = cifrarSessaoMeta({ userToken: "secret" }, "app-secret-test");
  assert.equal(decifrarSessaoMeta(cookie, "outra-chave"), null);
  assert.equal(decifrarSessaoMeta(`${cookie}x`, "app-secret-test"), null);
});
