import test from 'node:test';
import assert from 'node:assert/strict';
import {adicionarContaConectada} from '../public/js/maturador-contas-conectadas.mjs';
import {filaPorEmail,ajustarFilaEmail,vFilaEmails} from '../public/js/maturador-fila.mjs';
import {validarLote} from '../public/js/maturador-lote.mjs';
import {contasParaEnvio,novoSorteio} from '../public/js/maturador-previa.mjs';

test('escolha B, A: termina os perfis de B antes dos perfis de A e mantém essa ordem no envio',()=>{
  const c={modo:'nova',contas:[]};adicionarContaConectada(c,{email:'b@outlook.com'});adicionarContaConectada(c,{email:'a@gmail.com'});
  ajustarFilaEmail(c,'b@outlook.com',{quantidade:3});ajustarFilaEmail(c,'a@gmail.com',{quantidade:2});
  const envio=contasParaEnvio(c,novoSorteio());assert.deepEqual(envio.map(x=>x.email),['b@outlook.com','b@outlook.com','b@outlook.com','a@gmail.com','a@gmail.com']);
  assert.equal(new Set(envio.map(x=>x.username)).size,5);assert.deepEqual(validarLote(envio,{senhaPadrao:'senha-forte'}),[]);
  assert.match(vFilaEmails(c,String),/Sua fila de criação/);
});

test('reordenação e quantidade devolvem índices para não perder senhas da lista manual',()=>{
  const c={contas:[{email:'manual@gmail.com',username:'manual'},{email:'meu@outlook.com',username:'meu',pulaLogin:true}]};
  assert.deepEqual(ajustarFilaEmail(c,'meu@outlook.com',{quantidade:2}),[0,1,-1]);
  assert.deepEqual(ajustarFilaEmail(c,'meu@outlook.com',{delta:-1}),[1,2,0]);
  assert.deepEqual(c.contas.map(x=>x.email),['meu@outlook.com','meu@outlook.com','manual@gmail.com']);
  ajustarFilaEmail(c,'meu@outlook.com',{quantidade:1});assert.equal(c.contas.length,2);
  ajustarFilaEmail(c,'meu@outlook.com',{remover:true});assert.equal(c.contas[0].username,'manual');
});

test('aliases contam para o mesmo limite de cinco e quantidade inválida não muda a fila',()=>{
  const contas=Array.from({length:5},(_,i)=>({email:i%2?'a.na+'+i+'@gmail.com':'ana@googlemail.com',username:'ana'+i,pulaLogin:true}));
  assert.equal(filaPorEmail(contas).length,1);assert.deepEqual(validarLote(contas,{senhaPadrao:'12345678'}),[]);
  const sexto=[...contas,{email:'ana+6@gmail.com',username:'ana6',pulaLogin:true}];assert.ok(validarLote(sexto,{senhaPadrao:'12345678'}).some(x=>/até 5/.test(x)));
  const c={contas},antes=structuredClone(c);assert.throws(()=>ajustarFilaEmail(c,'ana@gmail.com',{quantidade:6}),/1 a 5/);assert.deepEqual(c,antes);
});
