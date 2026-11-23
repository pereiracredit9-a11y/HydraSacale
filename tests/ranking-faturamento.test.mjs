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
  return new UserWorkspace({base,cloud:false});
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
  assert.ok(vRankingFaturamento({periodo:"mes",rk:{rows:[],eu:null},perfil:{}}).includes("Ninguém no ranking neste mês"));
  assert.ok(!vRankingFaturamento({rk:{rows:[{posicao:1,nick:"<img onerror=x>",centavos:1,foto:""}]},perfil:{}}).includes("<img onerror"));
});
