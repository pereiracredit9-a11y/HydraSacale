import test from 'node:test';
import assert from 'node:assert/strict';
import {comListados,tempoLote,planoGmails,limiteContas,opcoesContas} from '../public/js/sirius-lote.mjs';
import {listaSoSirius,listaFixa} from '../public/js/maturador-hydra.mjs';
import {contasParaEnvio} from '../public/js/maturador-previa.mjs';

const sirius={modo:'nova',dominioCompra:'sirius-gmail',fonteEmail:'comprar'};

test('lista só com Gmail Sirius comprado não trava a quantidade',()=>{
  const c={...sirius,contas:[{email:'ana@gmail.com',username:'ana1',hydra:true,pulaLogin:true}]};
  assert.equal(listaSoSirius(c),true);assert.equal(listaFixa(c),false);
  assert.equal(listaFixa({...c,fonteEmail:'proprio'}),true);
  assert.equal(listaFixa({...sirius,contas:[{email:'meu@gmail.com',username:'x'}]}),true);
});

test('Gmail da lista conta como salvo: 12 contas = 5 no Gmail da lista + compra 2',()=>{
  const c={...sirius,quantas:12,nome:'Ana',contas:[{email:'ana@gmail.com',username:'ana1',hydra:true,pulaLogin:true}]};
  const contas=contasParaEnvio(c,Array.from({length:200},(_,i)=>(i*0.37)%1),[]);
  assert.equal(contas.length,12);
  assert.equal(contas.filter(x=>x.email==='ana@gmail.com').length,5);
  assert.equal(contas.filter(x=>/^comprar-\d+@mail\.com$/.test(x.email)).length,7);
  assert.equal(new Set(contas.map(x=>x.username)).size,12);
  assert.equal(planoGmails(12,comListados([],c.contas)).comprar,2);
});

test('Gmail listado que já está nos salvos usa os usos restantes reais',()=>{
  const salvos=[{email:'ana@gmail.com',uso:{restantes:2}}];
  assert.deepEqual(comListados(salvos,[{email:'ANA@gmail.com'}]),salvos);
  assert.equal(planoGmails(5,comListados(salvos,[{email:'ana@gmail.com'}])).comprar,1);
});

test('tempo médio do lote e limite de 50 com o Companion 1.1',()=>{
  assert.deepEqual(tempoLote(30,5),{porConta:10,total:300,texto:'5h'});
  assert.equal(tempoLote(5,10).texto,'1h15');
  assert.equal(tempoLote(3,0).texto,'15 min');
  assert.equal(limiteContas('1.1.1'),50);assert.equal(limiteContas('1.0.0'),20);
  assert.deepEqual(opcoesContas(50),[5,10,15,20,25,30,40,50]);
});

import {comprarEmailDaVez,prepararSemPendente} from '../public/js/maturador-hydra.mjs';
import {prepararCodigoSirius,preparacaoSirius} from '../public/js/maturador-sirius.mjs';
const memoria=()=>{const m=new Map();return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
const ID='sirius-'+'b'.repeat(20);

test('preparação não liga o relógio do reenvio: ele começa só quando a conta espera o código',async()=>{
  const s=memoria(),pedido={id:ID,email:'g@gmail.com'},job={id:'L',lote:{indice:2},precisaEmail:{reutilizar:true,ciclo:0}};
  await prepararCodigoSirius({job,pedido,api:async()=>({id:ID,email:'g@gmail.com',preparacao:{pronto:true,anteriores:['111111'],precoExtraCentavos:5}}),storage:s});
  assert.equal(preparacaoSirius(job,s).aguardandoDesde,null);
});

test('reenvio pedido mas o código já chegou retido: libera e entrega, sem preparar de novo',async()=>{
  const s=memoria(),job={id:'L',sirius:true,status:'aguardando',precisaEmail:{indice:2,reutilizar:true,reenvio:true,ciclo:1},lote:{indice:2,contas:[{},{},{email:'g@gmail.com',hydra:true}]}};
  s.setItem('sirius-preparacao:L:2',JSON.stringify({ciclo:0,pedido:ID,pronto:true,anteriores:['111111'],precoExtraCentavos:5}));
  const chamadas=[],entregues=[];let ped={id:ID,provedor:'sirius',email:'g@gmail.com',codigo:'111111',codigos:[{codigo:'111111'}],lockedCodes:1,precoExtraCentavos:5,status:'received'};
  const api=async(path)=>{chamadas.push(path);if(path==='hydrasms/pedidos')return {pedidos:[ped]};if(path.startsWith('hydrasms/email/pedido/'))return ped;if(path.endsWith('/liberar')){ped={...ped,codigo:'222222',codigos:[...ped.codigos,{codigo:'222222'}],lockedCodes:0};return ped;}throw Error('não devia chamar '+path);};
  const r=await comprarEmailDaVez({job,api,storage:s,enviados:new Set(),entregarCodigo:async c=>entregues.push(c),enviar:async()=>{throw Error('não devia preparar de novo');}});
  assert.deepEqual(entregues,['222222']);assert.match(r,/sem pedir outro/);
  assert.ok(!chamadas.some(p=>p.endsWith('/next-code')));
});

test('código pago pendente da conta anterior é liberado e a preparação segue',async()=>{
  const s=memoria(),job={id:'L',lote:{indice:3},precisaEmail:{reutilizar:true,ciclo:0}},chamadas=[];let travado=true;
  const api=async(path)=>{chamadas.push(path);if(path.endsWith('/next-code')){if(travado)throw Error('Há código pago pendente do cadastro anterior. Confira esse pedido antes de iniciar outra conta.');return {id:ID,email:'g@gmail.com',preparacao:{pronto:true,anteriores:[],precoExtraCentavos:5}};}if(path.startsWith('hydrasms/email/pedido/'))return {id:ID,precoExtraCentavos:5};if(path.endsWith('/liberar')){travado=false;return {};}throw Error(path);};
  const p=await prepararSemPendente({job,pedido:{id:ID,email:'g@gmail.com'},api,storage:s});
  assert.equal(p.pronto,true);assert.equal(chamadas.filter(x=>x.endsWith('/liberar')).length,1);
});

import {entregarCodigoHydra} from '../public/js/maturador-hydra.mjs';
test('código extra retido é sempre liberado e enviado, mesmo sem preparação desta conta',async()=>{
  const s=memoria(),job={id:'L2',sirius:true,codigoHydra:true,status:'aguardando',lote:{indice:2,contas:[{},{},{email:'g@gmail.com',hydra:true}]}};
  let ped={id:ID,provedor:'sirius',email:'g@gmail.com',codigo:'973972',codigos:[{codigo:'973972'}],lockedCodes:1,precoExtraCentavos:5,status:'received'};
  const pagos=[],enviados=[],reenvios=[];
  const api=async(path,o)=>{if(path==='hydrasms/pedidos')return {pedidos:[ped]};if(path.startsWith('hydrasms/email/pedido/'))return ped;if(path.endsWith('/liberar')){pagos.push(o.corpo.centavos);ped={...ped,codigo:'444444',codigos:[...ped.codigos,{codigo:'444444'}],lockedCodes:0};return ped;}throw Error(path);};
  const r=await entregarCodigoHydra({job,api,storage:s,enviados:new Set(),enviar:async c=>enviados.push(c),reenviar:async c=>reenvios.push(c)});
  assert.deepEqual(pagos,[5]);assert.deepEqual(enviados,['444444']);assert.deepEqual(reenvios,[]);assert.match(r,/liberado/);
});

import {liberarRetidosDoLote} from '../public/js/maturador-hydra.mjs';
test('varredura do lote libera código retido com a conta rodando, sem esperar "aguardando"',async()=>{
  const s=memoria(),job={id:'L3',sirius:true,status:'ativo',lote:{indice:2,contas:[{},{},{email:'y@gmail.com',hydra:true}]}};
  let ped={id:ID,provedor:'sirius',email:'y@gmail.com',codigo:'707312',codigos:[{codigo:'707312'}],lockedCodes:0,precoExtraCentavos:5,status:'received'};
  const lista={...ped,lockedCodes:0},pagos=[];
  const api=async(path,o)=>{if(path==='hydrasms/pedidos')return {pedidos:[lista]};if(path.startsWith('hydrasms/email/pedido/'))return {...ped,lockedCodes:1};if(path.endsWith('/liberar')){pagos.push(o.corpo.centavos);return {...ped,codigo:'248481',codigos:[...ped.codigos,{codigo:'248481'}],lockedCodes:0};}throw Error(path);};
  assert.match(await liberarRetidosDoLote({job,api,storage:s}),/liberado/);
  assert.deepEqual(pagos,[5]);
  assert.equal(await liberarRetidosDoLote({job,api,storage:s}),null,'respeita o intervalo de 12 s');
  assert.equal(await liberarRetidosDoLote({job:{...job,id:'L4',status:'cancelado'},api,storage:s}),null);
});

test('servidor sem Gmail: compra no outro servidor; nenhum disponível: espera sem pausar',async()=>{
  const job={id:'J9',sirius:true,status:'aguardando',precisaEmail:{indice:0},lote:{indice:0,contas:[{email:'comprar-1@mail.com',username:'a'}]}};
  const rodar=async(servidores)=>{const s=memoria();s.setItem('sirius-autorizacao-J9',JSON.stringify({max:3,centavos:250}));const compras=[],pausas=[];
    const api=async(path,o)=>{if(path==='sirius-mail/estado')return {servidores};if(path==='sirius-mail/comprar'){compras.push(o.corpo);return {email:'novo@gmail.com',status:'waiting',provedor:'sirius'};}throw Error(path);};
    const r=await comprarEmailDaVez({job,api,storage:s,dominio:'sirius-gmail',servidor:2,centavos:250,pausar:async()=>pausas.push(1),enviar:async()=>{}});return {r,compras,pausas,s};};
  let x=await rodar([{servidor:1,disponivel:true,precoCadastroGmail:260},{servidor:2,disponivel:false,precoCadastroGmail:250}]);
  assert.equal(x.compras.length,1);assert.equal(x.compras[0].servidor,1);assert.equal(x.compras[0].centavos,260);assert.equal(x.s.getItem('sirius-servidor-J9:0'),'1');
  x=await rodar([{servidor:1,disponivel:false},{servidor:2,disponivel:false}]);
  assert.equal(x.compras.length,0);assert.deepEqual(x.pausas,[]);assert.match(x.r,/^Não consegui comprar o Gmail agora/);
  x=await rodar([{servidor:1,disponivel:true,precoCadastroGmail:900},{servidor:2,disponivel:false}]);
  assert.equal(x.compras.length,0,'não compra acima de 50% do autorizado');
});

import {decisaoGmail,guardaLote} from '../public/js/sirius-lote.mjs';
test('Gmail cancelado pela Sirius não é reaproveitado e o estorno libera a vaga no limite',async()=>{
  const contas=[{email:'m@gmail.com',hydra:true},{email:'m@gmail.com',hydra:true},{email:'comprar-3@mail.com'}];
  assert.equal(decisaoGmail(contas,2,{autorizacao:{max:2,centavos:250},compradas:1}).acao,'reutilizar');
  assert.equal(decisaoGmail(contas,2,{autorizacao:{max:2,centavos:250},compradas:1,fechados:new Set(['m@gmail.com'])}).acao,'comprar');
  const s=memoria();s.setItem('sirius-autorizacao-J7',JSON.stringify({max:1,centavos:250}));guardaLote(s,'J7').comprou(0);
  const job={id:'J7',sirius:true,status:'aguardando',precisaEmail:{indice:2},lote:{indice:2,contas}},compras=[];
  const api=async(path,o)=>{if(path==='hydrasms/pedidos')return {pedidos:[{id:'sirius-x',provedor:'sirius',email:'m@gmail.com',status:'canceled',expirado:true,estornado:true}]};if(path==='sirius-mail/estado')return {servidores:[{servidor:1,disponivel:true,precoCadastroGmail:250}]};if(path==='sirius-mail/comprar'){compras.push(o.corpo);return {email:'novo@gmail.com',status:'waiting',provedor:'sirius'};}throw Error(path);};
  const r=await comprarEmailDaVez({job,api,storage:s,dominio:'sirius-gmail',servidor:1,centavos:250,pausar:async()=>{throw Error('não pausa');},enviar:async()=>{}});
  assert.equal(compras.length,1,'compra outro Gmail mesmo com limite 1, porque o primeiro foi estornado');assert.match(r,/comprado/);
});
