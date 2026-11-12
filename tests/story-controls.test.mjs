import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFile} from "node:fs/promises";

async function controles(elements) {
  const source=await readFile(new URL("../extensao-story/content-instagram.js",import.meta.url),"utf8");
  const context={document:{querySelectorAll:()=>elements},getComputedStyle:()=>({visibility:"visible",display:"block"}),chrome:{runtime:{onMessage:{addListener(){}}}}};
  vm.runInNewContext(source.replace('chrome.runtime.onMessage.addListener', 'globalThis.controlesTeste={findControl}; chrome.runtime.onMessage.addListener'),context);
  return context.controlesTeste;
}
const controle=(text,svgLabel)=>({innerText:text,textContent:text,getAttribute:()=>null,closest:()=>null,getBoundingClientRect:()=>({width:100,height:30}),querySelectorAll:()=>svgLabel?[{getAttribute:n=>n==="aria-label"?svgLabel:null}]:[]});

test("reconhece Story e Avançar quando innerText e textContent possuem o mesmo texto",async()=>{
  const story=controle("Story"),next=controle("Avançar"),c=await controles([story,next]);
  assert.equal(c.findControl(/^(story|seu story)$/i),story);
  assert.equal(c.findControl(/^(next|avançar)$/i),next);
});
test("reconhece Criar e Figurinhas pelo nome acessível do ícone SVG",async()=>{
  const criar=controle("","Nova publicação"),stickers=controle("","Stickers"),c=await controles([criar,stickers]);
  assert.equal(c.findControl(/^(create|criar|nova publicação)$/i),criar);
  assert.equal(c.findControl(/sticker|figurinha/i),stickers);
});
test("ignora controles escondidos e o próprio painel de andamento",async()=>{
  const escondido=controle("Story");escondido.getBoundingClientRect=()=>({width:0,height:0});
  const aviso=controle("Story");aviso.closest=()=>({});
  const c=await controles([escondido,aviso]);assert.equal(c.findControl(/^story$/i),undefined);
});
