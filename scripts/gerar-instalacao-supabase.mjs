import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const base=new URL('../supabase/',import.meta.url);
const out=new URL('../supabase/novo-supabase/',import.meta.url);
const sources=[
  "schema.sql",
  "migracao-003-instagram-oauth.sql",
  "migracao-004-integracoes.sql",
  "migracao-005-alertas.sql",
  "migracao-006-bio-priv.sql",
  "migracao-007-bio-clientes.sql",
  "migracao-008-pagamentos.sql",
  "migracao-009-revolut.sql",
  "migracao-010-telegram.sql",
  "migracao-011-telegram-fluxos.sql",
  "migracao-012-telegram-codigos.sql",
  "migracao-013-telegram-grupos.sql",
  "migracao-014-bio-mimos.sql",
  "migracao-014-extensao-licenca.sql",
  "migracao-015-admin.sql",
  "migracao-016-email-pool.sql",
  "migracao-017-maturador-zernio.sql",
  "migracao-018-admin-tester.sql",
  "migracao-019-bio-rascunhos.sql",
  "migracao-020-bio-regioes.sql",
  "migracao-020-email-pool-excluir.sql",
  "migracao-020-machine-studio.sql",
  "migracao-021-vendas-push.sql",
  "migracao-023-hydrasms-saldo.sql",
  "migracao-025-orion.sql"
];
const parts=[];const manifest=[];
for(const name of sources){
 const raw=(await readFile(new URL(name,base),'utf8')).replaceAll('\r\n','\n');
 let sql=raw;
 if(name==='migracao-003-instagram-oauth.sql')sql=sql.replace(/^begin;\s*$/gmi,'').replace(/^commit;\s*$/gmi,'');
 assert(!/^\s*(?:begin|commit|rollback);/mi.test(sql),'Transação interna: '+name);
 assert(!/cron\.(?:schedule|alter_job)|net\.http_post|vault\.(?:create_secret|update_secret)/i.test(sql),'Agendamento inesperado: '+name);
 parts.push('-- ===== '+name+' =====\n'+sql.trim());
 manifest.push({arquivo:name,sha256:createHash('sha256').update(raw).digest('hex')});
}
const body=parts.join('\n\n');
const tables=[...body.matchAll(/create table if not exists public\.([a-z0-9_]+)/gi)].map(m=>m[1]);
assert.equal(tables.length,new Set(tables).size,'Tabela duplicada');
const known=new Set();
for(const m of body.matchAll(/create table if not exists public\.([a-z0-9_]+)|references public\.([a-z0-9_]+)/gi)){
 if(m[1])known.add(m[1]);else assert(known.has(m[2]),'Referência antes da criação: '+m[2]);
}
for(const t of tables)assert(new RegExp('alter table public\\.'+t+' enable row level security','i').test(body),'RLS ausente: '+t);
const quote=x=>"'"+x.replaceAll("'","''")+"'";
const array='ARRAY['+tables.map(quote).join(',')+']::text[]';
const header='-- HYDRA SCALE: instalar a estrutura em um SUPABASE NOVO.\n-- Destino esperado: eanjhddndyumninadcbt. Confira o projeto antes de executar.\n-- NÃO copia registros, logins, senhas, objetos do Storage ou configurações do painel.\n-- Base: migrações locais até 025; não é um dump do banco em produção.\n-- Não executa crons. Não altere as credenciais do site antes da cópia e conferência.\nBEGIN;\nSET LOCAL lock_timeout = \'5s\';\nDO $preflight$\nBEGIN\n IF to_regclass(\'auth.users\') IS NULL THEN RAISE EXCEPTION \'Execute somente em um projeto Supabase.\'; END IF;\n IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=\'public\' AND c.relname=ANY('+array+')) THEN\n  RAISE EXCEPTION \'Já existe estrutura Hydra neste projeto. Instalação interrompida sem alterar dados. Use um destino vazio; não apague tabelas para continuar.\';\n END IF;\nEND;\n$preflight$;\n\n';
const tail='\n\n-- Privilégios explícitos também nas tabelas de configuração mais recentes.\nGRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;\nGRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;\nREVOKE ALL ON public.estudio_plataforma_config,public.estudio_orion_chaves FROM anon,authenticated;\nNOTIFY pgrst, \'reload schema\';\nCOMMIT;\nSELECT \'Estrutura criada. Dados, Auth, Storage e troca de credenciais ainda pendentes.\' AS resultado;\n';
await mkdir(out,{recursive:true});
await writeFile(new URL('01-CRIAR-ESTRUTURA.sql',out),header+body+'\n'+"-- Buckets usados pelo aplicativo. Objetos existentes não são copiados.\n-- NULL nos buckets grandes respeita o limite global de upload do novo projeto.\nINSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types) VALUES\n ('estudio-workspace','estudio-workspace',false,2097152,ARRAY['application/json']),\n ('bio-previas','bio-previas',true,52428800,ARRAY['image/jpeg','image/png','video/webm','video/mp4']),\n ('telegram-fluxos','telegram-fluxos',true,52428800,ARRAY['image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/ogg','audio/mpeg','audio/mp4','audio/aac']),\n ('videos-editados','videos-editados',false,52428800,ARRAY['video/mp4','video/quicktime','video/webm']),\n ('biblioteca-publicacoes','biblioteca-publicacoes',false,NULL,ARRAY['image/jpeg','image/png','video/mp4','video/quicktime']),\n ('estudio-oficial-midia','estudio-oficial-midia',false,NULL,NULL)\nON CONFLICT (id) DO NOTHING;\n"+tail);
await writeFile(new URL('manifesto.json',out),JSON.stringify({fontes:manifest,tabelas:tables,agendamentosAtivos:false},null,2)+'\n');
console.log('Gerado 01-CRIAR-ESTRUTURA.sql: '+tables.length+' tabelas, '+sources.length+' fontes; dependências e RLS conferidos.');
