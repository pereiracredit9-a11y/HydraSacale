import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const core=fs.readFileSync(new URL('../extensao-story/telegram-midias-core.js',import.meta.url),'utf8');
const engine='globalThis.EstudioLicenca={liberado:async()=>true};'+fs.readFileSync(new URL('../extensao-story/telegram-midias.js',import.meta.url),'utf8');
const downloads=fs.readFileSync(new URL('../extensao-story/telegram-downloads.js',import.meta.url),'utf8');
let geracao=0;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function montar({protegido=false,interromper=false}={}){
  let listener,bg,filename,menu=null,observer=null;const campos=new Map(),arquivos=[],items=new Map(),store={};
  const element=()=>({style:{},hidden:false,disabled:false,value:'',checked:false,textContent:'',querySelectorAll:()=>[],getClientRects:()=>[{}],closest:()=>null});
  const scroll={...element(),clientHeight:500,scrollHeight:500,scrollTop:0,contains:()=>true};
  const chat={querySelector:s=>s.includes('chat-info')?{textContent:'Acervo'}:null};
  const itens=[['1','imagem'],['2','video'],['3','imagem']].map(([id,tipo])=>{
    const b={...element(),dataset:{mid:id,peerId:'-1'},parentElement:scroll,classList:{contains:()=>false},matches:()=>false,getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})};
    b.querySelector=s=>s.includes('bubble-content')||s.startsWith('.attachment,')?b:s.includes('sticker')?null:s.includes('video-time')?tipo==='video'?{}:null:s.includes('media-photo')?tipo==='imagem'?{}:null:null;
    b.dispatchEvent=()=>{menu=protegido?null:{...element(),textContent:'\ue123Baixar',querySelector:()=>null,click:()=>{
      const url='https://web.telegram.org/k/d/'+id;
      observer?.([{addedNodes:[{nodeType:1,src:url,matches:()=>true,querySelectorAll:()=>[]}]}]);
      filename({id:Number(id),url,filename:id+(tipo==='video'?'.mp4':'.jpg')},s=>{
        arquivos.push({id,sugestao:s});items.set(Number(id),{state:interromper?'interrupted':'complete',filename:'C:/Downloads/'+s?.filename,error:interromper?'USER_CANCELED':undefined});
      });menu=null;
    }};};return b;
  });
  const root={...element(),dataset:{peerId:'-1'},parentElement:chat,closest:s=>s==='.chat'?chat:null,querySelector:s=>s.includes('scrollable')?scroll:itens[0],querySelectorAll:()=>itens};scroll.parentElement=chat;
  const grupos=[['-1','Acervo'],['-2','Meu destino']].map(([id,nome])=>({dataset:{peerId:id},closest(){return this;},querySelector:()=>({textContent:nome})}));
  const sh={innerHTML:'',getElementById:id=>{if(!campos.has(id))campos.set(id,element());return campos.get(id);},querySelector:()=>element()};
  const doc={body:element(),documentElement:element(),addEventListener(){},removeEventListener(){},getElementById:()=>null,createElement:()=>({...element(),attachShadow:()=>sh}),querySelectorAll:s=>s==='.bubbles'?[root]:s.includes('chatlist')?grupos:s.includes('btn-menu')&&menu?[menu]:[],querySelector:()=>null};
  const bgChrome={runtime:{id:'ours',onMessage:{addListener:f=>bg=f}},storage:{session:{get:async k=>({[k]:store[k]}),set:async o=>Object.assign(store,structuredClone(o))}},downloads:{onDeterminingFilename:{addListener:f=>filename=f},search:async({id})=>items.has(id)?[items.get(id)]:[],cancel:async id=>{if(items.has(id))items.get(id).state='interrupted';}}};
  vm.runInNewContext(downloads,{chrome:bgChrome,URL,crypto:{randomUUID:()=>String(++geracao)},setTimeout});
  const runtime={id:'ours',getURL:p=>'chrome-extension://ours/'+p,onMessage:{addListener:f=>listener=f},sendMessage:m=>new Promise(resolve=>bg(m,{id:'ours',url:'https://web.telegram.org/k/',tab:{id:7}},resolve))};
  const ctx=vm.createContext({document:doc,location:{href:'https://web.telegram.org/k/',pathname:'/k/',search:''},sessionStorage:{getItem:()=>null,removeItem(){}},crypto:{randomUUID:()=>String(++geracao)},chrome:{runtime,storage:{local:{remove:async()=>{}}}},URL,MutationObserver:class{constructor(f){observer=f;}observe(){}disconnect(){observer=null;}},MouseEvent:class{},Date:class extends Date{static now(){return Date.now()*100;}},getComputedStyle:()=>({visibility:'visible',overflowY:'auto'}),setTimeout:f=>setTimeout(f,1),clearTimeout,confirm:()=>false});
  vm.runInContext(core,ctx);vm.runInContext(engine,ctx);await new Promise(r=>setTimeout(r,0));
  const rpc=(acao,extra={})=>{let r;listener({tipo:'ESTUDIO_MIDIAS_ACAO',acao,...extra},{id:'ours',url:'chrome-extension://ours/popup.html'},x=>r=x);return r;};
  const esperar=async()=>{const fim=Date.now()+2500;while(rpc('estado').estado.ativo&&Date.now()<fim)await delay(5);assert.equal(rpc('estado').estado.ativo,false);};
  rpc('grupo',{campo:'origem',id:'-1'});await esperar();
  return{rpc,esperar,arquivos};
}
test('baixa mídias pelo menu nativo com ícone de glifo, respeita filtro e quantidade sem destino obrigatório',async()=>{
  const h=await montar();h.rpc('carregar');await h.esperar();h.rpc('opcoes',{filtro:'imagem',quantidade:'2'});h.rpc('baixar',{pasta:'Lote'});await h.esperar();
  assert.deepEqual(h.arquivos.map(a=>a.id),['1','3']);assert.equal(h.arquivos[0].sugestao.filename,'Hydra Scale/Lote/000001-1.jpg');
  const e=h.rpc('estado').estado;assert.equal(e.baixados,2);assert.equal(e.destino,null);assert.equal(e.stats.confirmadas,0);assert.equal(e.ultimoDownloadId,3);
  h.rpc('baixar',{pasta:'Lote'});await h.esperar();assert.equal(h.arquivos.length,2);
});
test('trocar filtro permite baixar vídeos restantes sem repetir as imagens',async()=>{
  const h=await montar();h.rpc('carregar');await h.esperar();h.rpc('opcoes',{filtro:'imagem',quantidade:''});h.rpc('baixar',{pasta:'Lote'});await h.esperar();
  h.rpc('opcoes',{filtro:'video',quantidade:'1'});assert.equal(h.rpc('estado').estado.baixados,0);h.rpc('baixar',{pasta:'Lote'});await h.esperar();
  assert.deepEqual(h.arquivos.map(a=>a.id),['1','3','2']);assert.equal(h.rpc('estado').estado.baixados,1);
});
test('conteúdo sem opção Baixar para sem produzir arquivo ou encaminhar post',async()=>{
  const h=await montar({protegido:true});h.rpc('carregar');await h.esperar();h.rpc('baixar',{pasta:'Lote'});await h.esperar();
  assert.equal(h.arquivos.length,0);assert.equal(h.rpc('estado').estado.baixados,0);assert.match(h.rpc('estado').estado.texto,/não ofereceu Baixar/);assert.equal(h.rpc('encaminhar').ok,false);
});
test('download interrompido não é contado nem seguido pelo próximo arquivo',async()=>{
  const h=await montar({interromper:true});h.rpc('carregar');await h.esperar();h.rpc('baixar',{pasta:'Lote'});await h.esperar();
  assert.equal(h.arquivos.length,1);assert.equal(h.rpc('estado').estado.baixados,0);assert.match(h.rpc('estado').estado.texto,/interrompeu/);
});
test('F5 começa sem origem, opções ou downloads antigos',async()=>{
  const h=await montar();h.rpc('carregar');await h.esperar();h.rpc('baixar',{pasta:'Lote'});await h.esperar();
  const novo=await montar();const e=novo.rpc('estado').estado;assert.equal(e.stats.encontradas,0);assert.equal(e.quantidade,'');assert.equal(e.baixados,0);assert.equal(e.pastaDownload,'');assert.notEqual(e.sessao,h.rpc('estado').estado.sessao);
});
