// Importa apenas dados no destino vazio; nunca conecta ao banco antigo.
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {parseEnv,digest,tools} from './03-BACKUP-BANCO.mjs';
const directory=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(directory,'..','..');
const privateDir=path.join(root,'.env.migracao-pacote');
export function targetSettings(values){
 if(!values.TARGET_DATABASE_PASSWORD)throw Error('Preencha TARGET_DATABASE_PASSWORD e salve .env.migracao.local.');
 const u=new URL(values.TARGET_DATABASE_URL||'');
 if(u.protocol!=='postgresql:'||decodeURIComponent(u.username)!=='postgres.eanjhddndyumninadcbt'||u.hostname!=='aws-1-us-west-2.pooler.supabase.com'||u.port!=='5432'||u.pathname!=='/postgres')throw Error('Destino diferente do novo projeto esperado. Operacao cancelada.');
 return {host:u.hostname,port:u.port,password:values.TARGET_DATABASE_PASSWORD,username:decodeURIComponent(u.username)};
}
async function execute(pg,args,env){
 return new Promise((resolve,reject)=>{
  const child=spawn(pg,args,{env,windowsHide:true,stdio:['ignore','pipe','pipe']});let out='',error='';
  child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
  child.stdout.on('data',v=>out+=v);child.stderr.on('data',v=>error+=v);
  child.on('error',()=>reject(Error('Nao foi possivel iniciar o cliente PostgreSQL.')));
  child.on('close',async code=>{
   if(code===0)return resolve(out);
   const safe=error.split(env.PGPASSWORD).join('[senha omitida]');
   try{await writeFile(path.join(privateDir,'ultima-importacao-erros.log'),safe);}catch{}
   reject(Error('A importacao retornou erro '+code+'. O detalhe foi salvo no arquivo privado .env.migracao-pacote/ultima-importacao-erros.log. Nao repita nem altere credenciais antes da conferencia.'));
  });
 });
}
export async function importData(){
 if(process.platform!=='win32')throw Error('Este arquivo foi preparado para Windows.');
 const values=parseEnv(await readFile(path.join(root,'.env.migracao.local'),'utf8'));
 const target=targetSettings(values);
 const plan=JSON.parse(await readFile(path.join(privateDir,'plano.json'),'utf8'));
 if(plan.source!=='jholpqvnsobwghsbhwrt'||plan.target!=='eanjhddndyumninadcbt'||!Array.isArray(plan.tables))throw Error('Plano de importacao inesperado.');
 const checks=[['dados.sql',plan.dataSha256],['preparar.sql',plan.preflightSha256],['conferir.sql',plan.postflightSha256]];
 for(const [name,sha] of checks)if(await digest(path.join(privateDir,name))!==sha)throw Error('O arquivo '+name+' mudou depois da preparacao. Importacao cancelada.');
 if(await digest(path.join(plan.backupDir,'public-auth-storage.dump'))!==plan.backupSha256)throw Error('O backup original nao confere com o checksum.');
 const pg=await tools();
 const env={...process.env,PGHOST:target.host,PGPORT:target.port,PGDATABASE:'postgres',PGUSER:target.username,PGPASSWORD:target.password,PGSSLMODE:'require',PGCONNECT_TIMEOUT:'15',PGAPPNAME:'HydraScale-importacao-destino',PGOPTIONS:'-c default_transaction_read_only=off'};
 delete env.PGHOSTADDR;delete env.PGSERVICE;delete env.PGSERVICEFILE;
 let committed=false;
 try{
  console.log('Destino: NOVO Supabase eanjhddndyumninadcbt. O banco antigo nao sera acessado.');
  console.log('Backup: '+plan.backupDir);
  console.log('Conferindo destino vazio, tabelas, colunas e RLS...');
  console.log('Importando usuarios Auth e dados numa unica transacao. Se ocorrer erro, a transacao sera revertida.');
  // O ajuste replica e LOCAL a transacao. O postflight restaura origin e confere as FKs explicitamente.
  await execute(pg.psql,['-X','-w','--single-transaction','--set=ON_ERROR_STOP=1','--quiet','--file='+path.join(privateDir,'preparar.sql'),'--file='+path.join(privateDir,'dados.sql'),'--file='+path.join(privateDir,'conferir.sql')],env);
  committed=true;
  const report={target:plan.target,source:plan.source,backupDir:plan.backupDir,backupSha256:plan.backupSha256,completedAt:new Date().toISOString(),countsChecked:true,foreignKeysChecked:true,tables:plan.tables.map(({schema,table,rows})=>({schema,table,rows})),storageObjectsCopied:false,siteCredentialsChanged:false};
  await writeFile(path.join(privateDir,'resultado-importacao.json'),JSON.stringify(report,null,2)+'\n');
  console.log('\nIMPORTACAO CONCLUIDA. Contagens e referencias conferidas antes do COMMIT.');
  console.log('Usuarios Auth: '+(plan.tables.find(t=>t.schema==='auth'&&t.table==='users')?.rows||0));
  console.log('Registros importados: '+plan.tables.reduce((s,t)=>s+t.rows,0));
  console.log('O seed tecnico _estudio_ping e o historico de migracoes Auth do destino foram preservados.');
  console.log('Storage, configuracoes de Auth, segredos e troca do site ainda pendentes.');
  console.log('O site continua no banco antigo. Esta copia corresponde ao momento do backup; alteracoes posteriores precisam de conciliacao antes do corte.');
 }catch(error){
  if(committed)throw Error('O COMMIT terminou, mas houve falha ao salvar o relatorio local. Nao execute novamente. Avise o assistente para conferir o destino.');
  throw error;
 }finally{delete env.PGPASSWORD;target.password='';for(const key of Object.keys(values))values[key]='';}
}
if(typeof process!=='undefined'&&process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))importData().catch(error=>{console.error('\nERRO: '+error.message);console.error('As credenciais do site nao foram alteradas.');process.exitCode=1;});
