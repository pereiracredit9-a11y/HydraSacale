import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const core=fs.readFileSync(new URL('../extensao-story/telegram-midias-core.js',import.meta.url),'utf8');
const engine=fs.readFileSync(new URL('../extensao-story/telegram-midias.js',import.meta.url),'utf8');
let geracao=0;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function montar({escolher=true}={}){
  let listener,menu=null,encaminhamentos=0;const selected=new Set(),campos=new Map();
  const element=()=>({style:{},hidden:false,disabled:false,value:'',checked:false,textContent:'',querySelectorAll:()=>[],getClientRects:()=>[{}],closest:()=>null});
  const scroll={...element(),clientHeight:500,scrollHeight:500,scrollTop:0,contains:()=>true};
  const forward={...element(),hasAttribute:()=>false,click:()=>encaminhamentos++};
  const chat={querySelector:s=>s.includes('chat-info')?{textContent:'Acervo'}:s.includes('selection-container-count')?selected.size?{textContent:selected.size+' mensagens'}:null:s.includes('selection-container-forward')?selected.size?forward:null:null};
  const itens=[['1','imagem'],['2','video'],['3','imagem']].map(([id,tipo])=>{
    const b={...element(),dataset:{mid:id,peerId:'-1'},parentElement:scroll,classList:{contains:c=>c==='is-selected'&&selected.has(id)},matches:()=>false,getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})};
    b.querySelector=s=>s.includes('bubble-content')?b:s.includes('checkbox-field')?selected.has(id)?{}:null:s.includes('sticker')?null:s.includes('video-time')?tipo==='video'?{}:null:s.includes('media-photo')?tipo==='imagem'?{}:null:null;
    b.click=()=>{if(selected.has(id))selected.delete(id);else selected.add(id);};
    b.dispatchEvent=()=>{menu={...element(),textContent:'Selecionar',querySelector:()=>({}),click:()=>{selected.add(id);menu=null;}};};return b;
  });
  const root={...element(),dataset:{peerId:'-1'},parentElement:chat,closest:s=>s==='.chat'?chat:null,querySelector:s=>s.includes('scrollable')?scroll:itens[0],querySelectorAll:()=>itens};scroll.parentElement=chat;
  const grupos=[['-1','Acervo'],['-2','Meu destino']].map(([id,nome])=>({dataset:{peerId:id},closest(){return this;},querySelector:()=>({textContent:nome})}));
  const sh={innerHTML:'',getElementById:id=>{if(!campos.has(id))campos.set(id,element());return campos.get(id);},querySelector:()=>element()};
  const doc={body:element(),getElementById:()=>null,createElement:()=>({...element(),attachShadow:()=>sh}),querySelectorAll:s=>s==='.bubbles'?[root]:s.includes('chatlist')?grupos:s.includes('btn-menu')&&menu?[menu]:[],querySelector:()=>null};
  const ctx=vm.createContext({document:doc,location:{pathname:'/k/',search:''},sessionStorage:{getItem:()=>null,removeItem(){}},crypto:{randomUUID:()=>String(++geracao)},chrome:{runtime:{id:'ours',getURL:p=>'chrome-extension://ours/'+p,onMessage:{addListener:f=>listener=f}},storage:{local:{remove:async()=>{}}}},MouseEvent:class{},getComputedStyle:()=>({visibility:'visible',overflowY:'auto'}),setTimeout:(fn,ms)=>setTimeout(fn,ms>=500?1:ms),clearTimeout,confirm:()=>false});
  vm.runInContext(core,ctx);vm.runInContext(engine,ctx);
  const rpc=(acao,extra={})=>{let r;listener({tipo:'ESTUDIO_MIDIAS_ACAO',acao,...extra},{id:'ours',url:'chrome-extension://ours/popup.html'},x=>r=x);return r;};
  const esperar=async()=>{const fim=Date.now()+2000;while(rpc('estado').estado.ativo&&Date.now()<fim)await delay(5);assert.equal(rpc('estado').estado.ativo,false);};
  if(escolher){rpc('grupo',{campo:'origem',id:'-1'});await esperar();rpc('grupo',{campo:'destino',id:'-2'});await esperar();}
  return{rpc,esperar,selected,aberturas:()=>encaminhamentos};
}
test('um único Iniciar envio seleciona o filtro/quantidade e abre o encaminhamento uma vez',async()=>{
  const h=await montar();h.rpc('carregar');await h.esperar();assert.equal(h.rpc('estado').estado.stats.encontradas,3);
  h.rpc('opcoes',{filtro:'imagem',quantidade:'2'});h.rpc('iniciar');await h.esperar();
  assert.deepEqual([...h.selected],['1','3']);assert.equal(h.aberturas(),1);const e=h.rpc('estado').estado;assert.equal(e.lote.fase,'conferir');assert.equal(e.lote.completo,true);assert.equal(e.stats.confirmadas,0);
  h.rpc('iniciar');await h.esperar();assert.equal(h.aberturas(),1);
});
test('Iniciar envio com só vídeo não inclui imagens',async()=>{
  const h=await montar();h.rpc('carregar');await h.esperar();h.rpc('opcoes',{filtro:'video',quantidade:'1'});h.rpc('iniciar');await h.esperar();assert.deepEqual([...h.selected],['2']);assert.equal(h.aberturas(),1);
});
test('nova carga da página começa sem os grupos e o lote da carga anterior',async()=>{
  const h=await montar();h.rpc('carregar');await h.esperar();h.rpc('opcoes',{filtro:'imagem',quantidade:'1'});h.rpc('iniciar');await h.esperar();
  const h2=await montar({escolher:false});const e=h2.rpc('estado').estado;assert.equal(e.origem,null);assert.equal(e.destino,null);assert.equal(e.stats.encontradas,0);assert.equal(e.quantidade,'');assert.equal(e.lote,null);assert.notEqual(e.sessao,h.rpc('estado').estado.sessao);
});
