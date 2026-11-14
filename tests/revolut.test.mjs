import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,verify,randomUUID,createHmac} from 'node:crypto';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {Revolut,verificarWebhookRevolut,checkoutRevolut,REVOLUT_VERSION} from '../lib/revolut.mjs';
import {MerchantPayments} from '../lib/revolut-payments.mjs';
const key='sk_fixture_nao_real_1234567890',secret='wsk_fixture_nao_real_1234567890';
const assinar=body=>{const raw=Buffer.from(JSON.stringify(body)),timestamp=String(Date.now()),hash=createHmac('sha256',secret).update('v1.'+timestamp+'.').update(raw).digest('hex');return{raw,headers:{'revolut-request-timestamp':timestamp,'revolut-signature':'v1='+hash}};};
async function fixture(t){
 const pasta=await mkdtemp(path.join(os.tmpdir(),'estudio-revolut-'));t.after(()=>rm(pasta,{recursive:true,force:true}));const orders=new Map(),webhooks=[];let calls=0,timeout=false;
 const manager={cloud:false,base:{dados:pasta},segredo:async()=>'segredo-privado-de-testes-mais-de-32-caracteres'};
 const p=new MerchantPayments(manager,{makeRevolut:()=>({testar:async()=>[],listarWebhooks:async()=>({webhooks}),obterWebhook:async id=>webhooks.find(w=>w.id===id),criarWebhook:async url=>{const w={id:randomUUID(),url,signing_secret:secret};webhooks.push(w);return w;},criar:async b=>{calls++;const id=randomUUID(),j={id,state:'pending',amount:b.centavos,currency:b.moeda,checkout_url:'https://sandbox-checkout.revolut.com/payment-link/'+id,merchant_order_data:{reference:b.pedido}};orders.set(id,j);if(timeout)throw Object.assign(Error('Timeout'),{status:503});return j;},consultar:async id=>{const j=orders.get(id);if(!j)throw Object.assign(Error('Não encontrado'),{status:404});return j;}})});
 const con=(await p.salvarRevolut('dono-a',{chave:key,ambiente:'sandbox'},'https://example.com')).integracao;
 await p.registrarWebhook('dono-a',con.id,'https://example.com');
 return{p,pasta,con,orders,webhooks,body:{id:con.id,requestId:randomUUID(),titulo:'Plano de teste',centavos:1990,moeda:'EUR'},calls:()=>calls,timeout:()=>timeout=true};
}
test('Revolut usa host e versão fixos, assina a mensagem exata e não expõe segredo em erros',async()=>{
 const {privateKey,publicKey}=generateKeyPairSync('ed25519'),pem=privateKey.export({format:'pem',type:'pkcs8'});let request;
 const c=new Revolut(key,{ambiente:'sandbox',privateKey:pem,now:()=>1783616701644,fetcher:async(url,opts)=>{request={url,opts};return{ok:true,json:async()=>({})};}});
 await c.criar({centavos:1990,moeda:'EUR',titulo:'Teste',pedido:'ref'});
 assert.equal(request.url,'https://sandbox-merchant.revolut.com/api/orders');const {headers,body}=request.opts;assert.equal(headers.Authorization,'Bearer '+key);assert.equal(headers['Revolut-Api-Version'],REVOLUT_VERSION);
 assert.equal(verify(null,Buffer.from('1783616701644POST/api/orders'+body),publicKey,Buffer.from(headers['Revolut-Api-Signature'],'base64')),true);assert.equal(JSON.parse(body).capture_mode,'automatic');
 assert.equal(headers['Idempotency-Key'],undefined);assert.equal(request.opts.redirect,'error');
 const bad=new Revolut(key,{fetcher:async()=>({ok:false,status:401,json:async()=>({error:key})})});await assert.rejects(bad.testar(),e=>!e.message.includes(key));
 assert.throws(()=>checkoutRevolut('https://checkout.revolut.com.evil.test/x','producao'));assert.throws(()=>checkoutRevolut('https://checkout.revolut.com/x','sandbox'));
});
test('assinatura HMAC valida corpo original, rotação e tolerância de cinco minutos',()=>{
 const signed=assinar({event:'ORDER_COMPLETED',order_id:randomUUID()});verificarWebhookRevolut(signed.raw,signed.headers,secret);
 verificarWebhookRevolut(signed.raw,{...signed.headers,'revolut-signature':'v1='+'0'.repeat(64)+','+signed.headers['revolut-signature']},secret);
 assert.throws(()=>verificarWebhookRevolut(Buffer.from(signed.raw+' '),signed.headers,secret),{status:401});
 assert.throws(()=>verificarWebhookRevolut(signed.raw,signed.headers,secret,Date.now()+301000),{status:401});assert.throws(()=>verificarWebhookRevolut(signed.raw,signed.headers,secret,Date.now()-301000),{status:401});
});
test('configurações coexistem com NxGate e mantêm chaves cifradas e isolamento de dono',async t=>{
 const f=await fixture(t);await f.p.salvar('dono-a',{chave:'nx_live_fixture_1234567890',ambiente:'producao'},'https://example.com');
 const sameEnv=await f.p.salvar('dono-a',{chave:'nxg_test_fixture_1234567890',ambiente:'sandbox'},'https://example.com');assert.notEqual(sameEnv.integracao.id,f.con.id);
 const list=await f.p.listar('dono-a','https://example.com');assert.equal(list.integracoes.length,3);assert.equal(JSON.stringify(list).includes(key),false);assert.equal(JSON.stringify(list).includes(secret),false);
 const raw=await readFile(path.join(f.pasta,'pagamentos-nxgate.json'),'utf8');assert.equal(raw.includes(key),false);assert.equal(raw.includes(secret),false);
 await assert.rejects(f.p.criarCheckout('dono-b',f.body),{status:404});await assert.rejects(f.p.registrarWebhook('dono-b',f.con.id,'https://example.com'),{status:404});
 await f.p.registrarWebhook('dono-a',f.con.id,'https://example.com');assert.equal(f.webhooks.length,1);
});
test('links reservam pedido antes da API e repetição concorrente não cria outro checkout',async t=>{
 const f=await fixture(t),results=await Promise.all([f.p.criarCheckout('dono-a',f.body),f.p.criarCheckout('dono-a',f.body)]);assert.equal(f.calls(),1);assert.equal(results[0].pedido,results[1].pedido);
 const again=await f.p.criarCheckout('dono-a',f.body);assert.ok(again.checkoutUrl.startsWith('https://sandbox-checkout.revolut.com/'));
 await assert.rejects(f.p.criarCheckout('dono-a',{...f.body,centavos:2090}),{status:409});await assert.rejects(f.p.criarCheckout('dono-a',{...f.body,requestId:randomUUID(),moeda:'BRL'}));
});
test('timeout não repete criação; webhook recupera referência e confirma por consulta',async t=>{
 const f=await fixture(t);f.timeout();await assert.rejects(f.p.criarCheckout('dono-a',f.body),{status:503});const retry=await f.p.criarCheckout('dono-a',f.body);assert.equal(retry.status,'error');assert.equal(f.calls(),1);
 const j=[...f.orders.values()][0];j.state='completed';const signed=assinar({event:'ORDER_COMPLETED',order_id:j.id});await f.p.webhookRevolut(f.con.id,signed.raw,signed.headers);assert.equal((await f.p.store.pedido(retry.pedido)).status,'paid');
});
test('autorização não é pagamento e confirmações duplicadas não somam outra venda',async t=>{
 const f=await fixture(t),r=await f.p.criarCheckout('dono-a',f.body),j=[...f.orders.values()][0];j.state='authorised';let signed=assinar({event:'ORDER_COMPLETED',order_id:j.id});await f.p.webhookRevolut(f.con.id,signed.raw,signed.headers);assert.equal((await f.p.store.pedido(r.pedido)).status,'waiting');
 j.state='completed';await f.p.webhookRevolut(f.con.id,signed.raw,signed.headers);await f.p.webhookRevolut(f.con.id,signed.raw,signed.headers);
 const d=await f.p.painel('dono-a',{ambiente:'sandbox',integracao:f.con.id});assert.equal(d.resumo.pagas,1);assert.deepEqual(d.resumo.receitaPorMoeda,{EUR:1990});assert.equal(d.resumo.receitaCentavos,0);
 j.state='authorised';signed=assinar({event:'ORDER_AUTHORISED',order_id:j.id});await f.p.webhookRevolut(f.con.id,signed.raw,signed.headers);assert.equal((await f.p.store.pedido(r.pedido)).status,'paid');
});
test('valor e moeda divergentes ou outra integração não confirmam pedidos',async t=>{
 const f=await fixture(t),r=await f.p.criarCheckout('dono-a',f.body),j=[...f.orders.values()][0];j.state='completed';j.currency='USD';const signed=assinar({event:'ORDER_COMPLETED',order_id:j.id});await assert.rejects(f.p.webhookRevolut(f.con.id,signed.raw,signed.headers),{status:409});assert.notEqual((await f.p.store.pedido(r.pedido)).status,'paid');
 await assert.rejects(f.p.consultarDoPainel('dono-b',f.con.id,r.pedido),{status:404});
});
test('histórico e reconciliação respeitam conexão e dono, sem somar moedas diferentes',async t=>{
 const f=await fixture(t);await f.p.criarCheckout('dono-a',f.body);await f.p.criarCheckout('dono-a',{...f.body,requestId:randomUUID(),moeda:'USD',centavos:3000});
 for(const j of f.orders.values()){j.state='completed';const s=assinar({event:'ORDER_COMPLETED',order_id:j.id});await f.p.webhookRevolut(f.con.id,s.raw,s.headers);}
 const nx=(await f.p.salvar('dono-a',{chave:'nxg_test_fixture_1234567890',ambiente:'sandbox'},'https://example.com')).integracao;
 await f.p.log(await f.p.store.integracao(nx.id),{origem:'webhook',tipo:'fixture',nome:'Só NxGate',referencia:'nx',resposta:200,verificacao:'Informativo',duracao_ms:0});
 const d=await f.p.painel('dono-a',{integracao:f.con.id,ambiente:'sandbox'});assert.equal(d.eventos.some(e=>e.nome==='Só NxGate'),false);assert.deepEqual(d.resumo.receitaPorMoeda,{EUR:1990,USD:3000});
 assert.equal((await f.p.painel('dono-a',{integracao:nx.id,ambiente:'sandbox'})).resumo.eventos,1);
 await assert.rejects(f.p.painel('dono-b',{integracao:f.con.id}),{status:404});await assert.rejects(f.p.reconciliar('dono-b','sandbox',f.con.id),{status:404});
});
