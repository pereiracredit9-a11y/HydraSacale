import test from 'node:test';
import assert from 'node:assert/strict';
import {acaoHydra,escolherPedido} from '../public/js/maturador-hydra.mjs';
import {provedorEmail,validarLote,contasPublicas} from '../public/js/maturador-lote.mjs';

test('mail.com e email.com entram na lista sem senha de e-mail',()=>{
  for(const e of ['a@mail.com','b@email.com'])assert.equal(provedorEmail(e),'hydra');
  assert.equal(provedorEmail('a@gmail.com'),'gmail');assert.equal(provedorEmail('a@xmail.com'),null);assert.equal(provedorEmail('a@icloud.com'),null);
  assert.deepEqual(validarLote([{email:'a@mail.com',username:'ana1'}],{senhaPadrao:'senha-forte',senhas:['']}),[]);
  assert.equal(contasPublicas([{email:'a@mail.com',username:'ana1'}])[0].email,'a@mail.com');
});
test('usa o pedido mais recente daquele e-mail',()=>{
  const p=[{id:'1',email:'a@mail.com',criadoEm:'2026-01-01'},{id:'2',email:'A@mail.com',criadoEm:'2026-01-02'},{id:'3',email:'b@mail.com',criadoEm:'2026-01-03'}];
  assert.equal(escolherPedido(p,'a@mail.com').id,'2');assert.equal(escolherPedido(p,'c@mail.com'),null);
});
test('envia código novo, espera, avisa expiração e não repete código antigo',()=>{
  const enviados=new Set();
  assert.deepEqual(acaoHydra({pedido:{id:'1',status:'received',codigo:'123456'},enviados}),{tipo:'enviar',codigo:'123456'});
  assert.deepEqual(acaoHydra({pedido:{id:'1',status:'received',codigo:'',mensagem:'Seu codigo e 654321.'},enviados}),{tipo:'enviar',codigo:'654321'});
  assert.equal(acaoHydra({pedido:{id:'1',status:'waiting'},enviados}).tipo,'esperar');
  for(const status of ['refund','canceled','failed','recusado'])assert.equal(acaoHydra({pedido:{id:'1',status},enviados}).tipo,'expirado');
  assert.equal(acaoHydra({pedido:null,enviados}).tipo,'sem-pedido');
  enviados.add('1:123456');assert.equal(acaoHydra({pedido:{id:'1',status:'received',codigo:'123456'},enviados}).tipo,'novo-codigo');
});

test('a tela do cadastro oferece comprar o e-mail e pedir novo código',async()=>{
  const {vComprarEmailHydra,vNovoCodigoHydra,adicionarContaHydra}=await import('../public/js/maturador-hydra.mjs');
  assert.match(vComprarEmailHydra(),/data-mat-auto="hydra-comprar"[^>]*>Comprar e-mail via Hydra SMS \(R\$ 1,50\)</);
  assert.equal(vNovoCodigoHydra({codigoHydra:false}),'');assert.match(vNovoCodigoHydra({codigoHydra:true}),/data-mat-auto="hydra-novo-codigo"/);
  const c={modo:'existente',contas:[{email:'',username:''}]};adicionarContaHydra(c,'z@mail.com','zeca1');
  assert.deepEqual([c.modo,c.contas],['nova',[{email:'z@mail.com',username:'zeca1',pulaLogin:true}]]);
});

test('entrega: envia uma vez o código da conta atual e avisa quando expira',async()=>{
  const {entregarCodigoHydra}=await import('../public/js/maturador-hydra.mjs');
  const job={codigoHydra:true,status:'aguardando',lote:{indice:0,contas:[{email:'z@mail.com'}]}},enviados=new Set(),mandados=[];
  let pedido={id:'1',email:'z@mail.com',status:'waiting',criadoEm:'1'};
  const api=async rota=>rota==='hydrasms/pedidos'?{pedidos:[pedido]}:{...pedido,status:'received',codigo:'123456'};
  const passo=()=>entregarCodigoHydra({job,api,enviados,enviar:async c=>mandados.push(c)});
  await passo();await passo();assert.deepEqual(mandados,['123456']);
  pedido={...pedido,id:'2',status:'refund',criadoEm:'2'};assert.match(await passo(),/expirou/);
  assert.equal(await entregarCodigoHydra({job:{...job,status:'ativo'},api,enviados,enviar:async()=>{throw Error('não');}}),null);
});

test('códigos já enviados sobrevivem a recarregar o painel',async()=>{
  const {codigosEnviados}=await import('../public/js/maturador-hydra.mjs');
  const dados={},storage={getItem:k=>dados[k]??null,setItem:(k,v)=>{dados[k]=v;}};
  codigosEnviados(storage).add('1:123456');assert.equal(codigosEnviados(storage).has('1:123456'),true);assert.equal(codigosEnviados(storage).has('1:000000'),false);
  assert.equal(codigosEnviados({getItem:()=>'lixo',setItem(){throw Error('cheio');}}).has('x'),false);
});
test('pedido de novo código recusado não esconde o pedido bom',()=>{
  const p=[{id:'1',email:'a@mail.com',status:'received',criadoEm:'1'},{id:'2',email:'a@mail.com',status:'recusado',criadoEm:'2'}];
  assert.equal(escolherPedido(p,'a@mail.com').id,'1');assert.equal(escolherPedido([p[1]],'a@mail.com').id,'2');
});
test('e-mail expirado antes do envio do cadastro pausa o lote',async()=>{
  const {conferirEmailHydra,emailsExpirados}=await import('../public/js/maturador-hydra.mjs');
  const pedidos=[{id:'1',email:'z@mail.com',status:'refund',criadoEm:'1'},{id:'2',email:'ok@mail.com',status:'waiting',criadoEm:'1'}],api=async()=>({pedidos});
  const job=(email,extra={})=>({status:'ativo',lote:{indice:0,contas:[{email}]},...extra});let pausas=0;const pausar=async()=>{pausas++;};
  assert.match(await conferirEmailHydra({job:job('z@mail.com'),api,pausar}),/expirou/);assert.equal(pausas,1);
  for(const j of [job('ok@mail.com'),job('a@gmail.com'),job('z@mail.com',{status:'aguardando'}),job('z@mail.com',{emailPendente:true})])assert.equal(await conferirEmailHydra({job:j,api,pausar}),null);
  assert.equal(pausas,1);
  assert.deepEqual(await emailsExpirados([{email:'Z@mail.com'},{email:'ok@mail.com'},{email:'a@gmail.com'}],api),['z@mail.com']);
});
