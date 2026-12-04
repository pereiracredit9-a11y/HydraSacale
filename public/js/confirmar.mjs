// Confirmação no visual do próprio Hydra (no lugar da caixa "www.hydrascale.com.br diz" do navegador).
// Uso: if (!await confirmar({ titulo, texto, ok: 'Forçar agora' })) return;
const CSS = `
.hy-confirma{position:fixed;inset:0;z-index:2000;display:grid;place-items:center;padding:20px;background:rgb(0 0 0 / .62);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);animation:hyConfFundo .16s ease}
.hy-confirma-caixa{width:min(440px,100%);padding:22px;border:1px solid #2c2c31;border-radius:18px;background:#0e0e10;color:#f2f2f2;box-shadow:0 24px 70px rgb(0 0 0 / .6);animation:hyConfEntra .18s ease;font-family:inherit}
.hy-confirma-caixa h2{margin:0 0 8px;font-size:18px;line-height:1.3}
.hy-confirma-caixa p{margin:0;color:#b4b4bb;font-size:14px;line-height:1.55;white-space:pre-line}
.hy-confirma-acoes{display:flex;justify-content:flex-end;gap:10px;margin-top:20px}
.hy-confirma-acoes button{min-height:40px;padding:0 18px;border-radius:10px;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
.hy-confirma-nao{border:1px solid #34343a;background:#151517;color:#e4e4e7}
.hy-confirma-nao:hover{border-color:#55555c}
.hy-confirma-sim{border:0;background:#fff;color:#111}
.hy-confirma-sim:hover{box-shadow:0 0 20px rgb(255 255 255 / .25)}
.hy-confirma-sim.perigo{background:#ef4444;color:#fff}
.hy-confirma-acoes button:focus-visible{outline:2px solid #fff;outline-offset:2px}
@keyframes hyConfFundo{from{opacity:0}}
@keyframes hyConfEntra{from{opacity:0;transform:translateY(8px) scale(.98)}}
@media (prefers-reduced-motion:reduce){.hy-confirma,.hy-confirma-caixa{animation:none}}
@media (max-width:480px){.hy-confirma-acoes{flex-direction:column-reverse}.hy-confirma-acoes button{width:100%}}`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function confirmar({ titulo = 'Confirmar', texto = '', ok = 'Confirmar', cancelar = 'Cancelar', perigo = false } = {}) {
  const doc = globalThis.document;
  if (!doc?.body) return Promise.resolve(!!globalThis.confirm?.(texto || titulo));
  if (!doc.getElementById('hyConfirmaCSS')) { const st = doc.createElement('style'); st.id = 'hyConfirmaCSS'; st.textContent = CSS; doc.head.append(st); }
  const anterior = doc.activeElement, fundo = doc.createElement('div');
  fundo.className = 'hy-confirma';
  fundo.innerHTML = `<div class="hy-confirma-caixa" role="alertdialog" aria-modal="true" aria-labelledby="hyConfTit" aria-describedby="hyConfTxt"><h2 id="hyConfTit">${esc(titulo)}</h2>${texto ? `<p id="hyConfTxt">${esc(texto)}</p>` : ''}<div class="hy-confirma-acoes"><button type="button" class="hy-confirma-nao">${esc(cancelar)}</button><button type="button" class="hy-confirma-sim ${perigo ? 'perigo' : ''}">${esc(ok)}</button></div></div>`;
  doc.body.append(fundo);
  const sim = fundo.querySelector('.hy-confirma-sim'), nao = fundo.querySelector('.hy-confirma-nao');
  (perigo ? nao : sim).focus();
  return new Promise((resolver) => {
    const fechar = (v) => { doc.removeEventListener('keydown', tecla, true); fundo.remove(); anterior?.focus?.(); resolver(v); };
    const tecla = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); fechar(false); }
      if (e.key === 'Tab') { e.preventDefault(); (doc.activeElement === sim ? nao : sim).focus(); }   // foco fica dentro da caixa
    };
    doc.addEventListener('keydown', tecla, true);
    sim.addEventListener('click', () => fechar(true));
    nao.addEventListener('click', () => fechar(false));
    fundo.addEventListener('click', (e) => { if (e.target === fundo) fechar(false); });
  });
}
