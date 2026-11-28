import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../extensao-story/accountcenter-background.js',import.meta.url),'utf8');

function montar(respostas){
  const chamadas=[],urls=[];let i=0;
  const chrome={tabs:{update:async(id,o)=>{urls.push(o.url);return {};},get:async()=>({status:'complete'})},scripting:{executeScript:async({args})=>{chamadas.push(args[0]);return [{result:respostas(args[0],i++)}];}}};
  const ctx=vm.createContext({chrome,globalThis:{},setTimeout:f=>setTimeout(f,0),Promise,Error,Math,String,Array,Object,Number});ctx.globalThis=ctx;
  vm.runInContext(source,ctx);return {api:ctx.EstudioAccountCenter,chamadas,urls,contexto:ctx};
}
const ident=nome=>()=>Promise.resolve({username:nome()});

test('PT-PT: atravessa cartão sem role, perfil e Nome de utilizador, salvando em Concluído',async()=>{
  const x=montar(()=>({}));let screen=0,saved='',searchChanged=false;
  const el=(innerText,click=()=>{},clickable=false)=>({innerText,click,disabled:false,getClientRects:()=>[{}],getAttribute:()=>null,closest(){return clickable?this:null;},dispatchEvent(){}});
  const card=el('contato@example.com\n1 perfil',()=>screen=1),count=el('1 perfil');count.parentElement=card;
  const profile=el('ana\nInstagram',()=>screen=2,true),row=el('Nome de utilizador',()=>screen=3,true);
  class Input{constructor(type='text'){this.type=type;this._value='ana';}set value(v){if(this.type==='search')searchChanged=true;this._value=v;}get value(){return this._value;}getClientRects(){return [{}];}getAttribute(){return null;}dispatchEvent(){}closest(){return null;}}
  const input=new Input(),search=new Input('search'),done=el('Concluído',()=>{saved=input.value;screen=4;},true);
  x.contexto.HTMLInputElement=Input;x.contexto.Event=Event;
  x.contexto.document={body:{innerText:''},querySelectorAll(q){
    if(q==='input')return screen===3?[search,input]:[search];
    if(q==='input[type="password"]'||q.startsWith('a[href*='))return [];
    if(q.includes(',div,span'))return screen===0?[count]:screen===1?[profile]:screen===2?[row]:screen===3?[done]:[];
    return screen===1?[profile]:screen===2?[row]:screen===3?[done]:[];
  }};
  const result=await x.api.passosNaPagina('ana.nova','ana','usuario',false);
  assert.equal(result.estado,'enviado');assert.equal(saved,'ana.nova');assert.equal(searchChanged,false);
});

test('Central não escolhe um perfil diferente quando há vários Instagram',async()=>{
  const x=montar(()=>({}));let clicks=0;
  const profile=name=>({innerText:name+'\nInstagram',getClientRects:()=>[{}],getAttribute:()=>null,click(){clicks++;}});
  const profiles=[profile('outra'),profile('outra2')];
  x.contexto.document={querySelectorAll:q=>q==='input'||q.startsWith('a[href*=')?[]:profiles};
  const result=await x.api.passosNaPagina('novo','ana','usuario',false);
  assert.equal(result.estado,'sem-linha');assert.equal(clicks,0);
});

test('Central de Contas: tenta variações até o Instagram aceitar e volta para o Instagram',async()=>{
  let salvo='ana';const x=montar(c=>{if(['luana.lima','luana.limb'].includes(c))return {estado:'indisponivel'};salvo=c;return {estado:'enviado'};});
  const r=await x.api.trocarUsuario({tabId:1,atual:'ana',alvo:'luana.lima',identidade:ident(()=>salvo),pausa:async()=>{}});
  assert.equal(r.concluido,true);assert.equal(r.usuarioFinal,'luana.limc');assert.deepEqual(Array.from(x.chamadas),['luana.lima','luana.limb','luana.limc']);
  assert.match(r.nota,/indisponível/);
  assert.match(x.urls[0],/accountscenter\.instagram\.com/);assert.match(x.urls.at(-1),/www\.instagram\.com\/accounts\/edit/);
});
test('Central de Contas: tela diferente do esperado vira erro claro com o que apareceu na tela',async()=>{
  const x=montar(()=>({estado:'sem-linha',visto:'Página inicial | Gerenciar conta'}));
  const r=await x.api.trocarUsuario({tabId:1,atual:'ana',alvo:'novo_nome',pausa:async()=>{}});
  assert.equal(r.erro,true);assert.match(r.nota,/Nome de usuário/);assert.match(r.nota,/Página inicial/);assert.equal(x.chamadas.length,1);
});
test('Central de Contas: rota direta que mudou retorna pela raiz e conclui pelo cartão',async()=>{
  let n=0;const x=montar(()=>++n===1?{estado:'sem-campo',visto:'Página inicial'}:{estado:'enviado'});
  x.contexto.EstudioInstagramSession={read:async()=>({user:{fbid:'17841400000000001'}})};
  const r=await x.api.trocarUsuario({tabId:1,atual:'ana',alvo:'nova_ana',identidade:ident(()=>'nova_ana'),pausa:async()=>{}});
  assert.equal(r.concluido,true);assert.match(x.urls[0],/\/profiles\//);assert.equal(x.urls[1],'https://accountscenter.instagram.com/?theme=dark');assert.equal(x.chamadas.length,2);
});
test('Central de Contas: enviado mas não confirmado pela sessão não é dado como feito',async()=>{
  const x=montar(()=>({estado:'enviado'}));
  const r=await x.api.trocarUsuario({tabId:1,atual:'ana',alvo:'novo_nome',identidade:ident(()=>'ana'),pausa:async()=>{}});
  assert.equal(r.erro,true);assert.match(r.nota,/não confirmou/);
});
test('Central de Contas: pedido de senha para e avisa',async()=>{
  const x=montar(()=>({estado:'senha'}));const r=await x.api.trocarUsuario({tabId:1,atual:'ana',alvo:'novo_nome',pausa:async()=>{}});
  assert.equal(r.erro,true);assert.match(r.nota,/senha/);
});
test('Central de Contas: @ e nome numa visita só voltam ao Instagram uma vez',async()=>{
  let salvo='ana';const x=montar(c=>{if(c==='novo_nome')salvo=c;return {estado:'enviado'};});
  const a=await x.api.trocarUsuario({tabId:1,atual:'ana',alvo:'novo_nome',voltar:false,identidade:ident(()=>salvo),pausa:async()=>{}});
  const b=await x.api.trocarNome({tabId:1,atual:'novo_nome',nome:'Ana Lima',pausa:async()=>{}});
  assert.equal(a.concluido,true);assert.equal(b.concluido,true);
  assert.equal(x.urls.filter(u=>u.includes('www.instagram.com/accounts/edit')).length,1);
});

test('Central de Contas: o id do perfil é lido uma vez e reaproveitado na troca do nome',async()=>{
  let salvo='ana',leituras=0;const x=montar(c=>{if(c==='novo_nome')salvo=c;return {estado:'enviado'};});
  x.api; const ctx=x.contexto;ctx.EstudioInstagramSession={read:async()=>{leituras++;return {user:{fbid:'17841400000000000'}};}};
  const a=await x.api.trocarUsuario({tabId:1,atual:'ana',alvo:'novo_nome',voltar:false,identidade:ident(()=>salvo),pausa:async()=>{}});
  await x.api.trocarNome({tabId:1,atual:'novo_nome',nome:'Ana',perfilId:a.perfilId,pausa:async()=>{}});
  assert.equal(leituras,1);assert.equal(x.urls.length,3);assert.match(x.urls[1],/17841400000000000\/name/);
});
