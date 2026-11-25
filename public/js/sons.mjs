// Sons de toque do Hydra Scale (efeitos CC0 do pack "glass" do uisfx). Web Audio: baixa latência no celular.
// Tudo é opcional: se o navegador bloquear áudio ou o arquivo faltar, o app segue normal em silêncio.
const CHAVE = "foxpriv-sons";
const CUES = ["press", "release", "hover", "toggle-on", "toggle-off", "select", "check", "success", "error", "notification", "swipe", "open", "close", "back", "delete", "long-press", "drop", "reaction", "achievement", "notificacao-venda"];
const padrao = { ligado: true, volume: 0.45, toque: true };
let cfg = { ...padrao };
try { const s = JSON.parse(localStorage.getItem(CHAVE) || "null"); if (s && typeof s === "object") cfg = { ...padrao, ligado: s.ligado !== false, toque: s.toque !== false, volume: Math.min(1, Math.max(0, Number(s.volume ?? padrao.volume))) }; } catch {}

let ctx = null, ganho = null, carregando = null;
const buffers = new Map();
const ultimo = new Map();

function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(cfg)); } catch {} }
function contexto() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC({ latencyHint: "interactive" }); ganho = ctx.createGain(); ganho.gain.value = cfg.volume; ganho.connect(ctx.destination); } catch { ctx = null; }
  return ctx;
}
async function carregar() {
  const c = contexto(); if (!c) return;
  carregando ||= Promise.all(CUES.map(async (nome) => {
    try {
      const r = await fetch(`/sounds/${nome}.mp3`); if (!r.ok) return;
      buffers.set(nome, await c.decodeAudioData(await r.arrayBuffer()));
    } catch {}
  }));
  return carregando;
}
// Celulares só liberam áudio depois do primeiro toque.
function destravar() {
  const c = contexto(); if (!c) return;
  if (c.state === "suspended") c.resume().catch(() => {});
  carregar();
}
["pointerdown", "keydown", "touchstart"].forEach((e) => addEventListener(e, destravar, { once: false, passive: true, capture: true }));

export function tocar(nome, { volume = 1, intervalo = 55 } = {}) {
  if (!cfg.ligado || !ctx || ctx.state !== "running") return;
  const b = buffers.get(nome); if (!b) return;
  const agora = performance.now();
  if (agora - (ultimo.get(nome) || 0) < intervalo) return; // evita metralhadora de som
  ultimo.set(nome, agora);
  try {
    const fonte = ctx.createBufferSource(), g = ctx.createGain();
    g.gain.value = Math.min(1, Math.max(0, volume));
    fonte.buffer = b; fonte.connect(g); g.connect(ganho); fonte.start(0);
  } catch {}
}
export const sons = {
  config: () => ({ ...cfg }),
  definir(patch) {
    cfg = { ...cfg, ...patch, volume: Math.min(1, Math.max(0, Number(patch.volume ?? cfg.volume))) };
    if (ganho) ganho.gain.value = cfg.volume;
    salvar();
    if (cfg.ligado) destravar();
  },
  tocar,
};
window.foxSom = (nome, opcoes) => tocar(nome, opcoes);
window.foxSons = sons;

// Toques automáticos: botões, abas, chaves e seletores.
const ALVO = "button, .btn, a.btn, .aba, [role=tab], [role=button], summary, .seg > *";
document.addEventListener("pointerdown", (ev) => {
  if (!cfg.toque || ev.pointerType === "mouse" && ev.button !== 0) return;
  const el = ev.target.closest?.(ALVO);
  if (!el || el.disabled || el.getAttribute("aria-disabled") === "true" || el.closest("[data-sem-som]")) return;
  if (el.matches("input,select,textarea")) return;
  tocar("press", { volume: 0.7 });
}, true);
document.addEventListener("pointerup", (ev) => {
  if (!cfg.toque) return;
  const el = ev.target.closest?.(ALVO);
  if (el && !el.disabled && !el.closest("[data-sem-som]")) tocar("release", { volume: 0.5 });
}, true);
document.addEventListener("change", (ev) => {
  const t = ev.target;
  if (!cfg.toque || !t || t.closest?.("[data-sem-som]")) return;
  if (t.matches?.('input[type="checkbox"], input[type="radio"]')) tocar(t.checked ? "toggle-on" : "toggle-off");
  else if (t.matches?.("select")) tocar("select");
}, true);

// Som de venda: o service worker avisa as abas abertas quando chega um push de venda (o som do aviso do sistema é do próprio aparelho).
if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", (ev) => {
  if (ev.data?.tipo === "som-venda") tocar("notificacao-venda", { volume: 1, intervalo: 0 });
});
