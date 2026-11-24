const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../extensao-story/importar.js'), 'utf8').replace(/^import .*;\r?\n/gm, '');
function setup({id='12345678901234567',total=42,opened=true,responseError=false}={}) {
  const elements = new Map(), requests = [];
  function element(tag='div') {return {tag,children:[],value:'',dataset:{},textContent:'',classList:{toggle(){},add(){}},append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},setAttribute(){},remove(){},focus(){}};}
  const get = id => {if(!elements.has(id))elements.set(id,element());return elements.get(id);};
  get('tipo').value='video'; get('limiteModo').value='todos'; get('limiteReels').value='10';
  const perfil={id,usuario:'gigibracinho',nome:'Gigi',bio:'Bio de teste',total,fotoUrl:'https://scontent.cdninstagram.com/avatar.jpg'};
  const context = vm.createContext({
    document:{getElementById:get,createElement:element,querySelectorAll:()=>[]},
    location:{search:''},URLSearchParams,URL,AbortController,console,
    setTimeout:()=>0,
    fetch:async()=>({ok:true,blob:async()=>new Blob(['avatar'])}),
    usuarioPerfil:raw=>{const value=String(raw||'').replace(/^https:\/\/(www\.)?instagram\.com\//,'').replace(/\/$/,'').replace(/^@/,'').toLowerCase();if(!/^[a-z0-9._]{1,30}$/.test(value))throw Error('Perfil invalido');return value;},
    urlMidiaInstagram:url=>url,
    criarCacheCaptura:()=>({}),
    chrome:{tabs:{query:async()=>opened?[{id:1,active:true,url:'https://www.instagram.com/gigibracinho/'}]:[]},runtime:{sendMessage:async request=>{requests.push(request);return responseError?{ok:false,erro:'Instagram indisponivel'}:{ok:true,actor:'999',perfil:{...perfil}};}}}
  });
  vm.runInContext(source,context);
  return {get,requests,ready:()=>new Promise(resolve=>setImmediate(resolve))};
}
test('Buscar aceita ID numerico e exibe nome, bio, foto, contagem e opcoes',async()=>{
  const app=setup();await app.ready();app.get('origem').value='@gigibracinho';await app.get('adicionar').onclick();await app.ready();
  assert.equal(app.get('passoOpcoes').hidden,false);
  assert.equal(app.get('exportar').disabled,false);
  const card=app.get('fontes').children[0];
  assert.equal(card.children[0].children[1].tag,'img');
  assert.deepEqual(card.children[1].children.map(el=>el.textContent),['Perfil encontrado','Gigi','@gigibracinho','Bio de teste','42 publica\u00e7\u00f5es']);
});
test('Buscar usa o perfil detectado quando somente o placeholder esta visivel',async()=>{
  const app=setup();await app.ready();await app.get('adicionar').onclick();
  assert.equal(app.requests[0].dados.username,'gigibracinho');assert.equal(app.get('passoOpcoes').hidden,false);
});
test('O link Usar perfil tambem abre as opcoes de captura',async()=>{
  const app=setup();await app.ready();await app.get('lerPerfil').onclick();assert.equal(app.get('passoOpcoes').hidden,false);
});
test('Perfis sem publicacoes mostram zero',async()=>{
  const app=setup({total:0});await app.ready();await app.get('adicionar').onclick();
  assert.equal(app.get('fontes').children[0].children[1].children.at(-1).textContent,'0 publica\u00e7\u00f5es');
});
for(const id of ['ddd','',null,undefined,'123x'])test('Rejeita identificador invalido: '+id,async()=>{
  const app=setup({id:id===undefined?'invalid':id});await app.ready();await app.get('adicionar').onclick();
  assert.equal(app.get('passoOpcoes').hidden,true);assert.match(app.get('statusBusca').textContent,/identifica\u00e7\u00e3o/);assert.equal(app.get('adicionar').disabled,false);
});
test('Erro da sessao preserva mensagem e permite tentar de novo',async()=>{
  const app=setup({responseError:true});await app.ready();await app.get('adicionar').onclick();
  assert.equal(app.get('statusBusca').textContent,'Instagram indisponivel');assert.equal(app.get('passoOpcoes').hidden,true);assert.equal(app.get('adicionar').disabled,false);
});
test('Sem perfil aberto nem entrada nao inicia requisicao',async()=>{
  const app=setup({opened:false});await app.ready();await app.get('adicionar').onclick();assert.equal(app.requests.length,0);
});
