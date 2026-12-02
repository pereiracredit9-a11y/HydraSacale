import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {BioGrowth} from "../lib/bio-growth.mjs";
test("painel da Hydra Priv: telas, clientes ativos, Pix e taxa de aprovação",async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"bio-dash-")),agora=Date.now(),iso=ms=>new Date(agora-ms).toISOString();
  const ev=(visitante,tipo,alvo,ms,extra={})=>({id:visitante+tipo+alvo+ms,pagina_id:"p1",usuario_id:"u1",visitante,tipo,alvo,tela:"mobile",x:1,y:1,x2:0,y2:0,profundidade:0,criado_em:iso(ms),...extra});
  await fs.writeFile(path.join(dir,"bio-clientes.json"),JSON.stringify({leads:[],eventos:[ev("a","visita","pagina",60000),ev("a","checkout","botao-1",50000),ev("a","checkout","pix-gerado-1",40000),ev("b","visita","pagina",3*3600000),ev("b","rolagem","pagina",3*3600000,{profundidade:80}),ev("c","checkout","pix-gerado-1",2000)]}));
  await fs.writeFile(path.join(dir,"bio-paginas.json"),JSON.stringify([{id:"p1",usuario_id:"u1",slug:"minha-bio",ativa:true,config:{nome:"Minha bio"}},{id:"p2",usuario_id:"u1",slug:"rascunho",ativa:false,config:{}},{id:"x",usuario_id:"outro",slug:"alheia",ativa:true,config:{}}]));
  const g=new BioGrowth({cloud:false,base:{dados:dir}});
  const pedidos=[{pagina_id:"p1",status:"paid",centavos:1999,visitante:"a",pago_em:iso(1000),criado_em:iso(40000)},{pagina_id:"p1",status:"waiting",centavos:1999,visitante:"c",criado_em:iso(2000)},{pagina_id:"p1",status:"error",centavos:1999,criado_em:iso(2000)}];
  const d=await g.dashboard("u1",7,pedidos);
  assert.deepEqual([d.telas.total,d.telas.ativas],[2,1]);
  assert.equal(d.clientes.visitantes,3);assert.equal(d.clientes.ativosAgora,2);assert.equal(d.clientes.ativos24h,3);
  assert.equal(d.pix.gerados,2);assert.equal(d.pix.unicos,2);
  assert.deepEqual([d.pagamentos.pedidos,d.pagamentos.pagos,d.pagamentos.pendentes,d.pagamentos.receitaCentavos,d.pagamentos.taxaAprovacao],[2,1,1,1999,50]);
  // Sete dias corridos podem cruzar oito datas no fuso de Brasília.
  assert.ok(d.serie.length>=7&&d.serie.length<=8);assert.equal(d.telas.lista[0].nome,"Minha bio");
  assert.equal(d.clientes.profundidadeMedia,27);
});

test('resumo de páginas solicita somente nomes e flag de captura, sem configuração pesada',async()=>{
 let selecao,filtro;
 const g=new BioGrowth({cloud:true,base:{dados:'.'},db:{from:t=>{assert.equal(t,'estudio_bio_paginas');return {select:s=>{selecao=s;return {eq:async(...args)=>{filtro=args;return {data:[{id:'p',slug:'pagina',ativa:true,nome:'Minha bio',titulo:'Título',brindeAtivo:'true'}]};}};}};}}});
 const [r]=await g.paginasResumo('dono');assert.deepEqual(filtro,['usuario_id','dono']);
 assert.ok(selecao.includes('config->>nome'));assert.ok(!selecao.split(',').includes('config'));
 assert.deepEqual(r.config,{nome:'Minha bio',titulo:'Título',brinde:{ativo:true}});
});
