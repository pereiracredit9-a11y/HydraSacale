import test from 'node:test';
import assert from 'node:assert/strict';
import {criarCacheCaptura} from '../extensao-story/profile-capture-cache.mjs';
import {selecionarCaptura,planejarPerfil} from '../extensao-story/profile-zip.mjs';
import {baixarMidiaPerfil} from '../extensao-story/profile-media-download.mjs';
const f={usuario:'origem',id:'123'},post=n=>({id:String(n),data:n,legenda:'Legenda '+n,midias:[{tipo:'image',url:'https://s.cdninstagram.com/'+n+'.jpg'}]});

test('gerar dez Reels lê só as páginas necessárias e baixar todos retoma a continuação',async()=>{
  const calls=[],cache=criarCacheCaptura({ator:()=>1,esperar:async()=>{},pedir:async d=>{calls.push(d);const start=d.cursor?Number(d.cursor):0;return {posts:Array.from({length:5},(_,i)=>({...post(start+i),reel:d.section==='reels'})),more:start<15,cursor:String(start+5)};}});
  const r=await cache.listar(f,{reutilizar:true,limite:10,tipo:'reels'});assert.equal(calls.length,2);assert.ok(calls.every(c=>c.section==='reels'));assert.equal(r.posts.length,10);assert.deepEqual(r.avisos,[]);
  await cache.listar(f,{reutilizar:true,limite:10,tipo:'reels'});assert.equal(calls.length,2);
  const all=await cache.listar(f,{reutilizar:true,tipo:'reels'});assert.equal(calls.length,4);assert.equal(calls[2].cursor,'10');assert.equal(all.posts.length,20);
});
test('contar e depois gerar ZIP reutiliza a lista sem chamar o Instagram novamente',async()=>{
  const calls=[],cache=criarCacheCaptura({ator:()=>1,pedir:async d=>{calls.push(d);return {posts:[post(d.section==='feed'?1:2)],more:false};},esperar:async()=>{}});
  assert.equal((await cache.listar(f)).posts.length,2);assert.equal(calls.length,2);
  assert.equal((await cache.listar(f,{reutilizar:true})).posts.length,2);assert.equal(calls.length,2);
});

test('Gerar ZIP tenta de novo a seção com erro e preserva o feed já contado',async()=>{
  const calls=[];let falha=true;const cache=criarCacheCaptura({ator:()=>1,esperar:async()=>{},pedir:async d=>{calls.push(d.section);if(d.section==='reels'&&falha)throw Error('A rota web foi redirecionada.');return {posts:[{...post(d.section==='feed'?1:2),reel:d.section==='reels'}],more:false};}});
  const antes=await cache.listar(f);assert.equal(antes.posts.length,1);assert.match(antes.avisos.join(' '),/redirecionada/);
  falha=false;const depois=await cache.listar(f,{reutilizar:true});assert.deepEqual(calls,['feed','reels','reels','reels','reels','reels']); // 1 tentativa + 3 repetições na primeira busca, depois a nova busca
  assert.equal(depois.posts.length,2);assert.equal(depois.parcial,false);assert.deepEqual(depois.avisos,[]);
});
test('parar preserva os posts e continuar retoma no cursor exato, inclusive após reabrir',async()=>{
  let stop=false;const calls=[],saved=new Map();
  const config={ator:()=>1,parou:()=>stop,guardar:async(k,v)=>saved.set(k,structuredClone(v)),carregar:async k=>saved.get(k),esperar:async()=>{},pedir:async d=>{calls.push(d);if(!d.cursor&&d.section==='feed'){stop=true;return {posts:[post(1)],more:true,cursor:'pagina2'};}return {posts:[post(2)],more:false};}};
  const cache=criarCacheCaptura(config),parcial=await cache.listar(f);assert.equal(parcial.posts.length,1);assert.equal(parcial.parcial,true);
  stop=false;const novo=criarCacheCaptura(config);
  const completo=await novo.listar(f,{reutilizar:true});assert.equal(completo.posts.length,2);assert.equal(calls[1].cursor,'pagina2');assert.equal(calls[2].section,'reels');assert.equal(completo.parcial,false);
});

test('todos os vídeos percorre feed e Reels até o fim, acima de 60, sem duplicar',async()=>{
  const calls=[],video=n=>({...post(n),midias:[{tipo:'video',url:'https://s.cdninstagram.com/'+n+'.mp4'}]});
  const cache=criarCacheCaptura({ator:()=>1,esperar:async()=>{},pedir:async d=>{
    calls.push(d);const start=Number(d.cursor)||0,end=Math.min(start+20,d.section==='feed'?80:137);
    return{posts:Array.from({length:end-start},(_,i)=>d.section==='feed'&&i%2?post(start+i):{...video(start+i),reel:d.section==='reels'}),more:end<(d.section==='feed'?80:137),cursor:String(end)};
  }});
  const r=await cache.listar(f,{tipo:'video',reutilizar:true});
  assert.equal(calls.filter(c=>c.section==='feed').length,4);assert.equal(calls.filter(c=>c.section==='reels').length,7);
  assert.equal(selecionarCaptura(r.posts,{tipo:'video'}).length,137);assert.equal(r.parcial,false);assert.deepEqual(r.avisos,[]);
  const again=await cache.listar(f,{tipo:'video',reutilizar:true});assert.equal(calls.length,11);assert.equal(again.posts.length,137);
});

test('aumentar a quantidade continua o cache e Reels completos não encerram a busca dos vídeos do feed',async()=>{
  const calls=[],cache=criarCacheCaptura({ator:()=>1,esperar:async()=>{},pedir:async d=>{
    calls.push(d);const start=Number(d.cursor)||0;
    return{posts:Array.from({length:5},(_,i)=>({...post((d.section==='feed'?100:0)+start+i),reel:d.section==='reels',midias:[{tipo:'video',url:'https://s.cdninstagram.com/v.mp4'}]})),more:start<20,cursor:String(start+5)};
  }});
  await cache.listar(f,{tipo:'reels',limite:10,reutilizar:true});assert.equal(calls.length,2);
  const larger=await cache.listar(f,{tipo:'reels',limite:20,reutilizar:true});assert.equal(calls.length,4);assert.equal(larger.posts.length,20);
  const reels=await cache.listar(f,{tipo:'reels',reutilizar:true});assert.equal(reels.parcial,false);assert.deepEqual(reels.avisos,[]);assert.equal(calls.length,5);
  const videos=await cache.listar(f,{tipo:'video',reutilizar:true});assert.equal(calls.length,10);assert.equal(videos.posts.length,50);assert.equal(videos.parcial,false);
});

test('paginação repetida preserva a lista e informa captura incompleta',async()=>{
  const cache=criarCacheCaptura({ator:()=>1,esperar:async()=>{},pedir:async()=>({posts:[{...post(1),reel:true}],more:true,cursor:'mesma'})});
  const r=await cache.listar(f,{tipo:'reels'});assert.equal(r.posts.length,1);assert.equal(r.parcial,true);assert.match(r.avisos.join(' '),/repetiu/);
});
test('sessões diferentes não compartilham a contagem',async()=>{
  let ator='1',calls=0;const cache=criarCacheCaptura({ator:()=>ator,pedir:async()=>{calls++;return {posts:[post(1)],more:false};}});
  await cache.listar(f);ator='2';await cache.listar(f,{reutilizar:true});assert.equal(calls,4);
});
test('10 limita fotos e vídeos juntos; Reels e legendas ficam na pasta própria',()=>{
  const posts=Array.from({length:30},(_,i)=>({...post(i+1),reel:i%2===0,midias:[{tipo:i%2?'image':'video',url:'https://s.cdninstagram.com/'+i+(i%2?'.jpg':'.mp4')}]}));
  assert.equal(selecionarCaptura(posts,{limite:10}).length,10);
  assert.equal(selecionarCaptura(posts,{tipo:'image',limite:10}).length,10);
  const reels=selecionarCaptura(posts,{tipo:'reels',limite:10});assert.equal(reels.length,10);assert.ok(reels.every(p=>p.reel));
  const plano=planejarPerfil(f,reels,{tipo:'reels'});assert.equal(plano.posts.length,10);assert.ok(plano.posts.every(p=>p.midias[0].nome.startsWith('reels/')&&p.legenda));
  assert.equal(selecionarCaptura(posts).length,30);
});
test('CDN permite redirecionamentos sem enviar cookies nem referência externa',async()=>{
  let options;const r=await baixarMidiaPerfil('https://s.cdninstagram.com/reel.mp4',{tipo:'video',fetcher:async(u,o)=>{options=o;return {ok:true,url:'https://s.fbcdn.net/reel.mp4',headers:new Headers({'content-type':'video/mp4'})};}});
  assert.equal(r.ok,true);assert.equal(options.redirect,'follow');assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');
});
test('falha de rede ou endereço expirado permite renovar, mas uma capa não passa como vídeo',async()=>{
  await assert.rejects(baixarMidiaPerfil('https://s.cdninstagram.com/v.mp4',{fetcher:async()=>{throw TypeError('Failed to fetch');}}),e=>e.renovar===true);
  await assert.rejects(baixarMidiaPerfil('https://s.cdninstagram.com/v.mp4',{fetcher:async()=>({ok:false,status:403})}),e=>e.renovar===true);
  await assert.rejects(baixarMidiaPerfil('https://s.cdninstagram.com/v.mp4',{tipo:'video',fetcher:async()=>({ok:true,headers:new Headers({'content-type':'image/jpeg'})})}),/capa/);
});

test('a nova tentativa mostra o motivo informado',async()=>{const avisos=[];let n=0;
  const cache=criarCacheCaptura({ator:()=>1,esperar:async()=>{},progresso:m=>avisos.push(m),pedir:async()=>{if(n++<1)throw Error('Instagram (429): aguarde');return {posts:[],more:false};}});
  await cache.listar(f,{tipo:'image'});assert.ok(avisos.some(a=>/tentando de novo \(1 de 3\).*429/.test(a)),avisos.join('|'));});
