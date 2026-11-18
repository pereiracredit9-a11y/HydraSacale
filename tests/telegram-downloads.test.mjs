import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../extensao-story/telegram-downloads.js',import.meta.url),'utf8');
const sender={id:'ours',url:'https://web.telegram.org/k/',tab:{id:7}};
function montar(dados={},items=new Map()){
  let rpcHandler,filenameHandler;const cancelados=[];
  const chrome={runtime:{id:'ours',onMessage:{addListener:f=>rpcHandler=f}},storage:{session:{get:async k=>({[k]:dados[k]}),set:async o=>Object.assign(dados,structuredClone(o))}},downloads:{onDeterminingFilename:{addListener:f=>filenameHandler=f},search:async({id})=>items.has(id)?[items.get(id)]:[],cancel:async id=>cancelados.push(id)}};
  vm.runInNewContext(code,{chrome,URL,crypto:{randomUUID:()=> 'token-do-teste'},setTimeout:(f,ms)=>setTimeout(f,Math.min(ms,1))});
  const rpc=(acao,extra={},de=sender)=>new Promise(resolve=>rpcHandler({tipo:'ESTUDIO_TELEGRAM_DOWNLOAD',acao,sessao:'sessao',...extra},de,resolve));
  const nome=item=>new Promise(resolve=>filenameHandler(item,resolve));
  return{rpc,nome,dados,items,cancelados};
}
async function preparar(h){const r=await h.rpc('preparar',{mid:'12',media:'video',pasta:'Meu grupo',ordem:2});assert.equal(r.ok,true);return r.estado;}
test('associa URL exata, sugere a pasta e só confirma depois da conclusão no Chrome',async()=>{
  const h=montar(),p=await preparar(h),url='https://web.telegram.org/k/d/123';
  await h.rpc('url',{token:p.token,url});
  const n=await h.nome({id:20,url,filename:'original.mp4'});assert.equal(n.filename,'Seu Estudio/Meu grupo/000002-12.mp4');
  h.items.set(20,{id:20,state:'in_progress',filename:'C:/Downloads/Seu Estudio/Meu grupo/000002-12.mp4'});
  assert.equal((await h.rpc('estado',{token:p.token})).estado.fase,'baixando');
  h.items.get(20).state='complete';const r=await h.rpc('estado',{token:p.token});assert.equal(r.estado.fase,'concluido');assert.equal(r.estado.downloadId,20);
});
test('downloads de outra URL não são renomeados nem contados como mídia',async()=>{
  const h=montar(),p=await preparar(h);await h.rpc('url',{token:p.token,url:'https://web.telegram.org/k/d/123'});
  assert.equal(await h.nome({id:1,url:'https://example.com/video.mp4',filename:'video.mp4'}),undefined);
  assert.equal(await h.nome({id:2,url:'https://web.telegram.org/k/d/999',filename:'video.mp4'}),undefined);
  assert.equal((await h.rpc('estado',{token:p.token})).estado.downloadId,null);
});
test('origem externa, outro token e aba diferente não controlam o download',async()=>{
  const h=montar(),p=await preparar(h);
  assert.equal((await h.rpc('estado',{token:p.token},{...sender,url:'https://example.com'})).ok,false);
  assert.equal((await h.rpc('estado',{token:'errado'})).ok,false);
  assert.equal((await h.rpc('estado',{token:p.token},{...sender,tab:{id:8}})).ok,false);
  assert.equal((await h.rpc('url',{token:p.token,url:'file:///C:/privado.mp4'})).ok,false);
  assert.equal((await h.rpc('url',{token:p.token,url:'blob:https://example.com/abc'})).ok,false);
});
test('aguarda o registro atrasado da URL, sem associar somente pelo horário',async()=>{
  const h=montar(),p=await preparar(h),url='blob:https://web.telegram.org/abc';
  const resultado=h.nome({id:3,url,filename:'video.mp4'});
  await h.rpc('url',{token:p.token,url});assert.equal((await resultado).filename,'Seu Estudio/Meu grupo/000002-12.mp4');
});
test('interrupção não vira confirmação e novo pedido não substitui download ativo',async()=>{
  const h=montar(),p=await preparar(h),url='https://web.telegram.org/k/d/1';
  assert.equal((await h.rpc('preparar',{mid:'13',media:'imagem',pasta:'Outra'})).ok,false);
  await h.rpc('url',{token:p.token,url});await h.nome({id:4,url,filename:'v.mp4'});h.items.set(4,{state:'interrupted',error:'USER_CANCELED'});
  assert.equal((await h.rpc('estado',{token:p.token})).estado.fase,'erro');
});
test('reinício do service worker conserva associação na sessão e consulta o download',async()=>{
  const h=montar(),p=await preparar(h),url='https://web.telegram.org/k/d/2';await h.rpc('url',{token:p.token,url});await h.nome({id:5,url,filename:'v.mp4'});
  h.items.set(5,{state:'complete',filename:'C:/Downloads/midia.mp4'});
  const novo=montar(h.dados,h.items);assert.equal((await novo.rpc('estado',{token:p.token})).estado.fase,'concluido');
});
test('pasta é relativa a Downloads e nomes inválidos não são aceitos',async()=>{
  for(const pasta of ['..','CON','NUL.txt']){const h=montar();assert.equal((await h.rpc('preparar',{mid:'1',media:'imagem',pasta})).ok,false);}
  const h=montar();const r=await h.rpc('preparar',{mid:'1',media:'imagem',pasta:'C:/grupo/../fotos'});assert.equal(r.ok,true);assert.equal(r.estado.pasta,'Seu Estudio/C--grupo-..-fotos');
});
