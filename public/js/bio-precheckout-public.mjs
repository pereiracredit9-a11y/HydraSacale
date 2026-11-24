// Antes do Pix: cadeado de contato (opcional) e order bump (extras que somam ao pedido).
// O valor final é recalculado no servidor; aqui só escolhemos quais extras entram.
const brl=c=>(c/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
export function iniciarPreCheckout(d){
  const bumps=d.bumps||[],contato=d.contato||{},exige=contato.obrigatorio===true;
  globalThis.__bioBumps=[];
  if(!bumps.length&&!exige)return;
  const byId=id=>document.getElementById(id),dialog=byId("bioPre");if(!dialog)return;
  const chaveContato="bio-contato/"+d.slug;let alvo=null;
  const salvo=()=>{try{return sessionStorage.getItem(chaveContato)==="1";}catch{return false;}};
  const visitante=()=>{try{let v=sessionStorage.getItem("bio-visita/"+d.slug);if(!v){v=crypto.randomUUID();sessionStorage.setItem("bio-visita/"+d.slug,v);}return v;}catch{return crypto.randomUUID();}};
  const planoDe=el=>(d.botoes||[]).find(b=>b.id===el.dataset.bioPix);
  const marcados=()=>[...dialog.querySelectorAll("#bioPreLista input:checked")].map(i=>i.value);
  function total(){const p=planoDe(alvo)||{centavos:0},extra=marcados().reduce((n,id)=>n+((bumps.find(b=>b.id===id)||{}).centavos||0),0);byId("bioPreTotal").textContent=(extra||bumps.length)?"Total: "+brl((p.centavos||0)+extra):"";}
  function continuar(){const el=alvo;globalThis.__bioBumps=marcados();dialog.close();el.dataset.bioPassou="1";el.click();delete el.dataset.bioPassou;}
  function validar(){
    const nome=byId("bioPreNome").value.trim(),canal=byId("bioPreCanal").value,v=byId("bioPreContatoValor").value.trim(),limpo=canal==="whatsapp"?v.replace(/\D/g,""):v.replace(/^@/,"");
    if(nome.length<2)return "Informe seu nome.";
    if(canal==="whatsapp"?!/^\d{10,15}$/.test(limpo):!/^[a-zA-Z0-9_]{5,32}$/.test(limpo))return canal==="whatsapp"?"Informe o WhatsApp com DDD.":"Informe seu @usuário do Telegram.";
    if(!byId("bioPreConsent").checked)return "Autorize o contato para continuar.";
    return "";
  }
  document.addEventListener("click",ev=>{
    const el=ev.target.closest?.("[data-bio-pix]");if(!el||el.dataset.bioPassou)return;
    const precisaContato=exige&&!salvo(),precisaBump=bumps.length>0;
    if(!precisaContato&&!precisaBump){globalThis.__bioBumps=[];return;}
    ev.preventDefault();ev.stopImmediatePropagation();alvo=el;
    byId("bioPreContato").hidden=!precisaContato;byId("bioPreBumps").hidden=!precisaBump;byId("bioPreStatus").textContent="";
    for(const i of dialog.querySelectorAll("#bioPreLista input"))i.checked=false;
    byId("bioPreContinuar").textContent=precisaBump?"Continuar para o Pix":"Continuar";total();
    if(!dialog.open)dialog.showModal();
  },true);
  dialog.addEventListener("change",total);
  byId("bioPreForm").addEventListener("submit",async e=>{
    e.preventDefault();const status=byId("bioPreStatus"),btn=byId("bioPreContinuar"),precisaContato=!byId("bioPreContato").hidden;
    if(precisaContato){
      const erro=validar();if(erro){status.textContent=erro;return;}
      if(!d.preview&&!d.teste){
        btn.disabled=true;status.textContent="Salvando…";
        try{
          const r=await fetch("/api/bio-publica/"+encodeURIComponent(d.slug)+"/lead",{method:"POST",headers:{"Content-Type":"application/json","x-estudio":"1"},body:JSON.stringify({visitante:visitante(),nome:byId("bioPreNome").value,canal:byId("bioPreCanal").value,contato:byId("bioPreContatoValor").value,consentimento:true})}),j=await r.json();
          if(!r.ok)throw Error(j.erro||"Não consegui salvar seu contato.");
          try{sessionStorage.setItem(chaveContato,"1");}catch{}
        }catch(err){status.textContent=err.message;btn.disabled=false;return;}
        btn.disabled=false;
      }
    }
    continuar();
  });
}
