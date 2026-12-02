// Troca, no banco NOVO, os endereços de Storage do projeto antigo pelos do projeto novo.
// Uso: node 08-REESCREVER-URLS.mjs            (simulação: conta e confere se os arquivos existem no novo)
//      node 08-REESCREVER-URLS.mjs --aplicar   (guarda as linhas originais em .env.migracao-pacote/urls-antes.json e grava)
// Só altera colunas que contêm o endereço antigo, nas tabelas listadas abaixo. Não imprime conteúdo das linhas.
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createClient} from '@supabase/supabase-js';
import {parseEnv} from './03-BACKUP-BANCO.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const aplicar=process.argv.includes('--aplicar');
const OLD='https://jholpqvnsobwghsbhwrt.supabase.co',NEW='https://eanjhddndyumninadcbt.supabase.co';
const TABELAS=['estudio_bio_paginas','estudio_bio_rascunhos','estudio_telegram_fluxos'];
const keys=parseEnv(await readFile(path.join(root,'.env.migracao-storage.local'),'utf8'));
const dst=createClient(NEW,keys.TARGET_STORAGE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const trocar=v=>typeof v==='string'?v.split(OLD).join(NEW):JSON.parse(JSON.stringify(v).split(OLD).join(NEW));
const tem=v=>JSON.stringify(v)?.includes(OLD);
const alvos=[],antes={};
for(const t of TABELAS){
  const r=await dst.from(t).select('*');if(r.error)throw Error(t+': leitura falhou ('+(r.error.code||'?')+')');
  for(const row of r.data){
    const cols=Object.keys(row).filter(c=>tem(row[c]));if(!cols.length)continue;
    alvos.push({t,id:row.id??row.usuario_id,chave:('id' in row)?'id':'usuario_id',cols,novo:Object.fromEntries(cols.map(c=>[c,trocar(row[c])]))});
    (antes[t]??=[]).push(Object.fromEntries([[('id' in row)?'id':'usuario_id',row.id??row.usuario_id],...cols.map(c=>[c,row[c]])]));
  }
}
const urls=new Set();for(const a of alvos)for(const v of Object.values(a.novo))for(const m of JSON.stringify(v).matchAll(/https:\/\/eanjhddndyumninadcbt\.supabase\.co\/storage\/v1\/object\/(?:public|sign)\/[^"\\\s?]+/g))urls.add(m[0]);
let ok=0,falta=[];
for(const u of urls){const r=await fetch(u.replace('/object/sign/','/object/public/'),{method:'HEAD'}).catch(()=>null);if(r&&r.ok)ok++;else falta.push((r?.status||'rede')+' '+u.split('/storage/v1/object/')[1].slice(0,70));}
console.log('linhas a reescrever:',alvos.length,'|',TABELAS.map(t=>t+' '+alvos.filter(a=>a.t===t).length).join(' | '));
console.log('arquivos referenciados:',urls.size,'| existem no novo:',ok,'| não acessíveis:',falta.length);
for(const f of falta.slice(0,15))console.log('  -',f);
if(aplicar){
  await writeFile(path.join(root,'.env.migracao-pacote','urls-antes.json'),JSON.stringify(antes));
  for(const a of alvos){const r=await dst.from(a.t).update(a.novo).eq(a.chave,a.id);if(r.error)throw Error(a.t+': gravação falhou ('+(r.error.code||'?')+')');}
  console.log('gravado em',alvos.length,'linhas. Originais guardados em .env.migracao-pacote/urls-antes.json');
}else console.log('(simulação: nada foi gravado)');
