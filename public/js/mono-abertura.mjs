// Abertura decorativa. Só queda, sem agrupar nem explodir: os bonecos descem,
// assentam devagar e o nome entra. A física usa segundos e passos limitados.
export const DURACAO_ABERTURA = 3400;
export const TEMPOS_ABERTURA = {queda:1800,nome:1900,saida:2800};
const limitar=(v,a,b)=>Math.max(a,Math.min(b,v));
export function criarTurma(largura,altura,sorte=Math.random){
  const total=largura<600?11:18,tamanho=limitar(largura/5.6,130,240);
  return Array.from({length:total},(_,i)=>{
    // Menos bonecos e maiores: leitura limpa e menos desenho por quadro.
    const r=tamanho*[.42,.48,.54][i%3];
    return {x:r+sorte()*(largura-2*r),y:-r+sorte()*altura*.42,r,vx:(sorte()-.5)*55,vy:0,angulo:sorte()*6,roda:(sorte()-.5)*1.2,i};
  });
}
export function passoQueda(turma,largura,altura,delta){
  const dt=limitar(delta,0,1/60);
  for(const b of turma){
    b.vy+=altura*1.7*dt;                 // gravidade leve
    b.vy=Math.min(b.vy,altura*2);         // velocidade terminal: queda constante, sem acelerar sem fim
    b.vx*=.995;
    b.x+=b.vx*dt;b.y+=b.vy*dt;b.angulo+=b.roda*dt;
    if(b.x<b.r){b.x=b.r;b.vx=Math.abs(b.vx)*.45;}
    if(b.x>largura-b.r){b.x=largura-b.r;b.vx=-Math.abs(b.vx)*.45;}
    if(b.y>altura-b.r){
      b.y=altura-b.r;
      // Quique baixinho e só no começo; depois assenta de vez.
      if(Math.abs(b.vy)>altura*.12){b.vy=-Math.abs(b.vy)*.16;b.vx*=.86;b.roda*=.7;}
      else{b.vy=0;b.vx*=.7;b.roda*=.6;}
    }
  }
  // Separação macia, sem impulso: evita o tremor de bolas se empurrando.
  for(let volta=0;volta<2;volta++)for(let i=0;i<turma.length;i++)for(let j=i+1;j<turma.length;j++){
    const a=turma[i],b=turma[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),min=(a.r+b.r)*.92;
    if(d>=min)continue;
    const nx=d?dx/d:1,ny=d?dy/d:0,over=(min-d)/2;
    a.x-=nx*over;a.y-=ny*over;b.x+=nx*over;b.y+=ny*over;
  }
  for(const b of turma){b.x=limitar(b.x,b.r,largura-b.r);b.y=Math.min(b.y,altura-b.r);}
}

export async function iniciarAberturaMono(splash,{reduzido=false}={}){
  if(!splash.isConnected)return;
  const doc=splash.ownerDocument;
  // A moldura entra antes de baixar o desenho dos bonecos: a tela nunca fica vazia.
  splash.classList.add('mb-abertura');splash.removeAttribute('aria-hidden');
  splash.setAttribute('aria-label','Abertura do Hydra Scale');
  splash.innerHTML='<div class="mb-abertura-palco" aria-hidden="true"></div><div class="mb-abertura-nome"><span class="mb-abertura-selo">Seu estúdio de criação</span><strong>Hydra <span>Scale</span></strong><small>Ideias em movimento.</small></div><button class="mb-abertura-pular" type="button">Pular abertura <span aria-hidden="true">↗</span></button>';
  const {criarBot}=await import('./mono-bots.mjs?v=14');
  if(!splash.isConnected)return;
  const palco=splash.querySelector('.mb-abertura-palco'),nome=splash.querySelector('.mb-abertura-nome');
  const botao=splash.querySelector('button'),calmo=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0,encerrado=false,tempo=0,antes=null,inicio=0;
  const terminar=()=>{
    if(encerrado)return;encerrado=true;cancelAnimationFrame(frame);clearTimeout(seguro);
    doc.removeEventListener('keydown',tecla);doc.removeEventListener('visibilitychange',visibilidade);calmo.removeEventListener('change',movimento);
    const devolver=doc.activeElement===botao;
    splash.remove();if(devolver)(doc.querySelector('#tela')||doc.querySelector('main'))?.focus({preventScroll:true});
  };
  const tecla=e=>{if(e.key==='Escape')terminar();};
  const visibilidade=()=>{if(doc.hidden)terminar();};
  const movimento=()=>{if(calmo.matches)terminar();};
  const seguro=setTimeout(terminar,DURACAO_ABERTURA+5000);
  botao.addEventListener('click',terminar);doc.addEventListener('keydown',tecla);doc.addEventListener('visibilitychange',visibilidade);calmo.addEventListener('change',movimento);
  if(reduzido||calmo.matches){nome.classList.add('mb-revelado');setTimeout(terminar,450);return terminar;}
  const w=innerWidth,h=innerHeight,turma=criarTurma(w,h);
  const formas=['circulo','macio','triangulo','pentagono','gota','quadrado'],cores=['#9a55e8','#f76b15','#e8ad00','#00a878','#e547c4','#e5484d'];
  const bonecos=turma.map(b=>{const el=doc.createElement('div');el.className='mb-abertura-boneco';el.style.transform=`translate3d(${b.x-b.r}px,${b.y-b.r}px,0)`;el.append(criarBot(formas[b.i%6],cores[b.i%6],b.r*2));palco.append(el);return el;});
  function desenhar(agora){
    if(encerrado)return;
    // Tempo de parede: nome e saída entram na hora certa mesmo em tela lenta.
    if(!inicio)inicio=agora;
    tempo=agora-inicio;
    // Passo fixo acumulado: a queda avança no tempo real, sem arrastar.
    const real=antes===null?0:Math.min(.25,(agora-antes)/1000);antes=agora;
    for(let sobra=real;sobra>0;){const passo=Math.min(1/120,sobra);passoQueda(turma,w,h,passo);sobra-=passo;}
    if(tempo>=TEMPOS_ABERTURA.nome){nome.classList.add('mb-revelado');splash.classList.add('mb-abertura-revelado');}
    splash.classList.toggle('mb-abertura-saida',tempo>TEMPOS_ABERTURA.saida);
    for(let i=0;i<turma.length;i++){const b=turma[i];bonecos[i].style.transform=`translate3d(${b.x-b.r}px,${b.y-b.r}px,0) rotate(${b.angulo}rad)`;}
    if(tempo>=DURACAO_ABERTURA)terminar();else frame=requestAnimationFrame(desenhar);
  }
  frame=requestAnimationFrame(desenhar);
  return terminar;
}
