import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {ZipPerfil,usuarioPerfil,urlMidiaInstagram,planejarPerfil} from '../extensao-story/profile-zip.mjs';
import {organizarPerfis,abrirEntradas} from '../public/js/profile-archive.mjs';
import {montarPlano,executarPlano,identidadesPlano} from '../public/js/profile-batch.mjs';
import {instalarImportadorPerfil,vImportarPerfil} from '../public/js/profile-import-view.mjs';
function writer(){let bytes=new Uint8Array(),pos=0;return{async write(b){const next=new Uint8Array(Math.max(bytes.length,pos+b.length));next.set(bytes);next.set(b,pos);bytes=next;pos+=b.length;},async truncate(n){bytes=bytes.slice(0,n);},async seek(n){pos=n;},async close(){},file(name='parte.zip'){return new File([bytes],name);}};}
async function parte(user,posts,files,name='parte.zip'){const w=writer(),zip=new ZipPerfil(w);for(const [path,data]of Object.entries(files))await zip.adicionar(user+'/'+path,new Blob([data]));await zip.adicionar(user+'/perfil-estudio.json',new Blob([JSON.stringify({formato:'seu-estudio-perfil',versao:1,perfil:{usuario:user,nome:user,bio:'Bio '+user,foto:''},posts})]));await zip.fechar();return w.file(name);}
test('ZIP em fluxo preserva bytes, UTF-8, legenda e carrossel em partes',async()=>{
  const common={id:'1',legenda:'Ação e café ☕',tipo:'post',midiasEsperadas:2};
  const a=await parte('ana',[{...common,midias:['posts/1_1.mp4']}],{'posts/1_1.mp4':'video1'},'a.zip'),b=await parte('ana',[{...common,midias:['posts/1_2.jpg']}],{'posts/1_2.jpg':'foto2'},'b.zip');
  const [d]=await organizarPerfis([a,b]);assert.equal(d.perfil.bio,'Bio ana');assert.equal(d.posts.length,1);assert.equal(d.posts[0].selecionado,true);assert.equal(d.posts[0].legenda,common.legenda);assert.deepEqual(d.posts[0].midias,['posts/1_1.mp4','posts/1_2.jpg']);assert.equal(await(await d.abrir('posts/1_1.mp4')).text(),'video1');
  const [incompleto]=await organizarPerfis([a]);assert.equal(incompleto.posts[0].selecionado,false);assert.equal(incompleto.posts[0].incompleto,true);
});
test('perfis diferentes com o mesmo ID mantêm arquivos isolados',async()=>{
  const p=[{id:'1',midias:['posts/1.jpg']}];const files=await Promise.all(['ana','bia'].map(u=>parte(u,p,{'posts/1.jpg':u},u+'.zip')));
  const ds=await organizarPerfis(files);assert.equal(ds.length,2);assert.equal(await(await ds[1].abrir('posts/1.jpg')).text(),'bia');await assert.rejects(organizarPerfis([files[0],files[0]]),/repetido/);
});
test('falha ou cancelamento descarta somente a entrada parcial',async()=>{
  const w=writer(),z=new ZipPerfil(w);await z.adicionar('bom.txt',new Blob(['bom']));await assert.rejects(z.adicionar('grande.txt',new Blob(['grande']),{maxBytes:2}),/tamanho/);await z.adicionar('outro.txt',new Blob(['ok']));await z.fechar();const entries=await abrirEntradas([w.file()]);assert.deepEqual(entries.map(e=>e.nome),['bom.txt','outro.txt']);assert.equal(await(await entries[1].blob()).text(),'ok');
});
test('ZIP corrompido falha antes de importar a mídia',async()=>{
  const f=await parte('ana',[{id:'1',midias:['posts/a.mp4']}],{'posts/a.mp4':'conteudo'}),bytes=new Uint8Array(await f.arrayBuffer());bytes[30+new TextEncoder().encode('ana/posts/a.mp4').length]^=1;
  const [d]=await organizarPerfis([new File([bytes],'teste.zip')]);await assert.rejects(d.abrir('posts/a.mp4'),/corrompida/);
});
test('perfis e URLs rejeitam publicações, hosts falsos e credenciais',()=>{
  assert.equal(usuarioPerfil('https://www.instagram.com/Ana/'),'ana');assert.throws(()=>usuarioPerfil('https://instagram.com/p/abc'),/perfil/);assert.throws(()=>urlMidiaInstagram('https://cdninstagram.com.exemplo/a.mp4'));assert.throws(()=>urlMidiaInstagram('https://user:senha@cdninstagram.com/a'));assert.equal(urlMidiaInstagram('https://scontent.cdninstagram.com/a.mp4'),'https://scontent.cdninstagram.com/a.mp4');
});
test('planejamento filtra imagens e preserva legendas sem duplicar feed e Reels',()=>{
  const p={id:'1',legenda:'legenda',midias:[{tipo:'video',url:'https://s.cdninstagram.com/a'},{tipo:'image',url:'https://s.cdninstagram.com/b'}]},r=planejarPerfil({usuario:'ana'},[p,p],{tipo:'video',foto:false});assert.equal(r.posts.length,1);assert.equal(r.posts[0].midias.length,1);assert.equal(r.posts[0].legenda,'legenda');
});
const conta=n=>({integracao:'i'+n,conta:'c'+n,rede:'instagram',usuario:'destino'+n});
const dados=()=>({perfil:{usuario:'origem'},posts:[{id:'a',tipo:'post',selecionado:true,midias:['a.jpg'],legenda:'Legenda'},{id:'b',tipo:'post',selecionado:true,midias:['b.jpg'],legenda:'Outra'}],abrir:async nome=>new File(['fake'],nome,{type:'image/jpeg'})});
test('distribui em cinco contas com calendários independentes e espaçamento estável',()=>{
  const contas=Array.from({length:5},(_,i)=>conta(i));const plano=montarPlano([dados()],contas,{0:contas.map(c=>c.integracao+'/'+c.conta)},{modo:'agendar',inicio:'2027-01-02T10:00',intervalo:1440});assert.equal(plano.length,10);assert.equal(plano[0].quando,'2027-01-02T10:00');assert.equal(plano[1].quando,'2027-01-03T10:00');assert.equal(plano[2].quando,plano[0].quando);
  assert.throws(()=>montarPlano([dados()],contas,{0:['externo/conta']}),/indisponível/);assert.throws(()=>montarPlano([dados()],contas,{}),/Selecione/);
});
test('confirmação cria, envia e agenda com escopo explícito e sem clonagem adicional',async()=>{
  const d=dados();d.posts.length=1;const p=montarPlano([d],[conta(1)],{0:['i1/c1']},{modo:'agendar',inicio:'2027-01-02T10:00',intervalo:60});p[0].config={uploadDireto:false,fuso:'America/Sao_Paulo'};const calls=[];
  const api=async(path,o)=>{calls.push({path,o});return path.endsWith('/rascunho')?{id:'novo',midias:0}:{};};
  const resultados=await executarPlano(p,api);assert.equal(resultados.length,1);assert.deepEqual(calls.map(c=>c.path),['importacao-perfil/rascunho','importacao-perfil/novo/midia?indice=0','importacao-perfil/novo/finalizar','itens/novo/agendar']);assert.ok(calls.every(c=>c.o.cabecalhos['x-estudio-conta']==='c1'));assert.deepEqual(calls.at(-1).o.corpo,{quando:'2027-01-02T10:00',agora:false,clonar:false});
});
test('duplicados não são reenviados nem reagendados e agendamento incerto interrompe lote',async()=>{
  const p=montarPlano([dados()],[conta(1)],{0:['i1/c1']},{modo:'agendar',inicio:'2027-01-02T10:00'});p.forEach(x=>x.config={uploadDireto:false});const calls=[];await executarPlano(p,async(path)=>{calls.push(path);return{duplicado:true};});assert.deepEqual(calls,['importacao-perfil/rascunho','importacao-perfil/rascunho']);
  calls.length=0;const result=await executarPlano(p,async path=>{calls.push(path);if(path.endsWith('/agendar'))throw Error('Conexão perdida');return{id:'x',midias:0};});assert.equal(result.length,1);assert.match(result[0],/Confira o status/);assert.equal(calls.filter(p=>p.endsWith('/rascunho')).length,1);
});
async function transport(result,{mudou=false}={}){
  const calls=[],saved={storyDeviceId:'fake'},chrome={runtime:{id:'test'},cookies:{get:async({name})=>({value:{sessionid:'test-secret',ds_user_id:mudou&&calls.length?'999':'123',csrftoken:'csrf'}[name]})},storage:{local:{get:async()=>saved}},declarativeNetRequest:{updateSessionRules:async()=>{}}};
  const ctx={chrome,crypto:webcrypto,URL,URLSearchParams,AbortSignal,btoa,fetch:async(url,options)=>{calls.push({url,options});return{ok:true,json:async()=>result};}};vm.runInNewContext(await readFile(new URL('../extensao-story/story-transport.js',import.meta.url),'utf8'),ctx);return{calls,read:d=>ctx.EstudioStoryTransport.profileArchiveRead({username:'ana',userId:'456',...d})};
}
test('captura lê metadados, pagina e escolhe a maior resolução sem publicar',async()=>{
  const t=await transport({items:[{pk:1,caption:{text:'Texto'},video_versions:[{url:'menor',width:10,height:10},{url:'maior',width:100,height:100}]}],more_available:true,next_max_id:'proxima'});const r=await t.read({section:'feed',cursor:'anterior',actor:'123'});assert.equal(r.posts[0].midias[0].url,'maior');assert.equal(r.cursor,'proxima');assert.match(t.calls[0].url,/max_id=anterior/);assert.equal(t.calls[0].options.method,'GET');assert.ok(!JSON.stringify(r).includes('test-secret'));
});
test('troca de conta e paginação incompleta são reportadas',async()=>{
  const t=await transport({items:[]});await assert.rejects(t.read({section:'feed',actor:'outra'}),/mudou/);assert.equal(t.calls.length,0);
  const u=await transport({user:{username:'ana',pk:456}},{mudou:true});await assert.rejects(u.read({section:'profile'}),/mudou/);
  const v=await transport({items:[],more_available:true});await assert.rejects(v.read({section:'feed'}),/continuação/);
});
test('bio e foto exigem origem única por destino, mas posts permitem várias origens',()=>{
  const a=dados(),b=dados();b.perfil.usuario='outra';const p=montarPlano([a,b],[conta(1)],{0:['i1/c1'],1:['i1/c1']});assert.equal(p.length,4);assert.throws(()=>identidadesPlano(p),/Mais de uma origem/);assert.equal(identidadesPlano(p.slice(0,2)).length,1);
});
test('leitura do ZIP usa slices em vez de carregar o acervo inteiro na memória',async()=>{
  const f=await parte('ana',[{id:'1',midias:['posts/a.jpg']}],{'posts/a.jpg':'foto'});f.arrayBuffer=()=>{throw Error('Não leia o ZIP inteiro');};const [d]=await organizarPerfis([f]);assert.equal(await(await d.abrir('posts/a.jpg')).text(),'foto');
});

test('Iniciar clonagem valida e envia no primeiro clique, sem exigir revisão anterior',async t=>{
  const saved={document:globalThis.document,IntersectionObserver:globalThis.IntersectionObserver,MutationObserver:globalThis.MutationObserver};t.after(()=>Object.assign(globalThis,saved));
  const events={},calls=[];globalThis.document={body:{},addEventListener:(tipo,fn)=>(events[tipo]||=[]).push(fn),querySelector:()=>null,querySelectorAll:()=>[{value:'i1/c1'}]};
  globalThis.IntersectionObserver=class{observe(){}};globalThis.MutationObserver=class{observe(){}};
  let html='';instalarImportadorPerfil(()=>({usuario:'ui-start',integracao:'i',conta:'c',rede:'instagram'}),()=>html=vImportarPerfil(),async(p,o={})=>{calls.push({p,o});if(p==='clonador')return{contas:[conta(1)]};if(p==='estado')return{fuso:'America/Sao_Paulo',uploadDireto:false};return{id:'novo',midias:0};});
  const fire=async(tipo,target)=>{for(const fn of events[tipo]||[])await fn({target});};
  await fire('change',{files:[await parte('ana',[{id:'1',legenda:'Legenda',midias:['posts/a.jpg']}],{'posts/a.jpg':'foto'})],matches:s=>s.includes('data-perfil-zip')});
  await fire('change',{dataset:{perfilDestino:'0'},matches:s=>s.startsWith('[data-perfil-lote],[data-perfil-destino],[data-perfil-legendas]')});
  assert.match(html,/Iniciar sequência de publicação/);assert.equal(calls.filter(c=>c.o.metodo==='POST').length,0);
  await fire('click',{closest:()=>({dataset:{perfilAcao:'iniciarLote'}})});
  assert.equal(calls.filter(c=>c.p.endsWith('/agendar')).length,1);assert.deepEqual(calls.at(-1).o.corpo,{agora:true,clonar:false});
});
test('tela aceita change no seletor, revisa sem escrever e invalida calendário alterado',async t=>{
  const saved={document:globalThis.document,IntersectionObserver:globalThis.IntersectionObserver,MutationObserver:globalThis.MutationObserver};
  t.after(()=>Object.assign(globalThis,saved));
  const eventos={},calls=[],status={textContent:''};let html='';
  globalThis.document={body:{},addEventListener:(tipo,fn)=>(eventos[tipo]||=[]).push(fn),querySelector:s=>s==='.perfil-import-status'?status:null,querySelectorAll:s=>s.includes(':checked')?[{value:'i1/c1'}]:[]};
  globalThis.IntersectionObserver=class{observe(){}};globalThis.MutationObserver=class{observe(){}};
  const render=()=>html=vImportarPerfil();instalarImportadorPerfil(()=>({usuario:'ui-test',integracao:'i',conta:'c',rede:'instagram'}),render,async(p,o={})=>{calls.push({p,o});if(p==='clonador')return{contas:[conta(1)]};if(p==='estado')return{fuso:'America/Sao_Paulo',agora:'2026-01-01T10:00'};return{id:'novo',midias:0};});
  const fire=async(tipo,target)=>{for(const fn of eventos[tipo]||[])await fn({target});};
  const click=async acao=>fire('click',{closest:()=>({dataset:{perfilAcao:acao}})});
  const file=await parte('ana',[{id:'1',midias:['posts/a.jpg']}],{'posts/a.jpg':'foto'});
  await fire('change',{files:[file],matches:s=>s.includes('data-perfil-zip')});await click('destinos');
  await fire('change',{dataset:{perfilDestino:'0'},matches:s=>s.startsWith('[data-perfil-lote],[data-perfil-destino],[data-perfil-legendas]')});
  const change=(name,value)=>fire('change',{dataset:{perfilLote:name},value,type:'select-one',matches:s=>s.startsWith('[data-perfil-lote],[data-perfil-destino],[data-perfil-legendas]')});
  await change('modo','agendar');await change('inicio','2027-01-02T10:00');await click('revisarLote');
  assert.match(html,/Confirmar programação/);assert.match(html,/2027-01-02 10:00/);assert.equal(calls.filter(c=>c.o.metodo==='POST').length,0);
  await change('intervalo','60');await click('confirmarLote');assert.match(html,/Revise a clonagem novamente/);assert.equal(calls.filter(c=>c.o.metodo==='POST').length,0);
  await click('revisarLote');await click('confirmarLote');assert.equal(calls.filter(c=>c.p.endsWith('/agendar')).length,1);
});

async function transporteFeed(web){
  const chamadas=[],chrome={runtime:{id:'test'},cookies:{get:async({name})=>({value:{sessionid:'test-secret',ds_user_id:'123',csrftoken:'csrf'}[name]})},storage:{local:{get:async()=>({storyDeviceId:'fake'})}},declarativeNetRequest:{updateSessionRules:async()=>{}}};
  const ctx={chrome,crypto:webcrypto,URL,URLSearchParams,AbortSignal,btoa,EstudioInstagramSession:{read:async(p,o)=>{chamadas.push(p);return web(p,o);}},fetch:async()=>{throw Error('signal timed out');}};
  vm.runInNewContext(await readFile(new URL('../extensao-story/story-transport.js',import.meta.url),'utf8'),ctx);
  return {chamadas,read:()=>ctx.EstudioStoryTransport.profileArchiveRead({username:'ana',userId:'456',section:'feed',cursor:'c1',actor:'123'})};
}
test('Feed usa a leitura pela aba do Instagram quando a rota direta não responde',async()=>{
  const t=await transporteFeed(async()=>({items:[{pk:'7',image_versions2:{candidates:[{url:'foto',width:10,height:10}]}}],more_available:false}));
  const r=await t.read();assert.equal(r.posts[0].midias[0].url,'foto');assert.match(t.chamadas[0],/^\/api\/v1\/feed\/user\/456\/\?count=50&max_id=c1$/);
});
test('quando os dois caminhos do Feed falham, o motivo dos dois aparece',async()=>{
  const t=await transporteFeed(async()=>{throw Error('Abra o Instagram neste Chrome.');});
  await assert.rejects(t.read(),/Feed.*signal timed out.*Abra o Instagram/);
});
