import test from 'node:test';
import assert from 'node:assert/strict';
import {escolherContextoConta,vContaAtiva} from '../public/js/account-switcher.mjs';
const lista=[{id:'vazia',criadoEm:'2020-01-01',contas:[]},{id:'nova',criadoEm:'2026-12-01',contas:[{id:'n',ativa:true}]},{id:'antiga',criadoEm:'2026-10-01',contas:[{id:'a',usuario:'antiga',rede:'instagram',provider:'instagram',ativa:true}]}];
test('sem seleção usa conexão ativa mais antiga mesmo com lista invertida',()=>{
  assert.deepEqual(escolherContextoConta(lista),{integracaoId:'antiga',contaId:'a'});
  assert.deepEqual(escolherContextoConta([...lista].reverse()),{integracaoId:'antiga',contaId:'a'});
});
test('seleção salva vazia, removida ou inativa cai na conta ativa mais antiga',()=>{
  for(const salvo of [['vazia','x'],['apagada','x'],['pausada','p']])assert.deepEqual(escolherContextoConta([...lista,{id:'pausada',contas:[{id:'p',ativa:false}]}],{},salvo),{integracaoId:'antiga',contaId:'a'});
});
test('preserva escolha manual válida e contexto salvo válido',()=>{
  assert.deepEqual(escolherContextoConta(lista,{integracaoId:'nova',contaId:'n'},['antiga','a']),{integracaoId:'nova',contaId:'n'});
  assert.deepEqual(escolherContextoConta(lista,{},['nova','n']),{integracaoId:'nova',contaId:'n'});
});
test('data de conexão identifica perfil anterior à importação da integração',()=>{
  const i=[...lista,{id:'importada',criadoEm:'2026-12-01',contas:[{id:'primeira',ativa:true,conectadaEm:'2026-01-01'}]}];
  assert.deepEqual(escolherContextoConta(i),{integracaoId:'importada',contaId:'primeira'});
});
test('sem conexões não inventa perfil; padrão oficial aparece na lateral mesmo com estado demo antigo',()=>{
  assert.deepEqual(escolherContextoConta([]),{integracaoId:null,contaId:null});
  const s={integracoes:lista,...escolherContextoConta(lista),estado:{demo:true}};
  const html=vContaAtiva(s,String);assert.match(html,/@antiga/);assert.match(html,/API oficial/);assert.doesNotMatch(html,/Conta desconectada/);
});

import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
test('carregamento real recupera contexto inválido e persiste a conta mais antiga',async()=>{
  const fonte=await readFile(new URL('../public/js/app.mjs',import.meta.url),'utf8');
  const trecho=fonte.slice(fonte.indexOf('async function carregarIntegracoes()'),fonte.indexOf('async function trocarContexto('));
  const gravados=[];const S={loginUsuario:{id:'dono'},integracaoId:'vazia',contaId:'apagada'};
  const sandbox={S,escolherContextoConta,api:async p=>{assert.equal(p,'integracoes');return {integracoes:lista};},lerLocal:()=> 'vazia/apagada',gravarLocal:(...a)=>gravados.push(a)};
  vm.createContext(sandbox);await vm.runInContext(trecho+';carregarIntegracoes()',sandbox);
  assert.equal(S.integracaoId,'antiga');assert.equal(S.contaId,'a');assert.equal(S.integracoesErro,null);
  assert.deepEqual(gravados,[['estudio-contexto-dono','antiga/a']]);
});
