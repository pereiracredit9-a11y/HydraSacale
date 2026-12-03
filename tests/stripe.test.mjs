import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,randomUUID,randomBytes} from 'node:crypto';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {StripePayments,Stripe,verificarAssinaturaStripe,checkoutStripe,ambienteDaChave} from '../lib/stripe-payments.mjs';

// Valores sintéticos de teste (não são chaves reais).
const KEY_A='rk_test_'+'A1'.repeat(14),KEY_B='rk_test_'+'B2'.repeat(14),WH_A='whsec_'+'a'.repeat(32),WH_B='whsec_'+'b'.repeat(32);
const assinar=(obj,segredo,t=Math.floor(Date.now()/1000))=>{const raw=Buffer.from(JSON.stringify(obj));return{raw,headers:{'stripe-signature':`t=${t},v1=${createHmac('sha256',segredo).update(t+'.'+raw.toString('utf8')).digest('hex')}`}};};
const evento=(tipo,sessao,extra={})=>({id:'evt_'+randomBytes(8).toString('hex'),object:'event',type:tipo,livemode:false,data:{object:{object:'checkout.session',id:sessao.id,client_reference_id:sessao.client_reference_id,amount_total:sessao.amount_total,currency:'brl',payment_status:sessao.payment_status,status:sessao.status,...extra}}});

async function fixture(t){
 const pasta=await mkdtemp(path.join(os.tmpdir(),'estudio-stripe-'));t.after(()=>rm(pasta,{recursive:true,force:true}));
 const sessoes=new Map(),chamadas=[],estado={timeout:false};
 // Stripe falso: cada sessão pertence à conta (chave) que a criou; consultar com outra chave dá 404, como na API real.
 const fake=chave=>({
  testar:async()=>({object:'list',data:[]}),
  criarSessao:async b=>{chamadas.push({chave,...b});const id='cs_test_'+randomBytes(12).toString('hex'),s={id,object:'checkout.session',mode:'payment',livemode:false,amount_total:b.centavos,currency:'brl',client_reference_id:b.pedido,metadata:{pedido:b.pedido,integracao:b.integracao},url:'https://checkout.stripe.com/c/pay/'+id,status:'open',payment_status:'unpaid',_chave:chave};sessoes.set(id,s);if(estado.timeout){estado.timeout=false;throw Object.assign(Error('O Stripe não respondeu. Tente novamente.'),{status:503});}return{...s};},
  consultarSessao:async id=>{const s=sessoes.get(id);if(!s||s._chave!==chave)throw Object.assign(Error('Sessão de checkout não encontrada nesta conta Stripe.'),{status:404});return{...s};}
 });
 const manager={cloud:false,base:{dados:pasta},segredo:async()=>'segredo-privado-de-testes-com-mais-de-32-caracteres'};
 const p=new StripePayments(manager,{makeStripe:fake});const pagos=[];p.aoPagar=x=>pagos.push(x.id);
 const a=(await p.salvarStripe('dono-a',{ambiente:'sandbox',chave:KEY_A,segredoWebhook:WH_A},'https://example.com')).integracao;
 const b=(await p.salvarStripe('dono-b',{ambiente:'sandbox',chave:KEY_B,segredoWebhook:WH_B},'https://example.com')).integracao;
 const criar=async(owner,con,centavos=1990)=>p.criarCheckout(owner,{id:con.id,requestId:randomUUID(),titulo:'Plano de teste',centavos},'https://example.com');
 return{p,pasta,a,b,sessoes,chamadas,pagos,criar,estado};
}

test('timeout na criação: webhook vincula a sessão só depois de a API confirmar que é deste pedido',async t=>{
 const {p,a,criar,sessoes,estado,pagos}=await fixture(t);
 estado.timeout=true;const rq=randomUUID();
 await assert.rejects(p.criarCheckout('dono-a',{id:a.id,requestId:rq,titulo:'T',centavos:1990},'https://example.com'),e=>e.status===503);
 const ped=await p.store.pedidoDoPainel('dono-a',rq);assert.equal(ped.status,'error');assert.equal(ped.transaction_id,null);
 const s=[...sessoes.values()].find(s=>s.client_reference_id===ped.id);
 // Sessão de outro pedido apontando o client_reference_id deste: não vincula.
 const outro=await criar('dono-a',a),sOutro=sessoes.get((await p.store.pedido(outro.pedido)).transaction_id);sOutro.status='complete';sOutro.payment_status='paid';
 const forjado=evento('checkout.session.completed',{...sOutro,client_reference_id:ped.id});forjado.data.object.id='cs_test_'+randomBytes(12).toString('hex');
 sessoes.set(forjado.data.object.id,{...sOutro,id:forjado.data.object.id,client_reference_id:outro.pedido});
 let e=assinar(forjado,WH_A);await p.webhookStripe(a.id,e.raw,e.headers);
 assert.equal((await p.store.pedido(ped.id)).transaction_id,null);
 // Sessão verdadeira paga: recupera e confirma.
 s.status='complete';s.payment_status='paid';e=assinar(evento('checkout.session.completed',s),WH_A);await p.webhookStripe(a.id,e.raw,e.headers);
 const final=await p.store.pedido(ped.id);assert.equal(final.transaction_id,s.id);assert.equal(final.status,'paid');assert.deepEqual(pagos,[ped.id]);
});

test('assinatura: válida passa, inválida e expirada são recusadas, comparação aceita v1 extra da rotação',()=>{
 const raw=Buffer.from('{"id":"evt_x"}'),t=Math.floor(Date.now()/1000),sig=createHmac('sha256',WH_A).update(t+'.'+raw).digest('hex');
 assert.equal(verificarAssinaturaStripe(raw,`t=${t},v1=${sig}`,WH_A),t);
 assert.equal(verificarAssinaturaStripe(raw,`t=${t},v1=${'0'.repeat(64)},v1=${sig},v0=abc`,WH_A),t);
 assert.throws(()=>verificarAssinaturaStripe(raw,`t=${t},v1=${'f'.repeat(64)}`,WH_A),/inválida/);
 assert.throws(()=>verificarAssinaturaStripe(raw,`t=${t},v1=${sig}`,WH_B),/inválida/);
 assert.throws(()=>verificarAssinaturaStripe(Buffer.from('{"id":"evt_y"}'),`t=${t},v1=${sig}`,WH_A),/inválida/);
 const velho=t-301,sigVelha=createHmac('sha256',WH_A).update(velho+'.'+raw).digest('hex');
 assert.throws(()=>verificarAssinaturaStripe(raw,`t=${velho},v1=${sigVelha}`,WH_A),/5 minutos/);
 assert.throws(()=>verificarAssinaturaStripe(raw,'',WH_A),/ausente/);
 assert.throws(()=>verificarAssinaturaStripe(raw,`t=${t},v1=${sig}`,''),e=>e.status===401);
});

test('webhook: assinatura inválida ou expirada não toca no pedido',async t=>{
 const {p,a,criar,sessoes}=await fixture(t),ped=await criar('dono-a',a),s=sessoes.get((await p.store.pedido(ped.pedido)).transaction_id);
 s.status='complete';s.payment_status='paid';
 const ev=evento('checkout.session.completed',s);
 const errada=assinar(ev,WH_B);await assert.rejects(p.webhookStripe(a.id,errada.raw,errada.headers),e=>e.status===400);
 const velha=assinar(ev,WH_A,Math.floor(Date.now()/1000)-600);await assert.rejects(p.webhookStripe(a.id,velha.raw,velha.headers),e=>e.status===400);
 assert.equal((await p.store.pedido(ped.pedido)).status,'waiting');
 await assert.rejects(p.webhookStripe(randomUUID(),errada.raw,errada.headers),e=>e.status===404);
});

test('cartão: completed+paid confirma após consulta na API; evento repetido não notifica duas vezes',async t=>{
 const {p,a,criar,sessoes,pagos,chamadas}=await fixture(t),ped=await criar('dono-a',a);
 assert.match(ped.checkoutUrl,/^https:\/\/checkout\.stripe\.com\//);assert.equal(ped.moeda,'BRL');assert.equal(chamadas[0].centavos,1990);
 const s=sessoes.get((await p.store.pedido(ped.pedido)).transaction_id);s.status='complete';s.payment_status='paid';
 const ev=evento('checkout.session.completed',s),{raw,headers}=assinar(ev,WH_A);
 assert.deepEqual(await p.webhookStripe(a.id,raw,headers),{ok:true});
 assert.equal((await p.store.pedido(ped.pedido)).status,'paid');
 assert.deepEqual(await p.webhookStripe(a.id,raw,headers),{ok:true,repetido:true});
 // Mesmo pagamento chegando de novo com outro id de evento (ex.: outra instância): continua um aviso só.
 const outro=assinar(evento('checkout.session.async_payment_succeeded',s),WH_A);await p.webhookStripe(a.id,outro.raw,outro.headers);
 assert.deepEqual(pagos,[ped.pedido]);
});

test('evento diz pago, mas a API diz que não: não confirma (nunca confia só no evento)',async t=>{
 const {p,a,criar,sessoes}=await fixture(t),ped=await criar('dono-a',a),s=sessoes.get((await p.store.pedido(ped.pedido)).transaction_id);
 const ev=evento('checkout.session.completed',s,{payment_status:'paid',status:'complete'}),{raw,headers}=assinar(ev,WH_A);
 await p.webhookStripe(a.id,raw,headers);
 assert.equal((await p.store.pedido(ped.pedido)).status,'waiting');
});

test('Pix/boleto assíncrono: completed+unpaid fica aguardando; async_payment_succeeded confirma',async t=>{
 const {p,a,criar,sessoes,pagos}=await fixture(t),ped=await criar('dono-a',a),s=sessoes.get((await p.store.pedido(ped.pedido)).transaction_id);
 s.status='complete';s.payment_status='unpaid';
 let e=assinar(evento('checkout.session.completed',s),WH_A);await p.webhookStripe(a.id,e.raw,e.headers);
 const atual=await p.store.pedido(ped.pedido);assert.equal(atual.status,'waiting');assert.equal(atual.provider_state,'complete/unpaid');
 s.payment_status='paid';e=assinar(evento('checkout.session.async_payment_succeeded',s),WH_A);await p.webhookStripe(a.id,e.raw,e.headers);
 assert.equal((await p.store.pedido(ped.pedido)).status,'paid');assert.deepEqual(pagos,[ped.pedido]);
});

test('Pix/boleto assíncrono: async_payment_failed marca sem pagamento e não notifica venda',async t=>{
 const {p,a,criar,sessoes,pagos}=await fixture(t),ped=await criar('dono-a',a),s=sessoes.get((await p.store.pedido(ped.pedido)).transaction_id);
 s.status='complete';s.payment_status='unpaid';
 const e=assinar(evento('checkout.session.async_payment_failed',s),WH_A);await p.webhookStripe(a.id,e.raw,e.headers);
 assert.equal((await p.store.pedido(ped.pedido)).status,'error');assert.deepEqual(pagos,[]);
 // Expirada sem pagamento também encerra.
 const ped2=await criar('dono-a',a),s2=sessoes.get((await p.store.pedido(ped2.pedido)).transaction_id);s2.status='expired';
 const e2=assinar(evento('checkout.session.expired',s2),WH_A);await p.webhookStripe(a.id,e2.raw,e2.headers);
 assert.equal((await p.store.pedido(ped2.pedido)).status,'error');
});

test('sessão de outro dono: evento no endpoint de A com sessão de B não confirma nada',async t=>{
 const {p,a,b,criar,sessoes,pagos}=await fixture(t),pedB=await criar('dono-b',b),sB=sessoes.get((await p.store.pedido(pedB.pedido)).transaction_id);
 sB.status='complete';sB.payment_status='paid';
 // Quem tem o whsec de A aponta a sessão e o pedido de B.
 const e=assinar(evento('checkout.session.completed',sB),WH_A);
 assert.deepEqual(await p.webhookStripe(a.id,e.raw,e.headers),{ok:true});
 assert.equal((await p.store.pedido(pedB.pedido)).status,'waiting');assert.deepEqual(pagos,[]);
 // Painel: A não consulta nem lista pedido de B.
 await assert.rejects(p.consultarDoPainel('dono-a',a.id,pedB.pedido),e=>e.status===404);
 await assert.rejects(p.consultarDoPainel('dono-a',b.id,pedB.pedido),e=>e.status===404);
 await assert.rejects(p.pedidosDoPainel('dono-a',b.id),e=>e.status===404);
 assert.equal((await p.pedidosDoPainel('dono-a',a.id)).pedidos.length,0);
 // Sessão de B trocada no pedido de A: a consulta com a chave de A não encontra a sessão.
 const pedA=await criar('dono-a',a);await p.store.atualizarPedido(pedA.pedido,{transaction_id:sB.id});
 await assert.rejects(p.consultarDoPainel('dono-a',a.id,pedA.pedido),e=>e.status===404);
 assert.equal((await p.store.pedido(pedA.pedido)).status,'waiting');
});

test('valor divergente na API bloqueia a confirmação',async t=>{
 const {p,a,criar,sessoes}=await fixture(t),ped=await criar('dono-a',a),s=sessoes.get((await p.store.pedido(ped.pedido)).transaction_id);
 s.status='complete';s.payment_status='paid';s.amount_total=1;
 const e=assinar(evento('checkout.session.completed',s),WH_A);await assert.rejects(p.webhookStripe(a.id,e.raw,e.headers),e=>e.status===409);
 assert.equal((await p.store.pedido(ped.pedido)).status,'waiting');
});

test('evento de produção em conexão de teste é ignorado',async t=>{
 const {p,a,criar,sessoes}=await fixture(t),ped=await criar('dono-a',a),s=sessoes.get((await p.store.pedido(ped.pedido)).transaction_id);
 s.status='complete';s.payment_status='paid';
 const e=assinar({...evento('checkout.session.completed',s),livemode:true},WH_A);await p.webhookStripe(a.id,e.raw,e.headers);
 assert.equal((await p.store.pedido(ped.pedido)).status,'waiting');
});

test('chave e segredo nunca expostos: resposta pública, arquivo local e erros da API',async t=>{
 const {p,a,pasta}=await fixture(t);
 const lista=JSON.stringify(await p.listar('dono-a','https://example.com'));
 for(const s of [KEY_A,WH_A,KEY_B,WH_B])assert.ok(!lista.includes(s));
 assert.match(a.mascara,/^rk_test_…/);assert.equal(a.webhook,'https://example.com/api/webhooks/stripe/'+a.id);assert.equal(a.webhookConfigurado,true);
 const disco=await readFile(path.join(pasta,'pagamentos-nxgate.json'),'utf8');for(const s of [KEY_A,WH_A])assert.ok(!disco.includes(s));
 const cli=new Stripe(KEY_A,{fetcher:async()=>({ok:false,status:401,json:async()=>({error:{message:'Invalid API Key provided: '+KEY_A}})})});
 await assert.rejects(cli.testar(),e=>!e.message.includes(KEY_A)&&!e.message.includes('Invalid'));
 assert.ok(!JSON.stringify(cli).includes(KEY_A));
 const caiu=new Stripe(KEY_A,{fetcher:async()=>{throw Error('falha de rede '+KEY_A);}});await assert.rejects(caiu.testar(),e=>!e.message.includes(KEY_A)&&e.status===503);
});

test('cliente REST: host fixo, Bearer, Idempotency-Key, corpo form-encoded sem lista fixa de métodos',async()=>{
 let req;const cli=new Stripe(KEY_A,{fetcher:async(url,opts)=>{req={url,opts};return{ok:true,json:async()=>({id:'cs_test_x'})};}});
 const pedido=randomUUID();await cli.criarSessao({centavos:1990,titulo:'Plano & cia',pedido,integracao:'i1',sucesso:'https://example.com/',cancelamento:'https://example.com/'});
 assert.equal(req.url,'https://api.stripe.com/v1/checkout/sessions');assert.equal(req.opts.method,'POST');assert.equal(req.opts.redirect,'error');
 assert.equal(req.opts.headers.Authorization,'Bearer '+KEY_A);assert.equal(req.opts.headers['Idempotency-Key'],'hydra-'+pedido);
 const f=new URLSearchParams(req.opts.body);
 assert.equal(f.get('mode'),'payment');assert.equal(f.get('line_items[0][price_data][currency]'),'brl');assert.equal(f.get('line_items[0][price_data][unit_amount]'),'1990');
 assert.equal(f.get('line_items[0][price_data][product_data][name]'),'Plano & cia');assert.equal(f.get('client_reference_id'),pedido);
 assert.ok(![...f.keys()].some(k=>k.startsWith('payment_method_types')));
 assert.throws(()=>cli.consultarSessao('../v1/charges'),/inválida/);
 assert.throws(()=>new Stripe('pk_test_'+'x'.repeat(20)),/inválida/);
});

test('validações: ambiente x prefixo da chave, whsec, link de checkout e página de retorno',async t=>{
 const {p,a}=await fixture(t);
 assert.equal(ambienteDaChave('sk_live_'+'x'.repeat(20)),'producao');assert.equal(ambienteDaChave(KEY_A),'sandbox');
 await assert.rejects(p.salvarStripe('dono-c',{ambiente:'producao',chave:KEY_A},'https://example.com'),/produção/);
 await assert.rejects(p.salvarStripe('dono-c',{ambiente:'sandbox',chave:'pk_test_'+'x'.repeat(20)},'https://example.com'),/rk_/);
 await assert.rejects(p.salvarStripe('dono-c',{ambiente:'sandbox',chave:KEY_A,segredoWebhook:'abc'},'https://example.com'),/whsec_/);
 assert.throws(()=>checkoutStripe('https://checkout.stripe.com.evil.test/x'));assert.throws(()=>checkoutStripe('http://checkout.stripe.com/x'));
 await assert.rejects(p.criarCheckout('dono-a',{id:a.id,requestId:randomUUID(),centavos:1990,retorno:'javascript:alert(1)'},'https://example.com'),/https/);
 await assert.rejects(p.criarCheckout('dono-a',{id:a.id,requestId:randomUUID(),centavos:50},'https://example.com'),/R\$ 1,00/);
 const sem=(await p.salvarStripe('dono-c',{ambiente:'sandbox',chave:KEY_A},'https://example.com')).integracao;assert.equal(sem.webhookConfigurado,false);
 await assert.rejects(p.criarCheckout('dono-c',{id:sem.id,requestId:randomUUID(),centavos:1990},'https://example.com'),e=>e.status===409);
 await assert.rejects(p.criarCheckout('dono-b',{id:a.id,requestId:randomUUID(),centavos:1990},'https://example.com'),e=>e.status===404);
 // Mesmo requestId devolve o mesmo pedido (sem segunda sessão).
 const rq=randomUUID(),x=await p.criarCheckout('dono-a',{id:a.id,requestId:rq,titulo:'T',centavos:1990},'https://example.com'),y=await p.criarCheckout('dono-a',{id:a.id,requestId:rq,titulo:'T',centavos:1990},'https://example.com');
 assert.equal(x.pedido,y.pedido);assert.equal(x.checkoutUrl,y.checkoutUrl);
});

test('consulta antiga de sessão expirada não sobrescreve pagamento confirmado por outra chamada',{timeout:5000},async t=>{
 const {p,a,criar,sessoes,pagos}=await fixture(t),dto=await criar('dono-a',a),pedido=await p.store.pedido(dto.pedido),row=await p.store.integracao(a.id),original=p.makeStripe;
 let liberar,capturada;const espera=new Promise(r=>liberar=r),entrou=new Promise(r=>capturada=r);let primeira=true;
 p.makeStripe=k=>{const c=original(k);return {...c,consultarSessao:async id=>{if(primeira){primeira=false;const antigo={...await c.consultarSessao(id),status:'expired',payment_status:'unpaid'};capturada();await espera;return antigo;}return c.consultarSessao(id);}};};
 const atrasada=p.consultarPedido({...pedido},row);await entrou;Object.assign(sessoes.get(pedido.transaction_id),{status:'complete',payment_status:'paid'});await p.consultarPedido({...pedido},row);liberar();await atrasada;assert.equal((await p.store.pedido(pedido.id)).status,'paid');assert.deepEqual(pagos,[pedido.id]);
});
