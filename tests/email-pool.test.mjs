import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {EmailPool} from '../lib/email-pool.mjs';
const env={EMAIL_POOL_ENCRYPTION_KEY:'chave-de-teste-exclusiva-do-pool-123456789'};
async function fixture(t,n=30){const dados=await mkdtemp(path.join(os.tmpdir(),'foxpriv-pool-'));t.after(()=>rm(dados,{recursive:true,force:true}));const pool=new EmailPool({cloud:false,base:{dados}},{env});await pool.importar(Array.from({length:n},(_,i)=>({email:'pool'+i+'@outlook.com',senha:'senha-teste-'+i})));return{pool,dados};}
test('60 credenciais são cifradas; a lista pública revela somente quantidade e itens do dono',async t=>{
  const {pool,dados}=await fixture(t,60);const text=await readFile(path.join(dados,'email-pool.json'),'utf8');assert.ok(!text.includes('senha-teste-'));
  const r=await pool.listar('a');assert.equal(r.disponiveis,60);assert.deepEqual(r.meus,[]);assert.ok(!JSON.stringify(r).includes('segredo'));
});
test('retiradas simultâneas não entregam um e-mail a duas pessoas; limite de 10 validado no servidor',async t=>{
  const {pool}=await fixture(t);for(const n of [0,11,-1,1.5,'10',null])await assert.rejects(pool.reservar('a',n),/1 a 10/);
  const results=await Promise.all(['a','b','c'].map(owner=>pool.reservar(owner,10)));const ids=results.flatMap(r=>r.reservados.map(x=>x.id));assert.equal(ids.length,30);assert.equal(new Set(ids).size,30);assert.equal((await pool.listar('x')).disponiveis,0);
  assert.equal((await pool.listar('a')).meus.length,10);assert.ok(!JSON.stringify(results).includes('segredo'));await assert.rejects(pool.reservar('d',1),/suficientes/);
});
test('uma credencial só é aberta ao dono e importar de novo não libera nem muda o dono',async t=>{
  const {pool}=await fixture(t,2),{reservados}=await pool.reservar('a',1),id=reservados[0].id;
  await assert.rejects(pool.credenciais('b',[id]),e=>e.status===403);const own=await pool.credenciais('a',[id]);assert.equal(own.contas[0].senha,'senha-teste-0');
  await pool.importar([{email:'pool0@outlook.com',senha:'outra-senha'}]);assert.equal((await pool.listar('a')).meus.length,1);assert.equal((await pool.credenciais('a',[id])).contas[0].senha,'senha-teste-0');
  await assert.rejects(pool.verificar('b',['pool0@outlook.com']),e=>e.status===403);
});
test('contador por e-mail é persistente e idempotente; a sexta conta é recusada',async t=>{
  const {pool,dados}=await fixture(t,1);await pool.reservar('a',1);
  const report=i=>pool.confirmar('a',{email:'pool0@outlook.com',username:'perfil'+i,registro:'job:'+i});
  await Promise.all([report(1),report(1),report(2)]);assert.equal((await pool.listar('a')).meus[0].criadas,2);
  await pool.verificar('a',Array(3).fill('pool0@outlook.com'));await assert.rejects(pool.verificar('a',Array(4).fill('pool0@outlook.com')),/5 cadastros/);
  await Promise.all([report(3),report(4),report(5)]);await assert.rejects(report(6),/5 contas/);
  const reload=new EmailPool({cloud:false,base:{dados}},{env});assert.equal((await reload.listar('a')).meus[0].criadas,5);
});
test('contador local da extensão não duplica confirmação e separa donos do Hydra Scale',async()=>{
  const stored={},ctx={chrome:{storage:{local:{get:async k=>({[k]:structuredClone(stored[k])}),set:async v=>Object.assign(stored,structuredClone(v))}}}};vm.runInNewContext(await readFile(new URL('../extensao-story/maturador-email-usage.js',import.meta.url),'utf8'),ctx);const u=ctx.EstudioEmailUsage;
  const owner='estudio-maturador-v1:https://seuestudio.vercel.app:user/integration/account';
  for(let i=0;i<5;i++)await u.registrar(owner,{email:'a.na+alias@gmail.com',username:'perfil'+i,registro:'j'+i});
  await u.registrar(owner,{email:'ana@gmail.com',username:'perfil1',registro:'j1'});
  await assert.rejects(u.conferir(owner,[{email:'ana@googlemail.com'}]),/5 cadastros/);
  await u.conferir(owner.replace(':user/',':outro/'),[{email:'ana@gmail.com'}]);assert.ok(!JSON.stringify(stored).includes('senha'));
});
test('excluir é definitivo: sai do pool privado, não volta com devolver, não abre credencial nem serve para cadastro',async t=>{
  const {pool}=await fixture(t,2);const {reservados}=await pool.reservar('a',2);const [x,y]=reservados;
  assert.deepEqual(await pool.descartar('b',[x.id]),{excluidos:0});
  assert.deepEqual(await pool.descartar('a',[x.id]),{excluidos:1});
  assert.deepEqual(await pool.descartar('a',[x.id]),{excluidos:0});
  const meus=(await pool.listar('a')).meus;assert.deepEqual(meus.map(c=>c.id),[y.id]);
  assert.equal((await pool.devolver('a',[x.id])).devolvidos,0);
  await assert.rejects(pool.credenciais('a',[x.id]),/não pertence/);
  await assert.rejects(pool.verificar('a',[x.email]),/excluído/);
  await assert.rejects(pool.reservar('c',1),/suficientes/);
  await assert.rejects(pool.descartar('a',[]),/Escolha/);
  assert.equal((await pool.credenciais('a',[y.id])).contas[0].email,y.email);
});
