import test from "node:test";
import assert from "node:assert/strict";
import {BioEntrega} from "../lib/bio-entrega.mjs";
import {normalizarEntregavel} from "../public/js/bio-growth-config.mjs";
import {renderBio} from "../public/js/bio-template.mjs";
const PEDIDO="a1b2c3d4-0000-4000-8000-000000000001",PAGINA="p1";
function montar({tipo="area",pago=true,botVip="-100123"}={}){
  const pedidos=new Map([[PEDIDO,{id:PEDIDO,pagina_id:PAGINA,status:pago?"paid":"waiting",provider_state:null}]]);
  const convites=[];
  const pagamentos={m:{segredo:async()=>"segredo-de-teste"},statusNaPagina:async(row,b)=>({status:pedidos.get(b.pedido)?.status||"x"}),
    store:{pedido:async id=>pedidos.get(id)||null,pedidosPorPrefixo:async(pg,p8)=>[...pedidos.values()].filter(p=>p.pagina_id===pg&&p.id.startsWith(p8)),atualizarPedido:async(id,patch)=>{Object.assign(pedidos.get(id),patch);}}};
  const telegram={store:{bot:async id=>id==="00000000-0000-4000-8000-0000000000b1"?{id:"00000000-0000-4000-8000-0000000000b1",usuario_id:"u1",username:"meubot",vip_chat_id:botVip,grupos:[]}:null},api:async()=>({criarConvite:async(chat,o)=>{convites.push([chat,o]);return{invite_link:"https://t.me/+convite"+convites.length};}})};
  const row={id:PAGINA,slug:"minha",usuario_id:"u1",config:{nome:"Ana",entregavel:normalizarEntregavel({tipo,botId:"00000000-0000-4000-8000-0000000000b1",areaTitulo:"Minha área",itens:[{tipo:"link",titulo:"Pasta",valor:"https://exemplo.com/a"},{tipo:"link",titulo:"Inválido",valor:"http://inseguro.com"},{tipo:"texto",titulo:"Aviso",valor:"Bem-vindo"}]})}};
  let t=1000;return{e:new BioEntrega({pagamentos,telegram,agora:()=>t}),row,convites,avancar:ms=>{t+=ms;}};
}
test("entregável é normalizado: itens https, textos e limites",()=>{
  const e=normalizarEntregavel({tipo:"area",itens:[{tipo:"video",titulo:"V",valor:"https://x.com/v.mp4"},{tipo:"video",titulo:"V2",valor:"javascript:alert(1)"},{tipo:"texto",titulo:"T",valor:"oi"},{tipo:"link",titulo:"",valor:"https://x.com"}],validadeHoras:9999});
  assert.deepEqual(e.itens.map(i=>i.titulo),["V","T"]);assert.equal(e.validadeHoras,168);assert.equal(normalizarEntregavel({tipo:"qualquer"}).tipo,"nenhum");
});
test("área: usuário e senha na compra, login, token e conteúdo só para quem pagou",async()=>{
  const {e,row}=montar();
  const entrega=await e.entregar(row,{pedido:PEDIDO,acesso:"x"});
  assert.equal(entrega.tipo,"area");assert.equal(entrega.usuario,"a1b2c3d4");assert.match(entrega.senha,/^[2-9A-HJKMNP-Z]{5}-[2-9A-HJKMNP-Z]{5}$/);assert.equal(entrega.url,"/area/minha");
  assert.equal((await e.entregar(row,{pedido:PEDIDO,acesso:"x"})).senha,entrega.senha,"a senha é a mesma sempre");
  await assert.rejects(()=>e.login(row,{usuario:"a1b2c3d4",senha:"ERRADA-ERRAD"},"1.1.1.1"),/incorretos/);
  const ok=await e.login(row,{usuario:"A1B2C3D4",senha:entrega.senha.toLowerCase().replace("-","")},"2.2.2.2");
  const dados=await e.area(row,{token:ok.token});assert.equal(dados.titulo,"Minha área");assert.deepEqual(dados.itens.map(i=>i.titulo),["Pasta","Aviso"]);
  await assert.rejects(()=>e.area(row,{token:ok.token.slice(0,-3)+"aaa"}),/expirou/);
  await assert.rejects(()=>e.area(row,{token:""}),/expirou/);
});
test("área: sem pagamento confirmado não há entrega nem login; excesso de tentativas é barrado",async()=>{
  const {e,row}=montar({pago:false});
  await assert.rejects(()=>e.entregar(row,{pedido:PEDIDO,acesso:"x"}),/ainda não foi confirmado/);
  await assert.rejects(()=>e.login(row,{usuario:"a1b2c3d4",senha:"AAAAA-AAAAA"},"3.3.3.3"),/incorretos/);
  for(let i=0;i<10;i++)await e.login(row,{usuario:"zzzz",senha:"x"},"4.4.4.4").catch(()=>{});
  await assert.rejects(()=>e.login(row,{usuario:"a1b2c3d4",senha:"x"},"4.4.4.4"),/Muitas tentativas/);
});

test("grupo Telegram da área só é entregue no agradecimento após pagamento confirmado",async()=>{
 const a=montar(),item={id:'grupo',tipo:'telegram',titulo:'Meu grupo',valor:'https://t.me/+grupo_privado'};
 a.row.config.entregavel.itens.push(item);
 const entrega=await a.e.entregar(a.row,{pedido:PEDIDO,acesso:'x'});
 assert.deepEqual(entrega.telegram,[{titulo:'Meu grupo',url:item.valor}]);
 const login=await a.e.login(a.row,{usuario:entrega.usuario,senha:entrega.senha},'5.5.5.5');
 assert.ok((await a.e.area(a.row,{token:login.token})).itens.some(i=>i.tipo==='telegram'));
 const b=montar({pago:false});b.row.config.entregavel.itens.push(item);
 await assert.rejects(()=>b.e.entregar(b.row,{pedido:PEDIDO,acesso:'x'}),/ainda não foi confirmado/);
});
test("Telegram: bot recebe o código do pedido e o grupo VIP gera um convite único e estável por compra",async()=>{
  const a=montar({tipo:"telegram_bot"});const r=await a.e.entregar(a.row,{pedido:PEDIDO,acesso:"x"});
  assert.equal(r.tipo,"telegram");assert.match(r.url,/^https:\/\/t\.me\/meubot\?start=pva1b2c3d40000400080000000$/);
  const b=montar({tipo:"telegram_grupo"});const g1=await b.e.entregar(b.row,{pedido:PEDIDO,acesso:"x"}),g2=await b.e.entregar(b.row,{pedido:PEDIDO,acesso:"x"});
  assert.equal(g1.url,"https://t.me/+convite1");assert.equal(g2.url,g1.url);assert.equal(b.convites.length,1);assert.equal(b.convites[0][0],"-100123");
  const c=montar({tipo:"telegram_grupo",botVip:null});await assert.rejects(()=>c.e.entregar(c.row,{pedido:PEDIDO,acesso:"x"}),/grupo VIP/);
});
test("página pública só leva o tipo do entregável, nunca o conteúdo da área",()=>{
  const cfg={nome:"Ana",slug:"ana",botoes:[{id:"m",titulo:"1",tipo:"pix",centavos:1990,ativo:true}],pagamento:{provedor:"nxgate"},entregavel:normalizarEntregavel({tipo:"area",titulo:"Valeu!",itens:[{tipo:"link",titulo:"SEGREDO-PRIVADO",valor:"https://privado.exemplo/abc"}]})};
  const h=renderBio(cfg);assert.match(h,/id="bioObrigado"/);assert.match(h,/Valeu!/);assert.doesNotMatch(h,/SEGREDO-PRIVADO|privado\.exemplo/);
  assert.doesNotMatch(renderBio({...cfg,entregavel:normalizarEntregavel({tipo:"nenhum"})}),/id="bioObrigado"/);
});
test("modo de teste: pedido simulado soma plano e extras, e a página marca o teste sem expor itens reais fora dele",async()=>{
  const {simularPedido}=await import("../public/js/bio-teste-public.mjs");
  globalThis.crypto??=(await import("node:crypto")).webcrypto;
  const d={botoes:[{id:"m",titulo:"1 mês",centavos:1990}],bumps:[{id:"b",titulo:"Ligação",centavos:599}],saida:{botaoId:"m",desconto:50}};
  const a=simularPedido(d,{plano:"m",bumps:["b"]});assert.equal(a.centavos,2589);assert.match(a.titulo,/1 mês \+ Ligação/);assert.equal(a.status,"waiting");assert.match(a.codigo,/^PIX-DE-TESTE-25\.89-NAO-PAGAR/);
  assert.equal(simularPedido(d,{oferta:true}).centavos,995);
  const cfg={nome:"Ana",slug:"ana",botoes:d.botoes,pagamento:{provedor:"nxgate"},entregavel:normalizarEntregavel({tipo:"area",itens:[{tipo:"link",titulo:"Pasta",valor:"https://x.com/a"}]})};
  assert.match(renderBio(cfg,{teste:true}),/"teste":true/);assert.doesNotMatch(renderBio(cfg),/"teste":true/);assert.doesNotMatch(renderBio(cfg),/x\.com\/a/);
  assert.match(renderBio(cfg,{teste:true}),/noindex/);
});
test("convite de teste: sem pagar, devolve checklist e link real; cada falha diz o que corrigir",async()=>{
  const BOT="00000000-0000-4000-8000-0000000000b1";
  const a=montar({tipo:"telegram_grupo"});const ok=await a.e.testarConvite("u1",{botId:BOT});
  assert.equal(ok.ok,true);assert.equal(ok.link,"https://t.me/+convite1");assert.ok(ok.passos.every(p=>p.ok));assert.equal(a.convites[0][1].horas,1);
  const semGrupo=await montar({tipo:"telegram_grupo",botVip:null}).e.testarConvite("u1",{botId:BOT});
  assert.equal(semGrupo.ok,false);assert.match(semGrupo.passos.at(-1).txt,/\/vincular/);
  assert.equal((await a.e.testarConvite("u1",{})).ok,false);
  await assert.rejects(()=>a.e.testarConvite("outro-usuario",{botId:BOT}),/não encontrado/i);
  const sem={e:new BioEntrega({pagamentos:a.e.pg,telegram:{store:a.e.tg.store,api:async()=>({criarConvite:async()=>{throw Object.assign(new Error("x"),{descricao:"Bad Request: not enough rights to manage chat invite link"});}})}})};
  const r=await sem.e.testarConvite("u1",{botId:BOT});assert.equal(r.ok,false);assert.match(r.passos.at(-1).txt,/administrador/);
});
test("aba Entregável mostra o botão de teste e a documentação do Telegram, com o link só se for t.me",async()=>{
  const {vEntregaPainel}=await import("../public/js/bio-growth-view.mjs");
  const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const c={slug:"x",pagamento:{provedor:"nxgate"},entregavel:normalizarEntregavel({tipo:"telegram_grupo"})};
  const h=vEntregaPainel(c,esc,[],null);
  assert.match(h,/data-acao="bioEntTestar"/);assert.match(h,/Documentação: entregável do Telegram/);assert.match(h,/<code>\/vincular<\/code>/);assert.match(h,/Convidar usuários por link/);
  const ok=vEntregaPainel(c,esc,[],{ok:true,link:"https://t.me/+abc",passos:[{ok:true,txt:"Bot conectado."}]});assert.match(ok,/href="https:\/\/t\.me\/\+abc"/);assert.match(ok,/Bot conectado/);
  assert.doesNotMatch(vEntregaPainel(c,esc,[],{ok:true,link:"https://evil.com/x",passos:[]}),/evil\.com/);
  assert.doesNotMatch(vEntregaPainel({...c,entregavel:normalizarEntregavel({tipo:"area"})},esc,[],null),/Documentação: entregável do Telegram/);
});
