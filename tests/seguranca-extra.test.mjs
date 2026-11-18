import test from "node:test";
import assert from "node:assert/strict";
import { contarJanela, lerContador, compartilhadoAtivo } from "../lib/limite-compartilhado.mjs";
import { verificarTurnstile, turnstileAtivo, turnstileSiteKey } from "../lib/turnstile.mjs";

test("limite compartilhado só liga com URL https e token; sem isso devolve null (usa a memória local)", async () => {
  assert.equal(compartilhadoAtivo({}), false); assert.equal(await contarJanela("k", 60, { env: {} }), null);
  assert.equal(compartilhadoAtivo({ UPSTASH_REDIS_REST_URL: "http://x", UPSTASH_REDIS_REST_TOKEN: "t" }), false);
  const env = { UPSTASH_REDIS_REST_URL: "https://r.exemplo.io/", UPSTASH_REDIS_REST_TOKEN: "tok" }, chamadas = [];
  const fetchFn = async (url, o) => { chamadas.push([url, o]); return { ok: true, json: async () => (url.includes("/pipeline") ? [{ result: 4 }, { result: 1 }] : { result: "7" }) }; };
  assert.equal(await contarJanela("rl:u:1", 60, { env, fetchFn }), 4); assert.equal(await lerContador("rl:login:1.1.1.1", { env, fetchFn }), 7);
  assert.equal(chamadas[0][0], "https://r.exemplo.io/pipeline"); assert.equal(chamadas[0][1].headers.Authorization, "Bearer tok");
  assert.equal(await contarJanela("k", 60, { env, fetchFn: async () => { throw Error("rede"); } }), null);
});

test("turnstile: sem chaves não exige nada; com chaves valida no Cloudflare e recusa token vazio ou inválido", async () => {
  assert.equal(turnstileAtivo({}), false); assert.equal((await verificarTurnstile("", "1.1.1.1", { env: {} })).ok, true); assert.equal(turnstileSiteKey({}), null);
  const env = { TURNSTILE_SITE_KEY: "pub", TURNSTILE_SECRET_KEY: "sec" };
  assert.equal(turnstileSiteKey(env), "pub"); assert.equal((await verificarTurnstile("", "1.1.1.1", { env })).ok, false);
  let corpo; const bom = async (u, o) => { corpo = o.body.toString(); return { json: async () => ({ success: true }) }; };
  assert.equal((await verificarTurnstile("tokenvalido123", "2.2.2.2", { env, fetchFn: bom })).ok, true); assert.match(corpo, /secret=sec/); assert.match(corpo, /remoteip=2\.2\.2\.2/);
  assert.equal((await verificarTurnstile("tokenruim1234", "?", { env, fetchFn: async () => ({ json: async () => ({ success: false }) }) })).ok, false);
  const fora = await verificarTurnstile("tokenvalido123", "?", { env, fetchFn: async () => { throw Error("rede"); } }); assert.equal(fora.ok, false); assert.equal(fora.indisponivel, true);
});
