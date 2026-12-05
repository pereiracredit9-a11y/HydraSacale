// Mídia do redirecionador (vídeo minúsculo, capa e foto): o servidor confere conteúdo e tamanho, nomeia pelo hash
// e entrega pelo próprio site com cache de 1 ano, para o Supabase quase não ser lido (egress).
import path from "node:path";
import {createHash} from "node:crypto";
import {promises as fs} from "node:fs";
import {ehVideo,MAX_FINAL} from "../public/js/redir-video.mjs";
const falha=(m,s=400)=>Object.assign(Error(m),{status:s});
const BUCKET="bio-previas",CACHE="public, max-age=31536000, s-maxage=31536000, immutable";
const jpeg=b=>b[0]===0xff&&b[1]===0xd8;
const TIPOS={
  "video/webm":{ext:"webm",max:MAX_FINAL,ok:b=>ehVideo(b.subarray(0,16))&&b[0]===0x1a},
  "video/mp4":{ext:"mp4",max:MAX_FINAL,ok:b=>ehVideo(b.subarray(0,16))&&b[0]!==0x1a},
  "image/jpeg":{ext:"jpg",max:150*1024,ok:jpeg},
};
const CAMINHO=/^\/r\/_m\/([A-Za-z0-9-]{3,64})\/([0-9a-f]{32})\.(webm|mp4|jpg)$/;
const pastaLocal=manager=>path.join(manager.base.dados,"redir-midia");

export async function salvarMidia(manager,dono,tipo,bytes){
  const t=TIPOS[tipo];
  if(!t||!/^[A-Za-z0-9-]{3,64}$/.test(dono||""))throw falha("Envie um vídeo WebM ou MP4, ou uma imagem JPG.");
  if(!bytes?.length||bytes.length>t.max)throw falha(`Arquivo com ${Math.round((bytes?.length||0)/1024)} KB: o máximo é ${Math.round(t.max/1024)} KB.`);
  if(!t.ok(bytes))throw falha("O conteúdo do arquivo não corresponde ao tipo informado.");
  const arquivo=createHash("sha256").update(bytes).digest("hex").slice(0,32)+"."+t.ext,nome=dono+"/"+arquivo;
  if(manager.cloud){
    const db=manager.db;if(!db)throw falha("Armazenamento indisponível.",503);
    const {error:semBucket}=await db.storage.getBucket(BUCKET);
    if(semBucket){const {error}=await db.storage.createBucket(BUCKET,{public:true,fileSizeLimit:50*1024*1024,allowedMimeTypes:["image/jpeg","image/png","video/webm","video/mp4"]});if(error&&!/already exists|duplicate/i.test(error.message))throw falha("Não foi possível preparar o armazenamento.",503);}
    const {error}=await db.storage.from(BUCKET).upload(nome,bytes,{contentType:tipo,cacheControl:"31536000",upsert:true});
    if(error)throw falha("Não foi possível enviar o arquivo.",503);
  }else{
    await fs.mkdir(path.join(pastaLocal(manager),dono),{recursive:true});await fs.writeFile(path.join(pastaLocal(manager),nome),bytes);
  }
  return{url:"/r/_m/"+nome,bytes:bytes.length};
}

// Devolve a resposta HTTP da mídia, ou null se ela não existe. Guarda as cópias recentes em memória (até 12 MB).
export function lerMidia(manager){
  const copias=new Map();let total=0;
  async function ler(nome,t){
    if(copias.has(nome))return copias.get(nome);
    let b;
    if(manager.cloud){const {data,error}=await manager.db.storage.from(BUCKET).download(nome);if(error||!data||data.size>t.max)return null;b=Buffer.from(await data.arrayBuffer());}
    else{try{b=await fs.readFile(path.join(pastaLocal(manager),nome));}catch{return null;}}
    if(b.length>t.max||!t.ok(b))return null;
    copias.set(nome,b);total+=b.length;
    while(total>12*1024*1024&&copias.size>1){const [k,x]=copias.entries().next().value;copias.delete(k);total-=x.length;}
    return b;
  }
  return async(caminho,faixa)=>{
    const m=CAMINHO.exec(caminho);if(!m)return null;
    const tipo=Object.keys(TIPOS).find(k=>TIPOS[k].ext===m[3]),b=await ler(m[1]+"/"+m[2]+"."+m[3],TIPOS[tipo]);if(!b)return null;
    const cabecalhos={"Content-Type":tipo,"Cache-Control":CACHE,"Accept-Ranges":"bytes","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex"};
    const r=/^bytes=(\d*)-(\d*)$/.exec(faixa||"");
    if(r&&(r[1]||r[2])){
      const a=r[1]?Number(r[1]):Math.max(0,b.length-Number(r[2])),z=r[1]&&r[2]?Math.min(Number(r[2]),b.length-1):b.length-1;
      if(a>z||a>=b.length)return{status:416,cabecalhos:{"Content-Range":"bytes */"+b.length},corpo:""};
      const parte=b.subarray(a,z+1);return{status:206,cabecalhos:{...cabecalhos,"Content-Range":`bytes ${a}-${z}/${b.length}`,"Content-Length":parte.length},corpo:parte};
    }
    return{status:200,cabecalhos:{...cabecalhos,"Content-Length":b.length},corpo:b};
  };
}
