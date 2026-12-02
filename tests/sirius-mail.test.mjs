import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';import path from 'node:path';
import {SiriusMail,SiriusMailPedidos,ofertaSirius,rotaSirius,pedidoSiriusPublico} from '../lib/sirius-mail.mjs';
import {UserWorkspace} from '../lib/user-workspace.mjs';
const KEY='sm_live_'+'a'.repeat(40),OWNER='owner-1';
const order=()=>({id:'order_1',email:'conta@gmail.com',status:'waiting_code',codes:[],locked_codes:0,extra_code_price:'0.05',price:'2.50',price_cents:250,can_cancel:false,created_at:'2026-12-01T12:00:00Z',final:false});
async function montar(t){const dir=await mkdtemp(path.join(os.tmpdir(),'sirius-fixture-'));t.after(()=>rm(dir,{recursive:true,force:true}));const w=new UserWorkspace({base:{dados:dir},cloud:false}),o=order();let now=100000,buy=0,get=0,unlock=0,timeout=false;const c={configurado:()=>true,me:async()=>({balance_cents:8740,open_orders:1}),services:async()=>({sales_enabled:true,services:[{id:'instagram',gmail:{price_cents:250,in_stock:true,stock:null}}]}),comprar:async ref=>{buy++;o.reference=ref;return structuredClone(o);},pedido:async()=>{get++;return structuredClone(o);},desbloquear:async()=>{unlock++;o.codes.push({code:'654321',received_at:'2026-12-01T12:01:00Z'});o.last_code='654321';o.locked_codes--;o.status='completed';if(timeout)throw Object.assign(Error('Conexão interrompida'),{status:503});return structuredClone(o);}};return {service:new SiriusMailPedidos(w,{client:c,agora:()=>now}),o,c,advance:n=>now+=n,stats:()=>({buy,get,unlock}),timeout:()=>timeout=true};}
test('cliente usa somente host oficial, Bearer no servidor e idempotência; erro não expõe a chave',async()=>{const calls=[],client=new SiriusMail({key:KEY,fetcher:async(u,o)=>{calls.push([u,o]);return new Response(JSON.stringify({ok:true,data:order()}),{status:201});}});await client.comprar('pedido-1');assert.equal(calls[0][0],'https://siriusmail.com.br/api/v1/orders');assert.equal(calls[0][1].headers.Authorization,'Bearer '+KEY);assert.equal(calls[0][1].headers['Idempotency-Key'],'pedido-1');assert.deepEqual(JSON.parse(calls[0][1].body),{service:'instagram',domain:'gmail.com',server:1,reference:'pedido-1'});const bad=new SiriusMail({key:KEY,fetcher:async()=>new Response(JSON.stringify({ok:false,error:{code:'UNAUTHORIZED',message:KEY}}),{status:401})});await assert.rejects(bad.me(),e=>e.status===401&&!e.message.includes(KEY));});
test('429 respeita Retry-After sem repetir chamadas durante a janela',async()=>{let n=0;const c=new SiriusMail({key:KEY,fetcher:async()=>{n++;return new Response(JSON.stringify({ok:false,error:{code:'RATE_LIMITED'}}),{status:429,headers:{'Retry-After':'60'}});}});await assert.rejects(c.me(),e=>e.retryAfter===60);await assert.rejects(c.services(),e=>e.status===429&&e.retryAfter>0);assert.equal(n,1);});
test('preço usa centavos, estoque nulo é válido e serviço pausado não permite compra pela tela',()=>{const b={sales_enabled:true,services:[{id:'instagram',gmail:{price:'2.50',in_stock:true,stock:null}}]};assert.deepEqual(ofertaSirius(b),{disponivel:true,centavos:250});assert.equal(ofertaSirius({...b,sales_enabled:false}).disponivel,false);b.services[0].gmail.stock=0;assert.equal(ofertaSirius(b).disponivel,false);});
test('compra concorrente e repetição mantêm um pedido; timeout reutiliza a referência',async t=>{const h=await montar(t),[a,b]=await Promise.all([h.service.comprar(OWNER,'compra-123'),h.service.comprar(OWNER,'compra-123')]);assert.equal(a.id,b.id);assert.equal(h.stats().buy,1);assert.ok(!JSON.stringify(a).includes(KEY));assert.equal((await h.service.listar(OWNER)).pedidos.length,1);const other=await montar(t),refs=[];let first=true;other.c.comprar=async ref=>{refs.push(ref);if(first){first=false;throw Error('timeout');}return order();};await assert.rejects(other.service.comprar(OWNER,'retry-123'));await other.service.comprar(OWNER,'retry-123');assert.equal(refs[0],refs[1]);});
test('polling aguarda 5 segundos e devolve o código do pedido do próprio dono',async t=>{const h=await montar(t),p=await h.service.comprar(OWNER,'compra-123'),id=p.id.slice(7);await h.service.consultar(OWNER,id);await h.service.consultar(OWNER,id);assert.equal(h.stats().get,0);h.o.codes=[{code:'123456'}];h.o.status='completed';h.advance(5000);const r=await h.service.consultar(OWNER,id);assert.equal(r.codigo,'123456');assert.equal(h.stats().get,1);await assert.rejects(h.service.consultar('outra-conta',id),e=>e.status===404);});
test('código extra exige valor confirmado; resposta incerta não cobra novamente após consulta confirmar',async t=>{const h=await montar(t),p=await h.service.comprar(OWNER,'compra-123'),id=p.id.slice(7);h.o.locked_codes=2;h.advance(5000);await assert.rejects(h.service.liberar(OWNER,id,{chave:'unlock-123',centavos:50}),/valor/);assert.equal(h.stats().unlock,0);h.timeout();await assert.rejects(h.service.liberar(OWNER,id,{chave:'unlock-123',centavos:5}),/Conexão/);assert.equal(h.stats().unlock,1);await assert.rejects(h.service.liberar(OWNER,id,{chave:'unlock-123',centavos:5}),/anterior/);h.advance(5000);const r=await h.service.liberar(OWNER,id,{chave:'unlock-123',centavos:5});assert.equal(r.codigo,'654321');assert.equal(h.stats().unlock,1);});
test('cancelamento indisponível não chama fornecedor e pedido expirado não promete estorno',async t=>{const h=await montar(t),p=await h.service.comprar(OWNER,'compra-123');await assert.rejects(h.service.cancelar(OWNER,p.id.slice(7)),/não permite/);const x=pedidoSiriusPublico({id:'x',pedido:{...order(),status:'expired',codes:[{code:'123456'}],refunded:false,final:true}});assert.equal(x.status,'canceled');assert.equal(x.estornado,false);});
test('rota libera usuários comuns autenticados e bloqueia chamadas sem login',async t=>{const h=await montar(t);const estado=await rotaSirius({m:'GET',seg:['sirius-mail','estado'],userId:OWNER,admin:false,service:h.service});assert.equal(estado[0],200);assert.equal(estado[1].permitido,true);assert.equal(estado[1].precoCadastroGmail,250);const compra=await rotaSirius({m:'POST',seg:['sirius-mail','comprar'],userId:OWNER,admin:false,body:{chave:'compra-123'},service:h.service});assert.equal(compra[0],200);assert.equal(h.stats().buy,1);const id=compra[1].id.slice(7);await assert.rejects(rotaSirius({m:'GET',seg:['sirius-mail','pedidos',id],userId:'outro-usuario',admin:false,service:h.service}),e=>e.status===404);assert.equal((await rotaSirius({m:'POST',seg:['sirius-mail','comprar'],body:{chave:'compra-124'},service:h.service}))[0],401);assert.equal(h.stats().buy,1);});

import {servidoresSirius} from '../lib/sirius-ofertas.mjs';
const doisServidores=()=>({sales_enabled:true,services:[{id:'instagram',gmail:{price_cents:240,in_stock:true,stock:204},servers:[{server:1,gmail:{price_cents:240,in_stock:true,stock:204}},{server:2,gmail:{price_cents:260,in_stock:true,stock:null}}]}]});
test('servidores mantêm preços e estoques separados; falta em um não oculta o outro',()=>{const d=doisServidores(),ss=servidoresSirius(d);assert.deepEqual(ss.map(s=>[s.servidor,s.precoCadastroGmail,s.estoque,s.disponivel]),[[1,240,204,true],[2,260,null,true]]);d.services[0].servers[0].gmail.stock=0;assert.equal(ofertaSirius(d,1).disponivel,false);assert.equal(ofertaSirius(d,2).disponivel,true);});
test('compra no Servidor 2 envia o servidor e valida preço sem trocar para o mais barato',async t=>{const h=await montar(t),calls=[];h.c.services=async()=>doisServidores();h.c.comprar=async(ref,op)=>{calls.push([ref,op]);return order();};const r=await h.service.comprar(OWNER,'servidor-2',{servidor:2,centavos:260});assert.equal(r.servidor,2);assert.equal(calls[0][1].servidor,2);await h.service.comprar(OWNER,'servidor-2',{servidor:2,centavos:260});assert.equal(calls.length,1);await assert.rejects(h.service.comprar(OWNER,'servidor-2',{servidor:1,centavos:240}),e=>e.code==='IDEMPOTENCY_CONFLICT');assert.equal(calls.length,1);});
test('preço alterado ou estoque zero bloqueiam antes de comprar; recusa invalida cotação',async t=>{const h=await montar(t);h.c.services=async()=>doisServidores();await assert.rejects(h.service.comprar(OWNER,'preco-123',{servidor:2,centavos:240}),e=>e.code==='PRICE_CHANGED');assert.equal(h.stats().buy,0);const d=doisServidores();d.services[0].servers[1].gmail.stock=0;h.c.services=async()=>d;await assert.rejects(h.service.comprar(OWNER,'estoque-123',{servidor:2,centavos:260}),e=>e.code==='OUT_OF_STOCK');assert.equal(h.stats().buy,0);h.c.services=async()=>doisServidores();h.c.comprar=async()=>{throw Object.assign(Error('out'),{code:'OUT_OF_STOCK',status:409});};h.service.cache={em:100000,valor:{}};await assert.rejects(h.service.comprar(OWNER,'recusa-123',{servidor:1,centavos:240}),e=>e.message.includes('Servidor 1')&&!e.message.includes('está sem Gmail'));assert.equal(h.service.cache,null);});
test('cliente envia server 2 literalmente no POST oficial',async()=>{let body;const c=new SiriusMail({key:KEY,fetcher:async(u,o)=>{body=JSON.parse(o.body);return Response.json({ok:true,data:order()});}});await c.comprar('ref',{servidor:2});assert.equal(body.server,2);});

test('preço geral não é atribuído ao Servidor 1 quando só o Servidor 2 foi listado',()=>{const d=doisServidores();d.services[0].servers=d.services[0].servers.slice(1);assert.deepEqual(servidoresSirius(d).map(s=>s.servidor),[2]);assert.equal(ofertaSirius(d,1).disponivel,false);assert.equal(ofertaSirius(d,2).centavos,260);});

test('next-code usa endpoint oficial e NOT_APPLICABLE confirma preparação sem comprar outro endereço',async t=>{
 let url;const client=new SiriusMail({key:KEY,fetcher:async(u)=>{url=u;return Response.json({ok:true,data:order()});}});await client.proximoCodigo('order_1');assert.equal(url,'https://siriusmail.com.br/api/v1/orders/order_1/next-code');
 const h=await montar(t),p=await h.service.comprar(OWNER,'next-compra');h.o.codes=[{code:'123456'}];h.o.status='completed';h.advance(5000);let n=0;h.c.proximoCodigo=async()=>{n++;throw Object.assign(Error('automático'),{code:'NOT_APPLICABLE',status:409});};
 const args={m:'POST',seg:['sirius-mail','pedidos',p.id.slice(7),'next-code'],userId:OWNER,body:{chave:'preparar-123'},service:h.service};
 const [a,b]=await Promise.all([rotaSirius(args),rotaSirius(args)]);assert.equal(a[1].preparacao.pronto,true);assert.deepEqual(a[1].preparacao.anteriores,['123456']);assert.equal(b[0],200);assert.equal(n,1);assert.equal(h.stats().buy,1);
 await assert.rejects(h.service.proximoCodigo('outro-owner',p.id.slice(7),{chave:'preparar-123'}),e=>e.status===404);
});
test('primeiro código não chama next-code e pedido encerrado ou código anterior pendente impedem nova conta',async t=>{
 const h=await montar(t),p=await h.service.comprar(OWNER,'first-code');h.c.proximoCodigo=async()=>{throw Error('não deveria chamar');};
 assert.equal((await h.service.proximoCodigo(OWNER,p.id.slice(7),{chave:'primeiro-123'})).preparacao.pronto,true);
 h.o.locked_codes=1;h.advance(5000);await assert.rejects(h.service.proximoCodigo(OWNER,p.id.slice(7),{chave:'segundo-123'}),e=>e.code==='PENDING_CODE');
 h.o.locked_codes=0;h.o.status='expired';h.o.final=true;h.advance(5000);await assert.rejects(h.service.proximoCodigo(OWNER,p.id.slice(7),{chave:'terceiro-123'}),e=>e.code==='ORDER_CLOSED');
});

test('contagem por Gmail persiste, deduplica Instagram e não conta códigos como contas',async t=>{
 const h=await montar(t),p=await h.service.comprar(OWNER,'usos-compra'),id=p.id.slice(7);h.o.codes=[{code:'123456'},{code:'654321'}];h.advance(5000);await h.service.consultar(OWNER,id);
 assert.equal((await h.service.listar(OWNER)).pedidos[0].uso.criadas,0);
 await Promise.all([h.service.registrarUso(OWNER,id,{username:'ana01',registro:'job:1'}),h.service.registrarUso(OWNER,id,{username:'ana01',registro:'historico:1'})]);
 assert.equal((await h.service.listar(OWNER)).pedidos[0].uso.criadas,1);
 for(let i=2;i<=5;i++)await h.service.registrarUso(OWNER,id,{username:'ana0'+i,registro:'job:'+i});
 const novaInstancia=new SiriusMailPedidos(h.service.w,{client:h.c,agora:()=>100000});const uso=(await novaInstancia.listar(OWNER)).pedidos[0].uso;assert.equal(uso.criadas,5);assert.equal(uso.restantes,0);assert.equal(uso.contas.length,5);
 await assert.rejects(novaInstancia.registrarUso(OWNER,id,{username:'sexta',registro:'job:6'}),e=>e.code==='EMAIL_LIMIT_REACHED');
 await assert.rejects(novaInstancia.proximoCodigo(OWNER,id,{chave:'sexta-123'}),e=>e.code==='EMAIL_LIMIT_REACHED');
 await assert.rejects(novaInstancia.registrarUso('outra-conta',id,{username:'intruso',registro:'job:1'}),e=>e.status===404);
});
test('a mesma caixa em pedidos diferentes e aliases compartilha o limite',async t=>{
 const h=await montar(t),a=await h.service.comprar(OWNER,'email-um');h.o.email='c.on.ta+segundo@gmail.com';const b=await h.service.comprar(OWNER,'email-dois');
 await h.service.registrarUso(OWNER,a.id.slice(7),{username:'teste1',registro:'r1'});await h.service.registrarUso(OWNER,b.id.slice(7),{username:'teste2',registro:'r2'});
 assert.ok((await h.service.listar(OWNER)).pedidos.every(p=>p.uso.criadas===2));
});

test('excluir da lista persiste, remove pedidos duplicados do Gmail e preserva histórico e uso',async t=>{
 const h=await montar(t),a=await h.service.comprar(OWNER,'excluir-um'),id=a.id.slice(7);
 await h.service.registrarUso(OWNER,id,{username:'conta_criada',registro:'manual:conta_criada'});
 h.o.email='c.on.ta+alias@gmail.com';const b=await h.service.comprar(OWNER,'excluir-dois');
 h.o.email='preservar@gmail.com';const outro=await h.service.comprar(OWNER,'preservar-pedido');
 await assert.rejects(h.service.excluir('intruso',id),e=>e.status===404);
 assert.equal((await h.service.listar(OWNER)).pedidos.length,3);
 const [status,r]=await rotaSirius({m:'DELETE',seg:['sirius-mail','pedidos',id],userId:OWNER,service:h.service});
 assert.equal(status,200);assert.deepEqual(new Set(r.ids),new Set([a.id,b.id]));
 const reiniciado=new SiriusMailPedidos(h.service.w,{client:h.c});
 assert.deepEqual((await reiniciado.listar(OWNER)).pedidos.map(p=>p.id),[outro.id]);
 assert.equal((await reiniciado.ler(OWNER,id)).pedido.id,'order_1');
 assert.equal(reiniciado.resumoUso(await reiniciado.lerUsos(OWNER),'conta@gmail.com').criadas,1);
 assert.equal(h.stats().buy,3);
});
test('recusa de estoque persiste por servidor, atualiza cotação e não repete compra durante um minuto',async t=>{
 const h=await montar(t);h.c.services=async()=>doisServidores();let compras=0;
 h.c.comprar=async()=>{compras++;throw Object.assign(Error('out'),{status:409,code:'OUT_OF_STOCK'});};
 await assert.rejects(h.service.comprar(OWNER,'estoque-recusado',{servidor:2,centavos:260}),e=>e.code==='OUT_OF_STOCK');
 const outraInstancia=new SiriusMailPedidos(h.service.w,{client:h.c,agora:()=>100000});
 const estado=await outraInstancia.estado(OWNER);
 assert.equal(estado.servidores.find(s=>s.servidor===2).disponivel,false);
 assert.equal(estado.servidores.find(s=>s.servidor===1).disponivel,true);
 assert.equal((await outraInstancia.estado('outro')).servidores.find(s=>s.servidor===2).disponivel,true);
 await assert.rejects(h.service.comprar(OWNER,'estoque-recusado',{servidor:2,centavos:260}),e=>e.code==='OUT_OF_STOCK');
 assert.equal(compras,1);h.advance(60001);
 assert.equal((await h.service.estado(OWNER)).servidores.find(s=>s.servidor===2).disponivel,true);
});
