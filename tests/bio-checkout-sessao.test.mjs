import test from 'node:test';
import assert from 'node:assert/strict';
import {sessaoCheckout,temDadosDeCartao,urlGatewaySegura} from '../lib/bio-checkout.mjs';

const RID='11111111-1111-4111-8111-111111111111',VIS='22222222-2222-4222-8222-222222222222';
const pagina=(botoes,extra={})=>({id:'pag1',usuario_id:'dono',config:{checkoutTema:'privacy',pagamento:{provedor:'estatico'},botoes,...extra}});
function fakePagamentos(){const chamadas=[];return {chamadas,async criarNaPagina(pg,b,origem){chamadas.push({pagamento:pg.config.pagamento,b,origem});return {pedido:'p1',acesso:'tok',status:'waiting',codigo:'000201pix',centavos:1990};}};}
const corpo=(plano,extra={})=>({plano,requestId:RID,visitante:VIS,...extra});

test('plano Pix NxGate cria a cobrança real com o gateway do próprio plano',async()=>{
  const pg=fakePagamentos(),p=pagina([{id:'a',tipo:'pix',ativo:true,titulo:'VIP',centavos:1990,pagamento:{provedor:'nxgate',gateway:'nxgate',ambiente:'producao'}}]);
  const r=await sessaoCheckout({pagina:p,corpo:corpo('a'),pagamentos:pg,origem:'https://hydrascale.com.br'});
  assert.equal(r.metodo,'pix');assert.equal(r.gateway,'nxgate');assert.equal(r.codigo,'000201pix');assert.equal(r.tema,'privacy');assert.equal(r.plano.moeda,'BRL');
  assert.equal(pg.chamadas.length,1);assert.deepEqual(pg.chamadas[0].pagamento,{provedor:'nxgate',gateway:'nxgate',ambiente:'producao'});
});

test('cada plano respeita o seu gateway: SavagePay num plano não muda o outro',async()=>{
  const pg=fakePagamentos(),p=pagina([{id:'a',tipo:'pix',ativo:true,titulo:'A',centavos:1000,pagamento:{provedor:'nxgate',gateway:'savagepay'}},{id:'b',tipo:'pix',ativo:true,titulo:'B',centavos:2000,pagamento:{provedor:'nxgate',gateway:'nxgate',ambiente:'sandbox'}}]);
  const a=await sessaoCheckout({pagina:p,corpo:corpo('a'),pagamentos:pg,origem:'o'}),b=await sessaoCheckout({pagina:p,corpo:corpo('b'),pagamentos:pg,origem:'o'});
  assert.equal(a.gateway,'savagepay');assert.equal(b.gateway,'nxgate');assert.equal(b.ambiente,'sandbox');
  assert.equal(pg.chamadas[0].pagamento.gateway,'savagepay');assert.equal(pg.chamadas[1].pagamento.gateway,'nxgate');
});

test('o comprador não escolhe gateway nem ambiente pelo corpo do pedido',async()=>{
  const pg=fakePagamentos(),p=pagina([{id:'a',tipo:'pix',ativo:true,titulo:'A',centavos:1000,pagamento:{provedor:'nxgate',gateway:'nxgate',ambiente:'producao'}}]);
  const r=await sessaoCheckout({pagina:p,corpo:corpo('a',{gateway:'savagepay',ambiente:'sandbox',pagamento:{provedor:'estatico'}}),pagamentos:pg,origem:'o'});
  assert.equal(r.gateway,'nxgate');assert.deepEqual(pg.chamadas[0].pagamento,{provedor:'nxgate',gateway:'nxgate',ambiente:'producao'});
});

test('Pix estático não chama a API e plano de link redireciona só para HTTPS',async()=>{
  const pg=fakePagamentos(),p=pagina([{id:'e',tipo:'pix',ativo:true,titulo:'E',centavos:500},{id:'l',tipo:'link',ativo:true,titulo:'VIP USD',centavos:1990,moeda:'USD',url:'https://pay.exemplo.com/vip?x=1'},{id:'h',tipo:'link',ativo:true,titulo:'Ruim',url:'http://pay.exemplo.com'},{id:'c',tipo:'link',ativo:true,titulo:'Cred',url:'https://user:senha@pay.exemplo.com'}]);
  const e=await sessaoCheckout({pagina:p,corpo:corpo('e'),pagamentos:pg,origem:'o'});assert.equal(e.metodo,'pix-estatico');assert.equal(pg.chamadas.length,0);
  const l=await sessaoCheckout({pagina:p,corpo:corpo('l'),pagamentos:pg,origem:'o'});assert.deepEqual([l.metodo,l.url,l.gateway,l.plano.moeda],['redirect','https://pay.exemplo.com/vip?x=1','pay.exemplo.com','USD']);
  for(const id of ['h','c'])await assert.rejects(sessaoCheckout({pagina:p,corpo:corpo(id),pagamentos:pg,origem:'o'}),e=>e.status===409);
});

test('dados de cartão são recusados antes de qualquer cobrança, em qualquer nível do corpo',async()=>{
  const pg=fakePagamentos(),p=pagina([{id:'a',tipo:'pix',ativo:true,titulo:'A',centavos:1000,pagamento:{provedor:'nxgate',gateway:'nxgate'}}]);
  for(const extra of [{cvv:'123'},{card_number:'4111'},{pagador:{cartao:{numero:'4111'}}},{dados:{exp_month:12}}])
    await assert.rejects(sessaoCheckout({pagina:p,corpo:corpo('a',extra),pagamentos:pg,origem:'o'}),e=>e.status===400&&/cartão/.test(e.message));
  assert.equal(pg.chamadas.length,0);
  assert.equal(temDadosDeCartao({plano:'a',visitante:'v',bumps:['x']}),false);
});

test('plano inexistente, inativo ou sem cobrança não gera nada',async()=>{
  const pg=fakePagamentos(),p=pagina([{id:'off',tipo:'pix',ativo:false,titulo:'X',centavos:100},{id:'w',tipo:'whatsapp',ativo:true,titulo:'W'}]);
  await assert.rejects(sessaoCheckout({pagina:p,corpo:corpo('nada'),pagamentos:pg,origem:'o'}),e=>e.status===404);
  await assert.rejects(sessaoCheckout({pagina:p,corpo:corpo('off'),pagamentos:pg,origem:'o'}),e=>e.status===404);
  await assert.rejects(sessaoCheckout({pagina:p,corpo:corpo('w'),pagamentos:pg,origem:'o'}),e=>e.status===409);
  assert.equal(pg.chamadas.length,0);assert.equal(urlGatewaySegura('javascript:alert(1)'),null);
});
