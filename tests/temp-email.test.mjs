import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {vEscolhaEmail,textoCompra,precoEmail,emailsExpirados} from '../public/js/maturador-hydra.mjs';
import {conferencia} from '../public/js/maturador-resumo.mjs';
import {configPublicaMaturador} from '../public/js/maturador-autosave.mjs';
import {validarLote} from '../public/js/maturador-lote.mjs';
import {instalarPreparacaoInstagram,estadoInstagram} from '../public/js/maturador-instagram.mjs';
const source=await readFile(new URL('../extensao-story/temp-email.js',import.meta.url),'utf8');
function setup({data={},response}={}){
  let now=Date.now();const calls=[],levels=[];
  class Clock extends Date {static now(){return now;}}
  const ctx={Date:Clock,AbortSignal,fetch:async(url,options)=>{calls.push({url,options});return response?response(url,options):{ok:true,json:async()=>({email:'user+test@gmail.com'})};},chrome:{storage:{session:{get:async k=>({[k]:structuredClone(data[k])}),set:async v=>Object.assign(data,structuredClone(v)),setAccessLevel:async v=>levels.push(v.accessLevel)}}}};
  vm.runInNewContext(source,ctx);
  return {service:ctx.EstudioTempEmail,calls,data,levels,advance:n=>now+=n,now:()=>now};
}
const message=(date,extra={})=>({from:'Instagram <security@mail.instagram.com>',subject:'Instagram code 123456',body:'<p>Confirm your code: <b>123456</b></p>',date:new Date(date).toISOString(),...extra});

test('Temp.tf grátis habilitado sem saldo e sem depender do Hydra SMS',()=>{
  const c={dominioCompra:'temp.tf',provedorTemp:'outlook'};
  assert.equal(precoEmail('temp.tf',undefined),0);
  assert.equal(textoCompra(c,null).desabilitado,false);
  assert.match(textoCompra(c,null).botao,/Gerar e-mail grátis/);
  const html=vEscolhaEmail(c,null);assert.match(html,/value="temp.tf" checked/);assert.match(html,/value="outlook" selected/);assert.match(html,/temporária pública/);
  const missing=conferencia({conectado:true,config:{...c,modo:'nova',nome:'Ana',contas:[]},financeiro:{configurado:false}});
  assert.match(missing.find(x=>x.estado==='falta').texto,/Gere um e-mail Temp.tf/);
  assert.ok(!missing.some(x=>/saldo|não está configurado/i.test(x.texto)));
});

test('marcador Temp.tf sobrevive ao autosave e não aciona compras ou consulta Hydra',async()=>{
  const c={modo:'nova',provedorTemp:'hotmail',contas:[{email:'a+test@hotmail.com',username:'ana',tempTf:true,pulaLogin:true,senha:'NUNCA'}]};
  const saved=configPublicaMaturador(c);assert.equal(saved.provedorTemp,'hotmail');assert.equal(saved.contas[0].tempTf,true);assert.doesNotMatch(JSON.stringify(saved),/NUNCA/);
  assert.deepEqual(await emailsExpirados(c.contas,()=>{throw Error('Não consultar Hydra');}),[]);
  assert.deepEqual(validarLote(c.contas,{senhaPadrao:'senha-teste-123',senhas:[]}),[]);
});

test('gera aliases válidos e vincula endereço somente à sessão e ao contexto',async()=>{
  const h=setup();const r=await h.service.gerar('owner','gmail');
  assert.equal(r.email,'user+test@gmail.com');assert.equal(h.calls[0].url,'https://temp.tf/api/account?plus=1&dot=1&providers=gmail');
  assert.equal(h.calls[0].options.credentials,'omit');assert.equal(h.calls[0].options.redirect,'error');assert.deepEqual(h.levels,['TRUSTED_CONTEXTS']);
  await assert.rejects(h.service.conferir('other',r.email),/não pertence/);
  await assert.rejects(h.service.codigo('owner','unissued@gmail.com',0),/não pertence/);assert.equal(h.calls.length,1);
});

test('Outlook/Hotmail usam plus e rejeita provedor ou resposta diferente do pedido',async()=>{
  for(const provider of ['outlook','hotmail']){
    const h=setup({response:async()=>({ok:true,json:async()=>({email:'user+test@'+provider+'.com'})})});
    await h.service.gerar('u',provider);assert.equal(h.calls[0].url,'https://temp.tf/api/account?plus=1&providers='+provider);
  }
  const h=setup();await assert.rejects(h.service.gerar('u','evil'),/Escolha/);assert.equal(h.calls.length,0);
  await assert.rejects(h.service.gerar('u','outlook'),/provedor escolhido/);
});

test('consulta inbox por POST, extrai código e reutiliza cache sem reenviar código usado',async()=>{
  let h;h=setup({response:async url=>({ok:true,json:async()=>url.includes('/account')?{email:'user+test@gmail.com'}:{data:[message(h.now())]}})});
  await h.service.gerar('u');h.advance(2000);const result=await h.service.codigo('u','user+test@gmail.com',h.now()-1000);
  assert.equal(result.codigo,'123456');assert.equal(h.calls[1].options.method,'POST');assert.deepEqual(JSON.parse(h.calls[1].options.body),{email:'user+test@gmail.com'});
  const repeat=await h.service.codigo('u','user+test@gmail.com',0,['123456']);assert.equal(repeat.codigo,undefined);assert.equal(h.calls.length,2);
  assert.doesNotMatch(JSON.stringify(h.data),/Confirm your|<p>|attachments/);
  h.advance(12001);await h.service.codigo('u','user+test@gmail.com',0,['123456']);assert.equal(h.calls.length,3);
});

test('ignora remetente falso, e-mail velho, data inválida, futuro e código ambíguo',async()=>{
  let h;h=setup({response:async url=>({ok:true,json:async()=>url.includes('/account')?{email:'user+test@gmail.com'}:{data:[
    message(h.now(),{from:'security@instagram.com.evil.example'}),message(h.now()-100000),message(h.now(),{date:'invalid'}),message(h.now()+400000),message(h.now(),{body:'Codes 123456 and 654321'}),
  ]}})});
  await h.service.gerar('u');h.advance(2000);assert.equal((await h.service.codigo('u','user+test@gmail.com',h.now()-1000)).codigo,undefined);
});

test('429 respeita Retry-After e mantém cooldown ao reiniciar o worker',async()=>{
  const data={};const h=setup({data,response:async()=>({ok:false,status:429,headers:{get:()=> '90'}})});
  await assert.rejects(h.service.gerar('u'),/limite de consultas/);assert.equal(h.calls.length,1);
  await assert.rejects(h.service.gerar('u'),/aguarde/);assert.equal(h.calls.length,1);
  const restarted=setup({data});await assert.rejects(restarted.service.gerar('u'),/aguarde/);assert.equal(restarted.calls.length,0);
});

test('rate limiter serializa chamadas concorrentes e não muda licenças',async()=>{
  const h=setup();const results=await Promise.allSettled([h.service.gerar('u'),h.service.gerar('u')]);
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal(h.calls.length,1);
  assert.ok(Object.keys(h.data).every(k=>k.startsWith('temp-tf')));
});

test('erros de rede e JSON são claros sem revelar resposta bruta',async()=>{
  const h=setup({response:async()=>{throw Error('internal secret');}});await assert.rejects(h.service.gerar('u'),e=>/acessar o Temp.tf/.test(e.message)&&!e.message.includes('internal'));
  const j=setup({response:async()=>({ok:true,json:async()=>{throw Error('bad data');}})});await assert.rejects(j.service.gerar('u'),/resposta inválida/);
});

test('ponte encaminha geração Temp.tf e marcador sem permitir origem externa',async()=>{
  const events={},sent=[],window={dispatchEvent(){},postMessage(){},addEventListener:(t,f)=>events[t]=f};
  vm.runInNewContext(await readFile(new URL('../extensao-story/content-bridge.js',import.meta.url),'utf8'),{
    window,location:{origin:'https://hydrascale.vercel.app',protocol:'https:',hostname:'hydrascale.vercel.app'},
    document:{documentElement:{dataset:{}}},CustomEvent:class{},chrome:{runtime:{id:'ext',sendMessage:async m=>{sent.push(m);return {ok:true};}}},
  });
  const send=data=>events.message({source:window,origin:'https://hydrascale.vercel.app',data});
  send({tipo:'ESTUDIO_MAT_TEMP_EMAIL',ownerKey:'u/i/c',requestId:'r',provedor:'hotmail'});
  assert.equal(sent[0].provedor,'hotmail');assert.equal(sent[0].tipo,'ESTUDIO_MAT_TEMP_EMAIL');
  send({tipo:'ESTUDIO_MAT_START',requestId:'s',contas:[{email:'a+test@hotmail.com',username:'ana',tempTf:true,secret:'não transmitir'}]});
  assert.equal(sent[1].contas[0].tempTf,true);assert.equal(sent[1].contas[0].secret,undefined);
  events.message({source:window,origin:'https://evil.example',data:{tipo:'ESTUDIO_MAT_TEMP_EMAIL',requestId:'e'}});assert.equal(sent.length,2);
});

test('clique Gerar e-mail chama só o Companion e adiciona endereço conectado por API',async()=>{
  const saved=Object.fromEntries(['document','window','setInterval','setTimeout'].map(k=>[k,globalThis[k]]));
  const docEvents={},winEvents={},calls=[];const state={aba:'maturador',loginUsuario:{id:'u'},integracaoId:'i',contaId:'c',maturador:{}};
  const a=estadoInstagram(state);a.config.modo='nova';a.config.dominioCompra='temp.tf';a.config.provedorTemp='hotmail';
  const win={location:{origin:'https://hydrascale.vercel.app'},addEventListener:(t,f)=>winEvents[t]=f,removeEventListener:t=>delete winEvents[t],postMessage:m=>{
    calls.push(m);winEvents.message({source:win,origin:win.location.origin,data:{tipo:'ESTUDIO_MAT_RESULT',requestId:m.requestId,resultado:{ok:true,email:'temp+trial@hotmail.com'}}});
  }};
  try{
    globalThis.window=win;globalThis.document={addEventListener:(t,f)=>{(docEvents[t]||=[]).push(f);},getElementById:()=>null,querySelectorAll:()=>[],querySelector:()=>null};
    globalThis.setInterval=()=>0;globalThis.setTimeout=(f,ms)=>ms<1000?0:saved.setTimeout(f,ms);
    instalarPreparacaoInstagram(state,()=>{},()=>{},()=>{throw Error('Não chamar Hydra SMS');});
    for(const f of docEvents.click)f({target:{closest:()=>({dataset:{matAuto:'hydra-comprar'}})}});
    for(let n=0;n<10&&a.busy;n++)await new Promise(r=>setImmediate(r));
    assert.equal(a.busy,false);assert.equal(calls.length,1);assert.equal(calls[0].tipo,'ESTUDIO_MAT_TEMP_EMAIL');assert.equal(calls[0].provedor,'hotmail');
    assert.equal(a.config.contas.length,1);assert.equal(a.config.contas[0].email,'temp+trial@hotmail.com');assert.equal(a.config.contas[0].tempTf,true);assert.equal(a.config.contas[0].hydra,undefined);
  }finally{Object.assign(globalThis,saved);}
});
