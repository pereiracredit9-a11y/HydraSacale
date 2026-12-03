export const numero=s=>{const t=String(s||'0').trim().replace(',','.');const m=t.match(/^([\d.]+)\s*([KMB])?$/i);if(!m)return 0;const v=m[2]?Number(m[1]):Number(m[1].replace(/\./g,''));return Math.max(0,Math.round(v*({K:1000,M:1000000,B:1000000000}[m[2]?.toUpperCase()]||1)))||0;};
export const legivel=n=>n>=1000000?(n/1000000).toFixed(1).replace(/\.0$/,'')+'M':n>=1000?(n/1000).toFixed(1).replace(/\.0$/,'')+'K':n.toLocaleString('pt-BR');
export function contagensX(curtidas,id=''){
  const base=numero(curtidas),variacao=[...String(id)].reduce((n,c)=>(n*31+c.charCodeAt(0))%17,0)/100;
  const valor=fator=>base?Math.max(1,Math.round(base*(fator+variacao))):0;
  return {respostas:valor(.81),reposts:valor(.67),curtidas:base,visualizacoes:valor(1.34),salvos:valor(.49)};
}
export function iniciarReacoesX(doc=document){
  const raiz=doc.querySelector('.bio-x');if(!raiz)return;
  const chave=linha=>`bio-x-reacao:${location.pathname}:${linha.dataset.xPost}`;
  const ler=linha=>{try{return JSON.parse(localStorage.getItem(chave(linha))||'{}');}catch{return {};}};
  const pintar=linha=>{const estado=ler(linha),like=linha.querySelector('[data-x-react="like"]'),save=linha.querySelector('[data-x-react="save"]');for(const [botao,on] of [[like,!!estado.like],[save,!!estado.save]]){botao?.setAttribute('aria-pressed',String(on));botao?.classList.toggle('on',on);}for(const [botao,atributo,on] of [[like,'xLikeCount',estado.like],[save,'xSaveCount',estado.save]]){const contador=botao?.querySelector('i');if(contador)contador.textContent=legivel(numero(contador.dataset[atributo])+(on?1:0));}};
  raiz.querySelectorAll('[data-x-post]').forEach(pintar);
  doc.addEventListener('click',async ev=>{const botao=ev.target.closest?.('[data-x-react]'),linha=botao?.closest('[data-x-post]');if(!linha||!raiz.contains(linha))return;ev.preventDefault();ev.stopPropagation();const tipo=botao.dataset.xReact;if(tipo==='share'){try{if(navigator.share)await navigator.share({url:location.href});else{await navigator.clipboard.writeText(location.href);botao.setAttribute('aria-label','Link copiado');setTimeout(()=>botao.setAttribute('aria-label','Compartilhar'),2000);}}catch{}return;}const estado=ler(linha);estado[tipo]=!estado[tipo];try{localStorage.setItem(chave(linha),JSON.stringify(estado));}catch{}pintar(linha);botao.classList.remove('pulse');void botao.offsetWidth;botao.classList.add('pulse');});
}
