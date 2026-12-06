import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const ler=f=>readFile(new URL('../extensao-story/'+f,import.meta.url),'utf8');
const lista=n=>Array.from({length:n},(_,i)=>({email:'conta'+i+'@gmail.com',username:'conta_'+i,pulaLogin:true}));

test('lote do maturador aceita até 50 contas (antes 20) e recusa 51',async()=>{
  const ctx={chrome:{},console};vm.runInNewContext(await ler('maturador-cadastro.js'),ctx);
  const {validar}=ctx.EstudioCadastro;
  assert.equal(validar(lista(21),'senha-padrao').length,21);
  assert.equal(validar(lista(50),'senha-padrao').length,50);
  assert.throws(()=>validar(lista(51),'senha-padrao'),/Informe de 1 a 50 contas nesta lista\./);
  assert.throws(()=>validar([],'senha-padrao'),/1 a 50/);
});

test('a ponte do painel repassa listas de até 50 contas (mesmo teto)',async()=>{
  const ponte=await ler('content-bridge.js');
  assert.match(ponte,/event\.data\.contas\.length <= 50/);
  assert.doesNotMatch(ponte,/event\.data\.contas\.length <= 20/);
});
