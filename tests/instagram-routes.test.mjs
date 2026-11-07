import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createInstagramRoutes } from "../lib/instagram-routes.mjs";
import { createInstagramState } from "../lib/instagram-login.mjs";

const SITE_URL = "https://escallehot.vercel.app";
const ENV = {
  IG_APP_ID: "ig-app-id",
  IG_APP_SECRET: "ig-app-secret-test",
  IG_REDIRECT_URI: "https://escallehot.vercel.app/api/instagram/callback",
  STATE_SECRET: "state-secret-test",
  SITE_URL,
};

async function withServer(handler, run) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (!await handler(req, res, url)) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "not_found" }));
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await run(base); }
  finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
}

function responseQueue() {
  const calls = [];
  const bodies = [
    { access_token: "short-token", user_id: "1784" },
    { access_token: "long-token", expires_in: 5_184_000 },
    { user_id: "1784", username: "perfil_teste", name: "Perfil Teste", profile_picture_url: "https://cdn.example.test/avatar.jpg", account_type: "BUSINESS", followers_count: 42 },
  ];
  return {
    calls,
    request: async (url, options = {}) => {
      calls.push({ url: String(url), options });
      const body = bodies.shift();
      if (!body) throw new Error("Unexpected request");
      return { ok: true, status: 200, json: async () => body };
    },
  };
}

test("auth reports missing Instagram environment without leaking values", async () => {
  const handler = createInstagramRoutes({ env: { IG_APP_ID: "private-id", IG_APP_SECRET: "private-secret" } });
  await withServer(handler, async (base) => {
    const response = await fetch(`${base}/api/instagram/auth`);
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.deepEqual(body.missing, ["IG_REDIRECT_URI", "SITE_URL"]);
    assert.equal(JSON.stringify(body).includes("private-secret"), false);
  });
});

test("auth redirects directly to Instagram and binds state in HttpOnly cookie", async () => {
  const handler = createInstagramRoutes({ env: ENV, now: () => 1_800_000_000_000, nonce: () => "nonce-auth-test" });
  await withServer(handler, async (base) => {
    const response = await fetch(`${base}/api/instagram/auth`, { redirect: "manual" });
    assert.equal(response.status, 302);
    const auth = new URL(response.headers.get("location"));
    assert.equal(auth.origin + auth.pathname, "https://www.instagram.com/oauth/authorize");
    assert.equal(auth.searchParams.get("redirect_uri"), ENV.IG_REDIRECT_URI);
    assert.equal(auth.searchParams.get("force_reauth"), "true");
    const cookie = response.headers.get("set-cookie");
    assert.match(cookie, /^estudio_instagram_state=/);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
    assert.match(cookie, /Max-Age=600/);
  });
});

test("callback exchanges normalized code and stores token only in encrypted HttpOnly cookie", async () => {
  const fake = responseQueue();
  let encryptedSession;
  const handler = createInstagramRoutes({
    env: ENV,
    request: fake.request,
    now: () => 1_800_000_000_000,
    nonce: () => "nonce-callback-test",
    encrypt: (value) => { encryptedSession = value; return "ciphertext-session"; },
    decrypt: () => encryptedSession,
  });
  const state = createInstagramState({ redirectTo: "/", siteUrl: SITE_URL, secret: ENV.STATE_SECRET, now: 1_800_000_000_000, nonce: "nonce-callback-test" });
  await withServer(handler, async (base) => {
    const response = await fetch(`${base}/api/instagram/callback?code=oauth-code%23_&state=${encodeURIComponent(state)}`, {
      headers: { cookie: `estudio_instagram_state=${encodeURIComponent(state)}`, "x-forwarded-proto": "https" },
      redirect: "manual",
    });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get("location"), `${SITE_URL}/?instagram=connected#ajustes`);
    assert.equal(fake.calls.length, 3);
    assert.equal(new URLSearchParams(fake.calls[0].options.body).get("code"), "oauth-code");
    assert.equal(encryptedSession.accessToken, "long-token");
    assert.equal(encryptedSession.profile.username, "perfil_teste");
    assert.equal(encryptedSession.expiresAt, 1_805_184_000_000);
    const cookies = response.headers.getSetCookie();
    assert.match(cookies.find((cookie) => cookie.startsWith("estudio_instagram=")), /HttpOnly/);
    assert.match(cookies.find((cookie) => cookie.startsWith("estudio_instagram=")), /Secure/);
    const sessionCookie = cookies.find((cookie) => cookie.startsWith("estudio_instagram="));
    assert.equal(sessionCookie.includes("long-token"), false);
    assert.match(cookies.find((cookie) => cookie.startsWith("estudio_instagram_state=")), /Max-Age=0/);
  });
});

test("callback denied permission without state returns safe UI error and clears state cookie", async () => {
  const handler = createInstagramRoutes({ env: ENV });
  await withServer(handler, async (base) => {
    const response = await fetch(`${base}/api/instagram/callback?error=access_denied&error_reason=user_denied`, {
      headers: { cookie: "estudio_instagram_state=stale-state" },
      redirect: "manual",
    });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get("location"), `${SITE_URL}/?instagram=error&reason=permission_denied#ajustes`);
    assert.match(response.headers.get("set-cookie"), /Max-Age=0/);
  });
});

test("callback rejects mismatched state and expires the temporary state cookie", async () => {
  const handler = createInstagramRoutes({ env: ENV, now: () => 1_800_000_000_000 });
  await withServer(handler, async (base) => {
    const response = await fetch(`${base}/api/instagram/callback?code=code&state=bad-state`, {
      headers: { cookie: "estudio_instagram_state=other-state" },
    });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.error, "instagram_state_invalid");
    assert.match(response.headers.get("set-cookie"), /Max-Age=0/);
    assert.equal(JSON.stringify(body).includes("other-state"), false);
  });
});

test("status returns profile but never token and disconnect clears only Instagram cookie", async () => {
  const session = {
    accessToken: "must-not-appear-in-response",
    expiresAt: 1_805_184_000_000,
    profile: { user_id: "1784", username: "perfil_teste", name: "Perfil Teste", profile_picture_url: "https://cdn.example.test/avatar.jpg", account_type: "BUSINESS", followers_count: 42 },
  };
  const handler = createInstagramRoutes({ env: ENV, decrypt: () => session, encrypt: () => "encrypted" });
  await withServer(handler, async (base) => {
    const status = await fetch(`${base}/api/instagram/status`, { headers: { cookie: "estudio_instagram=session-ciphertext" } });
    assert.equal(status.status, 200);
    const body = await status.json();
    assert.equal(body.connected, true);
    assert.equal(body.username, "perfil_teste");
    assert.equal(body.account_type, "BUSINESS");
    assert.equal("access_token" in body, false);
    assert.equal("token" in body, false);
    assert.equal(JSON.stringify(body).includes("must-not-appear-in-response"), false);

    const disconnected = await fetch(`${base}/api/instagram/disconnect`, { method: "POST" });
    assert.equal(disconnected.status, 200);
    assert.match(disconnected.headers.get("set-cookie"), /^estudio_instagram=/);
    assert.match(disconnected.headers.get("set-cookie"), /Max-Age=0/);
  });
});
