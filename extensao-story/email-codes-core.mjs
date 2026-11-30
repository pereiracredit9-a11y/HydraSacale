import './email-reader.js';
export const ORIGENS_CAIXAS={gmail:'https://mail.google.com/*',outlook:'https://outlook.live.com/*'};
export async function consultarCaixas(api=chrome,{abrirMenu=false}={}){
 const licenca=await api.runtime.sendMessage({tipo:'ESTUDIO_LICENCA_STATUS'});
 if(!licenca?.liberado)throw Error('Ative sua licença do Companion para ler os códigos.');
 const caixas=[],avisos=[];
 for(const [provedor,origin] of Object.entries(ORIGENS_CAIXAS)){
  if(!await api.permissions.contains({origins:[origin]})){avisos.push(provedor+': permita o acesso para ler esta caixa.');continue;}
  for(const tab of await api.tabs.query({url:[origin]})){
   try{
    let frames;const cmd={func:globalThis.EstudioEmailReader.lerCaixaInstagram,args:[{abrirMenu,lerCodigos:true}]};
    try{frames=await api.scripting.executeScript({...cmd,target:{tabId:tab.id,allFrames:true}});}catch{frames=await api.scripting.executeScript({...cmd,target:{tabId:tab.id}});}
    let achou=false;
    for(const {result:r} of frames){if(!r?.email)continue;achou=true;caixas.push({...r,tabId:tab.id});}
    if(!achou)avisos.push(provedor+': abra o avatar da conta na caixa de entrada e clique em Atualizar agora.');
   }catch{avisos.push(provedor+': não consegui ler uma aba. Confira o acesso da extensão e recarregue a caixa.');}
  }
 }
 return {caixas,avisos:[...new Set(avisos)]};
}
export function juntarCodigos(anteriores,caixas,agora=Date.now()){
 const saida=anteriores.filter(c=>agora-c.detectadoEm<3600000).map(c=>({...c}));
 for(const caixa of caixas)for(const c of caixa.codigos||[]){
  if(c.email!==caixa.email||!/^\d{4,8}$/.test(c.codigo))continue;
  const recebidoEm=Number.isFinite(c.recebidoEm)&&c.recebidoEm>0?c.recebidoEm:null;
  if(recebidoEm&&(recebidoEm>agora+60000||agora-recebidoEm>86400000))continue;
  const old=saida.find(x=>x.email===c.email&&x.codigo===c.codigo&&(!x.recebidoEm||!recebidoEm||x.recebidoEm===recebidoEm));
  if(old){if(!old.recebidoEm&&recebidoEm)old.recebidoEm=recebidoEm;old.tabId=caixa.tabId;continue;}
  saida.push({email:c.email,provedor:caixa.provedor,codigo:c.codigo,tipo:c.tipo||'Confirmação',recebidoEm,detectadoEm:agora,tabId:caixa.tabId});
 }
 return saida.sort((a,b)=>(b.recebidoEm||b.detectadoEm)-(a.recebidoEm||a.detectadoEm)).slice(0,100);
}
export function tempoCodigo(c,agora=Date.now()){
 const segundos=Math.max(0,Math.floor((agora-(c.recebidoEm||c.detectadoEm))/1000));
 const tempo=segundos<60?segundos+' s':segundos<3600?Math.floor(segundos/60)+' min':Math.floor(segundos/3600)+' h';
 return (c.recebidoEm?'Recebido há ':'Detectado há ')+tempo+(c.recebidoEm?'':' · horário de chegada indisponível');
}
export const escapar=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function vCodigos(codigos,filtro='',agora=Date.now()){
 return codigos.map((c,i)=>({...c,i})).filter(c=>!filtro||c.email===filtro).map(c=>'<article class="codigo"><div class="origem"><span class="avatar '+escapar(c.provedor)+'">'+(c.provedor==='gmail'?'G':'O')+'</span><div><b>'+escapar(c.email)+'</b><small>Instagram · '+escapar(c.tipo)+'</small></div></div><div class="numero"><code>'+escapar(c.codigo)+'</code><button type="button" data-copiar="'+c.i+'" aria-label="Copiar código de '+escapar(c.email)+'">Copiar código</button></div><p>'+escapar(tempoCodigo(c,agora))+'</p><button type="button" class="link" data-caixa="'+c.i+'">Abrir caixa de origem ↗</button></article>').join('')||'<div class="vazio"><b>Aguardando seus códigos.</b><p>Deixe suas caixas abertas. Os códigos identificados nas mensagens carregadas aparecem aqui.</p></div>';
}
