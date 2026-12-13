import {iniciarPreviaX} from "./bio-x-preview.mjs";
iniciarPreviaX();
import {iniciarReacoesX} from "./bio-x-reactions.mjs";
iniciarReacoesX();
import {iniciarAbasX} from "./bio-x-tabs.mjs";
iniciarAbasX();
import {pagamentoDoPlano} from './bio-plan-payment.mjs';
import {iniciarCrescimentoBio} from "./bio-growth-public.mjs?v=7";
import {iniciarTransicaoBio} from "./bio-transition.mjs";
import {iniciarCheckoutInternacional} from "./bio-checkout-public.mjs?v=4";
import {iniciarNxGateBio} from "./bio-nxgate-public.mjs";
import {iniciarConversao} from "./bio-conversao.mjs?v=2";
import {gerarPix} from "./pix-code.mjs";
import {iniciarEntrada} from "./bio-entrada-public.mjs";
import {iniciarPreCheckout} from "./bio-precheckout-public.mjs";
import {iniciarEntregavel} from "./bio-entregavel-public.mjs";
import {faixaTeste,botaoAprovar} from "./bio-teste-public.mjs";
import {iniciarPixUI} from "./bio-pix-ui.mjs";
import {iniciarBoasVindasBio} from "./bio-welcome.mjs";
import {iniciarSeloConfianca} from "./bio-selo-confianca.mjs";
import {iniciarIdiomasBio} from "./bio-language-public.mjs";
import {iniciarDescricaoBio} from "./bio-profile-public.mjs";
iniciarSeloConfianca();
iniciarDescricaoBio();
// Modelo X: quem já confirmou o aviso nesta sessão (ou na prévia do editor, que redesenha a cada edição) não vê de novo.
const liberarX=()=>{let ok=false;try{ok=sessionStorage.getItem("bio-x-ok")==="1";}catch{}if(!ok)return;for(const p of document.querySelectorAll(".bio-modelo-x.bio-x-pending")){p.classList.remove("bio-x-pending");p.classList.add("bio-x-approved");}};
liberarX();if(typeof MutationObserver!=="undefined"&&document.body)new MutationObserver(liberarX).observe(document.body,{childList:true,subtree:true});
// Modelo X: "Seguir", mensagem e o link do perfil levam ao plano principal (o link do plano já registra o clique).
document.addEventListener("click",e=>{const b=e.target.closest?.("[data-bio-x-enter]");if(!b)return;const p=b.closest(".bio-modelo-x");if(!p)return;p.classList.remove("bio-x-pending");p.classList.add("bio-x-approved");try{sessionStorage.setItem("bio-x-ok","1");}catch{}document.dispatchEvent(new CustomEvent("bio-x-aprovado"));});
let planoAtivo=null;
const dados=JSON.parse(document.getElementById("bioDados").textContent),dialog=document.getElementById("bioPixDialog");
iniciarIdiomasBio(dados);
iniciarPixUI();
iniciarBoasVindasBio(dados);
document.addEventListener("click",ev=>{const el=ev.target.closest("[data-bio-pix]");if(!el)return;const botaoBase=dados.botoes.find(b=>b.id===el.dataset.bioPix);if(!botaoBase||pagamentoDoPlano(dados,botaoBase).provedor==='nxgate')return;const extras=(globalThis.__bioBumps||[]).map(id=>(dados.bumps||[]).find(b=>b.id===id)).filter(Boolean),botao={...botaoBase,titulo:[botaoBase.titulo,...extras.map(b=>b.titulo)].join(" + "),centavos:botaoBase.centavos+extras.reduce((n,b)=>n+b.centavos,0)};
  document.getElementById("bioPixTitulo").textContent=botao.titulo;document.getElementById("bioPixStatus").textContent="";document.getElementById("bioPixQR").replaceChildren();document.getElementById("bioPixCodigo").value="";
  planoAtivo=botao.id;try{const codigo=gerarPix({...dados.pix,centavos:botao.centavos});document.getElementById("bioPixCodigo").value=codigo;document.getElementById("bioPixValor").textContent=(botao.centavos/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});const qr=globalThis.qrcode(0,"M");qr.addData(codigo);qr.make();document.getElementById("bioPixQR").innerHTML=qr.createSvgTag({cellSize:4,margin:16,scalable:true});document.dispatchEvent(new CustomEvent('bio-pix-evento',{detail:{acao:'gerado',plano:botao.id}}));if(dados.teste)botaoAprovar(dialog,()=>{document.getElementById('bioPixStatus').textContent='Pagamento de teste aprovado.';document.dispatchEvent(new CustomEvent('bio-pago',{detail:{pedido:'teste-estatico',acesso:'teste'}}));});}
  catch(e){document.getElementById("bioPixStatus").textContent=e.message;}
  dialog.showModal();
});
document.getElementById("bioPixFechar").addEventListener("click",()=>dialog.close());
document.getElementById("bioPixCopiar").addEventListener("click",async()=>{const field=document.getElementById("bioPixCodigo"),status=document.getElementById("bioPixStatus");if(!field.value)return;try{await navigator.clipboard.writeText(field.value);status.textContent="Código copiado. Cole no aplicativo do seu banco.";document.dispatchEvent(new CustomEvent('bio-pix-evento',{detail:{acao:'copiado',plano:dialog.dataset.planoAtivo||planoAtivo}}));}catch{field.focus();field.select();status.textContent="Selecione e copie o código acima.";}});

iniciarCrescimentoBio(dados);
try{iniciarConversao(dados);}catch{}
iniciarPreCheckout(dados);
iniciarCheckoutInternacional(dados);
iniciarTransicaoBio(dados);
iniciarNxGateBio(dados);
iniciarEntrada(dados);
iniciarEntregavel(dados);
faixaTeste(dados);
// Recursos opcionais carregam só quando a página usa (menos JavaScript no primeiro acesso).
if(dados.upsell?.ativa||dados.downsell?.ativa)import("./bio-ofertas-pos-public.mjs").then(m=>m.iniciarOfertasPos(dados)).catch(()=>{});
if(dados.provaSocial?.ativa)import("./bio-prova-social-public.mjs?v=4.39.0").then(m=>m.iniciarProvaSocial(dados)).catch(()=>{});
if(dados.mimo?.ativo)import("./bio-mimo-public.mjs").then(m=>m.iniciarMimoBio(dados)).catch(()=>{});

// Vídeos de prévia: todos em loop, mudos e sempre em movimento. Um vigia retoma qualquer vídeo que o navegador pausar ou travar.
(()=>{const videos=[...document.querySelectorAll(".bio-post-midia video")].filter(v=>!v.closest(".bio-x"));if(!videos.length)return;
  const tocar=v=>{if(document.hidden)return;const p=v.play();if(p&&p.catch)p.catch(()=>{});};
  for(const v of videos){v.muted=true;v.defaultMuted=true;v.loop=true;v.autoplay=true;v.setAttribute("playsinline","");v.preload="auto";
    for(const ev of ["pause","stalled","waiting","suspend","ended"])v.addEventListener(ev,()=>setTimeout(()=>{if(v.paused||v.ended)tocar(v);},250));
    v.addEventListener("loadeddata",()=>tocar(v));v.addEventListener("canplay",()=>tocar(v));}
  setInterval(()=>{for(const v of videos)if(v.paused||v.ended||v.readyState<2)tocar(v);},1500);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)videos.forEach(tocar);});
  document.addEventListener("click",()=>videos.forEach(tocar),{once:true,passive:true});
  videos.forEach(tocar);
})();

// Abas "Postagens / Mídias": Mídias mostra só os vídeos das prévias.
document.addEventListener("click",e=>{const b=e.target.closest("[data-bio-aba]");if(!b)return;const nav=b.closest(".bio-abas"),feed=document.querySelector(".bio-feed-previas");nav?.querySelectorAll("[data-bio-aba]").forEach(x=>{const on=x===b;x.classList.toggle("on",on);x.setAttribute("aria-selected",String(on));});if(feed)feed.dataset.filtro=b.dataset.bioAba==="midias"&&feed.querySelector('[data-tipo="video"]')?"midias":"todas";});

// Prévias recebem a maioria dos toques: tocar numa prévia abre o plano principal (o rastreamento do toque continua).
document.addEventListener("click",e=>{if(e.target.closest(".bio-x"))return;if(!e.target.closest("[data-bio-previa]")||e.target.closest("a,button,summary,video[controls]"))return;const plano=document.querySelector(".bio-planos .bio-plano-link:not([disabled])");if(plano)setTimeout(()=>plano.click(),0);});
document.addEventListener("keydown",e=>{const alvo=e.target.closest('.bio-post-midia[role="button"]');if(alvo&&(e.key==="Enter"||e.key===" ")){e.preventDefault();alvo.click();}});
