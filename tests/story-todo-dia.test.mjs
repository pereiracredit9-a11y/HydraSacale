import test from 'node:test';
import assert from 'node:assert/strict';
import {contasDaEscolha,resumoTodoDia,vPostarTodoDia,criarTodoDia,estadoTodoDia} from '../public/js/story-todo-dia.mjs';
import {criarCampanhaDiaria,criarStoreDiario,processarDiario,diaLocal} from '../public/js/story-diario.mjs';

const utc=s=>Date.parse(s+'Z');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const contas=[{integracao:'i1',conta:'a',usuario:'conta_a',fuso:'America/Sao_Paulo'},{integracao:'i1',conta:'b',usuario:'conta_b'},{integracao:'i2',conta:'c',usuario:'conta_c'}];
const campanhas=[{id:'samuca',nome:'SAMUCA',destinos:['i1/a','i2/c','i9/sumiu']}];
const memoria=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))};};

test('a campanha escolhida define as contas; "todas" usa todas as conectadas',()=>{
  assert.deepEqual(contasDaEscolha('samuca',campanhas,contas).map(c=>c.conta),['a','c']);
  assert.equal(contasDaEscolha('todas',campanhas,contas).length,3);
  assert.equal(contasDaEscolha('nao-existe',campanhas,contas).length,0);
});

test('16:00 agora: primeiro agora e o próximo amanhã às 16:00',()=>{
  const agora=utc('2026-12-05T19:00:00'); // 16:00 em São Paulo
  assert.match(resumoTodoDia({hora:'16:00',agora:true},2,agora),/^Primeiro agora; próximo amanhã às 16:00 · depois todo dia às 16:00 em 2 contas\.$/);
  assert.match(resumoTodoDia({hora:'18:00',agora:false},1,agora),/^Primeiro hoje às 18:00/);
});

test('primeiro envio agora; depois de publicar, a mesma conta só volta amanhã no horário',async()=>{
  const agora=utc('2026-12-05T19:00:00');
  const c=criarCampanhaDiaria({id:'d1',titulo:'S',rascunho:{owner:'o',id:'r',tipoMidia:'video',link:'https://t.me/x'},contas:contas.slice(0,1),hora:'16:00',agora,primeiroAgora:true});
  assert.equal(c.contas[0].proximo,agora);
  const store=criarStoreDiario(memoria(),'u');store.salvar(c);
  const pedir=async(tipo)=>{if(tipo==='ESTUDIO_STORY_DIAGNOSTICAR')return {ok:true,selecionada:1,abas:[{id:1,username:'conta_a'}]};if(tipo==='ESTUDIO_STORY_PREPARAR')return {ok:true,draftId:'x',tabId:1};return {published:true,ok:true};};
  await processarDiario(store,{pedir,abrirMidia:async()=>({arquivo:{},link:'https://t.me/x'}),agora});
  const depois=store.listar()[0].contas[0];
  assert.ok(depois.proximo>agora);
  assert.equal(diaLocal(depois.proximo,'America/Sao_Paulo'),'2026-12-06');
});

test('"Eu confirmo cada postagem": prepara na conta logada e espera o toque em postar',async()=>{
  const agora=utc('2026-12-05T19:00:00');
  const c=criarCampanhaDiaria({id:'d2',titulo:'S',rascunho:{owner:'o',id:'r',tipoMidia:'video',link:'https://t.me/x'},contas:contas.slice(0,2),hora:'16:00',agora,primeiroAgora:true,confirmar:true});
  const store=criarStoreDiario(memoria(),'u');store.salvar(c);
  const pedidos=[];
  const pedir=async(tipo)=>{pedidos.push(tipo);if(tipo==='ESTUDIO_STORY_DIAGNOSTICAR')return {ok:true,selecionada:1,abas:[{id:1,username:'conta_a'}]};if(tipo==='ESTUDIO_STORY_PREPARAR')return {ok:true,draftId:'x',tabId:1};throw Error('não deveria publicar sozinho');};
  for(let i=0;i<3;i++)await processarDiario(store,{pedir,abrirMidia:async()=>({arquivo:{},link:'https://t.me/x'}),agora});
  const [a,b]=store.listar()[0].contas;
  assert.equal(a.envio.estado,'conferir');assert.match(a.envio.nota,/Postar nesta conta/);
  assert.ok(!pedidos.includes('ESTUDIO_STORY_PUBLICAR'));
  assert.ok(!b.envio||b.envio.estado!=='conferir');
  const html=vPostarTodoDia({link:'https://t.me/x',arquivo:{},contasStory:contas,campanhasStory:campanhas},esc,{login:'u',storage:{getItem:()=>JSON.stringify(store.listar())},agora});
  assert.match(html,/data-sd="conferido" data-id="d2" data-conta="i1\/a"/);
  assert.match(html,/Pronto para postar/);
});

test('o bloco só liga com mídia e link, mostra a campanha e cria rascunho + campanha diária',async()=>{
  const sem=vPostarTodoDia({link:'',contasStory:contas,campanhasStory:campanhas},esc,{storage:null});
  assert.match(sem,/data-std="criar" disabled/);assert.match(sem,/SAMUCA · 2 contas/);
  const d={arquivo:{type:'video/mp4',size:10,name:'v.mp4'},link:'https://t.me/x',contasStory:contas,campanhasStory:campanhas};
  Object.assign(estadoTodoDia(d),{escolha:'samuca',hora:'16:00',agora:true,confirmar:true});
  const salvos=[],storage=memoria();
  const repo={salvar:async(owner,input,o)=>{salvos.push({owner,input,o});return {id:'r1',titulo:input.rascunhoTitulo,tipoMidia:'video',link:input.link,atualizadoEm:1};}};
  const c=await criarTodoDia({S:{loginUsuario:{id:'u'}},d,repo,storage,agora:utc('2026-12-05T19:00:00'),thumb:async()=>''});
  assert.equal(salvos.length,1);assert.equal(d.rascunhoId,'r1');assert.equal(salvos[0].input.rascunhoTitulo,'Story diário · SAMUCA');
  assert.deepEqual(c.contas.map(x=>x.usuario),['conta_a','conta_c']);assert.equal(c.confirmar,true);assert.equal(c.hora,'16:00');
  assert.equal(criarStoreDiario(storage,'u').listar()[0].id,c.id);
});

test('Story manual: segue a conta logada na aba, ou a escolhida na lista',async()=>{
  const {usuarioDoStory}=await import('../public/js/story-link.mjs');
  const d={instagramTabId:7,diagnostico:{abas:[{id:7,username:'valdirsamucapvd'}]}};
  assert.equal(usuarioDoStory(d,'valdirsamucb'),'valdirsamucapvd');
  assert.equal(usuarioDoStory({...d,contaAlvo:'valdirsamuca01'},'valdirsamucb'),'valdirsamuca01');
  assert.equal(usuarioDoStory({},'@valdirsamucb'),'valdirsamucb');
});
