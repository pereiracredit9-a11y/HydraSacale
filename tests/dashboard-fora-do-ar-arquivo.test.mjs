import test from 'node:test';
import assert from 'node:assert/strict';
import {contaForaDoAr,totaisPorDia,mesclarDias,guardarArquivoDia,arquivoDashboard} from '../lib/dashboard.mjs';
import {postadasSaidas,progressoCampanha} from '../public/js/library-plans.mjs';

const agora=Date.parse('2026-12-05T23:00:00Z');
const item=(status,erro,h)=>({status,erro,atualizadoEm:new Date(agora-h*3600000).toISOString()});

test('conta fora do ar: última tentativa recusada por restrição e nada saiu depois',()=>{
  const r=contaForaDoAr([item('publicado','',5),item('erro','The Instagram account is restricted (422)',1)],agora);
  assert.equal(r.titulo,'Restrita');assert.match(r.motivo,/restricted/);
  assert.equal(contaForaDoAr([item('erro','The Instagram account is restricted',3),item('publicado','',1)],agora),null,'postou depois: voltou');
  assert.equal(contaForaDoAr([item('erro','timeout ao enviar',1)],agora),null,'erro comum não derruba');
  assert.equal(contaForaDoAr([item('erro','Account disabled',100)],agora),null,'erro velho (>3 dias) não conta');
  assert.equal(contaForaDoAr([item('erro','user suspended',1)],agora).titulo,'Suspensa');
});

test('arquivo do dia guarda o maior valor e não apaga quando a leitura volta vazia',()=>{
  const d=totaisPorDia([{dia:'2026-12-05',views:100,curtidas:3,comentarios:1},{dia:'2026-12-05',views:50},{dia:'',views:9}]);
  assert.deepEqual(d['2026-12-05'],{posts:2,views:150,curtidas:3,comentarios:1});
  const a=mesclarDias({},d,'2026-12-05');assert.equal(a.mudou,true);
  const b=mesclarDias(a.dias,{},'2026-12-05');assert.equal(b.mudou,false);assert.equal(b.dias['2026-12-05'].views,150);
  const c=mesclarDias(a.dias,{'2026-12-05':{posts:1,views:90}},'2026-12-05');assert.equal(c.mudou,false,'leitura menor não reduz');
  const v=mesclarDias({'2026-01-01':{views:1}},{},'2026-12-05');assert.equal(v.dias['2026-01-01'],undefined,'poda dias antigos');
});

test('conta desconectada continua no total do período pelo arquivo',async()=>{
  const m=new Map(),ws={ler:async(t,o,p)=>m.has(t+'|'+o)?structuredClone(m.get(t+'|'+o)):p,salvar:async(t,o,v)=>{m.set(t+'|'+o,structuredClone(v));return v;}};
  const conta={integracao:'i1',conta:'a',usuario:'valdir05'};
  await guardarArquivoDia(ws,'dono-1',conta,[{dia:'2026-12-05',views:3606,curtidas:10,comentarios:2},{dia:'2026-12-04',views:5}],'2026-12-05');
  const hoje=await arquivoDashboard(null,'dono-1',null,{periodo:'hoje'},new Date(agora),ws);
  assert.equal(hoje.contas.length,1);assert.deepEqual(hoje.contas[0].totais,{posts:1,views:3606,curtidas:10,comentarios:2});
  const ontem=await arquivoDashboard(null,'dono-1',null,{periodo:'ontem'},new Date(agora),ws);
  assert.equal(ontem.contas[0].totais.views,5);
  assert.deepEqual((await arquivoDashboard(null,'outro-dono',null,{periodo:'hoje'},new Date(agora),ws)).contas,[]);
});

test('conta removida da campanha: o que já tinha postado segue em Já postadas',()=>{
  const c={status:'ativa',agenda:{'i1/a':['2026-12-05T10:00','2026-12-05T11:00','2026-12-07T10:00']},saidas:{'i1/b':{lista:['2026-12-05T10:00','2026-12-05T11:00','2026-12-06T10:00'],em:'2026-12-05T12:00:00'}}};
  assert.equal(postadasSaidas(c),2);
  const p=progressoCampanha(c,new Date('2026-12-05T12:30:00'));
  assert.equal(p.postadas,4);assert.equal(p.total,5);assert.equal(p.restantes,1);
});

test('relatório do dia: o total guardado pelo ranking é o piso do painel (conta que saiu não derruba o dia)',async()=>{
  const {anotarViews,relatorioDias}=await import('../lib/ranking-geral.mjs');
  const {comRelatorio}=await import('../public/js/dashboard.mjs');
  const m=new Map(),ws={ler:async(t,o,p)=>m.has(t+'|'+o)?structuredClone(m.get(t+'|'+o)):p,salvar:async(t,o,v)=>{m.set(t+'|'+o,structuredClone(v));return v;}};
  await anotarViews(ws,'d1',{dia:'2026-11-30',views:500,posts:20,contas:13});
  await anotarViews(ws,'d1',{dia:'2026-12-05',views:113475,posts:156,contas:13});
  await anotarViews(ws,'d1',{dia:'2026-12-05',views:3954,posts:25,contas:3});
  const hoje=await relatorioDias(ws,'d1','2026-12-05','2026-12-05');
  assert.deepEqual([hoje.views,hoje.posts],[113475,156],'o dia não cai quando as contas saem');
  assert.equal((await relatorioDias(ws,'d1','2026-11-30','2026-11-30')).views,500,'mês anterior continua guardado');
  const s=comRelatorio({views:3954,posts:25},hoje,{});assert.deepEqual([s.views,s.posts,s.doRelatorio],[113475,156,true]);
  assert.equal(comRelatorio({views:3954,posts:25},hoje,{filtro:'i/a'}).views,3954,'filtro de conta mostra só a conta');
});
