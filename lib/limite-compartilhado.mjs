// Contadores compartilhados entre todas as instâncias do servidor (Upstash Redis via REST).
// Sem UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN, devolve null e o chamador usa a memória local.
// Na Vercel cada instância tem a sua memória; com o Redis, o limite vale para todas ao mesmo tempo.
const cfg = (env) => { const url = String(env.UPSTASH_REDIS_REST_URL || "").replace(/\/+$/, ""), token = env.UPSTASH_REDIS_REST_TOKEN || ""; return /^https:\/\//.test(url) && token ? { url, token } : null; };
export const compartilhadoAtivo = (env = process.env) => !!cfg(env);

async function chamar(c, caminho, corpo, fetchFn) {
  const r = await fetchFn(c.url + caminho, { method: corpo ? "POST" : "GET", headers: { Authorization: "Bearer " + c.token, ...(corpo ? { "Content-Type": "application/json" } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined, signal: AbortSignal.timeout(2500) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
}
// Soma 1 na chave (que expira em ttlSeg) e devolve o total. null = Redis não configurado ou indisponível.
export async function contarJanela(chave, ttlSeg, { env = process.env, fetchFn = fetch } = {}) {
  const c = cfg(env); if (!c) return null;
  try {
    const r = await chamar(c, "/pipeline", [["INCR", "seu:" + chave], ["EXPIRE", "seu:" + chave, String(ttlSeg), "NX"]], fetchFn);
    const n = Number(r?.[0]?.result); return Number.isFinite(n) ? n : null;
  } catch { return null; }
}
export async function lerContador(chave, { env = process.env, fetchFn = fetch } = {}) {
  const c = cfg(env); if (!c) return null;
  try { const r = await chamar(c, "/get/" + encodeURIComponent("seu:" + chave), null, fetchFn); return Number(r?.result) || 0; } catch { return null; }
}
