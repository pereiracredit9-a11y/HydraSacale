import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm,mkdir,writeFile} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {UserWorkspace} from "../lib/user-workspace.mjs";
import {pastas} from "../lib/util.mjs";
import {vRankingFaturamento,brl} from "../public/js/ranking-view.mjs";
const pago=(usuario_id,centavos,pago_em,extra={})=>({id:Math.random().toString(36),usuario_id,centavos,status:"paid",pago_em,...extra});
async function montar(t){
  const raiz=await mkdtemp(path.join(os.tmpdir(),"estudio-rank-"));t.after(()=>rm(raiz,{recursive:true,force:true}));
  const base=pastas(raiz);await mkdir(path.join(base.dados,"workspace","perfis"),{recursive:true});
  const perfil=(uid,p)=>writeFile(path.join(base.dados,"workspace","perfis",uid+".json"),JSON.stringify({nick:"",arroba:"",foto:"",participar:false,...p}));
  const pedidos=[pago("ana",56190,"2026-11-23T13:00:00Z"),pago("ana",1000,"2026-11-10T13:00:00Z"),pago("bia",30000,"2026-11-23T15:00:00Z"),pago("caio",99999,"2026-11-23T16:00:00Z"),pago("dani",88000,"2026-11-23T17:00:00Z",{moeda:"EUR"}),pago("eva",5000,"2026-11-23T18:00:00Z"),{...pago("fabio",70000,"2026-11-23T18:00:00Z"),status:"waiting"},pago("gui",2000,"2026-10-30T12:00:00Z")];
  await writeFile(path.join(base.dados,"pagamentos-nxgate.json"),JSON.stringify({integracoes:[],pedidos,eventos:[]}));
  await perfil("ana",{nick:"Cleidson Cortez",participar:true});await perfil("bia",{nick:"Bia",arroba:"bia.ofc",participar:true});await perfil("caio",{nick:"Caio",participar:false});await perfil("eva",{nick:"Eva",participar:true});
  return new UserWorkspace({base,cloud:false,rankingInicial:false});
}
test("ranking de faturamento soma só pagamentos confirmados em reais, respeita o dia e o mês e a privacidade",async t=>{
  const w=await montar(t),dia=await w.rankingFaturamento("dia","2026-11-23","bia");
  assert.deepEqual(dia.rows.map(r=>[r.posicao,r.nick,r.centavos]),[[1,"Cleidson Cortez",56190],[2,"Bia",30000],[3,"Eva",5000]]);
  assert.equal(dia.rows[1].meu,true);assert.equal(dia.eu.posicao,2);assert.equal(dia.eu.centavos,30000);
  assert.ok(!dia.rows.some(r=>r.nick==="Caio"),"perfil privado não aparece");
  const mes=await w.rankingFaturamento("mes","2026-11-23","caio");
  assert.equal(mes.rows[0].centavos,57190);assert.equal(mes.rows.length,3);assert.equal(mes.eu.privado,true);assert.equal(mes.eu.centavos,99999);assert.equal(mes.eu.posicao,1);
  const ninguem=await w.rankingFaturamento("dia","2026-11-23","sem-vendas");assert.deepEqual(ninguem.eu,{posicao:0,centavos:0});
  assert.equal((await w.rankingFaturamento("dia","2026-12-05","ana")).rows.length,0);
});
test("tela do ranking: pódio 2-1-3, lista a partir da 4ª e posição da pessoa",()=>{
  const rows=[1,2,3,4,5].map(n=>({posicao:n,nick:"Pessoa "+n,arroba:"",foto:"",centavos:100000/n,meu:n===5}));
  const html=vRankingFaturamento({periodo:"dia",rk:{dia:"2026-11-23",rows,eu:{posicao:5,centavos:20000}},perfil:{nick:"Pessoa 5",participar:true}});
  assert.ok(html.indexOf("rk-l2")<html.indexOf("rk-l1")&&html.indexOf("rk-l1")<html.indexOf("rk-l3"));
  assert.equal((html.match(/class="rk-linha/g)||[]).length,3);assert.ok(html.includes(brl(20000))&&html.includes("SUA POSIÇÃO")&&html.includes('data-growth="periodo"'));
  assert.ok(vRankingFaturamento({periodo:"semana",rk:{rows:[],eu:null},perfil:{}}).includes("Ninguém no ranking esta semana"));assert.ok(vRankingFaturamento({periodo:"dia",rk:{rows:[],eu:null},perfil:{}}).includes("Ninguém no ranking hoje"));
  assert.ok(!vRankingFaturamento({rk:{rows:[{posicao:1,nick:"<img onerror=x>",centavos:1,foto:""}]},perfil:{}}).includes("<img onerror"));
});
import {centavosDeTexto,perfilRanking} from "../lib/user-workspace.mjs";
test("faturamento informado: aceita formatos brasileiros e só vale na data informada",()=>{
  assert.equal(centavosDeTexto("16.480,00"),1648000);assert.equal(centavosDeTexto("561,90"),56190);assert.equal(centavosDeTexto("561,9"),56190);assert.equal(centavosDeTexto("1200"),120000);assert.equal(centavosDeTexto("7.215"),721500);assert.equal(centavosDeTexto("4360.50"),436050);assert.equal(centavosDeTexto(""),0);assert.equal(centavosDeTexto("abc"),0);
  assert.throws(()=>perfilRanking({fatDia:"1e9"}),/só números/);
});
test("ranking: o que a pessoa informa entra com selo declarado; pagamentos maiores prevalecem; lançamentos do administrador entram na soma",async t=>{
  const w=await montar(t),dia="2026-11-23";
  await w.salvarPerfil("hugo",{nick:"Hugo",arroba:"hugo.gdh",participar:true,fatDia:"900,00",fatMes:"20.000,00"},dia);
  await w.salvarPerfil("ana",{nick:"Cleidson Cortez",participar:true,fatDia:"100,00"},dia); // pagamentos confirmados (561,90) são maiores
  await w.salvarRankingManual("admin@x.com",{participantes:[{nick:"Boris",arroba:"@Boris.gdh",foto:"/img/ranking/boris.png",lancamentos:[{data:"2026-11-01",centavos:721500,nota:"mês"}]}]});
  const d=await w.rankingFaturamento("dia",dia,"hugo");
  assert.deepEqual(d.rows.map(r=>[r.nick,r.centavos,r.origem]),[["Hugo",90000,"declarado"],["Cleidson Cortez",56190,"confirmado"],["Bia",30000,"confirmado"],["Eva",5000,"confirmado"]]);
  assert.equal(d.eu.posicao,1);
  const m=await w.rankingFaturamento("mes",dia,"hugo");assert.deepEqual(m.rows.slice(0,3).map(r=>[r.nick,r.centavos]),[["Hugo",2000000],["Boris",721500],["Cleidson Cortez",57190]]);
  assert.equal((await w.rankingFaturamento("dia","2026-11-24","hugo")).rows.filter(r=>r.origem==="declarado").length,0,"o valor informado ontem não vale hoje");
  await assert.rejects(()=>w.salvarRankingManual("a",{participantes:[{nick:"X",foto:"https://evil.example/x.png",lancamentos:[]}]}),/Foto inválida/);
  await assert.rejects(()=>w.salvarRankingManual("a",{participantes:[{nick:"X",lancamentos:[{data:"2026-11-01",centavos:-5}]}]}),/Valor inválido/);
  assert.equal((await w.rankingManual()).atualizadoPor,"admin@x.com");
});
import {comExemplo,participantesExemplo} from "../lib/ranking-exemplo.mjs";
test("prévia de exemplo: sete participantes fictícios marcados, abaixo dos lançamentos reais e sem tocar no ranking real",async t=>{
  const w=await montar(t),dia="2026-11-23";
  await w.salvarRankingManual("admin@x.com",{participantes:[{nick:"Cortez",arroba:"cortez.gdh",foto:"/img/ranking/cortez.png",lancamentos:[{data:dia,centavos:56190},{data:"2026-11-01",centavos:1591810}]}]});
  const real=await w.rankingFaturamento("dia",dia,"admin"),ex=comExemplo(real);
  assert.equal(participantesExemplo("dia").length,7);assert.ok(ex.exemplo&&ex.rows.filter(r=>r.exemplo).length===7&&ex.rows.every((r,i)=>r.posicao===i+1));
  assert.equal(ex.rows[0].centavos,56190,"o valor real de 561,90 continua em primeiro");
  assert.equal(real.exemplo,undefined);assert.ok(!real.rows.some(r=>r.exemplo),"o ranking real não recebe os fictícios");
  const mes=comExemplo(await w.rankingFaturamento("mes",dia,"admin"));assert.equal(mes.rows[0].nick,"Cortez");assert.equal(mes.rows[0].centavos,1648000);assert.ok(mes.rows.filter(r=>r.exemplo).every(r=>r.centavos<=70000));
});

import {RANKING_INICIAL,inicioSemana} from "../lib/user-workspace.mjs";
test("ranking: Cortes, Boris e Mateus já vêm lançados por padrão, valem só nas datas e o admin pode salvar outra lista",async t=>{
  const raiz=await mkdtemp(path.join(os.tmpdir(),"estudio-rank-padrao-"));t.after(()=>rm(raiz,{recursive:true,force:true}));
  const base=pastas(raiz);await mkdir(path.join(base.dados,"workspace","perfis"),{recursive:true});await writeFile(path.join(base.dados,"pagamentos-nxgate.json"),JSON.stringify({integracoes:[],pedidos:[],eventos:[]}));
  const w=new UserWorkspace({base,cloud:false});
  assert.equal(RANKING_INICIAL.length,3);assert.equal((await w.rankingManual()).padrao,true);
  const semana=await w.rankingFaturamento("semana","2026-11-23",null);
  assert.ok(semana.rows.every(r=>r.origem==="validado"));
  assert.deepEqual(semana.rows.map(r=>[r.posicao,r.nick,r.arroba,r.centavos,r.foto]),[[1,"Cortes","cortez.gdh",1648000,"/img/ranking/cortez.png"],[2,"Boris","boris.gdh",721500,"/img/ranking/boris.png"],[3,"Mateus","theus.gdh",436000,"/img/ranking/mateus.png"]]);
  const dia=await w.rankingFaturamento("dia","2026-11-23",null);assert.deepEqual(dia.rows.map(r=>[r.nick,r.centavos]),[["Boris",240500],["Mateus",145333],["Cortes",56190]],"hoje: 1/3 da semana para Boris e Mateus e 561,90 para o Cortez");
  assert.deepEqual((await w.rankingFaturamento("semana","2026-11-26",null)).rows.map(r=>r.centavos),[1648000,721500,436000],"vale a semana toda, de segunda a domingo");
  assert.equal((await w.rankingFaturamento("semana","2026-11-30",null)).rows.length,0,"a semana seguinte começa zerada");
  assert.deepEqual((await w.rankingFaturamento("mes","2026-11-23",null)).rows.map(r=>r.centavos),[1648000,721500,436000],"o mês nunca fica abaixo da semana");
  assert.equal((await w.rankingFaturamento("dia","2026-11-24",null)).rows.length,0,"o valor do dia 23 não vale no dia 24");
  assert.equal((await w.rankingFaturamento("mes","2026-12-02",null)).rows.length,0,"os lançamentos de novembro não valem em dezembro");assert.equal(inicioSemana("2026-11-29"),"2026-11-23");assert.equal(inicioSemana("2026-11-23"),"2026-11-23");assert.equal(inicioSemana("2026-12-02"),"2026-11-30");
  await w.salvarRankingManual("admin@x.com",{participantes:[]});const vazio=await w.rankingManual();assert.equal(vazio.padrao,undefined);assert.equal(vazio.participantes.length,0);
  assert.equal((await w.rankingFaturamento("mes","2026-11-23",null)).rows.length,0,"depois de salvar uma lista vazia, a lista inicial não volta");
});
