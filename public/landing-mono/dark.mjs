import {criarBotDark} from '/js/mono-dark.mjs?v=1';
import {seguir,soltar} from '/js/mono-bots.mjs?v=6';

const calmo=matchMedia('(prefers-reduced-motion: reduce)');
const observer=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    target.classList.toggle('od-dark-parado',!isIntersecting);
    if(isIntersecting&&!target.firstElementChild){const [forma,cor,tamanho]=target.dataset.darkBot.split(',');target.append(criarBotDark(forma,cor,Number(tamanho)));}
  }
},{rootMargin:'120px'});
document.querySelectorAll('[data-dark-bot]').forEach(el=>observer.observe(el));
const palco=document.querySelector('.od-dark-stage');
palco?.addEventListener('pointermove',e=>{if(!calmo.matches&&e.pointerType!=='touch')seguir(palco,e.clientX,e.clientY);},{passive:true});
palco?.addEventListener('pointerleave',()=>soltar(palco));
