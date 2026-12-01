import test from 'node:test';import assert from 'node:assert/strict';
import {UserWorkspace} from '../lib/user-workspace.mjs';import {SiriusMailPedidos} from '../lib/sirius-mail.mjs';
function ambiente({status=400,existing=false,saveError=false,listError=false}={}){const arquivos=new Map(),calls={list:0,save:0,buy:0},bucket={download:async key=>arquivos.has(key)?{data:new Blob([arquivos.get(key)])}:{error:{statusCode:String(status),message:'Bad Request'}},list:async(prefix,o)=>{calls.list++;return listError?{error:{message:'Falha'}}:{data:existing?[{name:o.search}]:[]};},upload:async(key,json)=>{calls.save++;if(saveError)return {error:{message:'Permissão negada'}};arquivos.set(key,json);return {};}};const workspace=new UserWorkspace({base:{dados:'.'},cloud:true,db:{storage:{getBucket:async()=>({data:{name:'estudio-workspace'}}),from:()=>bucket}}}),client={comprar:async reference=>{calls.buy++;return {id:'sirius-1',reference,email:'cliente@gmail.com',status:'waiting_code',codes:[],price_cents:240};},pedido:async()=>({id:'sirius-1',email:'cliente@gmail.com',status:'waiting_code',codes:[]})};return {workspace,service:new SiriusMailPedidos(workspace,{client}),calls,arquivos};}
test('primeira compra na nuvem confirma registro ausente e salva intenção antes da compra',async()=>{const h=ambiente(),p=await h.service.comprar('owner','compra-123');assert.equal(p.email,'cliente@gmail.com');assert.equal(h.calls.list,1);assert.equal(h.calls.save,2);assert.equal(h.calls.buy,1);await h.service.comprar('owner','compra-123');assert.equal(h.calls.buy,1);assert.equal(h.calls.list,1);});
test('404 sem mensagem amigável é registro novo, mas autorização negada não é ausência',async()=>{const novo=ambiente({status:404});await novo.service.comprar('owner','compra-123');assert.equal(novo.calls.buy,1);for(const status of [401,403,500]){const h=ambiente({status});await assert.rejects(h.service.comprar('owner','compra-123'));assert.equal(h.calls.buy,0);assert.equal(h.calls.save,0);assert.equal(h.calls.list,0);}});
test('400 com objeto existente ou listagem que falha não vira compra nova',async()=>{for(const op of [{existing:true},{listError:true}]){const h=ambiente(op);await assert.rejects(h.service.comprar('owner','compra-123'),/ler os dados/);assert.equal(h.calls.buy,0);}});
test('sem conseguir persistir intenção não chama Sirius nem gasta saldo',async()=>{const h=ambiente({saveError:true});await assert.rejects(h.service.comprar('owner','compra-123'),/salvar os dados/);assert.equal(h.calls.buy,0);});

test('a leitura na nuvem não aceita a cópia antiga guardada pelo armazenamento',async()=>{
  const {UserWorkspace}=await import('../lib/user-workspace.mjs'),original=globalThis.fetch,pedidos=[],envios=[];
  const bucket={upload:async(k,v,o)=>{envios.push(o);return {};},download:async()=>({data:new Blob(['["antiga"]'])}),createSignedUrl:async k=>({data:{signedUrl:'https://s.test/'+k+'?token='+pedidos.length}})};
  const w=new UserWorkspace({base:{dados:'.'},cloud:true,db:{storage:{getBucket:async()=>({}),from:()=>bucket}}});
  try{
    globalThis.fetch=async(u,o)=>{pedidos.push([u,o]);return {ok:true,status:200,text:async()=>'["nova"]'};};
    assert.deepEqual(await w.ler('biblioteca-colecoes','alice',[]),['nova']);assert.equal(pedidos[0][1].cache,'no-store');
    await w.salvar('biblioteca-colecoes','alice',['x']);assert.equal(envios[0].cacheControl,'0');
    // se o link falhar, a leitura comum continua decidindo (inclusive arquivo inexistente)
    globalThis.fetch=async()=>{throw Error('rede');};
    assert.deepEqual(await w.ler('biblioteca-colecoes','alice',[]),['antiga']);
  }finally{globalThis.fetch=original;}
});
