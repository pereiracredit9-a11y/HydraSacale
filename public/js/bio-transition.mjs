// Transição informada e igual para qualquer visitante; não detecta bots ou revisores.
export function destinoTransicao(valor){
  try{const u=new URL(valor);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
export function iniciarTransicaoBio(d,{doc=document,win=window,navegar=url=>win.location.assign(url)}={}){
  const dialog=doc.getElementById('bioTransicao');
  if(!d.transicao?.ativa||!dialog)return;
  const link=doc.getElementById('bioTransicaoIr'),cancelar=doc.getElementById('bioTransicaoCancelar');
  const destino=doc.getElementById('bioTransicaoDestino'),status=doc.getElementById('bioTransicaoStatus');
  let timer=null,pendente=null,restante=0;
  function limpar(){if(timer!==null)win.clearInterval(timer);timer=null;pendente=null;}
  function mostrarTempo(){status.textContent=(d.preview||d.teste)?'Prévia: nenhum checkout será aberto automaticamente.':restante>0?`Continuando em ${restante} segundo${restante===1?'':'s'}. Você pode ir agora ou cancelar.`:'Seu checkout está pronto.';}
  function continuar(){const url=pendente;if(!url)return;limpar();dialog.close();if(!(d.preview||d.teste))navegar(url);else status.textContent='Prévia: o checkout não foi aberto.';}
  cancelar.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',limpar);
  dialog.addEventListener('cancel',limpar);
  link.addEventListener('click',e=>{e.preventDefault();continuar();});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden&&dialog.open)dialog.close();});
  doc.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button>0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    const alvo=e.target.closest('a[data-bio-alvo][href]');
    if(!alvo)return;
    const url=destinoTransicao(alvo.href);if(!url)return;
    e.preventDefault();limpar();pendente=url;
    restante=Math.max(0,Math.min(15,Number(d.transicao.segundos)||0));
    link.href=url;destino.textContent=url;mostrarTempo();
    if(!dialog.open)dialog.showModal();
    if((d.preview||d.teste))return;
    if(restante===0){continuar();return;}
    timer=win.setInterval(()=>{restante--;mostrarTempo();if(restante<=0)continuar();},1000);
  });
}
