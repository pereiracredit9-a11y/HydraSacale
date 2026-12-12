import {entregarCodigoHydra,loteEmailApi} from '../public/js/maturador-hydra.mjs';
import {apiComSirius} from '../public/js/sirius-mail.mjs';
// Fixture tests: the REAL worker/cadastro code runs in a VM against a fake Chrome and a fake
// Gmail/Google DOM keyed by the exact selectors the code uses. They prove the logic (isolation,
// checkpoints, no secret leakage, stop-on-uncertainty). They do NOT prove the live Google/Gmail
// markup; that needs a manual run with real accounts.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
const source=f=>readFile(new URL('../extensao-story/'+f,import.meta.url),'utf8');
const SENDER={url:'https://hydrascale.vercel.app/painel',tab:{id:100}},OWNER='u/i/a',FROM_IG={url:'https://www.instagram.com/',tab:{id:11}};
const SEGREDOS=['gmail-pass-1','gmail-pass-2','gmail-pass-3','ig-default-pass'];
const vaza=x=>SEGREDOS.some(s=>JSON.stringify(x??null).includes(s));
const base={modo:'nova',nome:'Ana',nascimento:'2000-01-01',bio:'Minha bio',profissional:false,navegar:false};
const contasPadrao=()=>[{email:'ana@gmail.com',username:'ana1',senha:'gmail-pass-1'},{email:'bia@gmail.com',username:'bia2',senha:'gmail-pass-2'}];
const lista=(o={})=>({tipo:'ESTUDIO_MAT_START',ownerKey:OWNER,config:base,contas:contasPadrao(),senha:'ig-default-pass',confirmarLista:true,...o});

// ---- fake DOM ---------------------------------------------------------------------------
function el(o={}){
  const e={attrs:o.attrs||{},text:o.text||'',kids:o.kids||{},up:o.up||{},clicked:0,disabled:!!o.disabled,_v:'',
    getBoundingClientRect:()=>({width:o.hidden?0:10,height:o.hidden?0:10}),getAttribute:n=>e.attrs[n]??null,
    get textContent(){return e.text;},get innerText(){return e.text;},closest:s=>e.up[s]??null,
    querySelector:s=>(e.kids[s]||[])[0]||null,querySelectorAll:s=>e.kids[s]||[],click(){e.clicked++;},dispatchEvent(){return true;}};
  return e;
}
const docDe=map=>({querySelectorAll:s=>map[s]||[],querySelector:s=>(map[s]||[])[0]||null});
const SEL={contas:'a[href*="SignOutOptions"],a[aria-label*="Google"],button[aria-label*="Google"]',corpos:'.adn .a3s',linhas:'.zA',
  emailInput:'input[type="email"]',emailNext:'#identifierNext button,#identifierNext',senhaInput:'input[type="password"]',senhaNext:'#passwordNext button,#passwordNext',
  ativo:'[data-email]',perfil:'#profileIdentifier',desafio:'iframe[src*="recaptcha"],input[name="totpPin"],input[name="idvPin"],input[name="ootpPin"]',alerta:'[role="alert"],[aria-live="assertive"]',escolher:'[data-identifier]'};
const contaGoogle=email=>el({attrs:{'aria-label':'Conta do Google: Fulana ('+email+')'}});
function mensagem({remetente='security@mail.instagram.com',para='ana@gmail.com',texto='Instagram: seu código de confirmação é 123456',data}={}){
  const msg=el({attrs:data?{'data-internal-date':String(data)}:{},kids:{'.gD[email]':[el({attrs:{email:remetente}})],'[email]':[el({attrs:{email:remetente}}),el({attrs:{email:para}})],'[data-internal-date]':[]}});
  const corpo=el({text:texto,up:{'.adn':msg}});return {msg,corpo};
}

// ---- fake chrome + worker -----------------------------------------------------------------
async function fixture({script,step,perm=true,instagramLogado=false,novaConta,tempFetch}={}){
  const local={},session={},listeners=[],timers=[],events={},niveis=[],removidos=[],chamadas={scripts:[],mensagens:[],identidades:[],navegacoes:[],recargas:[]};
  const clone=x=>x===undefined?undefined:structuredClone(x);
  const world={doc:docDe({}),loc:{origin:'https://mail.google.com',hash:'',pathname:'/'},identidade:null,cookies:instagramLogado?[{name:'sessionid',value:'x',domain:'.instagram.com',path:'/',storeId:'0'}]:[],onRemove:null,permitido:perm};
  let proximoTab=11;const tabs=[];
  const casa=(url,padroes)=>padroes.some(p=>url.startsWith(p.replace(/\*$/,'')));
  const chrome={runtime:{onMessage:{addListener:f=>listeners.push(f)},onStartup:{addListener:f=>events.startup=f}},
    permissions:{contains:async()=>world.permitido},
    storage:{local:{get:async k=>k===null?clone(local):{[k]:clone(local[k])},set:async v=>Object.assign(local,clone(v))},
      session:{get:async k=>({[k]:clone(session[k])}),set:async v=>Object.assign(session,clone(v)),remove:async k=>{delete session[k];},setAccessLevel:async o=>{niveis.push(o.accessLevel);}}},
    scripting:{executeScript:async o=>{chamadas.scripts.push({tabId:o.target.tabId,args:clone(o.args)});if(script){const r=await script(o);return [{result:r}];}return o.func?[{result:o.func(...(o.args||[]))}]:[];}},
    alarms:{create(){},onAlarm:{addListener:f=>events.alarm=f}},
    cookies:{getAllCookieStores:async()=>[{id:'0',tabIds:tabs.map(t=>t.id)}],getAll:async q=>world.cookies.filter(c=>c.domain.includes(q.domain)),remove:async d=>{if(world.onRemove)await world.onRemove(d);removidos.push(d);world.cookies=world.cookies.filter(c=>c.name!==d.name);}},
    tabs:{query:async q=>tabs.filter(t=>casa(t.url,q.url||[''])),get:async id=>{const t=tabs.find(x=>x.id===id);if(!t)throw Error('closed');return t;},
      create:async o=>{const t={id:proximoTab++,status:'complete',...o};tabs.push(t);return t;},reload:async id=>{chamadas.recargas.push(id);},update:async(id,o)=>{if(o.url)chamadas.navegacoes.push({id,url:o.url});Object.assign(tabs.find(t=>t.id===id),o);},
      sendMessage:async(id,m)=>{chamadas.mensagens.push({id,...clone(m)});if(m.tipo==='ESTUDIO_CHECK_INSTAGRAM_SESSION')return {sessionLooksActive:false,username:null};if(['ESTUDIO_MAT_PING','ESTUDIO_MAT_STOP'].includes(m.tipo))return {ok:true};
        // Troca de conta pelo menu do Instagram: por padrão a tela de cadastro abre na primeira chamada.
        if(m.tipo==='ESTUDIO_MAT_NOVA_CONTA'){const r=novaConta?await novaConta(m):{pronto:true};if(r?.pronto){const t=tabs.find(t=>t.id===id);if(t)t.url='https://www.instagram.com/accounts/emailsignup/';}return r;}return step?step(m):{concluido:true};},
      onUpdated:{addListener:f=>events.updated=f},onRemoved:{addListener:f=>events.removed=f}}};
  const transport={identity:async u=>{chamadas.identidades.push(u);if(world.identidade)throw Error(world.identidade);return {username:u,checkedAt:Date.now()};}};
  const sandbox={chrome,crypto:webcrypto,URL,Map,Set,Promise,Date,Error,Number,Math,structuredClone,AbortSignal,fetch:tempFetch,Event:class{},EstudioStoryTransport:transport,
    HTMLInputElement:{prototype:Object.defineProperty({},'value',{set(v){this._v=v;},get(){return this._v;}})},setTimeout:f=>{timers.push(f);return timers.length;}};
  Object.defineProperty(sandbox,'document',{get:()=>world.doc});Object.defineProperty(sandbox,'location',{get:()=>world.loc});
  const context=vm.createContext(sandbox);
  for(const f of ['temp-email.js','maturador-core.js','maturador-outlook.js','maturador-email-usage.js','maturador-cadastro.js','maturador-background.js'])vm.runInContext(await source(f),context);
  const call=(m,s=SENDER)=>new Promise(r=>{let ok=false;for(const f of listeners)if(f(m,s,r)===true)ok=true;if(!ok)r({ignorado:true});});
  const tick=()=>new Promise(r=>setTimeout(r,0));
  async function drain(n=300){for(let i=0;i<n&&timers.length;i++){timers.shift()();await tick();await tick();}}
  const status=async()=>(await call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:OWNER})).job;
  const job=()=>Object.values(local).find(v=>v&&v.id);
  return {call,drain,tick,status,job,local,session,tabs,world,niveis,removidos,chamadas,timers,events,context,start:o=>call(lista(o))};
}
const GMAIL_OK=()=>({pronto:true,nota:'Gmail confirmado'});

test('fila termina cada e-mail na ordem e registra falha de cadastro sem prender as próximas contas',async()=>{
  let x;const ordem=[];
  x=await fixture({script:GMAIL_OK,step:m=>{
    if(m.etapa==='cadastro'){ordem.push(m.config.username);if(m.config.username==='ana2'){x.world.identidade='Sessão não confirmada';return {erro:true,nota:'Cadastro recusado para ana2'};}x.world.identidade=null;return {concluido:true,cadastroEnviado:true};}
    return {concluido:true};
  }});
  const contas=[...['ana1','ana2','ana3'].map(username=>({email:'ana@gmail.com',username,pulaLogin:true})),...['bia1','bia2'].map(username=>({email:'bia@outlook.com',username,pulaLogin:true}))];
  assert.equal((await x.start({contas})).ok,true);await x.drain(180);
  assert.deepEqual(ordem,['ana1','ana2','ana3','bia1','bia2']);assert.equal(x.job().status,'concluido-com-erros');
  const resumo=await x.status();assert.equal(resumo.lote.contas[1].status,'concluido-com-erros');assert.match(resumo.lote.contas[1].erro,/Cadastro recusado/);
  assert.equal(resumo.lote.contas[0].status,'concluido');assert.equal(resumo.lote.contas[4].status,'concluido');
  assert.ok(!x.chamadas.mensagens.some(m=>m.tipo==='ESTUDIO_MAT_STEP'&&m.config.username==='ana2'&&m.etapa==='bio'));
});

test('dock distingue espera, recebimento e confirmação; código só sai para a aba proprietária',async()=>{
  let liberar;const aguardando=new Promise(r=>liberar=r);
  const x=await fixture({script:o=>o.args?.[2]?{codigo:'654321',nota:'Código encontrado'}:{pronto:true},step:m=>m.codigo?aguardando:{cadastroEnviado:true,codigoEmail:true}});
  await x.start({contas:[{email:'ana@gmail.com',username:'ana1',pulaLogin:true}],config:{...base,bio:''}});await x.drain(12);
  const job=x.job();assert.equal(job.confirmacaoEmail.estado,'enviando');
  const dock=await x.call({tipo:'ESTUDIO_MAT_DOCK_STATUS'},FROM_IG);assert.equal(dock.job.confirmacaoEmail.codigo,'654321');
  assert.ok(!JSON.stringify(await x.status()).includes('654321'),'código não entra no resumo do painel');
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_DOCK_STATUS'},{...FROM_IG,tab:{id:99}})).job,null);
  const view=await x.call({tipo:'ESTUDIO_MAT_DOCK_VIEW',jobId:job.id,aberto:true},FROM_IG);assert.equal(view.job.dockAberto,true);
  liberar({concluido:true,nota:'Cadastro confirmado'});await x.tick();await x.drain(20);
  const fim=await x.call({tipo:'ESTUDIO_MAT_DOCK_STATUS'},FROM_IG);assert.equal(fim.job.confirmacaoEmail.estado,'confirmado');assert.equal(fim.job.confirmacaoEmail.codigo,undefined);assert.equal(fim.job.dockAberto,true);
});

test('e-mail sem código após o limite registra erro e libera o próximo e-mail',async()=>{
  const x=await fixture({script:o=>o.args?.[0]==='ana@gmail.com'&&o.args?.[2]?{semMensagem:true}:{pronto:true},step:m=>m.config.email==='ana@gmail.com'?{cadastroEnviado:true,codigoEmail:true}:{concluido:true}});
  await x.start({contas:[{email:'ana@gmail.com',username:'ana1',pulaLogin:true},{email:'bia@outlook.com',username:'bia2',pulaLogin:true}],config:{...base,bio:''}});
  await x.drain(8);assert.equal(x.job().confirmacaoEmail.estado,'aguardando');x.job().tentativasGmail=90;await x.drain(50);
  assert.equal(x.job().status,'concluido-com-erros');assert.match(x.job().lote.contas[0].erro,/código não chegou/);assert.equal(x.job().lote.contas[1].status,'concluido');
});

test('Yandex comprado recebe código pela API e não pede login nem permissão de e-mail',async()=>{
  const x=await fixture({perm:false,script:()=>{throw Error('Não abrir caixa de entrada');},
    step:m=>m.etapa!=='cadastro'?{concluido:true}:!m.cadastroEnviado?{andamento:true,cadastroEnviado:true}:m.codigo==='654321'?{concluido:true}:{codigoEmail:true}});
  const r=await x.start({contas:[{email:'conta@yandex.com',username:'yandex1'}]});assert.equal(r.ok,true,r.nota);await x.drain(40);
  assert.equal((await x.status()).codigoHydra,true);assert.equal(x.chamadas.scripts.length,0);
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:x.job().id,codigo:'654321'})).ok,true);await x.drain(40);
  assert.equal(x.job().status,'concluido');assert.ok(!x.tabs.some(t=>/mail\.google|mail\.yandex|outlook|accounts\.google/.test(t.url||'')));
});

test('datas são sorteadas uma vez por conta e mantidas ao pausar, retomar e passar à próxima',async()=>{
  const x=await fixture({perm:false});let sorteios=0;const datas=['1993-02-17','1998-08-25'];
  x.context.EstudioMaturadorCore.nascimentoAdulto=()=>datas[sorteios++];
  assert.equal((await x.start({contas:[{email:'um@yandex.com',username:'um1'},{email:'dois@yandex.com',username:'dois2'}]})).ok,true);
  assert.deepEqual(x.job().lote.contas.map(c=>c.nascimento),datas);const id=x.job().id;
  await x.call({tipo:'ESTUDIO_MAT_PAUSE',ownerKey:OWNER,jobId:id});await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:id});await x.drain(120);
  assert.equal(x.job().status,'concluido');assert.equal(sorteios,2);
  for(const m of x.chamadas.mensagens.filter(m=>m.tipo==='ESTUDIO_MAT_STEP'&&m.etapa==='cadastro'))assert.equal(m.config.nascimento,datas[m.config.username==='um1'?0:1]);
});

test('Temp.tf: gera pela ponte do worker, cria sem login Google e entrega código uma única vez',async()=>{
  let now=Date.now();const calls=[];
  const x=await fixture({perm:false,script:()=>{throw Error('Não abrir caixa Google');},
    tempFetch:async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>url.includes('/account')?{email:'temp+teste@gmail.com'}:{data:[{from:'security@mail.instagram.com',subject:'Instagram 654321',body:'Código: 654321',date:new Date(now).toISOString()}]}};},
    step:m=>m.etapa!=='cadastro'?{concluido:true}:!m.cadastroEnviado?{andamento:true,cadastroEnviado:true}:m.codigo==='654321'?{concluido:true,nota:'Confirmado'}:{codigoEmail:true},
  });
  class Clock extends Date {static now(){return now;}}x.context.Date=Clock;
  const generated=await x.call({tipo:'ESTUDIO_MAT_TEMP_EMAIL',ownerKey:OWNER,provedor:'gmail'});
  assert.equal(generated.email,'temp+teste@gmail.com');now+=2000;
  const started=await x.start({contas:[{email:generated.email,username:'tempana1',tempTf:true,pulaLogin:true}]});
  assert.equal(started.ok,true,started.nota||started.erro);await x.drain(60);
  assert.equal(x.job().status,'concluido');
  assert.equal(calls.filter(c=>c.url.endsWith('/check')).length,1);
  assert.equal(x.chamadas.mensagens.filter(m=>m.codigo==='654321').length,1);
  assert.equal(x.chamadas.scripts.length,0);assert.ok(!x.tabs.some(t=>/mail\.google|outlook|accounts\.google/.test(t.url||'')));
});

test('Temp.tf: endereço não gerado no contexto é recusado antes de abrir cadastro ou sair da conta',async()=>{
  const x=await fixture({perm:false,instagramLogado:true});
  const r=await x.start({contas:[{email:'forjado+123@gmail.com',username:'ana1',tempTf:true}]});
  assert.equal(r.ok,false);assert.match(r.nota||r.erro,/não pertence/);assert.equal(x.removidos.length,0);assert.equal(x.tabs.length,0);
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_TEMP_EMAIL',ownerKey:OWNER},{url:'https://evil.example'})).ignorado,true);
});

test('Outlook abre a rota oficial uma vez após a senha e só avança com caixa confirmada',async()=>{
  let resultado={abrirCaixa:true,esperar:true};
  const x=await fixture({script:()=>resultado});
  const j={config:{email:'ana@outlook.com'},gmail:{senhaEnviada:Date.now()},criadoEm:Date.now()};
  const primeiro=await x.context.EstudioCadastro.passo(j,{senha:'senha-temporaria'});
  assert.equal(primeiro.esperar,true);assert.equal(primeiro.pronto,undefined);
  assert.equal(j.gmail.caixaDiretaTentada,true);
  const tab=x.tabs.find(t=>t.id===j.gmail.tabId);
  assert.equal(tab.url,'https://outlook.live.com/mail/0/');
  tab.url='https://account.live.com/proofs/';
  resultado={bloqueado:true,nota:'Conclua a verificação'};
  const segundo=await x.context.EstudioCadastro.passo(j,{senha:'senha-temporaria'});
  assert.equal(segundo.bloqueado,true);assert.equal(tab.url,'https://account.live.com/proofs/');
  assert.equal(x.chamadas.scripts.at(-1).args[2].caixaDireta,true);
  tab.url='https://outlook.live.com/mail/0/';resultado={pronto:true};
  assert.equal((await x.context.EstudioCadastro.passo(j,{senha:'senha-temporaria'})).pronto,true);
});

test('lote misto Gmail e Outlook abre cada provedor, confirma a conta e apaga senhas ao terminar',async()=>{
  const x=await fixture({script:GMAIL_OK});const r=await x.start({contas:[{email:'ana@gmail.com',username:'ana1',senha:'gmail-pass-1'},{email:'bia@outlook.com',username:'bia2',senha:'gmail-pass-2'}]});
  assert.equal(r.ok,true);await x.drain();assert.equal(x.job().status,'concluido');
  assert.ok(x.tabs.some(t=>t.url?.startsWith('https://mail.google.com/')));
  assert.ok(x.tabs.some(t=>t.url?.startsWith('https://login.live.com/')));
  assert.equal(Object.keys(x.session).length,0);assert.equal(vaza(x.local),false);
});

test('mesmo e-mail cria até cinco perfis: conta só após envio e confirmação, bloqueia o sexto',async()=>{
  const x=await fixture({script:GMAIL_OK,step:m=>m.etapa==='cadastro'&&!m.cadastroEnviado?{andamento:true,cadastroEnviado:true,nota:'Cadastro enviado'}:{concluido:true,nota:'Confirmado'}});
  const contas=Array.from({length:5},(_,i)=>({email:'ana@gmail.com',username:'perfil'+i,senha:'gmail-pass-1'}));
  assert.equal((await x.start({contas})).ok,true);await x.drain();assert.equal(x.job().status,'concluido');
  const usos=(await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:OWNER})).usosEmail;assert.equal(usos['gmail:ana'].contas.length,5);
  const sexta=await x.start({contas:[{email:'a.na+alias@googlemail.com',username:'perfil6',senha:'gmail-pass-1'}]});assert.equal(sexta.ok,false);assert.match(sexta.nota,/5 cadastros/);
  assert.equal(vaza(x.local),false);
});

test('lista exige autorização e permissão Google; mantém a sessão do Instagram conectada e valida a lista',async()=>{
  const x=await fixture();
  assert.match((await x.start({confirmarLista:false})).nota,/confirme/i);
  assert.match((await x.start({contas:Array.from({length:6},(_,i)=>({email:i%2?'a.na@gmail.com':'ana+x@gmail.com',username:'perfil'+i,senha:'s'}))})).nota,/5 cadastros/);
  assert.match((await x.start({contas:[{email:'a@gmail.com',username:'igual',senha:'s'},{email:'b@gmail.com',username:'igual',senha:'s'}]})).nota,/usuário diferente/);
  assert.match((await x.start({senha:'curta'})).nota,/8 a 200/);
  assert.match((await x.start({contas:[{email:'a@yahoo.com',username:'a',senha:'s'}]})).nota,/Gmail, Outlook\/Hotmail ou número comprado no SMS Bear/);
  assert.equal(Object.keys(x.session).length,0);assert.equal(x.tabs.length,0);
  const sem=await fixture({perm:false});assert.match((await sem.start()).nota,/Permitir acesso ao Gmail/);assert.equal(sem.tabs.length,0);
  // Modo Criar conta com Instagram conectado: encerra só a sessão (sessionid) e abre o cadastro direto.
  const logado=await fixture({instagramLogado:true,script:GMAIL_OK});logado.world.cookies.push({name:'ig_did',value:'salvo',domain:'.instagram.com',path:'/',storeId:'0'});
  assert.equal((await logado.start()).ok,true);
  assert.deepEqual(logado.removidos.map(c=>c.name),['sessionid'],'só a sessão sai; dados de login salvos ficam');assert.ok(logado.world.cookies.some(c=>c.name==='ig_did'));
  assert.equal(logado.job().trocaConta,undefined,'não usa mais o menu Trocar de conta');assert.ok(logado.tabs.some(t=>t.url==='https://www.instagram.com/accounts/emailsignup/'));
  await logado.drain(3);assert.equal(logado.chamadas.mensagens.some(m=>m.tipo==='ESTUDIO_MAT_NOVA_CONTA'),false);
  // Sessão que não sai: não começa, avisa o que fazer.
  const preso=await fixture({instagramLogado:true});preso.context.chrome.cookies.remove=async()=>{};
  const r=await preso.start();assert.equal(r.ok,false);assert.match(r.nota,/encerrar a sessão/);assert.equal(preso.job(),undefined);
});
test('senhas ficam só no cofre de sessão (contextos confiáveis): nunca em storage local, resposta, status ou conteúdo do Instagram',async()=>{
  const x=await fixture({script:GMAIL_OK});const r=await x.start();assert.equal(r.ok,true);
  assert.deepEqual(x.niveis,['TRUSTED_CONTEXTS']);assert.ok(vaza(x.session),'o cofre guarda as senhas na memória da extensão');
  assert.equal(vaza(x.local),false);assert.equal(vaza(r),false);assert.equal(vaza(await x.status()),false);await x.drain();assert.equal(vaza(x.local),false);
  for(const m of x.chamadas.mensagens){if(m.id===11&&m.tipo==='ESTUDIO_MAT_STEP'&&m.etapa==='cadastro')assert.equal(m.senha,'ig-default-pass');assert.equal(JSON.stringify(m).includes('gmail-pass'),false);}
  assert.ok(x.chamadas.mensagens.filter(m=>m.tipo==='ESTUDIO_MAT_STEP'&&m.etapa!=='cadastro').every(m=>!m.senha));
  const resumo=await x.status();assert.equal(resumo.lote.total,2);assert.equal('modelo' in resumo.lote,false);assert.equal(JSON.stringify(resumo).includes('data:image'),false);
});
test('percorre a lista na ordem: resultado por conta, sessão do Instagram trocada e nada herdado da conta anterior',async()=>{
  const x=await fixture({script:GMAIL_OK,step:m=>({concluido:true,nota:'ok '+m.etapa})});
  x.world.cookies=[];await x.start();
  // The Instagram session appears only after the signup of account 1 (the worker created it).
  const original=x.context.chrome.tabs.sendMessage;x.context.chrome.tabs.sendMessage=async(id,m)=>{if(m.tipo==='ESTUDIO_MAT_STEP'&&m.etapa==='cadastro')x.world.cookies=[{name:'sessionid',domain:'.instagram.com',path:'/',storeId:'0'},{name:'g',domain:'.google.com',path:'/',storeId:'0'}];return original(id,m);};
  await x.drain();
  const j=x.job();assert.equal(j.status,'concluido');assert.equal(j.lote.indice,1);
  assert.deepEqual(j.lote.contas.map(c=>c.status),['concluido','concluido']);
  assert.deepEqual(j.lote.contas[0].resultado.etapas.map(e=>e.status),['concluido','concluido']);
  assert.deepEqual(x.removidos.map(c=>c.name),['sessionid'],'entre as contas só a sessão do Instagram é encerrada');
  assert.ok(x.world.cookies.some(c=>c.name==='g'),'Google preservado');
  assert.equal(x.chamadas.mensagens.filter(m=>m.tipo==='ESTUDIO_MAT_NOVA_CONTA').length,0,'não usa o menu do Instagram');
  assert.deepEqual(x.chamadas.identidades.filter((u,i,a)=>a.indexOf(u)===i),['ana1','bia2']);
  assert.equal(j.config.username,'bia2');assert.equal(j.config.email,'bia@gmail.com');
  const eventosConta2=j.eventos.map(e=>e.mensagem).join('|');assert.doesNotMatch(eventosConta2,/ana1/);
  assert.equal(Object.keys(x.session).length,0,'cofre apagado ao final');assert.equal(vaza(x.local),false);
  assert.equal((await x.status()).lote.contas[0].etapas.length,2);
});
test('conta seguinte começa do zero: etapas pendentes, sem eventos/interações herdados e Gmail reconfirmado',async()=>{
  const x=await fixture({script:GMAIL_OK,step:m=>m.config.username==='ana1'?{concluido:true,nota:'feito ana1'}:{andamento:true,nota:'andando '+m.config.username}});
  await x.start();x.world.cookies=[{name:'sessionid',domain:'.instagram.com',path:'/',storeId:'0'}];
  await x.drain(18);const j=x.job();
  assert.equal(j.lote.indice,1);assert.equal(j.config.username,'bia2');assert.equal(j.status,'ativo');
  assert.equal(j.lote.contas[0].status,'concluido');assert.ok(j.lote.contas[0].resultado.eventos.some(e=>/ana1/.test(e.mensagem)));
  assert.notEqual(j.etapas[0].status,'concluido','cadastro da conta 2 não herda o resultado da conta 1');assert.doesNotMatch(String(j.etapas[0].resultado||''),/feito ana1/);assert.notEqual(j.etapas[1].status,'concluido');
  assert.equal(j.eventos.some(e=>/ana1|feito/.test(e.mensagem)),false,'eventos da conta anterior não vazam para a seguinte');
  assert.deepEqual(j.interacoes,[]);assert.equal(j.lote.contas[1].status,'ativo');assert.equal(j.gmail.pronto,true);
  assert.ok(x.chamadas.scripts.some(s=>s.args?.[0]==='bia2@gmail.com'.replace('bia2','bia')),'Gmail da conta 2 foi conferido');
});test('finalização concorrente não pula conta: PROGRESS duplicado vira uma única transição',async()=>{
  const x=await fixture({script:GMAIL_OK,step:m=>m.etapa==='navegacao'?{andamento:true}:{concluido:true}});
  await x.start({config:{...base,bio:'',navegar:true,minutos:1}});await x.drain(40);
  assert.equal(x.job().lote.indice,0);x.world.cookies=[{name:'sessionid',domain:'.instagram.com',path:'/',storeId:'0'}];
  const msg={tipo:'ESTUDIO_MAT_PROGRESS',jobId:x.job().id,segundos:60,roladas:3,concluido:true};
  await Promise.all([x.call(msg,FROM_IG),x.call(msg,FROM_IG),x.call(msg,FROM_IG)]);await x.drain(60);
  const j=x.job();assert.ok(j.lote.indice<=1,'nunca avança duas contas por um fim de navegação');assert.equal(j.lote.contas[0].status,'concluido');assert.equal(j.lote.contas[2],undefined);
});
test('pausa durante a saída da conta não ativa a próxima conta',async()=>{
  let x;x=await fixture({script:GMAIL_OK});
  await x.start();x.world.cookies=[{name:'sessionid',value:'x',domain:'.instagram.com',path:'/',storeId:'0'}];
  x.world.onRemove=async()=>{x.world.onRemove=null;await x.call({tipo:'ESTUDIO_MAT_PAUSE',ownerKey:OWNER,jobId:x.job().id});};
  await x.drain(60);const j=x.job();
  assert.equal(j.status,'pausado');assert.equal(j.lote.indice,0,'a próxima conta não foi ativada');assert.equal(j.lote.contas[1].status,'pendente');
});
test('sessão que não encerra entre contas: para com nota clara e segue depois de Continuar',async()=>{
  const x=await fixture({script:GMAIL_OK});const remover=x.context.chrome.cookies.remove;
  await x.start();x.context.chrome.cookies.remove=async()=>{};x.world.cookies=[{name:'sessionid',value:'x',domain:'.instagram.com',path:'/',storeId:'0'}];
  await x.drain(60);let j=x.job();
  assert.equal(j.status,'aguardando');assert.equal(j.lote.indice,0);assert.equal(j.lote.trocar,true);
  assert.match(j.nota,/encerrar a sessão/);assert.match(j.nota,/Terminar sessão/);assert.match(j.nota,/Continuar/);
  x.context.chrome.cookies.remove=remover;assert.equal((await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:j.id})).ok,true);
  await x.drain(60);j=x.job();
  assert.equal(j.lote.indice,1);assert.equal(j.config.username,'bia2');assert.equal(x.world.cookies.some(c=>c.name==='sessionid'),false);
});
test('entre contas o cadastro abre por endereço depois da saída, sem o menu do Instagram',async()=>{
  const x=await fixture({script:GMAIL_OK,novaConta:()=>({andamento:true,nota:'Abrindo o menu Mais…'})});
  await x.start();x.world.cookies=[{name:'sessionid',value:'x',domain:'.instagram.com',path:'/',storeId:'0'}];await x.drain(80);const j=x.job();
  assert.equal(j.lote.indice,1);assert.equal(x.chamadas.mensagens.filter(m=>m.tipo==='ESTUDIO_MAT_NOVA_CONTA').length,0);
  assert.ok(x.chamadas.navegacoes.some(n=>n.url==='https://www.instagram.com/accounts/emailsignup/'));
});
test('troca de conta confirma o @ que está saindo antes de abrir o menu',async()=>{
  const x=await fixture({script:GMAIL_OK,step:m=>{if(m.config.username==='ana1'&&m.etapa==='bio')x.world.identidade='A conta mudou para @outra. Volte à conta @ana1.';return {concluido:true};}});
  await x.start();await x.drain(60);const j=x.job();
  assert.equal(j.status,'aguardando');assert.equal(j.lote.indice,0);assert.match(j.nota,/conta mudou/);
  assert.equal(x.chamadas.mensagens.filter(m=>m.tipo==='ESTUDIO_MAT_NOVA_CONTA').length,0,'não abre outra conta sem confirmar a atual');
});
test('cada etapa depois do cadastro confere o @ ativo; conta trocada no meio não recebe perfil nem curtidas',async()=>{
  let x;x=await fixture({script:GMAIL_OK,step:m=>{if(m.etapa==='cadastro')x.world.identidade='A conta mudou para @intrusa. Volte à conta @ana1.';return {concluido:true};}});
  await x.start({config:{...base,navegar:true,minutos:1}});await x.drain(60);const j=x.job();
  assert.equal(j.status,'aguardando');assert.match(j.nota,/conta mudou/);
  const depois=x.chamadas.mensagens.filter(m=>m.tipo==='ESTUDIO_MAT_STEP'&&m.etapa!=='cadastro');
  assert.equal(depois.length,0,'bio e navegação (curtir/salvar) não rodam na conta errada');
});
test('próxima conta abre o cadastro uma vez por endereço e não recarrega a aba',async()=>{
  const x=await fixture({script:GMAIL_OK,step:m=>({concluido:true,nota:'ok '+m.etapa})});
  await x.start();const antes=x.chamadas.navegacoes.length;await x.drain();
  assert.equal(x.job().status,'concluido');assert.equal(x.job().lote.indice,1);
  const depois=x.chamadas.navegacoes.slice(antes).filter(n=>n.id===11);
  assert.equal(depois.filter(n=>/emailsignup/.test(n.url)).length,1,'um tabs.update para emailsignup na conta 2');
  assert.equal(x.chamadas.recargas.filter(id=>id===11).length,0,'a aba do Instagram não foi recarregada');
});
test('cancelar apaga o cofre; pausar mantém; reinício do Chrome exige digitar de novo, na mesma ordem',async()=>{
  const x=await fixture({script:GMAIL_OK});const r=await x.start();const id=r.job.id;await x.drain(3);
  await x.call({tipo:'ESTUDIO_MAT_PAUSE',ownerKey:OWNER,jobId:id});assert.equal(Object.keys(x.session).length,1);
  for(const k of Object.keys(x.session))delete x.session[k];// Chrome restart clears session storage
  const sem=await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:id});assert.equal(sem.ok,false);assert.match(sem.nota,/expiraram/);assert.equal((await x.status()).precisaCredenciais,true);
  const errada=await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:id,senha:'ig-default-pass',contas:[...contasPadrao()].reverse()});assert.equal(errada.ok,false);assert.match(errada.nota,/mesma ordem/);
  assert.equal(Object.keys(x.session).length,0);
  const ok=await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:id,senha:'ig-default-pass',contas:contasPadrao()});assert.equal(ok.ok,true);assert.equal(Object.keys(x.session).length,1);assert.equal(vaza(ok),false);assert.equal(vaza(x.local),false);
  await x.call({tipo:'ESTUDIO_MAT_CANCEL',ownerKey:OWNER,jobId:id});assert.equal(Object.keys(x.session).length,0);assert.equal((await x.status()).status,'cancelado');
});
test('erro ao iniciar depois de criar o cofre apaga o cofre',async()=>{
  const x=await fixture();x.context.chrome.tabs.update=async()=>{throw Error('aba fechada');};
  const r=await x.start();assert.equal(r.ok,false);assert.equal(Object.keys(x.session).length,0);assert.equal(Object.keys(x.local).length,0);
});
test('Google pedindo verificação, e-mail errado ou erro para tudo e pede ação do usuário, sem repetir senha',async()=>{
  const cenarios=[
    ['2FA',()=>({doc:docDe({[SEL.desafio]:[el({})]}),loc:{origin:'https://accounts.google.com',pathname:'/v3/signin/challenge/totp'}}),/verificação/],
    ['outra conta',()=>({doc:docDe({[SEL.ativo]:[el({attrs:{'data-email':'outra@gmail.com'}})]}),loc:{origin:'https://accounts.google.com',pathname:'/v3/signin/challenge/pwd'}}),/outra conta/],
    ['erro visível',()=>({doc:docDe({[SEL.alerta]:[el({text:'Senha incorreta'})]}),loc:{origin:'https://accounts.google.com',pathname:'/'}}),/erro no login/]];
  for(const [nome,montar,re] of cenarios){
    const x=await fixture();await x.start();const {doc,loc}=montar();
    x.tabs.find(t=>t.id===11).url='https://www.instagram.com/accounts/emailsignup/';
    await x.drain(2);const gmail=x.tabs.find(t=>t.url?.startsWith('https://mail.google.com'));gmail.url='https://accounts.google.com/v3/signin';x.world.doc=doc;x.world.loc=loc;
    await x.drain(4);const j=x.job();assert.equal(j.status,'aguardando',nome);assert.match(j.nota,re,nome);
    assert.equal(x.chamadas.scripts.filter(s=>s.args?.[1]==='gmail-pass-1').length,1,nome+': a senha do Google é entregue no máximo uma vez');
    assert.equal(vaza(j),false);
  }
});
test('login Google: preenche e-mail uma vez, confere a conta antes da senha e envia a senha só para a conta exata',async()=>{
  const x=await fixture();await x.start();await x.drain(2);const gmail=x.tabs.find(t=>t.url?.startsWith('https://mail.google.com'));gmail.url='https://accounts.google.com/v3/signin';
  const idInput=el({}),next=el({});
  x.world.loc={origin:'https://accounts.google.com',pathname:'/v3/signin/identifier'};x.world.doc=docDe({[SEL.emailInput]:[idInput],[SEL.emailNext]:[next]});
  await x.drain(2);assert.equal(idInput._v,'ana@gmail.com');assert.equal(next.clicked,1);
  // Wrong account on the password screen: password is never typed.
  const pw=el({}),pnext=el({});x.world.doc=docDe({[SEL.senhaInput]:[pw],[SEL.senhaNext]:[pnext],[SEL.ativo]:[el({attrs:{'data-email':'bia@gmail.com'}})]});
  await x.drain(3);assert.equal(pw._v,'');assert.equal(pnext.clicked,0);assert.equal(x.job().status,'aguardando');
});
test('Gmail: só lê o código da conta aberta confirmada, com remetente/destinatário do Instagram e do cadastro atual',async()=>{
  const x=await fixture();await x.start();await x.drain(2);
  const inicio=x.job().inicioConta,busca='#search/'+encodeURIComponent('from:(security@mail.instagram.com OR no-reply@mail.instagram.com) to:ana@gmail.com after:'+Math.floor(inicio/1000-5));
  const gmailTab=x.tabs.find(t=>t.url?.startsWith('https://mail.google.com'));
  const roda=(args,doc,loc)=>{gmailTab.url='https://mail.google.com/mail/u/0/';x.world.doc=doc;x.world.loc={origin:'https://mail.google.com',pathname:'/mail/u/0/',...loc};return x.context.EstudioCadastro.passo({config:{email:'ana@gmail.com'},inicioConta:inicio,gmail:{tabId:gmailTab.id,buscaAberta:true,...args}},{senha:'x'},true);};
  const certa=mensagem();
  assert.equal((await roda({},docDe({[SEL.contas]:[contaGoogle('ana@gmail.com')],[SEL.corpos]:[certa.corpo]}),{hash:busca})).codigo,'123456');
  const outraConta=await roda({},docDe({[SEL.contas]:[contaGoogle('bia@gmail.com')],[SEL.corpos]:[certa.corpo]}),{hash:busca});assert.equal(outraConta.codigo,undefined);assert.match(gmailTab.url,/accounts\.google\.com\/AddSession.*ana%40gmail\.com/);
  const falso=mensagem({remetente:'golpe@exemplo.com'});assert.match((await roda({},docDe({[SEL.contas]:[contaGoogle('ana@gmail.com')],[SEL.corpos]:[falso.corpo]}),{hash:busca})).nota,/remetente/);
  const outroDest=mensagem({para:'bia@gmail.com'});assert.match((await roda({},docDe({[SEL.contas]:[contaGoogle('ana@gmail.com')],[SEL.corpos]:[outroDest.corpo]}),{hash:busca})).nota,/remetente e o destinat/);
  const velha=mensagem({data:inicio-3600000});assert.match((await roda({},docDe({[SEL.contas]:[contaGoogle('ana@gmail.com')],[SEL.corpos]:[velha.corpo]}),{hash:busca})).nota,/Aguardando o novo código|cadastro anterior/);
  velha.msg.attrs['data-internal-date']=String(inicio-3600000);
  const ambigua=mensagem({texto:'Instagram código 123456 ou 654321'});assert.match((await roda({},docDe({[SEL.contas]:[contaGoogle('ana@gmail.com')],[SEL.corpos]:[ambigua.corpo]}),{hash:busca})).nota,/único código/);
  const buscaErrada=await roda({},docDe({[SEL.contas]:[contaGoogle('ana@gmail.com')],[SEL.corpos]:[certa.corpo]}),{hash:'#inbox'});assert.equal(buscaErrada.codigo,undefined);
  const semMsg=await roda({},docDe({[SEL.contas]:[contaGoogle('ana@gmail.com')]}),{hash:busca});assert.equal(semMsg.semMensagem,true);
});
test('código pedido pelo Instagram aciona a leitura do Gmail e o código é entregue só ao Instagram da conta atual',async()=>{
  let pediu=0;const x=await fixture({script:o=>{const a=o.args||[];return a[2]===true?{codigo:'654321',nota:'Código encontrado'}:{pronto:true,nota:'Gmail confirmado'};},
    step:m=>{if(m.etapa!=='cadastro')return {concluido:true};if(!m.codigo&&++pediu===1)return {nota:'Aguardando o código',codigoEmail:true};return m.codigo==='654321'?{concluido:true,nota:'cadastro ok'}:{nota:'sem código'};}});
  await x.start({contas:[contasPadrao()[0]]});await x.drain(60);
  const comCodigo=x.chamadas.mensagens.filter(m=>m.tipo==='ESTUDIO_MAT_STEP'&&m.codigo);assert.ok(comCodigo.length>=1);assert.ok(comCodigo.every(m=>m.id===11&&m.codigo==='654321'));
  assert.equal(x.job().status,'concluido');assert.equal(vaza(x.local),false);assert.equal(Object.keys(x.session).length,0);
});
test('código colado no painel é enviado ao Instagram sem voltar ao e-mail bloqueado',async()=>{
  let consultas=0;
  const x=await fixture({script:o=>o.args?.[2]===true?(consultas++,{bloqueado:true,nota:'Mensagem sem detalhes'}):GMAIL_OK(),
    step:m=>m.etapa!=='cadastro'?{concluido:true}:!m.cadastroEnviado?{andamento:true,cadastroEnviado:true}:m.codigo==='654321'?{concluido:true,nota:'Confirmado'}:{codigoEmail:true}});
  await x.start({contas:[contasPadrao()[0]]});await x.drain(40);
  assert.equal(x.job().emailPendente,true);assert.equal(x.job().status,'aguardando');
  const antes=consultas;
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:x.job().id,codigo:'654321'})).ok,true);
  await x.drain(40);
  assert.equal(x.job().status,'concluido');assert.equal(consultas,antes);
  assert.equal(x.chamadas.mensagens.filter(m=>m.tipo==='ESTUDIO_MAT_STEP'&&m.codigo==='654321').length,1);
});
for(const username of ['ana1','outra'])test('confirmação feita diretamente no Instagram: '+username,async()=>{
  let consultas=0;
  const x=await fixture({script:o=>o.args?.[2]===true?(consultas++,{bloqueado:true,nota:'Mensagem sem detalhes'}):GMAIL_OK(),
    step:m=>m.etapa!=='cadastro'?{concluido:true}:!m.cadastroEnviado?{andamento:true,cadastroEnviado:true}:{codigoEmail:true}});
  await x.start({contas:[contasPadrao()[0]]});await x.drain(40);
  assert.equal(x.job().status,'aguardando');
  const original=x.context.chrome.tabs.sendMessage;
  x.context.chrome.tabs.sendMessage=async(id,m)=>m.tipo==='ESTUDIO_CHECK_INSTAGRAM_SESSION'?{sessionLooksActive:true,username}:original(id,m);
  const antes=consultas,envios=x.chamadas.mensagens.filter(m=>m.tipo==='ESTUDIO_MAT_STEP'&&m.etapa==='cadastro').length;
  await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:x.job().id});await x.drain(40);
  assert.equal(consultas,antes);
  assert.equal(x.chamadas.mensagens.filter(m=>m.tipo==='ESTUDIO_MAT_STEP'&&m.etapa==='cadastro').length,envios,'Não reenvia cadastro nem código já resolvido');
  assert.equal(x.job().status,username==='ana1'?'concluido':'aguardando');
  if(username==='ana1')assert.equal(x.job().emailPendente,undefined);
  else assert.match(x.job().nota,/conta mudou/);
});
test('abrir Gmail da conta só existe para lista ativa e rejeita jobs de outro contexto',async()=>{
  const x=await fixture({script:GMAIL_OK});const r=await x.start();await x.drain(2);
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_GMAIL_OPEN',ownerKey:'outro',jobId:r.job.id})).ok,false);
  const ok=await x.call({tipo:'ESTUDIO_MAT_GMAIL_OPEN',ownerKey:OWNER,jobId:r.job.id});assert.equal(ok.ok,true);
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_GMAIL_OPEN',ownerKey:OWNER,jobId:r.job.id},{url:'https://externo.example',tab:{id:2}})).ignorado,true);
});
test('worker guarda autor/legenda do post, reconstrói o link a partir da chave e rejeita campos forjados',async()=>{
  const x=await fixture({step:()=>({andamento:true})});x.tabs.push({id:11,url:'https://www.instagram.com/',status:'complete'});const orig=x.context.chrome.tabs.sendMessage;x.context.chrome.tabs.sendMessage=async(id,m)=>m.tipo==='ESTUDIO_CHECK_INSTAGRAM_SESSION'?{sessionLooksActive:true,username:'ana'}:orig(id,m);
  const r=await x.call({tipo:'ESTUDIO_MAT_START',ownerKey:OWNER,config:{modo:'existente',username:'ana',bio:'',navegar:true,minutos:5,intervalo:5,curtir:true,salvarPosts:true},tabId:11});
  assert.equal(r.ok,true);await x.drain(4);
  const j0=x.job();const id=j0.id,send=m=>x.call({jobId:id,...m},FROM_IG);
  const forjado=await send({tipo:'ESTUDIO_MAT_POST_INTENT',acao:'curtir',postKey:'p:postA',info:{url:'https://evil.example/x',autor:'ana<script>',legenda:'oi\u0000\n'+'x'.repeat(500)}});
  assert.equal(forjado.permitido,true);
  let item=x.job().interacoes[0];assert.equal(item.url,'https://www.instagram.com/p/postA/');assert.equal(item.autor,'');assert.equal(item.legenda.includes('\u0000'),false);assert.ok(item.legenda.length<=160);
  await send({tipo:'ESTUDIO_MAT_POST_RESULT',acao:'curtir',postKey:'p:postA',confirmado:true});
  const ok=await send({tipo:'ESTUDIO_MAT_POST_INTENT',acao:'salvar',postKey:'reel:Reel99xyz',info:{autor:'Criador_1',legenda:'Pão caseiro'}});assert.equal(ok.permitido,true);
  await send({tipo:'ESTUDIO_MAT_POST_RESULT',acao:'salvar',postKey:'reel:Reel99xyz',confirmado:true});
  const resumo=await x.status();
  assert.deepEqual(resumo.posts.map(p=>[p.acao,p.estado,p.url,p.autor]),[['curtir','confirmado','https://www.instagram.com/p/postA/',''],['salvar','confirmado','https://www.instagram.com/reel/Reel99xyz/','criador_1']]);
  assert.match(resumo.nota,/Post salvo confirmado em reel:Reel99xyz \(@criador_1\) — "Pão caseiro"/);
  assert.equal(resumo.curtidas,1);assert.equal(resumo.salvos,1);
});
test('bloqueio do Instagram marca a rotina, aparece no status e some ao continuar',async()=>{
  const x=await fixture({step:()=>({andamento:true})});x.tabs.push({id:11,url:'https://www.instagram.com/',status:'complete'});const orig=x.context.chrome.tabs.sendMessage;x.context.chrome.tabs.sendMessage=async(id,m)=>m.tipo==='ESTUDIO_CHECK_INSTAGRAM_SESSION'?{sessionLooksActive:true,username:'ana'}:orig(id,m);
  const r=await x.call({tipo:'ESTUDIO_MAT_START',ownerKey:OWNER,config:{modo:'existente',username:'ana',bio:'',navegar:true,minutos:5,intervalo:5},tabId:11});assert.equal(r.ok,true);
  assert.equal(r.job.ritmoHumano,true);await x.drain(3);
  await x.call({tipo:'ESTUDIO_MAT_TAB_PAUSE',jobId:r.job.id,nota:'Instagram limitou',bloqueado:true,acaoBloqueada:true},FROM_IG);
  let s=await x.status();assert.equal(s.status,'aguardando');assert.equal(s.bloqueioInstagram,true);
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:r.job.id})).ok,true);s=await x.status();assert.equal(s.bloqueioInstagram,false);
  // A page cannot forge the flag with a non-boolean value.
  await x.call({tipo:'ESTUDIO_MAT_TAB_PAUSE',jobId:r.job.id,nota:'x',bloqueado:true,acaoBloqueada:'sim'},FROM_IG);assert.equal((await x.status()).bloqueioInstagram,false);
});


test('cadastro com Instagram conectado reutiliza a aba, encerra só a sessão do Instagram e preserva Google',async()=>{
  const x=await fixture({instagramLogado:true});
  x.tabs.push({id:7,url:'https://www.instagram.com/?flo=true',active:true,status:'complete'});
  x.tabs.push({id:8,url:'https://mail.google.com/mail/u/0/',status:'complete'});
  x.world.cookies.push({name:'google-session',value:'connected',domain:'.google.com',path:'/',storeId:'0'});
  const r=await x.start();assert.equal(r.ok,true);assert.equal(r.job.tabId,7);
  assert.equal(x.tabs.length,2);assert.equal(x.tabs[0].url,'https://www.instagram.com/accounts/emailsignup/');assert.equal(x.tabs[1].url,'https://mail.google.com/mail/u/0/');
  assert.ok(x.world.cookies.some(c=>c.domain==='.google.com'));assert.equal(x.world.cookies.some(c=>c.name==='sessionid'),false);
  assert.deepEqual(x.removidos.map(c=>c.name),['sessionid']);assert.equal(x.chamadas.navegacoes.length,1);
});
test('Instagram deslogado: abre o cadastro direto, sem a etapa de troca de conta',async()=>{
  const x=await fixture();x.tabs.push({id:7,url:'https://www.instagram.com/accounts/emailsignup/',active:true,status:'complete'});
  const r=await x.start();assert.equal(r.ok,true);assert.equal(r.job.tabId,7);assert.equal(x.job().trocaConta,undefined);
  assert.equal(x.chamadas.navegacoes.length,0,'já está no cadastro: não recarrega');
});
test('Gmail conectado é reaproveitado sem pedir login nem enviar senha',async()=>{
  const x=await fixture();x.tabs.push({id:8,url:'https://mail.google.com/mail/u/1/',status:'complete'});
  x.world.doc={...docDe({}),title:'Inbox - ana@gmail.com - Gmail'};
  const j={config:{email:'a.na+cadastro@googlemail.com'}};
  const r=await x.context.EstudioCadastro.passo(j,null,false);
  assert.equal(r.pronto,true);assert.equal(j.gmail.tabId,8);assert.equal(x.tabs.length,1);
  assert.ok(x.chamadas.scripts.every(c=>!vaza(c.args)));assert.ok(!x.tabs.some(t=>t.url.includes('accounts.google.com')));
});
test('identidade do Gmail prioriza a caixa ativa, não outra conta listada no menu',async()=>{
  const x=await fixture();x.tabs.push({id:8,url:'https://mail.google.com/mail/u/0/',status:'complete'});
  x.world.doc={...docDe({[SEL.contas]:[contaGoogle('ana@gmail.com'),contaGoogle('bia@gmail.com')]}),title:'Inbox - bia@gmail.com - Gmail'};
  const j={config:{email:'ana@gmail.com'},gmail:{tabId:8}};
  const r=await x.context.EstudioCadastro.passo(j,{senha:'gmail-pass-1'},false);
  assert.equal(r.pronto,undefined);assert.match(x.tabs[0].url,/accounts\.google\.com\/AddSession/);
});
test('assunto com código só é lido após filtrar remetente, destinatário e data do cadastro',async()=>{
  const x=await fixture();x.tabs.push({id:8,url:'https://mail.google.com/mail/u/0/',status:'complete'});
  const row=el({text:'Instagram\n123456 is your Instagram code',kids:{'span[title]':[]}});
  x.world.doc={...docDe({'tr.zA':[row]}),title:'Inbox - ana@gmail.com - Gmail'};
  const inicio=Date.now(),j={config:{email:'ana@gmail.com'},inicioConta:inicio,gmail:{tabId:8}};
  const first=await x.context.EstudioCadastro.passo(j,null,true);assert.equal(first.codigo,undefined);assert.match(x.tabs[0].url,/#search\//);
  x.world.loc.hash=new URL(x.tabs[0].url).hash;
  const result=await x.context.EstudioCadastro.passo(j,null,true);assert.equal(result.codigo,'123456');
});

test('conta com e-mail do Hydra SMS não abre caixa de entrada nem pede permissão e espera o código do painel',async()=>{
  const x=await fixture({perm:false,script:()=>{throw Error('não deveria ler caixa de entrada');},
    step:m=>m.etapa!=='cadastro'?{concluido:true}:!m.cadastroEnviado?{andamento:true,cadastroEnviado:true}:m.codigo==='654321'?{concluido:true,nota:'Confirmado'}:{codigoEmail:true}});
  const r=await x.start({contas:[{email:'zeca@mail.com',username:'zeca1'}]});assert.equal(r.ok,true,r.erro);await x.drain(40);
  assert.equal(x.job().status,'aguardando');assert.equal(x.job().emailPendente,true);
  assert.equal(x.chamadas.scripts.length,0);assert.ok(!x.tabs.some(t=>/mail\.|outlook|accounts\.google/.test(t.url||'')));
  const status=await x.call({tipo:'ESTUDIO_MAT_STATUS',ownerKey:OWNER});assert.equal(status.job.codigoHydra,true);
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:x.job().id,codigo:'654321'})).ok,true);await x.drain(40);
  assert.equal(x.job().status,'concluido');
});
test('retomada com a aba já no formulário de cadastro: a nota sai de "Retomando…" (avança ou para com motivo)',async()=>{
  let vez=0;const x=await fixture({script:GMAIL_OK,step:m=>m.etapa==='cadastro'?(++vez===1?{nota:'Não reconheci no cadastro do Instagram o campo: senha (palavra-passe).'}:{andamento:true,cadastroEnviado:true,nota:'Cadastro enviado.'}):{concluido:true}});
  await x.start();await x.drain(40);let j=x.job();
  assert.equal(j.status,'aguardando');assert.match(j.nota,/Não reconheci/);
  x.tabs.find(t=>t.id===j.tabId).url='https://www.instagram.com/accounts/emailsignup/';
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:j.id,senha:'ig-default-pass'})).ok,true);
  await x.drain(40);j=x.job();
  assert.notEqual(j.nota,'Retomando da etapa pendente…');assert.ok(vez>=2,'o cadastro foi chamado de novo depois de Continuar');
});
test('retomada: uma resposta da aba que nunca chega não trava o Maturador em silêncio',async()=>{
  let pendurar=true;const x=await fixture({script:GMAIL_OK,step:m=>m.etapa==='cadastro'&&pendurar?new Promise(()=>{}):{concluido:true}});
  await x.start();await x.drain(40);let j=x.job();assert.equal(j.status,'ativo');
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_PAUSE',ownerKey:OWNER,jobId:j.id})).ok,true);pendurar=false;
  assert.equal((await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:j.id,senha:'ig-default-pass'})).ok,true);
  await x.drain(80);j=x.job();
  assert.notEqual(j.nota,'Retomando da etapa pendente…','a volta presa da tentativa anterior não pode bloquear a retomada');
});
test('Gmail comprado no Hydra SMS (hydra:true): sem senha, sem permissão do Google e sem abrir o login do Gmail',async()=>{
  const x=await fixture({perm:false,step:m=>m.etapa==='cadastro'?{andamento:true,codigoEmail:true,nota:'Código pedido'}:{concluido:true}});
  const r=await x.start({contas:[{email:'compra.um@gmail.com',username:'ana1',hydra:true}]});assert.equal(r.ok,true,r.nota);
  await x.drain(30);const j=x.job();
  assert.equal(j.lote.contas[0].hydra,true);
  assert.equal(x.tabs.some(t=>/mail\.google|accounts\.google/.test(t.url||'')),false,'não abre Gmail nem login Google');
  assert.equal(x.chamadas.scripts.length,0,'não roda script em aba do Google');
  assert.match(j.nota,/comprado via API/);
});
test('e-mail Gmail comprado na hora entra no lugar do provisório e segue sem login do Gmail',async()=>{
  const x=await fixture({perm:false});
  assert.equal((await x.start({contas:[{email:'comprar-1@mail.com',username:'ana1'}]})).ok,true);await x.drain(10);let j=x.job();
  assert.equal(j.status,'aguardando');assert.ok(j.precisaEmail);
  const r=await x.call({tipo:'ESTUDIO_MAT_EMAIL',ownerKey:OWNER,jobId:j.id,indice:0,email:'nova.compra@gmail.com'});assert.equal(r.ok,true,r.nota);
  j=x.job();assert.equal(j.config.email,'nova.compra@gmail.com');assert.equal(j.lote.contas[0].hydra,true);
  await x.drain(20);assert.equal(x.tabs.some(t=>/mail\.google|accounts\.google/.test(t.url||'')),false);
});
test('@ trocado no cadastro (o escolhido já existia) passa a ser o @ da conta no lote e nas etapas seguintes',async()=>{
  const x=await fixture({script:GMAIL_OK,step:m=>m.etapa==='cadastro'&&!m.cadastroEnviado?{andamento:true,cadastroEnviado:true,usuarioCadastro:'ana1b',nota:'@ana1 indisponível; usando @ana1b'}:{concluido:true}});
  await x.start({contas:[{email:'ana@gmail.com',username:'ana1',senha:'gmail-pass-1'}]});await x.drain(60);const j=x.job();
  assert.equal(j.config.username,'ana1b');assert.equal(j.lote.contas[0].username,'ana1b');
  assert.ok(x.chamadas.identidades.includes('ana1b'),'a conferência da conta usa o @ novo');
});
test('Criar conta: depois do cadastro só foto e bio mudam no perfil (sem etapa de @ ou de nome)',async()=>{
  const x=await fixture();
  const {etapas,config}=x.context.EstudioMaturadorCore.validar({...base,foto:'',bio:'Minha bio',novoUsuario:'outro_nome',nomePerfil:'Outro Nome',username:'ana1',email:'ana@gmail.com'});
  assert.equal(JSON.stringify(etapas.map(e=>e.id)),JSON.stringify(['cadastro','bio']));assert.equal(config.novoUsuario,'');assert.equal(config.nomePerfil,'');assert.equal(config.nome,'Ana');
});


test('login após código tem uma tentativa, preserva etapas e continua após conferência manual',async()=>{
 let manual=false,loginEnviado=0,agora=100000;
 const x=await fixture({script:o=>o.args?.[2]?{codigo:'654321'}:{pronto:true},step:m=>{
  if(m.tipo==='ESTUDIO_MAT_LOGIN'){if(m.consultar)return {login:!manual,sessaoAtiva:manual};loginEnviado++;return {loginEnviado:true,andamento:true};}
  if(m.etapa==='cadastro')return manual?{concluido:true}:m.codigo?{andamento:true}:{cadastroEnviado:true,codigoEmail:true};
  return {concluido:true};
 }});
 x.context.Date=class extends Date{static now(){return agora;}};x.world.identidade='Entre no Instagram neste perfil.';
 await x.start({contas:[{email:'ana@gmail.com',username:'ana1',pulaLogin:true}]});await x.drain(25);
 assert.equal(loginEnviado,1);assert.equal(x.job().status,'ativo');assert.equal(x.job().etapas.find(e=>e.id==='cadastro').status,'executando');
 agora+=30001;await x.drain(20);assert.equal(x.job().status,'aguardando');assert.equal(loginEnviado,1);assert.equal(x.job().etapas.find(e=>e.id==='bio').status,'pendente');assert.equal(vaza(await x.status()),false);
 manual=true;x.world.identidade=null;await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:x.job().id});await x.drain(35);
 assert.equal(x.job().status,'concluido');assert.equal(loginEnviado,1);assert.ok(x.job().etapas.every(e=>e.status==='concluido'));
});

test('sessão em outra conta pausa sem tentar substituir o login',async()=>{
 const x=await fixture({script:GMAIL_OK,step:()=>({cadastroEnviado:true,concluido:true})});x.world.identidade='A conta conectada mudou.';
 await x.start({contas:[{email:'ana@gmail.com',username:'ana1',pulaLogin:true}]});await x.drain(20);
 assert.equal(x.job().status,'aguardando');assert.equal(x.chamadas.mensagens.filter(m=>m.tipo==='ESTUDIO_MAT_LOGIN').length,0);
 assert.equal(x.job().etapas.find(e=>e.id==='cadastro').status,'pendente');
});

test('retomada do auxiliar mantém o mesmo cadastro e ignora conta já confirmada',async()=>{const x=await fixture({script:GMAIL_OK,step:()=>({andamento:true,nota:'Aguardando confirmação'})});await x.start({contas:[{email:'ana@gmail.com',username:'ana1',pulaLogin:true}]});const id=x.job().id;x.job().status='concluido-com-erros';x.job().etapas.find(e=>e.id==='cadastro').status='erro';const r=await x.call({tipo:'ESTUDIO_MAT_RETRY_PENDING',ownerKey:OWNER,senha:'ig-default-pass'});assert.equal(r.ok,true);assert.equal(r.job.id,id);assert.equal(r.job.status,'ativo');assert.equal(r.job.etapas[0].status,'pendente');x.job().etapas.find(e=>e.id==='cadastro').status='concluido';const antes=JSON.stringify(x.job()),segundo=await x.call({tipo:'ESTUDIO_MAT_RETRY_PENDING',ownerKey:OWNER,senha:'ig-default-pass'});assert.equal(segundo.criada,true);assert.equal(JSON.stringify(x.job()),antes);});

test('Gmail comprado aparece como código API no resumo e cinco contas seguem sem Continuar',async()=>{const x=await fixture({perm:false,step:m=>m.etapa==='cadastro'?(m.codigo?{concluido:true,cadastroEnviado:true,nota:'Conta criada'}:{cadastroEnviado:true,codigoEmail:true}):{concluido:true}});const contas=Array.from({length:5},(_,i)=>({email:'comprar-'+(i+1)+'@mail.com',username:'lote'+i,pulaLogin:true}));const fotos=['data:image/jpeg;base64,YWJj','data:image/jpeg;base64,ZGVm'];assert.equal((await x.start({contas,config:{...base,fotosFeed:fotos}})).ok,true);const enviados=new Set(),pedidos=Array.from({length:5},(_,i)=>({id:'sirius-'+String(i+1).padStart(64,'0'),email:'lote'+i+'@gmail.com',status:'received',codigo:'77777'+i})),api=apiComSirius(async path=>path==='sirius-mail/pedidos'?{pedidos}:path==='hydrasms/pedidos'?{pedidos:[]}:pedidos.find(p=>path.endsWith(p.id.slice(7))));for(let i=0;i<5;i++){await x.drain(30);let j=await x.status();assert.equal(j.precisaEmail.indice,i);assert.equal((await x.call({tipo:'ESTUDIO_MAT_EMAIL',ownerKey:OWNER,jobId:j.id,indice:i,email:'lote'+i+'@gmail.com'})).ok,true);await x.drain(30);j=await x.status();assert.equal(j.codigoHydra,true);assert.equal(j.lote.contas[i].hydra,true);assert.equal(j.email,'lote'+i+'@gmail.com');assert.equal(loteEmailApi(j),true);const msg=await entregarCodigoHydra({job:j,api,enviados,enviar:async codigo=>{assert.equal(codigo,'77777'+i);assert.equal((await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:j.id,codigo})).ok,true);}});assert.match(msg,/enviado ao Instagram/);await x.drain(40);}const j=await x.status();assert.equal(j.status,'concluido');assert.equal(j.lote.contas.length,5);assert.ok(j.lote.contas.every(c=>c.etapas.some(e=>e.id==='cadastro'&&e.status==='concluido')));assert.equal(x.tabs.some(t=>/mail.google|accounts.google/.test(t.url)),false);assert.deepEqual(x.chamadas.mensagens.filter(m=>m.etapa==='foto').map(m=>m.config.foto),[fotos[0],fotos[1],fotos[0],fotos[1],fotos[0]]);});
test('cadastro já confirmado na sessão continua pelo status sem clicar e respeita pausa ou bloqueio',async()=>{const x=await fixture({perm:false,step:m=>m.etapa==='cadastro'?{codigoEmail:true,cadastroEnviado:true}:{concluido:true}});await x.start({contas:[{email:'comprado@gmail.com',username:'ana1',hydra:true}]});await x.drain(20);const real=x.context.chrome.tabs.sendMessage;x.context.chrome.tabs.sendMessage=async(id,m)=>m.tipo==='ESTUDIO_CHECK_INSTAGRAM_SESSION'?{sessionLooksActive:true,username:'ana1'}:real(id,m);let j=x.job();j.status='pausado';assert.equal((await x.status()).status,'pausado');j.status='aguardando';j.bloqueioInstagram=true;assert.equal((await x.status()).status,'aguardando');delete j.bloqueioInstagram;j.confirmacaoEmail={estado:'enviando',email:j.config.email};assert.equal((await x.status()).status,'ativo');await x.drain(30);assert.equal((await x.status()).status,'concluido');});

test('sessão já confirmada encerra a espera pelo código mesmo com atraso da API e sem painel aberto',async()=>{
 const x=await fixture({perm:false,step:m=>m.etapa==='cadastro'?{codigoEmail:true,cadastroEnviado:true}:{concluido:true}});
 await x.start({contas:[{email:'comprado@gmail.com',username:'ana1',hydra:true}],config:{...base,bio:''}});await x.drain(20);
 const j=x.job();assert.equal(j.status,'aguardando');j.autoRetomar=true;
 const original=x.context.chrome.tabs.sendMessage;
 x.context.chrome.tabs.sendMessage=async(id,m)=>m.tipo==='ESTUDIO_CHECK_INSTAGRAM_SESSION'?{sessionLooksActive:true,username:'ana1'}:original(id,m);
 x.world.identidade='Sessão não confirmada';
 x.events.alarm({name:'estudio-maturador-tick'});await x.tick();await x.tick();
 assert.equal(x.job().status,'ativo');
 await x.drain(3);
 assert.equal(x.job().etapas.find(e=>e.id==='cadastro').status,'concluido');
 assert.equal(x.job().emailPendente,undefined);
 assert.equal(x.job().confirmacaoEmail.estado,'confirmado');
});

test('botão da dock confirma o cadastro já conectado e segue para a etapa seguinte',async()=>{
 const x=await fixture({perm:false,step:m=>m.etapa==='cadastro'?{codigoEmail:true,cadastroEnviado:true}:{concluido:true}});
 await x.start({contas:[{email:'comprado@gmail.com',username:'ana1',hydra:true}]});await x.drain(20);
 const original=x.context.chrome.tabs.sendMessage;
 x.context.chrome.tabs.sendMessage=async(id,m)=>m.tipo==='ESTUDIO_CHECK_INSTAGRAM_SESSION'?{sessionLooksActive:true,username:'ana1'}:original(id,m);
 x.world.identidade='Sessão não confirmada';
 const r=await x.call({tipo:'ESTUDIO_MAT_DOCK_NEXT',jobId:x.job().id,etapa:'cadastro',indice:0},FROM_IG);
 assert.equal(r.ok,true);assert.equal(x.job().etapas[0].status,'concluido');assert.equal(x.job().emailPendente,undefined);
 assert.equal(x.job().confirmacaoEmail.estado,'confirmado');
});

test('botão da dock pula cadastro sem sessão apenas nesta conta e avança a fila',async()=>{
 const x=await fixture({perm:false,step:m=>m.etapa==='cadastro'?{codigoEmail:true,cadastroEnviado:true}:{concluido:true}});
 await x.start({contas:[{email:'comprado@gmail.com',username:'ana1',hydra:true},{email:'comprado@gmail.com',username:'ana2',hydra:true}]});await x.drain(20);
 const id=x.job().id;
 const r=await x.call({tipo:'ESTUDIO_MAT_DOCK_NEXT',jobId:id,etapa:'cadastro',indice:0},FROM_IG);
 assert.equal(r.ok,true);assert.equal(x.job().lote.contas[0].status,'concluido-com-erros');
 assert.equal(x.job().lote.contas[0].resultado.etapas[0].status,'erro');
 await x.drain(10);assert.equal(x.job().lote.indice,1);assert.equal(x.job().config.username,'ana2');
 const stale=await x.call({tipo:'ESTUDIO_MAT_DOCK_NEXT',jobId:id,etapa:'cadastro',indice:0},FROM_IG);
 assert.equal(stale.ok,false);
});

test('botão da dock registra etapa comum como pulada e continua sem repeti-la',async()=>{
 const x=await fixture({step:m=>m.etapa==='bio'?{andamento:true,nota:'Aguardando bio'}:{concluido:true}});
 x.tabs.push({id:11,url:'https://www.instagram.com/',status:'complete'});
 const r=await x.call({tipo:'ESTUDIO_MAT_START',ownerKey:OWNER,config:{modo:'existente',username:'ana',bio:'Minha bio',navegar:false},tabId:11});
 assert.equal(r.ok,true);await x.drain(3);
 const next=await x.call({tipo:'ESTUDIO_MAT_DOCK_NEXT',jobId:x.job().id,etapa:'bio',indice:null},FROM_IG);
 assert.equal(next.ok,true);assert.equal(x.job().etapas[0].status,'erro');assert.equal(x.job().etapas[0].pulada,true);
 await x.drain(5);assert.equal(x.job().status,'concluido-com-erros');
});

test('Sirius prepara cada conta antes do envio no Instagram, mesmo usando o mesmo e-mail',async()=>{
 const passos=[];const x=await fixture({script:GMAIL_OK,step:m=>{passos.push(m);return m.etapa==='cadastro'&&!m.codigo?{codigoEmail:true,cadastroEnviado:true,nota:'aguardando'}:{concluido:true};}});
 const contas=[{email:'sirius@gmail.com',username:'sirius1',hydra:true,pulaLogin:true},{email:'sirius@gmail.com',username:'sirius2',hydra:true,pulaLogin:true}];
 const r=await x.start({config:{...base,sirius:true},contas});assert.equal(r.ok,true);await x.drain();let j=await x.status();assert.equal(j.status,'aguardando');assert.equal(j.precisaEmail.reutilizar,true);assert.equal(passos.length,0);
 await x.call({tipo:'ESTUDIO_MAT_EMAIL',ownerKey:OWNER,jobId:j.id,indice:0,email:contas[0].email,preparado:true});await x.drain();j=await x.status();assert.equal(j.codigoHydra,true);assert.equal(j.precisaEmail,null);assert.ok(passos.length>0);
 await x.call({tipo:'ESTUDIO_MAT_RESUME',ownerKey:OWNER,jobId:j.id,codigo:'123456'});await x.drain();j=await x.status();assert.equal(j.lote.indice,1);assert.equal(j.precisaEmail.reutilizar,true);assert.equal(j.status,'aguardando');assert.equal(passos.filter(m=>m.config?.username==='sirius2').length,0);
});
