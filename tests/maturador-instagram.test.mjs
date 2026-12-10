import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {vPreparacaoInstagram} from '../public/js/maturador-instagram.mjs';
import {selecionarAbaInstagram,estadoInstagram,reservarFotosFeed} from '../public/js/maturador-instagram.mjs';
import {vRotinaInstagram} from '../public/js/maturador-rotina.mjs';
import {perfisDaRegiao} from '../public/js/maturador-regioes.mjs';
const source=async f=>readFile(new URL('../extensao-story/'+f,import.meta.url),'utf8');
const base={modo:'existente',username:'ana',bio:'Minha bio',profissional:false,navegar:false};
const sender={url:'https://hydrascale.vercel.app/painel',tab:{id:100}};
async function fixture({retorno={concluido:true},username='ana',transport}={}){
  const dados={},listeners=[],timers=[],enviados=[],events={},tabs=[{id:11,url:'https://www.instagram.com/',status:'complete'}];
  const clone=x=>x===undefined?undefined:structuredClone(x);
  const chrome={cookies:{getAll:async()=>[],getAllCookieStores:async()=>[],remove:async()=>null},runtime:{onMessage:{addListener:f=>listeners.push(f)},onStartup:{addListener:f=>events.startup=f}},permissions:{contains:async()=>false},storage:{local:{get:async k=>k===null?clone(dados):{[k]:clone(dados[k])},set:async v=>Object.assign(dados,clone(v))}},scripting:{executeScript:async()=>[]},alarms:{create(){},onAlarm:{addListener:f=>events.alarm=f}},tabs:{query:async()=>tabs,get:async id=>{const tab=tabs.find(t=>t.id===id);if(!tab)throw Error('closed');return tab;},create:async opt=>{const tab={id:12,status:'complete',...opt};tabs.push(tab);return tab;},reload:async()=>{},update:async(id,opt)=>{Object.assign(tabs.find(t=>t.id===id),opt);},sendMessage:async(id,m)=>{enviados.push({id,...m});if(m.tipo==='ESTUDIO_CHECK_INSTAGRAM_SESSION')return {sessionLooksActive:!!username,username};if(m.tipo==='ESTUDIO_MAT_PING')return {ok:true};if(m.tipo==='ESTUDIO_MAT_STOP')return {ok:true};return typeof retorno==='function'?retorno(m):retorno;},onUpdated:{addListener:f=>events.updated=f},onRemoved:{addListener:f=>events.removed=f}}};
  const context=vm.createContext({chrome,crypto:webcrypto,URL,Map,Set,Promise,Date,Error,Number,EstudioStoryTransport:transport,setTimeout:f=>{timers.push(f);return timers.length;}});
  vm.runInContext(await source('maturador-cadastro.js'),context);vm.runInContext(await source('maturador-core.js'),context);vm.runInContext(await source('maturador-background.js'),context);
  const call=(m,s=sender)=>new Promise(resolve=>{let accepted=false;for(const f of listeners)if(f(m,s,resolve)===true)accepted=true;if(!accepted)resolve({ignorado:true});});
  async function drain(n=1){for(let i=0;i<n&&timers.length;i++){timers.shift()();await new Promise(r=>setTimeout(r,0));}}
  const start=(config=base)=>call({tipo:'ESTUDIO_MAT_START',ownerKey:'u/i/a',config,tabId:11});
  return {context,core:context.EstudioMaturadorCore,call,start,drain,dados,timers,enviados,events,tabs};
}
test('valida etapas reais, foto, calendário, duração e não armazena senha no plano',async()=>{
  const {core}=await fixture();const plan=core.validar({...base,senha:'segredo'});assert.equal(plan.etapas.length,1);assert.equal(plan.etapas[0].id,'bio');assert.ok(!('senha'in plan.config));
  assert.throws(()=>core.validar({...base,bio:'x'.repeat(151)}),/150/);assert.throws(()=>core.validar({...base,foto:'data:image/svg+xml;base64,AA=='}),/foto/);assert.throws(()=>core.validar({...base,minutos:0}),/minutos/);assert.throws(()=>core.validar({...base,modo:'nova',nome:'Ana',email:'a@example.com',nascimento:'2026-02-31'}),/data/);
});
test('origem externa não comanda nem lê fluxos e outro contexto não acessa um job',async()=>{
  const x=await fixture();const r=await x.start();assert.equal(r.ok,true);assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'},{url:'https://externo.example',tab:{id:2}})).ignorado,true);
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_CANCEL',ownerKey:'outro',jobId:r.job.id})).ok,false);assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'outro'})).job,null);
});
test('exige conta exata e impede duas preparações simultâneas no mesmo Chrome',async()=>{
  const wrong=await fixture({username:'outra'});assert.equal((await wrong.start()).ok,false);const x=await fixture();assert.equal((await x.start()).ok,true);assert.equal((await x.start()).ok,false);
});
test('salva intenção antes de alterar a página e continua apenas após resultado confirmado',async()=>{
  let persisted=false;const x=await fixture({retorno:m=>{if(m.tipo==='ESTUDIO_MAT_STEP'){persisted=Object.values(x.dados)[0].intent.etapa==='bio';return {concluido:true};}}});const r=await x.start();await x.drain(3);assert.equal(persisted,true);const status=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'});assert.equal(status.job.status,'concluido');assert.equal(status.job.etapas[0].status,'concluido');assert.equal(r.job.username,'ana');
});
test('queda temporaria retoma automaticamente em modo de verificacao, sem repetir a alteracao',async()=>{
  let chamadas=0;const x=await fixture({retorno:m=>{if(m.tipo!=='ESTUDIO_MAT_STEP')return {ok:false};chamadas++;if(chamadas===1)throw Error('port closed');return {concluido:true};}});await x.start();await x.drain(6);const steps=x.enviados.filter(m=>m.tipo==='ESTUDIO_MAT_STEP');assert.equal(steps.length,2);assert.equal(steps[1].verificar,true);assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job.status,'concluido');
});
test('cancelamento prevalece sobre resposta atrasada da página',async()=>{
  let responder;const x=await fixture({retorno:()=>new Promise(r=>responder=r)});const r=await x.start();await x.drain(2);await x.call({tipo:'ESTUDIO_MAT_CANCEL',ownerKey:'u/i/a',jobId:r.job.id});responder({concluido:true});await new Promise(r=>setTimeout(r,0));const s=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'});assert.equal(s.job.status,'cancelado');assert.notEqual(s.job.etapas[0].status,'concluido');
});
test('navegação só termina com duração suficiente, mensagem da aba original e conta dona',async()=>{
  const x=await fixture({retorno:{andamento:true}});const r=await x.start({...base,bio:'',navegar:true,minutos:1});await x.drain(2);
  const msg={tipo:'ESTUDIO_MAT_PROGRESS',jobId:r.job.id,segundos:60,roladas:5,concluido:true};assert.equal((await x.call(msg,{url:'https://www.instagram.com/',tab:{id:99}})).ok,false);
  await x.call({...msg,segundos:10},{url:'https://www.instagram.com/',tab:{id:11}});assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job.status,'ativo');
  await x.call(msg,{url:'https://www.instagram.com/',tab:{id:11}});assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job.status,'concluido');
});
test('Gmail exige permissão e código ambíguo é recusado',async()=>{
  const x=await fixture({username:null,retorno:{nota:'Aguardando código'}});const r=await x.call({tipo:'ESTUDIO_MAT_START',ownerKey:'u/i/a',config:{...base,modo:'nova',email:'ana@example.com',nome:'Ana',nascimento:'2000-01-01'},senha:'segredo-123'});assert.equal(r.ok,true);assert.doesNotMatch(JSON.stringify(x.dados),/segredo-123|"senha"/);await x.drain(2);const read=await x.call({tipo:'ESTUDIO_MAT_GMAIL',ownerKey:'u/i/a',jobId:r.job.id});assert.equal(read.ok,false);assert.match(read.nota,/ícone da extensão/);assert.equal(x.core.codigo('Código: 123456'),'123456');assert.throws(()=>x.core.codigo('123456 e 654321'),/mensagem/);
});
test('limita avanços consecutivos numa tela profissional que não conclui',async()=>{
  const x=await fixture({retorno:{andamento:true}});await x.start({...base,bio:'',profissional:true});await x.drain(30);const status=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'});assert.equal(status.job.status,'concluido-com-erros');assert.equal(status.job.etapas[0].status,'erro');assert.equal(x.enviados.filter(m=>m.tipo==='ESTUDIO_MAT_STEP').length,25);
});
test('confirmação manual exige etapa aguardando, conta correta e aceite explícito',async()=>{
  const x=await fixture({retorno:{bloqueado:true,nota:'Confirme no Instagram'}});const r=await x.start({...base,bio:'',profissional:true});await x.drain(2);
  const m={tipo:'ESTUDIO_MAT_CONFIRM',ownerKey:'u/i/a',jobId:r.job.id};assert.equal((await x.call(m)).ok,false);const ok=await x.call({...m,confirmado:true});assert.equal(ok.ok,true);assert.equal(ok.job.etapas[0].fonte,'confirmado-pelo-usuario');
});
test('fechar aba pausa e reinício do Chrome preserva progresso sem repetir ações',async()=>{
  const x=await fixture();await x.start();x.events.removed(11);await new Promise(r=>setTimeout(r,0));assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job.status,'pausado');
});
test('painel de preparação funciona sem conta de publicação conectada e escapa a bio',()=>{
  const S={loginUsuario:{id:'u'},estado:{},integracoes:[],maturador:{}};const escape=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');const a=estadoInstagram(S);let html=vPreparacaoInstagram(S,S.maturador,escape);assert.match(html,/Preparar Instagram/);a.aberto=true;a.config.bio='<img src=x onerror=alert(1)>';html=vPreparacaoInstagram(S,S.maturador,escape);assert.match(html,/matInstagramForm/);assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img src=x/);assert.match(html,/Criar conta/);assert.match(html,/Etapa 1 de 3/);assert.equal(html.match(/data-mat-pane=/g).length,3);assert.match(html,/name="nomePerfil"/);assert.match(html,/Mais opções/);
});
test('seleção usa a conta do Maturador, descarta aba incompatível e exige escolha quando ambígua',()=>{
  const abas=[{id:1,username:'outra',sessionLooksActive:true},{id:2,username:'ana',sessionLooksActive:true},{id:3,username:'ana',sessionLooksActive:false}];assert.equal(selecionarAbaInstagram(abas,'@Ana',1).id,2);assert.equal(selecionarAbaInstagram(abas,'inexistente',2),null);abas.push({id:4,username:'ana',sessionLooksActive:true});assert.equal(selecionarAbaInstagram(abas,'ana'),null);assert.equal(selecionarAbaInstagram(abas,'ana',4).id,4);
  const S={integracaoId:'i',contaId:'c',integracoes:[{id:'i',contas:[{id:'c',usuario:'Ana'}]}],maturador:{}};assert.equal(estadoInstagram(S).config.username,'ana');
});
test('histórico registra eventos reais só da aba e etapa autorizadas',async()=>{
  const x=await fixture({retorno:{andamento:true}});const r=await x.start();const evento={tipo:'ESTUDIO_MAT_EVENT',jobId:r.job.id,etapa:'bio',nota:'Preenchendo a biografia.'};assert.equal((await x.call(evento,{url:'https://www.instagram.com/',tab:{id:99}})).ok,false);assert.equal((await x.call({...evento,etapa:'foto'},{url:'https://www.instagram.com/',tab:{id:11}})).ok,false);assert.equal((await x.call(evento,{url:'https://www.instagram.com/',tab:{id:11}})).ok,true);const status=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'});assert.equal(status.job.eventos.at(-1).mensagem,'Preenchendo a biografia.');assert.equal(status.job.tabId,11);
});
test('erro em uma etapa é relatado e a navegação seguinte inicia sem clique manual',async()=>{
  const x=await fixture({retorno:m=>m.etapa==='bio'?{erro:true,nota:'Bio sem confirmação'}:{andamento:true}});const r=await x.start({...base,navegar:true});await x.drain(4);const st=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'});assert.equal(st.job.status,'ativo');assert.equal(st.job.etapas[0].status,'erro');assert.ok(x.enviados.some(m=>m.tipo==='ESTUDIO_MAT_STEP'&&m.etapa==='navegacao'));await x.call({tipo:'ESTUDIO_MAT_PROGRESS',jobId:r.job.id,segundos:300,roladas:20,concluido:true},{url:'https://www.instagram.com/',tab:{id:11}});assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job.status,'concluido-com-erros');
});
test('curtidas e salvos exigem opção ativa, respeitam limite concorrente e não repetem intentos',async()=>{
  const x=await fixture({retorno:{andamento:true}});const r=await x.start({...base,bio:'',navegar:true,curtir:true,limiteCurtidas:1});await x.drain(2);const from={url:'https://www.instagram.com/',tab:{id:11}},msg={tipo:'ESTUDIO_MAT_POST_INTENT',jobId:r.job.id,acao:'curtir',postKey:'p:postA'};const respostas=await Promise.all([x.call(msg,from),x.call({...msg,postKey:'p:postB'},from)]);assert.equal(respostas.filter(r=>r.permitido).length,1);assert.equal((await x.call({...msg,acao:'salvar'},from)).permitido,false);await x.call({...msg,tipo:'ESTUDIO_MAT_POST_RESULT',confirmado:true},from);assert.equal((await x.call(msg,from)).permitido,false);assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job.curtidas,1);
});
test('rotas de navegação não roubam o foco e a aba fica protegida do descarte automático',async()=>{
  const x=await fixture({retorno:{andamento:true}});await x.start({...base,bio:'',navegar:true});await x.drain(2);assert.equal(x.tabs[0].autoDiscardable,false);assert.notEqual(x.tabs[0].active,true);
});
test('Explorar por região abre somente a rota correspondente e preserva os limites de interação',async()=>{
  for(const [regiao,rota] of [['br','/explore/tags/brasil/'],['us','/explore/tags/unitedstates/'],['global','/explore/']]){
    const x=await fixture({retorno:{andamento:true}});
    const r=await x.start({...base,bio:'',navegar:true,destino:'explorar',regiao,curtir:true,limiteCurtidas:2});
    assert.equal(r.ok,true);assert.equal(r.job.minutos,5);
    await x.drain(1);
    assert.equal(new URL(x.tabs[0].url).pathname,rota);
    assert.equal(Object.values(x.dados).find(j=>j?.id===r.job.id)?.config.limiteCurtidas,2);
  }
  const x=await fixture();
  assert.equal(x.core.validar({...base,destino:'explorar',regiao:'desconhecida'}).config.regiao,'global');
});
test('opções de país mostram bandeiras e só sugerem perfis após escolha explícita',()=>{
  const config={...estadoInstagram({loginUsuario:{id:'teste'},maturador:{}}).config,destino:'explorar',regiao:'br'};
  const html=vRotinaInstagram({config,stories:[]},s=>String(s));
  assert.match(html,/🇧🇷 Brasil/);assert.match(html,/🇺🇸 Estados Unidos/);
  assert.match(html,/data-mat-auto="perfis-regiao"/);
  assert.equal(perfisDaRegiao('br').split('\n').length,3);
});
const storyConfig=()=>({...base,bio:'',publicarStory:true,confirmarStory:true,story:{imageDataUrl:'data:image/jpeg;base64,dGVzdA==',link:'https://example.com',buttonText:'Ver oferta',style:{}}});

test('dock só expõe etapas da própria aba, sem configuração ou segredos, e pausa pelo job exato',async()=>{
  const x=await fixture();const r=await x.start();
  const msg={tipo:'ESTUDIO_MAT_DOCK_STATUS'},ig={url:'https://www.instagram.com/',tab:{id:11}};
  assert.equal((await x.call(msg,{url:'https://externo.example/',tab:{id:11}})).ignorado,true);
  assert.equal((await x.call(msg,{...ig,tab:{id:99}})).job,null);
  const st=await x.call(msg,ig);assert.equal(st.job.id,r.job.id);assert.equal(st.job.etapas.length,1);assert.equal(st.job.config,undefined);
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_DOCK_PAUSE',jobId:'outro'},ig)).ok,false);
  const meta={url:'https://accountscenter.instagram.com/',tab:{id:11}};
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_DOCK_PAUSE',jobId:r.job.id},meta)).job.status,'pausado');
  assert.ok(x.enviados.some(m=>m.tipo==='ESTUDIO_MAT_STOP'));
});

test('Story confirmado com stickers sem leitura fica em aviso e nunca é reenviado',async()=>{
  let count=0;const transport={identity:async()=>({username:'ana',checkedAt:Date.now()}),prepare:async()=>({prepared:true}),publish:async()=>{count++;return {published:true,linkVerified:false,mentionVerified:false,note:'Conferir visualizador'};}};
  const x=await fixture({transport,retorno:{ok:true,composed:{}}});
  await x.start({...storyConfig(),story:{...storyConfig().story,mention:{username:'ana'}}});await x.drain(8);
  const st=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'}),step=st.job.etapas.find(e=>e.id==='story');
  assert.equal(count,1);assert.equal(step.status,'concluido');assert.equal(step.aviso,true);assert.match(step.resultado,/Conferência pendente: link e menção/);assert.equal(st.job.status,'concluido-com-erros');
});
test('Story exige autorização na revisão e não publica novamente depois de confirmado',async()=>{
  let publicacoes=0;const transport={identity:async()=>({username:'ana',checkedAt:Date.now()}),prepare:async()=>({prepared:true}),publish:async()=>{publicacoes++;return {published:true,linkVerified:true,note:'Story confirmado'};}};
  const x=await fixture({transport,retorno:{ok:true,composed:{geometry:{x:.5,y:.7,width:.3,height:.1},imageDataUrl:'data:image/jpeg;base64,dGVzdA=='}}});assert.equal((await x.start({...storyConfig(),confirmarStory:false})).ok,false);assert.equal(publicacoes,0);await x.start(storyConfig());await x.drain(5);assert.equal(publicacoes,1);assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job.status,'concluido');
});
test('pausa enquanto a imagem está sendo preparada impede a publicação posterior',async()=>{
  let liberar,publicacoes=0;const transport={identity:async()=>({username:'ana',checkedAt:Date.now()}),prepare:()=>new Promise(r=>liberar=r),publish:async()=>{publicacoes++;return {published:true};}};
  const x=await fixture({transport,retorno:{ok:true,composed:{}}});const r=await x.start(storyConfig());await x.drain(2);await x.call({tipo:'ESTUDIO_MAT_PAUSE',ownerKey:'u/i/a',jobId:r.job.id});liberar({prepared:true});await new Promise(r=>setTimeout(r,0));assert.equal(publicacoes,0);assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job.status,'pausado');
});
test('mensagem de teste usa somente o usuário da rotina e executa uma vez',async()=>{
  const chamadas=[];const transport={identity:async()=>({username:'ana',checkedAt:Date.now()}),selfMessage:async(...args)=>{chamadas.push(args);return {ok:true,itemId:'123'};}};const x=await fixture({transport});await x.start({...base,bio:'',dm:true,dmTexto:'Meu teste',destinatario:'outra'});await x.drain(5);assert.equal(chamadas.length,1);assert.equal(chamadas[0][1],'ana');assert.equal(chamadas[0][2],'Meu teste');assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job.status,'concluido');
});

test('comentários exigem textos e navegação; perfis são explícitos, normalizados e sem duplicação',async()=>{
  const {core}=await fixture();
  assert.throws(()=>core.validar({...base,comentar:true,comentariosTexto:'Olá'}),/navegação/);
  assert.throws(()=>core.validar({...base,navegar:true,comentar:true}),/comentários/);
  assert.throws(()=>core.validar({...base,navegar:true,comentar:true,comentariosTexto:'a'.repeat(221)}),/220/);
  assert.throws(()=>core.validar({...base,seguir:true,perfisSeguir:'ana'}),/própria/);
  assert.throws(()=>core.validar({...base,seguir:true,perfisSeguir:'https://instagram.com/outro'}),/perfis/);
  const p=core.validar({...base,bio:'',seguir:true,perfisSeguir:'@Virginia, @metropoles\n@VIRGINIA'});
  assert.equal(p.config.perfisSeguir,'virginia\nmetropoles');assert.equal(p.etapas.length,1);assert.equal(p.etapas[0].id,'seguir');
  assert.equal(core.validar({...base,navegar:true}).config.seguir,false);
});

test('comentários alternam somente textos autorizados, respeitam limite e não repetem envio incerto',async()=>{
  const x=await fixture({retorno:{andamento:true}}),r=await x.start({...base,bio:'',navegar:true,comentar:true,comentariosTexto:'Primeiro\nSegundo',limiteComentarios:2});await x.drain(2);
  const from={url:'https://www.instagram.com/',tab:{id:11}},msg={tipo:'ESTUDIO_MAT_POST_INTENT',jobId:r.job.id,acao:'comentar',postKey:'p:postA',texto:'Texto não autorizado'};
  const a=await x.call(msg,from);assert.equal(a.texto,'Primeiro');assert.equal(a.permitido,true);
  assert.equal((await x.call(msg,from)).permitido,false);
  const b=await x.call({...msg,postKey:'p:postB'},from);assert.equal(b.texto,'Segundo');
  assert.equal((await x.call({...msg,postKey:'p:postC'},from)).limite,true);
  await x.call({...msg,tipo:'ESTUDIO_MAT_POST_RESULT',confirmado:true},from);
  await x.call({...msg,postKey:'p:postB',tipo:'ESTUDIO_MAT_POST_RESULT',confirmado:false},from);
  const s=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'});assert.equal(s.job.comentarios,1);assert.equal(s.job.posts[0].comentario,'Primeiro');assert.equal(s.job.posts[1].estado,'indefinido');
});

test('após navegar segue os perfis escolhidos, salva cada resultado e só então finaliza',async()=>{
  const x=await fixture({retorno:m=>m.etapa==='seguir'?{concluido:true,estado:'confirmado',nota:'Confirmado @'+m.perfilSeguir}:{andamento:true}});
  const r=await x.start({...base,bio:'',navegar:true,minutos:1,seguir:true,perfisSeguir:'virginia\nmetropoles\nneymarjr\nonlyfans'});await x.drain(2);
  await x.call({tipo:'ESTUDIO_MAT_PROGRESS',jobId:r.job.id,segundos:60,roladas:3,concluido:true},{url:'https://www.instagram.com/',tab:{id:11}});
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job.status,'ativo');
  await x.drain(18);const s=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'});
  assert.equal(s.job.status,'concluido');assert.equal(s.job.seguidos,4);assert.deepEqual(x.enviados.filter(m=>m.etapa==='seguir').map(m=>m.perfilSeguir),['virginia','metropoles','neymarjr','onlyfans']);
  await x.drain(5);assert.equal(x.enviados.filter(m=>m.etapa==='seguir').length,4);
});

test('escolha explícita de aba em outra conta é aceita (a extensão troca ao iniciar); a automática continua estrita',async()=>{
  const {perfilDaAba}=await import('../public/js/maturador-instagram.mjs');
  const abas=[{id:7,username:'donna354f',sessionLooksActive:true},{id:8,username:'x',sessionLooksActive:false}];
  assert.equal(selecionarAbaInstagram(abas,'donna354f3',7),null);                                   // automático: não usa conta diferente
  assert.equal(selecionarAbaInstagram(abas,'donna354f3',7,{aceitarOutraConta:true}).id,7);        // explícito: aceita
  assert.equal(selecionarAbaInstagram(abas,'donna354f3',8,{aceitarOutraConta:true}),null);        // sem sessão ativa nunca
  const p=perfilDaAba(abas[0],'@Donna354F3');assert.equal(p.username,'donna354f3');assert.equal(p.trocar,true);assert.equal(p.abaConta,'donna354f');
  assert.equal(perfilDaAba(abas[0],'donna354f').trocar,undefined);                                  // mesma conta: sem troca
});

test('não troca a conta do Instagram sem pedido: o diagnóstico só lista as abas; a troca é um botão explícito',async()=>{
  const fonte=await readFile(new URL('../public/js/maturador-instagram.mjs',import.meta.url),'utf8');
  // O único pedido de troca (expectedUsername) do diagnóstico fica atrás de trocar=true.
  const pedidos=fonte.match(/pedir\(\{expectedUsername[^}]*\}/g)||[];
  assert.equal(pedidos.length,1);
  assert.match(fonte,/if\(trocar&&esperado&&[^{]*\{state\.mensagem='Abas encontradas\. Trocando a conta/);
  assert.match(fonte,/async function diagnosticar\(state,key,\{trocar=false\}=\{\}\)/);
  // Abrir e conectar não pedem troca; só a ação do botão pede.
  assert.doesNotMatch(fonte,/acao==='(abrir|conectar)'[^\n]*diagnosticar\(s,k,\{trocar:true\}\)/);
  assert.match(fonte,/acao==='trocar-conta'[^\n]*diagnosticar\(s,k,\{trocar:true\}\)/);
  assert.doesNotMatch(fonte,/troca sozinha/);
  // Botão "Trocar para @usuario" aparece só quando a conta pedida não está aberta.
  const {vTrocarConta}=await import('../public/js/maturador-instagram-wizard.mjs');
  const esc=s=>String(s);
  const outra={abas:[{id:7,username:'joana',sessionLooksActive:true,ativa:true}]};
  assert.match(vTrocarConta(outra,{modo:'existente',username:'@Ana'},esc),/data-mat-auto="trocar-conta"[^>]*>Trocar para @ana</);
  assert.equal(vTrocarConta({abas:[{id:7,username:'ana',sessionLooksActive:true}]},{modo:'existente',username:'ana'},esc),'');
  assert.equal(vTrocarConta(outra,{modo:'nova',username:'ana'},esc),'');
  assert.equal(vTrocarConta(outra,{modo:'existente',username:''},esc),'');
  assert.equal(vTrocarConta({abas:[]},{modo:'existente',username:'ana'},esc),'');
});

test('preparação de identidade parada não bloqueia as próximas contas; rotina de verdade e preparação recente continuam bloqueando', async () => {
  const x = await fixture();
  const iniciar = (dono, config = base) => x.call({ tipo: 'ESTUDIO_MAT_START', ownerKey: dono, config, tabId: 11 });
  const chaveDe = dono => Object.keys(x.dados).find(k => k.includes(dono));
  assert.equal((await iniciar('u/i/a')).ok, true);
  assert.equal((await iniciar('u/i/b')).ok, false);                                   // recente: continua exigindo concluir ou cancelar
  x.dados[chaveDe('u/i/a')].atualizadoEm = Date.now() - 10 * 60000;                   // abandonada há 10 minutos
  const r = await iniciar('u/i/b');
  assert.equal(r.ok, true);                                                           // a antiga é cancelada sozinha e a nova começa
  assert.equal(x.dados[chaveDe('u/i/a')].status, 'cancelado');assert.match(x.dados[chaveDe('u/i/a')].nota, /antiga cancelada/);
  const rotina = await fixture();
  const ini = (dono, config) => rotina.call({ tipo: 'ESTUDIO_MAT_START', ownerKey: dono, config, tabId: 11 });
  assert.equal((await ini('u/i/a', { ...base, navegar: true, minutos: 5 })).ok, true);                // rotina de navegação
  rotina.dados[Object.keys(rotina.dados).find(k => k.includes('u/i/a'))].atualizadoEm = Date.now() - 60 * 60000;
  const bloqueada = await ini('u/i/b');
  assert.equal(bloqueada.ok, false);assert.match(bloqueada.nota || bloqueada.erro || '', /Conclua ou cancele/);   // rotina nunca é cancelada por baixo dos panos
});

const urlsDe=x=>{const urls=[],o=x.context.chrome.tabs.update;x.context.chrome.tabs.update=async(id,opt)=>{if(opt.url)urls.push(opt.url);return o(id,opt);};return urls;};
test('menu do Instagram evita carregar a página; sem o link, carrega normalmente sem laço',async()=>{
  const com=await fixture({retorno:m=>m.tipo==='ESTUDIO_MAT_NAV'?(Object.assign(com.tabs[0],{url:'https://www.instagram.com'+m.rota}),{ok:true}):{concluido:true}}),a=urlsDe(com);await com.start();await com.drain(4);
  assert.deepEqual(a,[]);assert.ok(com.enviados.some(m=>m.tipo==='ESTUDIO_MAT_STEP'&&m.etapa==='bio'));
  const sem=await fixture({retorno:m=>m.tipo==='ESTUDIO_MAT_NAV'?{ok:false}:{concluido:true}}),b=urlsDe(sem);await sem.start();await sem.drain(4);
  assert.deepEqual(b,['https://www.instagram.com/accounts/edit/']);
  const parado=await fixture({retorno:m=>m.tipo==='ESTUDIO_MAT_NAV'?{ok:true}:{concluido:true}}),c=urlsDe(parado);await parado.start();await parado.drain(5);
  assert.deepEqual(c,['https://www.instagram.com/accounts/edit/']);
});
test('@ e nome trocam no mesmo ciclo, com um único retorno e o @ novo no nome',async()=>{
  const chamadas=[],x=await fixture();x.context.EstudioAccountCenter={trocarUsuario:async o=>{chamadas.push(['usuario',o.voltar,o.atual]);return {concluido:true,usuarioFinal:'ana_nova',nota:'ok'};},trocarNome:async o=>{chamadas.push(['nome',o.voltar,o.atual]);return {concluido:true,nota:'ok'};}};
  const a=urlsDe(x),r=await x.start({...base,bio:'',novoUsuario:'ana_nova',nomePerfil:'Ana Nova'});assert.equal(r.ok,true);await x.drain(5);
  assert.deepEqual(chamadas,[['usuario',false,'ana'],['nome',undefined,'ana_nova']]);assert.deepEqual(a,[]);
  const s=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'});assert.deepEqual(s.job.etapas.map(e=>e.status),['concluido','concluido']);
});
test('se a troca do @ falha, o nome ainda é tentado',async()=>{
  const x=await fixture();x.context.EstudioAccountCenter={trocarUsuario:async()=>({erro:true,nota:'indisponível'}),trocarNome:async o=>({concluido:true,nota:'nome de @'+o.atual})};
  await x.start({...base,bio:'',novoUsuario:'ana_nova',nomePerfil:'Ana Nova'});await x.drain(5);
  const s=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'});assert.deepEqual(s.job.etapas.map(e=>e.status),['erro','concluido']);
});

test('lote com e-mail na vez: pausa pedindo o e-mail, aceita só o da conta atual e retoma',async()=>{
  const x=await fixture({retorno:{andamento:true}}),cofre={};x.context.chrome.storage.session={get:async k=>({[k]:structuredClone(cofre[k])}),set:async v=>Object.assign(cofre,structuredClone(v)),remove:async k=>{delete cofre[k];},setAccessLevel:async()=>{}};
  const r=await x.call({tipo:'ESTUDIO_MAT_START',ownerKey:'u/i/a',confirmarLista:true,senha:'senha-forte-1',config:{...base,bio:'',modo:'nova',nome:'Ana',nascimento:'2000-01-01'},contas:[{email:'comprar-1@mail.com',username:'ana11a'},{email:'comprar-2@mail.com',username:'ana22b'}]});
  assert.equal(r.ok,true,JSON.stringify(r));await x.drain(3);
  const ver=async()=>(await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:'u/i/a'})).job;
  let j=await ver();assert.equal(j.status,'aguardando');assert.deepEqual({...j.precisaEmail},{indice:0});assert.ok(!x.enviados.some(m=>m.tipo==='ESTUDIO_MAT_STEP'));
  const dar=extra=>x.call({tipo:'ESTUDIO_MAT_EMAIL',ownerKey:'u/i/a',jobId:r.job.id,indice:0,email:'zeca@email.com',...extra});
  for(const ruim of [{indice:1},{email:'a@yahoo.com'},{email:'comprar-9@mail.com'}])assert.equal((await dar(ruim)).ok,false);
  await x.call({tipo:'ESTUDIO_MAT_PAUSE',ownerKey:'u/i/a',jobId:r.job.id});assert.equal((await dar()).ok,false);assert.equal((await ver()).status,'pausado');await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:'u/i/a',jobId:r.job.id});await x.drain(4);assert.equal((await ver()).status,'aguardando');
  assert.equal((await dar()).ok,true);j=await ver();assert.equal(j.status,'ativo');assert.equal(j.precisaEmail,null);assert.equal(j.email,'zeca@email.com');assert.equal(j.lote.contas[0].email,'zeca@email.com');
  assert.equal((await dar()).ok,true);assert.equal((await dar({email:'outro@mail.com'})).ok,false);
  await x.drain(4);assert.equal(x.enviados.find(m=>m.tipo==='ESTUDIO_MAT_STEP').config.email,'zeca@email.com');
});

test('fotos do feed: cada lote continua a sequência, sem repetir a primeira foto',async()=>{
 const mem=new Map(),store={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v))};
 assert.equal(reservarFotosFeed('dono',3,store),0);   // contas 0,1,2
 assert.equal(reservarFotosFeed('dono',2,store),3);   // próximo lote começa na 4ª foto
 assert.equal(reservarFotosFeed('outro',1,store),0);  // cada usuário tem sua contagem
 assert.equal(reservarFotosFeed('dono',0,store),5);   // conta única avança 1
 assert.equal(reservarFotosFeed('dono',1,null),0);    // sem armazenamento não quebra
 const bg=await source('maturador-background.js');assert.match(bg,/indiceFoto:\(Number\(j\.lote\.modelo\.indiceFoto\)\|\|0\)\+n/);
 const worker=await readFile(new URL('../ferramentas/maturador-local/worker.mjs',import.meta.url),'utf8');assert.match(worker,/indiceFoto:\(Number\(entrada\.config\?\.indiceFoto\)\|\|0\)\+item\.indice/);
});

test('Explorar por região: o país aparece só com destino Explorar e tem bandeira',()=>{
 const html=d=>vRotinaInstagram({config:{...base,navegar:true,destino:d,regiao:'br'},stories:[]},s=>String(s));
 assert.match(html('explorar'),/data-region-fields >|data-region-fields>/);assert.match(html('explorar'),/🇧🇷 Brasil/);assert.match(html('explorar'),/🇺🇸 Estados Unidos/);assert.match(html('explorar'),/🌐 Global/);
 assert.match(html('feed'),/data-region-fields hidden/);
 assert.equal(perfisDaRegiao('xx'),perfisDaRegiao('global'));
});
