// Página /r/: contagem regressiva, confirmação (sempre aprova) e ida para o destino salvo pelo dono.
export function iniciarRedirect({doc,janela}){
  const el=id=>doc.getElementById(id),raiz=el("redir"),caixa=raiz&&el("redirCaixa");
  if(!caixa)return;
  let resta=Math.max(3,Math.min(15,Number(raiz.dataset.espera)||5)),feito=false;
  el("redirNumero").textContent=String(resta);
  const tique=()=>{
    if(--resta>0){el("redirNumero").textContent=String(resta);janela.setTimeout(tique,1000);return;}
    el("redirEspera").hidden=true;el("redirCartao").hidden=false;
  };
  janela.setTimeout(tique,1000);
  caixa.addEventListener("click",()=>{
    if(feito)return;feito=true;
    caixa.setAttribute("aria-checked","true");el("redirStatus").textContent="Confirmado. Abrindo…";
    // A contagem do clique não pode atrasar nem impedir a ida.
    try{janela.fetch(janela.location.pathname,{method:"POST",headers:{"x-estudio":"1"},keepalive:true,credentials:"omit"}).catch(()=>{});}catch{}
    janela.setTimeout(()=>{const manual=el("redirManual");manual.hidden=false;janela.location.replace(manual.href);},800);
  });
}
if(typeof document!=="undefined")iniciarRedirect({doc:document,janela:window});
