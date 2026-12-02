import test from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {IntegrationManager} from '../lib/integration-manager.mjs';
import {pastas} from '../lib/util.mjs';
import {Zernio} from '../lib/zernio.mjs';

test('desconecta apenas a conta escolhida e recusa outro dono antes de chamar provedor',async t=>{
  const raiz=await fs.mkdtemp(path.join(os.tmpdir(),'hydra-disconnect-'));
  t.after(()=>fs.rm(raiz,{recursive:true,force:true}));
  const chamadas=[];let falhar=false;
  const m=new IntegrationManager(pastas(raiz),{env:{},makeClient:()=>({contas:async()=>['a','b'].map(_id=>({_id,platform:'instagram',username:_id})),perfis:async()=>[],desconectarConta:async id=>{chamadas.push(id);if(falhar)throw Object.assign(Error('indisponível'),{status:503});}})});
  const r=await m.criar('dono',{nome:'Teste',token:'fixture-token-123456789'});
  await assert.rejects(m.desconectarConta('outro',{id:r.id,conta:'a'}),e=>e.status===404);
  await assert.rejects(m.desconectarConta('dono',{id:r.id,conta:'fora'}),e=>e.status===404);
  assert.deepEqual(chamadas,[]);
  falhar=true;await assert.rejects(m.desconectarConta('dono',{id:r.id,conta:'a'}),/indisponível/);
  assert.equal((await m.listar('dono'))[0].contas.length,2);
  falhar=false;await m.desconectarConta('dono',{id:r.id,conta:'a'});
  assert.deepEqual((await m.listar('dono'))[0].contas.map(c=>c.id),['b']);
  await assert.rejects(m.contexto('dono',r.id,'a'),e=>e.status===404);
  const reiniciado=new IntegrationManager(pastas(raiz),{env:{}});
  assert.deepEqual((await reiniciado.listar('dono'))[0].contas.map(c=>c.id),['b']);
});
test('cliente Zernio desconecta pelo endpoint da conta',async()=>{
  const z=new Zernio('fixture');let chamada;
  z.req=async(...args)=>{chamada=args;return {dados:{ok:true}};};
  await z.desconectarConta('abc');assert.deepEqual(chamada,['DELETE','/v1/accounts/abc']);
});
