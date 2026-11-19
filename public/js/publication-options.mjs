import {variarLegenda} from './caption-variations.mjs';
import {agoraNoFuso} from "./agenda.mjs";
export function normalizarHashtags(texto) {
  const tags = String(texto || "").split(/[\s,]+/).map((t) => t.replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "")).filter(Boolean);
  return [...new Map(tags.map((t) => [t.toLocaleLowerCase(), "#" + t])).values()].join(" ");
}
export function legendaPublicacao(item, np) {
  const legenda = String(item.legenda || np.legendaUnica || "").trim();
  const existentes = new Set((legenda.match(/#[\p{L}\p{N}_]+/gu) || []).map((t) => t.toLocaleLowerCase()));
  const tags = normalizarHashtags(item.hashtags ?? np.hashtags ?? "").split(" ").filter((t) => t && !existentes.has(t.toLocaleLowerCase()));
  return variarLegenda([legenda, tags.join(" ")].filter(Boolean).join("\n\n"),{...np.variacoes,seed:item.nome||item.id||'publicacao'});
}
export function diasCalendario(mes) {
  if (!/^\d{4}-\d{2}$/.test(mes)) throw Error("Mês inválido");
  const [y, m] = mes.split("-").map(Number), data = new Date(Date.UTC(y, m - 1, 1));
  if (m < 1 || m > 12) throw Error("Mês inválido");
  const inicio = (data.getUTCDay() + 6) % 7;
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: 42 }, (_, i) => i >= inicio && i < inicio + total ? `${mes}-${String(i - inicio + 1).padStart(2, "0")}` : null);
}
export function vCalendario(np, esc) {
  const local = agoraNoFuso(np.fuso || "America/Sao_Paulo").slice(0,10);
  const dia = np.comecarEm?.slice(0, 10) || "", mes = np.calMes || dia.slice(0, 7) || local.slice(0, 7);
  const titulo = new Date(`${mes}-01T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return `<div class="np-data"><label>Data da primeira publicação</label><button class="np-cal-trigger" data-acao="npCalendario" aria-expanded="${!!np.calAberto}"><span>▦</span>${dia ? esc(new Date(dia + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" })) : "Escolher data"}<span>⌄</span></button>
    ${np.calAberto ? `<div class="np-calendario"><header><b>${esc(titulo)}</b><div><button data-acao="npCalMes" data-direcao="-1" aria-label="Mês anterior">‹</button><button data-acao="npCalMes" data-direcao="1" aria-label="Próximo mês">›</button></div></header><div class="np-cal-grid">${["S", "T", "Q", "Q", "S", "S", "D"].map((x) => `<span class="np-cal-semana">${x}</span>`).join("")}${diasCalendario(mes).map((d) => d ? `<button data-acao="npCalDia" data-dia="${d}" aria-pressed="${d === dia}" class="${d === local ? "hoje" : ""}" ${d < local ? "disabled" : ""}>${Number(d.slice(-2))}</button>` : '<span></span>').join("")}</div><button class="np-cal-hoje" data-acao="npCalHoje">Selecionar hoje</button></div>` : ""}
    <div class="campo np-hora"><label for="npHora">Horário</label><input id="npHora" type="time" value="${esc(np.comecarEm?.slice(11, 16) || "")}" ${np.publicando ? "disabled" : ""}></div><input type="hidden" id="npComecar" value="${esc(np.comecarEm || "")}"><span class="ajuda">Fuso da conta: ${esc(np.fuso || "America/Sao_Paulo")} · mínimo de 6 minutos de antecedência.</span></div>`;
}
