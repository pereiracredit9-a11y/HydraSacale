import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Buffer } from 'node:buffer';

const ENV_CANDIDATES = {
  appId: ["IG_APP_ID", "META_APP_ID"],
  appSecret: ["IG_APP_SECRET", "META_APP_SECRET"],
  redirectUri: ["IG_REDIRECT_URI", "META_REDIRECT_URI"],
  siteUrl: ["SITE_URL", "PUBLIC_SITE_URL"],
};
const ALLOWED_REDIRECT_PATHS = new Set(["/", "/ajustes"]);
const IG_SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_messages",
  "instagram_business_manage_comments",
  "instagram_business_manage_insights",
  "instagram_business_content_publish",
];
const STATE_TTL_MS = 10 * 60_000;

export class InstagramLoginError extends Error {
  constructor(code, status = 0) {
    super(code);
    this.name = "InstagramLoginError";
    this.code = code;
    this.status = status;
  }
}

function firstEnv(env, names) {
  for (const name of names) {
    const value = String(env[name] || "").trim();
    if (value) return { name, value };
  }
  return null;
}

export function instagramLoginEnvironment(env = process.env) {
  const chosen = Object.fromEntries(Object.entries(ENV_CANDIDATES).map(([field, names]) => [field, firstEnv(env, names)]));
  const missing = Object.entries(chosen).filter(([, entry]) => !entry).map(([field]) => ENV_CANDIDATES[field][0]);
  const stateSecret = String(env.STATE_SECRET || "").trim() || chosen.appSecret?.value || "";
  if (!stateSecret) missing.push("STATE_SECRET");
  return {
    appId: chosen.appId?.value || "",
    appSecret: chosen.appSecret?.value || "",
    redirectUri: chosen.redirectUri?.value || "",
    stateSecret,
    siteUrl: chosen.siteUrl?.value || "",
    configured: missing.length === 0,
    missing,
  };
}

export function instagramLoginConfig(env = process.env) {
  const { configured, missing } = instagramLoginEnvironment(env);
  return { configured, missing };
}

function redirectPath(value) {
  if (typeof value !== "string" || !ALLOWED_REDIRECT_PATHS.has(value)) {
    throw new TypeError("Instagram OAuth redirect path is not allowed.");
  }
  return value;
}

export function createInstagramState({ redirectTo = "/ajustes", siteUrl, secret, now = Date.now(), nonce = randomBytes(24).toString("base64url") }) {
  if (!secret || typeof secret !== "string") throw new TypeError("Instagram OAuth state secret is required.");
  if (!nonce || typeof nonce !== "string") throw new TypeError("Instagram OAuth state nonce is required.");
  const origin = new URL(siteUrl).origin;
  const payload = Buffer.from(JSON.stringify({ redirect_to: redirectPath(redirectTo), origin, nonce, ts: now })).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyInstagramState({ state, cookieState, secret, siteUrl, now = Date.now() }) {
  try {
    if (typeof state !== "string" || typeof cookieState !== "string" || state !== cookieState || !secret) {
      return { valid: false, reason: "cookie_mismatch" };
    }
    const parts = state.split(".");
    if (parts.length !== 2 || !parts[0] || !parts[1]) return { valid: false, reason: "malformed" };
    const [payloadEncoded, suppliedSignature] = parts;
    const expectedSignature = createHmac("sha256", secret).update(payloadEncoded).digest("base64url");
    const suppliedBuffer = Buffer.from(suppliedSignature);
    const expectedBuffer = Buffer.from(expectedSignature);
    if (suppliedBuffer.length !== expectedBuffer.length || !timingSafeEqual(suppliedBuffer, expectedBuffer)) {
      return { valid: false, reason: "signature_invalid" };
    }

    const payload = JSON.parse(Buffer.from(payloadEncoded, "base64url").toString("utf8"));
    const expectedOrigin = new URL(siteUrl).origin;
    if (payload.origin !== expectedOrigin) return { valid: false, reason: "origin_invalid" };
    if (!ALLOWED_REDIRECT_PATHS.has(payload.redirect_to)) return { valid: false, reason: "redirect_invalid" };
    if (typeof payload.nonce !== "string" || !payload.nonce.trim()) return { valid: false, reason: "nonce_invalid" };
    if (!Number.isSafeInteger(payload.ts) || payload.ts > now || now - payload.ts >= STATE_TTL_MS) {
      return { valid: false, reason: "expired" };
    }
    return { valid: true, payload };
  } catch {
    return { valid: false, reason: "malformed" };
  }
}

// IDs da Meta podem exceder Number.MAX_SAFE_INTEGER. Preserve os algarismos
// antes de JSON.parse; uma resposta já convertida para Number perde precisão.
export function parseMetaJson(source) {
  let previous, beforePrevious;
  const exact = source.replace(/"(?:\\[\s\S]|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[^\s]/g, token => {
    const idValue = previous === ':' && ['"id"', '"user_id"'].includes(beforePrevious) && /^\d+$/.test(token);
    beforePrevious = previous; previous = token;
    return idValue ? '"' + token + '"' : token;
  });
  return JSON.parse(exact);
}

function singleMetaRecord(data, code, status) {
  if (Array.isArray(data?.data)) {
    if (data.data.length !== 1 || data.access_token !== undefined || data.user_id !== undefined || data.id !== undefined) throw new InstagramLoginError(code, status);
    data = data.data[0];
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new InstagramLoginError(code, status);
  return data;
}

async function readJson(response, code) {
  let data;
  try { data = typeof response.text === 'function' ? parseMetaJson(await response.text()) : await response.json(); }
  catch { throw new InstagramLoginError(code, response.status || 0); }
  if (!response.ok) {
    const error = new InstagramLoginError(code, response.status || 0);
    // Diagnóstico seguro: só o motivo devolvido pela Meta, nunca segredos nem códigos.
    const meta = data?.error || data || {};
    error.detail = [meta.error_type || meta.type, meta.code, meta.error_message || meta.message].filter(Boolean).join(' | ').slice(0, 300);
    throw error;
  }
  return data;
}

export class InstagramLogin {
  constructor({ appId, appSecret, redirectUri, version = "v25.0", request = fetch }) {
    this.appId = appId;
    this.appSecret = appSecret;
    this.redirectUri = redirectUri;
    this.version = version;
    this.request = request;
  }

  authorizationUrl(state) {
    const url = new URL("https://www.instagram.com/oauth/authorize");
    url.search = new URLSearchParams({
      client_id: this.appId,
      redirect_uri: this.redirectUri,
      response_type: "code",
      scope: IG_SCOPES.join(","),
      state,
      force_reauth: "true",
    }).toString();
    return url.toString();
  }

  async exchangeCode(code) {
    const body = new URLSearchParams({
      client_id: this.appId,
      client_secret: this.appSecret,
      grant_type: "authorization_code",
      redirect_uri: this.redirectUri,
      code,
    });
    let response;
    try {
      response = await this.request("https://api.instagram.com/oauth/access_token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new InstagramLoginError("CODE_EXCHANGE_FAILED");
    }
    const data = singleMetaRecord(await readJson(response, "CODE_EXCHANGE_FAILED"), 'INVALID_CODE_RESPONSE', response.status || 0);
    const token = data.access_token;
    const userId = data.user_id;
    if ((typeof token !== "string" || !token) || (typeof userId !== "string" && typeof userId !== "number") || (typeof userId === 'number' && !Number.isSafeInteger(userId))) {
      throw new InstagramLoginError("INVALID_CODE_RESPONSE", response.status || 0);
    }
    const permissions = data.permissions;
    return { accessToken: token, userId: String(userId), ...(typeof permissions === 'string' || Array.isArray(permissions) ? { permissions: Array.isArray(permissions) ? permissions : permissions.split(',').map(p => p.trim()).filter(Boolean) } : {}) };
  }

  async exchangeLongLived(shortToken) {
    if (typeof shortToken !== "string" || !shortToken) throw new InstagramLoginError("INVALID_SHORT_TOKEN");
    const url = new URL("https://graph.instagram.com/access_token");
    url.search = new URLSearchParams({
      grant_type: "ig_exchange_token",
      client_secret: this.appSecret,
      access_token: shortToken,
    }).toString();
    let response;
    try { response = await this.request(url, { method: "GET", redirect: "error", signal: AbortSignal.timeout(20000) }); }
    catch { throw new InstagramLoginError("LONG_TOKEN_EXCHANGE_FAILED"); }
    const data = await readJson(response, "LONG_TOKEN_EXCHANGE_FAILED");
    if (typeof data?.access_token !== "string" || !data.access_token) {
      throw new InstagramLoginError("INVALID_LONG_TOKEN_RESPONSE", response.status || 0);
    }
    const expiresIn = Number(data.expires_in);
    if (!Number.isFinite(expiresIn) || expiresIn <= 0) throw new InstagramLoginError("INVALID_TOKEN_EXPIRY", response.status || 0);
    return { accessToken: data.access_token, expiresIn };
  }

  async getProfile(longToken) {
    if (typeof longToken !== "string" || !longToken) throw new InstagramLoginError("INVALID_LONG_TOKEN");
    const url = new URL(`https://graph.instagram.com/${this.version}/me`);
    url.search = new URLSearchParams({
      fields: "id,user_id,username,name,profile_picture_url,account_type,followers_count",
      access_token: longToken,
    }).toString();
    let response;
    try { response = await this.request(url, { method: "GET", redirect: "error", signal: AbortSignal.timeout(20000) }); }
    catch { throw new InstagramLoginError("PROFILE_LOOKUP_FAILED"); }
    const data = singleMetaRecord(await readJson(response, "PROFILE_LOOKUP_FAILED"), 'INVALID_PROFILE_RESPONSE', response.status || 0);
    const userId = data?.user_id ?? data?.id;
    if ([userId, data?.id].some(id => typeof id === 'number' && !Number.isSafeInteger(id))) {
      throw new InstagramLoginError("INVALID_PROFILE_RESPONSE", response.status || 0);
    }
    const professionalTypes = new Set(["BUSINESS", "CREATOR", "MEDIA_CREATOR"]);
    if (!professionalTypes.has(String(data?.account_type || "").toUpperCase())) {
      throw new InstagramLoginError("ACCOUNT_NOT_PROFESSIONAL", response.status || 0);
    }
    if ((typeof userId !== "string" && typeof userId !== "number") || !String(userId) || typeof data.username !== "string" || !data.username) {
      throw new InstagramLoginError("INVALID_PROFILE_RESPONSE", response.status || 0);
    }
    if (data.followers_count != null && (!Number.isFinite(Number(data.followers_count)) || Number(data.followers_count) < 0)) {
      throw new InstagramLoginError("INVALID_PROFILE_RESPONSE", response.status || 0);
    }
    return { ...data, user_id: String(userId) };
  }
}
