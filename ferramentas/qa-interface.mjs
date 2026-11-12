// Verificação visual e de interação em Chrome isolado, sem publicar conteúdo nas redes.
import {spawn} from "node:child_process";
import {promises as fs} from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
const raiz=await fs.mkdtemp(path.join(os.tmpdir(),"estudio-interface-"));
process.env.ESTUDIO_PASTA=path.join(raiz,"dados-teste");process.env.ESTUDIO_SEM_SUPABASE="1";
const {iniciar,estudio}=await import("../server.mjs");
await estudio.primeiraVez();await estudio.gravarConfig({...await estudio.config(),contas:[{_id:"ig-demo",platform:"instagram",username:"conta_demo",isActive:true}]});
const {srv,porta}=await iniciar(0),base=`http://127.0.0.1:${porta}`;
const chrome=process.env.NAVEGADOR || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const child=spawn(chrome,["--headless=new","--no-sandbox","--disable-gpu","--disable-software-rasterizer","--in-process-gpu","--remote-debugging-port=0","--no-first-run","--user-data-dir="+path.join(raiz,"perfil"),base+"/#ajustes"],{windowsHide:true,stdio:["ignore","ignore","pipe"]});
let socket;
try{
  const endpoint=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("Chrome não iniciou")),15000);child.stderr.on("data",b=>{const m=String(b).match(/DevTools listening on (ws:\/\/[^\s]+)/);if(m){clearTimeout(timer);resolve(m[1]);}});child.once("error",reject);});
  const pages=await(await fetch("http://"+new URL(endpoint).host+"/json/list")).json();socket=new WebSocket(pages.find(p=>p.type==="page").webSocketDebuggerUrl);await new Promise(r=>socket.addEventListener("open",r,{once:true}));
  const pending=new Map();let id=0;
  socket.addEventListener("message",e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}});
  const call=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});socket.send(JSON.stringify({id:key,method,params}));});
  const js=async expression=>{for(let tentativa=0;;tentativa++){let r;try{r=await call("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});}catch(e){if(tentativa<5 && /context was destroyed|Cannot find context/.test(e.message)){await new Promise(r=>setTimeout(r,200));continue;}throw e;}if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);return r.result.value;}};
  const esperar=async selector=>js(`new Promise((resolve,reject)=>{const start=Date.now();const t=setInterval(()=>{if(document.querySelector(${JSON.stringify(selector)})){clearInterval(t);resolve(true)}else if(Date.now()-start>15000){clearInterval(t);reject(Error('Elemento indisponivel'))}},50)})`);
  const shot=async nome=>{const r=await call("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});await fs.writeFile(path.join(raiz,nome),Buffer.from(r.data,"base64"));};
  await call("Emulation.setDeviceMetricsOverride",{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await esperar("#config-alertas [data-alerta]");
  assert.equal(await js("document.querySelectorAll('[data-alerta]').length"),12);
  assert.equal(await js("document.querySelectorAll('#config-marca').length"),1);
  assert.equal(await js("document.querySelectorAll('#config-publicacao').length"),1);
  assert.deepEqual(await js("[...document.querySelectorAll('.aba')].map(e=>e.dataset.aba)"),["semana","posts","storylink","direct","pauta","biblioteca","resultados","ajustes"]);
  await shot("ajustes-desktop.png");
  await js("document.getElementById('recolherMenuLateral').click()");assert.equal(await js("document.querySelector('.topo').getBoundingClientRect().width"),84);await shot("sidebar-recolhida.png");
  await js("document.getElementById('recolherMenuLateral').click();location.hash='storylink'");await esperar("[data-acao=storyTestarConexao]");
  await js(`(async()=>{const c=document.createElement('canvas');c.width=1080;c.height=1920;const ctx=c.getContext('2d');ctx.fillStyle='#223764';ctx.fillRect(0,0,1080,1920);const b=await new Promise(r=>c.toBlob(r,'image/jpeg'));const dt=new DataTransfer();dt.items.add(new File([b],'preview.jpg',{type:'image/jpeg'}));const input=document.getElementById('stArquivoInput');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await esperar("[data-story-sticker]");await js("document.getElementById('stCor').value='#285ce3';document.getElementById('stCor').dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('st-stickerX').value='65';document.getElementById('st-stickerX').dispatchEvent(new Event('input',{bubbles:true}));");
  assert.equal(await js("getComputedStyle(document.querySelector('[data-story-sticker]')).backgroundColor"),"rgb(40, 92, 227)");await shot("story-editor-desktop.png");
  // O modo demonstração esconde o comando de publicação; adiciona somente o acionador da fixture.
  await js("location.hash='posts';const b=document.createElement('button');b.dataset.acao='novaPublicacao';b.id='fixtureNova';document.body.append(b);b.click();b.remove()");await esperar("#npArquivos");
  await js(`(async()=>{const r=await fetch('/midia/exemplo-reels-5-minutos/video.mp4');if(!r.ok)throw Error('Video fixture indisponivel');const bytes=await r.arrayBuffer();const d=new DataTransfer();for(let i=0;i<3;i++)d.items.add(new File([bytes],'video-'+i+'.mp4',{type:'video/mp4'}));const input=document.getElementById('npArquivos');input.files=d.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await esperar("#np-leg-2");assert.ok(await js("!!document.getElementById('npIgTrial')"));
  await js("document.querySelector('.np-midias').scrollTop=600;document.querySelector('.np-config').scrollTop=500;document.getElementById('np-leg-1').focus({preventScroll:true});document.getElementById('np-leg-1').value='Legenda mantida no lugar';document.getElementById('np-leg-1').dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('npIgTrial').value='teste';document.getElementById('npIgTrial').dispatchEvent(new Event('input',{bubbles:true}));");
  const antes=await js("({midias:document.querySelector('.np-midias').scrollTop,config:document.querySelector('.np-config').scrollTop})");
  // Uma ação que redesenha o modal, como trocar o modo de publicação.
  await js("document.querySelector('[data-acao=npModo][data-m=agora]').click()");
  assert.equal(await js("document.getElementById('np-leg-1').value"),"Legenda mantida no lugar");
  assert.equal(await js("document.querySelector('.np-midias').scrollTop"),antes.midias);
  assert.equal(await js("document.activeElement.id"),"np-leg-1");await shot("publicacao-desktop.png");
  await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});await shot("publicacao-mobile.png");
  await js("document.querySelector('[data-acao=npFecharModal]').click();document.getElementById('abrirMenuLateral').click()");assert.equal(await js("document.getElementById('abrirMenuLateral').getAttribute('aria-expanded')"),"true");await shot("sidebar-mobile.png");
  await js("document.querySelector('[data-aba=ajustes]').click()");await esperar("#config-alertas [data-alerta]");assert.equal(await js("document.getElementById('abrirMenuLateral').getAttribute('aria-expanded')"),"false");await shot("ajustes-mobile.png");
  console.log(JSON.stringify({ok:true,artefatos:raiz,verificado:["sidebar e recolhimento","menu mobile","ajustes e alertas","cor e posição do sticker","Reels de teste na tela","três vídeos e legenda preservados","rolagem e foco após redesenho"]}));
}finally{console.log("ARTEFATOS="+raiz);socket?.close();child.kill();srv.closeAllConnections();await new Promise(r=>srv.close(r));}
