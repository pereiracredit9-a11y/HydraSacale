import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {planejarPerfil} from '../extensao-story/profile-zip.mjs';
const transport=await readFile(new URL('../extensao-story/story-transport.js',import.meta.url),'utf8');
const session=await readFile(new URL('../extensao-story/instagram-session.js',import.meta.url),'utf8');
const pageCode=await readFile(new URL('../extensao-story/instagram-reels-page.js',import.meta.url),'utf8');
function setup(read,fetcher){const ctx={URL,URLSearchParams,AbortSignal,btoa,crypto:webcrypto,fetch:fetcher,chrome:{runtime:{id:'ext'},cookies:{get:async({name})=>({value:name==='ds_user_id'?'123':'fixture'})},storage:{local:{get:async()=>({storyDeviceId:'fixture'})}},declarativeNetRequest:{updateSessionRules:async()=>{}}},EstudioInstagramSession:{read}};vm.runInNewContext(transport,ctx);return ctx.EstudioStoryTransport;}
const params={username:'origem',userId:'77',section:'reels',actor:'123',cursor:'pagina2'};
test('redirecionamento relatado pelo usuário tenta a conexão autenticada alternativa e mantém legenda e cursor',async()=>{
  let request;const t=setup(async()=>{throw Error('O Instagram redirecionou a leitura para outra página. Abra o Instagram e confira o login.');},async(url,o)=>{request={url,o};return {ok:true,json:async()=>({items:[{pk:'99',media_type:2,caption:{text:'Legenda preservada'},video_versions:[{url:'https://s.cdninstagram.com/reel.mp4'}]}],more_available:true,next_max_id:'pagina3'})};});
  const r=await t.profileArchiveRead(params);assert.equal(request.url,'https://i.instagram.com/api/v1/clips/user/');assert.equal(request.o.method,'POST');const body=JSON.parse(request.o.body.get('signed_body').slice(10));assert.equal(body.max_id,'pagina2');assert.equal(body.target_user_id,'77');assert.equal(r.posts[0].legenda,'Legenda preservada');assert.equal(r.posts[0].midias[0].tipo,'video');assert.equal(r.cursor,'pagina3');assert.ok(!JSON.stringify(r).includes('Bearer'));
});
test('checkpoint confirmado e troca de conta interrompem sem tentar outra conexão',async()=>{
  for(const codigo of ['IG_CHECKPOINT','IG_ACTOR_CHANGED']){let fetched=false;const t=setup(async()=>{throw Object.assign(Error('Interrompido'),{codigo});},async()=>{fetched=true;});await assert.rejects(t.profileArchiveRead(params),e=>e.codigo===codigo);assert.equal(fetched,false);}
});
test('resposta web sem lista não vira zero Reels: tenta conexão alternativa',async()=>{
  let fetched=false;const t=setup(async()=>({status:'ok'}),async()=>{fetched=true;return {ok:true,json:async()=>({items:[],more_available:false})};});const r=await t.profileArchiveRead(params);assert.equal(fetched,true);assert.equal(r.posts.length,0);
});
test('página do perfil é usada antes da conexão alternativa recusada',async()=>{
  // O mesmo objeto global usado pelo transporte recebe a leitura da página.
  const ctx={URL,URLSearchParams,AbortSignal,btoa,crypto:webcrypto,chrome:{runtime:{id:'ext'},cookies:{get:async({name})=>({value:name==='ds_user_id'?'123':'fixture'})},storage:{local:{get:async()=>({storyDeviceId:'fixture'})}},declarativeNetRequest:{updateSessionRules:async()=>{}}},EstudioInstagramSession:{read:async()=>{throw Error('Redirecionado');},readReelsPage:async()=>({items:[{pk:'99',media_type:2,caption:{text:'Da página'},video_versions:[{url:'https://s.cdninstagram.com/r.mp4'}]}],paging_info:{more_available:true,max_id:'web:1'}})}};
  vm.runInNewContext(transport,ctx);const r=await ctx.EstudioStoryTransport.profileArchiveRead(params);assert.equal(r.posts[0].legenda,'Da página');assert.equal(r.cursor,'web:1');
});
test('grade conta Reels sem URL, preserva código/legenda e planeja arquivos na pasta reels',async()=>{
  const parser={URL};vm.runInNewContext(pageCode,parser);const raw={pk:'99',code:'Df20txPp0j1',media_type:2,user:{pk:'77'},caption:{text:'Legenda da grade'}};
  const data=parser.EstudioReelsExtrair({edges:[{node:raw}],page_info:{has_next_page:true}},'origem','77');assert.equal(data.items.length,1);assert.equal(data.items[0].pendente,true);assert.equal(data.more,true);
  const ctx={URL,URLSearchParams,AbortSignal,btoa,crypto:webcrypto,chrome:{runtime:{id:'ext'},cookies:{get:async({name})=>({value:name==='ds_user_id'?'123':'fixture'})},storage:{local:{get:async()=>({storyDeviceId:'fixture'})}},declarativeNetRequest:{updateSessionRules:async()=>{}}},EstudioInstagramSession:{readReelsPage:async()=>({items:data.items,_pagina:true,paging_info:{more_available:true,max_id:'web:1'}})}};vm.runInNewContext(transport,ctx);
  const r=await ctx.EstudioStoryTransport.profileArchiveRead({...params,cursor:'web:0'});assert.equal(r.posts[0].midias[0].pendente,true);assert.equal(r.posts[0].legenda,'Legenda da grade');
  const p=planejarPerfil({usuario:'origem'},r.posts,{tipo:'reels',foto:false});assert.equal(p.posts[0].codigo,'Df20txPp0j1');assert.equal(p.posts[0].midias[0].nome,'reels/99_1.mp4');assert.equal(p.posts[0].midias[0].url,null);
});
test('arquivo completo usa o ID exato sem arredondar números grandes e preserva o MP4',async()=>{
  const exact='4032642360027859189',ctx={URL,URLSearchParams,AbortSignal,btoa,crypto:webcrypto,chrome:{runtime:{id:'ext'},cookies:{get:async({name})=>({value:name==='ds_user_id'?'123':'fixture'})},storage:{local:{get:async()=>({storyDeviceId:'fixture'})}},declarativeNetRequest:{updateSessionRules:async()=>{}}},EstudioInstagramSession:{read:async path=>{assert.match(path,new RegExp(exact));return {items:[{pk:Number(exact),id:exact+'_77',user:{pk:'77'},media_type:2,product_type:'clips',caption:{text:'Legenda exata'},video_versions:[{url:'https://s.cdninstagram.com/video.mp4'}]}]};},readReelFile:async()=>{throw Error('Não deve abrir outra página se o arquivo já foi obtido');}}};vm.runInNewContext(transport,ctx);
  const r=await ctx.EstudioStoryTransport.profileArchiveRead({...params,section:'media',mediaId:exact,codigo:'Df20txPp0j1'});assert.equal(r.posts[0].id,exact);assert.equal(r.posts[0].midias[0].url,'https://s.cdninstagram.com/video.mp4');assert.equal(r.posts[0].legenda,'Legenda exata');
});
test('carregamento usa janela reservada sem foco e não ativa a aba do usuário',async()=>{
  const calls=[],saved={},media={pk:'99',user:{pk:'77'},code:'Reel_99',video_versions:[{url:'https://s.cdninstagram.com/r.mp4'}]},ctx={setTimeout:fn=>fn(),console,chrome:{windows:{create:async o=>{calls.push({op:'window',...o});return {id:2,tabs:[{id:3,windowId:2,url:o.url}]};}},tabs:{update:async(id,o)=>calls.push({op:'update',...o}),query:async()=>[],remove:async()=>{}},storage:{session:{get:async k=>({[k]:saved[k]}),set:async v=>Object.assign(saved,v),remove:async()=>{}}},scripting:{unregisterContentScripts:async()=>{},registerContentScripts:async()=>{},executeScript:async()=>[{result:{items:[media],more:true}}]}}};vm.runInNewContext(session,ctx);
  const r=await ctx.EstudioInstagramSession.readReelsPage({username:'origem',userId:'77',actor:'123'});assert.equal(r.items.length,1);assert.equal(calls[0].focused,false);assert.ok(!calls.some(c=>c.active===true));
});
test('extrai somente Reels do perfil solicitado, sem dados de autenticação ou recomendações',()=>{
  const ctx={URL};vm.runInNewContext(pageCode,ctx);
  const media=(id,owner,url)=>({pk:id,user:{username:owner,pk:'77'},video_versions:[{url}],caption:{text:'Legenda '+id},taken_at:123});
  const payload={data:{connection:{edges:[{node:{media:media('99','origem','https://s.cdninstagram.com/reel.mp4')}},{node:{media:media('100','outro','https://s.cdninstagram.com/outro.mp4')}},{node:{media:media('101','origem','https://externo.test/video.mp4')}}],page_info:{has_next_page:true}}},auth:{token:'nao-retornar'}};
  const r=ctx.EstudioReelsExtrair(payload,'origem');assert.equal(r.items.length,1);assert.equal(r.items[0].caption.text,'Legenda 99');assert.equal(r.more,true);assert.ok(!JSON.stringify(r).includes('nao-retornar'));
});
test('classifica redirecionamento sem afirmar sessão expirada e reconhece checkpoint real',async()=>{
  async function read(url){const ctx={URL,URLSearchParams,AbortSignal,chrome:{tabs:{query:async()=>[{id:1,active:true}]},scripting:{executeScript:async({func,args})=>[{result:await vm.runInNewContext('('+func.toString()+')(...args)',{args,URL,URLSearchParams,AbortSignal,document:{cookie:'ds_user_id=123; csrftoken=fixture'},sessionStorage:{getItem:()=>null},fetch:async()=>({redirected:true,url,ok:true})})}]}}};vm.runInNewContext(session,ctx);return ctx.EstudioInstagramSession.read('/api/v1/clips/user/',{actor:'123'});}
  await assert.rejects(read('https://www.instagram.com/origem/reels/'),e=>e.codigo==='IG_WEB_REDIRECT'&&!/expirada|checkpoint/.test(e.message));
  await assert.rejects(read('https://www.instagram.com/challenge/'),e=>e.codigo==='IG_CHECKPOINT');
});
