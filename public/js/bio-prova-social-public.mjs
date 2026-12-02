import {ANONIMOS_COMPRA} from './bio-purchase-identities.mjs';
const rotuloTempo=s=>s<90?'agora mesmo':s<3600?'há '+Math.round(s/60)+' min':'há '+Math.round(s/3600)+(Math.round(s/3600)===1?' hora':' horas');
export function comprasVisiveis(compras){return (Array.isArray(compras)?compras:[]).filter(c=>c&&Number.isFinite(Number(c.segundos))&&Number(c.segundos)>=0&&Number(c.segundos)<86400).slice(0,100);}
export function iniciarProvaSocial(d){
 const cfg=d.provaSocial;if(!cfg?.ativa)return;
 const intervalo=Math.max(5,Math.min(120,Number(cfg.intervalo)||10))*1000,duracao=Math.max(3,Math.min(8,Number(cfg.duracao)||5))*1000;
 let compras=(d.preview||d.teste)?ANONIMOS_COMPRA.map((anonimo,i)=>({anonimo:cfg.anonimos!==false?anonimo:undefined,titulo:d.botoes?.[0]?.titulo||'1 mês',segundos:180+i*60})):[],indice=0,aberto=null,parado=false,carregadoEm=Date.now(),cicloTimer,fecharTimer,refreshTimer;
 function fechar(){clearTimeout(fecharTimer);if(aberto){const el=aberto;el.classList.remove('on');setTimeout(()=>el.remove(),350);aberto=null;}}
 async function carregar(){if(d.preview||d.teste||parado)return;try{const r=await fetch('/api/bio-publica/'+encodeURIComponent(d.slug)+'/compras',{method:'POST',headers:{'Content-Type':'application/json','x-estudio':'1'},body:'{}'});if(!r.ok)throw Error('Sem dados');const j=await r.json();compras=comprasVisiveis(j.compras);carregadoEm=Date.now();}catch{compras=[];fechar();}}
 function mostrar(){
  if(parado||document.hidden||document.querySelector('dialog[open]'))return;
  const decorrido=Math.max(0,Math.round((Date.now()-carregadoEm)/1000)),visiveis=compras.filter(c=>Number(c.segundos)+decorrido<86400);if(!visiveis.length)return;
  const c=visiveis[indice++%visiveis.length],anonimo=cfg.anonimos!==false&&/^Anônimo\d{4}$/.test(c.anonimo||'')?c.anonimo:'Alguém';
  fechar();const el=document.createElement('aside');el.className='bio-prova';el.setAttribute('role','status');el.setAttribute('aria-live','polite');
  const ico=document.createElement('span');ico.className='bio-prova-ico';ico.setAttribute('aria-hidden','true');ico.textContent='✓';
  const txt=document.createElement('div');txt.className='bio-prova-txt';const titulo=document.createElement('b'),plano=document.createElement('span'),tempo=document.createElement('small');titulo.textContent=anonimo+' comprou';plano.textContent=String(c.titulo||'um plano');tempo.textContent=d.preview?'Demonstração · não representa uma compra real':rotuloTempo(Number(c.segundos)+decorrido);txt.append(titulo,plano,tempo);
  const x=document.createElement('button');x.type='button';x.className='bio-prova-x';x.setAttribute('aria-label','Fechar notificações de compras');x.textContent='×';x.onclick=parar;
  el.append(ico,txt,x);document.body.append(el);aberto=el;requestAnimationFrame(()=>{if(aberto===el)el.classList.add('on');});fecharTimer=setTimeout(()=>{if(aberto===el)fechar();},duracao);
 }
 function parar(){parado=true;clearTimeout(cicloTimer);clearInterval(refreshTimer);fechar();}
 function ciclo(){if(parado)return;mostrar();cicloTimer=setTimeout(ciclo,intervalo);}
 carregar().then(()=>{if(!parado)cicloTimer=setTimeout(ciclo,(d.preview||d.teste)?1200:4000);});
 if(!d.preview&&!d.teste)refreshTimer=setInterval(()=>{if(!document.hidden)carregar();},300000);
 return {parar};
}
