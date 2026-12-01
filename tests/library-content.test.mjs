import test from 'node:test';import assert from 'node:assert/strict';import {horariosRotina,importarBiblioteca,validarConteudo,erroDeEnvio} from '../public/js/library-model.mjs';import {ContentLibrary} from '../lib/content-library.mjs';
import {categoriaDe,selecionarCategoria,organizarPosts,ritmo} from '../public/js/library-plans.mjs';
import {zipArquivos} from '../lib/zip.mjs';
const r={data:'2026-12-07',hora:'08:00',quantidade:12,intervalo:60,dias:[0,1,2,3,4,5,6]};
test('12 posts horários por dia; décimo terceiro começa no dia seguinte',()=>{const h=horariosRotina(25,r);assert.equal(h[0],'2026-12-07T08:00');assert.equal(h[11],'2026-12-07T19:00');assert.equal(h[12],'2026-12-08T08:00');assert.equal(h[24],'2026-12-09T08:00');});
test('dias, intervalo e início são livres e não atravessam o dia',()=>{assert.deepEqual(horariosRotina(3,{...r,quantidade:2,intervalo:90,dias:[1]}),['2026-12-07T08:00','2026-12-07T09:30','2026-12-14T08:00']);assert.throws(()=>horariosRotina(1,{...r,hora:'20:00'}),/ultrapassam/);assert.throws(()=>horariosRotina(1,{...r,dias:[]}),/dia da semana/);assert.throws(()=>horariosRotina(1,{...r,data:'2026-02-30'}),/Data inválida/);});
test('importa pasta com legendas unicode e carrossel ordenado',async()=>{const file=(name,text)=>new File([text],name);const d=await importarBiblioteca([file('post_1.jpg','jpg'),file('post_2.jpg','jpg2'),file('post.txt','Café ☕')]);assert.equal(d.posts.length,1);assert.equal(d.posts[0].legenda,'Café ☕');assert.deepEqual(d.posts[0].midias,['post_1.jpg','post_2.jpg']);assert.equal((await d.abrir('post_1.jpg')).type,'image/jpeg');});
test('importa manifesto e rejeita mídia faltante',async()=>{const f=(n,t)=>new File([t],n);const files=[f('posts.json',JSON.stringify([{legenda:'Olá',midias:['a.jpg','b.mp4']}])),f('a.jpg','a'),f('b.mp4','b')];const d=await importarBiblioteca(files);assert.equal(d.posts[0].midias.length,2);await assert.rejects(importarBiblioteca(files.slice(0,2)),/ausentes/);assert.throws(()=>validarConteudo([{id:'x',midias:['a'],legenda:'a'.repeat(2201)}]),/2.200/);});
function fixture(){const storage=new Map(),objects=[];const w={ler:async(t,u,d)=>structuredClone(storage.get(t+'/'+u)||d),salvar:async(t,u,d)=>storage.set(t+'/'+u,structuredClone(d))};const bucket={createSignedUploadUrl:async path=>({data:{signedUrl:'https://upload/'+path}}),list:async dir=>({data:objects.filter(o=>o.path.startsWith(dir+'/')).map(o=>({id:'object',name:o.path.split('/').pop(),metadata:{size:o.bytes}}))}),createSignedUrls:async paths=>({data:paths.map(path=>({path,signedUrl:'https://private/'+path}))})};const db={storage:{getBucket:async()=>({data:{}}),from:()=>bucket}};return {lib:new ContentLibrary(w,db),objects};}
test('acervo valida propriedade, envio concluído e isolamento por usuário',async()=>{const {lib,objects}=fixture(),owner='alice',collection='collection';const m={nome:'a.jpg',bytes:4,tipo:'image/jpeg'},ticket=await lib.upload(owner,{...m,colecao:collection}),post={id:'post-1',legenda:'Olá',midias:[{...m,path:ticket.path}]};await assert.rejects(lib.salvar(owner,{id:collection,posts:[post]}),/não foi concluído/);objects.push({path:ticket.path,bytes:4});await lib.salvar(owner,{id:collection,nome:'Acervo',posts:[post]});assert.equal((await lib.listar(owner)).colecoes.length,1);assert.equal((await lib.listar('bob')).colecoes.length,0);await assert.rejects(lib.detalhe('bob',collection),/não encontrada/);await assert.rejects(lib.salvar('bob',{id:collection,posts:[post]}),/não pertence/);const detail=await lib.detalhe(owner,collection);assert.match(detail.colecao.posts[0].midias[0].url,/private/);await assert.rejects(lib.salvar(owner,{id:collection,posts:[post]}),/já foi importada/);});
test('campanha persistente não é reenviada e resultado parcial não vira sucesso',async()=>{const {lib,objects}=fixture(),m={nome:'a.jpg',bytes:4,tipo:'image/jpeg'},ticket=await lib.upload('alice',{...m,colecao:'col'});objects.push({path:ticket.path,bytes:4});await lib.salvar('alice',{id:'col',posts:[{id:'p',midias:[{...m,path:ticket.path}]}]});const c={id:'campaign',colecao:'col',posts:[{id:'p',legenda:'Olá'}],rotina:r,destinos:['int/a','int/b'],status:'agendando'};await lib.campanha('alice',c);await assert.rejects(lib.campanha('alice',c),/já foi enviada/);const result=await lib.resultado('alice','campaign',{agendados:1,resultados:['confirmado','falhou']});assert.equal(result.campanha.status,'parcial');assert.equal(result.campanha.total,2);});

test('campanha aceita mais de 30 destinos e conta agendamentos repetidos do plano',async()=>{const {lib,objects}=fixture(),m={nome:'a.jpg',bytes:4,tipo:'image/jpeg'},ticket=await lib.upload('alice',{...m,colecao:'col-many'});objects.push({path:ticket.path,bytes:4});await lib.salvar('alice',{id:'col-many',posts:[{id:'p',midias:[{...m,path:ticket.path}]}]});const destinos=Array.from({length:35},(_,i)=>'int/conta'+i),c=await lib.campanha('alice',{id:'many-campaign',colecao:'col-many',posts:[{id:'p',legenda:'Foto'}],rotina:r,plano:{duracao:7,preencher:true,deslocamento:3},destinos});assert.equal(c.campanha.destinos.length,35);assert.equal(c.campanha.total,35*7*12);const done=await lib.resultado('alice','many-campaign',{agendados:0,resultados:[]}).catch(()=>null);assert.equal(done,null);});
test('pasta e modelo da conta ficam privados e são reutilizáveis',async()=>{const {lib}=fixture();const result=await lib.salvarPreferencia('alice',{destino:'int/a',config:{pasta:'Carol / principal',modelo:'Plano semanal',usarModelo:true,plano:{duracao:7,preencher:true},rotina:r,formatos:['reel','story'],personalizar:true}});assert.equal(result.padrao.plano.duracao,7);assert.equal((await lib.listar('alice')).padroes['int/a'].pasta,'Carol / principal');assert.deepEqual((await lib.listar('bob')).padroes,{});});

test('bucket é criado mesmo quando o armazenamento recusa o limite de 400 MB',async()=>{const pedidos=[];
const db={storage:{getBucket:async()=>({error:{message:'Bucket not found'}}),createBucket:async(n,o)=>{pedidos.push(o);return o.fileSizeLimit?{error:{message:'The object exceeded the maximum allowed size'}}:{data:{}};},from:()=>({createSignedUploadUrl:async path=>({data:{signedUrl:'https://upload/'+path}})})}};
const lib=new ContentLibrary({},db),r=await lib.upload('alice',{colecao:'col',nome:'a.mp4',tipo:'video/mp4',bytes:10});
assert.match(r.url,/upload/);assert.equal(pedidos.length,2);assert.equal(pedidos[1].fileSizeLimit,undefined);assert.equal(pedidos[1].public,false);assert.ok(pedidos[1].allowedMimeTypes.includes('video/mp4'));});

test('arquivo recusado pelo armazenamento explica o tamanho em português',()=>{assert.match(erroDeEnvio({name:'video.mp4',size:80*1024**2},413,''),/video.mp4.*80 MB.*Supabase/);
assert.match(erroDeEnvio({name:'v.mp4',size:60*1024**2},400,'{"message":"The object exceeded the maximum allowed size"}'),/Supabase/);
assert.match(erroDeEnvio({name:'v.mp4',size:10},500,''),/Tente importar novamente/);});

test('começar no próximo horário usa os horários fixos que ainda não passaram',()=>{const base={data:'2026-12-09',hora:'08:00',fim:'20:00',quantidade:12,intervalo:60,dias:[0,1,2,3,4,5,6],proximo:true};
const h=horariosRotina(6,base,new Date(2026,11,1,15,30));
assert.deepEqual(h,['2026-12-01T16:00','2026-12-01T17:00','2026-12-01T18:00','2026-12-01T19:00','2026-12-02T08:00','2026-12-02T09:00']);
assert.equal(horariosRotina(1,base,new Date(2026,11,1,15,58))[0],'2026-12-01T17:00');
assert.equal(horariosRotina(1,base,new Date(2026,11,1,22,0))[0],'2026-12-02T08:00');
assert.equal(horariosRotina(1,{...base,proximo:false},new Date(2026,11,1,15,30))[0],'2026-12-09T08:00');
// uma conta com data futura continua respeitada
assert.equal(horariosRotina(1,{...base,inicioEm:'2026-12-05'},new Date(2026,11,1,15,30))[0],'2026-12-05T08:00');});

test('apagar coleção remove as mídias e os rascunhos, só do dono',async()=>{const storage=new Map(),objects=[],removidos=[];
const w={ler:async(t,u,d)=>structuredClone(storage.get(t+'/'+u)||d),salvar:async(t,u,d)=>storage.set(t+'/'+u,structuredClone(d))};
const bucket={createSignedUploadUrl:async path=>({data:{signedUrl:'https://upload/'+path}}),list:async dir=>({data:objects.filter(o=>o.path.startsWith(dir+'/')).map(o=>({id:'o',name:o.path.split('/').pop(),metadata:{size:o.bytes}}))}),remove:async paths=>{removidos.push(...paths);for(const p of paths)objects.splice(objects.findIndex(o=>o.path===p),1);return {data:paths};}};
const lib=new ContentLibrary(w,{storage:{getBucket:async()=>({data:{}}),from:()=>bucket}}),m={nome:'a.jpg',bytes:4,tipo:'image/jpeg'};
for(const col of ['col','outra']){const t=await lib.upload('alice',{...m,colecao:col});objects.push({path:t.path,bytes:4});await lib.salvar('alice',{id:col,posts:[{id:'p',midias:[{...m,path:t.path}]}]});}
await lib.campanha('alice',{id:'rasc',colecao:'col',posts:[{id:'p',legenda:'x'}],rotina:r,destinos:[],status:'rascunho'});
await assert.rejects(lib.excluir('bob','col'),/não encontrada/);
await lib.campanha('alice',{id:'viva',colecao:'outra',posts:[{id:'p',legenda:'x'}],rotina:r,destinos:['i/a'],status:'agendando'});
await assert.rejects(lib.excluir('alice','outra'),/sendo agendada/);
await lib.excluir('alice','col');
assert.equal(removidos.length,1);assert.match(removidos[0],/^alice\/col\//);
const l=await lib.listar('alice');assert.deepEqual(l.colecoes.map(c=>c.id),['outra']);assert.deepEqual(l.campanhas.map(c=>c.id),['viva']);
const antigas=storage.get('biblioteca-campanhas/alice');antigas[0].atualizadoEm='2020-01-01T00:00:00Z';storage.set('biblioteca-campanhas/alice',antigas);
await lib.excluir('alice','outra');assert.equal((await lib.listar('alice')).colecoes.length,0);assert.equal((await lib.listar('alice')).campanhas.length,1,'o histórico do que já foi enviado fica');});

const pub=(id,tipos)=>({id,formato:'auto',selecionado:true,midias:tipos.map((t,i)=>({nome:id+i,tipo:t==='v'?'video/mp4':'image/jpeg'}))});
test('escolher só um tipo e alternar um de cada',()=>{const posts=[pub('r1',['v']),pub('r2',['v']),pub('r3',['v']),pub('f1',['f']),pub('c1',['f','f']),pub('f2',['f'])];
assert.deepEqual(posts.map(categoriaDe),['reel','reel','reel','foto','carrossel','foto']);
assert.deepEqual(selecionarCategoria(posts,'foto').filter(p=>p.selecionado).map(p=>p.id),['f1','f2']);
assert.equal(selecionarCategoria(posts,'tudo').filter(p=>p.selecionado).length,6);
assert.deepEqual(organizarPosts(posts,'alternado').map(p=>p.id),['r1','f1','c1','r2','f2','r3']);
assert.deepEqual(organizarPosts(posts,'inverter').map(p=>p.id),['f2','c1','f1','r3','r2','r1']);
assert.deepEqual(organizarPosts(posts,'embaralhar',()=>0).map(p=>p.id).sort(),posts.map(p=>p.id).sort());
const so=selecionarCategoria(posts,'foto');assert.deepEqual(organizarPosts(so,'alternado').filter(p=>p.selecionado).map(p=>p.id),['f1','f2']);
assert.deepEqual(ritmo({hora:'08:00',fim:'20:00'},60),{intervalo:60,quantidade:12});assert.deepEqual(ritmo({hora:'08:00',fim:'20:00'},180),{intervalo:180,quantidade:4});assert.equal(ritmo({hora:'08:00',fim:'08:10'},60).quantidade,1);});

test('as partes do mesmo perfil entram juntas em uma coleção',async()=>{const parte=(n,posts)=>{const json=JSON.stringify({formato:'seu-estudio-perfil',versao:1,perfil:{usuario:'carol'},posts});const arquivos=[['perfil-estudio.json',Buffer.from(json)],...posts.flatMap(p=>p.midias.map(m=>[m,Buffer.from(m)]))];return new File([zipArquivos(arquivos)],'carol-parte-00'+n+'.zip');};
const d=await importarBiblioteca([parte(1,[{id:'a',tipo:'post',legenda:'A',midias:['a.jpg']}]),parte(2,[{id:'b',tipo:'post',legenda:'B',midias:['b.mp4']}])]);
assert.equal(d.posts.length,2);assert.deepEqual(d.posts.map(p=>p.legenda),['A','B']);assert.equal((await d.abrir(d.posts[1].midias[0])).type,'video/mp4');assert.equal(new Set(d.posts.map(p=>p.id)).size,2);});

test('renomear coleção só pelo dono, com nome válido',async()=>{const {lib,objects}=fixture(),m={nome:'a.jpg',bytes:4,tipo:'image/jpeg'},t=await lib.upload('alice',{...m,colecao:'col'});
objects.push({path:t.path,bytes:4});await lib.salvar('alice',{id:'col',nome:'Antigo',posts:[{id:'p',midias:[{...m,path:t.path}]}]});
await assert.rejects(lib.renomear('bob','col',{nome:'x'}),/não encontrada/);await assert.rejects(lib.renomear('alice','col',{nome:'   '}),/nome/);
const r2=await lib.renomear('alice','col',{nome:'  Carol feed  '});assert.equal(r2.nome,'Carol feed');assert.equal((await lib.listar('alice')).colecoes[0].nome,'Carol feed');
assert.equal((await lib.renomear('alice','col',{nome:'a'.repeat(150)})).nome.length,100);});
