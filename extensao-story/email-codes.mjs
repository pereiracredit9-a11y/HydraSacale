import {consultarCaixas,juntarCodigos,vCodigos,escapar} from './email-codes-core.mjs';
const $=id=>document.getElementById(id);
let codigos=[],caixas=[],ocupado=false,pausado=false,timer,geracao=0;
function pintar(){
 const filtro=$('filtro').value;
 const emails=[...new Set([...caixas.map(c=>c.email),...codigos.map(c=>c.email)])].sort();
 $('filtro').innerHTML='<option value="">Todas as caixas</option>'+emails.map(e=>'<option value="'+escapar(e)+'">'+escapar(e)+'</option>').join('');
 $('filtro').value=emails.includes(filtro)?filtro:'';
 $('codigos').innerHTML=vCodigos(codigos,$('filtro').value);
 $('resumo').textContent=new Set(caixas.map(c=>c.email)).size+' caixa(s) identificada(s) · '+codigos.length+' código(s)';
}
async function atualizar(abrirMenu=false){
 if(ocupado)return;ocupado=true;$('atualizar').disabled=true;
 const g=geracao;
 try{
  const r=await consultarCaixas(chrome,{abrirMenu});if(g!==geracao)return;
  const antes=codigos.length;caixas=r.caixas;codigos=juntarCodigos(codigos,caixas);
  $('avisos').textContent=r.avisos.join(' ');
  if(codigos.length>antes)$('status').textContent=(codigos.length-antes)+' novo(s) código(s) encontrado(s).';
  pintar();
 }catch(e){if(g===geracao){codigos=[];caixas=[];pintar();$('status').textContent=e.message;}}
 finally{ocupado=false;$('atualizar').disabled=false;}
}
$('atualizar').addEventListener('click',()=>atualizar(true));
$('filtro').addEventListener('change',pintar);
$('pausar').addEventListener('click',()=>{pausado=!pausado;if(pausado)geracao++;$('pausar').textContent=pausado?'Retomar leitura':'Pausar leitura';$('monitor').textContent=pausado?'Leitura pausada':'Leitura ativa';if(!pausado)atualizar();});
$('limpar').addEventListener('click',()=>{geracao++;codigos=[];pintar();$('status').textContent='Histórico limpo. Mensagens ainda abertas podem aparecer na próxima leitura.';});
document.querySelectorAll('[data-provedor]').forEach(b=>b.addEventListener('click',()=>chrome.tabs.create({url:chrome.runtime.getURL('email-access.html')+'?provedor='+b.dataset.provedor})));
$('codigos').addEventListener('click',async e=>{
 const b=e.target.closest('[data-copiar],[data-caixa]');if(!b)return;
 const c=codigos[Number(b.dataset.copiar??b.dataset.caixa)];if(!c)return;
 try{
  if(b.hasAttribute('data-copiar')){await navigator.clipboard.writeText(c.codigo);$('status').textContent='Código de '+c.email+' copiado.';}
  else{const tab=await chrome.tabs.get(c.tabId);const u=new URL(tab.url);if(!['https://mail.google.com','https://outlook.live.com'].includes(u.origin))throw Error();await chrome.tabs.update(c.tabId,{active:true});if(tab.windowId!=null)await chrome.windows.update(tab.windowId,{focused:true});}
 }catch{$('status').textContent=b.hasAttribute('data-copiar')?'Não consegui copiar. Selecione o código e copie manualmente.':'Esta caixa foi fechada ou mudou de endereço. Abra seu e-mail e atualize a central.';}
});
function agendar(){timer=setTimeout(async()=>{if(!pausado)await atualizar();else pintar();agendar();},10000);}
chrome.permissions.onRemoved.addListener(p=>{const origins=p.origins||[];if(origins.some(o=>/mail.google.com|outlook.live.com/.test(o))){geracao++;codigos=[];caixas=[];pintar();$('status').textContent='Permissão removida. Histórico apagado.';}});
window.addEventListener('pagehide',()=>{clearTimeout(timer);geracao++;codigos=[];caixas=[];});
pintar();atualizar(true);agendar();
