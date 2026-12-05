// Aviso dourado "Baixar nova versão da extensão" em todas as abas onde o Companion roda.
// No painel do Hydra Scale o próprio painel mostra o aviso; aqui ele fica de fora para não aparecer duas vezes.
(() => {
  if (globalThis.__hyAvisoAtualizacao || window.top !== window) return;
  globalThis.__hyAvisoAtualizacao = true;
  if (/^(www\.)?hydrascale\.com\.br$|^(hydrascale|hydra-sacale|escallehot)\.vercel\.app$|^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
  const CHAVE = "companionAtualizacao", ADIAR = "companionAtualizacaoAdiada", UMA_HORA = 3600000;
  const comparar = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; } return 0; };
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CSS = `:host{all:initial}
.caixa{position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483646;width:min(620px,calc(100vw - 24px));box-sizing:border-box;padding:16px 18px;border-radius:16px;border:1px solid #f3d27a;background:linear-gradient(135deg,#17120a,#0e0c08);color:#fbf3dc;box-shadow:0 18px 50px rgb(0 0 0 / .55),0 0 0 1px rgb(212 160 23 / .25);font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
.topo{display:flex;align-items:flex-start;gap:12px}
.selo{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,#f7dc8a,#d4a017 55%,#a87a0c);color:#1a1200;font-weight:800}
b{display:block;font-size:15px;color:#ffe7a3}
small{display:block;color:#d9caa2;margin-top:2px}
.acoes{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
a.baixar{display:inline-flex;align-items:center;min-height:40px;padding:0 18px;border-radius:11px;background:linear-gradient(135deg,#f7dc8a,#d4a017 55%,#b8860b);color:#1a1200;font-weight:800;letter-spacing:.02em;text-decoration:none;box-shadow:0 0 22px rgb(212 160 23 / .35)}
a.baixar:hover{filter:brightness(1.08)}
button{min-height:40px;padding:0 14px;border-radius:11px;border:1px solid #5c4a1c;background:transparent;color:#f3e2b3;font:inherit;cursor:pointer}
button:hover{border-color:#d4a017}
ol{margin:10px 0 0;padding-left:20px;color:#e9dcb8}
ol[hidden]{display:none}
a:focus-visible,button:focus-visible{outline:2px solid #ffe7a3;outline-offset:2px}`;
  let host = null;
  const tirar = () => { host?.remove(); host = null; };
  function mostrar(nova) {
    tirar();
    host = document.createElement("div");
    host.id = "hydra-companion-atualizacao";
    const raiz = host.attachShadow({ mode: "closed" });
    raiz.innerHTML = `<style>${CSS}</style><div class="caixa" role="alert"><div class="topo"><span class="selo" aria-hidden="true">↑</span><div><b>Nova versão do Companion · ${esc(nova.rotulo)}</b><small>Você está na v${esc(chrome.runtime.getManifest().version)}. Atualize agora para nada dar erro nas suas rotinas.</small></div></div>
<div class="acoes"><a class="baixar" href="${esc(nova.url)}" target="_blank" rel="noopener">BAIXAR NOVA VERSÃO DA EXTENSÃO</a><button type="button" data-como>Como atualizar</button><button type="button" data-depois>Lembrar em 1 hora</button></div>
<ol hidden><li>Baixe o ZIP pelo botão dourado.</li><li>Extraia por cima da pasta atual da extensão.</li><li>Abra chrome://extensions e toque em ⟳ Recarregar no Hydra Scale Companion.</li><li>Recarregue esta aba.</li></ol></div>`;
    raiz.querySelector("[data-como]").onclick = () => { const l = raiz.querySelector("ol"); l.hidden = !l.hidden; };
    raiz.querySelector("[data-depois]").onclick = () => { tirar(); chrome.storage.local.set({ [ADIAR]: { versao: nova.versao, ate: Date.now() + UMA_HORA } }).catch(() => {}); };
    (document.body || document.documentElement).append(host);
  }
  async function conferir() {
    try {
      const r = await chrome.storage.local.get([CHAVE, ADIAR]), nova = r[CHAVE], adiada = r[ADIAR];
      if (!nova?.versao || comparar(nova.versao, chrome.runtime.getManifest().version) <= 0) return tirar();
      if (adiada?.versao === nova.versao && adiada.ate > Date.now()) return tirar();
      if (!host?.isConnected) mostrar(nova);
    } catch { tirar(); } // extensão recarregada: este script antigo para de funcionar
  }
  conferir();
  chrome.storage?.onChanged?.addListener?.((m, area) => { if (area === "local" && (m[CHAVE] || m[ADIAR])) { tirar(); conferir(); } });
  setInterval(conferir, 5 * 60000);
})();
