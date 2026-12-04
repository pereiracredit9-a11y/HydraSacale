import {moedaCheckout,precoCheckout} from './bio-checkout-view.mjs';
export function iniciarCheckoutInternacional(d,{doc=document,win=window,navegar=url=>win.location.assign(url)}={}){
 const dialog=doc.getElementById('bioCheckoutInternacional');if(!dialog)return;
 const by=id=>doc.getElementById(id);let destino='';
 const fechar=()=>dialog.close();for(const b of dialog.querySelectorAll('[data-bio-checkout-fechar]'))b.addEventListener('click',fechar);
 dialog.addEventListener('click',e=>{if(e.target===dialog)fechar();});
 doc.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button>0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  const link=e.target.closest?.('a[data-bio-alvo][href]');if(!link)return;
  const plano=(d.botoes||[]).find(b=>b.id===link.dataset.bioAlvo&&b.tipo==='link'&&moedaCheckout(b.moeda)!=='BRL');if(!plano)return;
  let url;try{url=new URL(link.href);if(url.protocol!=='https:'||url.username||url.password)return;}catch{return;}
  e.preventDefault();e.stopImmediatePropagation();destino=url.href;
  const valor=precoCheckout(plano.centavos,plano.moeda);
  by('bioCheckoutValor').textContent=valor;by('bioCheckoutMoeda').textContent=plano.moeda;
  by('bioCheckoutPlano').textContent=plano.titulo;by('bioCheckoutMobilePlano').textContent=plano.titulo;by('bioCheckoutBeneficios').textContent=plano.subtitulo||'Acesso ao conteúdo do plano';
  by('bioCheckoutPreco').textContent=valor;by('bioCheckoutTotal').textContent=valor;by('bioCheckoutMobileTotal').textContent=valor;
  by('bioCheckoutGateway').textContent=url.hostname;by('bioCheckoutContinuar').href=destino;
  by('bioCheckoutAviso').textContent=d.preview||d.teste?'Prévia: o pagamento não será aberto.':'';
  if(!dialog.open)dialog.showModal();
 },true);
 by('bioCheckoutContinuar').addEventListener('click',e=>{e.preventDefault();if(!destino)return;if(d.preview||d.teste){by('bioCheckoutAviso').textContent='Prévia: o pagamento não foi aberto.';return;}fechar();navegar(destino);});
}
