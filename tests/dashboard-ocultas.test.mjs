import test from 'node:test';
import assert from 'node:assert/strict';

// localStorage de mentira, antes de carregar o painel.
const mem=new Map();
globalThis.localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)};
const {lerOcultas,ocultarConta,mostrarOcultas,separarOcultas,textoOcultar}=await import('../public/js/dashboard-ocultas.mjs');
const {montarDashboard,vDashboard}=await import('../public/js/dashboard.mjs');

const contas=[{integracao:'ig',conta:'1',usuario:'ana',rede:'instagram'},{integracao:'ig',conta:'2',usuario:'bia',rede:'instagram'},{integracao:'ig',conta:'3',usuario:'caio',rede:'instagram'}];
const dado=c=>({...c,seguidores:100,posts:[{id:c.conta,views:1000,formato:'reel',publicadoEm:'2026-12-01T12:00:00Z'}],totais:{posts:1,views:1000,curtidas:10,comentarios:2},dias:[]});
const chamadas=[];
const api=async(rota,op)=>{chamadas.push({rota,metodo:op?.metodo||'GET'});if(rota==='dashboard/contas')return {contas};if(rota==='dashboard/conta')return dado(contas.find(c=>c.conta===op.corpo.conta));if(rota==='biblioteca')return {campanhas:[]};return {};};
const espera=async()=>{for(let i=0;i<20;i++)await new Promise(r=>setImmediate(r));};
const kpis=html=>[...html.matchAll(/<div class="dash-kpi-head"><span>([^<]+)<\/span>.*?<b>([^<]*)<\/b>/g)].map(m=>m[1]+'='+m[2]);
const cartoes=html=>[...html.matchAll(/data-dash="ocultar" data-v="([^"]+)"/g)].map(m=>m[1]);

test('X oculta a conta só depois de confirmar; cancelar não oculta; reexibir volta; totais não mudam',async()=>{
  montarDashboard({loginUsuario:{id:'dono-1'}},api);await espera();
  const antes=vDashboard();
  assert.deepEqual(cartoes(antes),['ig/1','ig/2','ig/3']);                      // X em cada cartão
  assert.match(antes,/aria-label="Ocultar @bia desta lista"/);
  assert.doesNotMatch(antes,/Mostrar contas ocultas/);
  const totaisAntes=kpis(antes);assert.ok(totaisAntes.length>=3);

  // Pede confirmação com o texto certo; cancelar não oculta.
  const pedidos=[];
  assert.equal(await ocultarConta(contas[1],'ig/2',{dono:'dono-1',ocultas:lerOcultas('dono-1'),confirmar:async o=>{pedidos.push(o);return false;}}),false);
  assert.deepEqual(pedidos,[textoOcultar('bia')]);
  assert.equal(pedidos[0].titulo,'Ocultar @bia desta lista?');
  assert.match(pedidos[0].texto,/continua conectada e publicando; você pode mostrar de novo depois/);
  assert.deepEqual(cartoes(vDashboard()),['ig/1','ig/2','ig/3']);

  // Confirmar oculta só o cartão; totais e o número das contas continuam iguais.
  assert.equal(await ocultarConta(contas[1],'ig/2',{dono:'dono-1',ocultas:lerOcultas('dono-1'),confirmar:async()=>true}),true);
  const depois=vDashboard();
  assert.deepEqual(cartoes(depois),['ig/1','ig/3']);
  assert.match(depois,/data-dash="mostrar-ocultas">Mostrar contas ocultas \(1\)</);
  assert.deepEqual(kpis(depois),totaisAntes);
  assert.match(depois,/<h2>Contas <span class="dash-count">3<\/span>/);
  assert.match(depois,/title="Conta 3"/);                                       // @caio segue como conta 03
  assert.doesNotMatch(depois,/class="dash-mini-conta[^"]*" data-dash="conta" data-v="ig\/2"/); // some também da faixa do celular
  assert.ok(!chamadas.some(c=>c.metodo==='DELETE'));                           // nada desconectado

  // Preferência é por dono.
  assert.deepEqual([...lerOcultas('dono-1')],['ig/2']);
  assert.equal(lerOcultas('dono-2').size,0);

  // Reexibir.
  mostrarOcultas('dono-1',lerOcultas('dono-1'));
  const de_novo=vDashboard();
  assert.deepEqual(cartoes(de_novo),['ig/1','ig/2','ig/3']);
  assert.doesNotMatch(de_novo,/Mostrar contas ocultas/);
  assert.equal(lerOcultas('dono-1').size,0);
});

test('separarOcultas ignora chaves de contas que já não existem e storage corrompido não quebra',()=>{
  const r=separarOcultas(contas,new Set(['ig/3','ig/9']));
  assert.deepEqual(r.visiveis.map(c=>c.usuario),['ana','bia']);
  assert.deepEqual(r.escondidas.map(c=>c.usuario),['caio']);
  const quebrado={getItem:()=>'{nao json',setItem(){},removeItem(){}};
  assert.equal(lerOcultas('x',quebrado).size,0);
});
