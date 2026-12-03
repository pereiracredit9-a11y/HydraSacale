// Abas do perfil X; o modelo Privacy mantém seu filtro de vídeos.
export function selecionarAbaX(pagina, aba) {
  if(!['posts','respostas','reposts','midias'].includes(aba))return;
  const feed=pagina.querySelector('.bio-x-feed');if(!feed)return;
  feed.dataset.filtro=aba;
  for(const b of pagina.querySelectorAll('[data-bio-x-aba]')){
    const ativo=b.dataset.bioXAba===aba;
    b.classList.toggle('on',ativo);b.setAttribute('aria-selected',String(ativo));
  }
  for(const msg of feed.querySelectorAll('.bio-x-vazio'))msg.hidden=!msg.classList.contains('bio-x-vazio-'+aba);
}
export function iniciarAbasX(doc=document){
  doc.addEventListener('click',e=>{
    const b=e.target.closest?.('[data-bio-x-aba]');if(!b)return;
    const pagina=b.closest('.bio-x');if(pagina)selecionarAbaX(pagina,b.dataset.bioXAba);
  });
}
