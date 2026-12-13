// Limpa deploys antigos da Vercel e deixa só o que está em produção.
// Roda junto do cron diário (/api/cron) e também por /api/manutencao/limpar-deploys.
//
// Variáveis: VERCEL_LIMPEZA_TOKEN (token da conta), VERCEL_TIME_ID, VERCEL_PROJETO (padrão hydrascale).
// VERCEL_LIMPEZA=0 desliga sem mexer no código.

const API = "https://api.vercel.com";

export function limpezaLigada(env = process.env) {
  return String(env.VERCEL_LIMPEZA ?? "1") !== "0" && Boolean(env.VERCEL_LIMPEZA_TOKEN);
}

async function api(caminho, token, init = {}) {
  const r = await fetch(API + caminho, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init.headers || {}) },
    signal: AbortSignal.timeout(20_000),
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${caminho} ${texto.slice(0, 140)}`);
  return texto ? JSON.parse(texto) : null;
}

/**
 * Mantém só o deploy que está em produção agora e apaga o resto.
 * `limite` evita estourar o tempo da função: o cron diário apaga poucos por dia.
 */
export async function limparDeploysAntigos({ env = process.env, limite = 40, seco = false } = {}) {
  if (!limpezaLigada(env)) return { pulado: true, motivo: "limpeza desligada ou sem token" };

  const token = env.VERCEL_LIMPEZA_TOKEN;
  const time = env.VERCEL_TIME_ID || "";
  const nomeProjeto = env.VERCEL_PROJETO || "hydrascale";
  const q = time ? `teamId=${encodeURIComponent(time)}` : "";

  const projeto = await api(`/v9/projects/${encodeURIComponent(nomeProjeto)}${q ? "?" + q : ""}`, token);
  const producao = projeto?.targets?.production?.id || null;

  const lista = await api(`/v6/deployments?limit=100&projectId=${projeto.id}${q ? "&" + q : ""}`, token);
  const deploys = lista?.deployments || [];

  const mantido =
    (producao && deploys.find((d) => d.uid === producao)) ||
    deploys.find((d) => d.target === "production" && d.readyState === "READY") ||
    deploys.find((d) => d.readyState === "READY") ||
    null;

  const alvos = deploys.filter((d) => d.uid !== mantido?.uid).slice(0, Math.max(0, limite));

  if (seco) return { total: deploys.length, mantido: mantido?.uid || null, apagaria: alvos.length };

  let apagados = 0;
  let falhas = 0;
  const lote = 5;
  for (let i = 0; i < alvos.length; i += lote) {
    const pedacos = alvos.slice(i, i + lote);
    const saida = await Promise.allSettled(
      pedacos.map((d) => api(`/v13/deployments/${d.uid}${q ? "?" + q : ""}`, token, { method: "DELETE" })),
    );
    for (const s of saida) s.status === "fulfilled" ? apagados++ : falhas++;
  }

  return {
    total: deploys.length,
    mantido: mantido?.uid || null,
    apagados,
    falhas,
    restantes: Math.max(0, deploys.length - apagados - 1),
  };
}
