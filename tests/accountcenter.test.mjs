import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../extensao-story/accountcenter-background.js',import.meta.url),'utf8');

function montar(respostas){
  const chamadas=[],urls=[];let i=0;
  const chrome={tabs:{update:async(id,o)=>{urls.push(o.url);return {};},get:async()=>({status:'complete'})},scripting:{executeScript:async({args})=>{chamadas.push(args[0]);return [{result:respostas(args[0],i++)}];}}};
  const ctx=vm.createContext({chrome,globalThis:{},setTimeout:f=>setTimeout(f,0),Promise,Error,Math,String,Array,Object,Number});ctx.globalThis=ctx;
  vm.runInContext(source,ctx);return {api:ctx.EstudioAccountCenter,chamadas,urls,contexto:ctx};
}
const ident=nome=>()=>Promise.resolve({username:nome()});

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
