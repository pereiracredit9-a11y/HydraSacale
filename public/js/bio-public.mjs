import {iniciarCrescimentoBio} from "./bio-growth-public.mjs?v=6";
import {iniciarTransicaoBio} from "./bio-transition.mjs";
import {iniciarNxGateBio} from "./bio-nxgate-public.mjs";
import {gerarPix} from "./pix-code.mjs";
import {iniciarMimoBio} from "./bio-mimo-public.mjs";
import {iniciarEntrada} from "./bio-entrada-public.mjs";
import {iniciarPreCheckout} from "./bio-precheckout-public.mjs";
let planoAtivo=null;
const dados=JSON.parse(document.getElementById("bioDados").textContent),dialog=document.getElementById("bioPixDialog");
document.addEventListener("click",ev=>{const el=ev.target.closest("[data-bio-pix]");if(!el||dados.pagamento?.provedor==='nxgate')return;const botaoBase=dados.botoes.find(b=>b.id===el.dataset.bioPix);if(!botaoBase)return;const extras=(globalThis.__bioBumps||[]).map(id=>(dados.bumps||[]).find(b=>b.id===id)).filter(Boolean),botao={...botaoBase,titulo:[botaoBase.titulo,...extras.map(b=>b.titulo)].join(" + "),centavos:botaoBase.centavos+extras.reduce((n,b)=>n+b.centavos,0)};
  document.getElementById("bioPixTitulo").textContent=botao.titulo;document.getElementById("bioPixStatus").textContent="";document.getElementById("bioPixQR").replaceChildren();document.getElementById("bioPixCodigo").value="";
  planoAtivo=botao.id;try{const codigo=gerarPix({...dados.pix,centavos:botao.centavos});document.getElementById("bioPixCodigo").value=codigo;document.getElementById("bioPixValor").textContent=(botao.centavos/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});const qr=globalThis.qrcode(0,"M");qr.addData(codigo);qr.make();document.getElementById("bioPixQR").innerHTML=qr.createSvgTag({cellSize:4,margin:16,scalable:true});document.dispatchEvent(new CustomEvent('bio-pix-evento',{detail:{acao:'gerado',plano:botao.id}}));}
  catch(e){document.getElementById("bioPixStatus").textContent=e.message;}
  dialog.showModal();
});
document.getElementById("bioPixFechar").addEventListener("click",()=>dialog.close());
document.getElementById("bioPixCopiar").addEventListener("click",async()=>{const field=document.getElementById("bioPixCodigo"),status=document.getElementById("bioPixStatus");if(!field.value)return;try{await navigator.clipboard.writeText(field.value);status.textContent="Código copiado. Cole no aplicativo do seu banco.";document.dispatchEvent(new CustomEvent('bio-pix-evento',{detail:{acao:'copiado',plano:dialog.dataset.planoAtivo||planoAtivo}}));}catch{field.focus();field.select();status.textContent="Selecione e copie o código acima.";}});

iniciarCrescimentoBio(dados);
iniciarTransicaoBio(dados);
iniciarNxGateBio(dados);
iniciarEntrada(dados);
iniciarPreCheckout(dados);
iniciarMimoBio(dados);

// Vídeos de prévia: todos tocam em loop, mudos, e só rodam enquanto estão na tela (evita travar vários ao mesmo tempo).
(()=>{const videos=[...document.querySelectorAll(".bio-post-midia video")];if(!videos.length)return;
  for(const v of videos){v.muted=true;v.defaultMuted=true;v.loop=true;v.setAttribute("playsinline","");v.preload="auto";}
  const tocar=v=>{const p=v.play();if(p&&p.catch)p.catch(()=>{});};
  if("IntersectionObserver" in window){const io=new IntersectionObserver(es=>{for(const e of es){if(e.isIntersecting)tocar(e.target);else e.target.pause();}},{threshold:.2});videos.forEach(v=>io.observe(v));}
  else videos.forEach(tocar);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)for(const v of videos){const r=v.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight)tocar(v);}});
})();
