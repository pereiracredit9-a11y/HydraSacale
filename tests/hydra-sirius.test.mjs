import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {HydraStore} from '../lib/hydra-store.mjs';
import {HydraCarteira} from '../lib/hydra-carteira.mjs';
import {HydraSirius} from '../lib/hydra-sirius.mjs';

const erroSirius=(code,status=409)=>Object.assign(Error(code),{status,code});
async function montar({configurado=true}={}){
  const store=new HydraStore({cloud:false,base:{dados:await mkdtemp(path.join(os.tmpdir(),'hs-'))}});
  const relogio={t:Date.parse('2026-01-01T00:00:00Z')};
  const client={compras:[],falhas:[],preco:[249,250],estoque:true,estadoPedido:{status:'waiting_code',email:'conta@gmail.com',codes:[],last_code:null},
    configurado:()=>configurado,
    async services(){return {sales_enabled:true,services:[{id:'instagram',servers:[1,2].map((n,i)=>({server:n,domain:'gmail.com',gmail:{price_cents:this.preco[i],in_stock:this.estoque,stock:50}}))}]};},
    async comprar(ref,{servidor}){const f=this.falhas.shift();if(f)throw f;this.compras.push({ref,servidor});return {id:'ord'+'x'.repeat(10)+this.compras.length,email:'conta@gmail.com',status:'waiting_code',price_cents:this.preco[servidor-1]};},
    async pedido(id){return {id,...this.estadoPedido};},
    async cancelar(){const f=this.falhas.shift();if(f)throw f;this.estadoPedido={...this.estadoPedido,status:'cancelled'};}};
  const sirius=new HydraSirius({client,agora:()=>relogio.t,validadeMs:60000});
  const c=new HydraCarteira({store,smsbear:{configurado:()=>true},sirius,pagamentos:{segredo:async()=>'segredo'},agora:()=>relogio.t,espera:async()=>{}});
  return {c,store,client,sirius,relogio};
}
const pedir=(extra={})=>({owner:'u1',tipo:'email',uso:'aba',provedor:'sirius',servidor:1,origin:'',...extra});

test('usuário paga custo + R$ 1,00 do saldo e o Sirius recebe a chave do pedido e o servidor',async()=>{
  const s=await montar();await s.store.creditar('u1',1000,'teste');
  const r=await s.c.comprar(pedir({servidor:2}));
  assert.equal(r.provedor,'sirius');assert.equal(r.preco,350);assert.equal(r.email,'conta@gmail.com');assert.equal(r.status,'waiting');
  assert.equal(await s.store.saldo('u1'),650);
  assert.equal(s.client.compras.length,1);assert.equal(s.client.compras[0].servidor,2);assert.match(s.client.compras[0].ref,/^[0-9a-f-]{36}$/);
});

test('administrador compra sem usar saldo',async()=>{
  const s=await montar();
  const r=await s.c.comprar(pedir({owner:'adm',admin:true}));
  assert.equal(r.preco,0);assert.equal(s.client.compras.length,1);assert.equal(await s.store.saldo('adm'),0);
});

test('sem saldo nada é comprado',async()=>{
  const s=await montar();await s.store.creditar('u1',100,'teste');
  await assert.rejects(s.c.comprar(pedir()),/saldo/i);
  assert.equal(s.client.compras.length,0);assert.equal(await s.store.saldo('u1'),100);
});

test('limite de preço da pessoa vale sobre o preço final e não debita',async()=>{
  const s=await montar();await s.store.creditar('u1',1000,'teste');
  await assert.rejects(s.c.comprar(pedir({maxPrice:3})),/limite/i);
  assert.equal(s.client.compras.length,0);assert.equal(await s.store.saldo('u1'),1000);
});

test('sem estoque, o saldo é devolvido e a mensagem não expõe o fornecedor',async()=>{
  const s=await montar();await s.store.creditar('u1',1000,'teste');
  s.client.falhas.push(erroSirius('OUT_OF_STOCK'));
  await assert.rejects(s.c.comprar(pedir()),/Seu saldo não foi descontado/);
  assert.equal(await s.store.saldo('u1'),1000);
});

test('saldo do Sirius esgotado aparece ao usuário como indisponível, sem citar a conta da plataforma',async()=>{
  const s=await montar();await s.store.creditar('u1',1000,'teste');
  s.client.falhas.push(erroSirius('INSUFFICIENT_BALANCE',402));
  await assert.rejects(s.c.comprar(pedir()),e=>/indisponível agora/.test(e.message)&&!/Sirius/i.test(e.message));
  assert.equal(await s.store.saldo('u1'),1000);
});

test('preço que subiu entre a lista e a compra bloqueia sem cobrar',async()=>{
  const s=await montar();await s.store.creditar('u1',1000,'teste');
  await s.c.ofertaSirius(false);s.client.preco=[400,400];
  await assert.rejects(s.c.comprar(pedir()),/preço mudou/i);
  assert.equal(s.client.compras.length,0);assert.equal(await s.store.saldo('u1'),1000);
});

test('código chega, o pedido vira recebido e o saldo não volta',async()=>{
  const s=await montar();await s.store.creditar('u1',1000,'teste');
  const r=await s.c.comprar(pedir());
  s.client.estadoPedido={status:'completed',email:'conta@gmail.com',codes:[{code:'482913'}],last_code:'482913'};
  s.c.consultas.clear();const p=await s.c.consultar('u1',false,r.id);
  assert.equal(p.status,'received');assert.equal(p.codigo,'482913');assert.equal(await s.store.saldo('u1'),1000-349);
});

test('pedido encerrado sem código devolve o saldo uma única vez',async()=>{
  const s=await montar();await s.store.creditar('u1',1000,'teste');
  const r=await s.c.comprar(pedir());
  s.client.estadoPedido={status:'cancelled',email:'conta@gmail.com',codes:[],last_code:null};
  s.c.consultas.clear();assert.equal((await s.c.consultar('u1',false,r.id)).status,'canceled');
  s.c.consultas.clear();await s.c.consultar('u1',false,r.id);
  assert.equal(await s.store.saldo('u1'),1000);
});

test('cancelar recusado pelo Sirius mantém o pedido e o saldo; novo código no mesmo e-mail é bloqueado',async()=>{
  const s=await montar();await s.store.creditar('u1',1000,'teste');
  const r=await s.c.comprar(pedir());
  s.client.falhas.push(erroSirius('NOT_CANCELLABLE'));
  await assert.rejects(s.c.cancelar('u1',false,r.id),/não pode mais ser cancelado/);
  assert.equal(await s.store.saldo('u1'),1000-349);
  s.client.estadoPedido={status:'completed',email:'conta@gmail.com',codes:[{code:'111111'}],last_code:'111111'};
  s.c.consultas.clear();await s.c.consultar('u1',false,r.id);
  await assert.rejects(s.c.reutilizar('u1',false,r.id,''),/novos códigos sozinho/);
});

test('outra pessoa não vê nem consulta o pedido',async()=>{
  const s=await montar();await s.store.creditar('u1',1000,'teste');
  const r=await s.c.comprar(pedir());
  await assert.rejects(s.c.consultar('u2',false,r.id),/não encontrado/i);
});

test('Sirius não configurado: não oferece, não debita e não compra',async()=>{
  const s=await montar({configurado:false});await s.store.creditar('u1',1000,'teste');
  assert.deepEqual(await s.c.ofertaSirius(false),{disponivel:false,configurado:false,servidores:[]});
  await assert.rejects(s.c.comprar(pedir()),/não está disponível/);
  assert.equal(await s.store.saldo('u1'),1000);
});

test('oferta lista os dois servidores com margem; administrador vê o preço real e a marca de gratuidade',async()=>{
  const s=await montar();
  const u=await s.c.ofertaSirius(false);
  assert.deepEqual(u.servidores.map(x=>[x.servidor,x.centavos,x.disponivel]),[[1,349,true],[2,350,true]]);
  const adm=await s.c.ofertaSirius(true);assert.deepEqual(adm.servidores.map(x=>x.centavos),[349,350]);assert.equal(adm.gratis,true);assert.equal(u.gratis,false);
});

test('só o aba aceita Sirius; cadastro e SMS continuam no SMSBear',async()=>{
  const s=await montar();await s.store.creditar('u1',1000,'teste');
  await assert.rejects(s.c.comprar(pedir({uso:'cadastro'})),/não está disponível/);
  await assert.rejects(s.c.comprar(pedir({tipo:'sms'})),/não está disponível/);
  assert.equal(await s.store.saldo('u1'),1000);
});
