import test from 'node:test';
import assert from 'node:assert/strict';
import {iniciarAcessoEmail,EMAIL_ORIGINS} from '../extensao-story/email-access.js';
import {vDashboard} from '../public/js/maturador-dashboard.mjs';
import {vInicioMaturador} from '../public/js/maturador-inicio.mjs';

function tela(){const nodes={};return {body:{dataset:{}},getElementById:id=>nodes[id]??=( {textContent:'',disabled:false,addEventListener(tipo,fn){this[tipo]=fn;}} )};}
for(const provedor of ['gmail','outlook'])test(provedor+': permissão só após clique e limitada ao provedor',async()=>{
 const doc=tela(),pedidos=[];await iniciarAcessoEmail({doc,search:'?provedor='+provedor,api:{permissions:{contains:async()=>false,request:async p=>{pedidos.push(p);return true;}}}});
 assert.equal(pedidos.length,0);assert.equal(doc.getElementById('authorize').disabled,false);
 await doc.getElementById('authorize').click();assert.deepEqual(pedidos,[{origins:EMAIL_ORIGINS[provedor]}]);
 assert.equal(doc.body.dataset.state,'allowed');assert.equal(doc.getElementById('authorize').disabled,true);
});
test('recusa permite tentar de novo; provedor desconhecido não solicita acesso',async()=>{
 const doc=tela();let pedidos=0;
 const api={permissions:{contains:async()=>false,request:async()=>{pedidos++;return false;}}};
 await iniciarAcessoEmail({doc,search:'?provedor=gmail',api});await doc.getElementById('authorize').click();
 assert.equal(doc.getElementById('authorize').disabled,false);assert.match(doc.getElementById('accessStatus').textContent,/não concedido/);
 const outro=tela();await iniciarAcessoEmail({doc:outro,search:'?provedor=https://externo.example',api});assert.equal(pedidos,1);assert.equal(outro.getElementById('authorize').disabled,true);
});
test('permissão já concedida não abre um novo pedido',async()=>{
 const doc=tela();await iniciarAcessoEmail({doc,search:'?provedor=outlook',api:{permissions:{contains:async()=>true,request:()=>assert.fail('Pedido desnecessário')}}});
 assert.equal(doc.body.dataset.state,'allowed');assert.match(doc.getElementById('accessStatus').textContent,/Identificar contas/);
});
test('dashboard remove os modelos Essencial e Raposa',()=>{
 const html=vDashboard({integracoes:[],maturador:{}},{dados:{fluxos:[],itens:[]}},String);
 assert.ok(!html.includes('Fluxo Essencial'));assert.ok(!html.includes('Fluxo Raposa'));assert.ok(!html.includes('MODELOS PRONTOS'));
});
test('minhas contas é a origem inicial e compra fica em painel separado',()=>{
 const html=vInicioMaturador({config:{modo:'nova',contas:[]},abas:[]},String,'','','');
 assert.match(html,/data-origem="proprio" aria-pressed="true"/);assert.match(html,/data-email-source="comprar" hidden/);
 assert.match(html,/data-mat-auto="permitir-email" data-provedor="gmail"/);assert.match(html,/data-mat-auto="permitir-email" data-provedor="outlook"/);
});
