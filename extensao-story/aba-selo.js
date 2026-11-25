// Selo visível na aba do Instagram que o Estúdio está usando: mostra que a extensão achou a aba e o que ela está fazendo.
// Um quadrinho no canto (não clicável, não atrapalha o Instagram) e um prefixo no título da aba. Some sozinho.
(function(){
  async function marcar(tabId,{conta='',texto='',estado='ativo',limparEm=90000}={}){
    if(!Number.isInteger(tabId)||!chrome.scripting?.executeScript)return;
    try{await chrome.scripting.executeScript({target:{tabId},args:[String(conta||''),String(texto||'').slice(0,140),estado,Number(limparEm)||90000],func:(conta,texto,estado,limparEm)=>{
      const MARCA='● Estúdio · ',COR={ativo:'#f68d3d',ok:'#22c55e',erro:'#ef4444'};
      let b=document.getElementById('estudio-selo-aba');
      if(!b){b=document.createElement('div');b.id='estudio-selo-aba';b.setAttribute('aria-hidden','true');b.style.cssText='position:fixed;top:10px;right:10px;z-index:2147483647;max-width:360px;padding:8px 12px;border-radius:12px;font:600 12px/1.35 system-ui,sans-serif;color:#fff;background:#111827f2;border:2px solid #f68d3d;box-shadow:0 8px 24px #0009;pointer-events:none';document.documentElement.append(b);}
      b.style.borderColor=COR[estado]||COR.ativo;b.textContent='● Estúdio controlando esta aba'+(conta?' · @'+conta:'')+(texto?' · '+texto:'');
      if(!document.title.startsWith(MARCA))document.title=MARCA+document.title;
      clearTimeout(window.__estudioSeloT);window.__estudioSeloT=setTimeout(()=>{document.getElementById('estudio-selo-aba')?.remove();if(document.title.startsWith(MARCA))document.title=document.title.slice(MARCA.length);},limparEm);
    }});}catch{}
  }
  globalThis.EstudioAbaSelo={marcar};
})();
