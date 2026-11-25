// Proteção do conteúdo na página pública do Hydra Priv.
// IMPORTANTE: nenhum navegador consegue impedir 100% quem quer copiar o que aparece na própria tela (gravação de tela, foto da tela,
// ferramentas avançadas). Isto é uma barreira que desanima o uso comum: clique direito, arrastar, salvar, atalhos de inspeção,
// ferramentas de desenvolvedor abertas, botão de baixar do vídeo e extensões que listam as mídias da página.
// A proteção forte do conteúdo pago é entregar só depois do pagamento (área de membros / grupo), não esconder no navegador.

const CAMPO = "input,textarea,select,[contenteditable='true'],[data-bio-copiavel]";

// Atalhos que abrem ferramentas de desenvolvedor, código-fonte, salvar ou imprimir a página.
export function bloqueiaTecla(e) {
  const k = String(e.key || "").toLowerCase(), ctrl = !!(e.ctrlKey || e.metaKey), shift = !!e.shiftKey, alt = !!e.altKey;
  if (k === "f12") return true;
  if (ctrl && shift && ["i", "j", "c", "k", "e"].includes(k)) return true;   // Ctrl+Shift+I/J/C/K/E
  if (e.metaKey && alt && ["i", "j", "c", "u"].includes(k)) return true;      // Cmd+Opt+I/J/C/U (Mac)
  if (ctrl && !shift && ["u", "s", "p"].includes(k)) return true;             // ver código-fonte, salvar, imprimir
  return false;
}

// Ferramentas docadas deixam a janela interna bem menor que a externa. Só vale em tela de computador (ponteiro fino).
export function devtoolsPeloTamanho({ outerW, innerW, outerH, innerH, ponteiroFino }, margem = 170) {
  if (!ponteiroFino) return false;
  return outerW - innerW > margem || outerH - innerH > margem;
}

export function iniciarProtecao(doc = document, win = window) {
  if (doc.documentElement.dataset.bioProtecao === "ligada") return () => {};
  doc.documentElement.dataset.bioProtecao = "ligada";
  doc.documentElement.classList.add("bio-protegida");
  const dentroDeCampo = t => !!t?.closest?.(CAMPO);
  const ouvintes = [];
  const ouvir = (alvo, tipo, fn, opc) => { alvo.addEventListener(tipo, fn, opc); ouvintes.push(() => alvo.removeEventListener(tipo, fn, opc)); };

  ouvir(doc, "contextmenu", e => { if (!dentroDeCampo(e.target)) e.preventDefault(); }, true);
  ouvir(doc, "dragstart", e => e.preventDefault(), true);
  ouvir(doc, "selectstart", e => { if (!dentroDeCampo(e.target)) e.preventDefault(); }, true);
  ouvir(doc, "copy", e => { if (!dentroDeCampo(e.target) && !dentroDeCampo(doc.activeElement)) e.preventDefault(); }, true);
  ouvir(doc, "keydown", e => { if (bloqueiaTecla(e)) { e.preventDefault(); e.stopPropagation(); } }, true);

  // Vídeos: sem botão de baixar, sem picture-in-picture e sem transmitir para outra tela. Também os que entram depois.
  const protegerUm = n => {
    if (n.matches?.("video")) { n.setAttribute("controlsList", "nodownload noremoteplayback noplaybackrate"); n.setAttribute("disablePictureInPicture", ""); n.setAttribute("disableRemotePlayback", ""); }
    else if (n.matches?.("img")) n.draggable = false;
  };
  const protegerMidia = raiz => raiz.querySelectorAll?.("video,img").forEach(protegerUm);
  protegerMidia(doc);
  const obs = new win.MutationObserver(muts => { for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) { protegerUm(n); protegerMidia(n); } });
  obs.observe(doc.documentElement, { childList: true, subtree: true });

  // Ferramentas de desenvolvedor abertas: cobre a página e pausa os vídeos até fecharem.
  let coberta = false, aviso = null;
  const cobrir = ligado => {
    if (ligado === coberta) return; coberta = ligado;
    if (ligado) {
      doc.querySelectorAll("video").forEach(v => { try { v.pause(); } catch {} });
      aviso = doc.createElement("div"); aviso.setAttribute("role", "alert");
      aviso.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:24px;text-align:center;background:#000;color:#fff;font:700 16px system-ui,sans-serif";
      aviso.textContent = "Conteúdo protegido. Feche as ferramentas de desenvolvedor para continuar.";
      doc.body.append(aviso);
    } else { aviso?.remove(); aviso = null; }
  };
  const verificar = () => {
    const fino = !!win.matchMedia?.("(pointer:fine)").matches;
    let aberto = devtoolsPeloTamanho({ outerW: win.outerWidth, innerW: win.innerWidth, outerH: win.outerHeight, innerH: win.innerHeight, ponteiroFino: fino });
    if (!aberto && fino) { const t = win.performance.now(); (function () { debugger; })(); aberto = win.performance.now() - t > 120; } // o debugger só para se as ferramentas estiverem abertas
    cobrir(aberto);
  };
  const timer = win.setInterval(verificar, 1500); verificar();

  return () => { win.clearInterval(timer); obs.disconnect(); ouvintes.forEach(f => f()); cobrir(false); doc.documentElement.classList.remove("bio-protegida"); delete doc.documentElement.dataset.bioProtecao; };
}

if (typeof window !== "undefined" && typeof document !== "undefined" && document.currentScript === null) {
  const iniciar = () => iniciarProtecao();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar, { once: true }); else iniciar();
}
