import test from "node:test";
import assert from "node:assert/strict";
import { iniciar } from "../server.mjs";

test("servidor encaminha Instagram Login e desativa OAuth Facebook legado", async (t) => {
  const { srv, porta } = await iniciar(0);
  t.after(() => new Promise((resolve) => srv.close(resolve)));
  const base = `http://127.0.0.1:${porta}`;

  const status = await fetch(`${base}/api/instagram/status`);
  assert.equal(status.status, 200);
  const data = await status.json();
  assert.equal(data.connected, false);
  assert.ok(Array.isArray(data.missing));
  assert.equal(data.client_id, "1485550329561610");
  assert.equal(JSON.stringify(data).includes("token_ciphertext"), false);
  assert.equal(data.authenticated, false);

  const legacyAuth = await fetch(`${base}/api/meta/auth`, { redirect: "manual" });
  assert.equal(legacyAuth.status, 410);
  assert.equal((await legacyAuth.json()).error, "instagram_login_replaced_facebook_login");
});
