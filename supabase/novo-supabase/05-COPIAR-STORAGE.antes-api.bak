// Copia arquivos pela API oficial. SQL e usado somente para inventario de leitura.
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {parseEnv,sourceSettings,tools,run} from './03-BACKUP-BANCO.mjs';
import {targetSettings} from './04-IMPORTAR-DADOS.mjs';
const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(dir,'../..');
const privateDir=path.join(root,'.env.migracao-pacote');
const SOURCE='jholpqvnsobwghsbhwrt',TARGET='eanjhddndyumninadcbt';
const sha=b=>createHash('sha256').update(b).digest('hex');
export function validateKey(key,ref){
 if(!key||key==='COLE_AQUI')throw Error('Preencha as duas chaves em .env.migracao-storage.local.');
 if(key.startsWith('sb_secret_'))return;
 try{const p=JSON.parse(Buffer.from(key.split('.')[1],'base64url'));if(p.role==='service_role'&&p.ref===ref)return;}catch{}
 throw Error('Use a chave secret ou service_role do projeto correto; anon/publishable nao serve.');
}
function check(result,operation){if(result.error)throw Error(operation+' falhou (codigo '+(result.error.statusCode||result.error.status||'API')+').');return result.data;}
export async function copyObject(source,target,obj,backupFile){
 const original=check(await source.storage.from(obj.bucket_id).download(obj.name),'Download da origem');
 const bytes=Buffer.from(await original.arrayBuffer()),hash=sha(bytes);
 await writeFile(backupFile+'.partial',bytes);await rename(backupFile+'.partial',backupFile);
 const existing=await target.storage.from(obj.bucket_id).download(obj.name);
 if(!existing.error){
  if(sha(Buffer.from(await existing.data.arrayBuffer()))!==hash)throw Error('Arquivo diferente no destino. Copia interrompida sem sobrescrever.');
  return {hash,bytes:bytes.length,reused:true};
 }
 if(!['404','400'].includes(String(existing.error.statusCode||existing.error.status)))throw Error('Nao foi possivel verificar o destino.');
 // Storage pode responder 400 quando o objeto nao existe. upload com upsert false protege contra sobrescrita.
 const options={upsert:false,contentType:obj.metadata?.mimetype||original.type||'application/octet-stream',cacheControl:String(String(obj.metadata?.cacheControl||'3600').match(/(?:^|\bmax-age=)(\d+)/)?.[1]||'3600'),...(obj.user_metadata?{metadata:obj.user_metadata}:{})};
 check(await target.storage.from(obj.bucket_id).upload(obj.name,bytes,options),'Upload no destino');
 const copied=check(await target.storage.from(obj.bucket_id).download(obj.name),'Conferencia do destino');
 if(sha(Buffer.from(await copied.arrayBuffer()))!==hash)throw Error('Conteudo do destino nao confere.');
 return {hash,bytes:bytes.length,reused:false};
}
async function inventory(pg,settings){
 const env={...process.env,PGHOST:settings.host,PGPORT:settings.port,PGDATABASE:'postgres',PGUSER:settings.username,PGPASSWORD:settings.password,PGSSLMODE:'require',PGCONNECT_TIMEOUT:'15',PGOPTIONS:'-c default_transaction_read_only=on',PGAPPNAME:'HydraScale-storage-inventario'};
 delete env.PGHOSTADDR;delete env.PGSERVICE;delete env.PGSERVICEFILE;
 try{return JSON.parse((await run(pg.psql,['-X','-w','-At','-v','ON_ERROR_STOP=1','-c',"select json_build_object('buckets',(select coalesce(json_agg(b order by b.id),'[]') from storage.buckets b),'objects',(select coalesce(json_agg(o order by o.bucket_id,o.name),'[]') from storage.objects o));"],env)).trim());}finally{delete env.PGPASSWORD;}
}
const fingerprint=i=>sha(JSON.stringify({buckets:i.buckets.map(b=>({id:b.id,public:b.public,file_size_limit:b.file_size_limit,allowed_mime_types:b.allowed_mime_types})),objects:i.objects.map(o=>({id:o.id,bucket_id:o.bucket_id,name:o.name,version:o.version,updated_at:o.updated_at,metadata:o.metadata,user_metadata:o.user_metadata,owner:o.owner,owner_id:o.owner_id}))}));
export async function migrateStorage(){
 const db=parseEnv(await readFile(path.join(root,'.env.migracao.local'),'utf8'));
 const keys=parseEnv(await readFile(path.join(root,'.env.migracao-storage.local'),'utf8'));
 validateKey(keys.SOURCE_STORAGE_KEY,SOURCE);validateKey(keys.TARGET_STORAGE_KEY,TARGET);
 const imported=JSON.parse(await readFile(path.join(privateDir,'resultado-importacao.json'),'utf8'));
 if(imported.source!==SOURCE||imported.target!==TARGET||!imported.countsChecked||!imported.foreignKeysChecked)throw Error('Relatorio da importacao nao confere.');
 const sourceDb=sourceSettings(db),targetDb=targetSettings(db),pg=await tools();
 const source=createClient('https://'+SOURCE+'.supabase.co',keys.SOURCE_STORAGE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const target=createClient('https://'+TARGET+'.supabase.co',keys.TARGET_STORAGE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 console.log('Origem: '+SOURCE+' | Destino: '+TARGET);
 console.log('Conferindo inventario atual e permissoes de servidor...');
 check(await source.storage.listBuckets(),'Acesso a origem');check(await target.storage.listBuckets(),'Acesso ao destino');
 const before=await inventory(pg,sourceDb);
 const backupDir=path.join(imported.backupDir,'storage-arquivos');await mkdir(backupDir,{recursive:true});
 await writeFile(path.join(backupDir,'inventario-'+Date.now()+'.json'),JSON.stringify(before,null,2));
 console.log(before.objects.length+' arquivos em '+before.buckets.length+' buckets.');
 let total=0,reused=0;const files=[];
 for(const b of before.buckets){
  if(b.id!==b.name)throw Error('Bucket com identificador diferente do nome exige revisao.');
  const result=await target.storage.getBucket(b.id);
  if(result.error){
   if(!['404','400'].includes(String(result.error.statusCode||result.error.status)))throw Error('Falha ao conferir bucket do destino.');
   check(await target.storage.createBucket(b.id,{public:b.public,fileSizeLimit:b.file_size_limit,allowedMimeTypes:b.allowed_mime_types}),'Criacao de bucket');
  }
  const actual=check(await target.storage.getBucket(b.id),'Conferencia de bucket');
  if(Boolean(actual.public)!==Boolean(b.public))throw Error('Visibilidade do bucket difere da origem; revisao necessaria.');
  // Nao altera limites configurados no destino. A API recusara arquivos que nao puder receber.
 }
 for(const obj of before.objects){
  const id=sha(obj.bucket_id+'\0'+obj.name),file=path.join(backupDir,id+'.bin');
  const result=await copyObject(source,target,obj,file);
  total++;if(result.reused)reused++;
  files.push({bucket:obj.bucket_id,name:obj.name,sha256:result.hash,bytes:result.bytes,backup:path.basename(file),sourceOwner:obj.owner_id||obj.owner||null});
  await writeFile(path.join(privateDir,'progresso-storage.json'),JSON.stringify({source:SOURCE,target:TARGET,backupDir,completed:total,files},null,2));
  console.log('Conferidos: '+total+'/'+before.objects.length);
 }
 const after=await inventory(pg,sourceDb);
 if(fingerprint(before)!==fingerprint(after))throw Error('Storage antigo mudou durante a copia. Execute novamente para reconciliar antes do corte.');
 const destination=await inventory(pg,targetDb);
 const targetSet=new Set(destination.objects.map(o=>JSON.stringify([o.bucket_id,o.name])));
 if(before.objects.some(o=>!targetSet.has(JSON.stringify([o.bucket_id,o.name]))))throw Error('Inventario final do destino incompleto.');
 const report={source:SOURCE,target:TARGET,completedAt:new Date().toISOString(),filesVerified:total,reused,backupDir,sourceStable:true,sha256Checked:true,ownershipReviewPending:before.objects.some(o=>o.owner_id||o.owner),siteCredentialsChanged:false,files};
 await writeFile(path.join(privateDir,'resultado-storage.json'),JSON.stringify(report,null,2));
 console.log('\nSTORAGE COPIADO E CONFERIDO. '+total+' arquivos.');
 console.log('Backup local: '+backupDir);
 console.log('Avise o assistente. Ainda faltam revisar acesso, URLs antigas, Auth, segredos e dados novos antes da troca do site.');
}
if(typeof process!=='undefined'&&process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))migrateStorage().catch(error=>{console.error('\nERRO: '+error.message);console.error('A origem e as credenciais do site nao foram alteradas. A copia pode estar parcial; o utilitario permite retomar.');process.exitCode=1;});
