// Mono Bots "equipe presente": faixa, cenas, favicon e o fim do azul fixo, só neste tema.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {AREAS,estadoDe,trocarFavicon} from '../public/js/mono-bots.mjs';
import {OBJETOS,FALAS,CARGA,CONVITES} from '../public/js/mono-bots-equipe.mjs';
import {TEMAS,dentes} from '../public/js/mono-temas.mjs';
import {neutralizar,cinza,gerar} from '../ferramentas/gerar-mono-bots-neutros.mjs';

const ler=async f=>(await readFile(new URL('../'+f,import.meta.url),'utf8')).replace(/\r/g,'');

test('cada área tem objeto, fala, convite e frases de carregamento',()=>{
  for(const a of Object.keys(AREAS)){
    assert.match(OBJETOS[a]||'',/<(path|rect|circle)/,a);
    assert.ok(FALAS[a]?.length>=2,a);assert.ok(CONVITES[a],a);
    assert.ok(CARGA[a]?.length>=2,a);
  }
});

test('fala decorativa não afirma ação; "preparando" só existe no carregamento',()=>{
  for(const t of [...Object.values(FALAS).flat(),...Object.values(CONVITES)]){
    assert.doesNotMatch(t,/(?<![\p{L}])(estou|estamos|estão|tô|publiquei|agendei|salvei|enviei|preparei|publicamos|agendamos)(?![\p{L}])/iu,t);
    assert.doesNotMatch(t.replace(/\bquando\b/gi,''),/\p{L}+(ando|endo|indo)(?![\p{L}])/iu,t);
  }
  for(const t of Object.values(CARGA).flat())assert.match(t,/…$/,t);
  assert.doesNotMatch(JSON.stringify([FALAS,CONVITES,CARGA]),/\p{Extended_Pictographic}/u);
});

test('erro de carregamento vira cena de erro, sem contar o texto da própria decoração',()=>{
  const el=(classe,texto)=>({classList:{contains:c=>classe.split(' ').includes(c)},textContent:texto});
  assert.equal(estadoDe(el('cartao vazio','Não foi possível carregar o estúdio')),'erro');
  assert.equal(estadoDe(el('mat-panel mat-loading','Carregando seu espaço de criação…')),'carga');
  const comDeco={...el('vazio','Preparando…Nada aqui'),childNodes:[{classList:{contains:c=>c==='mb-deco'},textContent:'Preparando…'},{textContent:'Nada aqui'}]};
  assert.equal(estadoDe(comDeco),'vazio');
});

test('favicon troca no tema e volta ao original ao sair',()=>{
  const attrs={href:'/img/estudio-192.png?v=hydra-1',type:'image/png'},link={dataset:{},getAttribute:n=>attrs[n]??null,setAttribute:(n,v)=>attrs[n]=v,removeAttribute:n=>delete attrs[n]};
  const doc={querySelectorAll:s=>{assert.match(s,/rel~="icon"/);return [link];}};
  trocarFavicon(doc,true);trocarFavicon(doc,true);
  assert.match(attrs.href,/mono-bots-favicon\.svg/);assert.equal(attrs.type,'image/svg+xml');
  trocarFavicon(doc,false);
  assert.deepEqual(attrs,{href:'/img/estudio-192.png?v=hydra-1',type:'image/png'});
});

test('ícone da tela de início também troca no tema e volta ao original',async()=>{
  const attrs={rel:'apple-touch-icon',href:'/img/estudio-180.png?v=hydra-1'},link={dataset:{},getAttribute:n=>attrs[n]??null,setAttribute:(n,v)=>attrs[n]=v,removeAttribute:n=>delete attrs[n]};
  const doc={querySelectorAll:s=>{assert.match(s,/apple-touch-icon/);return [link];}};
  trocarFavicon(doc,true);assert.match(attrs.href,/mono-bots-180\.png/);
  trocarFavicon(doc,false);assert.deepEqual(attrs,{rel:'apple-touch-icon',href:'/img/estudio-180.png?v=hydra-1'});
  const png=await readFile(new URL('../public/img/mono-bots-180.png',import.meta.url));
  assert.equal(png.readUInt32BE(16),180);assert.equal(png.readUInt32BE(20),180);
});

test('abertura e entrada do tema não usam a logo vermelha',async()=>{
  const css=await ler('public/css/mono-bots.css');
  assert.match(css,/#appSplash \{ background: #000; \}/);
  assert.match(css,/#appSplash::before \{[^}]*data:image\/svg\+xml/);
  assert.match(css,/\.login-fundo :is\(\.login-mascote, \.logo-motion\) \{ display: none; \}/);
});

const canal=h=>h.match(/\w\w/g).map(x=>parseInt(x,16));
const lum=h=>{const [r,g,b]=canal(h).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});return .2126*r+.7152*g+.0722*b;};

test('o cinza mantém a luminância (e o contraste) do azul que substitui',()=>{
  for(const azul of ['2f80f5','9fb3df','0b1224','38bdf8','6366f1']){
    const c=cinza('#'+azul).slice(1);assert.equal(new Set(canal(c)).size,1,c);
    assert.ok(Math.abs(lum(c)-lum(azul))<.01,azul);
  }
  for(const outra of ['#e5484d','#4ade80','#f5c542','#ffffff','#8a8a8a'])assert.equal(cinza(outra),outra);
});

test('neutralizador: só o tema, respeita a última regra, ignora outros temas e keyframes',()=>{
  const css=neutralizar([
    '.a{color:#2f80f5;margin:0}.a:hover,.b{background:rgba(59,109,255,.2) url("#x");background-size:cover}',
    '.c{color:#3b6dff}.c{color:#fff}:root{--az:#2952e3}@media (max-width:700px){.d{border:1px solid #38bdf8}}',
    ':root[data-theme="foxpriv"] .e{color:#2f80f5}@keyframes k{to{color:#2f80f5}}.f{color:#e5484d}',
  ]);
  assert.match(css,/:where\(:root\[data-theme="monobots"\]\) \.a\{color:#[0-9a-f]{6}\}/);
  assert.match(css,/background:rgba\((\d+),\1,\1,\.2\) url\("#x"\);background-size:cover/);
  assert.match(css,/:root:where\(\[data-theme="monobots"\]\)\{--az:/);
  assert.match(css,/@media \(max-width:700px\)\{/);
  assert.doesNotMatch(css,/\.c\{|\.e\{|\.f\{|keyframes|margin/);
});

test('o CSS neutro publicado está em dia com os CSS do painel',async()=>{
  assert.equal(await ler('public/css/mono-bots-neutros.css'),await gerar(),'rode: node ferramentas/gerar-mono-bots-neutros.mjs');
});

test('neutros só carregam no tema; a cena tem entrada, festa e erro',async()=>{
  const js=await ler('public/js/mono-bots.mjs'),html=await ler('public/index.html'),css=await ler('public/css/mono-bots.css');
  assert.doesNotMatch(html,/mono-bots-neutros/,'o arquivo entra por JavaScript, só no tema');
  assert.match(js,/mono-bots-neutros\.css/);
  for(const re of [/\.mb-faixa/,/@keyframes mb-entra/,/@keyframes mb-festa/,/@keyframes mb-ops/])assert.match(css,re);
});

test('cache inclui os arquivos novos',async()=>{
  const sw=await ler('public/sw.js');
  assert.ok(+sw.match(/estudio-shell-v(\d+)/)[1]>=171);
  const js=await ler('public/js/mono-bots.mjs');
  const equipe=js.match(/'\.\/mono-bots-equipe\.mjs(\?v=\d+)'/)[1],neutros=js.match(/\/css\/mono-bots-neutros\.css\?v=\d+/)[0];
  for(const u of ['/js/mono-bots-equipe.mjs'+equipe,neutros,'/img/mono-bots-favicon.svg'])assert.ok(sw.includes("'"+u),u);
});

test('movimento reduzido para tudo o que é novo: entrada, objeto e confete',async()=>{
  const css=await ler('public/css/mono-bots.css'),bloco=css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(bloco,/\.mb-objeto/);assert.match(bloco,/#tela\.mb-entrando > \*/);
  assert.match(bloco,/\.mb-faixa\.mb-festa::after\s*\{[^}]*content:\s*none/);
});

test('cada área tem mascote temático próprio, inclusive o Financeiro',()=>{
  assert.deepEqual(Object.keys(TEMAS).sort(),Object.keys(AREAS).sort());
  assert.ok(AREAS.financeiro);
  assert.equal(new Set(Object.values(TEMAS).map(t=>t.acessorio)).size,Object.keys(TEMAS).length,'nenhum acessório repetido');
  for(const [area,t] of Object.entries(TEMAS)){
    assert.match(t.acessorio,/<(path|circle|g) /,area);
    assert.doesNotMatch(t.acessorio,/undefined|NaN|<script|href=/,area);
  }
});

test('ajustes é engrenagem que gira; financeiro, integrações e posts têm forma própria',()=>{
  for(const a of ['ajustes','financeiro','integracoes','posts']){assert.ok(TEMAS[a].corpo,a);assert.equal(TEMAS[a].olhos.length,2,a);}
  assert.equal(TEMAS.ajustes.gira,true);
  assert.equal(dentes(8,25,20).match(/[ML]/g).length,32,'8 dentes de 4 pontos');
  assert.ok(TEMAS.integracoes.pinos,'tomada com pinos');
});

test('o painel veste os bonequinhos e o movimento reduzido para os acessórios',async()=>{
  const js=await ler('public/js/mono-bots.mjs'),css=await ler('public/css/mono-bots.css');
  assert.match(js,/mascote\(aba\.dataset\.aba,28\)/);assert.match(js,/el\.append\(mascote\(area,56\)/);
  // a engrenagem usa "rotate": o "transform" das camadas é travado pelo tema
  assert.match(css,/\.mb-a \{[^}]*animation:/);assert.match(css,/@keyframes mb-gira \{ to \{ rotate: 360deg; \} \}/);
  for(const [,nome] of css.matchAll(/animation(?:-name)?:\s*(mb-[\w-]+)/g))assert.ok(css.includes('@keyframes '+nome+' '),nome);
  assert.match(css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)')),/\.mb-bot \*[^{]*\{ animation: none !important/);
});
