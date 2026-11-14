import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {modeloMaturador} from '../public/js/maturador-model.mjs';
test('rotas do Maturador persistem roteiro, isolam IDs e impedem início sem Instagram',async t=>{
 const root=await mkdtemp(path.join(os.tmpdir(),'maturador-http-'));Object.assign(process.env,{ESTUDIO_PASTA:root,ESTUDIO_SEM_SUPABASE:'1',VERCEL:'0'});
 const {iniciar}=await import('../server.mjs'),{srv,porta}=await iniciar(0);t.after(async()=>{srv.closeAllConnections();await new Promise(r=>srv.close(r));await rm(root,{recursive:true,force:true});});
 const base=`http://127.0.0.1:${porta}/api/maturador`,send=(url,method,body)=>fetch(url,{method,headers:{'Content-Type':'application/json','x-estudio':'1'},body:JSON.stringify(body)});
 let r=await fetch(base);assert.equal(r.status,200);assert.deepEqual((await r.json()).fluxos,[]);
 r=await send(base,'POST',{nome:'Minha rotina',inicio:'2099-01-01',duracao:9,dias:modeloMaturador()});assert.equal(r.status,201);const {fluxo:f}=await r.json();assert.equal(f.slots.length,26);
 r=await send(base+'/'+f.id,'PATCH',{nome:'Editado',inicio:'2099-01-01',duracao:9,dias:modeloMaturador()});assert.equal(r.status,200);
 r=await send(base+'/'+f.id+'/tarefa','POST',{chave:'1-0',feita:true});assert.equal(r.status,200);
 r=await fetch(base);const painel=await r.json();assert.equal(painel.fluxos[0].nome,'Editado');assert.deepEqual(painel.fluxos[0].concluidas,['1-0']);assert.equal('chave' in painel,false);
 r=await send(base+'/'+f.id+'/iniciar','POST',{});assert.equal(r.status,409);
 r=await send(base+'/00000000-0000-4000-8000-000000000000/tarefa','POST',{chave:'1-0',feita:true});assert.equal(r.status,404);
 r=await send(base+'/'+f.id+'/slots/invalida/agendar','POST',{});assert.equal(r.status,409);
});
