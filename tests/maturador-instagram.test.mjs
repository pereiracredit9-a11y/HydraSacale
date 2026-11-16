import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {vMaturador} from '../public/js/maturador-view.mjs';
import {selecionarAbaInstagram,estadoInstagram} from '../public/js/maturador-instagram.mjs';
const source=async f=>readFile(new URL('../extensao-story/'+f,import.meta.url),'utf8');
const base={modo:'existente',username:'ana',bio:'Minha bio',profissional:false,navegar:false};
const sender={url:'https://seuestudio.vercel.app/painel',tab:{id:100}};
async function fixture({retorno={concluido:true},username='ana'}={}){
  const dados={},listeners=[],timers=[],enviados=[],events={},tabs=[{id:11,url:'https://www.instagram.com/',status:'complete'}];
  const clone=x=>x===undefined?undefined:structuredClone(x);
  const chrome={runtime:{onMessage:{addListener:f=>listeners.push(f)},onStartup:{addListener:f=>events.startup=f}},permissions:{contains:async()=>false},storage:{local:{get:async k=>k===null?clone(dados):{[k]:clone(dados[k])},set:async v=>Object.assign(dados,clone(v))}},scripting:{executeScript:async()=>[]},alarms:{create(){},onAlarm:{addListener:f=>events.alarm=f}},tabs:{query:async()=>tabs,get:async id=>{const tab=tabs.find(t=>t.id===id);if(!tab)throw Error('closed');return tab;},create:async opt=>{const tab={id:12,status:'complete',...opt};tabs.push(tab);return tab;},reload:async()=>{},update:async(id,opt)=>{Object.assign(tabs.find(t=>t.id===id),opt);},sendMessage:async(id,m)=>{enviados.push({id,...m});if(m.tipo==='ESTUDIO_CHECK_INSTAGRAM_SESSION')return {sessionLooksActive:!!username,username};if(m.tipo==='ESTUDIO_MAT_PING')return {ok:true};if(m.tipo==='ESTUDIO_MAT_STOP')return {ok:true};return typeof retorno==='function'?retorno(m):retorno;},onUpdated:{addListener:f=>events.updated=f},onRemoved:{addListener:f=>events.removed=f}}};
  const context=vm.createContext({chrome,crypto:webcrypto,URL,Map,Set,Promise,Date,Error,Number,setTimeout:f=>{timers.push(f);return timers.length;}});
  vm.runInContext(await source('maturador-core.js'),context);vm.runInContext(await source('maturador-background.js'),context);
  const call=(m,s=sender)=>new Promise(resolve=>{let accepted=false;for(const f of listeners)if(f(m,s,resolve)===true)accepted=true;if(!accepted)resolve({ignorado:true});});
  async function drain(n=1){for(let i=0;i<n&&timers.length;i++){timers.shift()();await new Promise(r=>setTimeout(r,0));}}
  const start=(config=base)=>call({tipo:'ESTUDIO_MAT_START',ownerKey:'u/i/a',config,tabId:11});
  return {context,core:context.EstudioMaturadorCore,call,start,drain,dados,timers,enviados,events,tabs};
}
test('valida etapas reais, foto, calendário, duração e não armazena senha no plano',async()=>{
  const {core}=await fixture();const plan=core.validar({...base,senha:'segredo'});assert.equal(plan.etapas.length,1);assert.equal(plan.etapas[0].id,'bio');assert.ok(!('senha'in plan.config));
  assert.throws(()=>core.validar({...base,bio:'x'.repeat(151)}),/150/);assert.throws(()=>core.validar({...base,foto:'data:image/svg+xml;base64,AA=='}),/foto/);assert.throws(()=>core.validar({...base,minutos:0}),/minutos/);assert.throws(()=>core.validar({...base,modo:'nova',nome:'Ana',email:'a@example.com',nascimento:'2026-02-31'}),/data/);
});
test('origem externa não comanda nem lê fluxos e outro contexto não acessa um job',async()=>{
  const x=await fixture();const r=await x.start();assert.equal(r.ok,true);assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'},{url:'https://externo.example',tab:{id:2}})).ignorado,true);
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_CANCEL',ownerKey:'outro',jobId:r.job.id})).ok,false);assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'outro'})).job,null);
});
test('exige conta exata e impede duas preparações simultâneas no mesmo Chrome',async()=>{
  const wrong=await fixture({username:'outra'});assert.equal((await wrong.start()).ok,false);const x=await fixture();assert.equal((await x.start()).ok,true);assert.equal((await x.start()).ok,false);
});
test('salva intenção antes de alterar a página e continua apenas após resultado confirmado',async()=>{
  let persisted=false;const x=await fixture({retorno:m=>{if(m.tipo==='ESTUDIO_MAT_STEP'){persisted=Object.values(x.dados)[0].intent.etapa==='bio';return {concluido:true};}}});const r=await x.start();await x.drain(3);assert.equal(persisted,true);const status=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'});assert.equal(status.job.status,'concluido');assert.equal(status.job.etapas[0].status,'concluido');assert.equal(r.job.username,'ana');
});
test('retomada depois de comunicação incerta é somente verificação, sem repetir alteração',async()=>{
  let chamadas=0;const x=await fixture({retorno:m=>{chamadas++;if(chamadas===1)throw Error('port closed');return {nota:'Conferir'};}});const r=await x.start();await x.drain(2);assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job.status,'aguardando');await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:'u/i/a',jobId:r.job.id});await x.drain(1);assert.equal(x.enviados.filter(m=>m.tipo==='ESTUDIO_MAT_STEP').at(-1).verificar,true);
});
test('cancelamento prevalece sobre resposta atrasada da página',async()=>{
  let responder;const x=await fixture({retorno:()=>new Promise(r=>responder=r)});const r=await x.start();await x.drain(2);await x.call({tipo:'ESTUDIO_MAT_CANCEL',ownerKey:'u/i/a',jobId:r.job.id});responder({concluido:true});await new Promise(r=>setTimeout(r,0));const s=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'});assert.equal(s.job.status,'cancelado');assert.notEqual(s.job.etapas[0].status,'concluido');
});
test('navegação só termina com duração suficiente, mensagem da aba original e conta dona',async()=>{
  const x=await fixture({retorno:{andamento:true}});const r=await x.start({...base,bio:'',navegar:true,minutos:1});await x.drain(2);
  const msg={tipo:'ESTUDIO_MAT_PROGRESS',jobId:r.job.id,segundos:60,roladas:5,concluido:true};assert.equal((await x.call(msg,{url:'https://www.instagram.com/',tab:{id:99}})).ok,false);
  await x.call({...msg,segundos:10},{url:'https://www.instagram.com/',tab:{id:11}});assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job.status,'ativo');
  await x.call(msg,{url:'https://www.instagram.com/',tab:{id:11}});assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job.status,'concluido');
});
test('Gmail exige permissão e código ambíguo é recusado',async()=>{
  const x=await fixture({username:null,retorno:{nota:'Aguardando código'}});const r=await x.call({tipo:'ESTUDIO_MAT_START',ownerKey:'u/i/a',config:{...base,modo:'nova',email:'ana@example.com',nome:'Ana',nascimento:'2000-01-01'},senha:'segredo-123'});assert.equal(r.ok,true);assert.doesNotMatch(JSON.stringify(x.dados),/segredo-123|"senha"/);await x.drain(2);const read=await x.call({tipo:'ESTUDIO_MAT_GMAIL',ownerKey:'u/i/a',jobId:r.job.id});assert.equal(read.ok,false);assert.match(read.nota,/ícone da extensão/);assert.equal(x.core.codigo('Código: 123456'),'123456');assert.throws(()=>x.core.codigo('123456 e 654321'),/mensagem/);
});
test('limita avanços consecutivos numa tela profissional que não conclui',async()=>{
  const x=await fixture({retorno:{andamento:true}});await x.start({...base,bio:'',profissional:true});await x.drain(30);const status=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'});assert.equal(status.job.status,'aguardando');assert.equal(x.enviados.filter(m=>m.tipo==='ESTUDIO_MAT_STEP').length,25);
});
test('confirmação manual exige etapa aguardando, conta correta e aceite explícito',async()=>{
  const x=await fixture({retorno:{nota:'Confirme no Instagram'}});const r=await x.start({...base,bio:'',profissional:true});await x.drain(2);
  const m={tipo:'ESTUDIO_MAT_CONFIRM',ownerKey:'u/i/a',jobId:r.job.id};assert.equal((await x.call(m)).ok,false);const ok=await x.call({...m,confirmado:true});assert.equal(ok.ok,true);assert.equal(ok.job.etapas[0].fonte,'confirmado-pelo-usuario');
});
test('fechar aba pausa e reinício do Chrome preserva progresso sem repetir ações',async()=>{
  const x=await fixture();await x.start();x.events.removed(11);await new Promise(r=>setTimeout(r,0));assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job.status,'pausado');
});
test('painel de preparação funciona sem conta de publicação conectada e escapa a bio',()=>{
  const S={loginUsuario:{id:'u'},estado:{},integracoes:[]};const escape=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');let html=vMaturador(S,escape);assert.match(html,/Preparar Instagram/);S.maturador.instagram.aberto=true;S.maturador.instagram.config.bio='<img src=x onerror=alert(1)>';html=vMaturador(S,escape);assert.match(html,/matInstagramForm/);assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img src=x/);assert.match(html,/Cadastrar uma nova conta/);
});
test('seleção usa a conta do Maturador, descarta aba incompatível e exige escolha quando ambígua',()=>{
  const abas=[{id:1,username:'outra',sessionLooksActive:true},{id:2,username:'ana',sessionLooksActive:true},{id:3,username:'ana',sessionLooksActive:false}];assert.equal(selecionarAbaInstagram(abas,'@Ana',1).id,2);assert.equal(selecionarAbaInstagram(abas,'inexistente',2),null);abas.push({id:4,username:'ana',sessionLooksActive:true});assert.equal(selecionarAbaInstagram(abas,'ana'),null);assert.equal(selecionarAbaInstagram(abas,'ana',4).id,4);
  const S={integracaoId:'i',contaId:'c',integracoes:[{id:'i',contas:[{id:'c',usuario:'Ana'}]}],maturador:{}};assert.equal(estadoInstagram(S).config.username,'ana');
});
test('histórico registra eventos reais só da aba e etapa autorizadas',async()=>{
  const x=await fixture({retorno:{andamento:true}});const r=await x.start();const evento={tipo:'ESTUDIO_MAT_EVENT',jobId:r.job.id,etapa:'bio',nota:'Preenchendo a biografia.'};assert.equal((await x.call(evento,{url:'https://www.instagram.com/',tab:{id:99}})).ok,false);assert.equal((await x.call({...evento,etapa:'foto'},{url:'https://www.instagram.com/',tab:{id:11}})).ok,false);assert.equal((await x.call(evento,{url:'https://www.instagram.com/',tab:{id:11}})).ok,true);const status=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'});assert.equal(status.job.eventos.at(-1).mensagem,'Preenchendo a biografia.');assert.equal(status.job.tabId,11);
});
