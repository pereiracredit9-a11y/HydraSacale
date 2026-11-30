import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFile} from "node:fs/promises";
import {estiloSticker,limitarPosicao,contrasteSticker} from "../public/js/story-editor.mjs";
async function extensao({abas=[{id:11,url:"https://www.instagram.com/",username:"ana"}],ausente=false,quedaPublicar=false}={}){
  const listeners=[],enviados=[],injecoes=[],dados={};
  const chrome={runtime:{onMessage:{addListener:f=>listeners.push(f)}},scripting:{executeScript:async op=>{injecoes.push(op);ausente=false;}},storage:{session:{set:async v=>Object.assign(dados,v),get:async k=>({[k]:dados[k]})}},tabs:{query:async()=>abas,get:async id=>abas.find(t=>t.id===id),update:async()=>{},sendMessage:async(id,m)=>{
    enviados.push({id,...m});if(m.tipo==="ESTUDIO_CHECK_INSTAGRAM_SESSION"){if(ausente)throw Error("Receiving end does not exist");return{ok:true,versao:"4.157.0",username:abas.find(t=>t.id===id)?.username,sessionLooksActive:true};}
    if(m.tipo==="ESTUDIO_PREPARAR_STORY_COM_LINK")return{ok:true,prepared:true,published:false};
    if(m.tipo==="ESTUDIO_PUBLICAR_STORY"){if(quedaPublicar)throw Error("closed");return{ok:true,published:true};}
  }}};
  vm.runInNewContext(await readFile(new URL("../extensao-story/background.js",import.meta.url),"utf8"),{importScripts(){},chrome,URL,Map,Promise,setTimeout,clearTimeout,Date,Error,Number});
  const chamar=(m,sender={url:"https://hydrascale.vercel.app/#storylink",tab:{id:100}})=>new Promise(resolve=>{if(!listeners.some(listener=>listener(m,sender,resolve)===true))resolve({ignorado:true});});
  return{chamar,enviados,injecoes,dados};
}
test("aba antiga sem receptor recebe o Companion e é identificada sem preparar nem publicar",async()=>{
  const e=await extensao({ausente:true});const r=await e.chamar({tipo:"ESTUDIO_DIAGNOSTICAR_INSTAGRAM",expectedUsername:"ana"});
  assert.equal(r.selecionada,11);assert.equal(r.username,"ana");assert.equal(e.injecoes.length,1);assert.equal(e.injecoes[0].target.tabId,11);
  assert.ok(e.enviados.every(m=>m.tipo==="ESTUDIO_CHECK_INSTAGRAM_SESSION"));
});
test("não escolhe uma aba arbitrária quando existem duas contas compatíveis",async()=>{
  const e=await extensao({abas:[{id:11,url:"https://www.instagram.com/",username:"ana"},{id:12,url:"https://www.instagram.com/",username:"ana"}]});
  const r=await e.chamar({tipo:"ESTUDIO_PREPARAR_STORY_COM_LINK",expectedUsername:"ana",requestId:"rascunho"});assert.equal(r.ok,false);assert.match(r.note,/Selecione a aba/);assert.ok(!e.enviados.some(m=>m.tipo==="ESTUDIO_PREPARAR_STORY_COM_LINK"));
});
test("perfil diferente é bloqueado mesmo quando a aba foi selecionada",async()=>{
  const e=await extensao();const r=await e.chamar({tipo:"ESTUDIO_PREPARAR_STORY_COM_LINK",expectedUsername:"outra",tabId:11,confirmAccount:true});
  assert.equal(r.ok,false);assert.match(r.note,/@ana/);assert.ok(!e.enviados.some(m=>m.tipo==="ESTUDIO_PREPARAR_STORY_COM_LINK"));
});
test("publicação fica vinculada ao rascunho e aba originais; não repete envio incerto",async()=>{
  const e=await extensao({quedaPublicar:true});const p=await e.chamar({tipo:"ESTUDIO_PREPARAR_STORY_COM_LINK",expectedUsername:"ana",tabId:11,requestId:"draft-1",draft:{}});assert.equal(p.draftId,"draft-1");
  assert.equal((await e.chamar({tipo:"ESTUDIO_PUBLICAR_STORY",draftId:"outro"})).ok,false);
  const r=await e.chamar({tipo:"ESTUDIO_PUBLICAR_STORY",draftId:"draft-1"});assert.equal(r.uncertain,true);
  assert.equal((await e.chamar({tipo:"ESTUDIO_PUBLICAR_STORY",draftId:"draft-1"})).ok,false);
  assert.equal(e.enviados.filter(m=>m.tipo==="ESTUDIO_PUBLICAR_STORY").length,1);
});
test("remetentes externos não conseguem acionar a extensão",async()=>{
  const e=await extensao();const r=await e.chamar({tipo:"ESTUDIO_DIAGNOSTICAR_INSTAGRAM"},{url:"https://externo.example",tab:{id:1}});assert.equal(r.ignorado,true);assert.equal(e.enviados.length,0);
});

test("transporte recusa origem falsa e rascunho não solicitado pelo Estúdio",async()=>{
  const e=await extensao();
  const fake=await e.chamar({tipo:"ESTUDIO_TRANSPORT_PREPARE",draftId:"draft-1"},{url:"https://www.instagram.com.example/",tab:{id:11}});
  assert.equal(fake.ok,false);assert.match(fake.note,/Origem do Story inválida/);
  const unknown=await e.chamar({tipo:"ESTUDIO_TRANSPORT_PREPARE",draftId:"draft-1"},{url:"https://www.instagram.com/",tab:{id:11}});
  assert.equal(unknown.ok,false);assert.match(unknown.note,/não foi solicitado/);
});

test("transporte não publica antes da confirmação da aba proprietária",async()=>{
  const e=await extensao();
  await e.chamar({tipo:"ESTUDIO_PREPARAR_STORY_COM_LINK",expectedUsername:"ana",tabId:11,requestId:"draft-1",draft:{}});
  const response=await e.chamar({tipo:"ESTUDIO_TRANSPORT_PUBLISH",draftId:"draft-1"},{url:"https://www.instagram.com/",tab:{id:11}});
  assert.equal(response.ok,false);assert.match(response.note,/Confirme a publicação no Estúdio/);
  assert.equal(e.enviados.filter(m=>m.tipo==="ESTUDIO_PUBLICAR_STORY").length,0);
});
test("sticker limita posição, escala e cor e escolhe contraste legível",()=>{
  assert.deepEqual(estiloSticker({stickerX:1000,stickerY:-8,tamanhoBotao:900,corBotao:"url(invalid)"}),{x:95,y:5,scale:160,cor:"#ffffff"});
  assert.deepEqual(limitarPosicao(0,100,300,600,120,60),{x:20,y:95});assert.equal(contrasteSticker("#ffffff"),"#111827");assert.equal(contrasteSticker("#000000"),"#ffffff");
});
