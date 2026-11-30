import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../extensao-story/maturador-local.js',import.meta.url),'utf8');
test('ponte mantém códigos entre contas na memória, rejeita reutilização, caixa externa e contexto trocado',async()=>{
  const session={},listeners=[],enviadas=[],leituras=[];let fase=0;
  const sandbox={chrome:{runtime:{onMessage:{addListener:f=>listeners.push(f)}},storage:{local:{get:async()=>({})},session:{get:async k=>({[k]:structuredClone(session[k])}),set:async v=>Object.assign(session,structuredClone(v))}}},URL,AbortSignal,
    EstudioCadastro:{validar:x=>x,permitido:async()=>true,passo:async(j)=>{leituras.push(structuredClone(j));return {codigo:'654321'};}},
    fetch:async(url,o)=>{const d=JSON.parse(o.body);if(url.endsWith('/parear'))return {ok:true,json:async()=>({token:'a'.repeat(64)})};
      if(url.endsWith('/iniciar')){assert.ok(!JSON.stringify(d).includes('mail-password'));return {ok:true,json:async()=>({ok:true,fila:{id:'fila'}})};}
      if(d.respostas){enviadas.push(...d.respostas);return {ok:true,json:async()=>({fila:{id:'fila',itens:[]},pedidos:[]})};}
      fase++;return {ok:true,json:async()=>({fila:{id:'fila',itens:[]},pedidos:[{id:'pedido'+fase,itemId:'conta'+fase,jobId:'job'+fase,email:fase===3?'intruso@gmail.com':'ana@gmail.com',inicio:Date.now(),buscar:true}]})};
    }};
  vm.runInNewContext(source,sandbox);
  const sender={url:'https://hydrascale.vercel.app/painel'},call=(m,s=sender)=>new Promise(r=>{if(!listeners[0]({...m,ownerKey:m.ownerKey||'dono'},s,r))r({ignorado:true});});
  assert.equal((await call({tipo:'ESTUDIO_MAT_LOCAL_PAIR',codigo:'12345678'})).ok,true);
  const start=await call({tipo:'ESTUDIO_MAT_LOCAL_START',limite:5,config:{modo:'nova'},confirmarLista:true,senha:'ig-password',contas:[{email:'ana@gmail.com',username:'ana',pulaLogin:true,senha:'mail-password'}]});assert.equal(start.ok,true);
  for(let i=0;i<3;i++){const r=await call({tipo:'ESTUDIO_MAT_LOCAL_STATUS'});assert.ok(!JSON.stringify(r).includes('654321'));}
  assert.equal(enviadas[0].resultado.codigo,'654321');assert.equal(enviadas[1].resultado.codigo,undefined);assert.equal(enviadas[1].resultado.esperar,true);assert.equal(enviadas[2].resultado.bloqueado,true);assert.equal(leituras.length,2);assert.ok(leituras[1].gmail.codigosUsados.includes('654321'));
  assert.match((await call({tipo:'ESTUDIO_MAT_LOCAL_STATUS',ownerKey:'outro'})).nota,/outro contexto/);
  assert.equal((await call({tipo:'ESTUDIO_MAT_LOCAL_START'},{url:'https://evil.example'})).ignorado,true);
});

// 4.148: o content-bridge precisa levar ao worker o limite de sessões e o controle da fila.
test('content-bridge repassa limite, ação e fila do auxiliar local',async()=>{
  const ponte=await readFile(new URL('../extensao-story/content-bridge.js',import.meta.url),'utf8');
  const enviados=[],ouvintes=[],nada=()=>{};
  const location={origin:'https://hydrascale.vercel.app',hostname:'hydrascale.vercel.app',protocol:'https:',pathname:'/painel',href:'https://hydrascale.vercel.app/painel'};
  const window={addEventListener:(tipo,f)=>{if(tipo==='message')ouvintes.push(f);},removeEventListener:nada,postMessage:nada,dispatchEvent:nada};
  const chrome={runtime:{id:'x',sendMessage:m=>{enviados.push(m);return Promise.resolve({ok:true});},onMessage:{addListener:nada},getManifest:()=>({version:'0'})},storage:{onChanged:{addListener:nada},local:{get:async()=>({})}}};
  const document={documentElement:{dataset:{}},readyState:'complete',addEventListener:nada,querySelector:()=>null};
  vm.runInNewContext(ponte,{window,chrome,location,document,URL,Event:class{},CustomEvent:class{},setTimeout,clearTimeout,setInterval:()=>0,clearInterval:nada});
  const pedir=dados=>{for(const f of ouvintes)f({source:window,origin:location.origin,data:{requestId:'r',ownerKey:'dono',...dados}});return enviados.find(m=>m?.tipo===dados.tipo);};
  assert.equal(pedir({tipo:'ESTUDIO_MAT_LOCAL_START',limite:3}).limite,3);
  const controle=pedir({tipo:'ESTUDIO_MAT_LOCAL_CONTROL',acao:'pausar',filaId:'fila-1'});
  assert.equal(controle.acao,'pausar');assert.equal(controle.filaId,'fila-1');
});
