// Uma apresentação automática por visita, sem modificar histórico ou bloquear saída.
// Quando a camada de conversão (public/js/bio-conversao.mjs) assume a saída, esta oferta
// automática fica desligada para não abrir dois popups na mesma tentativa.
export function instalarOfertaSaida({slug,ativa,preview,abrir,gatilho="saida",atrasoSeg=60,permitir=()=>true,doc=document,win=window,agora=()=>Date.now()}){
  const chave='bio-oferta/'+slug;let mostrada=false,explorou=false;const inicio=agora();
  const sobControle=()=>win?.__bioConversaoAtiva===true;
  try{mostrada=win.sessionStorage.getItem(chave)==='1';}catch{}
  function registrar(){mostrada=true;try{win.sessionStorage.setItem(chave,'1');}catch{}}
  function tentar(){if(sobControle()||!ativa||preview||mostrada||agora()-inicio<10000||!permitir())return false;abrir();registrar();return true;}
  // Por tempo: abre depois de N segundos; se houver outro popup aberto, tenta de novo a cada 5 s.
  function porTempo(tentativas=0){if(sobControle()||mostrada||tentativas>60)return;if(!permitir())return void win.setTimeout(()=>porTempo(tentativas+1),5000);abrir();registrar();}
  if(ativa&&!preview&&(gatilho==='tempo'||gatilho==='ambos'))win.setTimeout(()=>porTempo(),Math.max(5,Number(atrasoSeg)||60)*1000);
  if(ativa&&!preview&&gatilho!=='tempo'){
    doc.addEventListener('mouseout',e=>{if(win.innerWidth>640&&e.clientY<=0&&!e.relatedTarget)tentar();});
    win.addEventListener('scroll',()=>{if(win.innerWidth>640)return;if(win.scrollY>Math.max(160,win.innerHeight*.4))explorou=true;if(explorou&&win.scrollY<60)tentar();},{passive:true});
  }
  return {registrar,tentar};
}
