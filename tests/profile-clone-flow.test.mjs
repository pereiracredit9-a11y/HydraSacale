import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {selecionarCaptura} from '../extensao-story/profile-zip.mjs';
import {montarPlano,executarPlano,vLotePerfil} from '../public/js/profile-batch.mjs';
import {aplicarIdentidadePerfil} from '../public/js/profile-identity.mjs';
const sessionCode=await readFile(new URL('../extensao-story/instagram-session.js',import.meta.url),'utf8');
const transportCode=await readFile(new URL('../extensao-story/story-transport.js',import.meta.url),'utf8');
test('quantidade limita os vídeos recentes e preserva suas legendas',()=>{
  const p=(id,data,tipo)=>({id,data,legenda:'Legenda '+id,midias:[{tipo}]});
  const posts=[p('a',1,'video'),p('foto',2,'image'),p('b',3,'video'),p('c',4,'video')];
  assert.deepEqual(selecionarCaptura(posts,{tipo:'video',limite:2}).map(p=>[p.id,p.legenda]),[['c','Legenda c'],['b','Legenda b']]);
  assert.equal(selecionarCaptura(posts,{tipo:'video'}).length,3);assert.equal(selecionarCaptura(posts).length,4);
  assert.throws(()=>selecionarCaptura(posts,{limite:0}));
});
test('agendar inicia na data escolhida e distribui com ritmo visível',()=>{
  const d={perfil:{usuario:'origem'},posts:[1,2].map(id=>({id:String(id),selecionado:true,legenda:'Texto',midias:['a.jpg']}))},c={integracao:'i',conta:'c',rede:'instagram',usuario:'destino'};
  const p=montarPlano([d],[c],{0:['i/c']},{modo:'agendar',inicio:'2027-02-10T15:30'});
  assert.deepEqual(p.map(x=>x.quando),['2027-02-10T15:30','2027-02-10T19:30']);
  const html=vLotePerfil({dados:d,lote:{contas:[c],mapa:{},modo:'agendar'}});assert.ok(!html.includes('Intervalo em minutos'));assert.ok(!html.includes('Criar rascunhos'));assert.match(html,/Data e hora/);
});
test('Reels usa a sessão web, pagina e mantém o vídeo e a legenda',async()=>{
  const calls=[],ctx={URL,URLSearchParams,AbortSignal,btoa,crypto:webcrypto,chrome:{runtime:{id:'ext'},cookies:{get:async({name})=>({value:name==='ds_user_id'?'123':'secret'})},storage:{local:{get:async()=>({storyDeviceId:'device'})}},declarativeNetRequest:{updateSessionRules:async()=>{}}},EstudioInstagramSession:{read:async(path,o)=>{calls.push({path,o});return {items:[{media:{pk:'99',media_type:2,product_type:'clips',caption:{text:'Legenda certa'},video_versions:[{url:'https://s.cdninstagram.com/reel.mp4',width:1080,height:1920}]}}],paging_info:{more_available:true,max_id:'pagina2'}};}}};
  vm.runInNewContext(transportCode,ctx);const r=await ctx.EstudioStoryTransport.profileArchiveRead({username:'origem',userId:'77',section:'reels',cursor:'pagina1',actor:'123'});
  assert.equal(calls[0].o.form.max_id,'pagina1');assert.equal(calls[0].o.method,'POST');assert.equal(calls[0].o.actor,'123');assert.equal(r.posts[0].midias[0].tipo,'video');assert.equal(r.posts[0].legenda,'Legenda certa');assert.equal(r.cursor,'pagina2');assert.equal(r.posts[0].reel,true);
});
test('a capa de um Reel sem vídeo nunca vira imagem concluída',async()=>{
  const ctx={URL,URLSearchParams,AbortSignal,btoa,crypto:webcrypto,chrome:{runtime:{id:'ext'},cookies:{get:async({name})=>({value:name==='ds_user_id'?'123':'secret'})},storage:{local:{get:async()=>({storyDeviceId:'device'})}},declarativeNetRequest:{updateSessionRules:async()=>{}}},EstudioInstagramSession:{read:async()=>({items:[{pk:'99',media_type:2,image_versions2:{candidates:[{url:'capa.jpg'}]}}]})}};
  vm.runInNewContext(transportCode,ctx);await assert.rejects(ctx.EstudioStoryTransport.profileArchiveRead({username:'origem',userId:'77',section:'reels'}),/capa sem/);
});
test('troca usa o seletor e só conclui após confirmar o destino pela sessão',async()=>{
  let user='primeira',clicked=0,reads=0;
  const label={textContent:'segunda',getClientRects:()=>[{}],closest:()=>({matches:()=>false,click:()=>{clicked++;user='segunda';}})};
  const dialog={getClientRects:()=>[{}],querySelectorAll:()=>[label]};
  const ctx={setTimeout:(fn,ms)=>{if(ms>=30000)return 0;fn();return 0;},clearTimeout:()=>{},chrome:{tabs:{query:async()=>[{id:1,active:true}]},scripting:{executeScript:async({func,args,world})=>{
    if(world==='MAIN'){reads++;return [{result:{data:{user:{username:user}}}}];}
    const code='('+func.toString()+')(...args)';return [{result:await vm.runInNewContext(code,{args,document:{querySelectorAll:s=>s==='[role="dialog"]'?[dialog]:[]},setTimeout:fn=>fn()})}];
  }}}};vm.runInNewContext(sessionCode,ctx);
  const r=await ctx.EstudioInstagramSession.ensure(1,'segunda');assert.equal(r.username,'segunda');assert.equal(clicked,1);assert.equal(reads,2);
  await ctx.EstudioInstagramSession.ensure(1,'segunda');assert.equal(clicked,1);
});
test('clonagem imediata passa aparelho e limpeza para cada destino explicitamente',async()=>{
  const contas=[1,2].map(n=>({integracao:'i'+n,conta:'c'+n,usuario:'destino'+n,rede:'instagram'})),d={perfil:{usuario:'origem'},posts:[{id:'a',legenda:'Legenda',selecionado:true,midias:['a.jpg']}],abrir:async()=>new File(['foto'],'a.jpg',{type:'image/jpeg'})};
  const plano=montarPlano([d],contas,{0:['i1/c1','i2/c2']},{modo:'agora',limpar:true,aparelho:'iphone'});plano.forEach(x=>x.config={uploadDireto:false});const calls=[];
  await executarPlano(plano,async(p,o)=>{calls.push({p,o});return {id:'novo',midias:0};});
  const uploads=calls.filter(c=>c.p.includes('/midia?'));assert.equal(uploads.length,2);assert.equal(JSON.parse(decodeURIComponent(uploads[0].o.cabecalhos['x-perfil-metadados'])).aparelho,'iphone');
  const sends=calls.filter(c=>c.p.endsWith('/agendar'));assert.equal(sends.length,2);assert.deepEqual(sends[0].o.corpo,{agora:true,clonar:false});assert.equal(sends[1].o.cabecalhos['x-estudio-conta'],'c2');
  assert.match(vLotePerfil({dados:d,lote:{contas,mapa:{},modo:'agora',aparelho:'iphone'}}),/data-perfil-lote="aparelho"/);
});
test('foto e bio aguardam a conclusão real do job de cada conta',async()=>{
  const calls=[];let polls=0;
  const pedir=async(tipo,_result,p)=>{calls.push({tipo,p});if(tipo==='ESTUDIO_STORY_DIAGNOSTICAR')return {ok:true,selecionada:9};if(tipo==='ESTUDIO_MAT_START')return {ok:true,job:{id:'job'}};return {ok:true,job:{id:'job',status:++polls===1?'ativo':'concluido'}};};
  await aplicarIdentidadePerfil({username:'destino',bio:'Bio',foto:'data:image/jpeg;base64,x',ownerKey:'u/i/c'},{pedir,esperar:async()=>{}});
  assert.equal(polls,2);assert.equal(calls[1].p.config.username,'destino');assert.equal(calls[1].p.ownerKey,'u/i/c');assert.equal(calls[1].p.config.navegar,false);
});

test('troca de conta: só aceita o diálogo que é o seletor, fecha outros diálogos e rola até a conta', async () => {
  const { readFile } = await import('node:fs/promises');
  const f = await readFile(new URL('../extensao-story/instagram-session.js', import.meta.url), 'utf8');
  assert.match(f, /const ehSeletor=d=>SELETOR\.test/);                 // não usa mais "o primeiro diálogo visível"
  assert.match(f, /let dialog=dialogos\(\)\.find\(ehSeletor\)/);
  assert.match(f, /aria-label="Fechar"\],\[aria-label="Close"\]/);      // fecha Novo/Nota/notificações antes
  assert.match(f, /clicar\(row\);return \{clicked:true\}/);assert.match(f, /'pointerdown','mousedown','pointerup','mouseup'/);   // clique real, não só .click()
  assert.match(f, /clicar\(t===0\?open:/);assert.match(f, /a conta ativa continua @/);
  assert.match(f, /diálogos abertos: /);                                // erro diz o que a tela tinha
  assert.doesNotMatch(f, /let dialog=\[\.\.\.document\.querySelectorAll\('\[role="dialog"\]'\)\]\.find\(visible\)/);
});

test('achar a aba: diagnóstico mantém as abas mesmo se a troca falhar, o selo marca a aba e a ponte repassa o pedido', async () => {
  const { readFile } = await import('node:fs/promises');
  const rd = n => readFile(new URL('../extensao-story/' + n, import.meta.url), 'utf8');
  const [bg, ponte, selo, sess] = await Promise.all([rd('background.js'), rd('content-bridge.js'), rd('aba-selo.js'), rd('instagram-session.js')]);
  assert.doesNotMatch(bg, /return \{ok:false,versao:VERSAO,abas:\[\],note:e\.message\}/);   // antes: a falha da troca apagava as abas
  assert.match(bg, /erroTroca=e\.message/);assert.match(bg, /msg\.marcar===true/);
  assert.match(bg, /importScripts\("aba-selo\.js"/);
  assert.match(ponte, /marcar:event\.data\.marcar===true/);
  assert.match(selo, /estudio-selo-aba/);assert.match(selo, /pointer-events:none/);assert.doesNotMatch(selo, /innerHTML/);  // texto puro, não clicável
  assert.match(sess, /let fila=Promise\.resolve\(\)/);assert.match(sess, /Promise\.race\(\[garantir\(tabId,username\)/);
  assert.doesNotMatch(sess, /Aguarde a troca de conta em andamento/);                     // trocas em fila, não recusadas
});
test('identidade: checa a extensão antes e não espera 60 s por conta quando ela não responde', async () => {
  const { aplicarIdentidadePerfil } = await import('../public/js/profile-identity.mjs');
  const fonte = await (await import('node:fs/promises')).readFile(new URL('../public/js/profile-identity.mjs', import.meta.url), 'utf8');
  assert.match(fonte, /conferir=pedir===pedirCompanion/);assert.match(fonte, /A extensão não respondeu em 10 segundos/);assert.match(fonte, /Não encontrei nenhuma aba do Instagram/);
  const chamadas = [];const pedir = async tipo => { chamadas.push(tipo); return tipo === 'ESTUDIO_STORY_DIAGNOSTICAR' ? { ok: true, selecionada: 3, abas: [{ id: 3 }] } : { ok: true, job: { id: 'j', status: 'concluido' } }; };
  await aplicarIdentidadePerfil({ username: 'x', bio: 'b', ownerKey: 'k' }, { pedir, esperar: async () => {} });
  assert.equal(chamadas.filter(t => t === 'ESTUDIO_STORY_DIAGNOSTICAR').length, 1);       // com pedir injetado (teste) não há checagem extra
});
