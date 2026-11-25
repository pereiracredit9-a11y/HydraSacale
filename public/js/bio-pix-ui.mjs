export function segundosRestantesPix(inicio,agora=Date.now()){return Math.max(0,Math.min(60,Math.ceil((inicio+60000-agora)/1000)));}
export function iniciarPixUI(doc=document,{agora=()=>Date.now(),repetir=setInterval,cancelar=clearInterval}={}){
 const by=id=>doc.getElementById(id),dialog=by('bioPixDialog');if(!dialog)return;
 const inicios=new Map();let timer=null,codigoAtivo='',inicio=0,pago=false;
 const parar=()=>{if(timer!==null)cancelar(timer);timer=null;};
 function atualizar(){if(!codigoAtivo)return;const n=segundosRestantesPix(inicio,agora());by('bioPixTempo').textContent=pago?'✓':`00:${String(n).padStart(2,'0')}`;if(n===60)by('bioPixTempo').textContent='01:00';by('bioPixBarra').style.width=(pago?100:n/60*100)+'%';by('bioPixContador').dataset.estado=pago?'pago':n===0?'aguardando':'contando';if(pago)by('bioPixTempoAjuda').textContent='Pagamento confirmado.';else if(n===0)by('bioPixTempoAjuda').textContent='Seu Pix continua disponível. A confirmação pode levar alguns instantes.';if(pago||n===0)parar();}
 function iniciar(){const codigo=by('bioPixCodigo').value;if(!codigo)return;codigoAtivo=codigo;pago=false;if(!inicios.has(codigo))inicios.set(codigo,agora());inicio=inicios.get(codigo);by('bioPixContador').hidden=false;by('bioPixTempoAjuda').textContent='Abra seu banco e pague com o código abaixo.';parar();atualizar();if(segundosRestantesPix(inicio,agora())>0)timer=repetir(atualizar,1000);}
 doc.addEventListener('bio-pix-evento',e=>{if(e.detail?.acao==='gerado'){by('bioPixCopiarRotulo').textContent='Copiar código Pix';delete by('bioPixCopiar').dataset.copiado;queueMicrotask(()=>{if(dialog.open)iniciar();});}if(e.detail?.acao==='copiado'&&dialog.open){by('bioPixCopiarRotulo').textContent='Código copiado';by('bioPixCopiar').dataset.copiado='true';}});
 doc.addEventListener('bio-pago',e=>{if(!dialog.open||e.detail?.pedido&&dialog.dataset.pixPedido&&e.detail.pedido!==dialog.dataset.pixPedido)return;pago=true;atualizar();});
 dialog.addEventListener('close',parar);
 const Observer=doc.defaultView?.MutationObserver;if(Observer)new Observer(()=>{if(dialog.open){if(!codigoAtivo||codigoAtivo!==by('bioPixCodigo').value)iniciar();else if(!pago&&timer===null&&segundosRestantesPix(inicio,agora())>0)timer=repetir(atualizar,1000);}else parar();}).observe(dialog,{attributes:true,attributeFilter:['open']});
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)parar();else if(dialog.open){atualizar();if(!pago&&segundosRestantesPix(inicio,agora())>0&&timer===null)timer=repetir(atualizar,1000);}});
}
