// Landing no padrão Mono Bots: mesma oferta, mesmos links e funções, arquivos separados.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gerar} from '../ferramentas/gerar-landing-mono.mjs';

const ler=async f=>(await readFile(new URL('../'+f,import.meta.url),'utf8')).replace(/\r/g,'');
const antiga=await ler('public/conheca.html'),nova=await ler('public/conheca-mono.html');
const GLIFOS=/[✦◷↗⌄☰▮◉▰◌⋮]/g;
const textos=h=>h.replace(/<svg[\s\S]*?<\/svg>/g,'').split(/<[^>]*>/).map(t=>t.replace(GLIFOS,'').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim()).filter(t=>/\p{L}/u.test(t));

test('a página publicada sai do gerador',()=>assert.equal(nova,gerar(antiga)));

test('nenhum texto de oferta se perde',()=>{
  const novos=textos(nova).join('\n');
  for(const t of textos(antiga))assert.ok(novos.includes(t),t);
});

test('mesmos links, âncoras e ganchos das funções',()=>{
  const lista=(h,re)=>[...h.matchAll(re)].map(m=>m[1]).sort();
  assert.deepEqual(lista(nova,/<a\b[^>]*?href="([^"]*)"/g),lista(antiga,/<a\b[^>]*?href="([^"]*)"/g));
  assert.deepEqual(lista(nova,/\sid="([^"]*)"/g),lista(antiga,/\sid="([^"]*)"/g));
  assert.deepEqual(lista(nova,/\s(data-(?:cycle|hero|planner|plan)[\w-]*)/g),lista(antiga,/\s(data-(?:cycle|hero|planner|plan)[\w-]*)/g));
  for(const s of ['/js/entrada-estudio.js','/landing-v2/estudio.mjs?v=2'])assert.ok(nova.includes(s),s);
});

test('visual próprio: sem a arte antiga, sem emoji, com favicon e bonequinhos decorativos',()=>{
  assert.doesNotMatch(nova,/reference\.css|personalidade\.css|landing-v2\/estudio\.css|hydra-mascote|mao-instagram|img-017/);
  assert.doesNotMatch(nova,GLIFOS);assert.doesNotMatch(nova,/\p{Emoji_Presentation}/u);
  assert.match(nova,/<link rel="icon" href="\/img\/mono-bots-favicon\.svg[^"]*" type="image\/svg\+xml">/);
  const bots=[...nova.matchAll(/<(\w+)[^>]*data-bot="[^"]*"[^>]*>/g)];assert.ok(bots.length>=8);
  for(const b of bots)assert.match(b[0],/aria-hidden="true"/);
});

test('movimento reduzido, foco, celular e nada de terceiros',async()=>{
  const css=await ler('public/landing-mono/mono.css'),js=await ler('public/landing-mono/mono.mjs');
  assert.match(css,/prefers-reduced-motion:\s*reduce/);assert.match(css,/:focus-visible/);assert.match(css,/max-width:\s*(640|600|700)px/);
  assert.doesNotMatch(css+js+nova,/openbot|grok|\bxai\b/i);
  assert.match(js,/IntersectionObserver/,'bonequinhos só são desenhados perto da tela');
});

test('o visitante recebe a página nova no servidor e na Vercel',async()=>{
  assert.match(await ler('server.mjs'),/caminho === "\/" \? "conheca-mono\.html"/);
  const v=JSON.parse(await ler('vercel.json'));
  assert.equal(v.routes.find(r=>r.src==='/').dest,'/public/conheca-mono.html');
});
