export function segundosRestantesPix(inicio,agora=Date.now()){return Math.max(0,Math.min(60,Math.ceil((inicio+60000-agora)/1000)));}
export function iniciarPixUI(doc=document,{agora=()=>Date.now(),repetir=setInterval,cancelar=clearInterval}={}){
 const by=id=>doc.getElementById(id),dialog=by('bioPixDialog');if(!dialog)return;
 const inicios=new Map();let timer=null,codigoAtivo='',inicio=0,pago=false;
 const parar=()=>{if(timer!==null)cancelar(timer);timer=null;};
 function atualizar(){if(!codigoAtivo)return;const n=segundosRestantesPix(inicio,agora());by('bioPixTempo').textContent=pago?'✓':`00:${String(n).padStart(2,'0')}`;if(n===60)by('bioPixTempo').textContent='01:00';by('bioPixBarra').style.width=(pago?100:n/60*100)+'%';by('bioPixContador').dataset.estado=pago?'pago':n===0?'aguardando':'contando';if(pago)by('bioPixTempoAjuda').textContent='Pagamento confirmado.';else if(n===0)by('bioPixTempoAjuda').textContent='Seu Pix continua disponível. A confirmação pode levar alguns instantes.';if(pago||n===0)parar();}
 function iniciar(){const codigo=by('bioPixCodigo').value;if(!codigo)return;codigoAtivo=codigo;pago=false;const contato=doc.querySelector?.('[data-bio-presente-contato]');if(contato)contato.hidden=true;if(!inicios.has(codigo))inicios.set(codigo,agora());inicio=inicios.get(codigo);by('bioPixContador').hidden=false;by('bioPixTempoAjuda').textContent='Abra seu banco e pague com o código abaixo.';parar();atualizar();if(segundosRestantesPix(inicio,agora())>0)timer=repetir(atualizar,1000);}
 doc.addEventListener('bio-pix-evento',e=>{if(e.detail?.acao==='gerado'){by('bioPixCopiarRotulo').textContent='Copiar código Pix';delete by('bioPixCopiar').dataset.copiado;queueMicrotask(()=>{if(dialog.open)iniciar();});}if(e.detail?.acao==='copiado'&&dialog.open){by('bioPixCopiarRotulo').textContent='Código copiado';by('bioPixCopiar').dataset.copiado='true';}});
 doc.addEventListener('bio-pago',e=>{if(!dialog.open||e.detail?.pedido&&dialog.dataset.pixPedido&&e.detail.pedido!==dialog.dataset.pixPedido)return;pago=true;const contato=doc.querySelector?.('[data-bio-presente-contato]');if(contato)contato.hidden=false;atualizar();});
 dialog.addEventListener('close',parar);
 const Observer=doc.defaultView?.MutationObserver;if(Observer)new Observer(()=>{if(dialog.open){if(!codigoAtivo||codigoAtivo!==by('bioPixCodigo').value)iniciar();else if(!pago&&timer===null&&segundosRestantesPix(inicio,agora())>0)timer=repetir(atualizar,1000);}else parar();}).observe(dialog,{attributes:true,attributeFilter:['open']});
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)parar();else if(dialog.open){atualizar();if(!pago&&segundosRestantesPix(inicio,agora())>0&&timer===null)timer=repetir(atualizar,1000);}});
}

// --- Peças compartilhadas do checkout Pix (modal do plano) ---
// Contagem "mm:ss" para qualquer duração informada.
export function formatarContagem(segundos){
 const s=Math.max(0,Math.floor(Number(segundos)||0));
 return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
}
export function segundosAte(quando,agora=Date.now()){
 const t=Number(quando);
 if(!Number.isFinite(t)||t<=0)return 0;
 return Math.max(0,Math.ceil((t-agora)/1000));
}
// Só devolve validade quando o gateway informou. Sem esse dado, a página não inventa prazo.
export function expiraEmPix(dados={},agora=Date.now()){
 const bruto=[dados.expiraEm,dados.expira,dados.expiration,dados.expiresAt,dados.expires_at,dados.expiresIn,dados.expires_in,dados.qrExpiraEm,dados.pixExpiraEm].find(v=>v!==null&&v!==undefined&&v!=='');
 if(bruto===null||bruto===undefined)return 0;
 if(typeof bruto==='number'&&Number.isFinite(bruto)){
  if(bruto<=0)return 0;
  return bruto<1e12?agora+bruto*1000:bruto;
 }
 const texto=String(bruto).trim();
 if(/^\d+$/.test(texto)){const n=Number(texto);return n<=0?0:n<1e12?agora+n*1000:n;}
 const quando=Date.parse(texto);
 return Number.isFinite(quando)?quando:0;
}
// Desenha o QR em SVG. A biblioteca gera só marcações; recusamos qualquer tag ativa.
export function desenharQrPix(alvo,codigo,{doc=globalThis.document,lib=globalThis.qrcode}={}){
 if(!alvo||!codigo)return false;
 try{
  if(typeof lib!=='function')return false;
  const qr=lib(0,'M');qr.addData(String(codigo));qr.make();
  const svg=qr.createSvgTag({cellSize:6,margin:8,scalable:true});
  if(!/^<svg[\s>]/i.test(svg)||/on\w+\s*=|javascript:|<script/i.test(svg))return false;
  const documento=doc||globalThis.document;
  const Parser=documento?.defaultView?.DOMParser||globalThis.DOMParser;
  if(Parser){
   const novo=new Parser().parseFromString(svg,'image/svg+xml').documentElement;
   if(!novo||String(novo.nodeName).toLowerCase()!=='svg')return false;
   alvo.replaceChildren(documento.importNode?documento.importNode(novo,true):novo);
   return true;
  }
  alvo.innerHTML=svg;
  return true;
 }catch{return false;}
}
// Copia para a área de transferência; devolve false quando o navegador bloqueia.
export async function copiarTexto(texto,{win=globalThis.window}={}){
 const valor=String(texto||'');
 if(!valor)return false;
 try{await win.navigator.clipboard.writeText(valor);return true;}catch{return false;}
}
