import test from "node:test";
import assert from "node:assert/strict";
import {bumpsSelecionados,aplicarBumps} from "../lib/bio-bumps.mjs";
import {normalizarCrescimento,BUMPS_PRONTOS} from "../public/js/bio-growth-config.mjs";
import {renderBio} from "../public/js/bio-template.mjs";
test("order bump: o servidor soma só extras ativos da configuração publicada",()=>{
  const cfg=normalizarCrescimento({bumps:[{id:"ligacao-video",titulo:"Ligação de vídeo comigo",centavos:599,ativo:true},{id:"off",titulo:"Desligado",centavos:500,ativo:false},{id:"barato",titulo:"Barato demais",centavos:50}]});
  assert.deepEqual(cfg.bumps.map(b=>[b.id,b.ativo]),[["ligacao-video",true],["off",false],["barato",false]]);
  const sel=bumpsSelecionados(cfg,["ligacao-video","ligacao-video"]);
  assert.equal(sel.length,1);
  const r=aplicarBumps({id:"p",titulo:"1 mês"},1990,sel);
  assert.equal(r.centavos,2589);assert.equal(r.plano.titulo,"1 mês + Ligação de vídeo comigo");
  assert.throws(()=>bumpsSelecionados(cfg,["off"]),/não está mais disponível/);
  assert.throws(()=>bumpsSelecionados(cfg,["inventado"]),/não está mais disponível/);
  assert.throws(()=>bumpsSelecionados(cfg,"x"),/inválida/);
  assert.deepEqual(bumpsSelecionados(cfg,undefined),[]);
});
test("modelos prontos de extras existem e respeitam o mínimo",()=>{
  assert.ok(BUMPS_PRONTOS.some(b=>/ligação de vídeo/i.test(b.titulo)&&b.centavos===599));
  assert.ok(BUMPS_PRONTOS.some(b=>/nome no meu corpo/i.test(b.titulo)));
  assert.ok(BUMPS_PRONTOS.every(b=>b.centavos>=100));
});
test("saída: gatilho por tempo, atraso e desconto até 90%",()=>{
  const s=normalizarCrescimento({saida:{ativa:true,desconto:95,gatilho:"tempo",atrasoSeg:120}}).saida;
  assert.deepEqual([s.desconto,s.gatilho,s.atrasoSeg],[90,"tempo",120]);
  assert.equal(normalizarCrescimento({saida:{gatilho:"x",atrasoSeg:1}}).saida.gatilho,"saida");
  assert.equal(normalizarCrescimento({saida:{atrasoSeg:1}}).saida.atrasoSeg,5);
});
test("página pública mostra contadores, cadeado, extras e favicon",()=>{
  const c={nome:"Ana",slug:"ana",botoes:[{id:"m",titulo:"1 mês",tipo:"pix",centavos:1990,ativo:true}],...normalizarCrescimento({midias:{ativo:true,fotos:10,videos:5,bloqueados:15,curtidas:"11.2K"},contato:{obrigatorio:true},bumps:[{id:"b1",titulo:"Ligação de vídeo comigo",centavos:599}]})};
  const h=renderBio(c);
  assert.match(h,/class="bio-midias"/);assert.match(h,/11\.2K/);
  assert.match(h,/id="bioPre"/);assert.match(h,/\+ R\$\s?5,99/);assert.match(h,/id="bioPreContato"/);
  assert.match(h,/rel="icon"[^>]*bio-favicon\.png/);
  assert.doesNotMatch(renderBio({...c,midias:{ativo:false}}),/class="bio-midias"/);
  assert.doesNotMatch(renderBio({...c,contato:{obrigatorio:false},bumps:[]}),/id="bioPre"/);
});
test("upsell e downsell: modelo pronto, normalização e popups só com gateway e produto válido",()=>{
  const c=normalizarCrescimento({upsell:{ativa:true,botaoId:"plano-semestral",desconto:150},downsell:{ativa:true,botaoId:"plano-mensal"}});
  assert.deepEqual([c.upsell.ativa,c.upsell.desconto,c.downsell.desconto],[true,90,30]);
  assert.match(c.downsell.titulo,/mais leve/);
  const botoes=[{id:"plano-mensal",titulo:"1 mês",tipo:"pix",centavos:1990,ativo:true},{id:"plano-semestral",titulo:"6 meses",tipo:"pix",centavos:8990,ativo:true}];
  const gw=renderBio({nome:"A",slug:"a",botoes,pagamento:{provedor:"nxgate"},...c});
  assert.match(gw,/id="bioUpsell"/);assert.match(gw,/id="bioDownsell"/);
  assert.doesNotMatch(renderBio({nome:"A",slug:"a",botoes,pagamento:{provedor:"estatico"},...c}),/id="bioUpsell"/);
  assert.doesNotMatch(renderBio({nome:"A",slug:"a",botoes,pagamento:{provedor:"nxgate"},...normalizarCrescimento({upsell:{ativa:true,botaoId:"inexistente"}})}),/id="bioUpsell"/);
});
test("avisos de compra: só dados reais, sem nomes e só quando ligados",async()=>{
  const {Payments}=await import("../lib/payments.mjs");
  const agora=Date.now(),iso=ms=>new Date(agora-ms).toISOString();
  const pedidos=[{id:"pedido1",usuario_id:"u",ambiente:"producao",pagina_id:"p",status:"paid",titulo:"1 mês + Ligação",pago_em:iso(120000),visitante:"v1"},{pagina_id:"p",status:"waiting",titulo:"6 meses",pago_em:null},{pagina_id:"outra",status:"paid",titulo:"x",pago_em:iso(1000)}];
  const pg=Object.create(Payments.prototype);pg.store={comprasPublicas:async()=>pedidos};
  const off=await pg.comprasRecentes({id:"p",usuario_id:"u",config:{provaSocial:{ativa:false}}});assert.deepEqual(off.compras,[]);
  const on=await pg.comprasRecentes({id:"p",usuario_id:"u",config:{provaSocial:{ativa:true},pagamento:{provedor:"nxgate"}}});
  assert.equal(on.compras.length,1);assert.equal(on.compras[0].titulo,"1 mês");assert.ok(on.compras[0].segundos>=119&&!("visitante" in on.compras[0]));
});
test("página pública leve: imagens viram arquivos com cache, ETag estável e cache curto em memória",async()=>{
  const {extrairImagens,criarCacheBio}=await import("../lib/bio-publico-cache.mjs");
  const png="data:image/png;base64,"+Buffer.from("imagem-de-teste").toString("base64");
  const cfg={nome:"A",slug:"ana",avatar:png,capa:png,botoes:[{id:"m",titulo:"1 mês",tipo:"pix",centavos:1990,ativo:true}],pagamento:{provedor:"nxgate"}};
  const {config,imagens}=extrairImagens(cfg,"ana");
  assert.match(config.avatar,/^\/bio-img\/ana\/avatar-[0-9a-f]{12}\.png$/);assert.equal(imagens.size,2);
  let chamadas=0,t=0;const cache=criarCacheBio({buscar:async()=>{chamadas++;return cfg;},ttl:1000,agora:()=>t});
  const a=await cache.obter("ana"),b=await cache.obter("ana");assert.equal(chamadas,1);assert.strictEqual(a,b);
  assert.ok(a.html.length<20000&&!a.html.includes("base64,"+png.split(",")[1]));assert.match(a.html,/modulepreload/);assert.match(a.html,/\/bio-img\/ana\/avatar-/);
  t=2000;await cache.obter("ana");assert.equal(chamadas,2);cache.limpar();await cache.obter("ana");assert.equal(chamadas,3);
  assert.equal((await criarCacheBio({buscar:async()=>null}).obter("x")),null);
});
test("selo de verificado: só aparece com o interruptor ligado e a confirmação marcada",async()=>{
  const base={nome:"Ana",slug:"ana",botoes:[{id:"m",titulo:"1 mês",tipo:"pix",centavos:1990,ativo:true}]};
  const com=renderBio({...base,...normalizarCrescimento({verificado:{ativo:true,confirmo:true}})});
  assert.match(com,/class="bio-selo"/);
  assert.doesNotMatch(renderBio({...base,...normalizarCrescimento({verificado:{ativo:true,confirmo:false}})}),/bio-selo/);
  assert.doesNotMatch(renderBio({...base,...normalizarCrescimento({verificado:{ativo:false,confirmo:true}})}),/bio-selo/);
});
