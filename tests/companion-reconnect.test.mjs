import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {pedirMaturador,erroConexaoCompanion} from '../public/js/companion-request.mjs';
import {instalarPreparacaoInstagram,estadoInstagram} from '../public/js/maturador-instagram.mjs';
import {VERSAO_COMPANION} from '../public/js/story-editor.mjs';
const reconnect=await readFile(new URL('../extensao-story/companion-reconnect.js',import.meta.url),'utf8');
const bridge=await readFile(new URL('../extensao-story/content-bridge.js',import.meta.url),'utf8');
const tick=()=>new Promise(r=>setImmediate(r));
function browser(){const events=new Map(),sent=[];const win={location:{origin:'https://hydrascale.vercel.app'},addEventListener:(n,f)=>{if(!events.has(n))events.set(n,new Set());events.get(n).add(f);},removeEventListener:(n,f)=>events.get(n)?.delete(f),postMessage:m=>sent.push(m),dispatchEvent:e=>{for(const f of events.get(e.type)||[])f(e);}};return {win,sent,events,doc:{documentElement:{dataset:{estudioCompanion:'4.37.0'}}},reply:data=>win.dispatchEvent({type:'message',source:win,origin:win.location.origin,data})};}
test('reconecta somente os painéis e Instagram abertos, sem iniciar jobs',async()=>{
 const injections=[],handlers={},tabs=[{id:1,url:'https://hydrascale.vercel.app/painel'},{id:2,url:'https://www.instagram.com/'},{id:3,url:'https://mail.google.com/'},{id:4,url:'https://evil.example/'},{id:5,url:'http://127.0.0.1:4747/painel'},{id:6,url:'https://hydra-sacale.vercel.app/painel'},{id:7,url:'https://hydrascale.com.br/painel#maturador'},{id:8,url:'https://www.hydrascale.com.br/painel'},{id:9,url:'https://hydrascale.com.br.evil.example/painel'}];
 const context={URL,Map,Promise,chrome:{runtime:{onInstalled:{addListener:f=>handlers.install=f},onStartup:{addListener:f=>handlers.start=f}},tabs:{query:async()=>tabs,onUpdated:{addListener:f=>handlers.update=f}},scripting:{executeScript:async o=>injections.push(o)}}};vm.runInNewContext(reconnect,context);await tick();
 assert.deepEqual(injections.map(x=>x.target.tabId).sort(),[1,2,5,6,7,8]);assert.ok(injections.every(x=>x.files[0]==='licenca-gate.js'));assert.ok(injections.find(x=>x.target.tabId===2).files.includes('maturador-content.js'));assert.ok(injections.find(x=>x.target.tabId===7).files.includes('content-bridge.js'));
 injections.length=0;await handlers.install();await tick();assert.equal(injections.length,6);
 injections.length=0;handlers.update(3,{status:'complete'},tabs[2]);await tick();assert.equal(injections.length,0);
});
test('falha em uma aba não impede reconectar as demais',async()=>{
 const context={URL,Map,Promise,chrome:{runtime:{},tabs:{query:async()=>[{id:1,url:'https://hydrascale.vercel.app'},{id:2,url:'https://www.instagram.com/'}]},scripting:{executeScript:async o=>{if(o.target.tabId===2)throw Error('Sem acesso');}}}};vm.runInNewContext(reconnect,context);await tick();const r=await context.EstudioCompanionReconnect.reconectarAbas();assert.deepEqual(Array.from(r,x=>x.ok),[true,false]);
});
test('reinjetar a ponte mantém somente um listener e uma resposta por solicitação',()=>{
 const b=browser(),context=vm.createContext({window:b.win,document:b.doc,location:{...b.win.location,protocol:'https:',hostname:'hydrascale.vercel.app'},CustomEvent:class{constructor(type){this.type=type;}},chrome:{runtime:{id:'extension'}}});
 vm.runInContext(bridge,context);vm.runInContext(bridge,context);assert.equal(b.events.get('message').size,1);b.reply({tipo:'ESTUDIO_COMPANION_PING'});assert.equal(b.sent.filter(x=>x.tipo==='ESTUDIO_COMPANION_PONG').length,1);
});
test('ponte invalidada ignora eventos em vez de responder com versão antiga',()=>{
 const b=browser();let valid=true;const runtime={};Object.defineProperty(runtime,'id',{get(){if(!valid)throw Error('Extension context invalidated');return 'extension';}});
 const context={window:b.win,document:b.doc,location:{...b.win.location,protocol:'https:',hostname:'hydrascale.vercel.app'},CustomEvent:class{constructor(type){this.type=type;}},chrome:{runtime}};vm.runInNewContext(bridge,context);valid=false;b.reply({tipo:'ESTUDIO_COMPANION_PING'});assert.equal(b.sent.length,0);
});
test('mesma versão sem resposta é falha de comunicação, não atualização obrigatória',()=>{
 assert.doesNotMatch(erroConexaoCompanion('4.37.0','4.37.0'),/Atualize/);assert.match(erroConexaoCompanion('4.37.0','4.37.0'),/detectado, mas sem resposta/);assert.match(erroConexaoCompanion('4.36.0','4.37.0'),/Atualize/);
});
test('STATUS pendente é refeito após reconexão e conclui sem recriar a página',async()=>{
 const b=browser(),p=pedirMaturador('ESTUDIO_MAT_STATUS',{ownerKey:'u/i/c'},100,b);b.win.dispatchEvent({type:'estudio-companion-ready'});assert.equal(b.sent.length,2);assert.equal(b.sent[0].requestId,b.sent[1].requestId);b.reply({tipo:'ESTUDIO_MAT_RESULT',requestId:b.sent[0].requestId,resultado:{ok:true,versao:'4.37.0'}});assert.equal((await p).ok,true);assert.equal(b.events.get('message').size,0);
});
test('reconexão nunca repete START ou outras operações que alteram contas',async()=>{
 const b=browser(),p=pedirMaturador('ESTUDIO_MAT_START',{ownerKey:'u/i/c'},10,b);b.win.dispatchEvent({type:'estudio-companion-ready'});assert.equal(b.sent.length,1);await assert.rejects(p,e=>e.codigo==='COMPANION_TIMEOUT');assert.equal(b.events.get('message').size,0);
});
test('Instagram com o mesmo build antigo é atualizado e só o listener atual responde',async()=>{
 const code=await readFile(new URL('../extensao-story/content-instagram.js',import.meta.url),'utf8'),listeners=[];
 const context=vm.createContext({URL,document:{cookie:'',querySelectorAll:()=>[],querySelector:()=>null,getElementById:()=>null,body:{innerText:''}},location:{origin:'https://www.instagram.com',pathname:'/'},getComputedStyle:()=>({}),chrome:{runtime:{onMessage:{addListener:f=>listeners.push(f)}}}});
 vm.runInContext(code.replace(/const VERSAO = "[^"]+"/,'const VERSAO = "0.0.1"'),context);
 const old=context.__ESTUDIO_INSTAGRAM__;vm.runInContext(code,context);assert.notEqual(context.__ESTUDIO_INSTAGRAM__,old);
 const answers=[];for(const listener of listeners)listener({tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'},{},r=>answers.push(r));
 assert.equal(answers.length,1);assert.notEqual(answers[0].versao,'0.0.1');
});
test('Testar conexão em Nova conta confirma o Companion sem procurar o usuário que ainda será criado',async t=>{
 const saved={document:globalThis.document,window:globalThis.window,location:globalThis.location,setInterval:globalThis.setInterval};t.after(()=>Object.assign(globalThis,saved));
 const b=browser(),events={},stateRoot={aba:'maturador',maturador:{},loginUsuario:{id:'u'},integracaoId:'i',contaId:'c'};
 globalThis.document={body:{},getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(name,fn)=>(events[name]||=[]).push(fn)};globalThis.window=b.win;globalThis.location=b.win.location;globalThis.setInterval=()=>0;
 b.win.postMessage=m=>{b.sent.push(m);queueMicrotask(()=>{const diagnostic=m.tipo==='ESTUDIO_STORY_DIAGNOSTICAR';b.reply({tipo:diagnostic?'ESTUDIO_STORY_DIAGNOSTICO_RESULT':'ESTUDIO_MAT_RESULT',requestId:m.requestId,resultado:{ok:true,versao:VERSAO_COMPANION,job:null,abas:diagnostic?[{id:7,username:'conta_atual',sessionLooksActive:true,ativa:true}]:[]}});});};
 const state=estadoInstagram(stateRoot);state.aberto=true;state.configCarregada=true;state.config.modo='nova';state.config.username='novo_usuario';state.config.contas=[{email:'teste@outlook.com',username:'novo_usuario'}];
 instalarPreparacaoInstagram(stateRoot,()=>{},()=>{},async()=>({}));
 for(const listener of events.click||[])await listener({target:{closest:()=>({dataset:{matAuto:'conectar'}})}});
 assert.equal(state.conectado,true,state.mensagem);assert.equal(state.config.username,'novo_usuario');assert.equal(state.config.contas[0].username,'novo_usuario');
 const diagnostic=b.sent.find(m=>m.tipo==='ESTUDIO_STORY_DIAGNOSTICAR');assert.equal(diagnostic.expectedUsername,undefined);assert.equal(state.tabId,7);assert.match(state.mensagem,/Companion conectado/);
 assert.ok(b.sent.every(m=>!['ESTUDIO_MAT_START','ESTUDIO_MAT_RESUME'].includes(m.tipo)));
});
