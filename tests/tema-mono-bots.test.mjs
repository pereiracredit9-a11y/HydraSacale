// Tema 3 "Mono Bots": opcional, isolado dos outros dois e só decorativo.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {FORMAS,CORES,AREAS,botDaArea,estadoDe} from '../public/js/mono-bots.mjs';

const ler=f=>readFile(new URL('../'+f,import.meta.url),'utf8');
const ESCOPO=':root[data-theme="monobots"]';

test('toda área do menu real tem bonequinho próprio',async()=>{
  const html=await ler('public/index.html');
  const abas=[...html.matchAll(/<button class="aba"[^>]*data-aba="([\w-]+)"/g)].map(m=>m[1]);
  assert.ok(abas.length>=11); // o Estúdio ficou com as telas do dia a dia; a área privada tem menu próprio em /privado
  for(const a of abas){assert.ok(AREAS[a],a);assert.ok(FORMAS[AREAS[a][0]],a);}
  assert.equal(new Set(abas.map(a=>AREAS[a][1])).size,abas.length,'cada área com sua cor');
  assert.equal(botDaArea('area-nova').length,2);
});

test('16 formas e 18 cores',()=>{
  assert.equal(Object.keys(FORMAS).length,16);assert.equal(CORES.length,18);
});

test('só estados vazios e de carregamento ganham decoração; área de soltar arquivo não',()=>{
  const el=(classe,texto='')=>({classList:{contains:c=>classe.split(' ').includes(c)},textContent:texto});
  assert.equal(estadoDe(el('cartao vazio','Escolha um post')),'vazio');
  assert.equal(estadoDe(el('tg-vazio','Carregando…')),'carga');
  assert.equal(estadoDe(el('cv-carregando','Carregando o canvas…')),'carga');
  assert.equal(estadoDe(el('ms-vazio','Solte a imagem aqui')),null);
  assert.equal(estadoDe(el('cartao','Carregando')),null);
});

test('a pelúcia é feita por código: sem imagem, rede ou marca de terceiros',async()=>{
  for(const f of ['public/js/mono-bots.mjs','public/css/mono-bots.css','docs/mono-bots/previa.html']){
    // única imagem permitida: o iPhone só aceita PNG como ícone da tela de início (não é a pelúcia)
    const s=(await ler(f)).replace("'/img/mono-bots-180.png?v=1'","''");
    assert.doesNotMatch(s,/openbot|grok|\bxai\b/i,f);
    assert.doesNotMatch(s,/https?:\/\/(?!www\.w3\.org)|url\(\s*["']?(?!#|data:image\/svg)|\.(webp|png|jpe?g)\b|fetch\(/i,f);
  }
});

test('a prévia usa o mesmo desenho do painel',async()=>{
  const trecho=s=>s.replace(/\r/g,'').match(/\/\/ <desenho>\n([\s\S]*?)\/\/ <\/desenho>/)[1].replace(/^export /gm,'');
  assert.equal(trecho(await ler('docs/mono-bots/previa.html')),trecho(await ler('public/js/mono-bots.mjs')));
});

test('todo o CSS do tema fica preso ao tema: dark e foxpriv não mudam',async()=>{
  const css=(await ler('public/css/mono-bots.css')).replace(/\/\*[\s\S]*?\*\//g,'').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g,'').replace(/@media[^{]+\{/g,'');
  const soltos=[...css.matchAll(/([^{}]+)\{/g)].flatMap(m=>m[1].split(/,(?![^()]*\))/)).map(s=>s.trim()).filter(s=>s&&!s.startsWith(ESCOPO)&&!/^\.mb-/.test(s));
  assert.deepEqual(soltos,[]);
  assert.match(css,/\.mb-bot,\s*\.mb-deco\s*\{[^}]*display:\s*none/,'fora do tema nada aparece');
});

const lum=h=>{const [r,g,b]=h.match(/\w\w/g).map(x=>{const v=parseInt(x,16)/255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});return .2126*r+.7152*g+.0722*b;};
const contraste=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05);};

test('fundo preto, botão principal branco com texto preto, contraste, movimento reduzido',async()=>{
  const css=await ler('public/css/mono-bots.css'),v=n=>css.match(new RegExp('--'+n+':\\s*#([0-9a-f]{6})','i'))[1];
  assert.equal(v('fundo'),'000000');
  for(const t of ['texto','texto-2','texto-3'])assert.ok(contraste(v(t),v('superficie-2'))>=4.5,t);
  assert.ok(contraste(v('marca'),'ffffff')>=4.5,'texto branco sobre a cor de destaque');
  assert.ok(contraste(v('marca'),'000000')>=3,'destaque visível no preto');
  assert.match(css,/\.btn\.prim\b[^{]*\{[^}]*background:\s*#fff[^}]*color:\s*#000/);
  assert.match(css,/prefers-reduced-motion:\s*reduce/);
  assert.match(css,/\.hy-fundo[^{]*\{[^}]*display:\s*none/,'sem imagem de polvo');
});

test('o tema entra no seletor sem tirar os outros e vale desde o carregamento',async()=>{
  const app=await ler('public/js/app.mjs'),push=await ler('public/js/sale-push-view.mjs');
  for(const t of ['"dark", "Azul noturno"','"foxpriv", "Vermelho e preto"','"monobots", "Mono Bots"'])assert.ok(app.includes(t),t);
  assert.match(push,/data-t="monobots"/);
  for(const f of ['public/index.html','public/ranking.html']){
    const html=await ler(f);assert.match(html,/\/css\/mono-bots\.css/,f);assert.match(html,/\/js\/mono-bots\.mjs/,f);
    const boot=html.match(/<script>(try\{var \w=localStorage[\s\S]*?)<\/script>/)[1];
    for(const [salvo,esperado] of [['monobots','monobots'],['dark','dark'],['foxpriv','foxpriv'],['claro','monobots'],[null,'monobots']]){
      let aplicado;new Function('localStorage','document',boot)({getItem:()=>salvo},{documentElement:{setAttribute:(n,x)=>aplicado=x},querySelector:()=>({setAttribute(){}})});
      assert.equal(aplicado,esperado,f+' '+salvo);
    }
  }
  const fn=app.match(/function definirTema\(t\) \{[\s\S]*?\r?\n\}/)[0];
  for(const [pedido,esperado] of [['monobots','monobots'],['foxpriv','foxpriv'],['dark','dark'],['light','dark']]){
    const S={};let cor;new Function('S','localStorage','document',fn+';definirTema('+JSON.stringify(pedido)+')')(S,{setItem(){}},{documentElement:{setAttribute(){}},querySelector:()=>({setAttribute:(n,x)=>cor=x})});
    assert.equal(S.tema,esperado);if(pedido==='monobots')assert.equal(cor,'#000000');
  }
});

// Ícones que tinham azul fixo em outros CSS ficam em preto, branco e cinza só neste tema.
const ICONES=['.adm-marca-ico','.adm-kpi-ico','.cofre-selo','.lic-selo','.fox-upload .upload-icon','.mat-instagram-icon','.mat-ig-upload-icon','.mat-ig-mode.selected>i','.tg-kpi-ic','.tg-vazio-ic','.tg-config-ic','.tg-conectar-icone','.tg-svg','.pbp-seta','.pbp-fechar','.ms-minimapa-svg rect:first-of-type'];
test('ícones que eram azuis fixos ficam neutros no tema',async()=>{
  const css=await ler('public/css/mono-bots.css'),bloco=css.match(/\/\* <icones-neutros> \*\/([\s\S]*?)\/\* <\/icones-neutros> \*\//)?.[1];
  assert.ok(bloco,'bloco de ícones');
  for(const s of ICONES)assert.ok(bloco.includes(s),s);
  const cores=[...bloco.matchAll(/#([0-9a-f]{6})\b/gi)].map(m=>m[1]);assert.ok(cores.length);
  for(const c of cores){const v=c.match(/\w\w/g).map(x=>parseInt(x,16));assert.ok(Math.max(...v)-Math.min(...v)<=16,'não é cinza: #'+c);}
  for(const regra of bloco.matchAll(/([^{}]+)\{[^{}]*\}/g))for(const s of regra[1].replace(/\/\*[\s\S]*?\*\//g,'').split(/,(?![^()]*\))/))assert.ok(s.trim().startsWith(ESCOPO),s.trim());
});

test('cache do app renovado e com os arquivos do tema, nos mesmos endereços da página',async()=>{
  const sw=await ler('public/sw.js'),html=await ler('public/index.html');
  assert.ok(+sw.match(/estudio-shell-v(\d+)/)[1]>=170);
  for(const f of ['/css/mono-bots.css','/js/mono-bots.mjs','/css/foxpriv-ui.css']){
    const url=f+(html.split(f)[1].match(/^\?v=\d+/)?.[0]||'');
    assert.ok(sw.includes("'"+url+"'"),url);
  }
});
