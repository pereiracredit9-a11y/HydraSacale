// Tema "Mono Bots": bonequinhos de pelúcia desenhados por código. Só decorativos, sem função.
// O trecho entre <desenho> é copiado igual na prévia (docs/mono-bots/previa.html).
import {OBJETOS,FALAS,CARGA,CONVITES} from './mono-bots-equipe.mjs?v=1';
import {CSS_PROGRESSO,PERSONAGENS_PROGRESSO,criarCenaProgresso,atualizarCenaProgresso} from './mono-progresso.mjs?v=1';
import {vestir} from './mono-temas.mjs?v=1';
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
  trevo:['Trevo','M23 12C26 0 44 3 41 17C52 20 51 39 38 39C39 50 20 53 16 42C3 47-5 29 7 23C-1 12 12 1 23 12Z',27,25],
estrela:['Estrela',arredondado([[24,1],[29.6,16.2],[46.8,16.6],[33.1,27],[38.1,43.4],[24,33.6],[9.9,43.4],[14.9,27],[1.2,16.6],[18.4,16.2]],5),24,24],
onda:['Onda','M5 17C9 6 19 9 24 6C31 2 43 6 44 16C45 24 51 29 44 38C37 47 28 43 20 45C10 47 1 40 3 30C4 24 1 22 5 17Z',24,23],
ovo:['Ovo','M24 2C35 2 43 15 43 27C43 39 34 47 24 47C14 47 5 39 5 27C5 15 13 2 24 2Z',24,27],
coracao:['Coração','M24 45C6 33 1 25 2 16C3 7 12 2 19 6C21.5 7.4 23 9.2 24 11C25 9.2 26.5 7.4 29 6C36 2 45 7 46 16C47 25 42 33 24 45Z',24,20]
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
// Chifres grudados na cabeça: mede a silhueta na altura dos olhos e sobe a ponta.
// O medidor nasce no primeiro chifre e só no navegador (teste em Node importa este módulo).
let medidor=null;const topos=new Map();
function topoDaForma(forma,x){
  const k=forma+'|'+x;if(topos.has(k))return topos.get(k);
  if(!medidor){
    if(typeof document==='undefined'||typeof Path2D==='undefined')return null;
    medidor=document.createElement('canvas').getContext('2d');
  }
  const p=new Path2D(FORMAS[forma][1]);let t=null;
  for(let y=0;y<52;y+=.5)if(medidor.isPointInPath(p,x,y)){t=y;break;}
  topos.set(k,t);return t;
}
function chifresDe(forma,x,y){
  const pontas=[-1,1].map(d=>{
    const cx=x+d*12.5,t=topoDaForma(forma,cx)??y-16;
    return `M${(cx-d*3.4).toFixed(1)} ${(t+4.2).toFixed(1)} L${(cx+d*4.8).toFixed(1)} ${(t-7.6).toFixed(1)} L${(cx+d*3.4).toFixed(1)} ${(t+4.2).toFixed(1)} Z`;
  });
  return `<g fill="#160b11" stroke="#2c1119" stroke-width=".6">${pontas.map(d=>`<path d="${d}"/>`).join('')}</g>`;
}
export function criarBot(forma,cor,tam,escuro){
  const [,,x,y]=FORMAS[forma],px=Math.round(tam*Math.min(2,window.devicePixelRatio||1)),n=++vez,passo=(m,min)=>(min+(n*m%97)/97*3).toFixed(2)+'s';
  // Olhos em cápsula inclinada, creme (escuros apenas na marca clara).
  // Na área privada o bonequinho fica revoltado: olho vermelho, sobrancelha preta e uns chifres.
  const bravo=(document.documentElement.dataset.area||"")==="privada",tinta=escuro?'#141416':'#fff3d8';
  const olho=cx=>bravo
    ?`<g transform="rotate(26 ${cx} ${y})"><rect x="${cx-3}" y="${y-4.4}" width="6" height="10" rx="3" fill="#12001c" opacity=".45"/><rect x="${cx-3}" y="${y-5.2}" width="6" height="10" rx="3" fill="#ff2f2f"/><rect x="${cx-2.1}" y="${y-4.4}" width="1.7" height="3.2" rx=".85" fill="#ffd7d0" opacity=".85"/></g>`
    :`<g transform="rotate(14 ${cx} ${y})"><rect x="${cx-3}" y="${y-5.6}" width="6" height="13" rx="3" fill="#12001c" opacity=".3"/><rect x="${cx-3}" y="${y-6.5}" width="6" height="13" rx="3" fill="${tinta}"/></g>`;
  const sobrancelhas=bravo?`<g stroke="#0c0710" stroke-width="3" stroke-linecap="round" fill="none"><path d="M${x-13.2} ${y-11.8} L${x-4} ${y-8.6}"/><path d="M${x+13.2} ${y-11.8} L${x+4} ${y-8.6}"/></g>`:'';
  const chifres=bravo&&n%3===0?chifresDe(forma,x,y):'';
  const bot=document.createElement('span');bot.className='mb-bot';bot.setAttribute('aria-hidden','true');
  bot.style.cssText=`width:${tam}px;height:${tam}px;--tb:${passo(37,2.6)};--ab:-${passo(53,0)};--tp:${passo(29,3.6)};--ap:-${passo(71,0)};--tm:${passo(43,6.5)};--am:-${passo(61,0)}`;
  bot.innerHTML=`<span class="mb-pulo"><span class="mb-balanco"><canvas></canvas><svg viewBox="-2 -2 52 54" focusable="false">${chifres}${sobrancelhas}<g class="mb-olhar"><g class="mb-mirar"><g class="mb-piscar">${olho(x-6)}${olho(x+6)}</g></g></g></svg></span></span>`;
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
export const AREAS={semana:['circulo','#2f8cff'],direct:['nuvem','#12b5a5'],pauta:['macio','#f29100'],posts:['quadrado','#8b5cf6'],storylink:['gota','#e547c4'],'reels-massa':['pilula','#ff5f7a'],clonador:['trevo','#22b455'],biblioteca:['pilula','#5b6cff'],'importar-perfil':['triangulo','#00a8e8'],canvas:['losango','#b44cf0'],telegram:['pentagono','#1d9bf0'],machine:['hexagono','#ff7a1a'],resultados:['macio','#00b878'],ranking:['triangulo','#e0a800'],campanhas:['trevo','#d95bf5'],'priv-painel':['hexagono','#7c7cff'],'bio-priv':['circulo','#f05bb5'],remarketing:['gota','#00bcd4'],clientes:['bolha','#8fb800'],cofre:['quadrado','#c99a2e'],integracoes:['losango','#26c6a0'],ajustes:['pilula','#8d99ae'],hydrasms:['nuvem','#3d7bff'],proxies:['hexagono','#ff4d6d'],navegadores:['losango','#0f9d8a'],criador:['bolha','#ffc93c'],admin:['pentagono','#a78bfa'],financeiro:['circulo','#14925a'],ferramentas:['onda','#ff9f45']};
export const botDaArea=aba=>AREAS[aba]||AREAS.semana;
// Mascote da área: o bonequinho dela já vestido com o acessório do tema.
export function mascote(area,tam){
  const [forma,cor]=botDaArea(area);
  return vestir(criarBot(forma,cor,tam),area,cor,FORMAS[forma].slice(2));
}
export const PERSONAGENS_MATURADOR={
  hero:['bolha','#4fbf26',126],sombra:['macio','#9a55e8',76],
  conta:['macio','#f29100',42],perfil:['gota','#9a55e8',42],rotina:['bolha','#4fbf26',42],
  gmail:['circulo','#f76b15',34],outlook:['quadrado','#2f80f5',34],
  proxy:['hexagono','#ff4d6d',42],story:['gota','#e547c4',42],lote:['bolha','#4fbf26',42]
};
const VAZIOS=['vazio','dm-estado','dm-chat-vazio','cofre-vazio','adm-vazio-box','hs-vazio','rk-vazio','fox-empty','hub-empty','pagamentos-vazio','cv-painel-vazio','lic-vazio','tg-vazio','clientes-table-empty','pauta-vazia','panorama-vazio','bio-vazia','feed-t-vazio','cln-vazio'];
const CARGAS=['adm-carregando','cv-carregando','hs-carregando','mat-loading'];
// Texto do próprio elemento, sem o que a decoração acrescentou.
const textoDe=el=>el.childNodes?[...el.childNodes].filter(n=>!n.classList?.contains('mb-deco')).map(n=>n.textContent).join(''):el.textContent;
export function estadoDe(el){
  const carga=CARGAS.some(c=>el.classList.contains(c));
  if(!carga&&!VAZIOS.some(c=>el.classList.contains(c)))return null;
  const texto=textoDe(el).trim();
  if(/^(não foi possível|erro\b|falha\b)/i.test(texto))return 'erro';
  return carga||/^(carregando|preparando|buscando|aguarde)/i.test(texto)?'carga':'vazio';
}

export const FAVICON='/img/mono-bots-favicon.svg?v=1';
export const ICONE_TOQUE='/img/mono-bots-180.png?v=1';
const NEUTROS='/css/mono-bots-neutros.css?v=2';
// Troca o ícone da aba e o da tela de início (iPhone) no tema e devolve o original ao sair.
export function trocarFavicon(doc,ativo){
  for(const link of doc.querySelectorAll('link[rel~="icon"],link[rel="apple-touch-icon"]')){
    const toque=link.getAttribute('rel')==='apple-touch-icon';
    if(ativo&&!link.dataset.mbOriginal){
      link.dataset.mbOriginal=JSON.stringify([link.getAttribute('href'),link.getAttribute('type')]);
      link.setAttribute('href',toque?ICONE_TOQUE:FAVICON);link.setAttribute('type',toque?'image/png':'image/svg+xml');
    }else if(!ativo&&link.dataset.mbOriginal){
      const [href,tipo]=JSON.parse(link.dataset.mbOriginal);delete link.dataset.mbOriginal;
      link.setAttribute('href',href);if(tipo)link.setAttribute('type',tipo);else link.removeAttribute('type');
    }
  }
}

function painel(){
  const raiz=document.documentElement,calmo=matchMedia('(prefers-reduced-motion: reduce)');
  const ativo=()=>raiz.getAttribute('data-theme')==='monobots';
  let pedido=0,sobre=null,ponteiro=null,ultimaAba=null,visita=-1,relogio=0,volta=0,fimEntrada=0;
  const faixas=new Map();
  const visivel=new IntersectionObserver(entries=>{for(const {target,isIntersecting} of entries)target.classList.toggle('mp-suspenso',!isIntersecting);});
  const suspender=()=>document.documentElement.classList.toggle('mp-doc-pausa',document.hidden);
  document.addEventListener('visibilitychange',suspender);suspender();
  const caixa=(classe,tag='div')=>{const el=document.createElement(tag);el.className=classe;el.setAttribute('aria-hidden','true');return el;};
  const texto=(classe,t)=>{const el=document.createElement('span');el.className=classe;el.textContent=t;return el;};
  const objeto=(el,area)=>el.insertAdjacentHTML('beforeend',`<svg class="mb-objeto" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" focusable="false">${OBJETOS[area]}</svg>`);
  // Faixa do topo: bonequinho da área, uma fala e o objeto dele.
  function faixa(area){
    let el=faixas.get(area);
    if(!el){el=caixa('mb-faixa');el.append(mascote(area,56),texto('mb-fala',''));objeto(el,area);faixas.set(area,el);}
    const fala=el.querySelector('.mb-fala'),nova=FALAS[area][Math.max(0,visita)%FALAS[area].length];
    if(fala.textContent!==nova)fala.textContent=nova;
    return el;
  }
  function cena(el,estado,area){
    // Várias listas vazias na mesma tela: só a primeira vira cena completa.
    const repetida=estado==='vazio'&&document.querySelector('.mb-deco[data-estado="vazio"]:not([data-mini])');
    const mini=!!repetida||(el.clientWidth||999)<360||el.classList.contains('ajuda');
    const deco=caixa('mb-deco',el.tagName==='P'?'span':'div');deco.dataset.estado=estado;if(mini)deco.dataset.mini='';
    deco.append(mascote(area,mini?40:76));
    if(!mini)objeto(deco,area);
    if(estado==='carga'){const f=texto('mb-fala',CARGA[area][0]);f.dataset.area=area;deco.append(f);}
    else if(estado==='vazio'&&!mini)deco.append(texto('mb-fala',CONVITES[area]));
    return deco;
  }
  // Frases de carregamento se alternam só enquanto há um carregamento na tela.
  function girar(){
    const falas=document.querySelectorAll('.mb-deco[data-estado="carga"] .mb-fala');
    if(!ativo()||calmo.matches||!falas.length){clearInterval(relogio);relogio=0;return;}
    volta++;for(const f of falas){const l=CARGA[f.dataset.area];f.textContent=l[volta%l.length];}
  }
  // Aviso de sucesso comemora; aviso de erro lamenta.
  function reagir(aviso,area){
    aviso.dataset.mb='';const ruim=aviso.classList.contains('fx-ruim'),ic=aviso.querySelector('.fx-ic');
    ic?.prepend(ruim?criarBot('gota','#ffa94d',30):mascote(area,30));
    if(aviso.classList.contains('fx-dica'))return;
    const f=faixas.get(area);if(!f)return;
    const classe=ruim?'mb-ops':'mb-festa';f.classList.remove('mb-festa','mb-ops');f.classList.add(classe);setTimeout(()=>f.classList.remove(classe),1800);
  }
  function decorar(){
    pedido=0;if(!ativo())return;
    visivel.disconnect();
    for(const slot of document.querySelectorAll('[data-maturador-bot]'))if(!slot.querySelector('.mb-bot')){
      const spec=PERSONAGENS_MATURADOR[slot.dataset.maturadorBot]||PERSONAGENS_MATURADOR.conta;
      slot.textContent='';slot.append(criarBot(...spec));
    }
    for(const slot of document.querySelectorAll('[data-mono-bot]'))if(!slot.querySelector('.mb-bot')){
      const [forma,cor,px]=slot.dataset.monoBot.split(',');slot.textContent='';slot.append(criarBot(forma,cor,Number(px)||44));
    }
    // mascote de uma área já vestido com o acessório dela (ferramenta, clone…): data-mono-area="area,px"
    for(const slot of document.querySelectorAll('[data-mono-area]'))if(!slot.querySelector('.mb-bot')){
      const [area,px]=slot.dataset.monoArea.split(',');slot.textContent='';slot.append(mascote(area,Number(px)||44));
    }
    for(const slot of document.querySelectorAll('[data-mono-progresso]')){
      if(!document.getElementById('monoProgressoCSS')){const css=document.createElement('style');css.id='monoProgressoCSS';css.textContent=CSS_PROGRESSO;document.head.append(css);}
      let cena=slot.querySelector('.mp-cena');if(!cena){cena=criarCenaProgresso(document,criarBot);slot.append(cena);}
      atualizarCenaProgresso(cena,{etapa:slot.dataset.monoEtapa,estado:slot.dataset.monoEstado});
      visivel.observe(cena);
    }
    for(const slot of document.querySelectorAll('[data-mono-mini]'))if(!slot.querySelector('.mp-mini')){
      const spec=PERSONAGENS_PROGRESSO[slot.dataset.monoMini]||PERSONAGENS_PROGRESSO.cadastro,mini=caixa('mp-mini','span');mini.dataset.estado=slot.dataset.monoAtivo==='true'?'ativo':'pendente';mini.append(criarBot(spec[0],spec[1],22));slot.prepend(mini);
    }
    for(const aba of document.querySelectorAll('.topo .aba[data-aba]'))if(!aba.querySelector(':scope>.mb-bot'))aba.prepend(mascote(aba.dataset.aba,28));
    const logo=document.querySelector('.topo .marca-logo');if(logo&&!logo.querySelector('.mb-bot'))logo.append(criarBot('macio','#e9e9ee',40,true));
    const marca=document.querySelector('.rkp-marca');if(marca&&!marca.querySelector('.mb-bot'))marca.prepend(criarBot('macio','#e9e9ee',40,true));
    const entrada=document.querySelector('.login-mobile-brand');if(entrada&&!entrada.querySelector('.mb-bot'))entrada.prepend(criarBot('macio','#e9e9ee',44,true));
    const login=document.querySelector('.login-visual-corpo');
    if(login&&!login.querySelector(':scope>.mb-turma')){const t=caixa('mb-turma');for(const a of ['posts','semana','direct','storylink','resultados'])t.append(mascote(a,64));login.append(t);}
    const tela=document.getElementById('tela')||document.querySelector('.rkp-wrap'),aba=tela&&(tela.getAttribute('data-aba')||(tela.id?null:'ranking')),area=FALAS[aba]?aba:'semana';
    if(tela&&[...tela.children].some(c=>!c.classList.contains('mb-faixa'))){
      if(aba!==ultimaAba){ultimaAba=aba;visita++;tela.classList.add('mb-entrando');clearTimeout(fimEntrada);fimEntrada=setTimeout(()=>tela.classList.remove('mb-entrando'),800);}
      const f=faixa(area);if(tela.firstElementChild!==f){tela.querySelectorAll(':scope>.mb-faixa').forEach(v=>v.remove());tela.prepend(f);}
    }
    for(const el of document.querySelectorAll([...VAZIOS,...CARGAS].map(c=>'.'+c).join(','))){
      const estado=estadoDe(el),antes=el.querySelector(':scope>.mb-deco');
      if(!estado||antes?.dataset.estado===estado)continue;
      antes?.remove();el.prepend(cena(el,estado,area));
    }
    if(!relogio&&!calmo.matches&&document.querySelector('.mb-deco[data-estado="carga"]'))relogio=setInterval(girar,2400);
    for(const aviso of document.querySelectorAll('.fx-toast:not([data-mb])'))reagir(aviso,area);
  }
  const agendar=()=>{pedido||=requestAnimationFrame(decorar);};
  const mudancas=new MutationObserver(agendar);
  function aplicar(){
    mudancas.disconnect();visivel.disconnect();trocarFavicon(document,ativo());
    const folha=document.getElementById('mbNeutros');
    if(ativo()){
      if(!folha){const l=document.createElement('link');l.id='mbNeutros';l.rel='stylesheet';l.href=NEUTROS;document.head.append(l);}
      mudancas.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-aba']});decorar();
    }else{
      folha?.remove();clearInterval(relogio);relogio=0;ultimaAba=null;faixas.clear();
      document.getElementById('tela')?.classList.remove('mb-entrando');
      document.querySelectorAll('.mb-bot,.mb-deco,.mb-faixa,.mb-turma,.mp-cena,.mp-mini').forEach(e=>e.remove());
      document.querySelectorAll('[data-mb]').forEach(e=>delete e.dataset.mb);
    }
  }
  // Olhos acompanham o ponteiro só enquanto ele está sobre o item do menu ou uma cena.
  document.addEventListener('pointermove',ev=>{
    if(!ativo()||calmo.matches||ev.pointerType==='touch')return;
    const alvo=ev.target.closest?.('.topo .aba, .topo .marca, .mb-deco, .mb-faixa, .login-visual')||null;
    if(sobre&&sobre!==alvo)soltar(sobre);
    sobre=alvo;if(!alvo)return;
    const esperando=ponteiro;ponteiro=[ev.clientX,ev.clientY];
    if(!esperando)requestAnimationFrame(()=>{if(sobre)seguir(sobre,...ponteiro);ponteiro=null;});
  },{passive:true});
  new MutationObserver(aplicar).observe(raiz,{attributes:true,attributeFilter:['data-theme']});
  aplicar();
}
// A landing importa só o desenho. Trocar claro/escuro nela não deve remover os personagens.
if(typeof document!=='undefined'&&document.querySelector('#menuLateral,.rkp-wrap'))painel();
