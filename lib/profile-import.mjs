import {prepararMetadadosVideo,opcoesMetadados} from "../public/js/video-metadata-options.mjs";
import {createHash} from "node:crypto";
import {promises as fs} from "node:fs";
import path from "node:path";
import {medir} from "./midia.mjs";
import {agoraNoFuso,somaMinutos} from "../public/js/agenda.mjs";
import {postPerdido} from "./estudio.mjs";
import {reporPerdido,guardarAtrasados} from './campaign-repor.mjs';
import {normalizarForca} from './variacao-midia.mjs';
const falha=m=>Object.assign(Error(m),{status:400});
const texto=(v,max)=>String(v||"").trim().slice(0,max);
const chave=b=>createHash("sha256").update(texto(b.fonte,80).toLowerCase()+"/"+texto(b.origemId,180)+"/"+texto(b.tipo,20)).digest("hex");
export async function criarRascunhoImportado(e,b){
  const quantidade=Number(b.quantidade);if(!Number.isInteger(quantidade)||quantidade<1||quantidade>20)throw falha("Cada post deve ter de 1 a 20 mídias.");
  if(!texto(b.fonte,80)||!texto(b.origemId,180))throw falha("Informe o perfil de origem e a identificação do post.");
  const story=["story","destaque"].includes(b.tipo);if(story&&quantidade!==1)throw falha("Cada Story precisa de uma única mídia.");
  // Reel de teste: só vídeo único no feed. A graduação decide se o Instagram pode mostrar o teste aos seguidores.
  const trial=b?.instagram?.trial===true,graduacao=["MANUAL","SS_PERFORMANCE"].includes(b?.instagram?.graduationStrategy)?b.instagram.graduationStrategy:"MANUAL";
  if(trial&&(story||!["reels","reel","video"].includes(texto(b.tipo,20).toLowerCase())))throw falha("Reel de teste aceita somente um vídeo no feed, fora dos Stories.");
  // Variação por conta: cada destino recebe uma versão própria do arquivo. A semente vem do painel
  // (destino + post) para a mesma conta reaproveitar sempre a mesma versão.
  const forca=normalizarForca(b.variacao),semente=texto(b.variacaoSemente,160);
  let hash=chave(b);const existente=(await e.itens.listar()).find(it=>it.importacao?.chave===hash);
  // repetir:true cria uma nova cópia mesmo se esse post já foi importado/publicado nesta conta (rascunhos incompletos continuam sendo reaproveitados).
  if(existente&&!(b.repetir===true&&existente.importacao.completo))return{id:existente.id,duplicado:!!existente.importacao.completo,agendado:!!(existente.zernio?.postId||["agendado","agendando","publicando","publicado"].includes(existente.status)||existente.quando&&!["rascunho","erro","falhou","cancelado"].includes(existente.status)),midias:existente.midias.length};
  if(existente)hash=createHash("sha256").update(hash+"/"+Date.now()+"/"+Math.random()).digest("hex");
  const item=await e.itens.criar({titulo:texto(b.titulo||b.legenda||b.origemId,100)});
  await e.itens.salvar({...item,origem:"importacao",story,legenda:{instagram:texto(b.legenda,22000),tiktok:texto(b.legenda,22000)},redes:{instagram:true,tiktok:false},primeiroComentario:texto(b.primeiroComentario,2200),...(trial?{instagram:{trial:true,graduationStrategy:graduacao}}:{}),importacao:{chave:hash,fonte:texto(b.fonte,80),origemId:texto(b.origemId,180),grupo:texto(b.grupo,100),dataOriginal:texto(b.data,60),quantidade,completo:false,...(forca!=="nenhuma"?{variacao:{forca,semente:semente||hash}}:{})},quando:null,zernio:null});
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
// Agenda várias publicações importadas numa única requisição: a conta é aberta e gravada uma vez por lote,
// em vez de 5 a 6 vezes por post. Cada post continua idempotente pela chave do rascunho; o que falhar ou não
// couber no prazo volta como "pendente"/"erro" e o painel refaz pelo caminho de um post por vez.
// Cancela nesta conta tudo o que uma campanha (fonte) ainda não publicou: tira da agenda da linha e manda para a lixeira.
// O que já saiu fica no ar e é só contado. Respeita o prazo da função: o painel chama de novo enquanto houver "pendentes".
// Forçar a campanha nesta conta: liga/desliga a nova tentativa automática (forcarFalhas) e, com agora=true,
// publica de novo os posts da fonte que estão com erro (lotes curtos; o painel repete enquanto houver pendentes).
export async function forcarFonteImportada(e,b,{salvarParcial=async()=>{},prazoMs=35000,agora=Date.now}={}){
  const fonte=texto(b?.fonte,80).toLowerCase();if(!fonte)throw falha("Informe a campanha.");
  const r={ligado:null,forcados:0,erros:[],pendentes:0,comErro:0,atrasados:0,publicando:0,perdidos:0,jaSaiu:0,repostos:0,semRepor:null,segurados:0};
  if(typeof b?.compensar==="boolean"){const cfg=await e.config();await e.gravarConfig({...cfg,compensarPerdidos:b.compensar});await salvarParcial();}
  if(typeof b?.ligar==="boolean"){const cfg=await e.config();await e.gravarConfig({...cfg,forcarFalhas:b.ligar});r.ligado=b.ligar;await salvarParcial();}
  if(b?.agora===true){
    // Além dos que deram erro: os que continuam "agendado" 10 min depois do horário nunca foram enviados (seguro mandar já).
    // "publicando" não é repetido (o Instagram pode estar processando o vídeo); só é contado para o aviso.
    // Primeiro confere o status real de cada post (uma execução cortada por tempo pode ter deixado "publicando" desatualizado).
    if(typeof e.sincronizar==="function"){try{await e.sincronizar({prazo:agora()+15000});await salvarParcial();}catch{}}
    const cfg=await e.config(),limite=somaMinutos(agoraNoFuso(cfg.fuso||"America/Sao_Paulo"),-10),daFonte=(await e.itens.listar()).filter(it=>String(it.importacao?.fonte||"").toLowerCase()===fonte);
    r.publicando=daFonte.filter(it=>it.status==="publicando").length;
    // "perdidos": sumiram da fila do Instagram e voltaram para "pronto" com o aviso de apagado. Passam pela conferência
    // no perfil antes (se já saiu post naquele horário, só marca publicado e não duplica).
    const perdido=it=>postPerdido(it,somaMinutos(limite,-24*60),limite);
    const falhos=daFonte.filter(it=>it.status==="erro"||(it.status==="agendado"&&it.quando&&it.quando<=limite)||perdido(it));
    r.comErro=falhos.filter(it=>it.status==="erro").length;r.perdidos=falhos.filter(perdido).length;r.atrasados=falhos.length-r.comErro-r.perdidos;
    // Regra do dono: UM post por vez em cada conta, o do horário mais recente. Nunca solta a fila atrasada em rajada.
    const saindo=daFonte.some(it=>["publicando","agendado"].includes(it.status)&&it.quando>somaMinutos(limite,-20)&&it.quando<=somaMinutos(limite,20)&&!falhos.includes(it));
    const recente=agora()-(cfg.forcadoEm?.[fonte]||0)<20*60000;
    const it=[...falhos].sort((a,b)=>String(b.quando||"").localeCompare(String(a.quando||"")))[0];
    if(it&&b.auto!==true&&!saindo&&!recente){
      try{
        if(perdido(it)&&typeof e.republicarPerdido==="function"&&(await e.republicarPerdido(it.id)).jaSaiu)r.jaSaiu++;
        else{if(!perdido(it)||typeof e.republicarPerdido!=="function")await e.agendar(it.id,{agora:true});r.forcados=1;const atual=await e.config();await e.gravarConfig({...atual,forcadoEm:{...atual.forcadoEm,[fonte]:agora()}});}
        await salvarParcial();
        if(r.forcados&&it.quando)r.segurados=await guardarAtrasados(e,fonte,it.quando,{agora,salvarParcial});
      }catch(x){r.erros.push({id:it.id,erro:String(x.message||x).slice(0,200)});}
    }
    if(saindo||recente){if(it&&b.auto!==true)r.semRepor="aguardar";}
    // O que não foi mesmo forçando: com a chave ligada, outro post da fila entra no lugar do último horário.
    else if(!r.forcados){
      const x=await reporPerdido(e,fonte,{agora,salvarParcial,horarios:b.horarios,repor:b.repor===true});
      if(x.resultado==="reposto"){r.repostos=1;r.segurados=x.guardados;r.erros=r.erros.filter(y=>y.id!==x.original);}
      else if(x.resultado==="jaSaiu"){r.jaSaiu++;r.erros=r.erros.filter(y=>y.id!==x.original);}
      else if(!["nada","desligado"].includes(x.resultado))r.semRepor=x.erro||x.resultado;
    }
  }
  return r;
}
export async function cancelarFonteImportada(e,b,{salvarParcial=async()=>{},prazoMs=35000,agora=Date.now}={}){
  const fonte=texto(b?.fonte,80).toLowerCase();if(!fonte)throw falha("Informe a campanha.");
  const inicio=agora(),todos=(await e.itens.listar()).filter(it=>String(it.importacao?.fonte||"").toLowerCase()===fonte);
  const r={cancelados:0,publicados:0,publicando:0,erros:[],pendentes:0};
  for(const it of todos){
    if(it.status==="publicado"){r.publicados++;continue;}
    if(it.status==="publicando"){r.publicando++;continue;}
    if(agora()-inicio>prazoMs){r.pendentes++;continue;}
    try{await e.descartarPost(it.id);r.cancelados++;await salvarParcial();}
    catch(x){if(x.status===409&&/publicad|saiu/i.test(x.message))r.publicados++;else r.erros.push({id:it.id,erro:String(x.message||x).slice(0,200)});}
  }
  return r;
}
export async function agendarLoteImportado(e,b,{confirmar=async m=>m.url,salvarParcial=async()=>{},prazoMs=35000,agora=Date.now}={}){
  const posts=Array.isArray(b?.posts)?b.posts:[];
  if(!posts.length||posts.length>12)throw falha("Envie de 1 a 12 publicações por lote.");
  const inicio=agora(),resultados=[];
  for(const p of posts){
    const origemId=texto(p?.origemId,180);
    if(agora()-inicio>prazoMs){resultados.push({origemId,resultado:"pendente"});continue;}
    if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(p?.quando||""))){resultados.push({origemId,resultado:"erro",erro:"Horário inválido.",status:400});continue;}
    try{
      const r=await e.emFila(()=>criarRascunhoImportado(e,p));
      if(r.duplicado&&r.agendado!==false){resultados.push({origemId,resultado:"existente",id:r.id});continue;}
      if(!r.duplicado){
        const lista=Array.isArray(p.midias)?p.midias:[];
        if(lista.length!==Number(p.quantidade))throw falha("O número de mídias mudou durante a importação.");
        const midias=[];for(const m of lista)midias.push({...m,url:await confirmar(m)});
        await e.emFila(()=>finalizarImportacao(e,r.id,{midias}));
      }
      await e.agendar(r.id,{quando:p.quando,agora:false});
      resultados.push({origemId,resultado:"enviado",id:r.id});
      await salvarParcial();
    }catch(err){resultados.push({origemId,resultado:"erro",erro:err.message,status:err.status||500,...(err.code?{code:err.code}:{})});}
  }
  return {resultados};
}
