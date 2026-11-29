import test from 'node:test';
import assert from 'node:assert/strict';
import {adicionarContaConectada,vContasConectadas} from '../public/js/maturador-contas-conectadas.mjs';
import {validarLote} from '../public/js/maturador-lote.mjs';
import {contasParaEnvio} from '../public/js/maturador-previa.mjs';
import {vWizardInstagram} from '../public/js/maturador-instagram-wizard.mjs';
import {instalarPreparacaoInstagram} from '../public/js/maturador-instagram.mjs';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

for(const email of ['ana@gmail.com','ana@outlook.com'])test('conta própria '+email+' usa caixa conectada sem senha e sem compra',()=>{
  const config={modo:'nova',quantas:5,contas:[{email:'',username:''}]};
  assert.deepEqual(adicionarContaConectada(config,{email}),[]);
  assert.equal(config.contas[0].email,email);
  assert.equal(config.contas[0].pulaLogin,true);
  assert.equal(config.contas[0].hydra,undefined);
  assert.deepEqual(validarLote(config.contas,{senhaPadrao:'12345678'}),[]);
  const envio=contasParaEnvio(config);
  assert.equal(envio.length,1);assert.equal(envio[0].email,email);assert.equal(envio[0].pulaLogin,true);
});

test('preserva lista e índices das senhas e rejeita alias duplicado sem mudar configuração',()=>{
  const config={modo:'nova',contas:[{email:'',username:''},{email:'bia@outlook.com',username:'bia'}]};
  assert.deepEqual(adicionarContaConectada(config,{email:'Ana.Silva@gmail.com'}),[1]);
  assert.equal(config.contas[0].username,'bia');
  const antes=structuredClone(config);
  assert.throws(()=>adicionarContaConectada(config,{email:'anasilva+teste@gmail.com'}),/já está/);
  assert.deepEqual(config,antes);
});

test('rejeita provedor externo e lista cheia',()=>{
  const config={contas:[]};
  assert.throws(()=>adicionarContaConectada(config,{email:'ana@example.com'}),/Escolha um Gmail/);
  assert.deepEqual(config,{contas:[]});
  config.contas=Array.from({length:20},(_,i)=>({email:'a'+i+'@gmail.com',username:'a'+i}));
  assert.throws(()=>adicionarContaConectada(config,{email:'nova@gmail.com'}),/20 contas/);
});

test('seletor mostra contas, impede duplicação e escapa conteúdo',()=>{
  const a={config:{contas:[{email:'ana@gmail.com'}]},contasConectadas:[{email:'ana@gmail.com',provedor:'gmail'},{email:'bia@outlook.com',provedor:'outlook'}],notaContasConectadas:'<img src=x>'};
  const html=vContasConectadas(a,esc);
  assert.match(html,/data-mat-auto="identificar-emails"/);
  assert.match(html,/data-i="0" aria-pressed="true" disabled/);
  assert.match(html,/data-i="1" aria-pressed="false"/);assert.match(html,/bia@outlook.com/);
  assert.ok(!html.includes('<img src=x>'));
});

test('criar conta oferece minhas contas junto da compra sem esconder no details',()=>{
  const html=vWizardInstagram({},{config:{modo:'nova',contas:[],bio:''},abas:[]},esc);
  const seletor=html.indexOf('aria-label="Usar minhas contas"');
  assert.ok(seletor>0&&seletor<html.indexOf('data-compra-email'));
  assert.ok(seletor<html.indexOf('<details class="mt-manual-email'));
  assert.match(html,/Identificar contas/);
});

test('clique na conta identificada adiciona só a escolhida sem chamar compra',t=>{
  const anteriores={document:globalThis.document,window:globalThis.window,setInterval:globalThis.setInterval,setTimeout:globalThis.setTimeout};
  t.after(()=>{for(const [k,v]of Object.entries(anteriores)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}});
  const listeners={};
  globalThis.document={getElementById:()=>null,addEventListener:(tipo,fn)=>(listeners[tipo]??=[]).push(fn)};
  globalThis.window={addEventListener(){}};
  globalThis.setInterval=()=>0;globalThis.setTimeout=()=>0;
  const S={maturador:{instagram:{config:{modo:'nova',contas:[],username:''},contasConectadas:[{email:'ana@gmail.com'},{email:'bia@outlook.com'}]}}};
  let chamadas=0,desenhos=0;
  instalarPreparacaoInstagram(S,()=>desenhos++,msg=>assert.fail(msg),()=>{chamadas++;});
  const alvo={dataset:{matAuto:'usar-email-conectado',i:'1'}};
  for(const fn of listeners.click)fn({target:{closest:()=>alvo}});
  assert.equal(S.maturador.instagram.config.contas.length,1);
  assert.equal(S.maturador.instagram.config.contas[0].email,'bia@outlook.com');
  assert.equal(S.maturador.instagram.config.contas[0].pulaLogin,true);
  assert.equal(chamadas,0);assert.equal(desenhos,1);
});
