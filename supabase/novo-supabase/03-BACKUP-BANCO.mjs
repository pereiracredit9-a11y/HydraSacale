import {readFile,writeFile,mkdir,rename,access} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';

const directory=path.dirname(fileURLToPath(import.meta.url));
const reference='jholpqvnsobwghsbhwrt';
const archiveName='postgresql-17.12-2-windows-x64-binaries.zip';
const expectedHash='520c8c6f19abb3b31fa83ec5e486e2f769eedd7593d94e60a7cda8a5bfb4df91';
export function parseEnv(text){
 const result={};
 for(const line of text.replace(/^\uFEFF/,'').split(/\r?\n/)){
  const match=/^([A-Z_]+)=(.*)$/.exec(line);if(!match)continue;
  let value=match[2].trim();
  if(value.length>=2&&((value.startsWith('"')&&value.endsWith('"'))||(value.startsWith("'")&&value.endsWith("'"))))value=value.slice(1,-1);
  result[match[1]]=value;
 }
 return result;
}
export function sourceSettings(values){
 if(!values.SOURCE_DATABASE_PASSWORD)throw Error('Preencha SOURCE_DATABASE_PASSWORD no .env.migracao.local e salve.');
 const url=new URL(values.SOURCE_DATABASE_URL||'');
 const username=decodeURIComponent(url.username);
 if(url.protocol!=='postgresql:'||username!=='postgres.'+reference||url.hostname!=='aws-0-us-east-1.pooler.supabase.com'||url.port!=='5432'||url.pathname!=='/postgres')throw Error('A origem difere do banco antigo esperado. Confira a configuracao antes de continuar.');
 return {host:url.hostname,port:url.port,database:'postgres',username,password:values.SOURCE_DATABASE_PASSWORD};
}
const exists=p=>access(p).then(()=>true).catch(()=>false);
export async function digest(file){const hash=createHash('sha256');for await(const chunk of createReadStream(file))hash.update(chunk);return hash.digest('hex');}
export function run(executable,args,env=process.env){
 return new Promise((resolve,reject)=>{
  const child=spawn(executable,args,{env,windowsHide:true,stdio:['ignore','pipe','pipe']});let output='',errors='';
  child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
  child.stdout.on('data',s=>output+=s);child.stderr.on('data',s=>errors+=s);
  child.on('error',()=>reject(Error('Nao foi possivel iniciar '+path.basename(executable)+'. Confira as ferramentas e permissoes.')));
  child.on('close',code=>{
   if(code===0)return resolve(output);
   const safe=env.PGPASSWORD?errors.split(env.PGPASSWORD).join('[senha omitida]'):errors;
   reject(Error(path.basename(executable)+' retornou erro '+code+'. '+safe.trim().slice(0,3000)));
  });
 });
}
export async function tools(){
 const folder=path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),'AppData','Local'),'HydraScale-tools','postgresql-17.12-2');
 const bin=path.join(folder,'pgsql','bin');const executables=['pg_dump.exe','pg_restore.exe','psql.exe'];
 if(!(await Promise.all(executables.map(n=>exists(path.join(bin,n))))).every(Boolean)){
  await mkdir(folder,{recursive:true});const archive=path.join(folder,archiveName);
  if(!await exists(archive)){
   console.log('Baixando ferramentas oficiais PostgreSQL/EDB. O arquivo pode ser grande.');
   const response=await fetch('https://get.enterprisedb.com/postgresql/'+archiveName,{signal:AbortSignal.timeout(15*60*1000)});
   if(!response.ok||!response.body)throw Error('Download oficial indisponivel: HTTP '+response.status);
   const temporary=archive+'.download-'+randomUUID();
   await pipeline(Readable.fromWeb(response.body),createWriteStream(temporary,{flags:'wx'}));
   if(await digest(temporary)!==expectedHash)throw Error('Checksum oficial incorreto. Nenhum executavel foi iniciado.');
   await rename(temporary,archive);
  }
  if(await digest(archive)!==expectedHash)throw Error('O arquivo de ferramentas nao confere com o checksum oficial.');
  console.log('Checksum oficial conferido. Extraindo ferramentas; nenhum servico sera instalado.');
  await run('tar.exe',['-xf',archive,'-C',folder,'pgsql/bin']);
 }
 for(const executable of executables)if(!await exists(path.join(bin,executable)))throw Error('Ferramentas PostgreSQL incompletas.');
 return {dump:path.join(bin,executables[0]),restore:path.join(bin,executables[1]),psql:path.join(bin,executables[2])};
}
export async function backup(){
 if(process.platform!=='win32')throw Error('Este utilitario foi preparado para Windows.');
 const values=parseEnv(await readFile(path.resolve(directory,'..','..','.env.migracao.local'),'utf8'));
 const source=sourceSettings(values);const pg=await tools();
 const env={...process.env,PGHOST:source.host,PGPORT:source.port,PGDATABASE:source.database,PGUSER:source.username,PGPASSWORD:source.password,PGSSLMODE:'require',PGCONNECT_TIMEOUT:'15',PGAPPNAME:'HydraScale-backup-origem',PGOPTIONS:'-c default_transaction_read_only=on'};
 try{
  console.log('Testando acesso ao banco antigo. A senha nao sera exibida.');
  if((await run(pg.psql,['-X','-w','-v','ON_ERROR_STOP=1','-At','-c','select current_database();'],env)).trim()!=='postgres')throw Error('O teste do banco antigo nao retornou o resultado esperado.');
  const stamp=new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,8);
  const destination=path.join(os.homedir(),'HydraBackups',stamp);await mkdir(destination,{recursive:true});
  const temporary=path.join(destination,'public-auth-storage.partial.dump');const complete=path.join(destination,'public-auth-storage.dump');
  console.log('Criando backup de public, auth e metadados do Storage...');
  await run(pg.dump,['-w','--format=custom','--no-owner','--no-acl','--schema=public','--schema=auth','--schema=storage','--file='+temporary],env);
  const catalog=await run(pg.restore,['--list',temporary],env);
  // Le e descomprime todo o arquivo para o dispositivo NUL. Nao conecta nem restaura em banco algum.
  await run(pg.restore,['--file=NUL',temporary],env);
  const inventory=await run(pg.psql,['-X','-w','-v','ON_ERROR_STOP=1','--csv','-c',"select schemaname,relname,n_live_tup as linhas_estimadas,pg_total_relation_size(relid) as bytes from pg_stat_user_tables where schemaname in ('public','auth','storage') order by schemaname,relname;"],env);
  await writeFile(path.join(destination,'catalogo.txt'),catalog);
  await writeFile(path.join(destination,'inventario.csv'),inventory);
  const sha=await digest(temporary);await writeFile(path.join(destination,'SHA256.txt'),sha+'  public-auth-storage.dump\n');
  await writeFile(path.join(destination,'LEIA.txt'),[
   'BACKUP LOCAL - ORIGEM '+reference,
   'Contem dados sensiveis. Nao envie ao GitHub, Vercel ou servicos publicos.',
   'Schemas incluidos: public, auth e storage. Outros schemas e roles globais nao estao incluidos.',
   'Arquivos reais do Storage NAO estao no dump e precisam ser copiados pela API.',
   'Crons, Vault, configuracoes de Auth, provedores e SMTP precisam de revisao separada.',
   'Nao restaure o dump inteiro sobre a estrutura ja criada. O plano precisa selecionar dados e conferir dependencias, triggers e diferencas do schema.',
   'O backup nao pausa escritas nem altera o site. O corte final precisa controlar escritas e conferir os dados.',
   'Arquivo conferido por leitura e descompressao completa e SHA256. Ainda e necessario testar a restauracao.'
  ].join('\r\n')+'\r\n');
  await rename(temporary,complete);
  console.log('\nBACKUP CONCLUIDO. Nenhum dado foi alterado no banco antigo.');
  console.log('Pasta: '+destination);
  console.log('Informe ao assistente somente o caminho da pasta, sem enviar senhas ou o arquivo de backup.');
  return destination;
 }finally{delete env.PGPASSWORD;source.password='';for(const key of Object.keys(values))values[key]='';}
}
if(typeof process!=='undefined'&&process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 backup().catch(error=>{console.error('\nERRO: '+error.message);console.error('A restauracao e a troca de credenciais nao foram executadas.');process.exitCode=1;});
}
