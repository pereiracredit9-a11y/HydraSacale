import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../extensao-story/telegram-direct-background.js',import.meta.url),'utf8');
const marker='estudio-telegram-envio-pendente-v1';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function montar({store={},incerto=false,pendurar=false,falharStorage=false}={}){
  let listener,onUpdated,liberar,seed=0;const sends=[],reads=[];
  const chrome={runtime:{id:'ours',getURL:p=>'chrome-extension://ours/'+p,onMessage:{addListener:f=>listener=f}},tabs:{get:async id=>({id,url:'https://web.telegram.org/k/'}),onUpdated:{addListener:f=>onUpdated=f}},storage:{local:{get:async k=>Object.fromEntries((Array.isArray(k)?k:[k]).filter(x=>x in store).map(x=>[x,store[x]])),set:async o=>{if(falharStorage)throw Error('Disco indisponível');Object.assign(store,structuredClone(o));},remove:async k=>delete store[k]}},scripting:{executeScript:async o=>{
    if(o.files){assert.equal(o.world,'MAIN');return[];}
    const[a,d]=o.args;reads.push(a);
    if(a==='conectar')return[{result:{ok:true,contexto:'conta1',grupos:[]}}];
    if(a==='pagina')return[{result:{ok:true,total:3,offset:1,itens:[{id:'3',tipo:'video'},{id:'2',tipo:'video'},{id:'1',tipo:'video'}]}}];
    if(a==='validar')return[{result:{ok:true}}];
    if(a==='enviar'){
      assert.ok(store[marker],'checkpoint precisa existir antes de enviar');assert.equal(store[marker].mid,d.mid);sends.push(d);
      if(pendurar&&sends.length===1)await new Promise(r=>liberar=r);
      return[{result:incerto?{ok:false,erro:'Resposta perdida'}:{ok:true,id:100+Number(d.mid),destino:d.destino}}];
    }
    throw Error('Comando inesperado '+a);
  }}};
  vm.runInNewContext(code,{chrome,URL,Date,Uint32Array,BigInt,crypto:{randomUUID:()=> 'pedido-'+(++seed),getRandomValues:a=>{a[0]=1;a[1]=++seed;return a;}},setTimeout:f=>setTimeout(f,1)});
  const rpc=(acao,extra={},sender={id:'ours',url:'chrome-extension://ours/popup.html'})=>new Promise(resolve=>listener({tipo:'ESTUDIO_TELEGRAM_DIRETO',acao,tabId:7,...extra},sender,resolve));
  const idle=async()=>{for(let i=0;i<500;i++){const e=(await rpc('estado')).estado;if(!e.ativo)return e;await delay(2);}throw Error('Tarefa não terminou');};
  return{rpc,idle,sends,reads,store,reload:()=>onUpdated?.(7,{status:'loading'}),liberar:()=>liberar?.()};
}
const p={origem:'-11',destino:'-22',filtro:'video',quantidade:'2',legenda:'Minha legenda'};
async function carregar(h){assert.equal((await h.rpc('carregar',p)).ok,true);const e=await h.idle();assert.equal(e.carregadas,3);}
test('envia a quantidade escolhida com legenda em cada vídeo e só avança após confirmação',async()=>{
  const h=montar();await carregar(h);assert.equal((await h.rpc('iniciar',p)).ok,true);const e=await h.idle();
  assert.equal(e.fase,'concluido');assert.equal(e.enviadas,2);assert.deepEqual(h.sends.map(d=>d.mid),['1','2']);assert.ok(h.sends.every(d=>d.legenda==='Minha legenda'&&d.destino==='-22'));assert.notEqual(h.sends[0].randomId,h.sends[1].randomId);assert.equal(h.store[marker],undefined);
  assert.equal((await h.rpc('iniciar',p)).ok,false);assert.equal(h.sends.length,2);
});
test('envio incerto preserva checkpoint e não retoma nem depois do reinício do worker',async()=>{
  const h=montar({incerto:true});await carregar(h);await h.rpc('iniciar',p);const e=await h.idle();assert.equal(e.fase,'incerto');assert.equal(e.enviadas,0);assert.equal(h.sends.length,1);assert.ok(h.store[marker]);
  const novo=montar({store:h.store});assert.equal((await novo.rpc('estado')).estado.fase,'incerto');assert.equal(novo.sends.length,0);assert.equal((await novo.rpc('novo')).ok,false);assert.equal((await novo.rpc('iniciar',p)).ok,false);
  assert.equal((await novo.rpc('novo',{conferido:true})).ok,true);assert.equal(h.store[marker],undefined);
});
test('Parar conclui a conferência da requisição atual e Continuar não repete o primeiro vídeo',async()=>{
  const h=montar({pendurar:true});await carregar(h);await h.rpc('iniciar',p);while(!h.sends.length)await delay(1);
  assert.equal((await h.rpc('iniciar',p)).ok,false);await h.rpc('parar');h.liberar();const e=await h.idle();assert.equal(e.fase,'parado');assert.equal(e.enviadas,1);
  await h.rpc('iniciar',p);assert.equal((await h.idle()).fase,'concluido');assert.deepEqual(h.sends.map(d=>d.mid),['1','2']);
});
test('falha ao registrar checkpoint bloqueia publicação',async()=>{
  const h=montar({falharStorage:true});await carregar(h);await h.rpc('iniciar',p);assert.equal((await h.idle()).fase,'erro');assert.equal(h.sends.length,0);
});
test('F5 durante envio não apaga o bloqueio de uma resposta incerta',async()=>{
  const h=montar({pendurar:true,incerto:true});await carregar(h);await h.rpc('iniciar',p);while(!h.sends.length)await delay(1);h.reload();h.liberar();assert.equal((await h.idle()).fase,'incerto');assert.ok(h.store[marker]);
});
test('páginas externas não comandam envio e destino igual à origem é recusado',async()=>{
  const h=montar();assert.equal((await h.rpc('carregar',p,{id:'ours',url:'https://seuestudio.vercel.app/'})).ok,false);assert.equal(h.reads.length,0);await carregar(h);assert.equal((await h.rpc('iniciar',{...p,destino:p.origem})).ok,false);assert.equal(h.sends.length,0);
});
