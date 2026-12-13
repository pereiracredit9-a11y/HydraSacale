import {LAND} from './bio-globe-land.mjs';
const RAD=Math.PI/180;
export function esferaPonto(lon,lat){const a=lon*RAD,b=lat*RAD;return [Math.cos(b)*Math.sin(a),Math.sin(b),Math.cos(b)*Math.cos(a)];}
export function projetarGlobo(p,angulo,inclinacao=-.16){const c=Math.cos(angulo),s=Math.sin(angulo),x=p[0]*c+p[2]*s,z=p[2]*c-p[0]*s;return [x,p[1]*Math.cos(inclinacao)-z*Math.sin(inclinacao),z*Math.cos(inclinacao)+p[1]*Math.sin(inclinacao)];}
const TERRA=LAND.map(([lon,lat])=>esferaPonto(lon,lat));
const OCEANO=[];for(let lat=-75;lat<=75;lat+=15)for(let lon=-180;lon<180;lon+=5)OCEANO.push(esferaPonto(lon,lat));
export function iniciarGlobo(root,regioes=[]){
 const canvas=root?.querySelector('[data-priv-globe]');if(!canvas)return ()=>{};
 const ctx=canvas.getContext('2d');if(!ctx)return ()=>{};
 const win=canvas.ownerDocument.defaultView,doc=canvas.ownerDocument,abort=new AbortController(),signal=abort.signal;
 const media=win.matchMedia('(prefers-reduced-motion: reduce)'),botao=root.querySelector('[data-globe-pause]');
 const pontos=regioes.filter(r=>r.pagos>0&&Number.isFinite(r.latitude)&&Number.isFinite(r.longitude)).map(r=>({p:esferaPonto(r.longitude,r.latitude),peso:r.pagos})),max=Math.max(1,...pontos.map(p=>p.peso));
 let angle=.72,tilt=-.16,raf=0,last=0,drawAt=0,visible=true,paused=media.matches,drag=null,dead=false;
 const W=440,H=420,R=158,CX=220,CY=202;
 function resize(){const ratio=Math.min(win.devicePixelRatio||1,1.5);canvas.width=W*ratio;canvas.height=H*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);draw(performance.now());}
 function draw(t){
  ctx.clearRect(0,0,W,H);
  const ca=Math.cos(angle),sa=Math.sin(angle),ct=Math.cos(tilt),st=Math.sin(tilt),project=p=>{const x=p[0]*ca+p[2]*sa,z=p[2]*ca-p[0]*sa;return [x,p[1]*ct-z*st,z*ct+p[1]*st];};
  const aura=ctx.createRadialGradient(CX,CY,R*.8,CX,CY,R*1.2);aura.addColorStop(0,'#7c5cff00');aura.addColorStop(.72,'#7c5cff30');aura.addColorStop(1,'#7c5cff00');ctx.fillStyle=aura;ctx.fillRect(0,0,W,H);
  const bg=ctx.createRadialGradient(CX-R*.4,CY-R*.5,3,CX,CY,R);bg.addColorStop(0,'#26242e');bg.addColorStop(.6,'#141318');bg.addColorStop(1,'#08080b');ctx.fillStyle=bg;ctx.beginPath();ctx.arc(CX,CY,R,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#ffffff14';ctx.lineWidth=.7;ctx.beginPath();ctx.ellipse(CX,CY,R+28,(R+28)*.27,-.32,0,Math.PI*2);ctx.stroke();
  for(const p of OCEANO){const [x,y,z]=project(p);if(z<=0)continue;ctx.fillStyle=`rgba(158,160,184,${.08+z*.12})`;ctx.fillRect(CX+x*R,CY-y*R,1,1);}
  for(const p of TERRA){const [x,y,z]=project(p);if(z<=0)continue;const light=.4+.6*z,size=.48+.75*z;ctx.fillStyle=`rgba(${Math.round(214+z*32)},${Math.round(206+z*37)},${Math.round(230+z*25)},${light})`;ctx.beginPath();ctx.arc(CX+x*R,CY-y*R,size,0,Math.PI*2);ctx.fill();}
  for(const {p,peso} of pontos){const [x,y,z]=project(p);if(z<.04)continue;const px=CX+x*R,py=CY-y*R,rr=(11+15*Math.sqrt(peso/max))*(.85+.08*Math.sin(t/900));const g=ctx.createRadialGradient(px,py,0,px,py,rr);g.addColorStop(0,'#fff6d8f0');g.addColorStop(.25,'#ffc978b0');g.addColorStop(.6,'#ff8a5e60');g.addColorStop(1,'#ff8a5e00');ctx.fillStyle=g;ctx.fillRect(px-rr,py-rr,rr*2,rr*2);ctx.fillStyle='#fff3d8';ctx.beginPath();ctx.arc(px,py,2.4,0,7);ctx.fill();}
  const rim=ctx.createLinearGradient(CX-R,CY-R,CX+R,CY+R);rim.addColorStop(0,'#f1e9ff60');rim.addColorStop(.45,'#ffffff12');rim.addColorStop(1,'#7c5cff40');ctx.strokeStyle=rim;ctx.lineWidth=1;ctx.beginPath();ctx.arc(CX,CY,R+.7,0,7);ctx.stroke();
 }
 function label(){if(botao){botao.setAttribute('aria-label',paused?'Iniciar rotação do globo':'Pausar rotação do globo');botao.setAttribute('aria-pressed',String(paused));botao.innerHTML=paused?'<svg viewBox="0 0 20 20"><path d="m7 4 9 6-9 6Z"/></svg>':'<svg viewBox="0 0 20 20"><path d="M6 4h3v12H6zm6 0h3v12h-3z"/></svg>';}}
 function frame(t){raf=0;if(dead||!canvas.isConnected)return;const delta=last?Math.min(t-last,70):0;last=t;if(t-drawAt>=42){if(!paused&&!drag)angle+=delta*.00024;draw(t);drawAt=t;}if(!paused&&!drag&&visible&&!doc.hidden)raf=win.requestAnimationFrame(frame);}
 function sync(){if(raf)win.cancelAnimationFrame(raf);raf=0;last=0;if(!dead&&visible&&!doc.hidden){draw(performance.now());if(!paused&&!drag)raf=win.requestAnimationFrame(frame);}}
 botao?.addEventListener('click',()=>{paused=!paused;label();sync();},{signal});
 canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,angle,tilt};canvas.setPointerCapture(e.pointerId);canvas.classList.add('arrastando');sync();},{signal});
 canvas.addEventListener('pointermove',e=>{if(!drag)return;angle=drag.angle+(e.clientX-drag.x)*.008;tilt=Math.max(-.65,Math.min(.65,drag.tilt+(e.clientY-drag.y)*.005));draw(performance.now());},{signal});
 const soltar=()=>{drag=null;canvas.classList.remove('arrastando');sync();};canvas.addEventListener('pointerup',soltar,{signal});canvas.addEventListener('pointercancel',soltar,{signal});
 doc.addEventListener('visibilitychange',sync,{signal});
 const motion=()=>{paused=media.matches;label();sync();};media.addEventListener('change',motion);
 const observer=new win.IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:.05});observer.observe(canvas);
 label();resize();sync();
 return ()=>{dead=true;abort.abort();observer.disconnect();media.removeEventListener('change',motion);if(raf)win.cancelAnimationFrame(raf);};
}
