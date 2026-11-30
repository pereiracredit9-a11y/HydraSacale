import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {vWizardInstagram} from '../public/js/maturador-instagram-wizard.mjs';
import {validarLote,usuarioAutomatico} from '../public/js/maturador-lote.mjs';
import {adicionarContaHydra} from '../public/js/maturador-hydra.mjs';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

test('bridge e worker aceitam a mensagem de contas conectadas (senão a ponte descarta o comando)', async()=>{
  const bridge=await readFile(new URL('../extensao-story/content-bridge.js',import.meta.url),'utf8');
  const bg=await readFile(new URL('../extensao-story/maturador-background.js',import.meta.url),'utf8');
  assert.match(bridge,/CONTAS_CONECTADAS\|CODIGOS_OPEN\|EMAIL_ACCESS\|EMAIL\|TEMP_EMAIL\)\$\/\.test\(event\.data\.tipo/);
  assert.match(bg,/CONTAS_CONECTADAS\|CODIGOS_OPEN\|EMAIL_ACCESS\|EMAIL\|TEMP_EMAIL\)\$\/\.test\(m\?\.tipo/);
  assert.match(bg,/m\.tipo==='ESTUDIO_MAT_CONTAS_CONECTADAS'/);
});

// Extensão: identifica as contas nas abas simuladas, sem digitar nada.
async function carregarCadastro({abas,seletor}){
  const outlook=await readFile(new URL('../extensao-story/maturador-outlook.js',import.meta.url),'utf8');
  const cadastro=await readFile(new URL('../extensao-story/maturador-cadastro.js',import.meta.url),'utf8');
  const ctx=vm.createContext({URL,Date,Set,Promise,Number,Error,Math,setTimeout,Event:class{},KeyboardEvent:class{},HTMLInputElement:{prototype:Object.defineProperty({},'value',{set(v){this.value=v;}})},document:{title:'',querySelectorAll:()=>[],body:{}},location:{origin:'https://outlook.live.com'},getComputedStyle:()=>({visibility:'visible'}),window:{},
    chrome:{
      permissions:{contains:async()=>true},
      storage:{session:null},
      cookies:{getAllCookieStores:async()=>[],getAll:async()=>[]},
      tabs:{query:async({url})=>abas.filter(t=>url.some(u=>t.url.startsWith(u.replace('/*','')))).map(t=>({id:t.id,url:t.url})),...(seletor?{create:async o=>{seletor.abertura=o;const t={id:99,url:o.url,doc:seletor.doc};abas.push(t);return t;},get:async id=>abas.find(t=>t.id===id),remove:async id=>{seletor.fechada=id;}}:{})},
      scripting:{executeScript:async({target,func,args=[]})=>{const t=abas.find(x=>x.id===target.tabId),docs=[t.doc,...(target.allFrames?t.quadros||[]:[])],saida=[];for(const [i,d] of docs.entries()){ctx.location={origin:i&&t.origemQuadro||new URL(t.url).origin};ctx.document=d();saida.push({frameId:i,result:await func(...args)});}return saida;}}
    }});
  vm.runInContext(await readFile(new URL('../extensao-story/email-reader.js',import.meta.url),'utf8'),ctx);vm.runInContext(outlook,ctx);vm.runInContext(cadastro,ctx);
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

// E-mail comprado no Hydra SMS: cartão "Conectado via API", sem senha nem login.
const tela=contas=>vWizardInstagram({},{config:{modo:'nova',contas,bio:'',username:'',quantas:1},passo:0,abas:[]},esc);

test('cartão do e-mail comprado mostra "Conectado via API", sem campo de senha nem caixa de pular login', ()=>{
  const c={modo:'nova',contas:[{email:'',username:''}]};adicionarContaHydra(c,'ana@mail.com',usuarioAutomatico('ana@mail.com'));
  const html=tela(c.contas);
  assert.match(html,/class="mat-lote-row mat-lote-api" data-conta-row="0" data-hydra/);
  assert.match(html,/class="mat-lote-viaapi" role="status"><b>✓ Conectado via API/);
  assert.ok(!html.includes('name="conta-senha"'));assert.ok(!html.includes('name="conta-pula"'));
  assert.deepEqual(validarLote(c.contas,{senhaPadrao:'12345678',senhas:['']}),[]);
});

test('cartão via API escapa e-mail e @usuário', ()=>{
  const html=tela([{email:'a"><img src=x>@mail.com',username:'"><b>x',pulaLogin:true}]);
  assert.ok(!html.includes('<img src=x>'));assert.ok(!html.includes('"><b>x'));
});

test('sincronizarLista mantém pulaLogin do cartão via API (que não tem caixa de marcar)', async()=>{
  const src=await readFile(new URL('../public/js/maturador-instagram.mjs',import.meta.url),'utf8');
  const fonte=src.split('\n').find(l=>l.includes('function sincronizarLista'));
  const config={modo:'nova',contas:[]},linha=(campos,hydra)=>({hasAttribute:n=>hydra&&n==='data-hydra',querySelector:sel=>campos[sel.match(/name="([^"]+)"/)[1]]||null});
  const rows=[linha({'conta-email':{value:'Ana@mail.com'},'conta-user':{value:'@Ana'}},true),
    linha({'conta-email':{value:'bia@gmail.com'},'conta-user':{value:'bia'},'conta-pula':{checked:false}},false)];
  vm.runInNewContext(fonte+';sincronizarLista(form);',{a:()=>({config}),usuarioLimpo:s=>s.trim().replace(/^@/,'').toLowerCase(),form:{querySelectorAll:()=>rows}});
  assert.deepEqual(JSON.parse(JSON.stringify(config.contas)),[{email:'ana@mail.com',username:'ana',pulaLogin:true},{email:'bia@gmail.com',username:'bia'}]);
});

// 4.147: o menu da Microsoft pode estar em componente isolado (shadow DOM) ou em um quadro interno.
const visivel=()=>({width:10,height:10});
function painelAberto(){
  const painel={innerText:'Terminar sessão\ndennis@outlook.com\ndonna@outlook.com\nIniciar sessão com uma conta diferente',children:[{}],parentElement:null};
  return {textContent:'Terminar sessão',innerText:'Terminar sessão',children:[],getBoundingClientRect:visivel,parentElement:painel};
}
const vazio=()=>({title:'Email - Outlook',body:{},dispatchEvent(){},querySelectorAll:()=>[]});
const comMenu=()=>{const m=painelAberto();return {...vazio(),querySelectorAll:sel=>sel==='button,a,div,span'?[m]:[]};};
const abaOutlook=extra=>({id:7,url:'https://outlook.live.com/mail/0/',doc:vazio,...extra});
const emailsDe=r=>JSON.parse(JSON.stringify(r)).contas.map(c=>c.email).sort();

test('Outlook: lê as contas de um menu dentro de shadow DOM', async()=>{
  const doc=()=>({...vazio(),querySelectorAll:sel=>sel==='*'?[{shadowRoot:comMenu()}]:[]});
  const E=await carregarCadastro({abas:[abaOutlook({doc})]});
  assert.deepEqual(emailsDe(await E.contasConectadas()),['dennis@outlook.com','donna@outlook.com']);
});

test('Outlook: lê as contas de um menu em quadro interno', async()=>{
  const E=await carregarCadastro({abas:[abaOutlook({quadros:[comMenu]})]});
  assert.deepEqual(emailsDe(await E.contasConectadas()),['dennis@outlook.com','donna@outlook.com']);
});

test('Outlook: quadro de outra origem não vira conta', async()=>{
  const E=await carregarCadastro({abas:[abaOutlook({quadros:[comMenu],origemQuadro:'https://anuncio.example'})]});
  assert.deepEqual(emailsDe(await E.contasConectadas()),[]);
});

test('Outlook: sem conta lida, a nota diz o que foi encontrado', async()=>{
  const E=await carregarCadastro({abas:[abaOutlook()]});
  const r=await E.contasConectadas();
  assert.match(r.nota,/Pista: avatar não encontrado, menu não abriu, 1 quadro\(s\) lido\(s\)\./);
});

test('Outlook: erro de leitura aparece na nota, sem expor e-mail', async()=>{
  const E=await carregarCadastro({abas:[abaOutlook({doc:()=>{throw Error('Frame removido de ana@outlook.com');}})]});
  const r=await E.contasConectadas();
  assert.match(r.nota,/Erro ao ler a aba: Frame removido de \[e-mail\]/);assert.ok(!r.nota.includes('ana@'));
});


test('Outlook: fallback identifica avatar novo quando seletor antigo falha',async()=>{
 let aberto=false,cliques=0;
 const email={textContent:'liliana@outlook.com',innerText:'liliana@outlook.com',children:[],getAttribute:()=>null,getBoundingClientRect:visivel};
 const avatar={children:[],getAttribute:()=>null,getBoundingClientRect:visivel,click(){aberto=true;cliques++;}};
 const doc=()=>({...vazio(),title:'Email – Liliana Hinkle – Outlook',querySelectorAll:sel=>sel.includes('data-automationid="MeControl"')?[avatar]:sel.includes('mectrl_currentAccount_secondary')&&aberto?[email]:[]});
 const E=await carregarCadastro({abas:[abaOutlook({doc})]});
 const r=await E.contasConectadas();assert.deepEqual(emailsDe(r),['liliana@outlook.com']);assert.equal(cliques,1);assert.match(r.nota,/conta lida em 1/);
});


test('Outlook: uma caixa ativa e outras contas do seletor são reunidas sem trocar o login',async()=>{
 const enderecos=['uma@outlook.com','duas@hotmail.com','tres@outlook.com','quatro@outlook.com'];
 const cards=enderecos.map(email=>({innerText:email,textContent:email,children:[],getAttribute:k=>k==='data-username'?email:null,getBoundingClientRect:visivel}));
 const seletor={doc:()=>({...vazio(),title:'Entrar na sua conta Microsoft',querySelectorAll:s=>s==='[data-username],[data-email],[data-test-id="tileButton"],[data-testid="account-tile"],[role="listitem"]'?cards:[]})};
 const E=await carregarCadastro({abas:[abaOutlook({doc:()=>({...vazio(),title:'Email - uma@outlook.com - Outlook'})})],seletor});
 const r=await E.contasConectadas();assert.deepEqual(emailsDe(r),enderecos.sort());
 assert.equal(seletor.abertura.active,false);assert.match(seletor.abertura.url,/prompt=select_account/);assert.equal(seletor.fechada,99);
 assert.ok(r.contas.filter(c=>c.email!=='uma@outlook.com').every(c=>c.origem==='seletor'&&c.sessaoConfirmada===false));
});
