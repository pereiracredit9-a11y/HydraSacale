// Página /r/: idioma, contagem com verificação automática (sempre aprova) e ida para o destino salvo pelo dono.
import {IDIOMAS,FIXOS,idiomaDe,textosDe,aguardeTexto} from "./redir-idiomas.mjs?v=2";
const CHAVE="hydra-redir-idioma";
export function iniciarRedirect({doc,janela}){
  const el=id=>doc.getElementById(id),raiz=el("redir");
  if(!raiz?.dataset.espera)return;
  let proprios;try{proprios=JSON.parse(raiz.dataset.textos);}catch{}
  const textos=textosDe(proprios);
  let resta=Math.max(3,Math.min(15,Number(raiz.dataset.espera)||5)),aprovado=false,contado=false,idioma;
  const escrever=()=>{
    const t=textos[idioma];
    el("redirStatus").textContent=aprovado?t.verificado:t.verificando;el("redirTexto").textContent=aguardeTexto(t.aguarde,resta);
    el("redirManual").textContent=t.botao;el("redirSelo").textContent=FIXOS[idioma].selo;
    doc.documentElement.lang=idioma==="pt"?"pt-BR":idioma;
    for(const i of IDIOMAS)el("redirIdioma-"+i).setAttribute("aria-pressed",String(i===idioma));
  };
  // Armazenamento pode estar bloqueado (navegação privada, navegador de app).
  let salvo;try{salvo=janela.localStorage.getItem(CHAVE);}catch{}
  idioma=IDIOMAS.includes(salvo)?salvo:idiomaDe(janela.navigator.language||janela.navigator.languages?.[0]);
  for(const i of IDIOMAS)el("redirIdioma-"+i).addEventListener("click",()=>{idioma=i;try{janela.localStorage.setItem(CHAVE,i);}catch{}escrever();});
  // A contagem do clique não pode atrasar nem impedir a ida.
  const contar=()=>{
    if(contado)return;contado=true;
    try{janela.fetch(janela.location.pathname,{method:"POST",headers:{"x-estudio":"1"},keepalive:true,credentials:"omit"}).catch(()=>{});}catch{}
  };
  el("redirManual").addEventListener("click",contar);
  el("redirNumero").textContent=String(resta);escrever();
  const tique=()=>{
    if(--resta>0){el("redirNumero").textContent=String(resta);el("redirTexto").textContent=aguardeTexto(textos[idioma].aguarde,resta);janela.setTimeout(tique,1000);return;}
    aprovado=true;raiz.setAttribute("data-estado","ok");el("redirStatus").textContent=textos[idioma].verificado;contar();
    janela.setTimeout(()=>janela.location.replace(el("redirManual").href),900);
  };
  janela.setTimeout(tique,1000);
}
if(typeof document!=="undefined")iniciarRedirect({doc:document,janela:window});
