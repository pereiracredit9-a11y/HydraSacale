// Exercita os controles reais do navegador em uma interface de teste, sem acessar contas sociais.
import {spawn} from "node:child_process";
import {promises as fs} from "node:fs";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
import {createServer} from "node:http";
const raiz=await fs.mkdtemp(path.join(os.tmpdir(),"estudio-story-qa-"));
const source=await fs.readFile(new URL("../extensao-story/content-instagram.js",import.meta.url),"utf8");
const validacao=await fs.readFile(new URL("../extensao-story/story-draft.js",import.meta.url),"utf8");
const server=createServer((_req,res)=>res.end("<!doctype html><html><body></body></html>"));await new Promise(r=>server.listen(0,"127.0.0.1",r));
const child=spawn("C:/Program Files/Google/Chrome/Application/chrome.exe",["--headless=new","--no-sandbox","--disable-gpu","--disable-software-rasterizer","--in-process-gpu","--remote-debugging-port=0","--no-first-run","--user-data-dir="+path.join(raiz,"perfil"),`http://127.0.0.1:${server.address().port}`],{windowsHide:true,stdio:["ignore","ignore","pipe"]});
let socket;
try {
  const endpoint=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("Chrome indisponível")),15000);child.stderr.on("data",b=>{const m=String(b).match(/DevTools listening on (ws:\/\/[^\s]+)/);if(m){clearTimeout(timer);resolve(m[1]);}});child.once("error",reject);});
  const pages=await(await fetch("http://"+new URL(endpoint).host+"/json/list")).json();
  socket=new WebSocket(pages.find(p=>p.type==="page").webSocketDebuggerUrl);await new Promise(r=>socket.addEventListener("open",r,{once:true}));
  let id=0;const pending=new Map();socket.addEventListener("message",e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}});
  const call=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});socket.send(JSON.stringify({id:key,method,params}));});
  const js=async expression=>{for(let i=0;;i++){try{const r=await call("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);return r.result.value;}catch(e){if(i<10 && /context was destroyed|Cannot find context/.test(e.message)){await new Promise(r=>setTimeout(r,100));continue;}throw e;}}};
  for(let i=0;i<100;i++){if(await js("!!document.body && location.hostname==='127.0.0.1' && document.readyState==='complete'"))break;await new Promise(r=>setTimeout(r,100));}
  const fixture=modo=>`(()=>{
    document.body.innerHTML='<nav><a href="https://www.instagram.com/ana/" aria-label="Perfil">Perfil</a></nav><main id="editor"></main>';
    delete globalThis.__ESTUDIO_INSTAGRAM__;globalThis.chrome={runtime:{onMessage:{addListener:f=>globalThis.receberStory=f}}};
    globalThis.compartilhou=0;const root=document.getElementById('editor');
    const button=(label,action,icon=false)=>{const b=document.createElement('button');if(icon)b.innerHTML='<svg aria-label="'+label+'" width="24" height="24"></svg>';else b.textContent=label;b.onclick=action;root.append(b);return b;};
    button('Nova publicação',()=>{root.replaceChildren();button(${JSON.stringify(modo==="sucesso"?"Story":"Publicação")},()=>{root.replaceChildren();const input=document.createElement('input');input.type='file';input.accept='image/jpeg';input.onchange=()=>{if(input.files.length)button('Avançar',()=>{root.replaceChildren();button('Stickers',()=>{root.replaceChildren();button('Link',()=>{root.replaceChildren();for(const [name,placeholder] of [['url','URL'],['text','Sticker text']]){const i=document.createElement('input');i.name=name;i.placeholder=placeholder;root.append(i);}button('Done',()=>{globalThis.urlInserida=root.querySelector('input[name=url]').value;globalThis.textoInserido=root.querySelector('input[name=text]').value;root.replaceChildren();button('Ver mais',()=>{});button('Compartilhar',()=>globalThis.compartilhou++);});});},true);});};root.append(input);});},true);
  })()`;
  for (const modo of ["sucesso","sem-story"]) {
    await js(fixture(modo));await js(validacao);await js(source);
    const r=await js(`(async()=>{const c=document.createElement('canvas');c.width=1080;c.height=1920;c.getContext('2d').fillRect(0,0,1080,1920);const draft={imageDataUrl:c.toDataURL('image/jpeg'),link:'https://example.com/oferta',buttonText:'Ver mais',style:{x:50,y:70,scale:100,cor:'#ffffff'}};return await new Promise(resolve=>receberStory({tipo:'ESTUDIO_PREPARAR_STORY_COM_LINK',draftId:'qa',expectedUsername:'ana',draft},{},resolve));})()`);
    assert.equal(await js("compartilhou"),0);
    if(modo==="sucesso") {assert.equal(r.prepared,true,JSON.stringify(r));assert.equal(await js("urlInserida"),"https://example.com/oferta");assert.equal(await js("textoInserido"),"Ver mais");}
    else {assert.equal(r.ok,false);assert.match(r.note,/não mostrou a opção Story/);assert.match(await js("document.querySelector('#estudio-story-progresso p').textContent"),/não mostrou a opção Story/);}
    const shot=await call("Page.captureScreenshot",{format:"png"});await fs.writeFile(path.join(raiz,modo+".png"),Buffer.from(shot.data,"base64"));
    console.log("PASSOU:",modo,r.note);
  }
} finally {socket?.close();child.kill();server.closeAllConnections();server.close();console.log("ARTEFATOS:",raiz);}
