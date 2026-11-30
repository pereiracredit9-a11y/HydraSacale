import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const script=fs.readFileSync(new URL('../extensao-story/popup-janela.js',import.meta.url),'utf8');
function montar({livre=false,existente=false}={}){
  const criados=[],updates=[],consultas=[],armazenados=[],nodes=[],classes=[],eventos={};let fechado=false;
  const element=()=>({className:'',append(...c){this.children=c;},after(e){nodes.push(e);}});
  const chrome={runtime:{getURL:p=>'chrome-extension://teste/'+p},storage:{local:{get:async()=>({companionJanelaTamanho:{width:440,height:700}}),set:async v=>armazenados.push(v)}},windows:{getCurrent:async()=>({id:livre?99:7,type:livre?'popup':'normal',state:'normal',width:520,height:740}),get:async id=>({id,type:'normal'}),getAll:async()=>existente?[{id:88,tabs:[{url:'chrome-extension://teste/popup.html?janela=1&origem=7'}]}]:[],create:async o=>criados.push(o),update:async(...a)=>updates.push(a)},tabs:{query:async o=>{consultas.push(o);return[{id:12,windowId:o.windowId,url:'https://web.telegram.org/k/'}];},create:async o=>criados.push(o)}};
  const context={URL,Number,Math,screen:{availWidth:1920,availHeight:1080},location:{href:'chrome-extension://teste/popup.html'+(livre?'?janela=1&origem=7':'')},chrome,document:{body:{classList:{add:c=>classes.push(c)}},createElement:element,querySelector:()=>element()},window:{close:()=>fechado=true,addEventListener:(e,fn)=>eventos[e]=fn},setTimeout:fn=>{eventos.timer=fn;return 1;},clearTimeout(){}};
  vm.runInNewContext(script,context);
  return{context,btn:nodes[0].children[1],criados,updates,consultas,armazenados,classes,eventos,fechado:()=>fechado};
}
test('janela livre abre como popup nativo e recebe a janela original para controlar as abas certas',async()=>{
  const h=montar();await h.btn.onclick();assert.equal(h.criados.length,1);assert.equal(h.criados[0].type,'popup');assert.equal(h.criados[0].width,440);assert.match(h.criados[0].url,/janela=1&origem=7/);assert.equal(h.fechado(),true);
});
test('reutiliza janela própria existente sem criar cópias',async()=>{
  const h=montar({existente:true});await h.btn.onclick();assert.equal(h.criados.length,0);assert.equal(h.updates[0][0],88);
});
test('fora do popup, comandos ainda apontam para a janela original do navegador',async()=>{
  const h=montar({livre:true});assert.ok(h.classes.includes('janela-livre'));await h.context.EstudioPopupAba();assert.equal(h.consultas[0].windowId,7);await h.context.EstudioPopupAbrir('https://web.telegram.org/k/');assert.equal(h.criados[0].windowId,7);assert.equal(h.btn.disabled,true);
});
test('guarda tamanho após redimensionamento da janela livre',async()=>{
  const h=montar({livre:true});h.eventos.resize();await h.eventos.timer();assert.equal(h.armazenados[0].companionJanelaTamanho.width,520);assert.equal(h.armazenados[0].companionJanelaTamanho.height,740);
});
test('captura continua por mensagens do Tracker sem inserir painel flutuante',async()=>{
  let remover=0,handler;const listeners={};
  const document={getElementById:()=>({remove:()=>remover++}),querySelector:()=>({textContent:'Bot de teste'}),querySelectorAll:()=>[],addEventListener:(t,f)=>listeners[t]=f,documentElement:{appendChild(){throw Error('Não deve criar painel');}}};
  const ctx={window:{},document,MutationObserver:class{observe(){}},setTimeout(){},clearTimeout(){},TextEncoder,btoa:s=>Buffer.from(s,'binary').toString('base64'),chrome:{storage:{local:{get:(k,fn)=>fn({stgCaptura:{itens:[{d:'in',texto:'Mensagem'}],sec:'boas',chat:'Bot de teste'}}),set(){}}},runtime:{onMessage:{addListener:fn=>handler=fn}}}};
  vm.runInNewContext('globalThis.EstudioLicenca={liberado:async()=>true};'+fs.readFileSync(new URL('../extensao-story/telegram-clonador.js',import.meta.url),'utf8'),ctx); await new Promise(r=>setTimeout(r,0));
  assert.equal(remover,1);const enviar=acao=>new Promise(r=>handler({alvo:'estudio',acao},null,r));let r=await enviar('gravar');assert.equal(r.gravando,true);
  r=await new Promise(ok=>handler({alvo:'estudio',acao:'secao',sec:'planos'},null,ok));assert.equal(r.secao,'planos');
  r=await enviar('codigo');assert.match(r.codigo,/^STG1\./);
  r=await enviar('limpar');assert.equal(r.itens,0);
});
