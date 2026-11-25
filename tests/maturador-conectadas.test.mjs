import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {vContasConectadas} from '../public/js/maturador-instagram-wizard.mjs';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

test('bridge e worker aceitam a mensagem de contas conectadas (senão a ponte descarta o comando)', async()=>{
  const bridge=await readFile(new URL('../extensao-story/content-bridge.js',import.meta.url),'utf8');
  const bg=await readFile(new URL('../extensao-story/maturador-background.js',import.meta.url),'utf8');
  assert.match(bridge,/CONTAS_CONECTADAS\)\$\/\.test\(event\.data\.tipo/);
  assert.match(bg,/CONTAS_CONECTADAS\)\$\/\.test\(m\?\.tipo/);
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
async function carregarCadastro({abas,titulo,menu=[]}){
  const outlook=await readFile(new URL('../extensao-story/maturador-outlook.js',import.meta.url),'utf8');
  const cadastro=await readFile(new URL('../extensao-story/maturador-cadastro.js',import.meta.url),'utf8');
  const doc={title:titulo,querySelectorAll:()=>[],body:{innerText:''}};
  const ctx=vm.createContext({URL,Date,Set,Promise,Number,Error,Math,Event:class{},KeyboardEvent:class{},HTMLInputElement:{prototype:Object.defineProperty({},'value',{set(v){this.value=v;}})},document:doc,location:{origin:'https://outlook.live.com'},getComputedStyle:()=>({visibility:'visible'}),window:{},
    chrome:{
      permissions:{contains:async()=>true},
      storage:{session:null},
      cookies:{getAllCookieStores:async()=>[],getAll:async()=>[]},
      tabs:{query:async({url})=>abas.filter(t=>url.some(u=>t.url.startsWith(u.replace('/*','')))).map(t=>({id:t.id,url:t.url}))},
      scripting:{executeScript:async({target,func})=>{const t=abas.find(x=>x.id===target.tabId);
        return [{result: await (async()=>{ctx.location={origin:new URL(t.url).origin};ctx.document=t.doc||{title:t.titulo||'',querySelectorAll:()=>menu.map(x=>({textContent:x.email,children:[],getAttribute:()=>null,getBoundingClientRect:()=>({width:10,height:10}),closest:()=>null,parentElement:null,innerText:x.email})),body:{innerText:t.corpo||''}};return func();})()}];}}
    }});
  vm.runInContext(outlook,ctx);vm.runInContext(cadastro,ctx);
  return ctx.EstudioCadastro;
}

test('identifica a conta Outlook aberta pelo título da aba e lista as outras do menu da conta', async()=>{
  const E=await carregarCadastro({
    abas:[{id:7,url:'https://outlook.live.com/mail/0/',titulo:'Mail - jason79halltgp@outlook.com - Outlook'}],
    menu:[{email:'james42paulbit@outlook.com'},{email:'thomas80chon9tf@outlook.com'}]
  });
  const r=JSON.parse(JSON.stringify(await E.contasConectadas()));
  const emails=r.contas.map(c=>c.email).sort();
  assert.deepEqual(emails,['james42paulbit@outlook.com','jason79halltgp@outlook.com','thomas80chon9tf@outlook.com']);
  assert.ok(r.contas.every(c=>c.provedor==='outlook'));
  assert.match(r.nota,/Criar contas/);assert.match(r.nota,/Outlook: 1 aba/);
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
