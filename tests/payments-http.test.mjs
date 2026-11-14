import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
test('rotas de Integrações funcionam sem Zernio, não devolvem chave e registram webhook público autorizado',async t=>{
 const raiz=await mkdtemp(path.join(os.tmpdir(),'estudio-pagamentos-http-'));
 process.env.ESTUDIO_PASTA=raiz;process.env.ESTUDIO_SEM_SUPABASE='1';process.env.ESTUDIO_DEV_HOT='1';process.env.VERCEL='0';
 const {iniciar}=await import('../server.mjs');const {srv,porta}=await iniciar(0),base=`http://127.0.0.1:${porta}`;
 t.after(async()=>{srv.closeAllConnections();await new Promise(r=>srv.close(r));await rm(raiz,{recursive:true,force:true});});
 const key='nx_live_fixture_http_nao_real_12345';
 let r=await fetch(base+'/api/pagamentos');assert.equal(r.status,200);assert.deepEqual((await r.json()).integracoes,[]);
 r=await fetch(base+'/api/pagamentos/nxgate',{method:'PUT',headers:{'x-estudio':'1','Content-Type':'application/json'},body:JSON.stringify({ambiente:'producao',chave:key,nome:'Conexão de teste'})});assert.equal(r.status,200);const resposta=await r.text();assert.equal(resposta.includes(key),false);const cfg=JSON.parse(resposta).integracao;
 const callback=cfg.webhook.replace(new URL(cfg.webhook).origin,base);
 r=await fetch(callback,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'EVENTO_FUTURO',transaction_id:'referencia-teste'})});assert.equal(r.status,200);
 r=await fetch(base+'/api/pagamentos/entregas?dias=30');assert.equal(r.status,200);const painel=await r.json();assert.equal(painel.resumo.eventos,1);assert.equal(painel.resumo.pagas,0);assert.equal(painel.eventos[0].nome,'Evento EVENTO_FUTURO');
 r=await fetch(callback.replace(/[^/]+$/,'token-invalido'),{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});assert.equal(r.status,401,await r.text());
 r=await fetch(base+'/api/pagamentos/nxgate',{method:'PUT',headers:{'x-estudio':'1','Content-Type':'application/json'},body:JSON.stringify({ambiente:'producao',ativa:false})});assert.equal(r.status,200);assert.equal((await r.json()).integracao.ativa,false);
});
