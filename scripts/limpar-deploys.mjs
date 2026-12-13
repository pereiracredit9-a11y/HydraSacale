// Limpa deploys antigos da Vercel deixando só o mais recente pronto.
// Uso:
//   node scripts/limpar-deploys.mjs           (apaga todos menos o último READY)
//   node scripts/limpar-deploys.mjs --dry     (só lista, não apaga)
//
// Token: variável VERCEL_TOKEN. Se não existir, usa o token do Vercel CLI
// já logado nesta máquina (%APPDATA%\com.vercel.cli\Data\auth.json).

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PROJETO = process.env.VERCEL_PROJETO || "hydrascale";
const TIME = process.env.VERCEL_TIME || "cleidsonppt-gmailcoms-projects";
const SECO = process.argv.includes("--dry");

function tokenDoCli() {
  const base =
    process.env.APPDATA ||
    path.join(os.homedir(), "AppData", "Roaming");
  const arquivo = path.join(base, "com.vercel.cli", "Data", "auth.json");
  if (!fs.existsSync(arquivo)) return null;
  try {
    return JSON.parse(fs.readFileSync(arquivo, "utf8")).token || null;
  } catch {
    return null;
  }
}

const token = process.env.VERCEL_TOKEN || tokenDoCli();
if (!token) {
  console.error("sem token: defina VERCEL_TOKEN ou faça login no Vercel CLI");
  process.exit(1);
}

const cabecalhos = { Authorization: `Bearer ${token}` };

async function api(caminho, init = {}) {
  const r = await fetch(`https://api.vercel.com${caminho}`, {
    ...init,
    headers: { ...cabecalhos, ...(init.headers || {}) },
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${r.status} ${caminho} ${texto.slice(0, 200)}`);
  return texto ? JSON.parse(texto) : null;
}

async function principal() {
  const times = await api("/v2/teams?limit=100");
  const time = (times.teams || []).find(
    (t) => t.slug === TIME || t.id === TIME || t.name === TIME,
  );
  if (!time) throw new Error(`time não encontrado: ${TIME}`);
  const q = `teamId=${encodeURIComponent(time.id)}`;

  const projetos = await api(`/v9/projects?limit=100&${q}`);
  const projeto = (projetos.projects || []).find(
    (p) => p.name === PROJETO || p.id === PROJETO,
  );
  if (!projeto) throw new Error(`projeto não encontrado: ${PROJETO}`);

  const lista = await api(
    `/v6/deployments?limit=100&projectId=${projeto.id}&${q}`,
  );
  const deploys = lista.deployments || [];

  // O que fica é o deploy que está em produção agora (o que tem o domínio).
  const emProducao = projeto?.targets?.production?.id;
  const pronto =
    deploys.find((d) => d.uid === emProducao) ||
    deploys.find((d) => d.target === "production" && d.readyState === "READY") ||
    deploys.find((d) => d.readyState === "READY");
  if (!pronto) {
    console.log("nenhum deploy pronto para manter — nada apagado");
    return;
  }

  const mortos = deploys.filter((d) => d.uid !== pronto.uid);
  console.log(`projeto ${projeto.name} · mantendo ${pronto.uid.slice(0, 12)} (${pronto.url})`);
  console.log(`apagar: ${mortos.length} deploy(s) de ${deploys.length}`);

  if (SECO) {
    for (const d of mortos.slice(0, 5)) console.log("  ·", d.uid, d.state || d.readyState);
    return;
  }

  let ok = 0;
  let erro = 0;
  for (const d of mortos) {
    try {
      await api(`/v13/deployments/${d.uid}?${q}`, { method: "DELETE" });
      ok += 1;
    } catch (e) {
      erro += 1;
      console.log("  falhou", d.uid, String(e.message).slice(0, 90));
    }
  }
  console.log(`apagados: ${ok} · falhas: ${erro}`);
}

principal().catch((e) => {
  console.error("erro:", e.message);
  process.exit(1);
});
