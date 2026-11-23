// Uso: encaminhar e-mail:senha pela entrada padrão. Nunca grava a entrada em texto puro.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {carregarEnv} from '../lib/env.mjs';
import {EmailPool} from '../lib/email-pool.mjs';
carregarEnv();
let raw='';for await(const chunk of process.stdin)raw+=chunk;
const matches=[...raw.matchAll(/([a-z0-9.+_-]+@(?:(?:outlook|hotmail)\.com(?:\.br)?|live\.com|msn\.com))\s*:\s*([^\s]+)/gi)];
const contas=matches.map(m=>({email:m[1].toLowerCase(),senha:m[2]}));raw='';
if(!contas.length||new Set(contas.map(c=>c.email)).size!==contas.length)throw Error('Lista vazia ou com e-mail duplicado.');
const base=new URL('../dados/',import.meta.url);await mkdir(base,{recursive:true});
const pool=new EmailPool({cloud:false,base:{dados:decodeURIComponent(base.pathname).replace(/^\/([A-Z]:)/i,'$1')}},{env:process.env});
const r=await pool.importar(contas),rows=JSON.parse(await readFile(new URL('email-pool.json',base),'utf8')).filter(r=>contas.some(c=>c.email===r.email));
contas.forEach(c=>c.senha='');
const quote=s=>"'"+String(s).replaceAll("'","''")+"'";
const sql='begin;\ninsert into public.estudio_email_pool(id,email,segredo) values\n'+rows.map(r=>'('+[r.id,r.email,r.segredo].map(quote).join(',')+')').join(',\n')+'\non conflict(email) do nothing;\ncommit;\nselect count(*) as total, count(*) filter(where dono is null) as disponiveis from public.estudio_email_pool;\n';
await writeFile(new URL('email-pool-seed.sql',base),sql,'utf8');
console.log(JSON.stringify({recebidas:r.recebidas,adicionadas:r.adicionadas,duplicadas:0,armazenamento:'cifrado',seed:'dados/email-pool-seed.sql'}));
