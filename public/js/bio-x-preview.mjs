import {segundosPreviaX} from './bio-x-config.mjs';
// Prévia curta do X. Abrir planos nunca escolhe nem paga um plano automaticamente.
export const SEGUNDOS_PREVIA_X=3;
export function observarPreviaX(video,{limite=SEGUNDOS_PREVIA_X,aoBloquear=()=>{},aoTempo=()=>{}}={}){
  limite=segundosPreviaX(limite);
  let bloqueado=false;
  const bloquear=()=>{if(bloqueado)return;bloqueado=true;video.loop=true;video.muted=true;aoBloquear();try{const p=video.play?.();p?.catch?.(()=>{});}catch{}};
  video.loop=false;video.muted=true;
  video.addEventListener('timeupdate',()=>{if(video.currentTime>=limite)bloquear();aoTempo();});
  video.addEventListener('ended',bloquear);
  return {bloquear,get bloqueado(){return bloqueado;},get restanteMs(){return bloqueado?0:Math.max(0,(limite-video.currentTime)*1000);}};
}
export function observarImagemX({limite=3,aoBloquear=()=>{},agora=()=>Date.now(),agendar=setTimeout,cancelar=clearTimeout}={}){
  let restante=segundosPreviaX(limite)*1000,timer=null,inicio=0,bloqueado=false;
  const pausar=()=>{if(timer!==null){cancelar(timer);timer=null;restante=Math.max(0,restante-(agora()-inicio));}};
  const bloquear=()=>{if(bloqueado)return;pausar();bloqueado=true;aoBloquear();};
  const tocar=()=>{if(bloqueado||timer!==null)return;inicio=agora();timer=agendar(bloquear,restante);};
  return {tocar,pausar,bloquear,get bloqueado(){return bloqueado;},get restanteMs(){return bloqueado?0:Math.max(0,restante-(timer!==null?agora()-inicio:0));}};
}
export function iniciarPreviaX(doc=document){
  const pagina=doc.querySelector('.bio-x'),dialog=doc.getElementById('bioXUnlock');if(!pagina||!dialog)return;
  const abrir=()=>{for(const v of pagina.querySelectorAll('.bio-x-midia video'))v.pause();for(const c of controles)c.estado.pausar?.();if(!dialog.open)dialog.showModal();};
  const controles=[];
  const atualizarContagem=(box,estado)=>{const visor=box.querySelector?.('[data-x-countdown]');if(visor)visor.textContent=String(Math.ceil(estado.restanteMs/1000));};
  for(const video of pagina.querySelectorAll('.bio-x-midia video')){
    const box=video.closest('.bio-x-midia');let visivel=false;
    let estado;estado=observarPreviaX(video,{limite:box.dataset.bioXSegundos,aoBloquear:()=>{box.classList.remove('bio-x-preview-playing');box.classList.add('bio-x-video-trancado');box.setAttribute('aria-label','Vídeo trancado. Liberar conteúdo e ver planos');},aoTempo:()=>atualizarContagem(box,estado)});
    const tocar=()=>{if(estado.bloqueado||!visivel||doc.hidden||pagina.classList.contains('bio-x-pending')||dialog.open)return;const p=video.play();p?.catch?.(()=>{});};
    video.addEventListener('playing',()=>{if(!estado.bloqueado)box.classList.add('bio-x-preview-playing');});
    video.addEventListener('loadeddata',tocar);video.addEventListener('canplay',tocar);
    // Evita consumir a prévia atrás do aviso inicial ou fora da tela.
    video.autoplay=false;video.pause();
    if(typeof IntersectionObserver!=='undefined')new IntersectionObserver(entries=>{visivel=entries[0].isIntersecting;if(visivel)tocar();else video.pause();},{threshold:.35}).observe(box);
    else {visivel=true;tocar();}
    doc.addEventListener('bio-x-aprovado',tocar);doc.addEventListener('visibilitychange',()=>{if(doc.hidden)video.pause();else tocar();});
    controles.push({video,estado,box,tocar});
  }
  for(const box of pagina.querySelectorAll('.bio-x-midia[data-bio-x-segundos]')){
    const img=box.querySelector?.('img');if(!img||box.querySelector('video'))continue;
    let visivel=false;
    const estado=observarImagemX({limite:box.dataset.bioXSegundos,aoBloquear:()=>{box.classList.remove('bio-x-preview-playing');box.classList.add('bio-x-video-trancado');box.setAttribute('aria-label','Conteúdo trancado. Liberar conteúdo e ver planos');}});
    const tocar=()=>{if(estado.bloqueado||!visivel||doc.hidden||pagina.classList.contains('bio-x-pending')||dialog.open||!img.complete||!img.naturalWidth){estado.pausar();return;}box.classList.add('bio-x-preview-playing');estado.tocar();};
    img.addEventListener('load',tocar);
    if(typeof IntersectionObserver!=='undefined')new IntersectionObserver(entries=>{visivel=entries[0].isIntersecting;if(visivel)tocar();else estado.pausar();},{threshold:.35}).observe(box);
    else{visivel=true;tocar();}
    doc.addEventListener('bio-x-aprovado',tocar);doc.addEventListener('visibilitychange',tocar);
    const relogio=setInterval(()=>{if(estado.bloqueado){clearInterval(relogio);return;}atualizarContagem(box,estado);},200);
    controles.push({estado,box,tocar});
  }
  doc.addEventListener('click',e=>{
    if(e.target.closest?.('[data-bio-x-close]')){dialog.close();return;}
    const plano=e.target.closest?.('#bioXUnlock [data-bio-alvo]');
    if(plano){dialog.close();return;}
    const alvo=e.target.closest?.('[data-bio-x-unlock],[data-bio-x-seguir]');if(!alvo)return;
    e.preventDefault();
    const midia=alvo.closest('.bio-x-midia');const controle=controles.find(c=>c.box===midia);
    if(controle)controle.estado.bloquear();abrir();
  });
  doc.addEventListener('keydown',e=>{const alvo=e.target.closest?.('.bio-x-midia[data-bio-x-unlock]');if(alvo&&(e.key==='Enter'||e.key===' ')){e.preventDefault();alvo.click();}});
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
  dialog.addEventListener('close',()=>{for(const c of controles)c.tocar();});
}
