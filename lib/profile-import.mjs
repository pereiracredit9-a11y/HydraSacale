import {prepararMetadadosVideo,opcoesMetadados} from "../public/js/video-metadata-options.mjs";
import {createHash} from "node:crypto";
import {promises as fs} from "node:fs";
import path from "node:path";
import {medir} from "./midia.mjs";
const falha=m=>Object.assign(Error(m),{status:400});
const texto=(v,max)=>String(v||"").trim().slice(0,max);
const chave=b=>createHash("sha256").update(texto(b.fonte,80).toLowerCase()+"/"+texto(b.origemId,180)+"/"+texto(b.tipo,20)).digest("hex");
export async function criarRascunhoImportado(e,b){
  const quantidade=Number(b.quantidade);if(!Number.isInteger(quantidade)||quantidade<1||quantidade>20)throw falha("Cada post deve ter de 1 a 20 mídias.");
  if(!texto(b.fonte,80)||!texto(b.origemId,180))throw falha("Informe o perfil de origem e a identificação do post.");
  const story=["story","destaque"].includes(b.tipo);if(story&&quantidade!==1)throw falha("Cada Story precisa de uma única mídia.");
  let hash=chave(b);const existente=(await e.itens.listar()).find(it=>it.importacao?.chave===hash);
  // repetir:true cria uma nova cópia mesmo se esse post já foi importado/publicado nesta conta (rascunhos incompletos continuam sendo reaproveitados).
  if(existente&&!(b.repetir===true&&existente.importacao.completo))return{id:existente.id,duplicado:!!existente.importacao.completo,agendado:!!(existente.zernio?.postId||["agendado","agendando","publicando","publicado"].includes(existente.status)||existente.quando&&!["rascunho","erro","falhou","cancelado"].includes(existente.status)),midias:existente.midias.length};
  if(existente)hash=createHash("sha256").update(hash+"/"+Date.now()+"/"+Math.random()).digest("hex");
  const item=await e.itens.criar({titulo:texto(b.titulo||b.legenda||b.origemId,100)});
  await e.itens.salvar({...item,origem:"importacao",story,legenda:{instagram:texto(b.legenda,22000),tiktok:texto(b.legenda,22000)},redes:{instagram:true,tiktok:false},primeiroComentario:texto(b.primeiroComentario,2200),importacao:{chave:hash,fonte:texto(b.fonte,80),origemId:texto(b.origemId,180),grupo:texto(b.grupo,100),dataOriginal:texto(b.data,60),quantidade,completo:false},quando:null,zernio:null});
  return{id:item.id,duplicado:false,midias:0};
}
export async function midiaImportadaLocal(e,id,indice,tipo,bytes,metadados={}){
  metadados=opcoesMetadados(metadados);
  const it=await e.itens.ler(id);if(!it?.importacao||it.importacao.completo||it.zernio?.postId)throw falha("Este rascunho não aceita novas mídias da importação.");
  const ext={"image/jpeg":"jpg","image/png":"png","video/mp4":"mp4","video/quicktime":"mov"}[tipo];
  if(!ext||!bytes.length||bytes.length>400*1024**2||!Number.isInteger(indice)||indice<0||indice>=it.importacao.quantidade||indice>it.midias.length)throw falha("Mídia ou ordem de importação inválida.");
  if(tipo.startsWith("video/"))bytes=Buffer.from(await(await prepararMetadadosVideo(new File([bytes],"video.mp4",{type:tipo}),metadados)).arrayBuffer());
  const arquivo=String(indice+1).padStart(2,"0")+"."+ext,file=path.join(e.itens.dir(id),arquivo);await fs.writeFile(file,bytes);it.midias[indice]={arquivo,...await medir(file),...(tipo.startsWith("video/")?{metadados}: {})};await e.itens.salvar(it);return{ok:true};
}
export async function finalizarImportacao(e,id,b={}){
  let it=await e.itens.ler(id);if(!it?.importacao)throw falha("Rascunho importado não encontrado.");if(it.importacao.completo)return{id,duplicado:true};if(it.zernio?.postId)throw falha("Este post já foi enviado ao provedor.");
  const cfg=await e.config?.()||{},origemUrl=cfg.linha==='instagram'?'instagram':cfg.linha==='ghl'?'ghl':'zernio';
  if(b.midias){if(!Array.isArray(b.midias)||b.midias.length!==it.importacao.quantidade)throw falha("O número de mídias mudou durante a importação.");it.midias=b.midias.map((m,i)=>{let u;try{u=new URL(m.url);}catch{}if(!u||u.protocol!=="https:"||u.username||u.password||!["image","video"].includes(m.tipo)||!Number.isSafeInteger(m.bytes)||m.bytes<1||m.bytes>400*1024**2)throw falha("Mídia remota inválida.");return{...(m.tipo==="video"?{metadados:opcoesMetadados(m.metadados)}:{}),arquivo:String(i+1).padStart(2,"0")+(m.tipo==="video"?".mp4":".jpg"),tipo:m.tipo,bytes:m.bytes,w:Number(m.w)||undefined,h:Number(m.h)||undefined,dur:Number(m.dur)||undefined,url:u.href,urlEm:new Date().toISOString(),urlDe:origemUrl,remota:true};});}
  if(it.midias.length!==it.importacao.quantidade)throw falha("Ainda faltam mídias neste post. Tente importar novamente.");
  it.importacao.completo=true;it.quando=null;it.zernio=null;it.status="rascunho";await e.itens.salvar(it);return{id,ok:true};
}
