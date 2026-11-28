// Tema "Mono Bots": bonequinhos de pelúcia desenhados por código. Só decorativos, sem função.
// O trecho entre <desenho> é copiado igual na prévia (docs/mono-bots/previa.html).
// <desenho>
// Polígono de cantos arredondados em uma grade 48x48.
export function arredondado(pontos,raio){
  const n=pontos.length,perto=(a,b)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]),t=Math.min(raio,d/2)/d;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];},xy=p=>p.map(v=>v.toFixed(1)).join(' ');
  return pontos.map((p,i)=>{const antes=perto(p,pontos[(i+n-1)%n]),depois=perto(p,pontos[(i+1)%n]);return `${i?'L':'M'}${xy(antes)}Q${xy(p)} ${xy(depois)}`;}).join('')+'Z';
}
// chave: [nome, contorno, centro x e y dos olhos]. Silhuetas irregulares próprias; olhos fora do centro.
export const FORMAS={
  circulo:['Círculo','M25.5 4C37 4.5 45.5 13.5 45 25.5C44.5 37.5 35 46.5 23 45.8C11 45 2.5 36 3.2 24C4 12 14 3.5 25.5 4Z',28.5,21],
  macio:['Quadrado macio',arredondado([[5,7],[44,3],[46,44],[3,46]],17),20,22],
  quadrado:['Quadrado',arredondado([[8,5],[43,8],[41,45],[5,42]],8),28,21],
  triangulo:['Triângulo',arredondado([[21,0],[49,43],[0,47]],12),22,30],
  losango:['Losango',arredondado([[27,0],[49,23],[22,50],[-1,27]],12),28,22],
  pentagono:['Pentágono',arredondado([[21,2],[47,16],[40,46],[9,47],[1,21]],10),27,24],
  hexagono:['Hexágono',arredondado([[17,3],[39,5],[48,26],[33,47],[10,44],[0,22]],10),19.5,22],
  pilula:['Pílula','M27 2.5C36 3.5 40.5 11 39 22L37 34C35.5 43 29 48 21 46.8C13 45.5 8.5 39 9.5 30L11.5 15C13 6.5 19 1.6 27 2.5Z',27,18],
  bolha:['Bolha','M29 4C40 6 47 15 44 24C42 31 49 40 38 45C28 50 24 42 15 43C5 44 0 34 5 26C9 20 5 12 14 8C19 5.5 23 3 29 4Z',20,22],
  gota:['Gota','M31 2C32 12 44 18 43 30C42 40 34 47 23 46.5C12 46 4 39 5 29C6 15 22 12 31 2Z',19.5,28],
  nuvem:['Nuvem','M12 43C5 42 1 37 2 31C3 26 6 24 9 23C7 14 14 8 21 11C25 3 39 4 40 15C46 17 49 23 47 29C49 37 43 44 36 42C30 47 18 47 12 43Z',28.5,25],
  trevo:['Trevo','M23 12C26 0 44 3 41 17C52 20 51 39 38 39C39 50 20 53 16 42C3 47-5 29 7 23C-1 12 12 1 23 12Z',27,25]
};
export const CORES=[['Vermelho','#e5484d'],['Laranja','#f76b15'],['Amarelo','#e8ad00'],['Limão','#8fbf14'],['Verde','#2bb24c'],['Esmeralda','#00a878'],['Turquesa','#12b5b0'],['Ciano','#14a8dc'],['Azul','#2f80f5'],['Cobalto','#4a62e8'],['Índigo','#6a55d9'],['Violeta','#9a55e8'],['Magenta','#d344c9'],['Rosa','#f0649f'],['Vinho','#9c2f55'],['Marrom','#96613f'],['Areia','#c9a877'],['Cinza','#8a8f9a']];
const prontos=new Map();
// Pelúcia: base, milhares de fios curtos saindo do corpo (a luz vem de cima à esquerda) e um brilho suave.
function pelo(forma,cor,px){
  const chave=forma+cor+px;if(prontos.has(chave))return prontos.get(chave);
  const tela=document.createElement('canvas');tela.width=tela.height=px;
  const c=tela.getContext('2d'),contorno=new Path2D(FORMAS[forma][1]),k=px/54,rgb=[1,3,5].map(i=>parseInt(cor.slice(i,i+2),16));
  let s=[...chave].reduce((a,l)=>(a*31+l.charCodeAt(0))%2147483646,7)+1;const sorte=()=>(s=s*16807%2147483647)/2147483647;
  const raizes=[],total=Math.round(Math.min(17000,Math.max(1100,px*px*.085)));
  for(let i=0;raizes.length<total&&i<total*4;i++){const x=sorte()*52-2,y=sorte()*52-2;if(c.isPointInPath(contorno,x,y))raizes.push([x,y]);}
  c.setTransform(k,0,0,k,3*k,2*k);
  c.save();c.translate(24,25);c.scale(.965,.965);c.translate(-24,-25);c.fillStyle=cor;c.fill(contorno);c.restore();
  c.lineCap='round';c.lineWidth=Math.max(.75/k,.32);c.globalAlpha=.8;
  for(const [x,y] of raizes){
    const nx=(x-24)/24,ny=(y-25)/24,luz=Math.max(-.62,Math.min(.62,-(nx*.55+ny*.75)*.55-(nx*nx+ny*ny)*.26+.15+(sorte()-.5)*.36)),alvo=luz>0?[255,255,255]:[18,0,30];
    c.strokeStyle=`rgb(${rgb.map((v,i)=>Math.round(v+(alvo[i]-v)*Math.abs(luz))).join(',')})`;
    const a=Math.atan2(ny,nx)+(sorte()-.5)*1.7,t=1.1+sorte()*1.4,dx=Math.cos(a)*t,dy=Math.sin(a)*t;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.5+(sorte()-.5)*1.4,y+dy*.5+.4,x+dx,y+dy);c.stroke();
  }
  c.globalAlpha=1;c.globalCompositeOperation='source-atop';
  const brilho=c.createRadialGradient(15,12,0,15,12,24);brilho.addColorStop(0,'rgba(255,255,255,.3)');brilho.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=brilho;c.fillRect(-4,-4,60,62);
  prontos.set(chave,tela);return tela;
}
let vez=0;
export function criarBot(forma,cor,tam,escuro){
  const [,,x,y]=FORMAS[forma],px=Math.round(tam*Math.min(2,window.devicePixelRatio||1)),n=++vez,passo=(m,min)=>(min+(n*m%97)/97*3).toFixed(2)+'s';
  // Olhos em cápsula inclinada, creme (escuros apenas na marca clara).
  const olho=cx=>`<g transform="rotate(14 ${cx} ${y})"><rect x="${cx-3}" y="${y-5.6}" width="6" height="13" rx="3" fill="#12001c" opacity=".3"/><rect x="${cx-3}" y="${y-6.5}" width="6" height="13" rx="3" fill="${escuro?'#141416':'#fff3d8'}"/></g>`;
  const bot=document.createElement('span');bot.className='mb-bot';bot.setAttribute('aria-hidden','true');
  bot.style.cssText=`width:${tam}px;height:${tam}px;--tb:${passo(37,2.6)};--ab:-${passo(53,0)};--tp:${passo(29,3.6)};--ap:-${passo(71,0)};--tm:${passo(43,6.5)};--am:-${passo(61,0)}`;
  bot.innerHTML=`<span class="mb-pulo"><span class="mb-balanco"><canvas></canvas><svg viewBox="-2 -2 52 54" focusable="false"><g class="mb-olhar"><g class="mb-mirar"><g class="mb-piscar">${olho(x-6)}${olho(x+6)}</g></g></g></svg></span></span>`;
  const tela=bot.querySelector('canvas');tela.width=tela.height=px;tela.getContext('2d').drawImage(pelo(forma,cor,px),0,0);
  return bot;
}
// Os olhos de cada bonequinho do alvo seguem o ponteiro.
export function seguir(alvo,ex,ey){
  for(const b of alvo.querySelectorAll('.mb-bot')){
    const r=b.getBoundingClientRect(),dx=ex-r.x-r.width/2,dy=ey-r.y-r.height/2,d=Math.hypot(dx,dy)||1,f=Math.min(1,d/(r.width*.6||1));
    b.style.setProperty('--ox',(dx/d*3.4*f).toFixed(2)+'px');b.style.setProperty('--oy',(dy/d*2.8*f).toFixed(2)+'px');
  }
}
export function soltar(alvo){for(const b of alvo.querySelectorAll('.mb-bot')){b.style.removeProperty('--ox');b.style.removeProperty('--oy');}}
// </desenho>

// ---------- painel ----------
// aba do menu: [forma, cor]
export const AREAS={semana:['circulo','#2f8cff'],direct:['nuvem','#12b5a5'],pauta:['macio','#f29100'],posts:['quadrado','#8b5cf6'],storylink:['gota','#e547c4'],clonador:['trevo','#22b455'],biblioteca:['pilula','#5b6cff'],'importar-perfil':['triangulo','#00a8e8'],maturador:['bolha','#4fbf26'],canvas:['losango','#b44cf0'],telegram:['pentagono','#1d9bf0'],machine:['hexagono','#ff7a1a'],resultados:['macio','#00b878'],ranking:['triangulo','#e0a800'],campanhas:['trevo','#d95bf5'],'priv-painel':['hexagono','#7c7cff'],'bio-priv':['circulo','#f05bb5'],remarketing:['gota','#00bcd4'],clientes:['bolha','#8fb800'],cofre:['quadrado','#c99a2e'],integracoes:['losango','#26c6a0'],ajustes:['pilula','#8d99ae'],hydrasms:['nuvem','#3d7bff'],admin:['pentagono','#a78bfa']};
export const botDaArea=aba=>AREAS[aba]||AREAS.semana;
const VAZIOS=['vazio','dm-estado','dm-chat-vazio','cofre-vazio','adm-vazio-box','hs-vazio','rk-vazio','fox-empty','hub-empty','pagamentos-vazio','cv-painel-vazio','lic-vazio','tg-vazio','clientes-table-empty'];
const CARGAS=['adm-carregando','cv-carregando','hs-carregando'];
export function estadoDe(el){
  if(CARGAS.some(c=>el.classList.contains(c)))return 'carga';
  if(!VAZIOS.some(c=>el.classList.contains(c)))return null;
  return /^\s*(carregando|preparando|aguarde)/i.test(el.textContent)?'carga':'vazio';
}

function painel(){
  const raiz=document.documentElement,calmo=matchMedia('(prefers-reduced-motion: reduce)');
  const ativo=()=>raiz.getAttribute('data-theme')==='monobots';
  let pedido=0,sobre=null,ponteiro=null;
  function decorar(){
    pedido=0;if(!ativo())return;
    for(const aba of document.querySelectorAll('.topo .aba[data-aba]'))if(!aba.querySelector(':scope>.mb-bot'))aba.prepend(criarBot(...botDaArea(aba.dataset.aba),28));
    const logo=document.querySelector('.topo .marca-logo');if(logo&&!logo.querySelector('.mb-bot'))logo.append(criarBot('macio','#e9e9ee',40,true));
    const tela=document.getElementById('tela'),area=botDaArea(tela?.dataset.aba);
    const titulo=tela?.querySelector('h1');if(titulo&&!titulo.querySelector(':scope>.mb-bot'))titulo.prepend(criarBot(...area,44));
    for(const el of document.querySelectorAll([...VAZIOS,...CARGAS].map(c=>'.'+c).join(','))){
      const estado=estadoDe(el),antes=el.querySelector(':scope>.mb-deco');
      if(!estado||antes?.dataset.estado===estado)continue;
      antes?.remove();
      const deco=document.createElement(el.tagName==='P'?'span':'div');deco.className='mb-deco';deco.dataset.estado=estado;deco.setAttribute('aria-hidden','true');
      if(estado==='carga')deco.append(criarBot('circulo','#2f8cff',40),criarBot('gota','#4fbf26',40),criarBot('trevo','#b44cf0',40));
      else deco.append(criarBot(...area,76));
      el.prepend(deco);
    }
  }
  const agendar=()=>{pedido||=requestAnimationFrame(decorar);};
  const mudancas=new MutationObserver(agendar);
  function aplicar(){
    mudancas.disconnect();
    if(ativo()){mudancas.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-aba']});decorar();}
    else document.querySelectorAll('.mb-bot,.mb-deco').forEach(e=>e.remove());
  }
  // Olhos acompanham o ponteiro só enquanto ele está sobre o item do menu ou o estado vazio.
  document.addEventListener('pointermove',ev=>{
    if(!ativo()||calmo.matches||ev.pointerType==='touch')return;
    const alvo=ev.target.closest?.('.topo .aba, .topo .marca, .mb-deco')||null;
    if(sobre&&sobre!==alvo)soltar(sobre);
    sobre=alvo;if(!alvo)return;
    const esperando=ponteiro;ponteiro=[ev.clientX,ev.clientY];
    if(!esperando)requestAnimationFrame(()=>{if(sobre)seguir(sobre,...ponteiro);ponteiro=null;});
  },{passive:true});
  new MutationObserver(aplicar).observe(raiz,{attributes:true,attributeFilter:['data-theme']});
  aplicar();
}
if(typeof document!=='undefined')painel();
