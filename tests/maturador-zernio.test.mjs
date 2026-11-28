import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {IntegrationManager} from '../lib/integration-manager.mjs';
import {MaturadorZernio,paresZernio} from '../lib/maturador-zernio.mjs';
const key='sk_1234567890abcdef1234567890abcdef1234567890abcdef';
const pair=[{email:'dupla@outlook.com',username:'ana1'},{email:'segundo@outlook.com',username:'bia2'}];
async function fixture(t){
  const dados=await mkdtemp(path.join(os.tmpdir(),'foxpriv-zernio-'));t.after(()=>rm(dados,{recursive:true,force:true}));
  const world={email:pair[0].email,accounts:[],profiles:[],calls:[],keys:[]};
  const cli={contas:async()=>structuredClone(world.accounts),perfis:async()=>structuredClone(world.profiles),req:async(method,url,body,extras)=>{world.calls.push({method,url,body,extras});if(url==='/v1/users')return{dados:{currentUserId:'z1',users:[{_id:'z1',email:world.email}]}};if(url==='/v1/profiles'&&method==='POST'){const profile={_id:'p'+world.profiles.length,...body};world.profiles.push(profile);return{dados:{profile}};}throw Error('unexpected request');},urlConectar:async(_,id)=>'https://www.instagram.com/oauth/authorize?profile='+id};
  const manager=new IntegrationManager({dados},{env:{ZERNIO_TOKEN_ENCRYPTION_KEY:'only-tests-encryption-key-at-least-32-bytes'},makeClient:k=>{world.keys.push(k);return cli;}});
  return{service:new MaturadorZernio(manager),world,manager,dados};
}
test('duplas têm dois Instagrams diferentes e um login; reserva concorrente não aceita terceira vaga ou outro dono',async t=>{
  assert.deepEqual(paresZernio(pair),[{email:'dupla@outlook.com',usuarios:['ana1','bia2']}]);
  assert.throws(()=>paresZernio([...pair,...pair]),/diferente|usuários/);
  const {service}=await fixture(t);await service.emitir('u1',pair);
  await service.emitir('u1',pair);
  await assert.rejects(service.emitir('u2',pair),/outro usuário/);
  await assert.rejects(service.emitir('u1',[{email:pair[0].email,username:'terceira'}]),/duas vagas/);
});
test('chave é capturada uma vez, cifrada e reutilizada para dois perfis separados; repetição não cria outra integração',async t=>{
  const {service,world,manager,dados}=await fixture(t),{ticket}= (await service.emitir('u1',pair)).grupos[0];
  assert.equal((await service.operar({ticket,acao:'preparar',username:'ana1'})).precisaChave,true);
  const first=await service.operar({ticket,acao:'chave',username:'ana1',token:key});assert.match(first.authUrl,/instagram.com/);
  assert.equal((await service.operar({ticket,acao:'conferir',username:'ana1'})).pendente,true);
  world.accounts.push({_id:'ig1',platform:'instagram',username:'ana1',isActive:true});
  assert.equal((await service.operar({ticket,acao:'conferir',username:'ana1'})).concluido,true);
  const second=await service.operar({ticket,acao:'preparar',username:'bia2'});assert.match(second.authUrl,/profile=p1/);
  world.accounts.push({_id:'ig2',platform:'instagram',username:'bia2',isActive:true});
  assert.equal((await service.operar({ticket,acao:'conferir',username:'bia2'})).concluido,true);
  await service.operar({ticket,acao:'chave',username:'ana1',token:'sk_outrovalorquenuncadeveserusado'});
  assert.equal((await manager.registros('u1')).length,1);assert.equal(world.profiles.length,2);assert.ok(world.keys.every(k=>k===key));
  assert.ok(!(await readFile(path.join(dados,'integracoes-privadas.json'),'utf8')).includes(key));
  assert.ok(!JSON.stringify([first,second,await manager.listar('u1')]).includes(key));
});
test('bloqueia e-mail errado, @ fora da dupla, ticket adulterado e terceira conexão de qualquer plataforma',async t=>{
  const {service,world,manager}=await fixture(t),{ticket}=(await service.emitir('u1',pair)).grupos[0];
  await assert.rejects(service.operar({ticket:ticket+'x',acao:'chave',username:'ana1',token:key}),e=>e.status===401);
  await assert.rejects(service.operar({ticket,acao:'chave',username:'outro',token:key}),e=>e.status===403);
  world.email='outra@outlook.com';await assert.rejects(service.operar({ticket,acao:'chave',username:'ana1',token:key}),/não corresponde/);assert.equal((await manager.registros('u1')).length,0);
  world.email=pair[0].email;world.accounts=[{platform:'youtube',username:'x'},{platform:'instagram',username:'outro'}];
  await assert.rejects(service.operar({ticket,acao:'chave',username:'ana1',token:key}),/terceira conexão/);assert.equal(world.profiles.length,0);
});
test('segredos da extensão ficam em sessão confiável; renovar autorização preserva chave ainda não entregue',async()=>{
  const session={},access=[],ctx={chrome:{storage:{session:{get:async k=>({[k]:session[k]}),set:async o=>Object.assign(session,structuredClone(o)),setAccessLevel:async o=>access.push(o),remove:async k=>delete session[k]}}}};
  vm.runInNewContext(await readFile(new URL('../extensao-story/maturador-zernio.js',import.meta.url),'utf8'),ctx);const z=ctx.EstudioZernio;
  const groups=[{email:pair[0].email,usuarios:['ana1','bia2'],ticket:'a'.repeat(60)}];
  await z.guardar('job',groups,'https://hydrascale.vercel.app',pair);const secret=await z.ler('job');secret.grupos[0].token=key;
  await z.guardar('job',groups,'https://hydrascale.vercel.app',pair);assert.equal((await z.ler('job')).grupos[0].token,key);assert.equal(access[0].accessLevel,'TRUSTED_CONTEXTS');
  await assert.rejects(z.guardar('job',groups,'https://hydrascale.vercel.app',[{email:'wrong@outlook.com',username:'outro'}]),/dupla/);
  await z.apagar('job');assert.equal(await z.ler('job'),undefined);
});
test('Zernio fecha o plano após pré-maturação e exige profissional; relatório nunca inclui segredos',async()=>{
  const ctx={URL,Date};vm.runInNewContext(await readFile(new URL('../extensao-story/maturador-core.js',import.meta.url),'utf8'),ctx);
  const p=ctx.EstudioMaturadorCore.validar({modo:'nova',email:pair[0].email,username:'ana1',nome:'Ana',nascimento:'2000-01-01',navegar:true,conectarZernio:true});
  assert.equal(p.config.profissional,true);assert.equal(p.etapas.at(-1).id,'zernio');assert.ok(p.etapas.findIndex(e=>e.id==='navegacao')<p.etapas.findIndex(e=>e.id==='zernio'));
  const publicJob=ctx.EstudioMaturadorCore.resumo({id:'j',config:p.config,etapas:p.etapas,zernio:{token:key,ticket:'secret'}});assert.ok(!JSON.stringify(publicJob).includes(key));assert.ok(!JSON.stringify(publicJob).includes('secret'));
});
