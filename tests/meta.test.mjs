import test from "node:test";
import assert from "node:assert/strict";
import { MetaGraph } from "../lib/meta.mjs";

test("MetaGraph gera url de login com escopos obrigatorios", () => {
  const meta = new MetaGraph({
    appId: "1601077384685536",
    appSecret: "mock_secret",
    redirectUri: "http://localhost:4748/api/meta/callback"
  });

  const url = meta.obterUrlAuth("teste");
  assert.ok(url.includes("client_id=1601077384685536"));
  assert.ok(url.includes("instagram_content_publish"));
  assert.ok(url.includes("instagram_manage_messages"));
  assert.ok(url.includes("redirect_uri=http%3A%2F%2Flocalhost%3A4748%2Fapi%2Fmeta%2Fcallback"));
});
