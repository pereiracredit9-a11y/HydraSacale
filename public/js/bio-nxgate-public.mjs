import {pagamentoDoPlano,planoDaCobranca,temGateway} from './bio-plan-payment.mjs';
import {gatewayPix,pedirCliente,colocarPixel} from './bio-cliente-public.mjs';
import {simularPedido,botaoAprovar} from './bio-teste-public.mjs';
export function iniciarNxGateBio(d){
 if(!temGateway(d))return;
 const byId=id=>document.getElementById(id),prefix='/api/bio-publica/'+encodeURIComponent(d.slug)+'/';
 let visitante;try{visitante=sessionStorage.getItem('bio-visita/'+d.slug);if(!visitante){visitante=crypto.randomUUID();sessionStorage.setItem('bio-visita/'+d.slug,visitante);}}catch{visitante=crypto.randomUUID();}
 let sequence=0,timer=null,active=null,resume=null;
 const sessions=new Map(),gerados=new Set(),pagosVistos=new Set();
 function stop(){sequence++;if(timer)clearTimeout(timer);timer=null;active=null;resume=null;const button=byId('bioGerarOferta');if(button)button.disabled=false;}
 const post=async(action,body)=>{const r=await fetch(prefix+action,{method:'POST',headers:{'Content-Type':'application/json','x-estudio':'1'},body:JSON.stringify(body)});const j=await r.json();if(!r.ok)throw Error(j.erro||'Não foi possível concluir a cobrança.');return j;};
 function qr(el,code){el.replaceChildren();if(!code)return;const q=globalThis.qrcode(0,'M');q.addData(code);q.make();el.innerHTML=q.createSvgTag({cellSize:4,margin:16,scalable:true});}
 function mostrar(j,oferta,status){
  if(!oferta)byId("bioPixDialog").dataset.pixPedido=j.pedido;
  if(j.codigo&&!gerados.has(j.pedido)){gerados.add(j.pedido);document.dispatchEvent(new CustomEvent('bio-pix-evento',{detail:{acao:'gerado',plano:oferta?'oferta':active?.plano||'oferta'}}));}
  if(j.status==='paid'&&!pagosVistos.has(j.pedido)){pagosVistos.add(j.pedido);document.dispatchEvent(new CustomEvent('bio-pago',{detail:{oferta,pedido:j.pedido,acesso:j.acesso}}));}
  if(j.liveView)colocarPixel(oferta?byId('bioOferta'):byId('bioPixDialog'),j.liveView);
  const valor=(j.centavos/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  if(oferta){byId('bioOfertaPreco').textContent='De '+(j.original/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+' por '+valor;byId('bioOfertaCodigo').value=j.codigo;qr(byId('bioOfertaQR'),j.codigo);byId('bioOfertaPagamento').hidden=false;}
  else{byId('bioPixTitulo').textContent=j.titulo;byId('bioPixValor').textContent=valor;byId('bioPixCodigo').value=j.codigo;qr(byId('bioPixQR'),j.codigo);}
  status.textContent=j.status==='paid'?'Pagamento confirmado. A entrega do acesso depende do criador.':j.ambiente==='sandbox'?'Sandbox: este Pix é de teste e não envolve dinheiro real.':j.codigo?'Pix pronto. Confira o recebedor e o valor no seu banco. Aguardando confirmação…':'O Pix está sendo preparado…';
 }
 async function abrir(plano,oferta=false){
  stop();const id=sequence,dialog=byId(oferta?'bioOferta':'bioPixDialog'),status=byId(oferta?'bioOfertaStatus':'bioPixStatus');
  dialog.dataset.planoAtivo=oferta?'oferta':plano;if(!dialog.open)dialog.showModal();
  if(d.preview){status.textContent='Prévia: nenhuma cobrança é criada. Publique após conectar e testar sua integração.';return;}
  if(d.teste){const j=simularPedido(d,{plano,oferta,bumps:oferta?[]:(globalThis.__bioBumps||[])});active={...j,oferta,plano};mostrar(j,oferta,status);status.textContent='Pix de teste: nada é cobrado. Toque em Aprovar para simular o pagamento.';botaoAprovar(oferta?byId('bioOfertaPagamento'):dialog,()=>{mostrar({...j,status:'paid'},oferta,status);status.textContent='Pagamento de teste aprovado.';});return;}
  const button=oferta?byId('bioGerarOferta'):null;if(button)button.disabled=true;
  if(!oferta){byId('bioPixCodigo').value='';byId('bioPixQR').replaceChildren();byId('bioPixValor').textContent='';}else byId('bioOfertaPagamento').hidden=true;
  status.textContent='Preparando seu Pix…';
  const extras=oferta?[]:(globalThis.__bioBumps||[]).slice().sort(),key=(oferta?'oferta':plano)+(extras.length?'+'+extras.join(','):''),storage='bio-pedido/'+d.slug+'/'+key;
  let request=sessions.get(key);
  if(!request){try{const saved=sessionStorage.getItem(storage);if(saved&&/^[0-9a-f-]{36}$/i.test(saved))request=saved;}catch{}request||=crypto.randomUUID();sessions.set(key,request);try{sessionStorage.setItem(storage,request);}catch{}}
  try{
   let cliente;if(gatewayPix(d,planoDaCobranca(d,oferta?{oferta:true}:{plano}))){cliente=await pedirCliente();if(!cliente){if(dialog.open)dialog.close();return;}if(sequence!==id)return;status.textContent='Preparando seu Pix…';}
   const j=await post(oferta?'oferta':'pagamento',{plano,oferta,requestId:request,visitante,...(extras.length?{bumps:extras}:{}),...(cliente?{cliente}:{})});
   if(sequence!==id||!dialog.open)return;active={...j,oferta,plano};mostrar(j,oferta,status);
   const started=Date.now();
   async function poll(){
    if(sequence!==id||!dialog.open||document.hidden||!active)return;
    try{const next=await post('pagamento-status',{pedido:j.pedido,acesso:j.acesso});if(sequence!==id||!dialog.open)return;mostrar(next,oferta,status);if(next.status==='paid'){resume=null;return;}}
    catch(e){if(sequence!==id)return;status.textContent=e.message+' A cobrança não será duplicada ao tentar novamente.';}
    if(Date.now()-started<15*60*1000)timer=setTimeout(poll,5000);else status.textContent='A confirmação ainda não chegou. Consulte o criador antes de pagar novamente.';
   }
   if(j.status!=='paid'){resume=poll;timer=setTimeout(poll,5000);}
  }catch(e){if(sequence===id)status.textContent=e.message;}
  finally{if(button&&sequence===id)button.disabled=false;}
 }
 document.addEventListener('click',e=>{const p=e.target.closest('[data-bio-pix]');if(p&&pagamentoDoPlano(d,d.botoes.find(b=>b.id===p.dataset.bioPix)).provedor==='nxgate'){e.preventDefault();abrir(p.dataset.bioPix);}if(e.target.closest('#bioGerarOferta')&&pagamentoDoPlano(d,planoDaCobranca(d,{oferta:true})).provedor==='nxgate')abrir(null,true);});
 for(const id of ['bioPixDialog','bioOferta']){const dialog=byId(id);dialog?.addEventListener('close',stop);dialog?.addEventListener('cancel',stop);}
 document.addEventListener('visibilitychange',()=>{if(timer)clearTimeout(timer);timer=null;if(!document.hidden&&active&&resume)resume();});
}
