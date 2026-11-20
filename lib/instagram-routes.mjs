import { randomBytes } from "node:crypto";
import { cifrarSessaoMeta, decifrarSessaoMeta } from "./meta-session.mjs";
import { createInstagramState, instagramLoginEnvironment, InstagramLogin, verifyInstagramState } from "./instagram-login.mjs";

const STATE_COOKIE = "estudio_instagram_state";
const SESSION_COOKIE = "estudio_instagram";
const MAX_SESSION_SECONDS = 60 * 24 * 60 * 60;

function readCookie(req, name) {
  for (const part of String(req.headers.cookie || "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) {
      try { return decodeURIComponent(value.join("=")); } catch { return null; }
    }
  }
  return null;
}

function secureCookie(req, env) {
  const proto = String(req.headers["x-forwarded-proto"] || (env.VERCEL === "1" ? "https" : "http")).split(",")[0].trim();
  return proto === "https" ? "; Secure" : "";
}

function serializedCookie(req, env, name, value, maxAge) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secureCookie(req, env)}`;
}

function json(res, status, value, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });
  res.end(JSON.stringify(value));
}

function redirect(res, location, cookies = []) {
  res.writeHead(302, { Location: location, "Cache-Control": "no-store", ...(cookies.length ? { "Set-Cookie": cookies } : {}) });
  res.end();
}

function safeMetaReason(error) {
  const code = error?.code;
  if (code === "ACCOUNT_NOT_PROFESSIONAL") return "account_type";
  if (code === "CODE_EXCHANGE_FAILED" || code === "INVALID_CODE_RESPONSE") return "token_exchange";
  if (code === "LONG_TOKEN_EXCHANGE_FAILED" || code === "INVALID_LONG_TOKEN_RESPONSE" || code === "INVALID_TOKEN_EXPIRY") return "token_exchange";
  if (code === "PROFILE_LOOKUP_FAILED" || code === "INVALID_PROFILE_RESPONSE") return "profile";
  if (code === "PROFILE_ID_MISMATCH") return "authorization";
  return "authorization";
}

function returnUrl(siteUrl, redirectTo, query) {
  const target = new URL(redirectTo, siteUrl);
  target.search = new URLSearchParams(query).toString();
  target.hash = "ajustes";
  return target.toString();
}

function clearStateCookie(req, env) {
  return serializedCookie(req, env, STATE_COOKIE, "", 0);
}

export function createInstagramRoutes({
  env = process.env,
  request = fetch,
  now = Date.now,
  nonce = () => randomBytes(24).toString("base64url"),
  encrypt = cifrarSessaoMeta,
  decrypt = decifrarSessaoMeta,
} = {}) {
  return async function handleInstagramRoute(req, res, url) {
    const path = url.pathname;
    if (!["/api/instagram/auth", "/api/instagram/callback", "/api/instagram/status", "/api/instagram/disconnect"].includes(path)) return false;
    const settings = instagramLoginEnvironment(env);
    const { configured, missing } = settings;

    if (path === "/api/instagram/auth" && req.method === "GET") {
      if (!configured) { json(res, 503, { error: "instagram_not_configured", missing }); return true; }
      try {
        const state = createInstagramState({ redirectTo: "/", siteUrl: settings.siteUrl, secret: settings.stateSecret, now: now(), nonce: nonce() });
        const login = new InstagramLogin({ appId: settings.appId, appSecret: settings.appSecret, redirectUri: settings.redirectUri, version: env.META_GRAPH_VERSION || "v25.0", request });
        const cookie = serializedCookie(req, env, STATE_COOKIE, state, 600);
        redirect(res, login.authorizationUrl(state), [cookie]);
      } catch {
        json(res, 500, { error: "instagram_authorization_start_failed" });
        return true;
      }
      return true;
    }

    if (path === "/api/instagram/callback" && req.method === "GET") {
      const state = url.searchParams.get("state");
      const stateCookie = readCookie(req, STATE_COOKIE);
      const verification = verifyInstagramState({ state, cookieState: stateCookie, secret: settings.stateSecret, siteUrl: settings.siteUrl, now: now() });

      const denied = url.searchParams.get("error");
      if (denied) {
        const redirectTo = verification.valid ? verification.payload.redirect_to : "/";
        redirect(res, returnUrl(settings.siteUrl, redirectTo, { instagram: "error", reason: "permission_denied" }), [clearStateCookie(req, env)]);
        return true;
      }

      if (!verification.valid) {
        json(res, 400, { error: "instagram_state_invalid" }, { "Set-Cookie": clearStateCookie(req, env) });
        return true;
      }

      const code = String(url.searchParams.get("code") || "").replace(/#_$/, "");
      if (!code) {
        redirect(res, returnUrl(settings.siteUrl, verification.payload.redirect_to, { instagram: "error", reason: "missing_code" }), [clearStateCookie(req, env)]);
        return true;
      }

      try {
        if (!configured) throw Object.assign(new Error("not configured"), { code: "NOT_CONFIGURED" });
        const login = new InstagramLogin({ appId: settings.appId, appSecret: settings.appSecret, redirectUri: settings.redirectUri, version: env.META_GRAPH_VERSION || "v25.0", request });
        const shortToken = await login.exchangeCode(code);
        const longToken = await login.exchangeLongLived(shortToken.accessToken);
        const profile = await login.getProfile(longToken.accessToken);
        if (shortToken.userId !== String(profile.id ?? profile.user_id)) throw Object.assign(new Error("profile mismatch"), { code: "PROFILE_ID_MISMATCH" });

        const expiresAt = now() + longToken.expiresIn * 1000;
        const session = {
          accessToken: longToken.accessToken,
          userId: profile.user_id,
          profile: {
            username: profile.username,
            name: profile.name || null,
            profile_picture_url: profile.profile_picture_url || null,
            account_type: profile.account_type,
            followers_count: Number.isFinite(Number(profile.followers_count)) ? Number(profile.followers_count) : null,
          },
          expiresAt,
        };
        const maxAge = Math.max(0, Math.min(MAX_SESSION_SECONDS, Math.floor(longToken.expiresIn)));
        const sessionCookie = serializedCookie(req, env, SESSION_COOKIE, encrypt(session, settings.appSecret), maxAge);
        redirect(res, returnUrl(settings.siteUrl, verification.payload.redirect_to, { instagram: "connected" }), [sessionCookie, clearStateCookie(req, env)]);
      } catch (error) {
        const reason = error?.code === "NOT_CONFIGURED" ? "not_configured" : safeMetaReason(error);
        redirect(res, returnUrl(settings.siteUrl, verification.payload.redirect_to, { instagram: "error", reason }), [clearStateCookie(req, env)]);
      }
      return true;
    }

    if (path === "/api/instagram/status" && req.method === "GET") {
      const status = { configured, missing, connected: false };
      const encrypted = readCookie(req, SESSION_COOKIE);
      if (!encrypted || !settings.appSecret) { json(res, 200, status); return true; }
      let session;
      try { session = decrypt(encrypted, settings.appSecret); } catch { json(res, 200, status); return true; }
      if (!session?.accessToken || !session?.profile || !Number.isFinite(session.expiresAt) || session.expiresAt <= now()) {
        json(res, 200, status, { "Set-Cookie": serializedCookie(req, env, SESSION_COOKIE, "", 0) });
        return true;
      }
      json(res, 200, {
        configured: configured,
        missing,
        connected: true,
        username: session.profile.username,
        name: session.profile.name,
        profile_picture_url: session.profile.profile_picture_url,
        account_type: session.profile.account_type,
        followers_count: session.profile.followers_count,
        expires_at: new Date(session.expiresAt).toISOString(),
      });
      return true;
    }

    if (path === "/api/instagram/disconnect" && req.method === "POST") {
      json(res, 200, { ok: true }, { "Set-Cookie": serializedCookie(req, env, SESSION_COOKIE, "", 0) });
      return true;
    }

    return false;
  };
}
