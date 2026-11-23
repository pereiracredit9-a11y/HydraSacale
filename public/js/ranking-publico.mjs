import { vRankingPublico } from "./ranking-view.mjs";
const alvo = document.getElementById("rkp"), abas = [...document.querySelectorAll("[data-p]")];
let periodo = "dia", timer = null;
async function carregar() {
  try {
    const r = await (await fetch("/api/ranking-publico?periodo=" + periodo, { headers: { Accept: "application/json" } })).json();
    if (!Array.isArray(r.rows)) throw new Error("resposta inválida");
    alvo.innerHTML = vRankingPublico(r, periodo);
    const data = r.dia ? new Date(r.dia + "T12:00:00") : new Date();
    document.getElementById("rkpSub").textContent = "Valores validados e confirmados pelo admin central da Hydra · " + (periodo === "mes" ? data.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) : data.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })) + " · horário de Brasília";
  } catch { alvo.innerHTML = '<p class="rkp-rodape">Não foi possível carregar o ranking agora. Tente de novo em instantes.</p>'; }
}
abas.forEach((b) => b.addEventListener("click", () => { periodo = b.dataset.p; abas.forEach((x) => x.setAttribute("aria-selected", String(x === b))); carregar(); }));
carregar(); timer = setInterval(() => { if (!document.hidden) carregar(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) carregar(); });
