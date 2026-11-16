import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../extensao-story/maturador-content.js',import.meta.url),'utf8');
async function fixture({hidden=true,bio='Minha bio'}={}){
  let agora=100000;const timers=[],messages=[],scrolls=[];const doc={visibilityState:hidden?'hidden':'visible',hidden,querySelectorAll:()=>[],querySelector:()=>null};
  const chrome={runtime:{id:'teste',onMessage:{addListener(){}},sendMessage:async m=>{messages.push(m);return m.tipo==='ESTUDIO_MAT_ACCOUNT'?{ok:true,identity:{username:'ana',userId:'1',biography:bio,checkedAt:agora}}:m.tipo==='ESTUDIO_MAT_POST_INTENT'?{ok:true,permitido:true}:{ok:true};}}};
  class FakeDate extends Date{static now(){return agora;}}
  const loc={origin:'https://www.instagram.com',pathname:'/'};const context=vm.createContext({chrome,document:doc,location:loc,URL,Date:FakeDate,Set,Promise,Number,Error,Math,innerHeight:900,window:{scrollBy:r=>scrolls.push(r)},getComputedStyle:()=>({visibility:'visible'}),setTimeout:f=>{timers.push(f);return timers.length;},clearTimeout(){}});
  vm.runInContext(source.replace('  chrome.runtime.onMessage.addListener','  aviso=()=>{}; globalThis.testApi={state,conta,bio,navegar,interagir};\n  chrome.runtime.onMessage.addListener'),context);
  const api=context.testApi;api.state.jobId='job';api.state.identity={username:'ana',userId:'1',biography:bio,checkedAt:agora};return {api,loc,timers,messages,scrolls,doc,advance:n=>{agora+=n;},flush:()=>new Promise(r=>setTimeout(r,0))};
}
test('a bio é confirmada pela sessão mesmo com a barra lateral compacta e DOM ainda vazio',async()=>{
  const x=await fixture();const r=await x.api.bio({jobId:'job',verificar:true,config:{username:'ana',bio:'Minha bio'}});assert.equal(r.concluido,true);assert.equal(x.messages.length,0);
});
test('a navegação conta tempo e avança em aba oculta quando o segundo plano está habilitado',async()=>{
  const x=await fixture();await x.api.navegar({jobId:'job',config:{username:'ana',minutos:1,intervalo:2,segundoPlano:true}});await x.flush();x.advance(5000);await x.api.state.navegacao.pump();assert.ok(x.api.state.navegacao.segundos>=5);assert.ok(x.scrolls.length>=2);assert.ok(x.messages.some(m=>m.tipo==='ESTUDIO_MAT_PROGRESS'&&m.segundos>=5));
});
test('modo em primeiro plano é respeitado e a pausa impede novos avanços',async()=>{
  const x=await fixture();await x.api.navegar({jobId:'job',config:{username:'ana',minutos:1,intervalo:2,segundoPlano:false}});await x.flush();x.advance(5000);await x.api.state.navegacao.pump();assert.equal(x.api.state.navegacao.segundos,0);assert.equal(x.scrolls.length,0);x.api.state.parado=true;await x.api.state.navegacao.pump();assert.equal(x.scrolls.length,0);
});
test('curtir e salvar usam só o artigo identificado e não desfazem interações já feitas',async()=>{
  const x=await fixture();let liked=false,saved=false,likes=0,saves=0;const box=()=>({width:24,height:24});const like={getBoundingClientRect:box,getAttribute:()=>liked?'Descurtir':'Curtir',closest:()=>({click(){liked=true;likes++;}})},save={getBoundingClientRect:box,getAttribute:()=>saved?'Remover dos salvos':'Salvar',closest:()=>({click(){saved=true;saves++;}})};
  const article={getBoundingClientRect:()=>({width:500,top:100,bottom:800}),querySelectorAll:q=>q==='a[href]'?[{href:'https://www.instagram.com/p/postA/'}]:[like,save]};x.doc.querySelectorAll=q=>q==='article,[role="article"]'?[article]:[];const m={jobId:'job',config:{username:'ana',curtir:true,salvarPosts:true}};await x.api.interagir(m);await x.api.interagir(m);assert.equal(likes,1);assert.equal(saves,1);assert.equal(x.messages.filter(m=>m.tipo==='ESTUDIO_MAT_POST_RESULT'&&m.confirmado).length,2);
});
test('Reels sem <article>: identifica o reel pelo endereço, curte/salva e envia autor, legenda e link do post',async()=>{
  const x=await fixture();let liked=false,saved=false;const box=()=>({width:24,height:24,top:200,bottom:230});
  const like={getBoundingClientRect:box,getAttribute:()=>liked?'Descurtir':'Curtir',closest:()=>({click(){liked=true;}})},save={getBoundingClientRect:box,getAttribute:()=>saved?'Remover dos salvos':'Salvar',closest:()=>({click(){saved=true;}})};
  const autor={href:'https://www.instagram.com/criador.top/',closest:()=>null},nav={href:'https://www.instagram.com/explore/',closest:()=>null};
  const legenda={innerText:'Receita rápida de pão caseiro em 10 minutos'};
  const main={querySelectorAll:q=>q==='a[href]'?[nav,autor]:q==='span[dir="auto"],h1'?[legenda]:[like,save]};
  x.doc.querySelectorAll=()=>[];x.doc.querySelector=q=>q==='main'?main:null;
  const ctx=x.api;ctx.state.navegacao={jobId:'job'};
  // location is read by the content script; point it at a reel.
  const loc=x.loc;loc.pathname='/reels/CxYz123abc/';
  await ctx.interagir({jobId:'job',etapa:'navegacao',config:{username:'ana',curtir:true,salvarPosts:true,destino:'reels'}});
  assert.equal(liked&&saved,true);
  const intents=x.messages.filter(m=>m.tipo==='ESTUDIO_MAT_POST_INTENT');assert.equal(intents.length,2);
  assert.equal(intents[0].postKey,'reel:CxYz123abc');assert.deepEqual(JSON.parse(JSON.stringify(intents[0].info)),{url:'https://www.instagram.com/reel/CxYz123abc/',autor:'criador.top',legenda:'Receita rápida de pão caseiro em 10 minutos'});
});
test('quando não há post ou botão, a extensão avisa o motivo no console, no máximo uma vez a cada 30 s',async()=>{
  const x=await fixture();x.api.state.navegacao={jobId:'job'};const m={jobId:'job',etapa:'navegacao',config:{username:'ana',curtir:true,destino:'feed'}};
  await x.api.interagir(m);await x.api.interagir(m);
  const avisos=x.messages.filter(a=>a.tipo==='ESTUDIO_MAT_EVENT');assert.equal(avisos.length,1);assert.match(avisos[0].nota,/ainda não há um post visível/);
  // Post visible but without a like button.
  const article={getBoundingClientRect:()=>({width:500,top:100,bottom:800}),querySelectorAll:q=>q==='a[href]'?[{href:'https://www.instagram.com/p/postB/',closest:()=>null}]:[]};
  x.doc.querySelectorAll=q=>q==='article,[role="article"]'?[article]:[];x.advance(31000);
  await x.api.interagir(m);const ultimo=x.messages.filter(a=>a.tipo==='ESTUDIO_MAT_EVENT').at(-1);assert.match(ultimo.nota,/Não achei o botão de curtir no post p:postB/);
});