// Abertura decorativa. A física usa segundos e passos limitados para telas lentas.
export const DURACAO_ABERTURA = 7800;
export const TEMPOS_ABERTURA = {queda:3600,grupo:4400,nome:5150,saida:7350};
const limitar=(v,a,b)=>Math.max(a,Math.min(b,v));
export function criarTurma(largura,altura,sorte=Math.random){
  const total=largura<600?16:28,tamanho=limitar(largura/8,76,164);
  return Array.from({length:total},(_,i)=>{
    // Seis texturas reaproveitadas: evita desenhar dezenas de pelagens únicas na entrada.
    const r=tamanho*[.38,.44,.50][i%3];
    return {x:r+sorte()*(largura-2*r),y:-r-sorte()*altura*1.8,r,vx:(sorte()-.5)*160,vy:0,angulo:sorte()*6,roda:(sorte()-.5)*3,i};
  });
}
export function passoQueda(turma,largura,altura,delta){
  const dt=limitar(delta,0,1/30);
  for(const b of turma){
    b.vy+=altura*2.8*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.angulo+=b.roda*dt;
    if(b.x<b.r){b.x=b.r;b.vx=Math.abs(b.vx)*.7;}
    if(b.x>largura-b.r){b.x=largura-b.r;b.vx=-Math.abs(b.vx)*.7;}
    if(b.y>altura-b.r){b.y=altura-b.r;b.vy=-Math.abs(b.vy)*.36;b.vx*=.96;b.roda*=.92;}
  }
  // Duas passagens deixam a pilha macia e evitam sobreposições grandes.
  for(let volta=0;volta<2;volta++)for(let i=0;i<turma.length;i++)for(let j=i+1;j<turma.length;j++){
    const a=turma[i],b=turma[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),min=(a.r+b.r)*.86;
    if(d>=min)continue;
    const nx=d?dx/d:1,ny=d?dy/d:0,over=(min-d)/2;
    a.x-=nx*over;a.y-=ny*over;b.x+=nx*over;b.y+=ny*over;
    const v=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;
    if(v<0){const impulso=-v*.58;a.vx-=impulso*nx;a.vy-=impulso*ny;b.vx+=impulso*nx;b.vy+=impulso*ny;}
  }
  for(const b of turma){b.x=limitar(b.x,b.r,largura-b.r);b.y=Math.min(b.y,altura-b.r);}
}

export async function iniciarAberturaMono(splash,{reduzido=false}={}){
  const {criarBot}=await import('./mono-bots.mjs?v=7');
  if(!splash.isConnected)return;
  const doc=splash.ownerDocument;
  splash.classList.add('mb-abertura');splash.removeAttribute('aria-hidden');
  splash.setAttribute('aria-label','Abertura do Hydra Scale');
  splash.innerHTML='<div class="mb-abertura-palco" aria-hidden="true"></div><div class="mb-abertura-nome"><span class="mb-abertura-selo">Seu estúdio de criação</span><strong>Hydra <span>Scale</span></strong><small>Ideias em movimento.</small></div><button class="mb-abertura-pular" type="button">Pular abertura <span aria-hidden="true">↗</span></button>';
  const palco=splash.querySelector('.mb-abertura-palco'),nome=splash.querySelector('.mb-abertura-nome');
  const botao=splash.querySelector('button'),calmo=matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0,encerrado=false,tempo=0,antes=null;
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
    const dt=antes===null?0:limitar((agora-antes)/1000,0,1/30);antes=agora;tempo+=dt*1000;
    if(tempo<TEMPOS_ABERTURA.queda)passoQueda(turma,w,h,dt);
    else if(tempo<TEMPOS_ABERTURA.grupo){
      const t=Math.min(1,dt*4);
      for(const b of turma){b.x+=(w/2+(b.i%5-2)*16-b.x)*t;b.y+=(h/2+(Math.floor(b.i/5)%4-1.5)*15-b.y)*t;b.angulo+=dt*3;}
    }else{
      for(const b of turma){
        if(!b.explodiu){const a=b.i/turma.length*Math.PI*2;b.vx=Math.cos(a)*w*1.2;b.vy=Math.sin(a)*h*1.2;b.explodiu=true;}
        b.x+=b.vx*dt;b.y+=b.vy*dt;b.angulo+=b.roda*dt*4;
      }
    }
    if(tempo>=TEMPOS_ABERTURA.nome)nome.classList.add('mb-revelado');
    splash.classList.toggle('mb-abertura-saida',tempo>TEMPOS_ABERTURA.saida);
    for(let i=0;i<turma.length;i++){const b=turma[i];bonecos[i].style.transform=`translate3d(${b.x-b.r}px,${b.y-b.r}px,0) rotate(${b.angulo}rad)`;}
    if(tempo>=DURACAO_ABERTURA)terminar();else frame=requestAnimationFrame(desenhar);
  }
  frame=requestAnimationFrame(desenhar);
  return terminar;
}
