import test from "node:test";
import assert from "node:assert/strict";
import {promises as fs} from "node:fs";
import path from "node:path";
import os from "node:os";
import {opcoesInstagram,normalizarReels,vReels} from "../public/js/instagram-reels.mjs";
import {Estudio} from "../lib/estudio.mjs";
import {pastas} from "../lib/util.mjs";
const video={redes:{instagram:true},midias:[{tipo:"video"}],instagram:{trial:true,graduationStrategy:"MANUAL"}};
test("Reel de teste usa trialParams documentado, com liberação manual como padrão",()=>{
  assert.deepEqual(opcoesInstagram(video),{shareToFeed:true,trialParams:{graduationStrategy:"MANUAL"}});
  assert.equal(normalizarReels().trial,false);
  assert.deepEqual(opcoesInstagram({...video,instagram:{trial:true,graduationStrategy:"SS_PERFORMANCE",shareToFeed:false}}),{shareToFeed:false,trialParams:{graduationStrategy:"SS_PERFORMANCE"}});
  assert.ok(!opcoesInstagram({...video,instagram:{trial:false}}).trialParams);
});
test("foto, carrossel, Story e estratégia desconhecida nunca viram Reel de teste",()=>{
  for(const it of [{...video,story:true},{...video,midias:[{tipo:"image"}]},{...video,midias:[{tipo:"video"},{tipo:"video"}]},{...video,instagram:{trial:true,graduationStrategy:"AUTOMATICO"}}]) assert.throws(()=>opcoesInstagram(it));
});
test("tela diferencia teste e Reel normal e explica a decisão de liberação",()=>{
  const html=vReels(video,s=>String(s));assert.match(html,/npIgTrial/);assert.match(html,/value="teste" selected/);assert.match(html,/value="MANUAL" selected/);assert.match(html,/SS_PERFORMANCE/);
});
test("motor persiste opção e envia Reels de teste ao Zernio sem fallback em caso de recusa",async t=>{
  const raiz=await fs.mkdtemp(path.join(os.tmpdir(),"estudio-trial-"));t.after(()=>fs.rm(raiz,{recursive:true,force:true}));
  const e=new Estudio(pastas(raiz)),cfg=await e.config();await e.gravarConfig({...cfg,chave:"sk_fixture_nao_real_123456789",contas:[{_id:"ig-fixture",platform:"instagram",username:"teste",isActive:true}]});
  let chamadas=[];e.cliente=()=>({criarPost:async b=>{chamadas.push(b);return{post:{_id:"post-fixture",status:"scheduled",platforms:[{platform:"instagram",status:"scheduled"}]}};}});
  const base={...video,titulo:"Teste de envio",legenda:{instagram:"Legenda de teste"},midias:[{arquivo:"video.mp4",tipo:"video",bytes:1000,w:1080,h:1920,dur:30,url:"https://cdn.example/video.mp4",remota:true}]};
  let it=await e.itens.criar(base);it=await e.itens.salvar({...it,...base});
  await e.agendar(it.id,{quando:"2027-01-15T15:00"});assert.equal(chamadas.length,1);assert.equal(chamadas[0].platforms[0].platformSpecificData.trialParams.graduationStrategy,"MANUAL");
  assert.equal((await e.itens.ler(it.id)).instagram.trial,true);
  await e.editarItem(it.id,{instagram:{trial:true,graduationStrategy:"SS_PERFORMANCE"}});assert.equal((await e.itens.ler(it.id)).instagram.graduationStrategy,"SS_PERFORMANCE");
  let recusas=0;e.cliente=()=>({criarPost:async()=>{recusas++;throw Object.assign(Error("Trial não permitido nesta conta"),{status:400});}});
  const outro=await e.itens.criar({...base,titulo:"Recusa"});await e.itens.salvar({...outro,...base});await assert.rejects(e.agendar(outro.id,{quando:"2027-01-16T15:00"}),/Trial não permitido/);assert.equal(recusas,1);
});
