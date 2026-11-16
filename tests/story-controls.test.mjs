import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

async function controls(elements) {
  const source = await readFile(new URL("../extensao-story/content-instagram.js", import.meta.url), "utf8");
  const context = { URL, location: { origin: "https://www.instagram.com" }, document: { querySelectorAll: () => elements }, getComputedStyle: () => ({ visibility: "visible", display: "block" }), chrome: { runtime: { onMessage: { addListener() {} } } } };
  vm.runInNewContext(source.replace("chrome.runtime.onMessage.addListener", "globalThis.controls={usuarioAtual}; chrome.runtime.onMessage.addListener"), context);
  return context.controls;
}
const profile = (name, left = 12) => ({ href: "https://www.instagram.com/" + name + "/", getAttribute: () => null, getBoundingClientRect: () => ({ left, width: 48, height: 56 }), querySelectorAll: () => [{ alt: "Foto do perfil de " + name }] });

test("identifica o próprio perfil sem depender do landmark nav", async () => {
  assert.equal((await controls([profile("ana")])).usuarioAtual(), "ana");
});
test("sugestões e fotos do feed não viram a conta de publicação", async () => {
  assert.equal((await controls([profile("ana"), profile("outra", 900)])).usuarioAtual(), "ana");
  assert.equal((await controls([profile("outra", 900)])).usuarioAtual(), null);
});
test("recusa identificação ambígua ou perfil escondido", async () => {
  assert.equal((await controls([profile("ana"), profile("bia")])).usuarioAtual(), null);
  const hidden = profile("ana"); hidden.getBoundingClientRect = () => ({ left: 12, width: 0, height: 0 });
  assert.equal((await controls([hidden])).usuarioAtual(), null);
});
test('barra compacta sem texto alternativo identifica só o avatar da própria navegação',async()=>{
  const ctx={URL};vm.runInNewContext(await readFile(new URL('../extensao-story/instagram-identity.js',import.meta.url),'utf8'),ctx);
  const avatar=name=>({href:'https://www.instagram.com/'+name+'/',getAttribute:()=>null,getBoundingClientRect:()=>({left:15,width:40,height:44}),querySelectorAll:()=>[{alt:''}]});const sidebar=avatar('ana'),feed=avatar('outra');feed.getBoundingClientRect=()=>({left:650,width:40,height:44});const get=()=>({visibility:'visible',display:'block'});assert.equal(ctx.EstudioInstagramIdentity.usuario({querySelectorAll:()=>[sidebar,feed]},{origin:'https://www.instagram.com'},get),'ana');
});
