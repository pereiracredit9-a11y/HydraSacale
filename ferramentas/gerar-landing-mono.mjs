// Gera public/conheca-mono.html a partir de public/conheca.html: mesmos textos, links e funções,
// com o visual Mono Bots. Mudou a oferta na conheca.html? Rode:  node ferramentas/gerar-landing-mono.mjs
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const icone=(d,classe='mono-ic')=>`<svg class="${classe}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC={
  '✦':icone('<path d="M12 3l2 6 6 3-6 3-2 6-2-6-6-3 6-3z"/>'),
  '◷':icone('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  '↗':icone('<path d="M7 17 17 7M9 7h8v8"/>'),
  '⌄':icone('<path d="m6 9 6 6 6-6"/>')
};
// Bonequinho decorativo: forma, cor, tamanho e (opcional) olhos escuros.
const bot=(spec,classe='')=>{const tam=spec.split(',')[2];return `<span class="mono-bot${classe&&' '+classe}" data-bot="${spec}" style="--t:${tam}px" aria-hidden="true"></span>`;};
const turma=(classe,lista)=>`<div class="mono-turma ${classe}" aria-hidden="true">${lista.map(s=>bot(s)).join('')}</div>`;

export function gerar(origem){
  let h=origem.replace(/\r/g,'').replace(/ data-astro-cid-\w+="[^"]*"/g,'');
  const trocar=(alvo,novo)=>{const antes=h;h=h.replace(alvo,novo);if(h===antes)throw new Error('a conheca.html mudou: não achei '+alvo);};

  // Cabeçalho: folhas e ícone próprios.
  trocar('<script src="/landing-v2/tema.js"></script>','<script src="/landing-mono/tema.js?v=1"></script>');
  trocar(/<meta name="theme-color" content="[^"]*">/,'<meta name="theme-color" content="#000000">');
  trocar(/<link rel="icon" href="[^"]*">/,'<link rel="icon" href="/img/mono-bots-favicon.svg?v=1" type="image/svg+xml">');
  trocar(/<link rel="preload"[^>]*><link rel="stylesheet" href="\/landing-v2\/reference.css"><link rel="stylesheet" href="\/landing-v2\/estudio.css\?v=2">/,
    '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Onest:wght@400;500;600;700&display=swap"><link rel="stylesheet" href="/css/mono-bots.css?v=5"><link rel="stylesheet" href="/landing-mono/mono.css?v=1">');
  trocar(/<link rel="stylesheet" href="\/landing-v2\/personalidade.css\?v=2">/,'<script type="module" src="/landing-mono/mono.mjs?v=1"></script>');

  // Arte antiga sai; a turma entra.
  trocar(/<figure class="se-hero-art">[\s\S]*?<\/figure>/,'');
  trocar('<div class="hero__shot rise rise--zoom">',turma('mono-palco',['gota,#e547c4,96','quadrado,#8b5cf6,128','circulo,#f4f4f6,188,escuro','nuvem,#12b5a5,136','triangulo,#f29100,104','trevo,#22b455,88'])+'<div class="hero__shot rise rise--zoom">');
  trocar(/<div class="pix__hand pix__hand--left[\s\S]*?(?=<div class="pix__inner)/,'');
  const cartoes=['macio,#f29100,72','quadrado,#8b5cf6,72','gota,#e547c4,72','nuvem,#12b5a5,72'];let n=0;
  trocar(/<div class="card">/g,()=>'<div class="card">'+bot(cartoes[n++]));
  const casos=['macio,#f29100,92','quadrado,#8b5cf6,92','gota,#e547c4,92','nuvem,#12b5a5,92','macio,#00b878,92','circulo,#f05bb5,92'];let m=0;
  trocar(/<div class="se-case-art">/g,()=>'<div class="se-case-art">'+bot(casos[m++]));
  trocar(/<div class="sim__avo"[^>]*>[\s\S]*?<\/div>/,'<div class="sim__avo" aria-hidden="true">'+bot('hexagono,#ff7a1a,150')+'</div>');
  trocar(/<span class="se-muse-star"[^>]*>✦<\/span><img class="se-muse-image"[^>]*>/,turma('mono-roda',['pilula,#5b6cff,92','circulo,#f4f4f6,150,escuro','bolha,#4fbf26,104']));
  trocar(/<div class="cta__art se-renaissance-finale"><img[^>]*><\/div>/,'<div class="cta__art">'+turma('mono-final',['losango,#b44cf0,88','macio,#2f8cff,116','gota,#e547c4,100','circulo,#f4f4f6,170,escuro','pentagono,#1d9bf0,112','nuvem,#12b5a5,128','trevo,#d95bf5,84'])+'</div>');
  trocar('<div class="se-chat-phone">',bot('gota,#4fbf26,110','mono-espia')+'<div class="se-chat-phone">');
  trocar('<div class="se-chart">',bot('circulo,#ffd23f,64','mono-topo')+'<div class="se-chart">');
  // A marca desenhada vira o bonequinho branco; o nome continua escrito.
  trocar(/<img src="\/img\/hydra-simbolo\.svg\?v=hydra-1"[^>]*>/g,bot('macio,#f4f4f6,38,escuro','mono-marca'));

  // Sinais em caractere viram ícones de linha.
  trocar('<span>▮▮▮ ◉ ▰</span>',`<span aria-hidden="true">${icone('<path d="M4 18v-3M9 18v-6M14 18V9M19 18V6"/>')}</span>`);
  trocar('<span>☰</span><span>◌ &nbsp; ⋮</span>',`<span aria-hidden="true">${icone('<path d="M4 7h16M4 12h16M4 17h10"/>')}</span><span aria-hidden="true">${icone('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>')}</span>`);
  trocar(/(<button class="se-menu-toggle"[^>]*>)☰(<\/button>)/,'$1$2');
  trocar(/[✦◷↗⌄]/g,c=>IC[c]);
  return h;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const pub=new URL('../public/',import.meta.url);
  writeFileSync(new URL('conheca-mono.html',pub),gerar(readFileSync(new URL('conheca.html',pub),'utf8')));
  console.log('public/conheca-mono.html gerada');
}
