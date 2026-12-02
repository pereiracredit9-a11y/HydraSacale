// Copia para o projeto novo só as linhas que faltam (por id) em tabelas pequenas escolhidas. Nunca sobrescreve.
// Uso: node 07-COPIAR-DELTA.mjs tabela1 tabela2 ...        (simulação: só mostra quantas linhas faltam)
//      node 07-COPIAR-DELTA.mjs --aplicar tabela1 ...        (grava no destino, na ordem informada)
// Não imprime o conteúdo das linhas nem as chaves.
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createClient} from '@supabase/supabase-js';
import {parseEnv} from './03-BACKUP-BANCO.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const args=process.argv.slice(2),aplicar=args.includes('--aplicar'),tabelas=args.filter(a=>!a.startsWith('--'));
if(!tabelas.length||tabelas.some(t=>!/^[a-z_]+$/.test(t))){console.error('Informe os nomes das tabelas.');process.exit(1);}
const keys=parseEnv(await readFile(path.join(root,'.env.migracao-storage.local'),'utf8'));
const opts={auth:{persistSession:false,autoRefreshToken:false}};
const src=createClient('https://jholpqvnsobwghsbhwrt.supabase.co',keys.SOURCE_STORAGE_KEY,opts);
const dst=createClient('https://eanjhddndyumninadcbt.supabase.co',keys.TARGET_STORAGE_KEY,opts);
const todas=async(c,t)=>{const out=[];for(let de=0;;de+=1000){const r=await c.from(t).select('*').range(de,de+999);if(r.error)throw Error(t+': leitura falhou ('+(r.error.code||r.error.status||'?')+')');out.push(...r.data);if(r.data.length<1000)return out;}};
for(const t of tabelas){
  const [a,b]=await Promise.all([todas(src,t),todas(dst,t)]);
  if(a.length&&!('id' in a[0])){console.log(t,'-> sem coluna id, não copiado');continue;}
  const tem=new Set(b.map(x=>x.id)),faltam=a.filter(x=>!tem.has(x.id));
  console.log(t,'-> origem',a.length,'| destino',b.length,'| faltam',faltam.length,aplicar?'':'(simulação)');
  if(aplicar&&faltam.length){
    const r=await dst.from(t).upsert(faltam,{onConflict:'id',ignoreDuplicates:true});
    if(r.error)throw Error(t+': gravação falhou ('+(r.error.code||r.error.status||'?')+') '+String(r.error.message).slice(0,120));
    const depois=(await todas(dst,t)).length;console.log('   gravado. destino agora:',depois);
  }
}
