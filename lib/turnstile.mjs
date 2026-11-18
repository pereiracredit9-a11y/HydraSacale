// Cloudflare Turnstile (captcha gratuito) no cadastro. Só é exigido quando TURNSTILE_SECRET_KEY está configurada.
export const turnstileAtivo = (env = process.env) => !!(env.TURNSTILE_SECRET_KEY && env.TURNSTILE_SITE_KEY);
export const turnstileSiteKey = (env = process.env) => (turnstileAtivo(env) ? env.TURNSTILE_SITE_KEY : null);

export async function verificarTurnstile(token, ip, { env = process.env, fetchFn = fetch } = {}) {
  if (!turnstileAtivo(env)) return { ok: true, ignorado: true };
  const t = String(token || ""); if (t.length < 10 || t.length > 4096) return { ok: false };
  try {
    const corpo = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: t }); if (ip && ip !== "?") corpo.set("remoteip", ip);
    const r = await fetchFn("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: corpo, signal: AbortSignal.timeout(5000) });
    const d = await r.json(); return { ok: d?.success === true };
  } catch { return { ok: false, indisponivel: true }; }
}
