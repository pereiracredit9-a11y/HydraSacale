import {instalarRascunhosStory} from './story-drafts.mjs';
import {botaoGravado,areaAdesivo,ajustarTamanho,removerBotao} from './story-botao.mjs?v=1';
export const VERSAO_COMPANION = "1.1.7";
export const ROTULO_COMPANION = "1.1.7 OFICIAL";
export function estiloMencao(d={}){const n=(v,p)=>Number.isFinite(Number(v))?Math.max(5,Math.min(95,Number(v))):p;return {x:n(d.mencaoX??50,50),y:n(d.mencaoY??45,45)};}
export function estiloSticker(d = {}) {
  const num = (n, padrao, min, max) => Number.isFinite(Number(n)) ? Math.max(min, Math.min(max, Number(n))) : padrao;
  return { x: num(d.stickerX ?? 50, 50, 5, 95), y: num(d.stickerY ?? 70, 70, 5, 95), scale: num(d.tamanhoBotao ?? 100, 100, 70, 160), cor: /^#[0-9a-f]{6}$/i.test(d.corBotao || "") ? d.corBotao : "#ffffff", ...(/^#[0-9a-f]{6}$/i.test(d.corTexto || "") ? {corTexto:d.corTexto} : {}) };
}
export function contrasteSticker(hex) {
  const [r,g,b] = hex.slice(1).match(/../g).map(n => parseInt(n,16));
  return (r * .299 + g * .587 + b * .114) > 160 ? "#111827" : "#ffffff";
}
export function limitarPosicao(x, y, w, h, sw = 0, sh = 0) {
  const a = Math.min(45, Math.max(5, sw / Math.max(1,w) * 50)), b = Math.min(45, Math.max(5, sh / Math.max(1,h) * 50));
  return { x: Math.max(a, Math.min(100-a, x)), y: Math.max(b, Math.min(100-b, y)) };
}
export function pedirCompanion(tipo, resultadoTipo, payload = {}, tempo = 12_000) {
  const requestId = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { window.removeEventListener("message", receber); reject(Error("A extensão não respondeu. Atualize o Companion e recarregue o Estúdio.")); }, tempo);
    function receber(ev) {
      if (ev.source !== window || ev.origin !== location.origin || ev.data?.tipo !== resultadoTipo || ev.data?.requestId !== requestId) return;
      clearTimeout(timer); window.removeEventListener("message", receber); resolve(ev.data.resultado);
    }
    window.addEventListener("message", receber); window.postMessage({ tipo, requestId, ...payload }, location.origin);
  });
}
export function instalarEditorStory(get, avisarMudanca = () => {}, contexto={}) {
  if(contexto.rascunhos)instalarRascunhosStory({get,...contexto.rascunhos});
  const bloqueado = d => d.aguardandoPublicacao || d.publicacaoIndefinida || d.publicado || d.agendado;
  function pintar() {
    const d = get(), e = estiloSticker(d), sticker = document.querySelector("[data-story-sticker]");
    const mention=document.querySelector('[data-story-mention]'),m=estiloMencao(d);if(mention){mention.hidden=!String(d.mencao||'').trim();mention.textContent='@'+String(d.mencao||'').trim().replace(/^@/,'');Object.assign(mention.style,{left:m.x+'%',top:m.y+'%'});}
    if (!sticker) return;
    if(botaoGravado(d)){const a=areaAdesivo(e,d.textoBotao);Object.assign(sticker.style,{left:a.x+"%",top:a.y+"%",width:a.largura+"%",height:a.altura+"%",background:"",color:"",transform:"translate(-50%,-50%)"});}
    else Object.assign(sticker.style, { left: e.x + "%", top: e.y + "%", width: "", height: "", background: e.cor, color: e.corTexto || contrasteSticker(e.cor), transform: `translate(-50%,-50%) scale(${e.scale/100})` });
    document.querySelectorAll("[data-sticker-color]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.stickerColor.toLowerCase()===e.cor.toLowerCase())));
    for (const [key,value] of Object.entries({stickerX:e.x,stickerY:e.y,tamanhoBotao:e.scale,corBotao:e.cor,mencaoX:m.x,mencaoY:m.y})) {
      const input = document.querySelector(`[data-sticker-campo="${key}"]`); if (input && document.activeElement !== input) input.value = value;
      const label = document.querySelector(`[data-sticker-valor="${key}"]`); if (label) label.textContent = Math.round(Number(value)) + "%";
    }
  }
  document.addEventListener("input", ev => {
    if(ev.target.id==='stMencao'){if(bloqueado(get()))return;get().mencao=ev.target.value.trim();pintar();avisarMudanca();return;}
    // o campo do aviso espelha o "Texto do sticker"
    if(ev.target.dataset.botaoTexto!==undefined){const campo=document.getElementById('stTextoBotao');if(campo&&!bloqueado(get())){campo.value=ev.target.value;campo.dispatchEvent(new Event('input',{bubbles:true}));}return;}
    if(ev.target.id==='stTextoBotao'){const d=get();if(bloqueado(d)||!botaoGravado(d))return;d.textoBotao=ev.target.value;if(!d.botaoTamanhoManual)ajustarTamanho(d);pintar();return;}
    const key = ev.target.dataset.stickerCampo; if (!key || bloqueado(get())) return;
    if(key==='tamanhoBotao'&&botaoGravado(get()))get().botaoTamanhoManual=true;
    get()[key] = ["corBotao","corTexto"].includes(key) ? ev.target.value : Number(ev.target.value); pintar(); avisarMudanca();
  });
  document.addEventListener("click", ev => { if(!ev.target.closest("[data-botao-nao]")||bloqueado(get()))return;removerBotao(get());avisarMudanca();contexto.rascunhos?.render?.(); });
  document.addEventListener("click", ev => {
    const preset=ev.target.closest("[data-sticker-color]");
    const auto=ev.target.closest("[data-sticker-contraste]");
    if ((!preset && !auto) || bloqueado(get())) return;
    if(preset) get().corBotao=preset.dataset.stickerColor;
    if(auto) {delete get().corTexto;const input=document.querySelector('[data-sticker-campo="corTexto"]');if(input)input.value=contrasteSticker(estiloSticker(get()).cor);}
    pintar(); avisarMudanca();
  });
  document.addEventListener("click", ev => { if (ev.target.closest("[data-story-sticker],[data-story-mention]")) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
  document.addEventListener("pointerdown", ev => {
    const sticker = ev.target.closest("[data-story-sticker],[data-story-mention]"); if (!sticker || bloqueado(get())) return;
    const isMention=sticker.hasAttribute('data-story-mention');
    ev.preventDefault(); ev.stopPropagation(); sticker.setPointerCapture(ev.pointerId); sticker.focus({preventScroll:true});
    const box = sticker.closest(".story-dropzone").getBoundingClientRect(), inicio=sticker.getBoundingClientRect();
    const offsetX=ev.clientX-inicio.left-inicio.width/2,offsetY=ev.clientY-inicio.top-inicio.height/2;
    const move = p => { const r=sticker.getBoundingClientRect(); const pos=limitarPosicao((p.clientX-offsetX-box.left)/box.width*100,(p.clientY-offsetY-box.top)/box.height*100,box.width,box.height,r.width,r.height); Object.assign(get(),isMention?{mencaoX:pos.x,mencaoY:pos.y}:{stickerX:pos.x,stickerY:pos.y}); pintar(); };
    const fim = () => { sticker.removeEventListener("pointermove",move); sticker.removeEventListener("pointerup",fim); sticker.removeEventListener("pointercancel",fim); avisarMudanca(); };
    sticker.addEventListener("pointermove",move); sticker.addEventListener("pointerup",fim); sticker.addEventListener("pointercancel",fim);
  });
  document.addEventListener("keydown", ev => {
    const alvo=ev.target.closest('[data-story-sticker],[data-story-mention]');if (!alvo || bloqueado(get()) || !ev.key.startsWith("Arrow")) return;
    ev.preventDefault(); const d=get(),isMention=alvo.hasAttribute('data-story-mention'),e=isMention?estiloMencao(d):estiloSticker(d),step=ev.shiftKey?5:1;
    d[isMention?'mencaoX':'stickerX']=Math.max(5,Math.min(95,e.x+(ev.key==="ArrowRight"?step:ev.key==="ArrowLeft"?-step:0)));
    d[isMention?'mencaoY':'stickerY']=Math.max(5,Math.min(95,e.y+(ev.key==="ArrowDown"?step:ev.key==="ArrowUp"?-step:0))); pintar(); avisarMudanca();
  });
}

export function detectarCompanion({win=globalThis.window,doc=globalThis.document,tempo=1500}={}) {
  const versao=doc?.documentElement?.dataset?.estudioCompanion || win?.__ESTUDIO_COMPANION__?.versao || null;
  if(versao) return Promise.resolve({instalada:true,versao});
  if(!win?.addEventListener || !win?.postMessage) return Promise.resolve({instalada:false,versao:null});
  return new Promise(resolve=>{
    let timer;
    const concluir=resultado=>{clearTimeout(timer);win.removeEventListener("message",receber);resolve(resultado);};
    function receber(ev){
      if(ev.source!==win || ev.origin!==win.location.origin || ev.data?.tipo!=="ESTUDIO_COMPANION_PONG" || typeof ev.data.versao!=="string")return;
      concluir({instalada:true,versao:ev.data.versao});
    }
    win.addEventListener("message",receber);
    timer=setTimeout(()=>concluir({instalada:false,versao:null}),tempo);
    win.postMessage({tipo:"ESTUDIO_COMPANION_PING"},win.location.origin);
  });
}
