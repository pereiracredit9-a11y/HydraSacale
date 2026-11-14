import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizarCrescimento} from '../public/js/bio-growth-config.mjs';
import {destinoTransicao,iniciarTransicaoBio} from '../public/js/bio-transition.mjs';
import {instalarOfertaSaida} from '../public/js/bio-exit-offer.mjs';
import {BioGrowth} from '../lib/bio-growth.mjs';
import {validarBio} from '../lib/bio-priv.mjs';
import {renderBio} from '../public/js/bio-template.mjs';

function node(){const listeners=new Map();return{open:false,textContent:'',href:'',addEventListener(t,f){const a=listeners.get(t)||[];a.push(f);listeners.set(t,a);},emit(t,e={}){for(const f of listeners.get(t)||[])f(e);},showModal(){this.open=true;},close(){this.open=false;this.emit('close');}};}
function fixture(){const nodes=Object.fromEntries(['bioTransicao','bioTransicaoIr','bioTransicaoCancelar','bioTransicaoDestino','bioTransicaoStatus'].map(k=>[k,node()]));const doc={...node(),hidden:false,getElementById:id=>nodes[id]};const timers=new Map();let id=0;const win={setInterval(f){timers.set(++id,f);return id;},clearInterval(i){timers.delete(i);}};const went=[];return{nodes,doc,win,went,tick(){for(const f of [...timers.values()])f();},click(url){const e={button:0,target:{closest:()=>({href:url})},preventDefault(){this.defaultPrevented=true;}};doc.emit('click',e);return e;},start(preview=false){iniciarTransicaoBio({preview,transicao:{ativa:true,segundos:5}},{doc,win,navegar:u=>went.push(u)});}};}

test('configuração é opt-in, sugere 50% e preserva descontos já definidos',()=>{
 const c=normalizarCrescimento();assert.equal(c.saida.ativa,false);assert.equal(c.saida.desconto,50);assert.equal(c.transicao.ativa,false);assert.equal(c.transicao.segundos,5);
 assert.equal(normalizarCrescimento({saida:{desconto:15},transicao:{ativa:true,segundos:99}}).saida.desconto,15);
 assert.equal(normalizarCrescimento({transicao:{ativa:true,segundos:99}}).transicao.segundos,15);
 assert.equal(normalizarCrescimento({transicao:{segundos:-4}}).transicao.segundos,0);
});
test('transição só aceita HTTPS sem credenciais',()=>{
 for(const u of ['javascript:alert(1)','http://example.test','https://senha:token@example.test','/painel'])assert.equal(destinoTransicao(u),null);
 assert.equal(destinoTransicao('https://example.test/plano?a=1'),'https://example.test/plano?a=1');
});
test('transição informa o destino e só navega depois do tempo configurado',()=>{
 const f=fixture();f.start();assert.equal(f.click('https://checkout.example/plano').defaultPrevented,true);assert.equal(f.nodes.bioTransicao.open,true);assert.equal(f.nodes.bioTransicaoDestino.textContent,'https://checkout.example/plano');
 for(let i=0;i<4;i++)f.tick();assert.deepEqual(f.went,[]);f.tick();assert.deepEqual(f.went,['https://checkout.example/plano']);assert.equal(f.nodes.bioTransicao.open,false);
});
test('cancelar, Escape e ocultar a aba cancelam qualquer navegação pendente',()=>{
 for(const cancel of [f=>f.nodes.bioTransicaoCancelar.emit('click'),f=>{f.nodes.bioTransicao.emit('cancel');f.nodes.bioTransicao.close();},f=>{f.doc.hidden=true;f.doc.emit('visibilitychange');}]){
  const f=fixture();f.start();f.click('https://checkout.example/plano');f.tick();cancel(f);for(let i=0;i<8;i++)f.tick();assert.deepEqual(f.went,[]);
 }
});
test('prévia não abre checkout nem inicia temporizador; links especiais preservam fluxo nativo',()=>{
 const f=fixture();f.start(true);f.click('https://checkout.example/plano');for(let i=0;i<8;i++)f.tick();assert.deepEqual(f.went,[]);f.nodes.bioTransicaoIr.emit('click',{preventDefault(){}});assert.deepEqual(f.went,[]);
 const g=fixture();g.start();assert.equal(g.click('javascript:alert(1)').defaultPrevented,undefined);
});
test('oferta automática só aparece após interação e uma vez por visita, sem histórico',()=>{
 const storage=new Map(),doc=node(),win={...node(),innerWidth:1000,innerHeight:800,scrollY:0,sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}};let agora=0,abriu=0;
 instalarOfertaSaida({slug:'perfil',ativa:true,doc,win,agora:()=>agora,abrir:()=>abriu++});
 doc.emit('mouseout',{clientY:0,relatedTarget:null});assert.equal(abriu,0);agora=11000;doc.emit('mouseout',{clientY:0,relatedTarget:null});doc.emit('mouseout',{clientY:0,relatedTarget:null});assert.equal(abriu,1);
 const outra=node();instalarOfertaSaida({slug:'perfil',ativa:true,doc:outra,win,agora:()=>agora,abrir:()=>abriu++});agora+=11000;outra.emit('mouseout',{clientY:0,relatedTarget:null});assert.equal(abriu,1);
});
test('no mobile a oferta acompanha retorno ao topo e não captura Voltar',()=>{
 const doc=node(),win={...node(),innerWidth:390,innerHeight:800,scrollY:0,sessionStorage:{getItem(){},setItem(){}}};let agora=0,n=0;instalarOfertaSaida({slug:'mobile',ativa:true,doc,win,agora:()=>agora,abrir:()=>n++});
 agora=11000;win.emit('popstate');assert.equal(n,0);win.scrollY=400;win.emit('scroll');win.scrollY=20;win.emit('scroll');assert.equal(n,1);win.emit('scroll');assert.equal(n,1);
});
test('Pix com 50% preserva chave e recebedor e a configuração chega à página renderizada',()=>{
 const pix={chave:'123e4567-e89b-12d3-a456-426614174000',nome:'Recebedor teste',cidade:'Sao Paulo'};
 const c=validarBio({slug:'perfil-teste',pix,saida:{ativa:true,desconto:50},transicao:{ativa:true,segundos:5},botoes:[{id:'plano-teste',tipo:'pix',centavos:1990,ativo:true}]});
 const cupom=new BioGrowth({base:{dados:'.'}}).cupom({config:c});assert.equal(cupom.original,1990);assert.equal(cupom.centavos,995);assert.ok(cupom.codigo.includes(pix.chave));assert.ok(cupom.codigo.includes('RECEBEDOR TESTE'));
 const html=renderBio(c,{preview:true});assert.match(html,/id="bioTransicao"/);assert.match(html,/50%/);assert.match(html,/"transicao":\{"ativa":true,"segundos":5/);
});
