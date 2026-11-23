import test from 'node:test';
import assert from 'node:assert/strict';
import {vPainelPagamentos,carregarPagamentos} from '../public/js/payments-view.mjs';
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
test('catálogo abre cada provedor sem expor formulários de outras integrações',()=>{
 const s={integracoes:[]};let html=vPainelPagamentos(s,esc);for(const name of ['NxGate','Revolut','Zernio'])assert.ok(html.includes(name));assert.equal(html.includes('id="pagChave"'),false);
 s.pagamentos.provedor='nxgate';s.pagamentos.aba='config';html=vPainelPagamentos(s,esc);assert.ok(html.includes('id="pagChave"'));assert.equal(html.includes('id="pagPrivateKey"'),false);assert.equal(html.includes('pagamentos-tabela'),false);
 s.pagamentos.provedor='revolut';html=vPainelPagamentos(s,esc);assert.ok(html.includes('id="pagPrivateKey"'));assert.ok(html.includes('data-aba="cobrancas"'));assert.equal(html.includes('Crie uma chave para o Hydra Scale'),false);
});
test('evento solicita identificação da conexão no servidor e troca de dono limpa a seleção',async()=>{
 const s={aba:'integracoes',loginUsuario:{id:'a'}};vPainelPagamentos(s,esc);Object.assign(s.pagamentos,{provedor:'revolut',conexao:'cfg-1',aba:'eventos'});const calls=[];
 await carregarPagamentos(s,async url=>{calls.push(url);if(url==='pagamentos')return{integracoes:[{id:'cfg-1',ambiente:'producao',provedor:'revolut'}]};return url.includes('pedidos')?{pedidos:[]}:{resumo:{},eventos:[]};},()=>{});
 assert.ok(calls.some(url=>url.includes('integracao=cfg-1')&&url.includes('provedor=revolut')));
 s.loginUsuario.id='b';const html=vPainelPagamentos(s,esc);assert.equal(s.pagamentos.conexao,null);assert.ok(html.includes('Conecte. Crie.'));
});
test('resposta antiga não sobrescreve catálogo de outra conta',async()=>{
 const s={aba:'integracoes',loginUsuario:{id:'a'}};let release;const req=carregarPagamentos(s,()=>new Promise(r=>release=r),()=>{});s.loginUsuario.id='b';vPainelPagamentos(s,esc);release({integracoes:[{id:'privado-a'}]});await req;assert.equal(s.pagamentos.owner,'b');assert.equal(s.pagamentos.integracoes,undefined);
});
