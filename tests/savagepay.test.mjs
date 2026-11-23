import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {SavagePay,cpfValido,validarCliente,liveViewSeguro,classificarEventoSavage} from '../lib/savagepay.mjs';
import {GatewayPayments} from '../lib/savagepay-payments.mjs';
const pk='pk_fixture_nao_real_123456',sk='sk_fixture_nao_real_secret_123456789';
const cliente={nome:'Maria Silva',email:'Maria@Email.com',telefone:'(11) 99999-9999',cpf:'529.982.247-25'};
const live='https://api.savagepays.com.br/api/public/live-view-pixel/clabc?s=assinatura';
test('savagepay: cpf, dados do pagador e pixel do Live View',()=>{
  assert.equal(cpfValido('529.982.247-25'),true);assert.equal(cpfValido('111.111.111-11'),false);assert.equal(cpfValido('123'),false);
  assert.deepEqual(validarCliente(cliente),{nome:'Maria Silva',email:'maria@email.com',telefone:'11999999999',cpf:'52998224725'});
  assert.throws(()=>validarCliente({...cliente,cpf:'11111111111'}),/CPF/);assert.throws(()=>validarCliente({...cliente,nome:'Maria'}),/nome completo/);assert.throws(()=>validarCliente({...cliente,telefone:'123'}),/celular/);
  assert.equal(liveViewSeguro(live),live);assert.equal(liveViewSeguro('https://evil.example/api/public/live-view-pixel/x'),null);assert.equal(liveViewSeguro('http://api.savagepays.com.br/api/public/live-view-pixel/x'),null);assert.equal(liveViewSeguro('https://api.savagepays.com.br/outro'),null);
  assert.equal(classificarEventoSavage({event:'pix.paid',data:{id:'c1'}}).tipo,'pix-pago');assert.equal(classificarEventoSavage({event:'pix.refunded',data:{id:'c1'}}).referencia,'c1');
});
test('savagepay: cliente HTTP manda headers, valor em reais e idempotência; erros não vazam o secret',async()=>{
  let req;const c=new SavagePay(pk,sk,{fetcher:async(url,o)=>{req={url,o};return{ok:true,status:201,json:async()=>({success:true,data:{id:'c1',pixCode:'000201x'}})};}});
  const d=await c.criar({centavos:1990,descricao:'Plano',cliente:validarCliente(cliente),idem:'ordem-12345678'});
  assert.equal(d.id,'c1');assert.equal(req.url,'https://api.savagepays.com.br/api/v1/pix');assert.equal(req.o.headers['X-API-Key'],pk);assert.equal(req.o.headers['X-API-Secret'],sk);assert.equal(req.o.headers['Idempotency-Key'],'ordem-12345678');
  const b=JSON.parse(req.o.body);assert.equal(b.amount,19.9);assert.equal(b.customer.document.number,'52998224725');
  const ruim=new SavagePay(pk,sk,{fetcher:async()=>({ok:false,status:401,json:async()=>({success:false,error:'Credenciais inválidas '+sk})})});
  await assert.rejects(ruim.consultar('c1'),e=>e.status===401&&!e.message.includes(sk));
  const val=new SavagePay(pk,sk,{fetcher:async()=>({ok:false,status:400,json:async()=>({success:false,error:['Verifique o CPF e tente novamente.']})})});
  await assert.rejects(val.criar({centavos:1990,cliente:validarCliente(cliente),idem:'x'.repeat(10)}),/CPF/);
});
async function fixture(t,{pago=false}={}){
  const pasta=await mkdtemp(path.join(os.tmpdir(),'estudio-savage-'));t.after(()=>rm(pasta,{recursive:true,force:true}));
  const cobrancas=new Map();let criadas=0;const manager={cloud:false,base:{dados:pasta},segredo:async()=>'segredo-de-fixture-com-mais-de-32-caracteres'};
  const makeSavage=()=>({testar:async()=>({ok:true}),criar:async b=>{if(!cobrancas.has(b.idem)){criadas++;cobrancas.set(b.idem,{id:'c'+b.idem.replace(/-/g,'').slice(0,20),status:'PENDING',amountCents:b.centavos});}const x=cobrancas.get(b.idem);return{id:x.id,status:'PENDING',pixCode:'000201fixture'+x.id,liveViewPixelUrl:live};},consultar:async id=>{const x=[...cobrancas.values()].find(v=>v.id===id);if(!x)throw Object.assign(new Error('nao'),{status:404});if(pago)x.status='PAID';return{...x,pixCode:'000201fixture'};}});
  const p=new GatewayPayments(manager,{makeSavage}),con=await p.salvarSavage('dono',{chave:pk,segredo:sk,nome:'Minha SavagePay'},'https://estudio.example');
  const page={id:randomUUID(),usuario_id:'dono',slug:'minha-bio',config:{pagamento:{provedor:'nxgate',gateway:'savagepay',ambiente:'producao'},saida:{ativa:true,desconto:50,botaoId:'plano'},mimo:{ativo:true,minimo:499},botoes:[{id:'plano',titulo:'1 mês',tipo:'pix',centavos:1990,ativo:true}]}};
  return{p,page,pasta,con:con.integracao,criadas:()=>criadas,cobrancas,body:()=>({requestId:randomUUID(),visitante:randomUUID(),plano:'plano',cliente})};
}
test('savagepay: chaves cifradas e isoladas; Pix de plano exige dados, é idempotente e devolve o Live View',async t=>{
  const f=await fixture(t),arq=await readFile(path.join(f.pasta,'pagamentos-nxgate.json'),'utf8');
  assert.equal(arq.includes(sk),false);assert.equal(arq.includes(pk),false);
  const lista=await f.p.listar('dono','https://estudio.example');assert.equal(lista.integracoes[0].provedor,'savagepay');assert.equal(JSON.stringify(lista).includes(sk),false);assert.deepEqual((await f.p.listar('outro','https://estudio.example')).integracoes,[]);
  await assert.rejects(f.p.salvarSavage('dono',{chave:'xx',segredo:sk}),/pk_/);assert.equal((await f.p.testar('dono',f.con.id)).ok,true);await assert.rejects(f.p.testar('outro',f.con.id),{status:404});
  const b=f.body();await assert.rejects(f.p.criarNaPagina(f.page,{...b,cliente:undefined},'https://estudio.example'),/nome completo/);
  const j=await f.p.criarNaPagina(f.page,b,'https://estudio.example');assert.equal(j.status,'waiting');assert.ok(j.codigo.startsWith('000201'));assert.equal(j.liveView,live);assert.equal(j.centavos,1990);
  const j2=await f.p.criarNaPagina(f.page,b,'https://estudio.example');assert.equal(j2.pedido,j.pedido);assert.equal(f.criadas(),1);
  const o=await f.p.criarNaPagina(f.page,{...f.body(),plano:undefined,oferta:true},'https://estudio.example');assert.equal(o.centavos,995);
  const m=await f.p.criarNaPagina(f.page,{...f.body(),mimo:true,centavos:1234},'https://estudio.example');assert.equal(m.centavos,1234);
});
test('savagepay: pagamento só confirma por consulta e o webhook exige o segredo da rota',async t=>{
  const f=await fixture(t,{pago:true}),j=await f.p.criarNaPagina(f.page,f.body(),'https://estudio.example');
  const pub=(await f.p.listar('dono','https://estudio.example')).integracoes[0],[,,,,id,token]=new URL(pub.webhook).pathname.split('/');
  await assert.rejects(f.p.webhookSavage(id,'errado',{event:'pix.paid',data:{id:'x'}}),{status:401});
  const ref=[...f.cobrancas.values()][0].id;await f.p.webhookSavage(id,token,{event:'pix.paid',data:{id:ref}});
  const st=await f.p.statusNaPagina(f.page,{pedido:j.pedido,acesso:j.acesso});assert.equal(st.status,'paid');
});
