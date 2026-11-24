import test from 'node:test';
import assert from 'node:assert/strict';
import {ANONIMOS_COMPRA,anonimoCompra} from '../public/js/bio-purchase-identities.mjs';
import {iniciarProvaSocial,comprasVisiveis} from '../public/js/bio-prova-social-public.mjs';
import {normalizarCrescimento} from '../public/js/bio-growth-config.mjs';
import {vProvaSocialEditor} from '../public/js/bio-growth-view.mjs';
import {renderBio} from '../public/js/bio-template.mjs';
import {Payments} from '../lib/payments.mjs';
test('100 anônimos únicos, com números e apresentação estável por compra',()=>{
 assert.equal(ANONIMOS_COMPRA.length,100);assert.equal(new Set(ANONIMOS_COMPRA).size,100);assert.equal(ANONIMOS_COMPRA[0],'Anônimo3043');
 assert.ok(ANONIMOS_COMPRA.every(s=>/^Anônimo\d{4}$/.test(s)));assert.equal(anonimoCompra('pagina/pedido'),anonimoCompra('pagina/pedido'));
});
test('Visual permite 5 ou 10 segundos e oferece demonstração identificada',()=>{
 const cfg=normalizarCrescimento({provaSocial:{ativa:true,intervalo:5,duracao:3}});assert.equal(cfg.provaSocial.intervalo,5);assert.equal(cfg.provaSocial.anonimos,true);
 const html=vProvaSocialEditor(cfg,String);assert.match(html,/value="5" selected/);assert.match(html,/value="10"/);assert.match(html,/data-bio-prova-testar/);assert.match(html,/100 identificadores/);
 const page=renderBio({nome:'Página',slug:'pagina',...cfg},{preview:false});assert.match(page,/"anonimos":true/);assert.ok(!page.includes('Vinicius'));assert.ok(!page.includes('Anônimo3043'));
});
test('endpoint entrega somente compras reais recentes da página e não expõe dados pessoais',async()=>{
 const now=Date.now(),paid={id:'pedido1',usuario_id:'dono',pagina_id:'pagina',status:'paid',ambiente:'producao',titulo:'1 mês + Extra',pago_em:new Date(now-120000).toISOString(),nome:'Nome privado',email:'privado@example.com',cpf:'12345678900'};
 const rows=[paid,{...paid,id:'outro',pagina_id:'outra'},{...paid,id:'owner',usuario_id:'outro'},{...paid,id:'pending',status:'waiting'},{...paid,id:'sandbox',ambiente:'sandbox'},{...paid,id:'old',pago_em:new Date(now-90000000).toISOString()},{...paid,id:'future',pago_em:new Date(now+60000).toISOString()}];
 const pg=Object.create(Payments.prototype);let calls=0;pg.store={comprasPublicas:async()=>{calls++;return rows;}};
 const page={id:'pagina',usuario_id:'dono',config:{provaSocial:{ativa:true},pagamento:{provedor:'nxgate'}}};
 const result=await pg.comprasRecentes(page);assert.equal(result.compras.length,1);assert.equal(result.compras[0].titulo,'1 mês');assert.match(result.compras[0].anonimo,/^Anônimo\d{4}$/);assert.equal(calls,1);
 const data=JSON.stringify(result);for(const value of ['Nome privado','privado@example.com','12345678900','pedido1','dono'])assert.ok(!data.includes(value));
 const again=await pg.comprasRecentes(page);assert.equal(result.compras[0].anonimo,again.compras[0].anonimo);
 page.config.provaSocial.anonimos=false;assert.ok(!('anonimo' in (await pg.comprasRecentes(page)).compras[0]));
});
test('sem ativação, sem gateway ou em sandbox não consulta nem apresenta vendas',async()=>{
 const pg=Object.create(Payments.prototype);pg.store={comprasPublicas:async()=>{throw Error('Não deve consultar');}};
 for(const config of [{provaSocial:{ativa:false}},{provaSocial:{ativa:true},pagamento:{provedor:'estatico'}},{provaSocial:{ativa:true},pagamento:{provedor:'nxgate',ambiente:'sandbox'}}])assert.deepEqual(await pg.comprasRecentes({id:'p',usuario_id:'u',config}),{compras:[]});
 assert.deepEqual(comprasVisiveis([{segundos:-1},{segundos:90000},{segundos:'x'}]),[]);
});
function browser(t,{compras=[],preview=false}={}){
 const saved={document:globalThis.document,fetch:globalThis.fetch,setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout,setInterval:globalThis.setInterval,clearInterval:globalThis.clearInterval,requestAnimationFrame:globalThis.requestAnimationFrame};const originalNow=Date.now;t.after(()=>{Object.assign(globalThis,saved);Date.now=originalNow;});
 let now=0,next=0,dialog=false;const timers=new Map(),intervals=new Map(),nodes=[];
 const node=()=>({children:[],className:'',textContent:'',classList:{add(){},remove(){}},setAttribute(){},append(...items){this.children.push(...items);},remove(){nodes.splice(nodes.indexOf(this),1);}});
 globalThis.document={hidden:false,querySelector:()=>dialog?{}:null,createElement:node,body:{append:el=>nodes.push(el)}};globalThis.fetch=async()=>({ok:true,json:async()=>({compras})});globalThis.requestAnimationFrame=fn=>fn();
 globalThis.setTimeout=(fn,delay)=>{const id=++next;timers.set(id,{fn,at:now+delay});return id;};globalThis.clearTimeout=id=>timers.delete(id);globalThis.setInterval=fn=>{const id=++next;intervals.set(id,fn);return id;};globalThis.clearInterval=id=>intervals.delete(id);Date.now=()=>now;
 const run=async ms=>{const until=now+ms;for(let count=0;count<1000;count++){const candidate=[...timers].filter(([,v])=>v.at<=until).sort((a,b)=>a[1].at-b[1].at)[0];if(!candidate)break;now=candidate[1].at;timers.delete(candidate[0]);candidate[1].fn();await Promise.resolve();}now=until;};
 const start=()=>iniciarProvaSocial({preview,slug:'pagina',botoes:[{titulo:'1 mês'}],provaSocial:{ativa:true,anonimos:true,intervalo:5,duracao:3}});
 return {nodes,run,start,dialog:value=>dialog=value,titles:()=>nodes.map(n=>n.children[1].children[0].textContent)};
}
test('visitante público vê compras em loop de 5 segundos, com anônimos da resposta',async t=>{
 const b=browser(t,{compras:[{anonimo:'Anônimo3043',titulo:'1 mês',segundos:60},{anonimo:'Anônimo7291',titulo:'6 meses',segundos:120}]}),controller=b.start();await Promise.resolve();await Promise.resolve();await Promise.resolve();
 await b.run(4000);assert.deepEqual(b.titles(),['Anônimo3043 comprou']);await b.run(5000);assert.deepEqual(b.titles(),['Anônimo7291 comprou']);await b.run(5000);assert.deepEqual(b.titles(),['Anônimo3043 comprou']);controller.parar();await b.run(10000);assert.equal(b.nodes.length,0);
});
test('sem vendas públicas não usa o catálogo de anônimos para inventar notificações',async t=>{
 const b=browser(t),controller=b.start();await Promise.resolve();await Promise.resolve();await Promise.resolve();await b.run(60000);assert.equal(b.nodes.length,0);controller.parar();
});
test('prévia usa demonstrações rotuladas; popup aberto pausa o aviso',async t=>{
 const b=browser(t,{preview:true}),controller=b.start();await Promise.resolve();await b.run(1200);assert.deepEqual(b.titles(),['Anônimo3043 comprou']);assert.match(b.nodes[0].children[1].children[2].textContent,/Demonstração/);
 b.dialog(true);await b.run(5000);assert.equal(b.nodes.length,0);controller.parar();
});
