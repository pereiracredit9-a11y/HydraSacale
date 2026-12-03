const numero=s=>{const t=String(s||'0').trim().replace(',','.');const m=t.match(/^([\d.]+)\s*([KMB])?$/i);if(!m)return 0;return Math.round(Number(m[1]) * ({K:1000,M:1000000,B:1000000000}[m[2]?.toUpperCase()]||1))||0;};
const legivel=n=>n>=1000000?(n/1000000).toFixed(1).replace(/\.0$/,'')+'M':n>=10000?(n/1000).toFixed(1).replace(/\.0$/,'')+'K':n.toLocaleString('pt-BR');
export function iniciarReacoesX(doc=document){
  const raiz=doc.querySelector('.bio-x');if(!raiz)return;
  const chave=linha=>`bio-x-reacao:${location.pathname}:${linha.dataset.xPost}`;
  const ler=linha=>{try{return JSON.parse(localStorage.getItem(chave(linha))||'{}');}catch{return {};}};
  const pintar=linha=>{const estado=ler(linha),like=linha.querySelector('[data-x-react="like"]'),save=linha.querySelector('[data-x-react="save"]');for(const [botao,on] of [[like,!!estado.like],[save,!!estado.save]]){botao?.setAttribute('aria-pressed',String(on));botao?.classList.toggle('on',on);}const base=numero(like?.querySelector('[data-x-like-count]')?.dataset.xLikeCount),contador=like?.querySelector('i');if(contador)contador.textContent=legivel(base+(estado.like?1:0));};
  raiz.querySelectorAll('[data-x-post]').forEach(pintar);
  doc.addEventListener('click',async ev=>{const botao=ev.target.closest?.('[data-x-react]'),linha=botao?.closest('[data-x-post]');if(!linha||!raiz.contains(linha))return;ev.preventDefault();ev.stopPropagation();const tipo=botao.dataset.xReact;if(tipo==='share'){try{if(navigator.share)await navigator.share({url:location.href});else{await navigator.clipboard.writeText(location.href);botao.setAttribute('aria-label','Link copiado');setTimeout(()=>botao.setAttribute('aria-label','Compartilhar'),2000);}}catch{}return;}const estado=ler(linha);estado[tipo]=!estado[tipo];try{localStorage.setItem(chave(linha),JSON.stringify(estado));}catch{}pintar(linha);botao.classList.remove('pulse');void botao.offsetWidth;botao.classList.add('pulse');});
}
