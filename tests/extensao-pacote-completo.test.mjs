import test from "node:test";
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {ARQUIVOS_EXTENSAO} from "../lib/story-extension.mjs";
const dir=new URL("../extensao-story/",import.meta.url);
// Todo arquivo que a extensão carrega precisa ir no pacote. Se faltar um do importScripts, o service worker não sobe e o popup
// fica em "Verificando…" sem pedir a licença nem identificar nada (aconteceu com aba-selo.js).
test("pacote da extensão contém tudo que o background importa e o manifest declara",async()=>{
  const faltando=new Set(),inclui=n=>ARQUIVOS_EXTENSAO.includes(n);
  for(const arq of (await readdir(dir)).filter(n=>/^(background|.*-background)\.js$/.test(n))){
    const fonte=await readFile(new URL(arq,dir),"utf8");
    for(const m of fonte.matchAll(/importScripts\(([^)]*)\)/g))for(const n of m[1].match(/["']([^"']+)["']/g)||[]){const nome=n.slice(1,-1);if(!inclui(nome))faltando.add(arq+" importa "+nome);}
  }
  const manifest=JSON.parse(await readFile(new URL("manifest.json",dir),"utf8")),usados=new Set();
  const add=n=>{if(typeof n==="string"&&/\.(js|mjs|css|html|png)$/.test(n))usados.add(n);};
  add(manifest.background?.service_worker);add(manifest.action?.default_popup);
  for(const c of manifest.content_scripts||[]){(c.js||[]).forEach(add);(c.css||[]).forEach(add);}
  for(const n of usados)if(!inclui(n))faltando.add("manifest usa "+n);
  assert.deepEqual([...faltando],[]);
});
