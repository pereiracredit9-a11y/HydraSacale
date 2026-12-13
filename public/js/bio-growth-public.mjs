import {pagamentoDoPlano,planoDaCobranca} from './bio-plan-payment.mjs';
import {gerarPix} from "./pix-code.mjs";
import {instalarOfertaSaida} from "./bio-exit-offer.mjs";
// Origem e seção viram chaves curtas (a-z0-9-) porque o servidor só aceita "secao-<algo>" nesse formato.
const MAX_ORIGEM=28,MAX_SECAO=24;
const chave=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
// Origem real da visita: utm_source/utm_medium/utm_campaign quando existirem, senão o referrer, senão link direto.
export function origemDaVisita({busca="",referrer="",host=""}={}){
  let q;try{q=new URLSearchParams(String(busca||""));}catch{q=new URLSearchParams("");}
  const fonte=chave(q.get("utm_source")).slice(0,MAX_ORIGEM),meio=chave(q.get("utm_medium")).slice(0,MAX_ORIGEM),campanha=chave(q.get("utm_campaign")).slice(0,MAX_ORIGEM);
  if(fonte)return ["utm",fonte,meio,campanha].filter(Boolean).join("-");
  try{const h=new URL(String(referrer)).hostname.replace(/^www\./,""),proprio=String(host||"").replace(/^www\./,"");if(h&&h!==proprio)return("ref-"+chave(h)).slice(0,MAX_ORIGEM+4).replace(/-+$/,"");}catch{}
  return "direto";
}
// O alvo carrega dois fatos no mesmo evento, porque a tabela tem uma única coluna de texto:
// "secao-<secao>-origem-<origem>" na entrada e "secao-<secao>-ultimo-<alvo>" na saída.
export function alvoDeSecao(secao,{origem,ultimo}={}){
  const s=chave(secao).slice(0,MAX_SECAO)||"pagina",curto=v=>chave(v).slice(0,MAX_ORIGEM);
  const partes=origem?["secao-"+s,"origem-"+curto(origem)]:ultimo?["secao-"+s,"ultimo-"+curto(ultimo)]:["secao-"+s];
  return partes.join("-").slice(0,64).replace(/-+$/,"");
}
export function iniciarCrescimentoBio(d){
  const byId=id=>document.getElementById(id),slug=d.slug,preview=d.preview;
  let visitante;try{visitante=sessionStorage.getItem("bio-visita/"+slug);if(!visitante){visitante=crypto.randomUUID();sessionStorage.setItem("bio-visita/"+slug,visitante);}}catch{visitante=crypto.randomUUID();}
  const ativo=!preview&&!d.teste&&d.rastreamento?.ativo!==false;
  const post=async(acao,body)=>{const r=await fetch("/api/bio-publica/"+encodeURIComponent(slug)+"/"+acao,{method:"POST",headers:{"Content-Type":"application/json","x-estudio":"1"},body:JSON.stringify(body),keepalive:true});const j=await r.json();if(!r.ok)throw Error(j.erro||"Não foi possível concluir. Tente novamente.");return j;};
  // A fila também fica no sessionStorage (caixa de saída): o que a aba não entregou é reenviado na próxima visita, sem duplicar por causa do id.
  const chaveFila="bio-fila/"+slug;
  let fila=[],enviando=false,total=0,ultimoCheckout=0;const pixRegistrados=new Set();
  if(ativo){try{const salvo=JSON.parse(sessionStorage.getItem(chaveFila)||"[]");if(Array.isArray(salvo))fila=salvo.filter(e=>e&&e.id&&typeof e.tipo==="string").slice(0,100);}catch{}}
  function guardarFila(){if(!ativo)return;try{if(fila.length)sessionStorage.setItem(chaveFila,JSON.stringify(fila.slice(0,100)));else sessionStorage.removeItem(chaveFila);}catch{}}
  const ponto=e=>({x:Math.max(0,Math.min(100,(e.clientX||0)/Math.max(1,innerWidth)*100)),y:Math.max(0,Math.min(100,((e.clientY||0)+scrollY)/Math.max(1,document.documentElement.scrollHeight)*100))});
  function alvo(el){const a=el.closest("[data-bio-alvo]");if(a)return"botao-"+a.dataset.bioAlvo;if(el.closest(".bio-avatar"))return"foto-perfil";const p=el.closest("[data-bio-previa]");if(p)return"previa-"+p.dataset.bioPrevia;if(el.closest("[data-bio-brinde-abrir]"))return"brinde";return"pagina";}
  function evento(tipo,a="pagina",p={}){const importante=["checkout","oferta-saida","entrada","saida"].includes(tipo);if(!ativo||(total>=100&&!importante))return;if(fila.length>=100){if(!importante)return;fila.shift();}fila.push({id:crypto.randomUUID(),tipo,alvo:a,tela:innerWidth<=640?"mobile":"desktop",...p});total++;guardarFila();if(fila.length>=15)flush();}
  // Camada de conversão: window.bioEvento(tipo, alvo, extras) entra no mesmo lote; o servidor valida tipo e alvo.
  try{window.bioEvento=(tipo,a="pagina",extras={})=>evento(String(tipo||"clique"),typeof a==="string"?a:"pagina",extras&&typeof extras==="object"?extras:{});}catch{}
  async function flush(){if(enviando||!fila.length)return;enviando=true;const lote=fila.slice(0,20);try{await post("eventos",{visitante,eventos:lote});const ids=new Set(lote.map(e=>e.id));fila=fila.filter(e=>!ids.has(e.id));}catch{/* fica na fila para a próxima tentativa */}finally{enviando=false;guardarFila();}}
  // Ao sair/esconder a aba envia tudo o que sobrou (em lotes de 20), mesmo com outro envio em andamento. O id de cada evento evita duplicar
  // e a fila continua guardada: se o navegador matar a aba antes da entrega, a próxima visita reenvia.
  function flushFinal(){if(!fila.length)return;for(let i=0;i<fila.length;i+=20)post("eventos",{visitante,eventos:fila.slice(i,i+20)}).catch(()=>{});guardarFila();}
  // Seções conhecidas da página: data-bio-secao quando existir; senão o bloco pelo seletor.
  const SECOES=[["[data-bio-secao]"],["#perfil","perfil"],[".bio-ofertas","ofertas"],[".bio-feed-previas","previas"],[".bio-brinde-card","brinde"],[".bio-mimo-card","mimo"]];
  function secaoVisivel(){
    const lista=[];
    for(const [seletor,nome] of SECOES)for(const el of document.querySelectorAll(seletor)){
      const r=el.getBoundingClientRect();if(r.bottom<=0||r.top>=innerHeight)continue;
      lista.push({top:r.top,nome:chave(el.dataset?.bioSecao||nome).slice(0,MAX_SECAO)});
    }
    lista.sort((a,b)=>a.top-b.top);return lista[0]?.nome||"pagina";
  }
  let ultimaSecao=secaoVisivel(),profundidadeMaxima=0,ultimoAlvo="pagina",saidaFeita=false;
  const inicioPagina=Date.now();
  function enviarSaida(){
    if(!ativo||saidaFeita)return;saidaFeita=true;
    // Duração em minutos (0..100 com casas decimais) porque x2 também é limitado a 100 no banco.
    const minutos=Math.min(100,Math.round((Date.now()-inicioPagina)/600)/100);
    evento("saida",alvoDeSecao(ultimaSecao,{ultimo:ultimoAlvo}),{profundidade:profundidadeMaxima,x2:minutos});
    flushFinal();
  }
  evento("visita");
  if(ativo){
    // Entrada: um evento por sessão, com a origem real e a primeira seção visível (o sessionStorage evita repetir em re-render).
    const chaveEntrada="bio-entrada/"+slug;let jaEntrou=false;try{jaEntrou=sessionStorage.getItem(chaveEntrada)==="1";}catch{}
    if(!jaEntrou){try{sessionStorage.setItem(chaveEntrada,"1");}catch{}evento("entrada",alvoDeSecao(ultimaSecao,{origem:origemDaVisita({busca:location.search,referrer:document.referrer,host:location.hostname})}));}
    if(fila.length)flush();
    setInterval(flush,10000);
    addEventListener("pagehide",()=>{enviarSaida();flushFinal();});
    document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")enviarSaida();else saidaFeita=false;});
  }
  document.addEventListener("click",ev=>{if(ev.target.closest("input,textarea,select,form,label,dialog")&&!ev.target.closest("[data-bio-alvo]"))return;const a=alvo(ev.target),tipo=a.startsWith("botao-")?"checkout":a==="foto-perfil"?"foto-perfil":"clique";ultimoAlvo=a;if(tipo==="checkout")ultimoCheckout=Date.now();evento(tipo,a,d.rastreamento?.mapaCalor===false?{}:ponto(ev));},true);
  let inicio=null;document.addEventListener("pointerdown",e=>{if(e.pointerType==="touch"||e.target.closest("input,textarea,select,form,dialog"))return;inicio={...ponto(e),alvo:alvo(e.target),clientX:e.clientX,clientY:e.clientY};},{passive:true});document.addEventListener("pointercancel",()=>{inicio=null;});
  document.addEventListener("pointerup",e=>{if(!inicio)return;const i=inicio;inicio=null;if(Math.hypot(e.clientX-i.clientX,e.clientY-i.clientY)>25)evento("arraste",i.alvo,{x:i.x,y:i.y,x2:ponto(e).x,y2:ponto(e).y});});
  document.addEventListener('bio-pix-evento',e=>{const {acao,plano}=e.detail||{};if(!['gerado','copiado'].includes(acao)||typeof plano!=='string')return;const key=acao+'/'+plano;if(pixRegistrados.has(key))return;pixRegistrados.add(key);evento('checkout','pix-'+acao+'-'+plano);flush();});
  let toque=null;
  document.addEventListener('touchstart',e=>{const t=e.touches?.[0];if(e.touches?.length!==1||!t||e.target.closest('input,textarea,select,form,dialog')){toque=null;return;}toque={...ponto(t),clientX:t.clientX,clientY:t.clientY,alvo:alvo(e.target),ultimo:null};},{passive:true});
  document.addEventListener('touchmove',e=>{const t=e.touches?.[0];if(toque&&t)toque.ultimo={...ponto(t),clientX:t.clientX,clientY:t.clientY};},{passive:true});
  document.addEventListener('touchend',()=>{const t=toque;toque=null;if(t?.ultimo&&Math.hypot(t.ultimo.clientX-t.clientX,t.ultimo.clientY-t.clientY)>20)evento('arraste',t.alvo,{x:t.x,y:t.y,x2:t.ultimo.x,y2:t.ultimo.y});},{passive:true});
  document.addEventListener('touchcancel',()=>{toque=null;},{passive:true});
  let profundidade=-1,scrollTimer;addEventListener("scroll",()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{const p=Math.min(100,Math.round((scrollY+innerHeight)/Math.max(1,document.documentElement.scrollHeight)*100)),faixa=Math.floor(p/25)*25;profundidadeMaxima=Math.max(profundidadeMaxima,p);ultimaSecao=secaoVisivel();if(faixa>profundidade){profundidade=faixa;evento("rolagem","pagina",{profundidade:p});}},700);},{passive:true});
  document.addEventListener("click",e=>{const fechar=e.target.closest("[data-bio-fechar]");if(fechar)byId(fechar.dataset.bioFechar)?.close();if(e.target.closest("[data-bio-brinde-abrir]"))byId("bioBrinde")?.showModal();if(e.target.closest("[data-bio-oferta-abrir]"))abrirOferta();});
  byId("bioBrindeForm")?.addEventListener("submit",async e=>{e.preventDefault();const form=e.target,status=byId("bioBrindeStatus"),btn=form.querySelector("button[type=submit]");btn.disabled=true;try{if(preview||d.teste){status.textContent=d.teste?"Teste: o contato não foi enviado.":"Esta é uma prévia. Publique a página para receber contatos.";return;}const r=await post("lead",{visitante,nome:form.elements.nome.value,canal:form.elements.canal.value,contato:form.elements.contato.value,consentimento:form.elements.consentimento.checked});status.textContent=r.mensagem;if(r.url){const u=new URL(r.url);if(u.protocol==="https:"){const a=byId("bioBrindeEntrega");a.href=u.href;a.hidden=false;}}form.hidden=true;}catch(err){status.textContent=err.message;}finally{btn.disabled=false;}});
  function abrirOferta(){const dialog=byId("bioOferta");if(!dialog||dialog.open)return;dialog.showModal();oferta.registrar();evento("oferta-saida","oferta-saida");}
  const oferta=instalarOfertaSaida({slug,ativa:d.saida?.ativa,preview,gatilho:d.saida?.gatilho,atrasoSeg:d.saida?.atrasoSeg,abrir:abrirOferta,permitir:()=>!!byId("bioOferta")&&!document.querySelector('dialog[open]')&&Date.now()-ultimoCheckout>30000});
  byId("bioGerarOferta")?.addEventListener("click",async()=>{if(pagamentoDoPlano(d,planoDaCobranca(d,{oferta:true})).provedor==='nxgate')return;const btn=byId("bioGerarOferta"),status=byId("bioOfertaStatus");btn.disabled=true;try{let r;if(preview){const b=d.botoes.find(b=>b.id===d.saida.botaoId)||d.botoes[0],centavos=Math.max(1,Math.round(b.centavos*(100-d.saida.desconto)/100));r={original:b.centavos,centavos,codigo:gerarPix({...d.pix,centavos})};}else r=await post("oferta",{visitante});byId("bioOfertaPreco").textContent="De "+(r.original/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})+" por "+(r.centavos/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});byId("bioOfertaCodigo").value=r.codigo;const qr=globalThis.qrcode(0,"M");qr.addData(r.codigo);qr.make();byId("bioOfertaQR").innerHTML=qr.createSvgTag({cellSize:4,margin:16,scalable:true});byId("bioOfertaPagamento").hidden=false;document.dispatchEvent(new CustomEvent('bio-pix-evento',{detail:{acao:'gerado',plano:'oferta'}}));status.textContent=preview?"Prévia do Pix com desconto.":"Confira o valor e o recebedor no aplicativo do banco.";}catch(e){status.textContent=e.message;}finally{btn.disabled=false;}});
  byId("bioOfertaCopiar")?.addEventListener("click",async()=>{const f=byId("bioOfertaCodigo");try{await navigator.clipboard.writeText(f.value);byId("bioOfertaStatus").textContent="Pix copiado.";document.dispatchEvent(new CustomEvent('bio-pix-evento',{detail:{acao:'copiado',plano:'oferta'}}));}catch{f.focus();f.select();}});
  const avatar=document.querySelector(".bio-avatar img");if(avatar){avatar.parentElement.style.cursor="pointer";avatar.parentElement.addEventListener("click",()=>{let dialog=byId("bioFotoDialog");if(!dialog){dialog=document.createElement("dialog");dialog.id="bioFotoDialog";const img=document.createElement("img");img.src=avatar.src;img.alt="Foto do perfil";img.style.cssText="max-width:100%;border-radius:15px";const b=document.createElement("button");b.className="bio-fechar";b.textContent="×";b.setAttribute("aria-label","Fechar foto");b.onclick=()=>dialog.close();dialog.append(b,img);document.body.append(dialog);}dialog.showModal();});}
}
