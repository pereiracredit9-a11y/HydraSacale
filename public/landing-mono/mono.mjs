// Bonequinhos da landing: desenhados só perto da tela; olhos seguem o ponteiro. As funções da página
// (menu, tema, simulador, conversa) continuam em /landing-v2/estudio.mjs.
import {criarBot,seguir,soltar} from '/js/mono-bots.mjs?v=6';

const desenhar=alvo=>{
  const [forma,cor,tam,escuro]=alvo.dataset.bot.split(',');
  alvo.append(criarBot(forma,cor,Number(tam),escuro==='escuro'));
};
const perto=new IntersectionObserver(vistos=>{
  for(const {target,isIntersecting} of vistos)if(isIntersecting){perto.unobserve(target);desenhar(target);}
},{rootMargin:'240px'});
document.querySelectorAll('[data-bot]').forEach(b=>perto.observe(b));

// Fora da tela, nada se mexe: poupa aparelho fraco.
const visivel=new IntersectionObserver(vistos=>vistos.forEach(v=>v.target.classList.toggle('mono-parado',!v.isIntersecting)));
document.querySelectorAll('.mono-turma,.card,.se-use-case').forEach(e=>visivel.observe(e));

const calmo=matchMedia('(prefers-reduced-motion: reduce)'),fino=matchMedia('(hover:hover) and (pointer:fine)');
let ponto=null;
addEventListener('pointermove',e=>{
  if(calmo.matches||!fino.matches)return;
  const esperando=ponto;ponto=[e.clientX,e.clientY];
  if(esperando)return;
  requestAnimationFrame(()=>{
    for(const t of document.querySelectorAll('.mono-turma:not(.mono-parado)'))seguir(t,...ponto);
    ponto=null;
  });
},{passive:true});
document.addEventListener('pointerleave',()=>document.querySelectorAll('.mono-turma').forEach(soltar));

const meta=document.querySelector('meta[name="theme-color"]'),raiz=document.documentElement;
const barra=()=>meta?.setAttribute('content',raiz.dataset.theme==='light'?'#f4f4f6':'#000000');
new MutationObserver(barra).observe(raiz,{attributes:true,attributeFilter:['data-theme']});
barra();
