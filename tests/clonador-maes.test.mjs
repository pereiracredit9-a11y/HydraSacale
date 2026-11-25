import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {maesValidas,MAX_MAES} from '../lib/clonador.mjs';

const contas=[
  {integracao:'i1',conta:'a',usuario:'janice',rede:'instagram',ativa:true},
  {integracao:'i1',conta:'b',usuario:'donna',rede:'instagram',ativa:true},
  {integracao:'i2',conta:'c',usuario:'jason',rede:'instagram',ativa:true},
  {integracao:'i2',conta:'d',usuario:'velha',rede:'instagram',ativa:false},
];

test('mães ganham rótulo pela ordem: Mãe 01, Mãe 02…',()=>{
  const r=maesValidas([{integracao:'i1',conta:'a'},{integracao:'i2',conta:'c'}],contas);
  assert.deepEqual(r.map(m=>[m.rotulo,m.usuario]),[['Mãe 01','janice'],['Mãe 02','jason']]);
});

test('remove repetidas, contas inexistentes, desconectadas e ids inválidos',()=>{
  const r=maesValidas([
    {integracao:'i1',conta:'a'},{integracao:'i1',conta:'a'},   // repetida
    {integracao:'i9',conta:'x'},                                 // não existe
    {integracao:'i2',conta:'d'},                                 // desconectada
    {integracao:'../etc',conta:'a'},{integracao:'i1'},null,'lixo' // inválidas
  ],contas);
  assert.deepEqual(r.map(m=>m.conta),['a']);assert.equal(r[0].rotulo,'Mãe 01');
});

test('lista vazia, nula ou que não é lista não quebra',()=>{
  assert.deepEqual(maesValidas([],contas),[]);assert.deepEqual(maesValidas(null,contas),[]);
  assert.deepEqual(maesValidas({a:1},contas),[]);assert.deepEqual(maesValidas([{integracao:'i1',conta:'a'}],null),[]);
});

test('no máximo 10 mães; a ordem dos rótulos acompanha a lista salva',()=>{
  const muitas=Array.from({length:15},(_,i)=>({integracao:'i1',conta:'c'+i,usuario:'u'+i,ativa:true}));
  const r=maesValidas(muitas.map(({integracao,conta})=>({integracao,conta})),muitas);
  assert.equal(r.length,MAX_MAES);assert.equal(r[9].rotulo,'Mãe 10');assert.equal(r[0].conta,'c0');
});

test('a rota /api/clonador/maes existe (GET e PUT) e só aceita contas do dono',async()=>{
  const src=await readFile(new URL('../server.mjs',import.meta.url),'utf8');
  assert.match(src,/seg\[0\] === "clonador" && seg\[1\] === "maes" && seg\.length === 2/);
  assert.match(src,/userWorkspace\.ler\("clonador-maes", dono/);assert.match(src,/userWorkspace\.salvar\("clonador-maes", dono/);
  assert.match(src,/maesValidas\(\(await lerJSONCorpo\(req\)\)\.maes, contas\)/);
});

test('a Nova publicação mostra o seletor "Postar na conta mãe" e a tela do Clonador lista as mães',async()=>{
  const pub=await readFile(new URL('../public/js/publication-view.mjs',import.meta.url),'utf8');
  assert.match(pub,/Postar na conta mãe/);assert.match(pub,/data-acao=\\"npMae\\"|data-acao="npMae"/);
  assert.match(pub,/export function vPublicacao\(np, contas, esc, automacoes = \[\], maes = \[\]\)/);
  const app=await readFile(new URL('../public/js/app.mjs',import.meta.url),'utf8');
  for(const acao of ['escolherMae','removerMae','novaMaeSel','npMae'])assert.match(app,new RegExp('a === "'+acao+'"'));
  assert.match(app,/SUAS CONTAS MÃE/);
  // não desliga mais o clonador da outra mãe ao criar uma nova
  assert.ok(!app.includes('O clonador da conta mãe anterior foi desligado'));
});

test('uma conta não pode ser filha de duas mães nem filha e mãe ao mesmo tempo',async()=>{
  const app=await readFile(new URL('../public/js/app.mjs',import.meta.url),'utf8');
  assert.match(app,/Já é filha da /);assert.match(app,/"É a " \+ mae\.rotulo/);
  assert.match(app,/Essa conta já é filha da " \+ outra\.rotulo/);
});
