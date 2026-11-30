import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {paginaIsolada} from '../ferramentas/maturador-local/navegador.mjs';

test('após login, comandos e eventos continuam no quadro principal e ignoram iframes',async()=>{
 const events=new EventEmitter(),avaliacoes=[],recebidas=[];let frame='principal',novoId=30;
 const cdp={on:(n,f)=>events.on(n,f),send:async(n,p)=>{
  if(n==='Page.getFrameTree')return {frameTree:{frame:{id:frame}}};
  if(n==='Page.createIsolatedWorld'){assert.equal(p.frameId,frame);return {executionContextId:novoId};}
  if(n==='Runtime.evaluate'){avaliacoes.push(p);return {result:{value:{ok:true}}};}
  return {};
 }};
 const page={url:()=> 'https://www.instagram.com/'};
 const p=await paginaIsolada({newPage:async()=>page,newCDPSession:async()=>cdp},async m=>{recebidas.push(m);return {ok:true};});
 const criado=(id,frameId)=>events.emit('Runtime.executionContextCreated',{context:{id,name:'hydra-companion-local',auxData:{isDefault:false,frameId}}});
 criado(10,'principal');criado(20,'iframe');
 await p.dispatch({tipo:'ESTUDIO_MAT_PING'});assert.equal(avaliacoes.at(-1).contextId,10);
 events.emit('Runtime.bindingCalled',{name:'__hydraNative',executionContextId:20,payload:JSON.stringify({id:1,m:{tipo:'iframe'}})});
 events.emit('Runtime.bindingCalled',{name:'__hydraNative',executionContextId:10,payload:JSON.stringify({id:2,m:{tipo:'principal'}})});
 await new Promise(r=>setImmediate(r));assert.deepEqual(recebidas,[{tipo:'principal'}]);
 events.emit('Runtime.executionContextDestroyed',{executionContextId:20});await p.dispatch({tipo:'ESTUDIO_MAT_PING'});assert.equal(avaliacoes.at(-1).contextId,10);
 frame='apos-login';events.emit('Page.frameNavigated',{frame:{id:frame,url:'https://www.instagram.com/'}});criado(40,'iframe');
 await p.dispatch({tipo:'ESTUDIO_MAT_STEP',etapa:'foto'});assert.equal(avaliacoes.at(-1).contextId,30);
 events.emit('Runtime.executionContextsCleared');novoId=50;await p.dispatch({tipo:'ESTUDIO_MAT_PING'});assert.equal(avaliacoes.at(-1).contextId,50);
});
