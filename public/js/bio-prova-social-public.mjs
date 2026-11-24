// Notificações de compras REAIS: mostra "Alguém comprou ... há X min" só a partir de pagamentos confirmados, sem nomes.
const rotuloTempo=s=>s<90?"agora mesmo":s<3600?"há "+Math.round(s/60)+" min":"há "+Math.round(s/3600)+(Math.round(s/3600)===1?" hora":" horas");
export function iniciarProvaSocial(d){
  const cfg=d.provaSocial;if(!cfg?.ativa)return;
  const base="/api/bio-publica/"+encodeURIComponent(d.slug)+"/";
  let compras=d.preview?[{titulo:(d.botoes?.[0]?.titulo)||"1 mês",segundos:180},{titulo:(d.botoes?.[0]?.titulo)||"1 mês",segundos:2400}]:[],indice=0,aberto=null,parado=false,carregadoEm=0;
  const intervalo=Math.max(10,Number(cfg.intervalo)||20)*1000,duracao=Math.max(3,Number(cfg.duracao)||5)*1000;
  async function carregar(){if(d.preview)return;try{const r=await fetch(base+"compras",{method:"POST",headers:{"Content-Type":"application/json","x-estudio":"1"},body:"{}"}),j=await r.json();if(r.ok&&Array.isArray(j.compras)){compras=j.compras;carregadoEm=Date.now();}}catch{}}
  function fechar(){if(aberto){aberto.classList.remove("on");const el=aberto;setTimeout(()=>el.remove(),350);aberto=null;}}
  function mostrar(){
    if(parado||document.hidden||document.querySelector("dialog[open]"))return;
    if(!compras.length)return;
    const c=compras[indice%compras.length];indice++;
    const segundos=c.segundos+Math.round((Date.now()-carregadoEm)/1000)*(carregadoEm?1:0);
    fechar();const el=document.createElement("aside");el.className="bio-prova";el.setAttribute("role","status");el.setAttribute("aria-live","polite");
    const ico=document.createElement("span");ico.className="bio-prova-ico";ico.setAttribute("aria-hidden","true");ico.textContent="✓";
    const txt=document.createElement("div");txt.className="bio-prova-txt";const t1=document.createElement("b");t1.textContent="Alguém acabou de comprar";const t2=document.createElement("span");t2.textContent=String(c.titulo||"um plano");const t3=document.createElement("small");t3.textContent=d.preview?"Exemplo da prévia · compras reais aparecem na página publicada":rotuloTempo(segundos);txt.append(t1,t2,t3);
    const x=document.createElement("button");x.type="button";x.className="bio-prova-x";x.setAttribute("aria-label","Fechar notificação");x.textContent="×";x.onclick=()=>{parado=true;fechar();};
    el.append(ico,txt,x);document.body.append(el);requestAnimationFrame(()=>el.classList.add("on"));aberto=el;setTimeout(()=>{if(aberto===el)fechar();},duracao);
  }
  carregar().then(()=>setTimeout(function ciclo(){mostrar();setTimeout(ciclo,intervalo);},d.preview?1200:4000));
  if(!d.preview)setInterval(carregar,120000);
}
