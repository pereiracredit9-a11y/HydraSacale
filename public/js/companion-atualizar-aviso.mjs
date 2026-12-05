// Faixa dourada no painel quando o Companion instalado é mais antigo que o exigido pelo painel.
// Aparece em todas as abas do painel (cada aba confere sozinha) e volta 1 hora depois de "Lembrar depois".
import { VERSAO_COMPANION, ROTULO_COMPANION } from "./story-editor.mjs";

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const compararVersao = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; } return 0; };
// Só avisa quem tem o Companion instalado e numa versão mais antiga (quem não usa a extensão não vê nada).
export const companionDesatualizado = (instalada, esperada = VERSAO_COMPANION) => !!instalada && /^\d+\.\d+\.\d+$/.test(instalada) && compararVersao(instalada, esperada) < 0;
export const urlNovaVersao = (v = VERSAO_COMPANION) => "/api/extensao-story/download?v=" + v;
export const BOTAO_DOURADO = "BAIXAR NOVA VERSÃO DA EXTENSÃO";

const CSS = `
.hy-atualizar{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:1900;width:min(640px,calc(100vw - 24px));box-sizing:border-box;padding:16px 18px;border-radius:16px;border:1px solid #f3d27a;background:linear-gradient(135deg,#17120a,#0e0c08);color:#fbf3dc;box-shadow:0 18px 50px rgb(0 0 0 / .55),0 0 0 1px rgb(212 160 23 / .25);font-family:inherit;font-size:14px;line-height:1.45}
.hy-atualizar-topo{display:flex;gap:12px;align-items:flex-start}
.hy-atualizar-selo{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,#f7dc8a,#d4a017 55%,#a87a0c);color:#1a1200;font-weight:800}
.hy-atualizar b{display:block;font-size:15px;color:#ffe7a3}
.hy-atualizar small{display:block;color:#d9caa2;margin-top:2px}
.hy-atualizar-acoes{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.hy-atualizar-acoes button{min-height:40px;padding:0 14px;border-radius:11px;border:1px solid #5c4a1c;background:transparent;color:#f3e2b3;font:inherit;cursor:pointer}
.hy-atualizar-acoes button:hover{border-color:#d4a017}
.hy-atualizar ol{margin:10px 0 0;padding-left:20px;color:#e9dcb8}
.hy-btn-dourado{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:0 18px;border-radius:11px;border:0;background:linear-gradient(135deg,#f7dc8a,#d4a017 55%,#b8860b)!important;color:#1a1200!important;font-weight:800;letter-spacing:.02em;text-decoration:none;box-shadow:0 0 22px rgb(212 160 23 / .35)}
.hy-btn-dourado:hover{filter:brightness(1.08)}
.hy-atualizar a:focus-visible,.hy-atualizar button:focus-visible,.hy-btn-dourado:focus-visible{outline:2px solid #ffe7a3;outline-offset:2px}
@media (max-width:480px){.hy-atualizar-acoes>*{flex:1 1 100%}}`;

export function vAvisoAtualizacao(instalada, esperada = VERSAO_COMPANION, rotulo = ROTULO_COMPANION) {
  return `<div class="hy-atualizar-topo"><span class="hy-atualizar-selo" aria-hidden="true">↑</span><div><b>Nova versão do Companion · ${esc(rotulo)}</b><small>Você está na v${esc(instalada)}. Baixe e atualize agora para nada dar erro nas suas rotinas.</small></div></div>`
    + `<div class="hy-atualizar-acoes"><a class="hy-btn-dourado" href="${urlNovaVersao(esperada)}" download="HydraScale-Story-Companion-${esc(esperada)}.zip">${BOTAO_DOURADO}</a><button type="button" data-hy-atualizar-como>Como atualizar</button><button type="button" data-hy-atualizar-depois>Lembrar em 1 hora</button></div>`
    + `<ol hidden><li>Baixe o ZIP pelo botão dourado.</li><li>Extraia por cima da pasta atual da extensão.</li><li>Abra chrome://extensions e toque em ⟳ Recarregar no Hydra Scale Companion.</li><li>Recarregue esta aba.</li></ol>`;
}

// Estilo do botão dourado também para outras telas (ex.: Story com link).
export function garantirEstiloDourado(doc = globalThis.document) {
  if (doc?.head && !doc.getElementById("hyAtualizarCSS")) { const st = doc.createElement("style"); st.id = "hyAtualizarCSS"; st.textContent = CSS; doc.head.append(st); }
}

export function instalarAvisoAtualizacao({ doc = globalThis.document, intervalo = 5000, armazenamento = globalThis.localStorage } = {}) {
  if (!doc?.body) return () => {};
  garantirEstiloDourado(doc);
  const CHAVE = "hyCompanionAvisoAte:" + VERSAO_COMPANION;
  const adiado = () => { try { return Number(armazenamento?.getItem(CHAVE)) > Date.now(); } catch { return false; } };
  const conferir = () => {
    const instalada = doc.documentElement?.dataset?.estudioCompanion || "", atual = doc.getElementById("hyAtualizarCompanion");
    if (!companionDesatualizado(instalada) || adiado()) { atual?.remove(); return; }
    if (atual?.dataset.versao === instalada) return;
    atual?.remove();
    const el = doc.createElement("div");
    el.id = "hyAtualizarCompanion"; el.className = "hy-atualizar"; el.setAttribute("role", "alert"); el.dataset.versao = instalada;
    el.innerHTML = vAvisoAtualizacao(instalada);
    el.querySelector("[data-hy-atualizar-como]").onclick = () => { const l = el.querySelector("ol"); l.hidden = !l.hidden; };
    el.querySelector("[data-hy-atualizar-depois]").onclick = () => { try { armazenamento?.setItem(CHAVE, String(Date.now() + 3600000)); } catch {} el.remove(); };
    doc.body.append(el);
  };
  conferir();
  globalThis.addEventListener?.("estudio-companion-ready", conferir);
  const t = setInterval(conferir, intervalo); t.unref?.();
  return conferir;
}
