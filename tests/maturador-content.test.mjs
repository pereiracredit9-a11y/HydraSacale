import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../extensao-story/maturador-content.js',import.meta.url),'utf8');
async function fixture({hidden=true,bio='Minha bio',globais={}}={}){
  let agora=100000;const timers=[],messages=[],scrolls=[];const doc={visibilityState:hidden?'hidden':'visible',hidden,querySelectorAll:()=>[],querySelector:()=>null};
  const chrome={runtime:{id:'teste',onMessage:{addListener(){}},sendMessage:async m=>{messages.push(m);return m.tipo==='ESTUDIO_MAT_ACCOUNT'?{ok:true,identity:{username:'ana',userId:'1',biography:bio,checkedAt:agora}}:m.tipo==='ESTUDIO_MAT_POST_INTENT'?{ok:true,permitido:true,texto:'Texto autorizado'}:{ok:true};}}};
  class FakeDate extends Date{static now(){return agora;}}
  class Area{set value(v){this._value=v;}get value(){return this._value||'';}}
  const loc={origin:'https://www.instagram.com',pathname:'/'};const context=vm.createContext({chrome,document:doc,location:loc,URL,Date:FakeDate,Set,Promise,Number,Error,Math,Event,HTMLTextAreaElement:Area,HTMLInputElement:{prototype:Object.defineProperty({},'value',{set(v){this.value=v;},get(){return this.value||'';}})},innerHeight:900,window:{scrollBy:r=>scrolls.push(r)},getComputedStyle:()=>({visibility:'visible'}),setTimeout:f=>{timers.push(f);return timers.length;},clearTimeout(){},...globais});
  vm.runInContext(source.replace('  chrome.runtime.onMessage.addListener','  aviso=()=>{}; globalThis.testApi={state,conta,cadastro,entradaAposCadastro,arquivoFoto,foto,bio,navegar,interagir,seguir,comentarPost,profissional,novaConta,abrirPeloMenu,preencherCadastro};\n  chrome.runtime.onMessage.addListener'),context);
  const api=context.testApi;api.state.jobId='job';api.state.identity={username:'ana',userId:'1',biography:bio,checkedAt:agora};return {api,loc,timers,messages,scrolls,doc,chrome,advance:n=>{agora+=n;},flush:()=>new Promise(r=>setTimeout(r,0))};
}

test('PT-PT: profissional percorre cartões simples, categoria, confirmação, Agora não e Concluído',async()=>{
  const x=await fixture();x.loc.pathname='/accounts/convert_to_professional_account/';
  x.api.state.identity.accountType=3; // Conversion is already recorded before the last wizard screens.
  let screen=0,selected=false;const calls=[];
  const mk=(innerText,click=()=>{})=>({innerText,disabled:false,getBoundingClientRect:()=>({width:300,height:80}),getAttribute:k=>k==='aria-checked'&&selected?'true':null,querySelectorAll:()=>[],querySelector:()=>null,matches:()=>false,click,dispatchEvent(){}});
  const creator=mk('Criador de conteúdos',()=>{selected=true;calls.push('creator');});
  const next=mk('Seguinte',()=>{if(selected)screen=1;calls.push('next');});
  const category=mk('Blogue pessoal',()=>calls.push('category'));
  const categoryDone=mk('Concluído',()=>{screen=2;calls.push('categoryDone');});
  const confirm=mk('Continuar',()=>{screen=3;calls.push('confirm');});
  const dialog=mk('Mudar para um perfil profissional?');dialog.querySelectorAll=()=>[confirm];
  const skip=mk('Agora não',()=>{screen=4;calls.push('skip');});
  const facebook=mk('Associar ao Facebook',()=>{throw Error('Must not associate Facebook');});
  const done=mk('Concluído',()=>{screen=5;calls.push('done');});
  const texts=['Qual a opção que melhor te descreve?\nCriador de conteúdos\nComercial','Selecionar uma categoria\nBlogue pessoal','Selecionar uma categoria\nMudar para um perfil profissional?','Ligar ao Facebook','O teu perfil de criador/a do Instagram está pronto'];
  x.doc.body={get innerText(){return texts[screen]||'';}};
  x.doc.querySelectorAll=q=>q.startsWith('[role="dialog"]')?(screen===2?[dialog]:[]):q.startsWith('button,')?([next,categoryDone,confirm,skip,done][screen]?[([next,categoryDone,confirm,skip,done][screen]),...(screen===3?[facebook]:[])]:[]):screen===0?[creator,next]:screen===1?[category,categoryDone]:[];
  const m={jobId:'job',etapa:'profissional',config:{username:'ana',tipo:'creator',categoria:'Blog pessoal'}};
  const results=[];for(let i=0;i<6&&screen<5;i++)results.push(await rodarComTimers(x,x.api.profissional(m)));
  assert.equal(screen,5);assert.equal(results.at(-1).concluido,true);
  assert.deepEqual(calls,['creator','next','category','categoryDone','confirm','skip','done']);
});

test('PT-PT: Gosto e Guardar são confirmados sem desfazer interações',async()=>{
  const x=await fixture();let liked=false,saved=false,clicks=0;const box=()=>({width:24,height:24});
  const like={getBoundingClientRect:box,getAttribute:()=>liked?'Não gosto':'Gosto',closest:()=>({click(){liked=true;clicks++;}})};
  const save={getBoundingClientRect:box,getAttribute:()=>saved?'Anular guardar':'Guardar',closest:()=>({click(){saved=true;clicks++;}})};
  const article={getBoundingClientRect:()=>({width:500,top:100,bottom:800}),querySelectorAll:q=>q==='a[href]'?[{href:'https://www.instagram.com/p/postPT/'}]:[like,save]};
  x.doc.querySelectorAll=q=>q==='article,[role="article"]'?[article]:[];
  const m={jobId:'job',config:{username:'ana',curtir:true,salvarPosts:true}};
  await x.api.interagir(m);await x.api.interagir(m);assert.equal(clicks,2);assert.equal(x.messages.filter(m=>m.tipo==='ESTUDIO_MAT_POST_RESULT'&&m.confirmado).length,2);
});
test('a bio é confirmada pela sessão mesmo com a barra lateral compacta e DOM ainda vazio',async()=>{
  const x=await fixture();const r=await x.api.bio({jobId:'job',verificar:true,config:{username:'ana',bio:'Minha bio'}});assert.equal(r.concluido,true);assert.equal(x.messages.length,0);
});
test('a navegação conta tempo e avança em aba oculta quando o segundo plano está habilitado',async()=>{
  const x=await fixture();await x.api.navegar({jobId:'job',config:{username:'ana',minutos:1,intervalo:2,segundoPlano:true}});await x.flush();x.advance(5000);await x.api.state.navegacao.pump();assert.ok(x.api.state.navegacao.segundos>=5);assert.ok(x.scrolls.length>=2);assert.ok(x.messages.some(m=>m.tipo==='ESTUDIO_MAT_PROGRESS'&&m.segundos>=5));
});
test('Explorar por região abre um post da grade sem repetir o mesmo link',async()=>{
  const x=await fixture();x.loc.pathname='/explore/tags/brasil/';let cliques=0;
  const link={href:'https://www.instagram.com/p/PostABC123/',getBoundingClientRect:()=>({width:200,height:200,top:120,bottom:320}),click(){cliques++;}};
  x.doc.querySelectorAll=q=>q==='main a[href]'?[link]:[];
  await x.api.navegar({jobId:'job',config:{username:'ana',destino:'explorar',regiao:'br',minutos:1,intervalo:2,segundoPlano:true}});
  await x.flush();assert.equal(cliques,1);
  x.advance(5000);await x.api.state.navegacao.pump();assert.equal(cliques,1);
});
test('modo em primeiro plano é respeitado e a pausa impede novos avanços',async()=>{
  const x=await fixture();await x.api.navegar({jobId:'job',config:{username:'ana',minutos:1,intervalo:2,segundoPlano:false}});await x.flush();x.advance(5000);await x.api.state.navegacao.pump();assert.equal(x.api.state.navegacao.segundos,0);assert.equal(x.scrolls.length,0);x.api.state.parado=true;await x.api.state.navegacao.pump();assert.equal(x.scrolls.length,0);
});
test('curtir e salvar usam só o artigo identificado e não desfazem interações já feitas',async()=>{
  const x=await fixture();let liked=false,saved=false,likes=0,saves=0;const box=()=>({width:24,height:24});const like={getBoundingClientRect:box,getAttribute:()=>liked?'Descurtir':'Curtir',closest:()=>({click(){liked=true;likes++;}})},save={getBoundingClientRect:box,getAttribute:()=>saved?'Remover dos salvos':'Salvar',closest:()=>({click(){saved=true;saves++;}})};
  const article={getBoundingClientRect:()=>({width:500,top:100,bottom:800}),querySelectorAll:q=>q==='a[href]'?[{href:'https://www.instagram.com/p/postA/'}]:[like,save]};x.doc.querySelectorAll=q=>q==='article,[role="article"]'?[article]:[];const m={jobId:'job',config:{username:'ana',curtir:true,salvarPosts:true}};await x.api.interagir(m);await x.api.interagir(m);assert.equal(likes,1);assert.equal(saves,1);assert.equal(x.messages.filter(m=>m.tipo==='ESTUDIO_MAT_POST_RESULT'&&m.confirmado).length,2);
});
test('Reels sem <article>: identifica o reel pelo endereço, curte/salva e envia autor, legenda e link do post',async()=>{
  const x=await fixture();let liked=false,saved=false;const box=()=>({width:24,height:24,top:200,bottom:230});
  const like={getBoundingClientRect:box,getAttribute:()=>liked?'Descurtir':'Curtir',closest:()=>({click(){liked=true;}})},save={getBoundingClientRect:box,getAttribute:()=>saved?'Remover dos salvos':'Salvar',closest:()=>({click(){saved=true;}})};
  const autor={href:'https://www.instagram.com/criador.top/',closest:()=>null},nav={href:'https://www.instagram.com/explore/',closest:()=>null};
  const legenda={innerText:'Receita rápida de pão caseiro em 10 minutos'};
  const main={querySelectorAll:q=>q==='a[href]'?[nav,autor]:q==='span[dir="auto"],h1'?[legenda]:[like,save]};
  x.doc.querySelectorAll=()=>[];x.doc.querySelector=q=>q==='main'?main:null;
  const ctx=x.api;ctx.state.navegacao={jobId:'job'};
  // location is read by the content script; point it at a reel.
  const loc=x.loc;loc.pathname='/reels/CxYz123abc/';
  await ctx.interagir({jobId:'job',etapa:'navegacao',config:{username:'ana',curtir:true,salvarPosts:true,destino:'reels'}});
  assert.equal(liked&&saved,true);
  const intents=x.messages.filter(m=>m.tipo==='ESTUDIO_MAT_POST_INTENT');assert.equal(intents.length,2);
  assert.equal(intents[0].postKey,'reel:CxYz123abc');assert.deepEqual(JSON.parse(JSON.stringify(intents[0].info)),{url:'https://www.instagram.com/reel/CxYz123abc/',autor:'criador.top',legenda:'Receita rápida de pão caseiro em 10 minutos'});
});
test('quando não há post ou botão, a extensão avisa o motivo no console, no máximo uma vez a cada 30 s',async()=>{
  const x=await fixture();x.loc.pathname='/explore/';x.api.state.navegacao={jobId:'job'};const m={jobId:'job',etapa:'navegacao',config:{username:'ana',curtir:true,destino:'feed'}};
  await x.api.interagir(m);await x.api.interagir(m);
  const avisos=x.messages.filter(a=>a.tipo==='ESTUDIO_MAT_EVENT');assert.equal(avisos.length,1);assert.match(avisos[0].nota,/não encontrei um post na tela/);
  // Post visible but without a like button.
  const article={getBoundingClientRect:()=>({width:500,top:100,bottom:800}),querySelectorAll:q=>q==='a[href]'?[{href:'https://www.instagram.com/p/postB/',closest:()=>null}]:[]};
  x.doc.querySelectorAll=q=>q==='article,[role="article"]'?[article]:[];x.advance(31000);
  await x.api.interagir(m);const ultimo=x.messages.filter(a=>a.tipo==='ESTUDIO_MAT_EVENT').at(-1);assert.match(ultimo.nota,/Não achei o botão de curtir no post p:postB/);
});
function feedSemArtigo(x,{ambiguo=false}={}){
  const rect=top=>({width:24,height:24,top,bottom:top+24});
  const icone=(rotulo,top,estado)=>({getBoundingClientRect:()=>rect(top),getAttribute:()=>estado.v?estado.on:rotulo,closest:()=>({click(){estado.v=true;estado.cliques=(estado.cliques||0)+1;}})});
  const mk=(code,top)=>{const like={v:false,on:'Descurtir'},save={v:false,on:'Remover dos salvos'};const li=icone('Curtir',top,like),sa=icone('Salvar',top,save);
    const footer={querySelectorAll:()=>[]},container={querySelectorAll:q=>q==='a[href]'?[{href:'https://www.instagram.com/p/'+code+'/'}]:[li,sa]};
    li.parentElement=footer;sa.parentElement=footer;footer.parentElement=container;return {li,sa,container,like,save};};
  const A=mk('AAA',300),B=mk('BBB',700),raiz={querySelectorAll:()=>[{href:'https://www.instagram.com/p/AAA/'},{href:'https://www.instagram.com/p/BBB/'}]};
  A.container.parentElement=raiz;B.container.parentElement=raiz;
  if(ambiguo){const comum={querySelectorAll:q=>q==='a[href]'?raiz.querySelectorAll():[]};for(const k of [A,B]){k.li.parentElement=comum;k.sa.parentElement=comum;}comum.parentElement=raiz;}
  x.doc.querySelectorAll=q=>q==='[aria-label]'?[A.li,A.sa,B.li,B.sa]:[];return {A,B};
}
test('Feed sem <article>: acha o post pelos próprios botões, escolhe o mais próximo do centro e não toca no outro',async()=>{
  const x=await fixture();x.api.state.navegacao={jobId:'job'};const {A,B}=feedSemArtigo(x);
  await x.api.interagir({jobId:'job',etapa:'navegacao',config:{username:'ana',curtir:true,salvarPosts:true,destino:'feed'}});
  assert.equal(A.like.cliques,1);assert.equal(A.save.cliques,1);assert.equal(B.like.cliques,undefined);assert.equal(B.save.cliques,undefined);
  assert.deepEqual(x.messages.filter(m=>m.tipo==='ESTUDIO_MAT_POST_INTENT').map(m=>m.postKey),['p:AAA','p:AAA']);
});
test('container ambíguo (dois posts no mesmo bloco) nunca é usado: avisa em vez de agir',async()=>{
  const x=await fixture();x.loc.pathname='/explore/';x.api.state.navegacao={jobId:'job'};const {A}=feedSemArtigo(x,{ambiguo:true});
  await x.api.interagir({jobId:'job',etapa:'navegacao',config:{username:'ana',curtir:true,destino:'feed'}});
  assert.equal(A.like.cliques,undefined);assert.equal(x.messages.filter(m=>m.tipo==='ESTUDIO_MAT_POST_INTENT').length,0);
  assert.match(x.messages.find(m=>m.tipo==='ESTUDIO_MAT_EVENT').nota,/não encontrei um post na tela/);
});
test('aviso de "ação bloqueada" do Instagram para a rotina e sinaliza o bloqueio ao worker',async()=>{
  const x=await fixture();x.doc.querySelectorAll=q=>q==='[role="dialog"],[role="alert"]'?[{getBoundingClientRect:()=>({width:300,height:100}),innerText:'Tente novamente mais tarde. Restringimos determinadas atividades para proteger a comunidade.'}]:[];
  await x.api.navegar({jobId:'job',config:{username:'ana',minutos:1,intervalo:5,segundoPlano:true}});await x.flush();
  const pausa=x.messages.find(m=>m.tipo==='ESTUDIO_MAT_TAB_PAUSE');assert.ok(pausa);assert.equal(pausa.acaoBloqueada,true);assert.equal(pausa.bloqueado,true);assert.match(pausa.nota,/limitou temporariamente/);assert.equal(x.scrolls.length,0);
});
test('ritmo humano varia o intervalo e a rolagem; desligado, mantém o intervalo exato',async()=>{
  const original=Math.random;
  try{
    const proximo=async(ritmoHumano,r)=>{Math.random=()=>r;const x=await fixture();await x.api.navegar({jobId:'job',config:{username:'ana',minutos:5,intervalo:10,segundoPlano:true,ritmoHumano}});await x.flush();return {p:x.api.state.navegacao.proximo,scroll:x.scrolls[0].top};};
    assert.equal((await proximo(false,0)).p,10);
    const curto=await proximo(true,0),longo=await proximo(true,.99);
    assert.ok(curto.p>=2&&curto.p<10&&longo.p>10&&longo.p<20,'intervalo entre 60% e 150% (mais pausa ocasional)');
    assert.notEqual(curto.scroll,(await proximo(false,0)).scroll);
  }finally{Math.random=original;}
});

test('comentário publica o texto devolvido pelo worker e confirma pelo comentário da própria conta',async()=>{
  const x=await fixture(),rect=()=>({width:100,height:30}),comentarios=[];let clicks=0;
  const btn={getBoundingClientRect:rect,innerText:'Publicar',getAttribute:()=>null,click(){clicks++;comentarios.push({querySelectorAll:q=>q==='a[href]'?[{href:'https://www.instagram.com/ana/'}]:[{innerText:input._value}]});}};
  const form={querySelectorAll:()=>[btn]},input={tagName:'TEXTAREA',getBoundingClientRect:rect,getAttribute:()=> 'Adicione um comentário',closest:()=>form,focus(){},dispatchEvent(){},scrollIntoView(){}};
  const post={querySelectorAll:q=>q.startsWith('textarea')?[input]:q==='ul li,[role="listitem"]'?comentarios:[]};
  await x.api.comentarPost({jobId:'job',etapa:'navegacao',config:{username:'ana'}},post,'p:postA');
  assert.equal(input._value,'Texto autorizado');assert.equal(clicks,1);assert.equal(x.messages.at(-1).tipo,'ESTUDIO_MAT_POST_RESULT');assert.equal(x.messages.at(-1).confirmado,true);
});

test('seguir limita o clique ao cabeçalho do perfil autorizado e preserva perfis já seguidos',async()=>{
  const x=await fixture();x.loc.pathname='/virginia/';let cliques=0,rotulo='Seguir';
  const btn={innerText:'Seguir',getBoundingClientRect:()=>({width:100,height:30}),getAttribute:()=>rotulo,click(){cliques++;this.innerText=rotulo='Seguindo';}};
  const header={querySelectorAll:()=>[btn]};x.doc.querySelector=q=>q==='main header'?header:null;
  const m={jobId:'job',perfilSeguir:'virginia',config:{username:'ana',seguir:true,perfisSeguir:'virginia'}};
  assert.equal((await x.api.seguir(m)).estado,'confirmado');assert.equal((await x.api.seguir(m)).estado,'ja-seguia');assert.equal(cliques,1);
  assert.equal((await x.api.seguir({...m,perfilSeguir:'outro'})).erro,true);assert.equal(cliques,1);
  btn.innerText='Seguir';assert.equal((await x.api.seguir({...m,verificar:true})).erro,true);assert.equal(cliques,1);
});


test('tela de perfil lembrado segue Criar nova conta, sem clicar em Continuar o perfil antigo',async()=>{
 const x=await fixture();let novo=0,continuar=0;
 const button=t=>({innerText:t,disabled:false,getBoundingClientRect:()=>({width:200,height:40}),getAttribute:()=>null,click(){if(t==='Criar nova conta')novo++;else continuar++;}});
 const buttons=[button('Continuar'),button('Usar outro perfil'),button('Criar nova conta')];
 x.doc.querySelectorAll=q=>q==='button,[role="button"],a'?buttons:[];
 const pending=x.api.cadastro({jobId:'job',config:{username:'novo_perfil',email:'ana@gmail.com'}});await x.flush();x.timers.shift()();
 const r=await pending;assert.equal(novo,1);assert.equal(continuar,0);assert.equal(r.andamento,true);assert.match(r.nota,/nova conta/);
});

// Conta nova: o feed vem vazio. A rotina vai ao Explorar, abre um post ainda não visitado e age nele.
const rodarComTimers=async(x,p)=>{for(let i=0;i<40;i++){await x.flush();while(x.timers.length)x.timers.shift()();}return p;};
test('feed vazio: fica na página inicial e só avisa (não vai ao Explorar nem abre posts)',async()=>{
  const x=await fixture();let destino='',cliques=0;x.loc.assign=u=>{destino=u;};x.api.state.navegacao={jobId:'job'};
  const link={href:'https://www.instagram.com/p/OUTRO123/',getBoundingClientRect:()=>({width:200,height:200,top:100,bottom:300}),closest:()=>null,click(){cliques++;}};
  x.doc.querySelectorAll=q=>q==='a[href]'?[link]:[];
  await rodarComTimers(x,x.api.interagir({jobId:'job',etapa:'navegacao',config:{username:'ana',curtir:true,destino:'feed'}}));
  assert.equal(destino,'');assert.equal(cliques,0);
  assert.match(x.messages.find(m=>m.tipo==='ESTUDIO_MAT_EVENT').nota,/não encontrei um post na tela/);
});
test('post aberto pelo endereço /p/: curte e depois volta para a grade',async()=>{
  const x=await fixture();x.loc.pathname='/p/NOVO123/';x.api.state.navegacao={jobId:'job',abriuPost:true};let liked=false,fechou=0;
  const box=()=>({width:24,height:24,top:200,bottom:230});
  const like={getBoundingClientRect:box,getAttribute:k=>k==='aria-label'?(liked?'Descurtir':'Curtir'):null,closest:()=>({click(){liked=true;}})};
  const fechar={getBoundingClientRect:box,getAttribute:k=>k==='aria-label'?'Fechar':null,closest:()=>({click(){fechou++;}})};
  const main={querySelectorAll:q=>q==='a[href]'?[]:[like]};
  x.doc.querySelector=q=>q==='main'?main:null;x.doc.querySelectorAll=q=>q==='[aria-label]'?[fechar]:[];
  await rodarComTimers(x,x.api.interagir({jobId:'job',etapa:'navegacao',config:{username:'ana',curtir:true,destino:'feed'}}));
  assert.equal(liked,true);assert.deepEqual(x.messages.filter(m=>m.tipo==='ESTUDIO_MAT_POST_INTENT').map(m=>m.postKey),['p:NOVO123']);assert.equal(fechou,1);
});
test('tela "Qual opção melhor descreve você?" é reconhecida e o cartão Criador de conteúdo é marcado',async()=>{
  const x=await fixture();let marcado=0;
  const vis=()=>({width:300,height:120,top:100,bottom:220});
  const card={innerText:'Criador de conteúdo Melhor para figuras públicas, produtores de conteúdo, artistas e influenciadores.',getBoundingClientRect:vis,getAttribute:()=>null,querySelectorAll:()=>[],querySelector:()=>null,matches:()=>false,dispatchEvent(){},click(){marcado++;}};
  const comercial={...card,innerText:'Comercial Melhor para varejistas, negócios locais, marcas',click(){}};
  const avancar={innerText:'Avançar',disabled:false,getBoundingClientRect:vis,getAttribute:()=>null,querySelectorAll:()=>[],querySelector:()=>null,matches:()=>false,dispatchEvent(){},click(){}};
  x.doc.body={innerText:'Qual opção melhor descreve você?\nCriador de conteúdo\nMelhor para figuras públicas\nComercial\nMelhor para varejistas\nAvançar'};
  x.doc.querySelectorAll=q=>q.startsWith('button,[role="button"],input')?[avancar]:[card,comercial,avancar];
  const r=await rodarComTimers(x,x.api.profissional({jobId:'job',etapa:'profissional',config:{username:'ana',tipo:'creator',categoria:'Blog pessoal'}}));
  assert.equal(marcado,1);assert.doesNotMatch(r.nota,/Não reconheci/);assert.match(r.nota,/tipo de conta/i);
});

// ---- Código de confirmação: reenviar de verdade ----
test('janela "Não recebeu o código?": escolhe "Reenviar código de confirmação" e pede o e-mail novo',async()=>{
  const x=await fixture();let cliques=0;const rect=()=>({width:300,height:50,top:100,bottom:150,left:0});
  const campo={name:'email_confirmation_code',type:'text',placeholder:'',parentElement:null,getAttribute:()=>null,getBoundingClientRect:rect};
  const opcao={innerText:'Reenviar código de confirmação',getBoundingClientRect:rect,getAttribute:()=>null,click(){cliques++;}};
  x.doc.querySelector=q=>q.includes('email_confirmation_code')?campo:null;
  x.doc.querySelectorAll=q=>q.includes('role="dialog"')?[opcao]:[];
  const r=await rodarComTimers(x,x.api.cadastro({jobId:'job',config:{username:'ana'},codigo:'968578'}));
  assert.equal(cliques,1);assert.equal(r.pedirNovoCodigo,true);assert.equal(r.codigoEmail,true);
});
test('código repetido sem avançar: abre o link "Não recebeu o código?" para depois reenviar',async()=>{
  const x=await fixture();let abriu=0;const rect=()=>({width:300,height:50,top:100,bottom:150,left:0});
  const campo={name:'email_confirmation_code',type:'text',placeholder:'',parentElement:null,dispatchEvent(){},focus(){},getAttribute:()=>null,getBoundingClientRect:rect};
  const link={innerText:'Não recebeu o código?',getBoundingClientRect:rect,getAttribute:()=>null,click(){abriu++;}};
  const entrar={innerText:'Continuar',disabled:false,getBoundingClientRect:rect,getAttribute:()=>null,click(){}};
  x.doc.querySelector=q=>q.includes('email_confirmation_code')?campo:null;
  x.doc.querySelectorAll=q=>q.startsWith('button,[role="button"],input[type="submit"]')?[entrar]:q.includes('role="dialog"')?[link]:[];
  const m={jobId:'job',config:{username:'ana'},codigo:'968578'};
  let r;for(let i=0;i<4;i++)r=await rodarComTimers(x,x.api.cadastro(m));
  assert.ok(abriu>=1);assert.match(r.nota,/reenviar/i);
});

// ---- Conta profissional: tenta 5 vezes e pula ----
test('conta profissional: se o Instagram não avança, tenta 5 vezes e pula a etapa',async()=>{
  const x=await fixture();let cta=0;const rect=()=>({width:300,height:50,top:100,bottom:150});
  const mk=(t,extra={})=>({innerText:t,disabled:false,getBoundingClientRect:rect,getAttribute:()=>null,querySelectorAll:()=>[],querySelector:()=>null,matches:()=>false,closest:()=>null,dispatchEvent(){},click(){},...extra});
  const opcao=mk('Blog pessoal'),avancar=mk('Avançar',{click(){cta++;}});
  x.doc.body={innerText:'Qual categoria melhor descreve você?\nBlog pessoal\nAvançar'};
  x.doc.querySelectorAll=q=>q.startsWith('button,[role="button"],input')?[avancar]:[opcao,avancar];
  const m={jobId:'job',etapa:'profissional',config:{username:'ana',tipo:'creator',categoria:'Blog pessoal'}};
  const rs=[];for(let i=0;i<7;i++)rs.push(await rodarComTimers(x,x.api.profissional(m)));
  assert.equal(rs.slice(0,5).every(r=>r.andamento===true),true);
  assert.equal(rs[5].erro,true);assert.match(rs[5].nota,/após 5 tentativas/);assert.ok(cta>=5);
});

async function salvarBio(sessao){
  const x=await fixture({bio:sessao});x.api.state.identity={username:'ana',userId:'1',biography:'Antiga',checkedAt:100000};
  const caixa=()=>({width:200,height:40,top:10,left:10});
  const area={name:'biography',_value:'Antiga',get value(){return this._value;},set value(v){this._value=v;},getBoundingClientRect:caixa,getAttribute:()=>'',dispatchEvent(){},focus(){}};
  const salvar={innerText:'Salvar',textContent:'Salvar',getBoundingClientRect:caixa,getAttribute:()=>null,closest:()=>null,click(){}};
  x.doc.querySelectorAll=s=>s==='textarea'?[area]:/button/.test(s)?[salvar]:[];
  let fim=false;const p=x.api.bio({jobId:'job',config:{username:'ana',bio:'Nova bio'}}).finally(()=>{fim=true;});
  for(let i=0;i<300&&!fim;i++){await x.flush();x.advance(500);x.timers.splice(0).forEach(f=>f());}
  return p;
}
test('bio salva e confirmada pela sessão não recarrega a página',async()=>{
  const r=await salvarBio('Nova bio');assert.equal(r.concluido,true);assert.equal(r.recarregar,undefined);
});
test('bio sem confirmação da sessão recarrega para conferir',async()=>{
  const r=await salvarBio('Antiga');assert.equal(r.recarregar,true);assert.equal(r.concluido,undefined);
});

// ---- troca de conta pelo menu do Instagram (sem sair da conta atual) ----
function botao(texto,{href=null,label=null,hidden=false}={}){
  const b={innerText:texto,href,clicks:0,getAttribute:n=>n==='aria-label'?label:n==='href'?href:null,getBoundingClientRect:()=>({width:hidden?0:40,height:hidden?0:20}),click(){b.clicks++;},closest(){return b;}};return b;
}
function tela(x,elementos){x.doc.querySelectorAll=q=>elementos.filter(e=>{
  if(q.startsWith('a[href*="/accounts/emailsignup"]'))return /\/accounts\/emailsignup/.test(e.href||'');
  if(q==='svg[aria-label]')return !!e.svg;
  if(/^a\[href="/.test(q))return q==='a[href="'+e.href+'"]';
  return !e.svg;
});}
test('nova conta: tela de cadastro já aberta é aceita sem clicar em nada',async()=>{
  const x=await fixture();x.loc.pathname='/accounts/emailsignup/';tela(x,[]);
  assert.equal(x.api.novaConta().pronto,true);
});
test('nova conta: prefere "Criar nova conta" e nunca clica em Sair',async()=>{
  const x=await fixture();const sair=botao('Sair'),criar=botao('Criar nova conta'),existente=botao('Entrar em uma conta existente');tela(x,[sair,existente,criar]);
  const r=x.api.novaConta();assert.equal(r.andamento,true);assert.equal(criar.clicks,1);assert.equal(existente.clicks,0);assert.equal(sair.clicks,0);
});
test('nova conta: segue Mais → Trocar de conta → Adicionar conta → Cadastre-se',async()=>{
  const x=await fixture();
  const mais=botao('Mais');tela(x,[mais,botao('Sair')]);assert.equal(x.api.novaConta().andamento,true);assert.equal(mais.clicks,1);
  const trocar=botao('Trocar de conta');tela(x,[trocar,botao('Sair')]);x.api.novaConta();assert.equal(trocar.clicks,1);
  const add=botao('Adicionar conta');tela(x,[add]);x.api.novaConta();assert.equal(add.clicks,1);
  x.loc.pathname='/accounts/login/';const cad=botao('Cadastre-se',{href:'/accounts/emailsignup/'});tela(x,[cad]);x.api.novaConta();assert.equal(cad.clicks,1);
});
test('nova conta: menu Mais pelo ícone de configurações em barra compacta',async()=>{
  const x=await fixture();const icone=botao('',{label:'Configurações'});icone.svg=true;tela(x,[icone]);
  assert.equal(x.api.novaConta().andamento,true);assert.equal(icone.clicks,1);
});
test('nova conta: só "Sair"/"Log out" na tela vira aviso, sem clique',async()=>{
  const x=await fixture();const sair=botao('Sair'),logout=botao('Log out'),oculto=botao('Adicionar conta',{hidden:true});tela(x,[sair,logout,oculto]);
  const r=x.api.novaConta();assert.equal(r.semBotao,true);assert.match(r.nota,/adicionar ou criar conta/i);assert.equal(sair.clicks+logout.clicks+oculto.clicks,0);
});
test('nova conta: verificação do Instagram pausa em vez de tentar contornar',async()=>{
  const x=await fixture();x.loc.pathname='/challenge/123/';tela(x,[botao('Criar nova conta')]);
  assert.equal(x.api.novaConta().bloqueado,true);
});
test('editar perfil pelo menu: sem o link direto, abre o próprio perfil pelo menu',async()=>{
  const x=await fixture();const perfil=botao('Perfil',{href:'/ana/'});tela(x,[perfil]);
  assert.deepEqual({...x.api.abrirPeloMenu('/accounts/edit/','ana')},{ok:true,passo:'perfil'});assert.equal(perfil.clicks,1);
  const editar=botao('Editar perfil',{href:'/accounts/edit/'});tela(x,[editar]);
  assert.deepEqual({...x.api.abrirPeloMenu('/accounts/edit/','ana')},{ok:true,passo:'final'});assert.equal(editar.clicks,1);
});

// ---- Cadastro em português de Portugal (rótulos do print do dono em /accounts/emailsignup/) ----
// O elemento-pai de cada campo traz o texto do formulário inteiro (pior caso): o rótulo próprio do campo vale primeiro.
function formularioPT({semSenha=false,botaoEnviar='Enviar'}={}){
  const rect=()=>({width:300,height:40,top:100,bottom:140,left:400});
  const TEXTO='Começa a usar o Instagram com uma conta da Meta\nNúmero de telemóvel ou e-mail\nPalavra-passe\nData de nascimento\nDia\nMês\nAno\nNome\nNome de utilizador';
  const pai={innerText:TEXTO};
  const input=(rotulo,{placeholder='',type='text'}={})=>{const e={type,name:'',placeholder,id:'',autocomplete:'',value:'',parentElement:pai,getAttribute:()=>null,getBoundingClientRect:rect,closest:s=>s==='label'?{innerText:rotulo}:null,dispatchEvent(){return true;}};return e;};
  const email=input('Número de telemóvel ou e-mail'),senha=input('Palavra-passe',{type:'password'}),nome=input('Nome',{placeholder:'Nome completo'}),usuario=input('Nome de utilizador');
  const inputs=semSenha?[email,nome,usuario]:[email,senha,nome,usuario];
  const listas={};
  const combo=(rotulo,opcoes)=>{const box={innerText:rotulo,getAttribute:n=>n==='aria-controls'?'lista-'+rotulo:n==='aria-expanded'?'false':null,getBoundingClientRect:rect,dispatchEvent(){return true;}};
    listas['lista-'+rotulo]={querySelectorAll:q=>q==='[role="option"]'?opcoes.map(t=>({innerText:t,scrollIntoView(){},dispatchEvent(ev){if(ev.type==='click')box.innerText=t;return true;}})):[]};return box;};
  const meses=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const combos=[combo('Dia',Array.from({length:31},(_,i)=>String(i+1))),combo('Mês',meses),combo('Ano',Array.from({length:100},(_,i)=>String(2026-i)))];
  let enviado=0;const enviar={innerText:botaoEnviar,disabled:false,getBoundingClientRect:rect,getAttribute:()=>null,click(){enviado++;}};
  const doc={body:{innerText:TEXTO},getElementById:id=>listas[id]||null,querySelector:q=>q==='h1,h2,[role="heading"]'?{innerText:'Começa a usar o Instagram com uma conta da Meta'}:null,
    querySelectorAll:q=>q==='input'?inputs:q.includes('combobox')?combos:q.startsWith('button,[role="button"],input')?[enviar]:[]};
  return {doc,email,senha,nome,usuario,combos,enviados:()=>enviado};
}
const EVENTOS={PointerEvent:class{constructor(t){this.type=t;}},MouseEvent:class{constructor(t){this.type=t;}}};
const CFG_PT={username:'nova_conta',email:'nova@mail.com',nome:'Ana Lima',nascimento:'2000-03-15'};

test('cadastro: texto de código no contêiner não transforma o campo de e-mail em confirmação',async()=>{
  const x=await fixture({globais:EVENTOS_REAIS}),f=formularioMeta();Object.assign(x.doc,f.doc);x.loc.pathname='/accounts/emailsignup/';
  f.email.parentElement.innerText+='\nVocê receberá um código de confirmação após enviar.';
  const r=await rodarComTimers(x,x.api.cadastro({jobId:'job',etapa:'cadastro',config:CFG_PT,senha:'Senha-forte-1',prepararCadastro:true}));
  assert.equal(r.codigoEmail,undefined);assert.equal(f.email.value,CFG_PT.email);assert.equal(r.cadastroPreparado,true);assert.equal(f.enviou(),0);
});

test('cadastro: prepara campos e nascimento sem enviar até a vez autorizada',async()=>{
  const x=await fixture({globais:EVENTOS_REAIS}),f=formularioMeta();Object.assign(x.doc,f.doc);x.loc.pathname='/accounts/emailsignup/';
  const m={jobId:'job',etapa:'cadastro',config:CFG_PT,senha:'Senha-forte-1'};
  const preparado=await rodarComTimers(x,x.api.cadastro({...m,prepararCadastro:true}));
  assert.equal(preparado.cadastroPreparado,true);assert.equal(preparado.codigoEmail,undefined);assert.equal(preparado.cadastroEnviado,undefined);assert.equal(f.enviou(),0);
  assert.deepEqual(f.combos.map(c=>c.innerText),['15','março','2000']);
  const enviado=await rodarComTimers(x,x.api.cadastro(m));assert.equal(enviado.cadastroEnviado,true);assert.equal(f.enviou(),1);
});

test('preenchimento progressivo foca, digita em etapas e só envia com campos e data completos',async()=>{
  const x=await fixture({globais:EVENTOS_REAIS}),f=formularioMeta();Object.assign(x.doc,f.doc);x.loc.pathname='/accounts/emailsignup/';
  const valores=[],focos=[];
  for(const [nome,campo]of [['email',f.email],['nome',f.nome],['usuario',f.usuario],['senha',f.senha]]){
    campo.focus=()=>focos.push(nome);campo.dispatchEvent=ev=>{if(ev.type==='input')valores.push([nome,campo.value]);return true;};
  }
  let feito=false,result;const p=x.api.cadastro({jobId:'job',etapa:'cadastro',config:{...CFG_PT,ritmoHumano:true},senha:'Senha-teste-1'}).then(r=>{feito=true;result=r;});
  for(let i=0;i<250&&!feito;i++){await x.flush();x.timers.splice(0).forEach(fn=>fn());}
  await p;assert.equal(result.cadastroEnviado,true);assert.equal(f.enviou(),1);assert.deepEqual(focos,['email','nome','usuario','senha']);
  assert.ok(valores.some(([k,v])=>k==='email'&&v==='n'));assert.ok(valores.some(([k,v])=>k==='email'&&v===CFG_PT.email));
  assert.deepEqual(f.combos.map(c=>c.innerText),['15','março','2000']);
  assert.ok(!x.messages.some(m=>JSON.stringify(m).includes('Senha-teste-1')));
});

test('pausa e CAPTCHA durante a digitação interrompem sem enviar o cadastro',async()=>{
  for(const tipo of ['pausa','captcha']){
    const x=await fixture(),campo={value:'',getBoundingClientRect:()=>({width:100,height:30}),dispatchEvent(){},focus(){}};
    const p=x.api.preencherCadastro(campo,'email@yandex.com','job',{ritmoHumano:true});
    const erro=assert.rejects(p,tipo==='pausa'?/Preparação pausada/:/verificação/);
    if(tipo==='pausa')x.api.state.parado=true;else x.doc.querySelector=()=>({innerText:'Confirme sua identidade'});
    x.timers.splice(0).forEach(fn=>fn());await erro;assert.equal(campo.value,'');
  }
});

test('cadastro pt-PT: telemóvel/e-mail, palavra-passe, nome e nome de utilizador vão cada um no seu campo',async()=>{
  const x=await fixture({globais:EVENTOS});const f=formularioPT();Object.assign(x.doc,f.doc);x.loc.pathname='/accounts/emailsignup/';
  const r=await rodarComTimers(x,x.api.cadastro({jobId:'job',etapa:'cadastro',config:CFG_PT,senha:'Senha-forte-1'}));
  assert.equal(f.email.value,'nova@mail.com');assert.equal(f.senha.value,'Senha-forte-1');
  assert.equal(f.nome.value,'Ana Lima','"Nome" recebe o nome completo');assert.equal(f.usuario.value,'nova_conta','"Nome de utilizador" recebe o @, não o nome');
  assert.deepEqual(f.combos.map(c=>c.innerText),['15','março','2000'],'Dia, Mês e Ano escolhidos');
  assert.equal(f.enviados(),1);assert.equal(r.cadastroEnviado,true);
});
test('cadastro pt-PT: campo que falta não fica em silêncio, a nota diz qual campo não foi reconhecido',async()=>{
  const x=await fixture({globais:EVENTOS});const f=formularioPT({semSenha:true});Object.assign(x.doc,f.doc);x.loc.pathname='/accounts/emailsignup/';
  const r=await rodarComTimers(x,x.api.cadastro({jobId:'job',etapa:'cadastro',config:CFG_PT,senha:'Senha-forte-1'}));
  assert.match(r.nota,/senha/i);assert.doesNotMatch(r.nota,/e-mail\b.*senha.*nome de usu/i);assert.equal(f.enviados(),0);assert.equal(r.cadastroEnviado,undefined);
});
test('cadastro: tela /accounts/emailsignup/ sem nenhum campo reconhecido avisa os campos que faltaram',async()=>{
  const x=await fixture();x.loc.pathname='/accounts/emailsignup/';x.doc.body={innerText:'Começa a usar o Instagram com uma conta da Meta'};
  const r=await rodarComTimers(x,x.api.cadastro({jobId:'job',etapa:'cadastro',config:CFG_PT,senha:'Senha-forte-1'}));
  assert.match(r.nota,/Não reconheci/);assert.match(r.nota,/e-mail/i);
});

// ---- Rodada 2: botão final "Enviar" (pt-PT), valores conferidos e @ recusado ----
function formularioMeta(opcoes={}){
  const f=formularioPT(opcoes);const rect=()=>({width:300,height:40,top:100,bottom:140,left:400});
  // O "Enviar" da Meta ignora .click() sozinho: só conta com a sequência de ponteiro antes.
  let ponteiro=false,enviou=0,jaTenho=0;
  const enviar={innerText:'Enviar',disabled:false,getBoundingClientRect:rect,getAttribute:()=>null,scrollIntoView(){},dispatchEvent(ev){if(ev.type==='pointerdown')ponteiro=true;return true;},click(){if(ponteiro)enviou++;}};
  const ja={innerText:'Já tenho uma conta',disabled:false,getBoundingClientRect:rect,getAttribute:()=>null,scrollIntoView(){},dispatchEvent(){return true;},click(){jaTenho++;}};
  const alertas=[];const base=f.doc.querySelectorAll;
  f.doc.querySelectorAll=q=>q.startsWith('button,[role="button"],input')?[ja,enviar]:q==='[role="alert"],[aria-live]'?alertas.filter(a=>a.ativo):base(q);
  return {...f,enviou:()=>enviou,jaTenho:()=>jaTenho,alertas};
}
const EVENTOS_REAIS={PointerEvent:class{constructor(t){this.type=t;}},MouseEvent:class{constructor(t){this.type=t;}},window:{scrollBy(){}}};
test('cadastro pt-PT: aperta "Enviar" com clique de verdade e nunca "Já tenho uma conta"',async()=>{
  const x=await fixture({globais:EVENTOS_REAIS});const f=formularioMeta();Object.assign(x.doc,f.doc);x.loc.pathname='/accounts/emailsignup/';
  const r=await rodarComTimers(x,x.api.cadastro({jobId:'job',etapa:'cadastro',config:CFG_PT,senha:'Senha-forte-1'}));
  assert.equal(f.enviou(),1,'Enviar recebeu o clique que a Meta aceita');assert.equal(f.jaTenho(),0);assert.equal(r.cadastroEnviado,true);
  assert.equal(f.nome.value,'Ana Lima');assert.equal(f.usuario.value,'nova_conta');
});
test('cadastro: campo que o Instagram apagou depois de preencher não deixa enviar e a nota diz qual',async()=>{
  const x=await fixture({globais:EVENTOS_REAIS});const f=formularioMeta();Object.assign(x.doc,f.doc);x.loc.pathname='/accounts/emailsignup/';
  Object.defineProperty(f.nome,'value',{get:()=>'',set(){},configurable:true});
  const r=await rodarComTimers(x,x.api.cadastro({jobId:'job',etapa:'cadastro',config:CFG_PT,senha:'Senha-forte-1'}));
  assert.equal(f.enviou(),0);assert.equal(r.cadastroEnviado,undefined);assert.match(r.nota,/nome completo/i);
});
test('cadastro: nome ajustado pelo Instagram continua se não estiver vazio',async()=>{
  const x=await fixture({globais:EVENTOS_REAIS}),f=formularioMeta();Object.assign(x.doc,f.doc);x.loc.pathname='/accounts/emailsignup/';
  let nome='';Object.defineProperty(f.nome,'value',{get:()=>nome,set(v){nome=v?'Valentina Cutai | Le mille ri':'';},configurable:true});
  const r=await rodarComTimers(x,x.api.cadastro({jobId:'job',etapa:'cadastro',config:CFG_PT,senha:'Senha-forte-1'}));
  assert.equal(f.enviou(),1);assert.equal(r.cadastroEnviado,true);assert.equal(f.nome.value,'Valentina Cutai | Le mille ri');
});
test('cadastro: @ recusado pelo Instagram usa a próxima variação, envia e devolve o @ usado para a rotina seguir',async()=>{
  const x=await fixture({globais:EVENTOS_REAIS});const f=formularioMeta();Object.assign(x.doc,f.doc);x.loc.pathname='/accounts/emailsignup/';
  // Rótulo do aviso não confirmado em pt-PT: o campo fica aria-invalid enquanto o @ está ocupado.
  f.usuario.getAttribute=n=>n==='aria-invalid'&&f.usuario.value==='nova_conta'?'true':null;
  const r=await rodarComTimers(x,x.api.cadastro({jobId:'job',etapa:'cadastro',config:CFG_PT,senha:'Senha-forte-1'}));
  assert.notEqual(f.usuario.value,'nova_conta');assert.match(f.usuario.value,/^nova_cont/);
  assert.equal(r.usuarioCadastro,f.usuario.value);assert.equal(f.enviou(),1);assert.match(r.nota,new RegExp('@'+f.usuario.value));
});


test('PT-BR: modal Trocar precede categoria; final criador de conteúdo é reconhecido e concluído',async()=>{
  const x=await fixture();x.loc.pathname='/accounts/convert_to_professional_account/';let tela=0,confirmacoes=0,fins=0;
  const mk=(innerText,click)=>({innerText,disabled:false,getBoundingClientRect:()=>({width:300,height:80}),getAttribute:()=>null,querySelectorAll:()=>[],querySelector:()=>null,matches:()=>false,click,dispatchEvent(){}});
  const continuar=mk('Continuar',()=>{confirmacoes++;tela=1;}),fim=mk('Concluir',()=>{fins++;tela=2;}),dialog=mk('Trocar para um perfil profissional?',()=>{});dialog.querySelectorAll=()=>[continuar];
  x.doc.body={get innerText(){return tela===0?'Selecione uma categoria. Trocar para um perfil profissional? Seu perfil será público.':'Seu perfil de criador de conteúdo do Instagram está pronto. Agora você tem mais feed, acesso ao app para celular. Concluir';}};
  x.doc.querySelectorAll=q=>q.startsWith('[role="dialog"]')?(tela===0?[dialog]:[]):q.startsWith('button,')?[tela===0?continuar:fim]:[];
  const m={jobId:'job',etapa:'profissional',config:{username:'ana',tipo:'creator',categoria:'Blog pessoal'}};
  const primeiro=await rodarComTimers(x,x.api.profissional(m));assert.equal(primeiro.andamento,true);assert.equal(confirmacoes,1);
  const ultimo=await rodarComTimers(x,x.api.profissional({...m,verificar:true}));assert.equal(ultimo.concluido,true);assert.equal(fins,1);
});


test('cadastro: instrução de código junto só ao e-mail não antecipa a confirmação',async()=>{
 const x=await fixture({globais:EVENTOS_REAIS}),f=formularioMeta();Object.assign(x.doc,f.doc);x.loc.pathname='/accounts/emailsignup/';
 f.email.name='emailOrPhone';f.email.parentElement={innerText:'Informe seu email. Um código de confirmação será enviado depois.',querySelectorAll:()=>[f.email]};
 const r=await rodarComTimers(x,x.api.cadastro({jobId:'job',config:CFG_PT,senha:'Senha-forte-1',prepararCadastro:true}));
 assert.equal(r.codigoEmail,undefined);assert.equal(r.cadastroPreparado,true);assert.equal(f.enviou(),0);
});


test('cadastro: autocomplete de código não faz o e-mail virar campo de confirmação',async()=>{
 const x=await fixture({globais:EVENTOS_REAIS}),f=formularioMeta();Object.assign(x.doc,f.doc);x.loc.pathname='/accounts/emailsignup/';f.email.name='emailOrPhone';
 const query=x.doc.querySelector;x.doc.querySelector=q=>q.includes('email_confirmation_code')?f.email:query(q);
 const r=await rodarComTimers(x,x.api.cadastro({jobId:'job',config:CFG_PT,senha:'Senha-forte-1',prepararCadastro:true}));
 assert.equal(r.codigoEmail,undefined);assert.equal(r.cadastroPreparado,true);assert.equal(f.enviou(),0);
});


function loginDoCadastro(x){
 const rect=()=>({width:200,height:40});let cliques=0;
 const campo=()=>({tagName:'INPUT',type:'text',value:'',getBoundingClientRect:rect,getAttribute:()=>null,dispatchEvent(){}});
 const nome=campo(),senha=campo();senha.type='password';const entrar={innerText:'Entrar',disabled:false,getBoundingClientRect:rect,getAttribute:()=>null,click(){cliques++;}};
 x.loc.pathname='/accounts/login/';x.doc.querySelector=q=>q.startsWith('input[name="username"]')?nome:q.startsWith('input[name="password"]')?senha:null;x.doc.querySelectorAll=q=>q.startsWith('button,')?[entrar]:[];
 return {nome,senha,cliques:()=>cliques};
}
test('pós-cadastro: consulta login sem digitar, retoma só quando autorizado e não registra senha',async()=>{
 const x=await fixture(),f=loginDoCadastro(x),m={jobId:'job',config:{username:'ana',ritmoHumano:false}};
 assert.equal((await x.api.entradaAposCadastro({...m,consultar:true})).login,true);assert.equal(f.nome.value,'');assert.equal(f.cliques(),0);
 assert.equal((await x.api.entradaAposCadastro({...m,senha:'Segredo-login-123'})).bloqueado,true);assert.equal(f.cliques(),0);
 const r=await x.api.entradaAposCadastro({...m,autorizado:true,senha:'Segredo-login-123'});assert.equal(r.loginEnviado,true);assert.equal(f.nome.value,'ana');assert.equal(f.senha.value,'Segredo-login-123');assert.equal(f.cliques(),1);assert.ok(!JSON.stringify(x.messages).includes('Segredo-login-123'));
});
test('pós-cadastro: CAPTCHA e 2FA aguardam pessoa, sem enviar login',async()=>{
 for(const route of ['/challenge/verificar/','/accounts/login/two_factor/']){const x=await fixture(),f=loginDoCadastro(x);x.loc.pathname=route;const r=await x.api.entradaAposCadastro({jobId:'job',config:{username:'ana'},senha:'Segredo-login-123',autorizado:true});assert.equal(r.bloqueado,true);assert.equal(f.nome.value,'');assert.equal(f.cliques(),0);}
});


async function fotoSegura({publicacao=false,multiple=false,acionar=true,rota='/accounts/edit/'}={}){
 let listener,enviadas,erradas=0,fetches=0,picker=0,url='https://example.com/antiga.jpg',cliques=0;
 class Transfer{constructor(){this.files=[];this.items={add:f=>this.files.push(f)};}}
 const x=await fixture({globais:{atob,File,Uint8Array,DataTransfer:Transfer,fetch:()=>{fetches++;throw Error('Failed to fetch');}}});
 x.loc.pathname=rota;x.api.state.identity.fotoUrl=url;
 x.chrome.runtime.sendMessage=async m=>m.tipo==='ESTUDIO_MAT_ACCOUNT'?{ok:true,identity:{username:'ana',fotoUrl:url,checkedAt:100000}}:{ok:true};
 const input={accept:'image/png,image/jpeg',multiple,isConnected:true,matches:()=>true,set files(f){enviadas=f;},dispatchEvent(){url='https://example.com/nova.png';}};
 const outro={set files(f){erradas++;}};
 const btn={innerText:'Mudar foto',disabled:false,getAttribute:()=>null,getBoundingClientRect:()=>({width:100,height:40}),click(){cliques++;if(acionar)listener?.({isTrusted:false,target:input,preventDefault(){picker++;}});}};
 const main={querySelectorAll:()=>[btn]};
 x.doc.querySelector=s=>s==='main'?main:s==='input[type="file"][accept*="image"]'?outro:null;
 x.doc.querySelectorAll=s=>s.startsWith('[role="dialog"]')&&publicacao?[{innerText:'Criar nova publicação. Adicionar localização. Marcar pessoas.',getBoundingClientRect:()=>({width:300,height:300})}]:[];
 x.doc.addEventListener=(_n,fn)=>listener=fn;x.doc.removeEventListener=()=>listener=null;
 return {...x,envio:()=>({enviadas,erradas,fetches,picker,cliques}),m:{jobId:'job',config:{username:'ana',foto:'data:image/png;base64,iVBORw0KGgo='}}};
}
test('foto: ignora uploader global de post e usa apenas input acionado pelo avatar, sem fetch',async()=>{
 const x=await fotoSegura(),r=await x.api.foto(x.m),f=x.envio();
 assert.equal(r.concluido,true);assert.equal(f.erradas,0);assert.equal(f.fetches,0);assert.equal(f.picker,1);assert.equal(f.cliques,1);assert.equal(f.enviadas[0].type,'image/png');assert.deepEqual(Buffer.from(await f.enviadas[0].arrayBuffer()),Buffer.from('89504e470d0a1a0a','hex'));
 for(const data of ['https://example.com/foto.jpg','data:text/html;base64,PGgxPg==','data:image/png;base64,!!!'])assert.throws(()=>x.api.arquivoFoto(data),/formato/);
});
test('foto: compositor de publicação ou rota errada bloqueiam antes de clicar e enviar',async()=>{
 for(const args of [{publicacao:true},{rota:'/'}]){const x=await fotoSegura(args);const r=await x.api.foto(x.m);assert.equal(r.bloqueado,true);assert.equal(x.envio().cliques,0);assert.equal(x.envio().enviadas,undefined);assert.equal(x.envio().erradas,0);}
});
test('foto: sem vínculo ao avatar ou input múltiplo não recebe imagem',async()=>{
 for(const args of [{multiple:true},{acionar:false}]){const x=await fotoSegura(args);let terminou=false;const p=x.api.foto(x.m).finally(()=>terminou=true);for(let n=0;n<30&&!terminou;n++){await x.flush();x.advance(250);x.timers.splice(0).forEach(f=>f());}const r=await p;assert.match(r.nota,/Nenhuma imagem foi enviada/);assert.equal(x.envio().enviadas,undefined);assert.equal(x.envio().erradas,0);}
});
test('foto: retomada sem confirmação não repete o envio anterior',async()=>{
 const x=await fotoSegura();const r=await x.api.foto({...x.m,verificar:true});assert.match(r.nota,/envio anterior/);assert.equal(x.envio().cliques,0);assert.equal(x.envio().enviadas,undefined);
});
test('profissional: retoma modal com Continuar em link/span, sem clicar no botão atrás',async()=>{
 const x=await fixture();x.loc.pathname='/accounts/convert_to_professional_account/';let yes=0,no=0;
 const continuar={innerText:'Continuar',children:[],getAttribute:()=>null,getBoundingClientRect:()=>({width:100,height:40}),click(){yes++;}};
 const atras={innerText:'Continuar',getAttribute:()=>null,getBoundingClientRect:()=>({width:100,height:40}),click(){no++;}};
 const dialog={innerText:'Trocar para um perfil profissional? Seu perfil será público.',getBoundingClientRect:()=>({width:500,height:400}),querySelectorAll:()=>[continuar]};
 x.doc.body={innerText:'Selecionar uma categoria. Trocar para um perfil profissional?'};
 x.doc.querySelectorAll=s=>s.startsWith('[role="dialog"]')?[dialog]:s.startsWith('button,')?[atras]:[];
 const r=await x.api.profissional({jobId:'job',verificar:true,config:{username:'ana',tipo:'creator'}});assert.equal(r.andamento,true);assert.equal(yes,1);assert.equal(no,0);
});

test('Sirius prepara fornecedor antes de clicar em Reenviar no Instagram',async()=>{
 const x=await fixture();let cliques=0;const rect=()=>({width:300,height:50,top:100,bottom:150,left:0});
 const campo={name:'email_confirmation_code',type:'text',placeholder:'',parentElement:null,getAttribute:()=>null,getBoundingClientRect:rect},opcao={innerText:'Reenviar código de confirmação',getBoundingClientRect:rect,getAttribute:()=>null,click(){cliques++;}};
 x.doc.querySelector=q=>q.includes('email_confirmation_code')?campo:null;x.doc.querySelectorAll=q=>q.includes('role="dialog"')?[opcao]:[];
 const m={jobId:'job',config:{username:'ana',sirius:true}};
 const antes=await rodarComTimers(x,x.api.cadastro(m));assert.equal(antes.prepararNovoCodigo,true);assert.equal(cliques,0);
 const depois=await rodarComTimers(x,x.api.cadastro({...m,siriusReenvioPronto:true}));assert.equal(depois.pedirNovoCodigo,true);assert.equal(cliques,1);
});

test('profissional reconhece título quebrado em linhas e conclui o assistente',async()=>{const x=await fixture();x.loc.pathname='/accounts/convert_to_professional_account/';let clicks=0;const fim={innerText:'Concluir',disabled:false,getBoundingClientRect:()=>({width:100,height:40}),getAttribute:()=>null,click:()=>clicks++,dispatchEvent(){}};x.doc.body={innerText:'Seu perfil de criador de conteúdo do\nInstagram está pronto\nAgora você tem mais ferramentas.'};x.doc.querySelectorAll=q=>q.startsWith('button,')?[fim]:[];const r=await x.api.profissional({jobId:'job',config:{username:'ana',tipo:'creator'}});assert.equal(r.concluido,true);assert.equal(clicks,1);});
