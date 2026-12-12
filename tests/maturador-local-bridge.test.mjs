import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../extensao-story/maturador-local.js',import.meta.url),'utf8');
test('alarme acompanha fila autorizada sem depender da aba do painel, respeitando licença e pausa',async()=>{
 const key='hydra-auxiliar-local',session={[key]:{token:'a'.repeat(64),filaAtiva:true,ownerKey:'dono',contexto:'https://hydrascale.vercel.app:dono',contas:[{email:'ana@gmail.com'}]}},alarmes=[],requisicoes=[],respostas=[];
 let alarme,liberado=false,status='ativo',leituras=0;
 const sandbox={URL,AbortSignal,EstudioLicenca:{liberado:async()=>liberado},EstudioCadastro:{passo:async()=>{leituras++;return {codigo:'654321'};}},
  chrome:{runtime:{onMessage:{addListener(){}}},alarms:{create:(n,o)=>alarmes.push({n,o}),onAlarm:{addListener:f=>alarme=f}},storage:{session:{get:async k=>({[k]:structuredClone(session[k])}),set:async v=>Object.assign(session,structuredClone(v))}}},
  fetch:async(url,o)=>{const d=JSON.parse(o.body);requisicoes.push(url);if(d.respostas)respostas.push(...d.respostas);return {ok:true,json:async()=>({versao:'4.191.0',fila:{status,itens:[]},pedidos:d.respostas?[]:[{id:'p',itemId:'item',jobId:'job',email:'ana@gmail.com',inicio:1000,buscar:true}]})};}
 };
 vm.runInNewContext(source,sandbox);assert.equal(alarmes[0].o.periodInMinutes,.5);
 await alarme({name:'hydra-auxiliar-acompanhar'});assert.equal(requisicoes.length,0);
 liberado=true;await alarme({name:'hydra-auxiliar-acompanhar'});assert.equal(leituras,1);assert.equal(respostas[0].resultado.codigo,'654321');assert.ok(requisicoes.every(u=>u.endsWith('/estado')));
 status='pausado';await alarme({name:'hydra-auxiliar-acompanhar'});assert.ok(requisicoes.every(u=>u.endsWith('/estado')),'não pode retomar uma pausa manual');
 const n=requisicoes.length;session[key].filaAtiva=false;await alarme({name:'hydra-auxiliar-acompanhar'});assert.equal(requisicoes.length,n);
});
test('ponte mantém códigos entre contas na memória, rejeita reutilização, caixa externa e contexto trocado',async()=>{
  const session={},listeners=[],enviadas=[],leituras=[];let fase=0;
  const sandbox={chrome:{runtime:{onMessage:{addListener:f=>listeners.push(f)}},storage:{local:{get:async()=>({})},session:{get:async k=>({[k]:structuredClone(session[k])}),set:async v=>Object.assign(session,structuredClone(v))}}},URL,AbortSignal,
    EstudioCadastro:{validar:x=>x,permitido:async()=>true,passo:async(j)=>{leituras.push(structuredClone(j));return {codigo:'654321'};}},
    fetch:async(url,o)=>{const d=JSON.parse(o.body);if(url.endsWith('/ponte'))return {ok:true,json:async()=>({versao:'4.191.0',ponte:'1.1.6',ok:true})};if(url.endsWith('/parear'))return {ok:true,json:async()=>({versao:'4.191.0',ponte:'1.1.6',token:'a'.repeat(64)})};
      if(url.endsWith('/iniciar')){assert.ok(!JSON.stringify(d).includes('mail-password'));return {ok:true,json:async()=>({versao:'4.191.0',ponte:'1.1.6',ok:true,fila:{id:'fila'}})};}
      if(d.respostas){enviadas.push(...d.respostas);return {ok:true,json:async()=>({versao:'4.191.0',ponte:'1.1.6',fila:{id:'fila',itens:[]},pedidos:[]})};}
      fase++;return {ok:true,json:async()=>({versao:'4.191.0',ponte:'1.1.6',fila:{id:'fila',itens:[]},pedidos:[{id:'pedido'+fase,itemId:'conta'+fase,jobId:'job'+fase,email:fase===3?'intruso@gmail.com':'ana@gmail.com',inicio:Date.now(),buscar:true}]})};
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
  const email=pedir({tipo:'ESTUDIO_MAT_EMAIL',jobId:'j',indice:2,email:'sirius@gmail.com',preparado:true});assert.equal(email.indice,2);assert.equal(email.email,'sirius@gmail.com');assert.equal(email.preparado,true);
  const resume=pedir({tipo:'ESTUDIO_MAT_RESUME',indice:2,pedirNovoCodigo:true});assert.equal(resume.pedirNovoCodigo,true);assert.equal(resume.indice,2);
});


test('ponte recusa auxiliar antigo antes de guardar o token',async()=>{
 const listeners=[],session={};const sandbox={URL,AbortSignal,chrome:{runtime:{onMessage:{addListener:f=>listeners.push(f)}},storage:{session:{get:async()=>({}),set:async v=>Object.assign(session,v)}}},fetch:async()=>({ok:true,json:async()=>({versao:'0.0.0',token:'nao-guardar'})})};
 vm.runInNewContext(source,sandbox);const r=await new Promise(resolve=>listeners[0]({tipo:'ESTUDIO_MAT_LOCAL_PAIR',codigo:'12345678'},{url:'https://hydrascale.vercel.app/painel'},resolve));
 assert.equal(r.ok,false);assert.match(r.nota,/encerre o anterior/);assert.deepEqual(session,{});
});


test('espera prolongada atualiza só a aba Gmail/Outlook do Chrome principal',async()=>{
 for(const url of ['https://mail.google.com/mail/u/0/','https://www.instagram.com/accounts/emailsignup/']){
  const listeners=[],session={},reloads=[];
  const chrome={runtime:{onMessage:{addListener:f=>listeners.push(f)}},storage:{local:{get:async()=>({})},session:{get:async k=>({[k]:structuredClone(session[k])}),set:async v=>Object.assign(session,structuredClone(v))}},tabs:{get:async()=>({id:42,url}),reload:async id=>reloads.push(id)}};
  const fetch=async(url,o)=>{const d=JSON.parse(o.body);if(url.endsWith('/ponte'))return {ok:true,json:async()=>({versao:'4.191.0',ponte:'1.1.6',ok:true})};return {ok:true,json:async()=>({versao:'4.191.0',ponte:'1.1.6',ok:true,...(url.endsWith('/parear')?{token:'a'.repeat(64)}:url.endsWith('/iniciar')?{fila:{id:'fila'}}:{fila:{id:'fila',status:'ativo',itens:[]},pedidos:d.respostas?[]:[{id:'pedido',itemId:'conta',jobId:'job',email:'ana@gmail.com',inicio:1000,buscar:true}]})})};};
  const sandbox={chrome,URL,AbortSignal,fetch,EstudioCadastro:{validar:x=>x,permitido:async()=>true,passo:async j=>{j.gmail.tabId=42;return {semMensagem:true};}}};vm.runInNewContext(source,sandbox);
  const call=m=>new Promise(resolve=>listeners[0]({...m,ownerKey:'dono'},{url:'https://hydrascale.vercel.app/painel'},resolve));
  await call({tipo:'ESTUDIO_MAT_LOCAL_PAIR',codigo:'12345678'});await call({tipo:'ESTUDIO_MAT_LOCAL_START',config:{modo:'nova'},limite:2,confirmarLista:true,senha:'ig-test-password',contas:[{email:'ana@gmail.com',username:'ana',pulaLogin:true}]});
  for(let i=0;i<6;i++)assert.equal((await call({tipo:'ESTUDIO_MAT_LOCAL_STATUS'})).ok,true);
  assert.deepEqual(reloads,url.includes('mail.google.com')?[42]:[]);
 }
});

test('auxiliar Sirius encaminha só pedidos autorizados ao painel, sem login Gmail nem chave de API',async()=>{
 const listeners=[],enviadas=[],key='hydra-auxiliar-local',session={[key]:{token:'local-token',sirius:true,ownerKey:'dono',contexto:'https://hydrascale.vercel.app:dono',filaAtiva:true,contas:[{email:'sirius@gmail.com',hydra:true}]}};
 const sandbox={URL,AbortSignal,chrome:{runtime:{onMessage:{addListener:f=>listeners.push(f)}},storage:{session:{get:async k=>({[k]:structuredClone(session[k])}),set:async v=>Object.assign(session,v)}}},EstudioCadastro:{passo:async()=>{throw Error('Não pode abrir Gmail');}},fetch:async(u,o)=>{const d=JSON.parse(o.body);if(d.respostas)enviadas.push(...d.respostas);return {ok:true,json:async()=>({versao:'4.191.0',fila:{id:'f',status:'ativo',itens:[]},pedidos:d.respostas?[]:[{id:'pedido',itemId:'item',jobId:'job',email:'sirius@gmail.com',inicio:1000,buscar:true}]})};}};
 vm.runInNewContext(source,sandbox);const call=m=>new Promise(r=>listeners[0]({tipo:'ESTUDIO_MAT_LOCAL_STATUS',ownerKey:'dono',...m},{url:'https://hydrascale.vercel.app/painel'},r));
 const p=await call({});assert.equal(p.apiPedidos[0].email,'sirius@gmail.com');await call({respostasApi:[{id:'pedido',resultado:{codigo:'654321',chaveSecreta:'NAO-ENCAMINHAR'}}]});assert.equal(enviadas[0].resultado.codigo,'654321');assert.ok(!JSON.stringify(enviadas).includes('NAO-ENCAMINHAR'));
});
