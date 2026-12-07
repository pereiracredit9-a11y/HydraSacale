import test from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {IntegrationManager} from '../lib/integration-manager.mjs';
import {pastas} from '../lib/util.mjs';
import {trocarUsuarioLocal} from '../public/js/dashboard.mjs';

const raw=[{_id:'ig-1',platform:'instagram',username:'luizarocha2955'},{_id:'ig-2',platform:'instagram',username:'vitorianovaes862'}];
async function fixture(t){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'hydra-usuario-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));const options={env:{},makeClient:()=>({contas:async()=>structuredClone(raw),perfis:async()=>[]})};const m=new IntegrationManager(pastas(dir),options);const i=await m.criar('owner-a',{nome:'Contas',token:'fixture-usuario-token-123456'});return{dir,options,m,i};}

test('@ editado aparece no painel, sobrevive a reiniciar e a atualizar a conexão',async t=>{
  const{dir,options,m,i}=await fixture(t);
  assert.deepEqual(await m.renomearConta('owner-a',{id:i.id,conta:'ig-1',usuario:'@Jorge.Silva_01'}),{usuario:'jorge.silva_01'});
  const restart=new IntegrationManager(pastas(dir),options);
  let rows=await restart.listar('owner-a');
  assert.equal(rows[0].contas[0].usuario,'jorge.silva_01');assert.equal(rows[0].contas[0].usuarioEditado,true);
  assert.equal(rows[0].contas[1].usuario,'vitorianovaes862');
  await restart.atualizar('owner-a',i.id);
  rows=await restart.listar('owner-a');
  assert.equal(rows[0].contas[0].usuario,'jorge.silva_01');
});

test('@ vazio ou igual ao do provedor volta ao automático',async t=>{
  const{m,i}=await fixture(t);
  await m.renomearConta('owner-a',{id:i.id,conta:'ig-1',usuario:'novo.nome'});
  assert.deepEqual(await m.renomearConta('owner-a',{id:i.id,conta:'ig-1',usuario:''}),{usuario:'luizarocha2955'});
  let rows=await m.listar('owner-a');assert.equal(rows[0].contas[0].usuario,'luizarocha2955');assert.equal(rows[0].contas[0].usuarioEditado,undefined);
  await m.renomearConta('owner-a',{id:i.id,conta:'ig-1',usuario:'LuizaRocha2955'});
  rows=await m.listar('owner-a');assert.equal(rows[0].contas[0].usuarioEditado,undefined);
});

test('@ inválido, outro dono ou conta inexistente são recusados',async t=>{
  const{m,i}=await fixture(t);
  for(const usuario of ['tem espaço','.comeca','termina.','dois..pontos','x'.repeat(31),'acentuação'])await assert.rejects(m.renomearConta('owner-a',{id:i.id,conta:'ig-1',usuario}),/letras, números/);
  await assert.rejects(m.renomearConta('owner-b',{id:i.id,conta:'ig-1',usuario:'ok'}),e=>e.status===404);
  await assert.rejects(m.renomearConta('owner-a',{id:i.id,conta:'nao-existe',usuario:'ok'}),e=>e.status===404);
});

test('foto do Maturador aceita o @ novo depois da edição',async t=>{
  const{m,i}=await fixture(t);
  await m.renomearConta('owner-a',{id:i.id,conta:'ig-1',usuario:'jorge.silva'});
  const PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
  await m.atualizarFotoConta('owner-a',{id:i.id,conta:'ig-1',usuario:'jorge.silva',foto:PNG});
  assert.equal((await m.listar('owner-a'))[0].contas[0].foto,PNG);
});

test('painel troca o @ na hora em todas as listas da conta',()=>{
  const contas=[{integracao:'i1',conta:'ig-1',usuario:'velho'},{integracao:'i1',conta:'ig-2',usuario:'outra'}],dados=[{integracao:'i1',conta:'ig-1',usuario:'velho'}];
  trocarUsuarioLocal([contas,dados,null],'i1/ig-1','novo');
  assert.deepEqual([contas[0].usuario,contas[1].usuario,dados[0].usuario],['novo','outra','novo']);
});

test('voltar para a Visão geral busca as campanhas de novo (campanha montada depois aparece)',async t=>{
  const {montarDashboard}=await import('../public/js/dashboard.mjs');
  const pedidos=[],api=async rota=>{pedidos.push(rota);return rota==='biblioteca'?{campanhas:[]}:rota==='dashboard/contas'?{contas:[],inativas:[]}:{};};
  const S={loginUsuario:{id:'dono-campanha-teste'}},agora=Date.now();
  t.mock.method(Date,'now',()=>agora);
  montarDashboard(S,api);await new Promise(r=>setTimeout(r,20));
  const primeira=pedidos.filter(r=>r==='biblioteca').length;assert.equal(primeira,1);
  montarDashboard(S,api);await new Promise(r=>setTimeout(r,20));
  assert.equal(pedidos.filter(r=>r==='biblioteca').length,1,'logo em seguida não repete');
  Date.now.mock.mockImplementation(()=>agora+16000);
  montarDashboard(S,api);await new Promise(r=>setTimeout(r,20));
  assert.equal(pedidos.filter(r=>r==='biblioteca').length,2,'depois de 15 s busca de novo');
});

test('tempo para acabar mostra os dias restantes',async()=>{
  const {diasRestantes}=await import('../public/js/dashboard.mjs');
  assert.equal(diasRestantes(10*86400000),'faltam 10 dias · ');
  assert.equal(diasRestantes(9.2*86400000),'faltam 10 dias · ');
  assert.equal(diasRestantes(3600000),'menos de 1 dia · ');
  assert.equal(diasRestantes(0),'');
});
