import test from "node:test";
import assert from "node:assert/strict";
import { instagramLoginConfig, instagramLoginEnvironment, createInstagramState, verifyInstagramState, InstagramLogin } from "../lib/instagram-login.mjs";

const envCompleto = {
  IG_APP_ID: "instagram-app-id",
  IG_APP_SECRET: "app-secret-never-return-this",
  IG_REDIRECT_URI: "https://escallehot.vercel.app/api/instagram/callback",
  STATE_SECRET: "state-secret-test",
  SITE_URL: "https://escallehot.vercel.app",
};

const profile = {
  user_id: "17840000000000001",
  username: "perfil_teste",
  name: "Perfil Teste",
  profile_picture_url: "https://cdn.example.test/avatar.jpg",
  account_type: "BUSINESS",
  followers_count: 321,
};

function fakeRequest(responses) {
  const calls = [];
  const request = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    const response = responses.shift();
    if (!response) throw new Error("Unexpected request");
    return { ok: true, status: 200, json: async () => response };
  };
  return { calls, request };
}

test("Instagram config lista apenas nomes ausentes sem revelar valores", () => {
  const result = instagramLoginConfig({ IG_APP_ID: "id-value", IG_APP_SECRET: "secret-value" });
  assert.deepEqual(result, {
    configured: false,
    missing: ["IG_REDIRECT_URI", "SITE_URL"],
  });
  assert.equal(JSON.stringify(result).includes("secret-value"), false);
});

test("Instagram config aceita os nomes de segredo já usados pelo Lovable", () => {
  const envLovable = {
    META_APP_ID: "instagram-app-id",
    META_APP_SECRET: "app-secret-never-return-this",
    META_REDIRECT_URI: "https://escallehot.vercel.app/api/instagram/callback",
    PUBLIC_SITE_URL: "https://escallehot.vercel.app",
  };
  assert.deepEqual(instagramLoginConfig(envLovable), { configured: true, missing: [] });
  assert.deepEqual(instagramLoginEnvironment(envLovable), {
    appId: "instagram-app-id",
    appSecret: "app-secret-never-return-this",
    redirectUri: "https://escallehot.vercel.app/api/instagram/callback",
    stateSecret: "app-secret-never-return-this",
    siteUrl: "https://escallehot.vercel.app",
    configured: true,
    missing: [],
  });
});

test("Instagram config também aceita variáveis dedicadas IG_* e STATE_SECRET", () => {
  assert.deepEqual(instagramLoginConfig(envCompleto), { configured: true, missing: [] });
  assert.equal(instagramLoginEnvironment(envCompleto).stateSecret, "state-secret-test");
});

test("Instagram state válido pode ser lido antes de dez minutos", () => {
  const state = createInstagramState({
    redirectTo: "/ajustes",
    siteUrl: envCompleto.SITE_URL,
    secret: envCompleto.STATE_SECRET,
    now: 1_800_000_000_000,
    nonce: "nonce-fixed-test",
  });
  const result = verifyInstagramState({
    state,
    cookieState: state,
    secret: envCompleto.STATE_SECRET,
    siteUrl: envCompleto.SITE_URL,
    now: 1_800_000_599_000,
  });
  assert.equal(result.valid, true);
  assert.equal(result.payload.redirect_to, "/ajustes");
  assert.equal(result.payload.origin, envCompleto.SITE_URL);
  assert.equal(result.payload.nonce, "nonce-fixed-test");
  assert.equal(result.payload.ts, 1_800_000_000_000);
  assert.equal("user_id" in result.payload, false);
  assert.equal("tenant_id" in result.payload, false);
});

test("Instagram state expira ao completar dez minutos", () => {
  const state = createInstagramState({ redirectTo: "/", siteUrl: envCompleto.SITE_URL, secret: envCompleto.STATE_SECRET, now: 1_800_000_000_000, nonce: "n1" });
  const result = verifyInstagramState({ state, cookieState: state, secret: envCompleto.STATE_SECRET, siteUrl: envCompleto.SITE_URL, now: 1_800_000_600_000 });
  assert.equal(result.valid, false);
  assert.equal(result.reason, "expired");
});

test("Instagram state rejeita assinatura alterada ou cookie não correspondente", () => {
  const state = createInstagramState({ redirectTo: "/", siteUrl: envCompleto.SITE_URL, secret: envCompleto.STATE_SECRET, now: 1_800_000_000_000, nonce: "n2" });
  const [payload, signature] = state.split(".");
  const alterado = `${payload}.${signature.slice(0, -1)}${signature.endsWith("a") ? "b" : "a"}`;
  for (const candidate of [
    { state: alterado, cookieState: alterado },
    { state, cookieState: "state-de-outra-sessao" },
  ]) {
    const result = verifyInstagramState({ ...candidate, secret: envCompleto.STATE_SECRET, siteUrl: envCompleto.SITE_URL, now: 1_800_000_001_000 });
    assert.equal(result.valid, false);
  }
});

test("Instagram state recusa callback e redirect para outra origem", () => {
  assert.throws(() => createInstagramState({ redirectTo: "https://evil.example/steal", siteUrl: envCompleto.SITE_URL, secret: envCompleto.STATE_SECRET, now: 1_800_000_000_000, nonce: "n3" }), /redirect/i);
  assert.throws(() => createInstagramState({ redirectTo: "//evil.example/path", siteUrl: envCompleto.SITE_URL, secret: envCompleto.STATE_SECRET, now: 1_800_000_000_000, nonce: "n4" }), /redirect/i);
  assert.throws(() => createInstagramState({ redirectTo: "/", siteUrl: envCompleto.SITE_URL, secret: envCompleto.STATE_SECRET, now: 1_800_000_000_000, nonce: "" }), /nonce/i);
});

test("Instagram Login URL usa endpoint e escopos Instagram, não Facebook Login", () => {
  const login = new InstagramLogin({ appId: envCompleto.IG_APP_ID, appSecret: envCompleto.IG_APP_SECRET, redirectUri: envCompleto.IG_REDIRECT_URI });
  const url = new URL(login.authorizationUrl("state-test"));
  assert.equal(url.origin + url.pathname, "https://www.instagram.com/oauth/authorize");
  assert.equal(url.searchParams.get("client_id"), "instagram-app-id");
  assert.equal(url.searchParams.get("redirect_uri"), envCompleto.IG_REDIRECT_URI);
  assert.equal(url.searchParams.get("response_type"), "code");
  assert.equal(url.searchParams.get("force_reauth"), "true");
  assert.equal(url.searchParams.get("state"), "state-test");
  assert.deepEqual(url.searchParams.get("scope").split(","), [
    "instagram_business_basic",
    "instagram_business_manage_messages",
    "instagram_business_manage_comments",
    "instagram_business_manage_insights",
    "instagram_business_content_publish",
  ]);
  assert.equal(url.href.includes("facebook.com"), false);
  assert.equal(url.searchParams.get("scope").includes("pages_"), false);
  assert.equal(url.searchParams.get("scope").includes("instagram_basic"), false);
});

test("Instagram code exchange POSTs the required form and accepts object response", async () => {
  const fake = fakeRequest([{ access_token: "short-token", user_id: "1784" }]);
  const login = new InstagramLogin({ appId: envCompleto.IG_APP_ID, appSecret: envCompleto.IG_APP_SECRET, redirectUri: envCompleto.IG_REDIRECT_URI, request: fake.request });
  const result = await login.exchangeCode("oauth-code");
  assert.deepEqual(result, { accessToken: "short-token", userId: "1784" });
  assert.equal(fake.calls.length, 1);
  assert.equal(fake.calls[0].url, "https://api.instagram.com/oauth/access_token");
  assert.equal(fake.calls[0].options.method, "POST");
  assert.match(fake.calls[0].options.headers["Content-Type"], /application\/x-www-form-urlencoded/);
  assert.deepEqual(Object.fromEntries(new URLSearchParams(fake.calls[0].options.body)), {
    client_id: "instagram-app-id",
    client_secret: envCompleto.IG_APP_SECRET,
    grant_type: "authorization_code",
    redirect_uri: envCompleto.IG_REDIRECT_URI,
    code: "oauth-code",
  });
});

test("Instagram code exchange accepts data-array response", async () => {
  const fake = fakeRequest([{ data: [{ access_token: "short-token-array", user_id: 1784 }] }]);
  const login = new InstagramLogin({ appId: envCompleto.IG_APP_ID, appSecret: envCompleto.IG_APP_SECRET, redirectUri: envCompleto.IG_REDIRECT_URI, request: fake.request });
  assert.deepEqual(await login.exchangeCode("code"), { accessToken: "short-token-array", userId: "1784" });
});

test('Instagram preserva IDs numericos grandes no JSON real da Meta', async () => {
  const login = new InstagramLogin({ appId: 'app', appSecret: 'secret', redirectUri: 'https://studio.test/callback',
    request: async () => new Response('{"data":[{"access_token":"short","user_id":17841400000000001,"permissions":"instagram_business_basic"}]}'),
  });
  assert.equal((await login.exchangeCode('code')).userId, '17841400000000001');
  login.request = async () => new Response('{"id":17841400000000001,"user_id":17840000000000003,"username":"tester","name":"Nome com \\"user_id\\":123 e espaços","account_type":"BUSINESS","followers_count":321}');
  const result = await login.getProfile('token');
  assert.equal(result.id, '17841400000000001');
  assert.equal(result.user_id, '17840000000000003');
  assert.equal(result.name, 'Nome com "user_id":123 e espaços');
  assert.equal(result.followers_count, 321);
});

test('Instagram recusa ID que ja chegou arredondado ao adaptador', async () => {
  const fake = fakeRequest([{ access_token: 'short', user_id: Number('17841400000000001') }]);
  const login = new InstagramLogin({ appId: 'app', appSecret: 'secret', redirectUri: 'https://studio.test/callback', request: fake.request });
  await assert.rejects(login.exchangeCode('code'), error => error.code === 'INVALID_CODE_RESPONSE');
});

test('Instagram aceita um perfil envelopado e recusa respostas ambiguas', async () => {
  const login = new InstagramLogin({ appId: 'app', appSecret: 'secret', redirectUri: 'https://studio.test/callback',
    request: async () => new Response(JSON.stringify({ data: [{ ...profile, id: 'app-id' }] })),
  });
  assert.deepEqual(await login.getProfile('token'), { ...profile, id: 'app-id' });
  for (const data of [{ data: [] }, { data: [{ ...profile }, { ...profile }] }, { user_id: 'other', data: [{ ...profile }] }]) {
    login.request = async () => new Response(JSON.stringify(data));
    await assert.rejects(login.getProfile('token'), error => error.code === 'INVALID_PROFILE_RESPONSE');
    await assert.rejects(login.exchangeCode('code'), error => error.code === 'INVALID_CODE_RESPONSE');
  }
});

test('leitura de IDs nao transforma JSON malformado em uma resposta valida', async () => {
  const login = new InstagramLogin({ appId: 'app', appSecret: 'secret', redirectUri: 'https://studio.test/callback',
    request: async () => new Response('{"access_token":"short","user_id":1 2}'),
  });
  await assert.rejects(login.exchangeCode('code'), error => error.code === 'CODE_EXCHANGE_FAILED');
});

test("Instagram long-lived exchange and profile use graph.instagram.com", async () => {
  const fake = fakeRequest([{ access_token: "long-token", token_type: "bearer", expires_in: 5_184_000 }, profile]);
  const login = new InstagramLogin({ appId: envCompleto.IG_APP_ID, appSecret: envCompleto.IG_APP_SECRET, redirectUri: envCompleto.IG_REDIRECT_URI, request: fake.request });
  assert.deepEqual(await login.exchangeLongLived("short-token"), { accessToken: "long-token", expiresIn: 5_184_000 });
  assert.deepEqual(await login.getProfile("long-token"), profile);
  const exchangeUrl = new URL(fake.calls[0].url);
  assert.equal(exchangeUrl.origin + exchangeUrl.pathname, "https://graph.instagram.com/access_token");
  assert.equal(exchangeUrl.searchParams.get("grant_type"), "ig_exchange_token");
  assert.equal(exchangeUrl.searchParams.get("client_secret"), envCompleto.IG_APP_SECRET);
  assert.equal(exchangeUrl.searchParams.get("access_token"), "short-token");
  const profileUrl = new URL(fake.calls[1].url);
  assert.equal(profileUrl.origin + profileUrl.pathname, "https://graph.instagram.com/v25.0/me");
  assert.equal(profileUrl.searchParams.get("fields"), "id,user_id,username,name,profile_picture_url,account_type,followers_count");
  assert.equal(profileUrl.searchParams.get("access_token"), "long-token");
});

test("Instagram Login rejects personal accounts and malformed token expiry", async () => {
  const personal = fakeRequest([{ user_id: "1784", username: "personal", account_type: "PERSONAL" }]);
  const loginPersonal = new InstagramLogin({ appId: envCompleto.IG_APP_ID, appSecret: envCompleto.IG_APP_SECRET, redirectUri: envCompleto.IG_REDIRECT_URI, request: personal.request });
  await assert.rejects(() => loginPersonal.getProfile("token"), (error) => error.code === "ACCOUNT_NOT_PROFESSIONAL");

  for (const response of [{ access_token: "long" }, { access_token: "long", expires_in: "not-a-number" }]) {
    const expiry = fakeRequest([response]);
    const loginExpiry = new InstagramLogin({ appId: envCompleto.IG_APP_ID, appSecret: envCompleto.IG_APP_SECRET, redirectUri: envCompleto.IG_REDIRECT_URI, request: expiry.request });
    await assert.rejects(() => loginExpiry.exchangeLongLived("short"), (error) => error.code === "INVALID_TOKEN_EXPIRY");
  }

  const malformedProfile = fakeRequest([{ ...profile, followers_count: "a lot" }]);
  const loginProfile = new InstagramLogin({ appId: envCompleto.IG_APP_ID, appSecret: envCompleto.IG_APP_SECRET, redirectUri: envCompleto.IG_REDIRECT_URI, request: malformedProfile.request });
  await assert.rejects(() => loginProfile.getProfile("token"), (error) => error.code === "INVALID_PROFILE_RESPONSE");
});
