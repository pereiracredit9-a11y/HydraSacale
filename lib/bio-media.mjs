import {randomUUID} from "node:crypto";
import {promises as fs} from "node:fs";
import path from "node:path";
import {limparMetadadosVideo} from "../public/js/video-metadata.mjs";
const tipos={"image/jpeg":"jpg","image/png":"png","video/webm":"webm","video/mp4":"mp4"};
const falha=(m,s=400)=>Object.assign(Error(m),{status:s});
export async function uploadPrevia(manager,owner,b){
  if(!tipos[b.tipo] || !Number.isSafeInteger(b.bytes)||b.bytes<1||b.bytes>50*1024*1024)throw falha("Envie uma prévia JPG, PNG, WebM ou MP4 de até 50 MB.");
  if(!manager.cloud)return{local:true};
  const db=manager.db;if(!db)throw falha("Armazenamento indisponível.",503);
  const bucket="bio-previas";const {error:existe}=await db.storage.getBucket(bucket);
  if(existe){const {error}=await db.storage.createBucket(bucket,{public:true,fileSizeLimit:50*1024*1024,allowedMimeTypes:Object.keys(tipos)});if(error&&!/already exists|duplicate/i.test(error.message))throw falha("Não foi possível preparar as prévias.",503);}
  const nome=owner+"/"+randomUUID()+"."+tipos[b.tipo],storage=db.storage.from(bucket);
  const {data,error}=await storage.createSignedUploadUrl(nome);if(error)throw falha("Não foi possível iniciar o upload.",503);
  return{uploadUrl:data.signedUrl,publicUrl:storage.getPublicUrl(nome).data.publicUrl};
}
export async function salvarPreviaLocal(manager,tipo,bytes){
  if(manager.cloud)throw falha("Use o upload direto da prévia.");
  if(!tipos[tipo] || !bytes.length || bytes.length>50*1024*1024)throw falha("Prévia inválida ou maior que 50 MB.");
  if(tipo.startsWith("video/"))bytes=Buffer.from(await(await limparMetadadosVideo(new File([bytes],"previa."+tipos[tipo],{type:tipo}))).arrayBuffer());
  const nome=randomUUID()+"."+tipos[tipo],pasta=path.join(manager.base.dados,"bio-previas");await fs.mkdir(pasta,{recursive:true});await fs.writeFile(path.join(pasta,nome),bytes);
  return{publicUrl:"/bio-midia/"+nome};
}
