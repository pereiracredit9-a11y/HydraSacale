import test from 'node:test';import assert from 'node:assert/strict';import {horariosRotina,importarBiblioteca,validarConteudo,erroDeEnvio} from '../public/js/library-model.mjs';import {ContentLibrary} from '../lib/content-library.mjs';
import {categoriaDe,selecionarCategoria,organizarPosts,ritmo,indicesVisiveis} from '../public/js/library-plans.mjs';
import {zipArquivos} from '../lib/zip.mjs';
import {casarDesempenho,escolherMelhores,aplicarMelhores} from '../public/js/library-repost.mjs';
import {legendaDoPlano,resumoPlano,progressoCampanha,tempoRestante,replanejar} from '../public/js/library-plans.mjs';
import {variarLegendasIA} from '../lib/legendas-ia.mjs';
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

test('o filtro mostra só o tipo escolhido e as setas andam entre os visíveis',()=>{const posts=[pub('r1',['v']),pub('f1',['f']),pub('c1',['f','f']),pub('f2',['f'])];
assert.deepEqual(indicesVisiveis(posts,'tudo'),[0,1,2,3]);assert.deepEqual(indicesVisiveis(posts,undefined),[0,1,2,3]);
assert.deepEqual(indicesVisiveis(posts,'foto'),[1,3]);assert.deepEqual(indicesVisiveis(posts,'carrossel'),[2]);assert.deepEqual(indicesVisiveis(posts,'story'),[]);});

test('repostar: liga pela legenda, escolhe as melhores e deixa só elas marcadas',()=>{const itens=[{id:'a',legenda:'Praia hoje ✨\nvem'},{id:'b',legenda:'Treino da manhã'},{id:'c',legenda:'Look novo da semana'},{id:'d',legenda:'oi'}];
const pubs=[{titulo:'Praia hoje ✨',views:900},{titulo:'praia hoje',views:1100},{titulo:'Treino da manhã',views:5000},{titulo:'Look novo da semana',views:200},{titulo:'oi',views:99999},{titulo:'Treino da manhã',views:null}];
const l=casarDesempenho(itens,pubs);assert.deepEqual(l.map(x=>[x.id,x.media,x.vezes]),[['b',5000,1],['a',1000,2],['c',200,1]]);
assert.deepEqual(escolherMelhores(l,'top',2).map(x=>x.id),['b','a']);assert.deepEqual(escolherMelhores(l,'media').map(x=>x.id),['b']);assert.deepEqual(escolherMelhores(l,'minimo',900).map(x=>x.id),['b','a']);
const p=aplicarMelhores(itens,escolherMelhores(l,'top',2));assert.deepEqual(p.map(x=>[x.id,x.selecionado]),[['b',true],['a',true],['c',false],['d',false]]);});

test('versões de legenda revezam em cada repostagem e conta',()=>{const p={legenda:'Original da praia',variacoes:['Versão um da praia','Versão dois da praia'],formato:'reel',ocorrencia:0};
const usados=[0,1,2].map(o=>legendaDoPlano({...p,ocorrencia:o},{}));assert.deepEqual(usados,['Original da praia','Versão um da praia','Versão dois da praia']);
assert.equal(legendaDoPlano(p,{},{indiceConta:1}),'Versão um da praia');assert.equal(legendaDoPlano({...p,variacoes:[]},{}),'Original da praia');});

test('legendas por IA: descarta versão sem a menção e valida a entrada',async()=>{const pedidos=[],claude={beta:{messages:{stream:p=>{pedidos.push(p);return {finalMessage:async()=>({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({legendas:[['Nova @loja aqui','sem a menção','Oi @loja',' Oi @loja ']]})}]})};}}}};
const r2=await variarLegendasIA(['Oi @loja'],{cliente:claude});assert.deepEqual(r2,[['Nova @loja aqui']]);assert.equal(pedidos[0].model,'claude-opus-5-5');
await assert.rejects(variarLegendasIA([],{cliente:claude}),/1 a 60/);await assert.rejects(variarLegendasIA(['x'],{key:''}),/ANTHROPIC_API_KEY/);});

test('a campanha guarda as versões de legenda',async()=>{const {lib,objects}=fixture(),m={nome:'a.jpg',bytes:4,tipo:'image/jpeg'},t=await lib.upload('alice',{...m,colecao:'col'});
objects.push({path:t.path,bytes:4});await lib.salvar('alice',{id:'col',posts:[{id:'p',midias:[{...m,path:t.path}]}]});
const c=await lib.campanha('alice',{id:'k',colecao:'col',posts:[{id:'p',legenda:'a',variacoes:['b','c',7,'x'.repeat(3000)]}],rotina:r,destinos:[],status:'rascunho'});
assert.deepEqual(c.campanha.posts[0].variacoes,['b','c']);});

test('a campanha guarda o modo de publicação e a graduação do teste',async()=>{const {lib,objects}=fixture(),m={nome:'a.jpg',bytes:4,tipo:'image/jpeg'},t=await lib.upload('alice',{...m,colecao:'col'});
objects.push({path:t.path,bytes:4});await lib.salvar('alice',{id:'col',posts:[{id:'p',midias:[{...m,path:t.path}]}]});
const c=await lib.campanha('alice',{id:'k1',colecao:'col',posts:[{id:'p',legenda:'a'}],rotina:r,destinos:[],status:'rascunho',teste:'alternar',graduacao:'SS_PERFORMANCE'});
assert.equal(c.campanha.teste,'alternar');assert.equal(c.campanha.graduacao,'SS_PERFORMANCE');
const d=await lib.campanha('alice',{id:'k2',colecao:'col',posts:[{id:'p',legenda:'a'}],rotina:r,destinos:[],status:'rascunho',teste:'qualquer',graduacao:'X'});
assert.equal(d.campanha.teste,'normal');assert.equal(d.campanha.graduacao,'MANUAL');});

test('resumo do plano: por dia, por conta e em 7 dias',()=>{const dia=(n,h)=>({quando:'2026-12-'+String(n).padStart(2,'0')+'T'+String(h).padStart(2,'0')+':00'});
const a=[],b=[];for(let d=1;d<=9;d++){a.push(dia(d,8),dia(d,9));b.push(dia(d,8));}
const r2=resumoPlano(new Map([['i/a',a],['i/b',b]]));
assert.equal(r2.total,27);assert.equal(r2.contas.length,2);assert.equal(r2.dias,9);assert.equal(r2.seteDias,21);assert.equal(r2.porDia,3);
assert.deepEqual(r2.contas.map(c=>[c.key,c.porDia,c.seteDias,c.total]),[['i/a',2,14,18],['i/b',1,7,9]]);
assert.deepEqual(r2.semana[0],{dia:'2026-12-01',total:3});assert.equal(r2.semana.length,7);
assert.equal(resumoPlano(new Map()).total,0);});

test('progresso da campanha: postadas, restantes e tempo até o fim',()=>{const c={agenda:{'i/a':['2026-12-01T08:00','2026-12-01T09:00','2026-12-01T12:00'],'i/b':['2026-12-02T08:00']},status:'agendada',total:4,agendados:4};
const p=progressoCampanha(c,new Date(2026,11,1,10,0,0));assert.deepEqual([p.total,p.postadas,p.restantes,p.proximo],[4,2,2,'2026-12-01T12:00']);assert.equal(tempoRestante(p.faltaMs),'22:00:00');
const fim=progressoCampanha(c,new Date(2026,11,3));assert.deepEqual([fim.postadas,fim.restantes,fim.faltaMs],[4,0,0]);
assert.equal(tempoRestante(((6*24+1)*3600+62)*1000),'145:01:02');assert.equal(progressoCampanha({status:'rascunho'}),null);});

test('a campanha guarda a agenda válida e a antiga é recalculada na listagem',async()=>{const {lib,objects}=fixture(),m={nome:'a.jpg',bytes:4,tipo:'image/jpeg'},t=await lib.upload('alice',{...m,colecao:'col'});
objects.push({path:t.path,bytes:4});await lib.salvar('alice',{id:'col',posts:[{id:'p',midias:[{...m,path:t.path}]}]});
const base={colecao:'col',posts:[{id:'p',legenda:'a'}],rotina:r,destinos:['i/a'],status:'agendando'};
await lib.campanha('alice',{...base,id:'com',agenda:{'i/a':['2026-12-07T08:00','lixo'],'i/outra':['2026-12-07T08:00']}});await lib.campanha('alice',{...base,id:'sem'});
const l=(await lib.listar('alice')).campanhas;assert.deepEqual(l.find(c=>c.id==='com').agenda,{'i/a':['2026-12-07T08:00']});assert.deepEqual(l.find(c=>c.id==='sem').agenda,{'i/a':['2026-12-07T08:00']});});

test('continuar: refaz só o que falta a partir do próximo horário fixo',()=>{const antes=new Map([['i/a',[0,1,2,3].map(n=>({id:'p'+n,quando:'2026-12-01T0'+(8+n)+':00'}))],['i/b',[0,1].map(n=>({id:'p'+n,quando:'2026-12-01T0'+(8+n)+':00'}))]]);
const feitos=new Set(['i/a|p0','i/a|p1','i/b|p0','i/b|p1']);const rotina={data:'2026-12-01',hora:'08:00',fim:'20:00',quantidade:12,intervalo:60,dias:[0,1,2,3,4,5,6]};
const r2=replanejar(antes,feitos,rotina,{deslocamento:0},new Date(2026,11,1,15,30));
assert.deepEqual([...r2.keys()],['i/a']);assert.deepEqual(r2.get('i/a').map(p=>[p.id,p.quando]),[['p2','2026-12-01T16:00'],['p3','2026-12-01T17:00']]);
assert.equal(replanejar(antes,new Set(),rotina,{deslocamento:3},new Date(2026,11,1,15,30)).get('i/b')[0].quando,'2026-12-01T16:03');});

test('andamento da campanha: guarda o que foi feito e continua depois de pausar',async()=>{const {lib,objects}=fixture(),m={nome:'a.jpg',bytes:4,tipo:'image/jpeg'},t=await lib.upload('alice',{...m,colecao:'col'});
objects.push({path:t.path,bytes:4});await lib.salvar('alice',{id:'col',posts:[{id:'p',midias:[{...m,path:t.path}]}]});
const base={colecao:'col',posts:[{id:'p',legenda:'a'}],rotina:r,destinos:['i/a'],status:'agendando'};await lib.campanha('alice',{...base,id:'k'});
await lib.progresso('alice','k',{feitos:['i/a|p-ocorrencia-0','lixo']});await lib.progresso('alice','k',{feitos:['i/a|p-ocorrencia-1','i/a|p-ocorrencia-0']});
let c=(await lib.listar('alice')).campanhas[0];assert.deepEqual(c.feitos,['i/a|p-ocorrencia-0','i/a|p-ocorrencia-1']);
await assert.rejects(lib.progresso('bob','k',{feitos:[]}),/não encontrada/);
await lib.resultado('alice','k',{agendados:1,resultados:['x']});assert.equal((await lib.listar('alice')).campanhas[0].status,'agendada');
await assert.rejects(lib.continuar('alice','k',{agenda:{}}),/não precisa/);
await lib.campanha('alice',{...base,id:'k2'});await lib.resultado('alice','k2',{agendados:0,resultados:[]});
const cont=await lib.continuar('alice','k2',{agenda:{'i/a':['2026-12-07T08:00']}});assert.equal(cont.campanha.status,'agendando');assert.deepEqual(cont.campanha.agenda,{'i/a':['2026-12-07T08:00']});});

test('alternar automático: Reels primeiro e cada tipo espalhado pela campanha toda',()=>{
  const mk=(t,i)=>({id:t[0]+i,formato:t==='reel'?'reel':'post',midias:t==='carrossel'?[{tipo:'image'},{tipo:'image'}]:[{tipo:t==='reel'?'video':'image'}]});
  const posts=[...Array.from({length:99},(_,i)=>mk('carrossel',i)),...Array.from({length:16},(_,i)=>mk('foto',i)),...Array.from({length:29},(_,i)=>mk('reel',i))];
  const o=organizarPosts(posts,'misturar');
  assert.equal(o.length,144);assert.equal(new Set(o.map(p=>p.id)).size,144);
  assert.deepEqual(o.slice(0,3).map(categoriaDe),['reel','foto','carrossel']);
  let maior=0,c=1;for(let i=1;i<o.length;i++){c=categoriaDe(o[i])===categoriaDe(o[i-1])?c+1:1;maior=Math.max(maior,c);}
  assert.ok(maior<=4,'sem blocos longos do mesmo tipo: '+maior);
  assert.ok(o.slice(-30).some(p=>categoriaDe(p)==='reel'),'Reels também no fim');
  assert.equal(categoriaDe(organizarPosts([mk('carrossel',0),mk('foto',0),mk('reel',0)],'alternado')[0]),'reel','um de cada tipo começa pelo Reels');
  const desmarcado={...mk('reel',9),selecionado:false};assert.equal(organizarPosts([desmarcado,...posts.slice(0,3)],'misturar').at(-1),desmarcado);
});

test('tempo restante do envio: só estima com ritmo real e formata em min/h',async()=>{
  const {estimarFalta}=await import('../public/js/library-studio.mjs');
  const t0=0;
  assert.equal(estimarFalta(3,328,t0,0,60000),'','poucos posts ainda');
  assert.equal(estimarFalta(90,328,t0,0,10000),'','pouco tempo ainda');
  assert.equal(estimarFalta(90,328,t0,0,30*60000),'~1h19');
  assert.equal(estimarFalta(300,328,t0,0,30*60000),'~3 min');
  assert.equal(estimarFalta(100,328,t0,90,60000),'~23 min','continuação conta só o ritmo desta rodada');
  assert.equal(estimarFalta(328,328,t0,0,60000),'');
});
