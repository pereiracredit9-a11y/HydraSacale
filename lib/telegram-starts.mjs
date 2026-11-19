// Rastreio de /start e público para follow-up (remarketing) dos bots de Telegram. Funções puras: testáveis sem banco.
// "Start" = pessoa que abriu o bot (um lead por conta de Telegram). Reinícios (/start de novo) ficam em estado.starts.
export const FILTROS = {
  semCompra: "Iniciaram e ainda não compraram",
  semPix: "Iniciaram e não geraram o Pix",
  pixPendente: "Geraram o Pix e não pagaram",
  todos: "Todos que iniciaram (inclui compradores)",
};
export const LIM_FOLLOWUP = { texto: 1000, botao: 40, lote: 20, minHorasMax: 24 * 30 };

const dia = (ms) => new Date(ms - 3 * 3600_000).toISOString().slice(0, 10); // dia do Brasil (UTC-3)
const hora = (ms) => new Date(ms - 3 * 3600_000).getUTCHours();
const t = (l) => Date.parse(l.criado_em) || 0;

export function resumoStarts(leads, pagantes, agora = Date.now()) {
  const hojeKey = dia(agora), ontemKey = dia(agora - 86400_000);
  const porHora = Array(24).fill(0), porDiaMap = new Map(), origens = new Map();
  let hoje = 0, ontem = 0, d7 = 0, d30 = 0, reinicios = 0, bloquearam = 0;
  for (const l of leads) {
    const ms = t(l), k = dia(ms), idade = agora - ms;
    if (k === hojeKey) { hoje++; porHora[hora(ms)]++; }
    if (k === ontemKey) ontem++;
    if (idade <= 7 * 86400_000) d7++;
    if (idade <= 30 * 86400_000) d30++;
    porDiaMap.set(k, (porDiaMap.get(k) || 0) + 1);
    const o = String(l.estado?.origem || "").trim() || "(direto)";
    const x = origens.get(o) || { origem: o, starts: 0, pagaram: 0 }; x.starts++; if (pagantes.has(l.id)) x.pagaram++; origens.set(o, x);
    reinicios += Math.max(0, (Number(l.estado?.starts) || 1) - 1);
    if (l.estado?.status === "bloqueado") bloquearam++;
  }
  const porDia = []; for (let i = 13; i >= 0; i--) { const k = dia(agora - i * 86400_000); porDia.push({ dia: k, starts: porDiaMap.get(k) || 0 }); }
  return {
    total: leads.length, hoje, ontem, d7, d30, reinicios, bloquearam, porHora, porDia,
    origens: [...origens.values()].sort((a, b) => b.starts - a.starts).slice(0, 12).map((o) => ({ ...o, conversao: o.starts ? Math.round(o.pagaram / o.starts * 1000) / 10 : 0 })),
  };
}

const jaComprou = (l, pagantes) => pagantes.has(l.id) || !!l.estado?.pago?.length;
export function elegivel(l, filtro, { pagantes, comPix, minHoras = 0, campanha = "", agora = Date.now() }) {
  if (!l || l.estado?.status === "bloqueado" || l.estado?.rmk?.[campanha]) return false;
  if (minHoras > 0 && agora - (Date.parse(l.atualizado_em) || 0) < minHoras * 3600_000) return false; // ainda está conversando com o bot
  const comprou = jaComprou(l, pagantes);
  if (filtro === "todos") return true;
  if (comprou) return false;
  if (filtro === "semPix") return !comPix.has(l.id);
  if (filtro === "pixPendente") return comPix.has(l.id);
  return true; // semCompra
}
export function audiencias(leads, ctx) { return Object.fromEntries(Object.keys(FILTROS).map((f) => [f, leads.filter((l) => elegivel(l, f, ctx)).length])); }

export const idCampanha = (v) => /^[a-z0-9_-]{3,40}$/i.test(String(v || "")) ? String(v) : "";
export const primeiroNome = (n) => String(n || "").trim().split(/\s+/)[0] || "";
export const montarTexto = (texto, lead) => String(texto || "").replaceAll("{nome}", primeiroNome(lead?.nome) || "tudo bem").slice(0, 4096);
