import test from "node:test";
import assert from "node:assert/strict";
import { instagramLoginViewModel, instagramLoginErrorMessage } from "../public/js/instagram-login-ui.mjs";

test("Instagram Login UI disables connection and lists only missing variable names", () => {
  const view = instagramLoginViewModel({
    configured: false,
    missing: ["IG_APP_SECRET", "STATE_SECRET"],
    connected: false,
    access_token: "must-never-be-rendered",
  });
  assert.equal(view.statusLabel, "Configuração pendente");
  assert.equal(view.actionLabel, "Conectar pelo Instagram");
  assert.equal(view.disabled, true);
  assert.match(view.help, /IG_APP_SECRET, STATE_SECRET/);
  assert.equal(JSON.stringify(view).includes("must-never-be-rendered"), false);
});

test("Instagram Login UI enables full-page authorization when configured", () => {
  const view = instagramLoginViewModel({ configured: true, missing: [], connected: false });
  assert.equal(view.statusLabel, "Pronto para conectar");
  assert.equal(view.actionLabel, "Conectar pelo Instagram");
  assert.equal(view.disabled, false);
  assert.match(view.help, /Instagram Login/);
  assert.match(view.help, /sem Página do Facebook/);
});

test("Instagram Login errors map to clear safe messages", () => {
  assert.match(instagramLoginErrorMessage("permission_denied"), /permissão/i);
  assert.match(instagramLoginErrorMessage("account_type"), /Empresa ou Criador/);
  assert.match(instagramLoginErrorMessage("token_exchange"), /App ID, Instagram App Secret/);
  assert.match(instagramLoginErrorMessage("tester_required"), /Instagram Tester/);
  assert.doesNotMatch(instagramLoginErrorMessage("authorization"), /Instagram Tester/);
  assert.doesNotMatch(instagramLoginErrorMessage("token_exchange"), /token-secret-value/);
});

test("Instagram Login UI exposes profile only when connected, never token", () => {
  const view = instagramLoginViewModel({
    configured: true,
    missing: [],
    connected: true,
    username: "perfil_teste",
    name: "Perfil Teste",
    profile_picture_url: "https://cdn.example.test/avatar.jpg",
    account_type: "BUSINESS",
    followers_count: 42,
    expires_at: "2026-12-01T00:00:00.000Z",
    access_token: "secret-token",
  });
  assert.equal(view.statusLabel, "Instagram conectado");
  assert.equal(view.actionLabel, "Desconectar Instagram");
  assert.equal(view.disabled, false);
  assert.deepEqual(view.profile, {
    username: "perfil_teste",
    name: "Perfil Teste",
    profile_picture_url: "https://cdn.example.test/avatar.jpg",
    account_type: "BUSINESS",
    followers_count: 42,
    expires_at: "2026-12-01T00:00:00.000Z",
  });
  assert.equal(JSON.stringify(view).includes("secret-token"), false);
});
