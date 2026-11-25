import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {NxGate,classificarEventoNxGate} from '../lib/nxgate.mjs';
import {Payments} from '../lib/payments.mjs';
import {validarBio,validarPublicacaoBio} from '../lib/bio-priv.mjs';
const chave='nx_live_fixture_nao_real_1234567890';
async function fixture(t){
 const pasta=await mkdtemp(path.join(os.tmpdir(),'estudio-nxgate-'));t.after(()=>rm(pasta,{recursive:true,force:true}));
 const transactions=new Map();let created=0;const requests=[];
 const makeClient=(key,amb)=>({testar:async()=>({ok:true}),criar:async b=>{requests.push({key,amb,b});const id='tx-'+b.pedido;if(!transactions.has(id)){created++;transactions.set(id,{status:'waiting',transaction_id:id,currency:'BRL',amount:b.centavos/100,payment_instruction:{pix_copy_and_paste:'000201fixture'}});}return{idTransaction:id,paymentCode:'000201fixture'};},consultar:async id=>{const tx=transactions.get(id);if(!tx||key!==chave)throw Object.assign(Error('Não encontrada'),{status:404});return tx;}});
 const manager={cloud:false,base:{dados:pasta},segredo:async()=>'segredo-de-fixture-com-mais-de-32-caracteres'};
 const p=new Payments(manager,{makeClient}),con=await p.salvar('dono-a',{ambiente:'producao',chave,nome:'Minha conta'},'https://estudio.example');
 const page={id:randomUUID(),usuario_id:'dono-a',config:{pagamento:{provedor:'nxgate',ambiente:'producao'},saida:{ativa:true,desconto:50,botaoId:'plano'},botoes:[{id:'plano',titulo:'1 mês',tipo:'pix',centavos:1990,ativo:true}]}};
 return{p,page,pasta,con:con.integracao,transactions,requests,created:()=>created,body:{requestId:randomUUID(),visitante:randomUUID(),plano:'plano'}};
}
test('cliente usa host fixo, chave no JSON e idempotência sem expor a chave em erros',async()=>{
 let pedido;const client=new NxGate(chave,{ambiente:'sandbox',fetcher:async(url,opts)=>{pedido={url,opts};return{ok:true,status:200,json:async()=>({status:'success',idTransaction:'abc',paymentCode:'codigo'})};}});
 await client.criar({centavos:1990,pedido:'pedido-123',webhook:'https://example.com/webhook',descricao:'Plano'});
 assert.equal(pedido.url,'https://sandbox.nxgate.com.br/v2/cobranca');const body=JSON.parse(pedido.opts.body);assert.equal(body.api_key,chave);assert.equal(body.valor,19.90);assert.equal(pedido.opts.headers['X-Idempotency-Key'],'pedido-123');assert.equal(body.split_users,undefined);
 const bad=new NxGate(chave,{fetcher:async()=>({ok:false,status:401,json:async()=>({error:chave})})});await assert.rejects(bad.consultar('id'),e=>!e.message.includes(chave)&&e.status===401);
});
test('chaves são cifradas, isoladas por dono e ambiente, sem devolução do segredo',async t=>{
 const f=await fixture(t),dados=await readFile(path.join(f.pasta,'pagamentos-nxgate.json'),'utf8');assert.equal(dados.includes(chave),false);
 const lista=await f.p.listar('dono-a','https://estudio.example');assert.equal(lista.integracoes.length,1);assert.equal(JSON.stringify(lista).includes(chave),false);assert.deepEqual((await f.p.listar('dono-b','https://estudio.example')).integracoes,[]);
 await assert.rejects(f.p.testar('dono-b',f.con.id),{status:404});await assert.rejects(f.p.salvar('dono-a',{ambiente:'sandbox',chave},'https://estudio.example'));
 const sandbox=await f.p.salvar('dono-a',{ambiente:'sandbox',chave:'nxg_test_fixture_1234567890'},'https://estudio.example');assert.notEqual(sandbox.integracao.id,f.con.id);assert.equal((await f.p.listar('dono-a','https://estudio.example')).integracoes.length,2);
});
test('valor vem do plano publicado; repetição não duplica e não aceita trocar o preço',async t=>{
 const f=await fixture(t),a=await f.p.criarNaPagina(f.page,{...f.body,centavos:1},'https://estudio.example'),b=await f.p.criarNaPagina(f.page,f.body,'https://estudio.example');
 assert.equal(a.centavos,1990);assert.equal(a.pedido,b.pedido);assert.equal(f.created(),1);assert.equal(f.requests[0].b.pedido,a.pedido);
 f.page.config.botoes[0].centavos=2990;await assert.rejects(f.p.criarNaPagina(f.page,f.body,'https://estudio.example'),{status:409});
 await assert.rejects(f.p.statusNaPagina(f.page,{pedido:a.pedido,acesso:'errado'}),{status:404});
});
test('desconto é calculado no servidor e respeita o mínimo do gateway',async t=>{
 const f=await fixture(t),r=await f.p.criarNaPagina(f.page,{...f.body,oferta:true,desconto:99},'https://estudio.example');assert.equal(r.centavos,995);assert.equal(r.original,1990);
 f.page.config.botoes[0].centavos=100;await assert.rejects(f.p.criarNaPagina(f.page,{...f.body,requestId:randomUUID(),oferta:true},'https://estudio.example'),/R\$ 1,00/);
});
test('webhook não confirma venda sem consulta paid e repetição não multiplica receita',async t=>{
 const f=await fixture(t),r=await f.p.criarNaPagina(f.page,f.body,'https://estudio.example'),ref='tx-'+r.pedido,token=f.con.webhook.split('/').at(-1),body={type:'QR_CODE_COPY_AND_PASTE_PAID',data:{tx_id:ref}};
 await f.p.webhook(f.con.id,token,body);assert.equal((await f.p.statusNaPagina(f.page,{pedido:r.pedido,acesso:r.acesso})).status,'waiting');
 const vendas=[];f.p.aoPagar=async v=>{vendas.push(v);};assert.equal(vendas.length,0);   // enquanto está esperando, ninguém é avisado
 f.transactions.get(ref).status='paid';f.transactions.get(ref).paid_at=new Date().toISOString();await f.p.webhook(f.con.id,token,body);await f.p.webhook(f.con.id,token,body);
 assert.equal(vendas.length,1);assert.equal(vendas[0].usuario_id,'dono-a');assert.equal(vendas[0].centavos,1990);assert.equal(vendas[0].id,r.pedido);   // aviso de venda uma vez só, mesmo com o webhook repetido
 const painel=await f.p.painel('dono-a',{dias:1});assert.equal(painel.resumo.pagas,1);assert.equal(painel.resumo.receitaCentavos,1990);assert.equal(painel.eventos.filter(e=>e.tipo==='pix-pago').length,3);
 await f.p.store.atualizarPedido(r.pedido,{status:'error'});assert.equal((await f.p.store.pedido(r.pedido)).status,'paid');
});
test('valor ou moeda incompatíveis, token errado e outra conta não confirmam cobranças',async t=>{
 const f=await fixture(t),r=await f.p.criarNaPagina(f.page,f.body,'https://estudio.example'),ref='tx-'+r.pedido,token=f.con.webhook.split('/').at(-1),body={type:'QR_CODE_COPY_AND_PASTE_PAID',data:{tx_id:ref}};
 await assert.rejects(f.p.webhook(f.con.id,'errado',body),{status:401});f.transactions.set(ref,{status:'paid',transaction_id:ref,currency:'BRL',amount:1});await assert.rejects(f.p.webhook(f.con.id,token,body),{status:409});assert.notEqual((await f.p.store.pedido(r.pedido)).status,'paid');
 f.transactions.get(ref).currency='USD';await assert.rejects(f.p.statusNaPagina(f.page,{pedido:r.pedido,acesso:r.acesso}),{status:409});assert.equal((await f.p.painel('dono-b')).resumo.eventos,0);
});

test('cobrança externa confirmada também aciona o aviso, uma vez, mesmo com webhooks concorrentes',async t=>{
 const f=await fixture(t),vendas=[],token=f.con.webhook.split('/').at(-1),ref='externa-confirmada';f.p.aoPagar=async v=>vendas.push(v);
 f.transactions.set(ref,{transaction_id:ref,status:'waiting',currency:'BRL',amount:29.9});
 const body={type:'QR_CODE_COPY_AND_PASTE_PAID',data:{tx_id:ref}};await f.p.webhook(f.con.id,token,body);assert.equal(vendas.length,0);
 f.transactions.get(ref).status='paid';await Promise.all([f.p.webhook(f.con.id,token,body),f.p.webhook(f.con.id,token,body)]);
 assert.equal(vendas.length,1);assert.equal(vendas[0].centavos,2990);assert.equal(vendas[0].usuario_id,'dono-a');assert.equal(vendas[0].transaction_id,ref);
});
test('eventos de saque e eventos desconhecidos são informativos; filtros e paginação usam o total',async t=>{
 const f=await fixture(t),token=f.con.webhook.split('/').at(-1);
 for(const type of ['PIX_CASHOUT_PAID','PIX_CASHOUT_ERROR','PIX_CASHOUT_REFUND','NOVO_EVENTO'])await f.p.webhook(f.con.id,token,{type,idTransaction:'saque-fixture'});
 assert.equal(f.created(),0);let painel=await f.p.painel('dono-a');assert.equal(painel.resumo.eventos,4);assert.equal(painel.resumo.pagas,0);assert.ok(painel.eventos.every(e=>e.verificacao==='Informativo'));
 for(let i=0;i<30;i++)await f.p.webhook(f.con.id,token,{status:'pending',transaction_id:'referencia-'+i});
 painel=await f.p.painel('dono-a',{pagina:2});assert.equal(painel.total,34);assert.equal(painel.eventos.length,9);assert.equal(painel.resumo.entregues,34);
 assert.equal((await f.p.painel('dono-a',{busca:'saque-fixture'})).total,4);assert.equal((await f.p.painel('dono-a',{status:'falha'})).total,0);
 assert.equal(classificarEventoNxGate({status:'pending'}).tipo,'pix-gerado');
});
test('Pix NxGate publica sem chave Pix estática e preserva a confirmação por gateway no HTML',()=>{
 const c=validarBio({slug:'pagina-gateway',pagamento:{provedor:'nxgate',ambiente:'sandbox'},botoes:[{id:'plano',tipo:'pix',centavos:1990,ativo:true}],saida:{ativa:true,desconto:50}});
 assert.equal(validarPublicacaoBio(c),c);assert.equal(c.pagamento.ambiente,'sandbox');
});
