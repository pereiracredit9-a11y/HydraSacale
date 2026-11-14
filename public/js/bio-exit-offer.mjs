// Uma apresentação automática por visita, sem modificar histórico ou bloquear saída.
export function instalarOfertaSaida({slug,ativa,preview,abrir,permitir=()=>true,doc=document,win=window,agora=()=>Date.now()}){
  const chave='bio-oferta/'+slug;let mostrada=false,explorou=false;const inicio=agora();
  try{mostrada=win.sessionStorage.getItem(chave)==='1';}catch{}
  function registrar(){mostrada=true;try{win.sessionStorage.setItem(chave,'1');}catch{}}
  function tentar(){if(!ativa||preview||mostrada||agora()-inicio<10000||!permitir())return false;abrir();registrar();return true;}
  if(ativa&&!preview){
    doc.addEventListener('mouseout',e=>{if(win.innerWidth>640&&e.clientY<=0&&!e.relatedTarget)tentar();});
    win.addEventListener('scroll',()=>{if(win.innerWidth>640)return;if(win.scrollY>Math.max(160,win.innerHeight*.4))explorou=true;if(explorou&&win.scrollY<60)tentar();},{passive:true});
  }
  return {registrar,tentar};
}
