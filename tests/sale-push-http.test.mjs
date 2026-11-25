import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
test('ajustes de venda independem de integração social e cron exige segredo',async t=>{
 const raiz=await mkdtemp(path.join(os.tmpdir(),'sale-push-http-'));
 Object.assign(process.env,{ESTUDIO_PASTA:raiz,ESTUDIO_SEM_SUPABASE:'1',VERCEL:'0',CRON_SECRET:'fixture-cron-not-real'});
 const {iniciar}=await import('../server.mjs'),{srv,porta}=await iniciar(0),base=`http://127.0.0.1:${porta}/api/notificacoes/vendas`;
 t.after(async()=>{srv.closeAllConnections();await new Promise(r=>srv.close(r));await rm(raiz,{recursive:true,force:true});});
 let r=await fetch(base);assert.equal(r.status,200);let d=await r.json();assert.equal(d.ativo,false);assert.equal(d.dispositivos,0);assert.equal(d.modelos.length,5);assert.ok(d.publicKey);
 r=await fetch(base,{method:'PATCH',headers:{'x-estudio':'1','Content-Type':'application/json'},body:JSON.stringify({ativo:false,instagram:'@minhabiopriv'})});assert.equal(r.status,200);d=await r.json();assert.equal(d.instagram,'minhabiopriv');assert.equal(d.ativo,false);
 r=await fetch(base+'/cron');assert.equal(r.status,401);
 r=await fetch(base+'/cron',{headers:{Authorization:'Bearer errado'}});assert.equal(r.status,401);
 r=await fetch(base+'/cron',{headers:{Authorization:'Bearer fixture-cron-not-real'}});assert.equal(r.status,200);
});
