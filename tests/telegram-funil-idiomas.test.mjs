import test from 'node:test';
import assert from 'node:assert/strict';
import {precoDe,nomeSemPreco,idiomaDoTexto} from '../public/js/telegram-precos.mjs';
import {converterCapturaFiel,sessoesDaCaptura} from '../public/js/telegram-captura-fiel.mjs';
import {configDaCobranca,moedasDoFluxo,localeDe} from '../public/js/telegram-idiomas.mjs';
import {prepararCobrancas} from '../public/js/telegram-cobrancas-auto.mjs';
import {diasDe} from '../public/js/telegram-importar.mjs';
import {normalizarGrafoConfig} from '../lib/telegram-grafo.mjs';
import {vFluxoStudio} from '../public/js/telegram-studio.mjs';

// Mesmo formato de um ZIP real: o histórico começa cortado (sem o vídeo) em inglês/US$,
// depois um /start abre a versão em espanhol/€ com o vídeo de abertura.
const planos=(m)=>[['6.90','30 DAYS PROMO'],['9.90','3 MONTH VIP'],['14.90','SPECIAL'],['19.90','ALL PLANS'],['75.00','VIDEO CALL']].map(([v,n],i)=>({linha:i,coluna:0,texto:(m==='$'?'$'+v:v.replace('.',',')+' €')+' / '+n,tipo:'keyboardInlineButton',url:''}));
const bot=(o)=>({tipo:'bot',origem:'bot',pausaSegundos:2,...o});
const captura=()=>({formato:'estudio-funil-telegram',versao:3,modo:'fiel',bot:{nome:'Bot Teste',usuario:'bot_teste'},passos:[
  bot({texto:'Welcome! Here is what you get with your access.',pausaSegundos:0}),
  bot({texto:'Choose one of the plans below',botoes:planos('$'),teclado:'inline'}),
  bot({texto:'Finish the payment through the link below',botoes:[{texto:'Make payment 👉',url:''}],teclado:'inline'}),
  {tipo:'voce',origem:'você',texto:'/start'},
  bot({texto:'',tipoMidia:'video',arquivos:['midias/005-video.mp4'],pausaSegundos:1}),
  bot({texto:'¡Bienvenido! Esto es lo que recibes con tu acceso.'}),
  bot({texto:'Elige uno de los planes abajo',botoes:planos('€'),teclado:'inline'}),
  bot({texto:'Finaliza el pago a través del enlace abajo',botoes:[{texto:'Hacer pago 👉',url:''}],teclado:'inline'}),
]});

test('preço e moeda de botões em US$, €, £ e R$',()=>{
  assert.deepEqual(precoDe('$6.90 / 30 DAYS'),{centavos:690,moeda:'USD'});
  assert.deepEqual(precoDe('6,90 € / VIP'),{centavos:690,moeda:'EUR'});
  assert.deepEqual(precoDe('14.90€'),{centavos:1490,moeda:'EUR'});
  assert.deepEqual(precoDe('£4.99 plan'),{centavos:499,moeda:'GBP'});
  assert.deepEqual(precoDe('VIP - R$ 1.990,00'),{centavos:199000,moeda:'BRL'});
  assert.deepEqual(precoDe('US$ 1,234.50'),{centavos:123450,moeda:'USD'});
  assert.equal(precoDe('Make payment 👉'),null);
  assert.equal(nomeSemPreco('$9.90 / 3 MONTH VIP 🏇🏼'),'3 MONTH VIP');
  assert.equal(idiomaDoTexto('Elige uno de los planes abajo'),'es');
  assert.equal(idiomaDoTexto('Choose one of the plans below'),'en');
});

test('duração do plano em inglês e espanhol',()=>{
  assert.equal(diasDe('$9.90 / 3 MONTH VIP'),90);assert.equal(diasDe('30 DAYS PROMO'),30);assert.equal(diasDe('1 year access'),365);
  assert.equal(diasDe('2 semanas'),14);assert.equal(diasDe('VIP 7 dias'),7);assert.equal(diasDe('plano mensal'),30);
});

test('captura com dois idiomas: vídeo de abertura, escolha English/Europa e 5 planos em cada moeda',()=>{
  const meta=captura();
  assert.equal(sessoesDaCaptura(meta.passos).length,2);
  const r=converterCapturaFiel(meta,{urls:new Map([['midias/005-video.mp4','https://cdn.exemplo/v.mp4']])}),g=r.config.grafo;
  const para=(de,porta='')=>g.nos.find(n=>n.id===g.arestas.find(a=>a.de===de&&a.porta===porta)?.para);
  const primeiro=para('inicio');
  assert.equal(primeiro.tipo,'midia');assert.equal(primeiro.midia.tipo,'video');assert.equal(primeiro.midia.url,'https://cdn.exemplo/v.mp4');
  const seletor=para(primeiro.id);
  assert.equal(seletor.tipo,'botoes');assert.deepEqual(seletor.botoes.map(b=>b.texto),['🇺🇸 English','🇪🇺 Europa']);
  const pix=g.nos.filter(n=>n.tipo==='pix');
  assert.equal(pix.length,10);assert.equal(r.resumo.versoes,2);
  assert.deepEqual(pix.filter(n=>n.moeda==='USD').map(n=>n.centavos),[690,990,1490,1990,7500]);
  assert.deepEqual(pix.filter(n=>n.moeda==='EUR').map(n=>n.centavos),[690,990,1490,1990,7500]);
  assert.ok(pix.filter(n=>n.moeda==='EUR').every(n=>n.idioma==='es'&&/Finaliza el pago/.test(n.textoAntes)));
  assert.ok(pix.filter(n=>n.moeda==='USD').every(n=>n.idioma==='en'&&/Finish the payment/.test(n.textoAntes)));
  assert.equal(pix.find(n=>n.nome==='3 MONTH VIP'&&n.moeda==='USD').dias,90);
  // O botão "Make payment / Hacer pago" do bot original não entra: cada plano gera a cobrança do painel.
  assert.ok(!g.nos.some(n=>n.tipo==='botoes'&&n.botoes.some(b=>/payment|Hacer pago/.test(b.texto))));
  assert.ok(g.nos.filter(n=>n.tipo==='botoes'&&n.botoes.some(b=>precoDe(b.texto))).every(n=>n.botoes.every(b=>!b.url&&g.arestas.some(a=>a.de===n.id&&a.porta===b.id&&pix.some(p=>p.id===a.para)))));
  // Salvar no servidor mantém moeda e idioma de cada cobrança.
  const norm=normalizarGrafoConfig(r.config);
  assert.deepEqual([...new Set(norm.grafo.nos.filter(n=>n.tipo==='pix').map(n=>n.moeda+'/'+n.idioma))].sort(),['EUR/es','USD/en']);
  assert.deepEqual([...moedasDoFluxo(norm)].sort(),['EUR','USD']);
});

test('captura de um idioma só continua linear e em reais sem moeda própria',()=>{
  const meta={formato:'estudio-funil-telegram',modo:'fiel',bot:{nome:'B'},passos:[{tipo:'voce',texto:'/start'},bot({texto:'Escolha um dos planos abaixo',botoes:[{texto:'R$ 19,90 - 30 dias'},{texto:'R$ 49,90 - 3 meses'}]})]};
  const g=converterCapturaFiel(meta).config.grafo,pix=g.nos.filter(n=>n.tipo==='pix');
  assert.equal(pix.length,2);assert.ok(pix.every(n=>!n.moeda));assert.deepEqual(pix.map(n=>n.dias),[30,90]);
  assert.ok(!g.nos.some(n=>n.botoes?.some(b=>b.id.startsWith('idioma_'))));
});

test('cobrança com moeda própria usa idioma e moeda dela',()=>{
  const f={versao:3,grafo:{nos:[]}};
  assert.deepEqual(localeDe(configDaCobranca(f,{moeda:'EUR',idioma:'es'})),{idioma:'es',moeda:'EUR',local:'es-ES'});
  assert.equal(localeDe(configDaCobranca({...f,idioma:'en'},{moeda:'BRL'})).moeda,'BRL');
  assert.equal(configDaCobranca(f,{}),f);
  assert.equal(prepararCobrancas({versao:3,grafo:{inicio:'inicio',nos:[{id:'inicio',tipo:'inicio'},{id:'m',tipo:'botoes',texto:'Choose',botoes:[{id:'b1',texto:'$5.00 / VIP'}]}],arestas:[{de:'inicio',para:'m'}]}}).grafo.nos.find(n=>n.tipo==='pix').moeda,'USD');
});

test('etapa com botões mostra campo para o link de cada botão e só aceita https',()=>{
  const c={versao:3,grafo:{inicio:'inicio',nos:[{id:'inicio',tipo:'inicio'},{id:'b',tipo:'botoes',texto:'Finaliza el pago',botoes:[{id:'b1',texto:'Hacer pago 👉',url:'https://meu.link/pagar'}]}],arestas:[{de:'inicio',para:'b'}]}};
  const html=vFluxoStudio(c);
  assert.match(html,/Link do botão “Hacer pago 👉”/);
  assert.match(html,/data-p="grafo\.nos\.1\.botoes\.0\.url"/);
  assert.match(html,/value="https:\/\/meu\.link\/pagar"/);
  const ruim=normalizarGrafoConfig({...c,grafo:{...c.grafo,nos:[c.grafo.nos[0],{...c.grafo.nos[1],botoes:[{id:'b1',texto:'Pagar',url:'javascript:alert(1)'}]}]}});
  assert.equal(ruim.grafo.nos.find(n=>n.id==='b').botoes[0].url,'');
});
