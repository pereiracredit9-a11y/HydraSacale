import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {vContasConectadas} from '../public/js/maturador-instagram-wizard.mjs';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

test('bridge e worker aceitam a mensagem de contas conectadas (senão a ponte descarta o comando)', async()=>{
  const bridge=await readFile(new URL('../extensao-story/content-bridge.js',import.meta.url),'utf8');
  const bg=await readFile(new URL('../extensao-story/maturador-background.js',import.meta.url),'utf8');
  assert.match(bridge,/CONTAS_CONECTADAS\|EMAIL\)\$\/\.test\(event\.data\.tipo/);
  assert.match(bg,/CONTAS_CONECTADAS\|EMAIL\)\$\/\.test\(m\?\.tipo/);
  assert.match(bg,/m\.tipo==='ESTUDIO_MAT_CONTAS_CONECTADAS'/);
});

test('tela lista cada conta conectada com seletor de 1 a 5 e escapa o e-mail', ()=>{
  const html=vContasConectadas({conectadas:[{provedor:'outlook',email:'ana@outlook.com',nome:'Ana <b>'}],conectadasNota:'Pronto'},esc);
  assert.match(html,/data-mat-auto="conectada-usar" data-email="ana@outlook\.com"/);
  assert.match(html,/data-mat-auto="conectadas-identificar"/);
  const opcoes=[...html.matchAll(/<option value="(\d)">/g)].map(m=>m[1]);
  assert.deepEqual(opcoes,['1','2','3','4','5']);
  assert.ok(!html.includes('<b>Ana'));assert.match(html,/Ana &lt;b&gt;/);
  assert.match(html,/role="status">Pronto</);
});

test('sem contas, a tela orienta a identificar (sem botão de usar)', ()=>{
  const html=vContasConectadas({conectadas:[]},esc);
  assert.ok(!html.includes('conectada-usar'));assert.match(html,/Identificar contas abertas/);
});

// Extensão: identifica as contas nas abas simuladas, sem digitar nada.
async function carregarCadastro({abas}){
  const outlook=await readFile(new URL('../extensao-story/maturador-outlook.js',import.meta.url),'utf8');
  const cadastro=await readFile(new URL('../extensao-story/maturador-cadastro.js',import.meta.url),'utf8');
  const ctx=vm.createContext({URL,Date,Set,Promise,Number,Error,Math,setTimeout,Event:class{},KeyboardEvent:class{},HTMLInputElement:{prototype:Object.defineProperty({},'value',{set(v){this.value=v;}})},document:{title:'',querySelectorAll:()=>[],body:{}},location:{origin:'https://outlook.live.com'},getComputedStyle:()=>({visibility:'visible'}),window:{},
    chrome:{
      permissions:{contains:async()=>true},
      storage:{session:null},
      cookies:{getAllCookieStores:async()=>[],getAll:async()=>[]},
      tabs:{query:async({url})=>abas.filter(t=>url.some(u=>t.url.startsWith(u.replace('/*','')))).map(t=>({id:t.id,url:t.url}))},
      scripting:{executeScript:async({target,func})=>{const t=abas.find(x=>x.id===target.tabId);ctx.location={origin:new URL(t.url).origin};ctx.document=t.doc();return [{result:await func()}];}}
    }});
  vm.runInContext(outlook,ctx);vm.runInContext(cadastro,ctx);
  return ctx.EstudioCadastro;
}
// Outlook novo: o título mostra só o NOME e o menu do avatar começa fechado (abre quando a extensão clica no avatar).
function outlookComMenuFechado(){
  let aberto=false;const rect=v=>({width:v?10:0,height:v?10:0});
  const texto='Terminar sessão\nJason Hall\njason79halltgp@outlook.com\nA minha conta Microsoft\njames42paulbit@outlook.com\nthomas80chon9tf@outlook.com\nIniciar sessão com uma conta diferente';
  const painel={innerText:texto,children:[{}],parentElement:null};
  const marcador={textContent:'Terminar sessão',innerText:'Terminar sessão',children:[],getBoundingClientRect:()=>rect(aberto),parentElement:painel};
  const avatar={textContent:'',innerText:'',children:[],getBoundingClientRect:()=>rect(true),click(){aberto=true;}};
  const estado={get aberto(){return aberto;}};
  const doc=()=>({title:'Mail - Jason Hall - Outlook',body:{},dispatchEvent(){aberto=false;},querySelectorAll:sel=>sel.includes('O365_MainLink_Me')?[avatar]:sel==='button,a,div,span'?[marcador]:[]});
  return {doc,estado};
}

test('Outlook com menu fechado: a extensão abre o avatar, lê as três contas e fecha o menu', async()=>{
  const {doc,estado}=outlookComMenuFechado();
  const E=await carregarCadastro({abas:[{id:7,url:'https://outlook.live.com/mail/0/',doc}]});
  const r=JSON.parse(JSON.stringify(await E.contasConectadas()));
  assert.deepEqual(r.contas.map(c=>c.email).sort(),['james42paulbit@outlook.com','jason79halltgp@outlook.com','thomas80chon9tf@outlook.com']);
  assert.ok(r.contas.every(c=>c.provedor==='outlook'));
  assert.match(r.nota,/Criar contas/);assert.match(r.nota,/Outlook: 1 aba/);
  assert.equal(estado.aberto,false);
});

test('sem abas de e-mail abertas, avisa e não inventa contas', async()=>{
  const E=await carregarCadastro({abas:[]});
  const r=JSON.parse(JSON.stringify(await E.contasConectadas()));
  assert.deepEqual(r.contas,[]);assert.match(r.nota,/Nenhuma conta identificada/);assert.match(r.nota,/nenhuma aba do Outlook aberta/);
});

test('ao sincronizar a lista com o formulário, o "já conectado" de cada linha não se perde', async()=>{
  const src=await readFile(new URL('../public/js/maturador-instagram.mjs',import.meta.url),'utf8');
  const linha=src.split(String.fromCharCode(10)).find(l=>l.includes('function sincronizarLista'));
  assert.ok(linha&&linha.includes('[name="conta-pula"]')&&linha.includes('pulaLogin:true'));
});

test('e-mail "já conectado" não passa pela verificação do pool privado', async()=>{
  const src=await readFile(new URL('../public/js/maturador-instagram.mjs',import.meta.url),'utf8');
  assert.match(src,/lista\.contas\.filter\(c=>!c\.pulaLogin\)\.map\(c=>c\.email\)/);
  assert.ok(!src.includes("emails:lista.contas.map(c=>c.email)"));
});
