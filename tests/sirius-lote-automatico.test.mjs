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
