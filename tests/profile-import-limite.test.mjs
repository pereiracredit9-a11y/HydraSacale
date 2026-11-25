import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const src=await readFile(new URL('../public/js/profile-import-view.mjs',import.meta.url),'utf8');

test('o importador nunca fica parado para sempre: ler o arquivo e listar as contas têm limite de tempo',()=>{
  assert.match(src,/const comLimite=\(p,ms,msg\)=>new Promise/);
  assert.match(src,/comLimite\(organizarPerfis\(arquivos\),180000/);
  assert.match(src,/comLimite\(api\('clonador'\),25000/);
  assert.match(src,/comLimite\(organizarPerfis\(job\.arquivos\),180000/);
});

test('a fase de carregar as contas tem texto próprio (não parece que o ZIP travou)',()=>{
  assert.match(src,/Acervo lido\. Carregando as suas contas…/);
  assert.match(src,/tempo esgotado\)\. O acervo foi lido/);
});

test('a lógica do limite de tempo estoura com a mensagem e libera quando a promessa termina',async()=>{
  const comLimite=(p,ms,msg)=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(Error(msg)),ms);Promise.resolve(p).then(v=>{clearTimeout(t);res(v);},e=>{clearTimeout(t);rej(e);});});
  await assert.rejects(comLimite(new Promise(()=>{}),30,'demorou'),/demorou/);
  assert.equal(await comLimite(Promise.resolve(7),1000,'x'),7);
  await assert.rejects(comLimite(Promise.reject(Error('falhou')),1000,'x'),/falhou/);
});
