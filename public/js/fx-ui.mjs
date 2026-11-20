// Avisos (toasts) do Foxpriv, lembrete de ociosidade e preferências de som/lembrete.
const ICONES = {
  ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.2 4.2L19 7"/></svg>',
  ruim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v5m0 3.5v.01"/><path d="M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>',
  dica: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>',
};
const MAX = 4;

export function mostrar({ texto = "", titulo = "", tipo = "ok", duracao, acao = null, som = true } = {}) {
  const raiz = document.getElementById("toasts");
  if (!raiz || !texto && !titulo) return null;
  while (raiz.children.length >= MAX) raiz.firstElementChild.remove();
  const t = document.createElement("div");
  t.className = `toast fx-toast fx-${tipo}`;
  t.setAttribute("role", tipo === "ruim" ? "alert" : "status");
  const ms = duracao ?? (tipo === "ruim" ? 7000 : tipo === "dica" ? 12000 : 3800);
  t.style.setProperty("--fx-dur", `${ms}ms`);
  const ic = document.createElement("span"); ic.className = "fx-ic"; ic.innerHTML = ICONES[tipo] || ICONES.ok;
  const corpo = document.createElement("div"); corpo.className = "fx-tx";
  if (titulo) { const b = document.createElement("b"); b.textContent = titulo; corpo.append(b); }
  if (texto) { const s = document.createElement("span"); s.textContent = texto; corpo.append(s); }
  if (acao?.rotulo) { const a = document.createElement("button"); a.type = "button"; a.className = "fx-acao"; a.textContent = acao.rotulo; a.addEventListener("click", () => { try { acao.fn?.(); } finally { fechar(); } }); corpo.append(a); }
  const x = document.createElement("button"); x.type = "button"; x.className = "fx-x"; x.setAttribute("aria-label", "Fechar aviso"); x.textContent = "×"; x.addEventListener("click", () => fechar());
  const barra = document.createElement("i"); barra.className = "fx-barra";
  t.append(ic, corpo, x, barra);
  let timer = setTimeout(fechar, ms), fechado = false;
  function fechar() { if (fechado) return; fechado = true; clearTimeout(timer); t.classList.add("saindo"); setTimeout(() => t.remove(), 220); }
  t.addEventListener("pointerenter", () => { clearTimeout(timer); t.classList.add("pausado"); });
  t.addEventListener("pointerleave", () => { t.classList.remove("pausado"); timer = setTimeout(fechar, 2500); });
  // Arrastar para o lado fecha (celular).
  let x0 = null, dx = 0;
  t.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; x0 = e.clientX; dx = 0; t.setPointerCapture?.(e.pointerId); t.style.transition = "none"; });
  t.addEventListener("pointermove", (e) => { if (x0 === null) return; dx = e.clientX - x0; t.style.transform = `translateX(${dx}px)`; t.style.opacity = String(Math.max(0.25, 1 - Math.abs(dx) / 240)); });
  const soltar = () => { if (x0 === null) return; x0 = null; t.style.transition = ""; if (Math.abs(dx) > 70) { t.style.transform = `translateX(${dx > 0 ? 120 : -120}%)`; t.style.opacity = "0"; fechar(); } else { t.style.transform = ""; t.style.opacity = ""; } };
  t.addEventListener("pointerup", soltar); t.addEventListener("pointercancel", soltar);
  raiz.append(t);
  if (som) window.foxSom?.(tipo === "ruim" ? "error" : tipo === "dica" ? "notification" : "success", { volume: tipo === "ok" ? 0.55 : 0.8 });
  return { fechar };
}
window.foxToast = mostrar;

// ---------- lembrete de ociosidade ----------
const CHAVE_L = "foxpriv-lembrete";
const padraoL = { ligado: true, minutos: 45 };
let cfgL = { ...padraoL };
try { const s = JSON.parse(localStorage.getItem(CHAVE_L) || "null"); if (s && typeof s === "object") cfgL = { ligado: s.ligado !== false, minutos: Math.min(480, Math.max(5, Math.round(Number(s.minutos) || padraoL.minutos))) }; } catch {}
const salvarL = () => { try { localStorage.setItem(CHAVE_L, JSON.stringify(cfgL)); } catch {} };
const FRASES = [
  ["Bora postar?", "Faz um tempo que você não mexe por aqui. Que tal agendar algo agora?"],
  ["Seu feed sente sua falta", "Um post agendado hoje mantém a semana andando."],
  ["Hora de criar", "Sua grade tem horários livres esperando conteúdo."],
  ["Volta pro jogo", "Abra a Semana e encaixe os próximos posts em poucos toques."],
];
let ultimaAtividade = Date.now(), ultimoAviso = 0, fraseIdx = 0;
const marcar = () => { ultimaAtividade = Date.now(); };
["pointerdown", "keydown", "scroll", "touchstart", "wheel"].forEach((e) => addEventListener(e, marcar, { passive: true, capture: true }));
function logado() { return !!document.querySelector(".topo .aba") && !document.querySelector(".login-fundo:not([hidden])"); }
function verificar() {
  if (!cfgL.ligado || !logado()) return;
  const agora = Date.now(), parado = agora - ultimaAtividade;
  if (parado < cfgL.minutos * 60000 || agora - ultimoAviso < Math.max(cfgL.minutos, 60) * 60000) return;
  ultimoAviso = agora;
  const [titulo, texto] = FRASES[fraseIdx++ % FRASES.length];
  const ir = () => { location.hash = "semana"; };
  if (document.visibilityState === "hidden" && "Notification" in window && Notification.permission === "granted") {
    navigator.serviceWorker?.ready.then((r) => r.showNotification(titulo, { body: texto, tag: "foxpriv-lembrete", icon: "/img/estudio-192.png?v=raposa-2", data: { url: "/painel#semana" } })).catch(() => {});
    return;
  }
  mostrar({ tipo: "dica", titulo, texto, acao: { rotulo: "Abrir a Semana", fn: ir } });
}
setInterval(verificar, 30000);
window.foxLembrete = {
  config: () => ({ ...cfgL }),
  definir(patch) { cfgL = { ligado: patch.ligado ?? cfgL.ligado, minutos: Math.min(480, Math.max(5, Math.round(Number(patch.minutos ?? cfgL.minutos) || padraoL.minutos))) }; salvarL(); marcar(); },
  testar() { const [titulo, texto] = FRASES[fraseIdx++ % FRASES.length]; mostrar({ tipo: "dica", titulo, texto, acao: { rotulo: "Abrir a Semana", fn: () => { location.hash = "semana"; } } }); },
};

// ---------- preferências (tela Ajustes > Sons e lembretes) ----------
document.addEventListener("input", (ev) => {
  const el = ev.target.closest?.("[data-fx]"); if (!el) return;
  if (el.dataset.fx === "som-volume") { window.foxSons?.definir({ volume: Number(el.value) / 100 }); const s = el.closest(".fx-linha")?.querySelector("output"); if (s) s.textContent = `${el.value}%`; }
});
document.addEventListener("change", (ev) => {
  const el = ev.target.closest?.("[data-fx]"); if (!el) return;
  const k = el.dataset.fx;
  if (k === "som-ligado") window.foxSons?.definir({ ligado: el.checked });
  else if (k === "som-toque") window.foxSons?.definir({ toque: el.checked });
  else if (k === "lembrete-ligado") window.foxLembrete?.definir({ ligado: el.checked });
  else if (k === "lembrete-min") window.foxLembrete?.definir({ minutos: Number(el.value) });
});
document.addEventListener("click", (ev) => {
  const el = ev.target.closest?.("[data-fx]"); if (!el) return;
  if (el.dataset.fx === "som-teste") { window.foxSons?.definir({}); window.foxSom?.("notification", { volume: 0.9 }); }
  if (el.dataset.fx === "lembrete-teste") window.foxLembrete?.testar();
});
