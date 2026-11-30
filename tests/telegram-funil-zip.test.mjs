import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";

const clon = fs.readFileSync(new URL("../extensao-story/telegram-clonador.js", import.meta.url), "utf8");
const fundo = fs.readFileSync(new URL("../extensao-story/funil-zip-background.js", import.meta.url), "utf8");

function montar() {
  const eventos=new Map();let mutacao;
  const msgEl = { cloneNode: () => ({ querySelectorAll: () => [], textContent: "Oi, veja o vídeo" }) };
  const videoNode = { closest: () => null, currentSrc: "blob:https://web.telegram.org/abc", src: "blob:https://web.telegram.org/abc", getAttribute: () => "x" };
  const bubble = { dataset: { mid: "7", timestamp: "100" }, classList: { contains: () => false }, querySelector: (s) => (s.startsWith("video, .media-video") || s === ".bubble-content" ? {} : s === ".message" ? msgEl : null), querySelectorAll: (s) => (s.includes("video[src]") ? [videoNode] : []) };
  const avatar = { currentSrc: "blob:https://web.telegram.org/foto", src: "blob:https://web.telegram.org/foto" };
  const document = { getElementById: () => null, querySelector: (s) => (/avatar|Avatar|chat-info img/.test(s) ? avatar : { textContent: "ACESS - DANY" }), querySelectorAll: (s) => (s === ".bubble[data-mid]" ? [bubble] : []), addEventListener(e,fn) {eventos.set(e,fn);}, documentElement: {} };
  let handler; const enviados = []; let blobGerado;
  const ctx = {
    window: {}, document, MutationObserver: class { constructor(fn){mutacao=fn;} observe() {} }, setTimeout: (f, ms) => (ms > 10000 ? 0 : setTimeout(f, ms)), clearTimeout, TextEncoder, btoa: (s) => Buffer.from(s, "binary").toString("base64"), Blob, Uint8Array, Uint32Array, DataView, ArrayBuffer, Date, Math, Number, String, Map, Set, Promise, JSON, Error,
    location: { hash: "#@danymartimns_bot" }, FileReader: class { readAsDataURL() { this.result = "data:image/jpeg;base64,QUJD"; setTimeout(() => this.onload(), 0); } },
    fetch: async (u) => (String(u).endsWith("/foto") ? { ok: true, status: 200, headers: { get: () => "image/jpeg" }, blob: async () => new Blob(["FOTO-BYTES"], { type: "image/jpeg" }) } : { ok: true, status: 200, headers: { get: () => "video/mp4" }, blob: async () => new Blob(["VIDEO-BYTES"]) }),
    URL: { createObjectURL: (b) => { blobGerado = b; return "blob:https://web.telegram.org/zip"; }, revokeObjectURL() {} },
    chrome: { storage: { local: { get: (k, fn) => fn({}), set() {} } }, runtime: { onMessage: { addListener: (f) => (handler = f) }, sendMessage: async (m) => { enviados.push(m); return { ok: true }; } } },
  };
  vm.runInNewContext("globalThis.EstudioLicenca={liberado:async()=>true};" + fs.readFileSync(new URL("../extensao-story/telegram-funil-visual.js",import.meta.url),"utf8") + clon, ctx);
  return { ctx, bubble,videoNode,eventos,mutacao:()=>mutacao(), enviar: (acao) => new Promise((r) => { const x = handler({ alvo: "estudio", acao }, null, r); if (x !== true) { /* resposta síncrona já chamou r */ } }), enviados, blob: () => blobGerado };
}

test("funil: captura a mídia carregada, anota o bot e gera um ZIP com funil.json e a pasta midias", async () => {
  const h = montar(); await new Promise((r) => setTimeout(r, 5));
  const tela = await h.enviar("tela"); assert.equal(tela.ok, true); assert.equal(tela.bot, "ACESS - DANY");
  await new Promise((r) => setTimeout(r, 20));
  const estado = await h.enviar("estado"); assert.equal(estado.midias, 1); assert.equal(estado.midiasSalvas, 1); assert.equal(estado.semArquivo, 0);
  const r = await h.enviar("zip"); assert.equal(r.ok, true); assert.equal(r.midias, 1);
  assert.equal(h.enviados[0].tipo, "ESTUDIO_FUNIL_ZIP"); assert.equal(h.enviados[0].nome, "Funil Telegram - ACESS - DANY (@danymartimns_bot)"); assert.equal(r.usuario, "danymartimns_bot"); assert.equal(r.foto, true); assert.equal(r.nomeArquivo, "Funil Telegram - ACESS - DANY (@danymartimns_bot).zip");
  const bytes = Buffer.from(await h.blob().arrayBuffer());
  assert.equal(bytes.readUInt32LE(0), 0x04034b50);
  const fim = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])), total = bytes.readUInt16LE(fim + 10), nomes = [];
  let p = bytes.readUInt32LE(fim + 16);
  for (let i = 0; i < total; i++) { const n = bytes.readUInt16LE(p + 28); nomes.push(bytes.toString("utf8", p + 46, p + 46 + n)); p += 46 + n; }
  assert.deepEqual(nomes.sort(), ["LEIA-ME.txt", "codigo-stg1.txt", "foto-bot.jpg", "funil.json", "midias/001-video.mp4", "visualizar-fluxo.html"]); assert.ok(bytes.includes(Buffer.from("FOTO-BYTES")));
  assert.ok(bytes.includes(Buffer.from("VIDEO-BYTES")));
  const json = JSON.parse(bytes.toString("utf8").match(/\{\n  "formato"[\s\S]*?\n\}/)[0]);
  assert.equal(json.formato, "estudio-funil-telegram"); assert.deepEqual(json.bot, { nome: "ACESS - DANY", usuario: "danymartimns_bot", foto: "foto-bot.jpg", fotoLargura: 0 }); assert.equal(json.respostaImediata, null); assert.equal(json.primeiraMensagem.tipoMidia, "video"); assert.deepEqual(json.primeiraMensagem.arquivos, ["midias/001-video.mp4"]);
});

test("funil: sem nada gravado não gera ZIP", async () => {
  const h = montar(); await new Promise((r) => setTimeout(r, 5));
  const r = await h.enviar("zip"); assert.equal(r.ok, false); assert.match(r.erro, /Nada gravado/);
});

test('funil: arquivo parcial ou faixa repetida não entra no ZIP completo',async()=>{
  const h=montar();await new Promise(r=>setTimeout(r,5));let n=0;
  h.ctx.fetch=async()=>({ok:true,status:206,headers:{get:k=>k==='content-type'?'video/mp4':n++===0?'bytes 0-2/10':'bytes 0-2/10'},blob:async()=>new Blob(['abc'])});
  await h.enviar('tela');await new Promise(r=>setTimeout(r,20));
  const estado=await h.enviar('estado');assert.equal(estado.semArquivo,1);const r=await h.enviar('zip');assert.equal(r.ok,false);assert.match(r.erro,/incompleta/);assert.equal(h.enviados.length,0);
});
test('funil: impede misturar mensagens de outra conversa numa captura já iniciada',async()=>{
  const h=montar();await new Promise(r=>setTimeout(r,5));await h.enviar('tela');h.ctx.location.hash='#@outro_bot';const r=await h.enviar('tela');assert.equal(r.ok,false);assert.match(r.erro,/conversa mudou/);
});

test("download do ZIP só aceita blob da página do Telegram Web e pede a pasta ao usuário", async () => {
  let ouvinte, nomeador; const baixados = [], global = {};
  const chrome = { runtime: { id: "ext", onMessage: { addListener: (f) => (ouvinte = f) } }, downloads: { download: async (o) => (baixados.push(o), 5), onDeterminingFilename: { addListener: (f) => (nomeador = f) } } };
  vm.runInNewContext(fundo, { chrome, URL, Number, String, setTimeout: () => 0, globalThis: global });
  const chamar = (m, sender) => new Promise((r) => ouvinte(m, sender, r));
  const bom = { id: "ext", url: "https://web.telegram.org/k/", tab: { id: 3 } };
  assert.equal((await chamar({ tipo: "ESTUDIO_FUNIL_ZIP", url: "blob:https://web.telegram.org/x", nome: "Bot/../x" }, bom)).ok, true);
  // o nome é decidido pelo único ouvinte de onDeterminingFilename (telegram-downloads.js), que consulta este módulo
  assert.match(global.EstudioFunilZip.nome('blob:https://web.telegram.org/x'), /^Hydra Scale\/Funis\/[^/]+\.zip$/); assert.equal(global.EstudioFunilZip.nome('blob:https://web.telegram.org/outro'), '');
  assert.equal(baixados[0].saveAs, true); assert.match(baixados[0].filename, /^Hydra Scale\/Funis\/[^/]+\.zip$/);
  assert.equal((await chamar({ tipo: "ESTUDIO_FUNIL_ZIP", url: "https://evil.example/a.zip", nome: "x" }, bom)).ok, false);
  assert.equal((await chamar({ tipo: "ESTUDIO_FUNIL_ZIP", url: "blob:https://web.telegram.org/x", nome: "x" }, { id: "ext", url: "https://evil.example/", tab: { id: 3 } })).ok, false);
  assert.equal(baixados.length, 1);
});

test("foto do bot: prefere a imagem de maior resolução e troca a miniatura pela grande quando ela carrega", async () => {
  const pequena = { currentSrc: "blob:https://web.telegram.org/pequena", naturalWidth: 160 }, grande = { currentSrc: "blob:https://web.telegram.org/grande", naturalWidth: 640 };
  let lista = [pequena], handler; const buscadas = [];
  const document = { getElementById: () => null, querySelector: () => ({ textContent: "Bot" }), querySelectorAll: (s) => (/avatar|Avatar|chat-info/.test(s) ? lista : []), addEventListener() {}, documentElement: {} };
  const ctx = { window: {}, document, MutationObserver: class { observe() {} }, setTimeout: (f, ms) => (ms > 10000 ? 0 : setTimeout(f, ms)), clearTimeout, TextEncoder, btoa: (s) => Buffer.from(s, "binary").toString("base64"), Blob, Uint8Array, Uint32Array, DataView, ArrayBuffer, Date, Math, Number, String, Map, Set, Promise, JSON, Error,
    FileReader: class { readAsDataURL() { this.result = "data:image/jpeg;base64,QUJD"; setTimeout(() => this.onload(), 0); } },
    fetch: async (u) => (buscadas.push(u), { ok: true, status: 200, headers: { get: () => "image/jpeg" }, blob: async () => new Blob(["F"], { type: "image/jpeg" }) }),
    chrome: { storage: { local: { get: (k, fn) => fn({}), set() {} } }, runtime: { onMessage: { addListener: (f) => (handler = f) }, sendMessage: async () => ({ ok: true }) } } };
  vm.runInNewContext("globalThis.EstudioLicenca={liberado:async()=>true};" + clon, ctx); await new Promise((r) => setTimeout(r, 5));
  const ler = () => new Promise((r) => handler({ alvo: "estudio", acao: "estado" }, null, r));
  await ler(); await new Promise((r) => setTimeout(r, 20)); assert.equal((await ler()).fotoLargura, 160);
  lista = [pequena, grande]; await ler(); await new Promise((r) => setTimeout(r, 20));
  assert.equal((await ler()).fotoLargura, 640); assert.ok(buscadas.includes("blob:https://web.telegram.org/grande"));
  const n = buscadas.length; await ler(); await new Promise((r) => setTimeout(r, 20)); assert.equal(buscadas.length, n); // não baixa de novo sem ganho de qualidade
});

test('service worker: só UM ouvinte de onDeterminingFilename (o Chrome recusa o segundo com "Too many listeners") e ele aplica o nome do funil', () => {
  const ouvintes = [], global = {};
  const aoSalvar = { addListener: (f) => { if (ouvintes.length >= 1) throw new TypeError('Too many listeners.'); ouvintes.push(f); } };
  const chrome = { runtime: { id: 'ext', onMessage: { addListener() {} } }, storage: { session: { get: async () => ({}), set: async () => {} } }, tabs: { onUpdated: { addListener() {} } }, downloads: { download: async () => 5, search: async () => [], cancel: async () => {}, onDeterminingFilename: aoSalvar } };
  const ctx = vm.createContext({ chrome, URL, Number, String, Math, Error, Promise, Set, Map, JSON, setTimeout: () => 0, crypto: { randomUUID: () => 'u' }, globalThis: global });
  vm.runInContext(fs.readFileSync(new URL('../extensao-story/telegram-downloads.js', import.meta.url), 'utf8'), ctx);
  vm.runInContext(fundo, ctx); // não pode registrar um segundo ouvinte
  assert.equal(ouvintes.length, 1);
  global.EstudioFunilZip.nome = (u) => (u === 'blob:https://web.telegram.org/x' ? 'Hydra Scale/Funis/Funil Telegram - Bot.zip' : '');
  let sugerido; ouvintes[0]({ url: 'blob:https://web.telegram.org/x', filename: 'uuid' }, (s) => (sugerido = s));
  assert.equal(sugerido.filename, 'Hydra Scale/Funis/Funil Telegram - Bot.zip');
});


test('funil: play posterior à captura salva mídia com gravação desligada sem duplicar mensagens',async()=>{
 const h=montar();await new Promise(r=>setTimeout(r,5));h.videoNode.currentSrc='';h.videoNode.src='';h.videoNode.getAttribute=()=>'';
 await h.enviar('tela');assert.equal((await h.enviar('estado')).semArquivo,1);
 h.videoNode.src=h.videoNode.currentSrc='blob:https://web.telegram.org/tarde';h.eventos.get('loadeddata')();
 await new Promise(r=>setTimeout(r,500));const r=await h.enviar('estado');assert.equal(r.gravando,false);assert.equal(r.mensagens,1);assert.equal(r.midiasSalvas,1);
});

function prepararAuto(h){
 const scroll={scrollHeight:1600,clientHeight:500,scrollTop:1100,dispatchEvent(){}};h.bubble.parentElement=scroll;
 const query=h.ctx.document.querySelector;h.ctx.document.querySelector=s=>s.startsWith('.bubble[data-mid],')?h.bubble:query(s);
 const tempo=h.ctx.setTimeout;h.ctx.setTimeout=(fn,ms)=>tempo(fn,ms===650||ms===400?0:ms);h.ctx.Event=class{};
 const queryAll=h.bubble.querySelectorAll;h.bubble.querySelectorAll=s=>s==='video,audio'?[h.videoNode]:queryAll(s);
 h.videoNode.src=h.videoNode.currentSrc='';h.videoNode.getAttribute=()=>'';h.videoNode.paused=true;h.videoNode.muted=false;h.videoNode.currentTime=0;h.videoNode.pause=()=>{h.videoNode.paused=true;};
 return scroll;
}
test('funil: carregar todas percorre histórico, dá play, salva original e restaura player e rolagem',async()=>{
 const h=montar();await new Promise(r=>setTimeout(r,5));const scroll=prepararAuto(h);let plays=0;
 h.videoNode.play=()=>{plays++;h.videoNode.paused=false;h.videoNode.src=h.videoNode.currentSrc='blob:https://web.telegram.org/auto';return Promise.resolve();};
 const r=await h.enviar('midias');assert.equal(r.ok,true);assert.equal(r.semArquivo,0);assert.equal(r.midiasSalvas,1);assert.equal(plays,1);assert.equal(h.videoNode.muted,false);assert.equal(h.videoNode.paused,true);assert.equal(scroll.scrollTop,1100);assert.equal((await h.enviar('zip')).ok,true);
});
test('funil: play bloqueado informa a pendência e mantém ZIP indisponível',async()=>{
 const h=montar();await new Promise(r=>setTimeout(r,5));prepararAuto(h);h.videoNode.play=()=>Promise.reject(Error('NotAllowedError'));
 const r=await h.enviar('midias');assert.equal(r.ok,true);assert.equal(r.semArquivo,1);assert.match(r.pendencias[0].motivo,/bloqueou o play/);assert.equal((await h.enviar('zip')).ok,false);
});
test('funil: mudança de conversa durante play interrompe e restaura o player',async()=>{
 const h=montar();await new Promise(r=>setTimeout(r,5));prepararAuto(h);h.videoNode.play=()=>{h.ctx.location.hash='#@outro';return Promise.resolve();};
 const r=await h.enviar('midias');assert.equal(r.ok,false);assert.match(r.erro,/conversa.*mudou/);assert.equal(h.videoNode.muted,false);assert.equal(h.videoNode.paused,true);
});

test('funil: aciona apenas controles de mídia e nunca respostas ou links do bot',async()=>{
 const h=montar();await new Promise(r=>setTimeout(r,5));prepararAuto(h);let resposta=0,link=0,play=0;const query=h.bubble.querySelectorAll;
 h.bubble.querySelectorAll=s=>s.startsWith('.video-play,')?[{closest:()=>null,classList:{contains:()=>false},click(){play++;h.videoNode.currentSrc=h.videoNode.src='blob:https://web.telegram.org/controle';}},{closest:()=>({}),click(){resposta++;}},{closest:()=>({}),click(){link++;}}]:query(s);
 h.videoNode.play=()=>Promise.resolve();const r=await h.enviar('midias');assert.equal(r.semArquivo,0);assert.equal(play,1);assert.equal(resposta,0);assert.equal(link,0);
});
test('funil: interromper preserva arquivos e libera os comandos novamente',async()=>{
 const h=montar();await new Promise(r=>setTimeout(r,5));prepararAuto(h);h.videoNode.play=()=>{h.enviar('parar-midias');return Promise.resolve();};
 const r=await h.enviar('midias');assert.equal(r.ok,false);assert.match(r.erro,/interrompida/);assert.equal((await h.enviar('estado')).capturando,false);assert.equal((await h.enviar('limpar')).ok,true);
});
test('funil: resposta HTML não se transforma em arquivo de vídeo',async()=>{
 const h=montar();await new Promise(r=>setTimeout(r,5));h.ctx.fetch=async()=>({ok:true,status:200,headers:{get:()=> 'text/html'},blob:async()=>new Blob(['<html>Login</html>'])});
 await h.enviar('tela');await new Promise(r=>setTimeout(r,20));const r=await h.enviar('estado');assert.equal(r.midiasSalvas,0);assert.match(r.pendencias[0].motivo,/não o arquivo completo/);assert.equal((await h.enviar('zip')).ok,false);
});
