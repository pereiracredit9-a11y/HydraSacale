import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {MerchantPayments} from '../lib/revolut-payments.mjs';
import {sessaoCheckout} from '../lib/bio-checkout.mjs';
import {validarBio,validarPublicacaoBio} from '../lib/bio-priv.mjs';
import {renderBio} from '../public/js/bio-template.mjs';

const KEY='sk_fixture_nao_real_1234567890',SECRET='wsk_fixture_nao_real_1234567890';
async function montar(t){
  const pasta=await mkdtemp(path.join(os.tmpdir(),'bio-revolut-'));t.after(()=>rm(pasta,{recursive:true,force:true}));
  const orders=new Map(),webhooks=[],cont={criar:0,consultar:0};
  const manager={cloud:false,base:{dados:pasta},segredo:async()=>'segredo-privado-de-testes-mais-de-32-caracteres'};
  const p=new MerchantPayments(manager,{makeRevolut:(chave,amb)=>({testar:async()=>[],listarWebhooks:async()=>({webhooks}),obterWebhook:async id=>webhooks.find(w=>w.id===id),
    criarWebhook:async url=>{const w={id:randomUUID(),url,signing_secret:SECRET};webhooks.push(w);return w;},
    criar:async b=>{cont.criar++;const id=randomUUID(),j={id,state:'pending',amount:b.centavos,currency:b.moeda,checkout_url:`https://${amb==='sandbox'?'sandbox-':''}checkout.revolut.com/payment-link/`+id,merchant_order_data:{reference:b.pedido}};orders.set(id,j);return j;},
    consultar:async id=>{cont.consultar++;return orders.get(id);}})});
  const con=(await p.salvarRevolut('dono',{chave:KEY,ambiente:'producao'},'https://example.com')).integracao;
  await p.registrarWebhook('dono',con.id,'https://example.com');
  const pagina={id:randomUUID(),usuario_id:'dono',slug:'carol',config:{checkoutTema:'x',pagamento:{provedor:'estatico'},botoes:[
    {id:'vip-usd',tipo:'link',cobranca:'revolut',ambienteCobranca:'producao',ativo:true,titulo:'VIP USD',subtitulo:'30 dias',centavos:1990,moeda:'USD',url:''},
    {id:'link-eur',tipo:'link',ativo:true,titulo:'Link EUR',centavos:900,moeda:'EUR',url:'https://pay.exemplo.com/eur'}]}};
  return {p,orders,cont,con,pagina};
}
const corpo=(plano,extra={})=>({plano,requestId:randomUUID(),visitante:randomUUID(),...extra});

test('plano internacional com Revolut cria pedido pela API, vinculado à página, ao plano e ao visitante',async t=>{
  const {p,cont,con,pagina,orders}=await montar(t),b=corpo('vip-usd');
  const r=await sessaoCheckout({pagina,corpo:b,pagamentos:p,origem:'https://example.com'});
  assert.equal(r.metodo,'revolut');assert.equal(r.gateway,'revolut');assert.equal(r.tema,'x');assert.match(r.url,/^https:\/\/checkout\.revolut\.com\/payment-link\//);
  assert.deepEqual([r.centavos,r.moeda,r.status],[1990,'USD','waiting']);assert.equal(cont.criar,1);
  const ped=await p.store.pedido(r.pedido);
  assert.deepEqual([ped.pagina_id,ped.plano_id,ped.visitante,ped.integracao_id,ped.moeda,ped.centavos],[pagina.id,'vip-usd',b.visitante,con.id,'USD',1990]);
  assert.equal([...orders.values()][0].merchant_order_data.reference,ped.id);
  // repetir o mesmo pedido (clique duplo / recarga) não cria outra cobrança
  const deNovo=await sessaoCheckout({pagina,corpo:b,pagamentos:p,origem:'o'});assert.equal(deNovo.pedido,r.pedido);assert.equal(deNovo.url,r.url);assert.equal(cont.criar,1);
});

test('valor e moeda vêm do plano publicado; o comprador não muda preço, moeda nem gateway',async t=>{
  const {p,orders,pagina}=await montar(t);
  await sessaoCheckout({pagina,corpo:corpo('vip-usd',{centavos:1,moeda:'EUR',gateway:'nxgate',ambienteCobranca:'sandbox'}),pagamentos:p,origem:'o'});
  const o=[...orders.values()][0];assert.deepEqual([o.amount,o.currency],[1990,'USD']);
  const outro=corpo('vip-usd');await sessaoCheckout({pagina,corpo:outro,pagamentos:p,origem:'o'});
  await assert.rejects(sessaoCheckout({pagina,corpo:{...outro,visitante:randomUUID()},pagamentos:p,origem:'o'}),e=>e.status===409);   // mesma chave, outro visitante
});

test('status seguro: exige o token do pedido, confirma pela API e depois não consulta mais',async t=>{
  const {p,orders,cont,pagina}=await montar(t),r=await sessaoCheckout({pagina,corpo:corpo('vip-usd'),pagamentos:p,origem:'o'});
  await assert.rejects(p.statusNaPagina(pagina,{pedido:r.pedido,acesso:'errado'}),e=>e.status===404);
  await assert.rejects(p.statusNaPagina({...pagina,id:randomUUID()},{pedido:r.pedido,acesso:r.acesso}),e=>e.status===404);
  const pend=await p.statusNaPagina(pagina,{pedido:r.pedido,acesso:r.acesso});assert.equal(pend.status,'waiting');
  for(const o of orders.values())o.state='completed';
  p._consultas?.clear();const pago=await p.statusNaPagina(pagina,{pedido:r.pedido,acesso:r.acesso});assert.equal(pago.status,'paid');assert.equal(pago.moeda,'USD');
  // o estado da entrega gravado no pedido pago não é apagado por consultas seguintes
  await p.store.atualizarPedido(r.pedido,{provider_state:JSON.stringify({entrega:{link:'https://t.me/+convite'}})});
  const antes=cont.consultar;await p.statusNaPagina(pagina,{pedido:r.pedido,acesso:r.acesso});assert.equal(cont.consultar,antes);
  assert.match((await p.store.pedido(r.pedido)).provider_state,/convite/);
});

test('sem Revolut conectada no ambiente do plano, ou com moeda real, nada é cobrado',async t=>{
  const {p,cont,pagina}=await montar(t);
  const sandbox={...pagina,config:{...pagina.config,botoes:[{...pagina.config.botoes[0],ambienteCobranca:'sandbox'}]}};
  await assert.rejects(sessaoCheckout({pagina:sandbox,corpo:corpo('vip-usd'),pagamentos:p,origem:'o'}),e=>e.status===409&&/Revolut/.test(e.message));
  const brl={...pagina,config:{...pagina.config,botoes:[{...pagina.config.botoes[0],moeda:'BRL'}]}};
  await assert.rejects(sessaoCheckout({pagina:brl,corpo:corpo('vip-usd'),pagamentos:p,origem:'o'}),e=>e.status===409);
  await assert.rejects(sessaoCheckout({pagina,corpo:corpo('vip-usd',{cartao:{numero:'4111'}}),pagamentos:p,origem:'o'}),e=>e.status===400);
  assert.equal(cont.criar,0);
});

test('links fixos continuam como antes e a configuração aceita Revolut sem link',async t=>{
  const {p,cont,pagina}=await montar(t);
  const l=await sessaoCheckout({pagina,corpo:corpo('link-eur'),pagamentos:p,origem:'o'});assert.deepEqual([l.metodo,l.url],['redirect','https://pay.exemplo.com/eur']);assert.equal(cont.criar,0);
  const c=validarBio({nome:'Carol',botoes:[{titulo:'VIP',tipo:'link',cobranca:'revolut',ambienteCobranca:'sandbox',moeda:'USD',centavos:1990},{titulo:'Fixo',tipo:'link',url:'https://pay.exemplo.com/x',moeda:'EUR',centavos:900},{titulo:'Revolut em real',tipo:'link',cobranca:'revolut',moeda:'BRL',url:'https://pay.exemplo.com/y',centavos:500}]});
  assert.deepEqual([c.botoes[0].tipo,c.botoes[0].cobranca,c.botoes[0].ambienteCobranca],['link','revolut','sandbox']);
  assert.equal(c.botoes[1].cobranca,undefined);assert.equal(c.botoes[2].cobranca,undefined);   // real não usa Revolut
  assert.doesNotThrow(()=>validarPublicacaoBio({...c,botoes:[c.botoes[0]]}));
  assert.throws(()=>validarPublicacaoBio({...c,botoes:[{...c.botoes[0],centavos:50}]}),/Revolut/);
  assert.throws(()=>validarPublicacaoBio({...c,botoes:[{...c.botoes[1],url:''}]}),/Preencha o link/);
});

test('na página, o plano Revolut sem link fixo vira um botão de checkout clicável',()=>{
  const h=renderBio(validarBio({nome:'Carol',botoes:[{id:'vip-usd',tipo:'link',cobranca:'revolut',titulo:'VIP USD',centavos:1990,moeda:'USD'}]}));
  assert.match(h,/<a [^>]*data-bio-alvo="vip-usd"[^>]*href="#assinar-vip-usd"[^>]*data-bio-cobranca="revolut"/);
  assert.doesNotMatch(h,/data-bio-alvo="vip-usd"[^>]*disabled/);
});
