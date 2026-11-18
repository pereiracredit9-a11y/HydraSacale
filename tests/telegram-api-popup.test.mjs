import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { gerarKitTelegram, ARQUIVOS_IMPORTADOR_TELEGRAM } from '../lib/telegram-media-kit.mjs';
const script = await readFile(new URL('../extensao-story/popup-midias-view.js',import.meta.url),'utf8');
function montar({perderInicio=false}={}) {
  const nodes = new Map(), calls=[], eventos={}, timers=[];
  const node = (id='') => ({id,hidden:false,disabled:false,value:'',textContent:'',dataset:{},children:[],setAttribute(k,v){this[k]=v;},append(...c){this.children.push(...c);},before(){},replaceChildren(){this.children=[];},checkValidity(){return id!=='mm-quantidade' || !this.value || /^[1-9]\d*$/.test(this.value);},reportValidity(){return this.checkValidity();},querySelectorAll(selector){return selector==='button'?this.children:[];},addEventListener(){}});
  const get = id => {if(!nodes.has(id))nodes.set(id,node(id));return nodes.get(id);};
  const filtros=['ambos','imagem','video'].map(f=>({...node(),dataset:{filtro:f}}));
  const acoes=['grupos','carregar','parar','iniciar','novo'].map(a=>({...node(),dataset:{acao:a}}));
  const buscas=['origem','destino'].map(c=>({...node(),dataset:{busca:c}}));
  let count=0, view;
  const document={getElementById:get,querySelector:()=>node(),createElement(){const n=node();if(++count===2){view=n;n.querySelectorAll=s=>s==='[data-filtro]'?filtros:s==='[data-acao]'?acoes:s==='[data-busca]'?buscas:s==='.mm-opcoes button'?['origem','destino'].flatMap(c=>get('mm-'+c+'-lista').children):[];}return n;}};
  const ready={fase:'pronto',texto:'Conectado',confirmadas:0,job:null};let state={...ready};
  const fetch=async(url,opts)=>{
    calls.push({url,opts});const route=new URL(url).pathname;
    if(route==='/iniciar') { if(perderInicio)throw Error('Resposta perdida');state={fase:'enviando',texto:'Enviando',job:'job',escolhidas:2,encontradas:8,confirmadas:0}; }
    if(route==='/parar')state={...state,fase:'parado'};
    if(route==='/novo')state={...ready};
    const data=route==='/grupos'?{grupos:[{id:'-101',nome:'Acervo autorizado'},{id:'-202',nome:'Meu destino'}]}:route==='/contagem'?{total:8}:{estado:state};
    return {ok:true,json:async()=>data};
  };
  vm.runInNewContext(script,{document,window:{addEventListener:(k,f)=>eventos[k]=f,confirm:()=>true},chrome:{storage:{local:{get:async()=>({})}},runtime:{getURL:p=>'chrome-extension://demo/'+p},downloads:{download:async()=>{}}},fetch,URL,AbortSignal,crypto:{randomUUID:()=> '0e915021-377b-42af-9021-7c12cb2aca77'},setInterval:f=>timers.push(f),trocarModo(){}});
  return {get,calls,eventos,timers,filtros,acoes,view,acao:a=>acoes.find(b=>b.dataset.acao===a).onclick()};
}
async function preparar(h) {
  h.get('mm-chave').value='chave-ficticia';await h.get('mm-conectar').onclick();
  h.get('mm-origem-lista').children[0].onclick();h.get('mm-destino-lista').children[1].onclick();
  await h.acao('carregar');h.get('mm-quantidade').value='2';h.get('mm-legenda').value='Legenda comum 💙';h.get('mm-quantidade').oninput();
}
test('seleciona origem e destino fechados, conta e inicia envio com quantidade e legenda',async()=>{
  const h=montar();await preparar(h);
  assert.equal(h.get('mm-escolhidas').textContent,'2');assert.equal(h.acoes.find(b=>b.dataset.acao==='iniciar').disabled,false);
  await h.acao('iniciar');const send=h.calls.filter(c=>c.url.endsWith('/iniciar'));assert.equal(send.length,1);
  const body=JSON.parse(send[0].opts.body);assert.deepEqual(body,{pedido:'0e915021-377b-42af-9021-7c12cb2aca77',origem:'-101',destino:'-202',filtro:'ambos',quantidade:'2',legenda:'Legenda comum 💙'});
  assert.ok(h.calls.every(c=>c.opts.headers.Authorization==='Bearer chave-ficticia'));
  h.eventos.pagehide();assert.equal(h.calls.at(-1).url,'http://127.0.0.1:4771/parar');
  assert.ok(h.calls.at(-1).opts.keepalive);
});
test('perda de resposta ao iniciar mantém o envio bloqueado e não repete a requisição',async()=>{
  const h=montar({perderInicio:true});await preparar(h);await h.acao('iniciar');
  assert.equal(h.acoes.find(b=>b.dataset.acao==='iniciar').disabled,true);
  assert.equal(h.calls.filter(c=>c.url.endsWith('/iniciar')).length,1);
  assert.match(h.get('mm-status').textContent,/não será repetido automaticamente/);
});
test('nova janela começa sem escolhas, legenda ou chave anterior',async()=>{
  const h=montar();await preparar(h);const nova=montar();
  for(const campo of ['chave','quantidade','legenda'])assert.equal(nova.get('mm-'+campo).value,'');
  assert.equal(nova.get('mm-origem').textContent,'Escolher grupo');assert.equal(nova.get('mm-destino').textContent,'Escolher grupo');assert.equal(nova.calls.length,0);
});
test('kit contém somente fontes e instaladores públicos; nunca inclui sessão ou dados da conta',async()=>{
  const bytes=await gerarKitTelegram();const names=[];let i=0;
  while(bytes.readUInt32LE(i)===0x04034b50){const size=bytes.readUInt32LE(i+18),n=bytes.readUInt16LE(i+26),extra=bytes.readUInt16LE(i+28);names.push(bytes.subarray(i+30,i+30+n).toString());i+=30+n+extra+size;}
  assert.deepEqual(names,ARQUIVOS_IMPORTADOR_TELEGRAM);assert.ok(!names.some(n=>/privado|session|config|\.venv/.test(n)));
});
