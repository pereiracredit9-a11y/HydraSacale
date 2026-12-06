import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';

const ler=f=>readFile(new URL('../'+f,import.meta.url),'utf8');
const JPEG='data:image/jpeg;base64,'+Buffer.from('imagem').toString('base64');
const PAINEL={url:'https://hydrascale.vercel.app/painel',tab:{id:5}};
const padraoValido={titulo:'Promo',imageDataUrl:JPEG,mediaType:'image/jpeg',link:'https://exemplo.com/oferta',buttonText:'Ver oferta',style:{x:50,y:70,scale:100,cor:'#ffffff'},mention:{username:'@Marca',x:50,y:40},thumb:JPEG};

async function fixture({conta='ana',aba='ana',publicar={published:true,linkVerified:true}}={}){
  const dados={},chamadas={prepare:[],publish:[],compor:[]},estado={conta,aba,publicar};let ouvinte;
  const chrome={
    runtime:{id:'ext123',onMessage:{addListener:f=>{ouvinte=f;}}},
    storage:{local:{get:async k=>({[k]:dados[k]}),set:async v=>Object.assign(dados,v),remove:async k=>{delete dados[k];}}},
    tabs:{
      get:async id=>id===7?{id:7,url:'https://www.instagram.com/'}:id===8?{id:8,url:'https://example.com/'}:Promise.reject(Error('sem aba')),
      sendMessage:async(id,msg)=>{if(msg.tipo==='ESTUDIO_CHECK_INSTAGRAM_SESSION')return {ok:true,username:estado.aba,sessionLooksActive:true};if(msg.tipo==='ESTUDIO_STORY_PADRAO_COMPOR'){chamadas.compor.push(msg.draft);return {ok:true,composed:{imageDataUrl:JPEG,geometry:{x:.5,y:.7,width:.4,height:.07},mention:{username:'marca',x:.5,y:.4,width:.3,height:.05}}};}}
    }
  };
  const EstudioStoryTransport={
    identity:async()=>({username:estado.conta,nome:'Ana'}),
    prepare:async(tab,msg)=>{chamadas.prepare.push({tab,...msg});return {ok:true,prepared:true,username:msg.expectedUsername};},
    publish:async(tab,msg)=>{chamadas.publish.push({tab,...msg});return estado.publicar;},
  };
  const ctx={chrome,EstudioStoryTransport,crypto:webcrypto,URL,setTimeout,clearTimeout,Promise,Error,Date,Number,String,Object,RegExp,JSON};
  vm.runInNewContext(await ler('extensao-story/story-padrao.js'),ctx);
  const enviar=(msg,sender)=>new Promise(r=>{assert.equal(ouvinte(msg,sender,r),true);});
  const POPUP={id:'ext123',url:'chrome-extension://ext123/popup.html'};
  return {dados,chamadas,estado,enviar,POPUP,api:ctx.EstudioStoryPadrao};
}

test('painel guarda o Story padrão só com campos conhecidos; origem e link inválidos são recusados',async()=>{
  const f=await fixture();
  const r=await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_SALVAR',padrao:{...padraoValido,senha:'123',cookie:'x'}},PAINEL);
  assert.equal(r.ok,true);assert.equal(r.padrao.titulo,'Promo');assert.equal(r.padrao.imageDataUrl,undefined);  // resumo sem a mídia
  const salvo=f.dados.storyPadrao;
  assert.equal(salvo.senha,undefined);assert.equal(salvo.cookie,undefined);
  assert.deepEqual([salvo.link,salvo.buttonText,salvo.mention.username,salvo.mediaType],['https://exemplo.com/oferta','Ver oferta','marca','image/jpeg']);
  assert.equal((await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_SALVAR',padrao:padraoValido},{url:'https://malicioso.com/'})).ok,false);
  assert.match((await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_SALVAR',padrao:{...padraoValido,link:'http://x.com'}},PAINEL)).note,/https/);
  assert.match((await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_SALVAR',padrao:{...padraoValido,buttonText:'x'.repeat(31)}},PAINEL)).note,/30 caracteres/);
});

test('popup posta na conta aberta com o mesmo motor (prepare/publish com expectedUsername da aba)',async()=>{
  const f=await fixture();
  await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_SALVAR',padrao:padraoValido},PAINEL);
  const info=await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_INFO',tabId:7},f.POPUP);
  assert.equal(info.conta.username,'ana');assert.equal(info.padrao.thumb,JPEG);
  const r=await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_POSTAR',tabId:7},f.POPUP);
  assert.deepEqual([r.published,r.username],[true,'ana']);assert.match(r.note,/Publicado em @ana/);
  assert.equal(f.chamadas.prepare.length,1);assert.equal(f.chamadas.publish.length,1);
  const p=f.chamadas.prepare[0];
  assert.equal(p.expectedUsername,'ana');assert.equal(f.chamadas.publish[0].expectedUsername,'ana');assert.equal(f.chamadas.publish[0].draftId,p.draftId);
  assert.deepEqual(p.draft.geometry,{x:.5,y:.7,width:.4,height:.07});assert.equal(p.draft.link,'https://exemplo.com/oferta');
  assert.equal(f.chamadas.compor[0].imageDataUrl,JPEG);
});

test('mesma conta pede confirmação antes de repetir; outra conta posta direto',async()=>{
  const f=await fixture();
  await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_SALVAR',padrao:padraoValido},PAINEL);
  await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_POSTAR',tabId:7},f.POPUP);
  const de_novo=await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_POSTAR',tabId:7},f.POPUP);
  assert.equal(de_novo.jaPublicado,true);assert.equal(f.chamadas.publish.length,1);
  assert.equal((await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_POSTAR',tabId:7,repetir:true},f.POPUP)).published,true);
  assert.equal(f.chamadas.publish.length,2);
  f.estado.conta='bia';f.estado.aba='bia';                                    // trocou de conta no Instagram
  const outra=await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_POSTAR',tabId:7},f.POPUP);
  assert.deepEqual([outra.published,outra.username],[true,'bia']);assert.equal(f.chamadas.prepare.at(-1).expectedUsername,'bia');
});

test('não posta com conta divergente, aba errada, sem padrão ou a partir do painel; envio incerto bloqueia repetição',async()=>{
  const f=await fixture({conta:'bia',aba:'ana'});
  assert.match((await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_POSTAR',tabId:7},f.POPUP)).note,/Nenhum Story padrão/);
  await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_SALVAR',padrao:padraoValido},PAINEL);
  assert.match((await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_POSTAR',tabId:7},f.POPUP)).note,/aba mostra @ana.*@bia/);
  assert.match((await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_POSTAR',tabId:8},f.POPUP)).note,/Abra o Instagram/);
  assert.match((await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_POSTAR',tabId:7},PAINEL)).note,/popup da extensão/);
  assert.match((await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_POSTAR',tabId:7},{id:'outra',url:'chrome-extension://outra/popup.html'})).note,/popup da extensão/);
  assert.equal(f.chamadas.prepare.length,0);
  f.estado.aba='bia';f.estado.publicar={ok:false,published:false,uncertain:true,note:'O envio não foi confirmado.'};
  const incerto=await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_POSTAR',tabId:7},f.POPUP);
  assert.deepEqual([incerto.published,incerto.uncertain],[false,true]);
  const depois=await f.enviar({tipo:'ESTUDIO_STORY_PADRAO_POSTAR',tabId:7},f.POPUP);
  assert.equal(depois.jaPublicado,true);assert.equal(depois.incerto,true);assert.match(depois.note,/sem confirmação/);
  assert.equal(f.chamadas.publish.length,1);
});

test('textos do popup: conta, miniatura, resultado e repetir',async()=>{
  const ctx={URL};vm.runInNewContext(await ler('extensao-story/popup-story-padrao.js'),ctx);
  const p=ctx.EstudioPopupStoryPadrao;
  assert.equal(p.textoConta({conta:{username:'ana'}}),'Conta aberta: @ana');
  assert.equal(p.textoConta({erroConta:'Entre no Instagram nesta aba antes de postar.'}),'Entre no Instagram nesta aba antes de postar.');
  assert.equal(p.podePostar({padrao:{id:'1'},conta:{username:'ana'}}),true);
  assert.equal(p.podePostar({padrao:null,conta:{username:'ana'}}),false);
  assert.equal(p.textoPadrao(null).titulo,'Nenhum Story padrão');
  assert.equal(p.textoPadrao({titulo:'Promo',link:'https://exemplo.com/x',mediaType:'image/jpeg',mencao:'marca'}).link,'Imagem · link exemplo.com · menciona @marca');
  assert.match(p.textoResultado({published:true,username:'ana',linkVerified:true}).texto,/✓ Publicado em @ana.*outra conta/);
  const rep=p.textoResultado({jaPublicado:true,note:'Este Story já foi publicado em @ana.'});assert.equal(rep.repetir,true);
});

test('painel: botão, pedido à extensão e resposta',async()=>{
  const {erroPadraoStory,pedidoPadraoStory,definirPadraoStory}=await import('../public/js/story-padrao.mjs');
  const d={extensaoInstalada:true,arquivo:{name:'a.jpg'},link:' https://exemplo.com ',textoBotao:'Ver mais',mencao:'marca'};
  assert.equal(erroPadraoStory({...d,extensaoInstalada:false}),'Instale o Companion e recarregue esta página.');
  assert.match(erroPadraoStory({...d,link:'http://x'}),/https/);
  const m=pedidoPadraoStory(d,{estilo:{x:50},mencao:{x:50,y:40},requestId:'r1'});
  assert.deepEqual([m.tipo,m.draft.link,m.draft.buttonText,m.draft.mention.username],['ESTUDIO_STORY_DEFINIR_PADRAO','https://exemplo.com','Ver mais','marca']);
  const ouvintes=new Set(),janela={location:{origin:'https://hydrascale.vercel.app'},addEventListener:(t,f)=>ouvintes.add(f),removeEventListener:(t,f)=>ouvintes.delete(f),
    postMessage:(msg)=>queueMicrotask(()=>{for(const f of [...ouvintes])f({source:janela,origin:janela.location.origin,data:{tipo:'ESTUDIO_STORY_PADRAO_RESULT',requestId:msg.requestId,resultado:{ok:true,padrao:{titulo:'Ver mais'}}}});})};
  assert.equal((await definirPadraoStory(d,{estilo:{},mencao:{},janela})).padrao.titulo,'Ver mais');
  assert.equal(ouvintes.size,0);
  assert.ok((await ler('public/js/story-link.mjs')).includes('data-acao="storyPadrao"'));
  assert.match(await ler('public/js/app.mjs'),/a === "storyPadrao"[\s\S]{0,200}definirPadraoStory\(/);
});

test('extensão: ponte, montagem na aba, background, popup e ZIP incluem o Story padrão',async()=>{
  const ponte=await ler('extensao-story/content-bridge.js');
  assert.match(ponte,/ESTUDIO_STORY_DEFINIR_PADRAO/);assert.match(ponte,/tipo: "ESTUDIO_STORY_PADRAO_SALVAR"/);
  assert.match(await ler('extensao-story/content-instagram.js'),/ESTUDIO_STORY_PADRAO_COMPOR[\s\S]{0,400}compose\(msg\.draft\)/);
  assert.match(await ler('extensao-story/background.js'),/importScripts\("story-padrao\.js"\)/);
  const popup=await ler('extensao-story/popup.html');
  assert.match(popup,/id="spPostar"[^>]*>Postar Story com link</);assert.match(popup,/<script src="popup-story-padrao\.js"><\/script>/);
  const {ARQUIVOS_EXTENSAO}=await import('../lib/story-extension.mjs');
  for(const f of ['story-padrao.js','popup-story-padrao.js','popup.html','content-bridge.js'])assert.ok(ARQUIVOS_EXTENSAO.includes(f),f);
  // Sem senha: o módulo não lê campos de senha, cookies nem a sessão do Instagram (isso fica no motor existente).
  assert.doesNotMatch(await ler('extensao-story/story-padrao.js'),/\.senha\b|\[["']senha|cookies\.get|sessionid/i);
});
