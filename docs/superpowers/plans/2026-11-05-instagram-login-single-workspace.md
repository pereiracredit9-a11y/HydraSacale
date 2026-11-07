# Instagram Login Single-Workspace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current Facebook Login connector with Instagram API with Instagram Login for one professional Instagram account per browser session.

**Architecture:** Keep the Node.js/Vercel server and encrypted HttpOnly session cookie. Add a dedicated Instagram OAuth client and a dependency-injected route handler for authorization, code exchange, profile lookup, status, and disconnect. Update the existing Settings card while leaving Zernio/Social Planner publishing untouched.

**Tech Stack:** Node.js ES modules, built-in `node:test`, native HTTP/Vercel handler, browser ES modules, Meta Instagram Login endpoints.

**Spec:** `docs/superpowers/specs/2026-11-05-instagram-login-single-workspace-design.md`

## Global Constraints

- Use `IG_APP_ID`, `IG_APP_SECRET`, `IG_REDIRECT_URI`, `STATE_SECRET`, and `SITE_URL`; never fall back to Facebook App credentials.
- Authorization endpoint is `https://www.instagram.com/oauth/authorize`.
- Token exchange endpoint is `https://api.instagram.com/oauth/access_token`; long-lived exchange and profile use `https://graph.instagram.com`.
- Request only `instagram_business_basic`, `instagram_business_manage_messages`, `instagram_business_manage_comments`, `instagram_business_manage_insights`, `instagram_business_content_publish`; never request `pages_*` or legacy `instagram_basic`.
- Keep App Secret, short-lived token, long-lived token, authorization code, and cookies server-side; status returns profile fields only.
- State HMAC uses `STATE_SECRET` independent of `IG_APP_SECRET`, expires at 10 minutes, includes a nonce, and is bound to an HttpOnly cookie.
- Pin redirect origin to `SITE_URL`; accept only allowlisted local SPA return paths.
- Use `IG_APP_SECRET` as the key supplied to the existing AES-GCM session-cookie helper; do not reuse it as the state HMAC key.
- Keep Zernio/Social Planner connection and publishing behavior unchanged.
- Do not add tenants, RLS, database persistence, cron, webhook subscriptions, or webhooks in this implementation.
- No dependency additions; inject HTTP request and clock/nonce functions for deterministic `node:test` coverage.

## Review Focus

- Callback with denied permission, missing code, malformed/expired state, or wrong cookie must clear the temporary state cookie and redirect safely without exposing provider text or credentials. (Task 3.)
- Token exchange may return either `{ access_token, user_id }` or `{ data: [{ access_token, user_id }] }`; both shapes must be handled. (Task 2.)
- A callback code ending in `#_` must be normalized before exchange; `IG_REDIRECT_URI` must remain byte-for-byte identical in authorize and token exchange. (Tasks 2–3.)
- Missing token/profile fields, non-professional `account_type`, malformed `expires_in`, and refresh/profile errors must not create a connected cookie. (Tasks 2–3.)
- Missing state cookie, altered state, external `redirect_to`, or status request with no valid session must fail/return disconnected without token properties. (Tasks 1, 3.)

---

### Task 1: Instagram config and signed OAuth state

**Files:**
- Create: `lib/instagram-login.mjs`
- Create: `tests/instagram-login.test.mjs`
- Modify: `lib/meta-config.mjs`
- Modify: `tests/meta-config.test.mjs`

**Interfaces:**
- `instagramLoginConfig(env = process.env) -> { configured: boolean, missing: string[] }` checks exactly `IG_APP_ID`, `IG_APP_SECRET`, `IG_REDIRECT_URI`, `STATE_SECRET`, `SITE_URL`.
- `createInstagramState({ redirectTo, siteUrl, secret, now, nonce }) -> string` and `verifyInstagramState({ state, cookieState, secret, siteUrl, now }) -> { valid: boolean, payload?: object, reason?: string }`.
- State payload has `redirect_to`, `origin` set from `SITE_URL`, `nonce`, and `ts` in epoch milliseconds; no user or tenant fields.
- Valid redirect path is `/` or `/ajustes` only; do not accept a URL or protocol-relative path.

- [ ] **Step 1: Write failing configuration and state tests**
  - Assert exact missing variable names and that values, including supplied Secret, are not returned.
  - Assert state verifies at 9m59s; rejects at 10m, modified HMAC, missing/different cookie, malformed payload, empty nonce, and external redirect paths.

- [ ] **Step 2: Run `node --test tests/instagram-login.test.mjs tests/meta-config.test.mjs`; confirm failure is missing implementation**

- [ ] **Step 3: Implement config and state helpers**
  - Use Node `crypto` HMAC-SHA256, base64url, `timingSafeEqual`, injected clock and nonce; bind redirect origin to configured `SITE_URL`.

- [ ] **Step 4: Rerun focused tests; confirm pass**

### Task 2: Instagram Login provider client

**Files:**
- Modify: `lib/instagram-login.mjs`
- Modify: `tests/instagram-login.test.mjs`

**Interfaces:**
- `InstagramLogin({ appId, appSecret, redirectUri, version = "v25.0", request = fetch })` exposes `authorizationUrl(state)`, `exchangeCode(code)`, `exchangeLongLived(shortToken)`, and `getProfile(longToken)`.
- `authorizationUrl(state)` returns Instagram authorize URL with the exact five scopes, exact redirect URI, `response_type=code`, `state`, and `force_reauth=true`.
- `exchangeCode(code)` POSTs form-urlencoded `client_id`, `client_secret`, `grant_type=authorization_code`, `redirect_uri`, `code` to `https://api.instagram.com/oauth/access_token`.
- `exchangeLongLived(shortToken)` GETs `https://graph.instagram.com/access_token` with `grant_type=ig_exchange_token`, `client_secret`, `access_token`.
- `getProfile(longToken)` GETs `https://graph.instagram.com/v25.0/me` with fields `user_id,username,name,profile_picture_url,account_type,followers_count` and token.

- [ ] **Step 1: Write failing URL, request-shape, error, and response-shape tests**
  - Check there are no Facebook endpoints, `pages_*` scopes, or `instagram_basic`.
  - Check both short-token response shapes, exact exchange parameters, long-lived exchange, and profile query.
  - Reject empty/malformed tokens/profile, non-professional account type, and invalid/missing expiry.

- [ ] **Step 2: Run focused test and confirm expected failures**

- [ ] **Step 3: Implement provider client with injected `request`**
  - Normalize provider failures to safe codes; thrown messages must not include request URLs or secret/token values.

- [ ] **Step 4: Rerun focused tests; confirm pass**

### Task 3: OAuth HTTP handlers and encrypted browser session

**Files:**
- Create: `lib/instagram-routes.mjs`
- Create: `tests/instagram-routes.test.mjs`
- Modify: `server.mjs`
- Keep: `lib/meta-session.mjs`

**Interfaces:**
- `createInstagramRoutes({ env = process.env, request = fetch, now = Date.now, nonce = randomNonce, encrypt = cifrarSessaoMeta, decrypt = decifrarSessaoMeta }) -> async (req, res, url) -> boolean` handles the four Instagram routes and returns `true` when it handled a route.
- Handled endpoints: `GET /api/instagram/auth`, `GET /api/instagram/callback`, `GET /api/instagram/status`, `POST /api/instagram/disconnect`.
- Status schema: `{ configured, missing, connected, username?, name?, profile_picture_url?, account_type?, followers_count?, expires_at? }`. It never includes token/code/cookie/secret/state.
- Cookie names: `estudio_instagram` and `estudio_instagram_state`; use existing cookie policy: HttpOnly, SameSite=Lax, Path=/, Secure on HTTPS.
- Return redirects: success `SITE_URL/?instagram=connected#ajustes`; safe failure `SITE_URL/?instagram=error&reason=<allowlisted-code>#ajustes`.
- Use `IG_APP_SECRET` only for Instagram code/token operations and encrypted-session key input; use `STATE_SECRET` only for state signing.

- [ ] **Step 1: Write failing route-handler integration tests**
  - Use a local `node:http` server around the returned handler and injected request double; no live Meta requests.
  - Auth with incomplete env returns a safe 503; configured auth sets state cookie and redirects to Instagram.
  - Callback success normalizes `#_`, exchanges short/long tokens, fetches profile, sets encrypted session, clears state, and redirects to SPA hash route.
  - Denied permission, missing/invalid code, malformed/expired/mismatched state, and external redirect all clear state and produce safe result.
  - Status has no token-shaped keys; disconnect expires Instagram session cookie only.

- [ ] **Step 2: Run `node --test tests/instagram-routes.test.mjs`; confirm expected missing-handler failures**

- [ ] **Step 3: Implement `createInstagramRoutes` and wire it into `server.mjs`**
  - Dispatch Instagram handler before generic API 404; retire legacy `/api/meta/auth`, `/api/meta/callback`, `/api/meta/status`, `/api/meta/selecionar`, `/api/meta/desconectar` with explicit HTTP 410 JSON response so they cannot trigger Facebook Login.

- [ ] **Step 4: Rerun route tests; confirm pass**

### Task 4: Settings UX and old connector removal

**Files:**
- Create: `public/js/instagram-login-ui.mjs`
- Modify: `public/js/app.mjs`
- Modify: `tests/instagram-login-ui.test.mjs`

**Interfaces:**
- `instagramLoginViewModel(status) -> { statusLabel, actionLabel, disabled, help, profile? }` consumes Task 3 status schema.
- CTA label is “Conectar pelo Instagram”; it navigates by full-page `window.location.href = "/api/instagram/auth"` only if configured and disconnected.
- On connected state render only username, profile photo, account type, expiry and disconnect; never render token.

- [ ] **Step 1: Write failing UI view-model tests**
  - Missing config disables CTA and lists only missing names; configured/disconnected enables it; connected shows profile and disconnect without token.
  - Copy says direct Instagram authorization, professional account, no Facebook Page, and distinct Zernio publishing.

- [ ] **Step 2: Run focused tests and confirm expected failure**

- [ ] **Step 3: Implement Settings UI and handlers**
  - Remove Facebook Page selection and calls to `/api/meta/*`; do not alter Zernio controls or handlers.

- [ ] **Step 4: Rerun focused tests and confirm pass**

### Task 5: Regression and Meta Developers handoff

**Files:**
- Modify tests only if a concrete regression is uncovered.

**Interfaces:**
- No new runtime interface; verify Tasks 1–4 and provide the manual setup checklist.

- [ ] **Step 1: Run focused OAuth, routes, and UI tests**
  - `node --test tests/instagram-login.test.mjs tests/instagram-routes.test.mjs tests/instagram-login-ui.test.mjs`
  - Expected: all pass; no token/secret in captured HTTP bodies, headers visible to JavaScript, URLs, or safe logs.

- [ ] **Step 2: Run all project tests**
  - `npm test`
  - Expected: all tests pass, including existing Zernio and Story tests.

- [ ] **Step 3: Run static checks**
  - `node --check` changed `.mjs` modules and `git diff --check`; verify no new dependencies or secret values in tracked files.

- [ ] **Step 4: Deliver Meta setup checklist for manual verification**
  - Configure Business app → Instagram → API setup with Instagram Login.
  - Set `IG_APP_ID`, `IG_APP_SECRET`, `IG_REDIRECT_URI`, `STATE_SECRET`, and `SITE_URL` in Vercel Production; redeploy.
  - Register exact callback `https://escallehot.vercel.app/api/instagram/callback`.
  - Add the professional account as Instagram Tester in development mode and accept the invite at Instagram → Settings → Apps and websites.
  - Verify the account is Business/Creator; complete OAuth and confirm only username/avatar/account type appear in browser.
