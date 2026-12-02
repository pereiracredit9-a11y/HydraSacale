// Compara contagens de linhas (somente leitura) entre o projeto antigo e o novo, pela API com as chaves secret.
// Mostra: linhas no backup, agora na origem e agora no destino. Nunca imprime chaves nem dados das linhas.
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createClient} from '@supabase/supabase-js';
import {parseEnv} from './03-BACKUP-BANCO.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const SOURCE='jholpqvnsobwghsbhwrt',TARGET='eanjhddndyumninadcbt';
const opts={auth:{persistSession:false,autoRefreshToken:false}};
const keys=parseEnv(await readFile(path.join(root,'.env.migracao-storage.local'),'utf8'));
const src=createClient('https://'+SOURCE+'.supabase.co',keys.SOURCE_STORAGE_KEY,opts);
const dst=createClient('https://'+TARGET+'.supabase.co',keys.TARGET_STORAGE_KEY,opts);
const plano=JSON.parse(await readFile(path.join(root,'.env.migracao-pacote','plano.json'),'utf8'));
const contar=async(c,t)=>{const r=await c.from(t).select('*',{count:'exact',head:true});return r.error?'erro '+(r.error.code||r.error.status||'?'):r.count;};
const usuarios=async c=>{let n=0;for(let p=1;;p++){const r=await c.auth.admin.listUsers({page:p,perPage:200});if(r.error)return 'erro';n+=r.data.users.length;if(r.data.users.length<200)return n;}};
const linhas=[];
for(const t of plano.tables.filter(x=>x.schema==='public')){
  const [a,b]=await Promise.all([contar(src,t.table),contar(dst,t.table)]);
  linhas.push({tabela:t.table,backup:t.rows,origem:a,destino:b,ok:a===b?'=':'DIFERE'});
}
const dif=linhas.filter(l=>l.ok!=='=');
console.table(linhas.filter(l=>l.ok!=='=' || l.origem>0));
console.log('tabelas public:',linhas.length,'| iguais:',linhas.length-dif.length,'| diferentes:',dif.length);
console.log('usuarios Auth: origem',await usuarios(src),'| destino',await usuarios(dst));
