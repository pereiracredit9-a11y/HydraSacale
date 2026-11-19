import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
const transport=await readFile(new URL('../extensao-story/story-transport.js',import.meta.url),'utf8');
const session=await readFile(new URL('../extensao-story/instagram-session.js',import.meta.url),'utf8');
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
test('classifica redirecionamento sem afirmar sessão expirada e reconhece checkpoint real',async()=>{
  async function read(url){const ctx={URL,URLSearchParams,AbortSignal,chrome:{tabs:{query:async()=>[{id:1,active:true}]},scripting:{executeScript:async({func,args})=>[{result:await vm.runInNewContext('('+func.toString()+')(...args)',{args,URL,URLSearchParams,AbortSignal,document:{cookie:'ds_user_id=123; csrftoken=fixture'},sessionStorage:{getItem:()=>null},fetch:async()=>({redirected:true,url,ok:true})})}]}}};vm.runInNewContext(session,ctx);return ctx.EstudioInstagramSession.read('/api/v1/clips/user/',{actor:'123'});}
  await assert.rejects(read('https://www.instagram.com/origem/reels/'),e=>e.codigo==='IG_WEB_REDIRECT'&&!/expirada|checkpoint/.test(e.message));
  await assert.rejects(read('https://www.instagram.com/challenge/'),e=>e.codigo==='IG_CHECKPOINT');
});
