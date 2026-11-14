import fs from 'node:fs/promises';

// Aplicação única sobre a landing estática adaptada da referência.
let html=await fs.readFile('public/conheca.html','utf8');
if(html.includes('se-hero-kicker'))throw Error('Personalização já aplicada. Edite os arquivos finais diretamente.');
const brands=[['instagram','Instagram'],['tiktok','TikTok'],['youtube','YouTube'],['pinterest','Pinterest'],['claude','Claude'],['chatgpt','ChatGPT']];
await fs.mkdir('public/landing-v2/brands',{recursive:true});
for(const [name] of brands){
  let svg=await fs.readFile(name==='claude'?'ferramentas/video/logos/svgl_claude-ai-icon.svg':name==='chatgpt'?'ferramentas/video/logos/svgl_openai.svg':`public/landing/brands/${name}.svg`,'utf8');
  if(name==='instagram')svg=svg.replace('<path ', '<defs><linearGradient id="ig" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#ffbd5b"/><stop offset=".45" stop-color="#f03b78"/><stop offset="1" stop-color="#8238d5"/></linearGradient></defs><path fill="url(#ig)" ');
  if(name==='tiktok')svg=svg.replace('<path ', '<path fill="#111827" stroke="#25f4ee" stroke-width=".35" ');
  if(name==='youtube'||name==='pinterest')svg=svg.replace('<path ',`<path fill="${name==='youtube'?'#ff0033':'#e60023'}" `);
  if(name==='chatgpt')svg=svg.replaceAll(/fill="(?:#(?:000000|000|0[0-9a-f]{5})|black)"/gi,'fill="#10a37f"');
  await fs.writeFile(`public/landing-v2/brands/${name}.svg`,svg);
}
html=html.replaceAll('/landing/brands/','/landing-v2/brands/');
html=html.replace(/(<ul class="logos__copy"[^>]*>)[\s\S]*?<\/ul>/g,(_,open)=>open+brands.map(([n,t])=>`<li class="se-network"><img src="/landing-v2/brands/${n}.svg" alt="" width="30" height="30" loading="lazy"><span>${t}</span></li>`).join('')+'</ul>');
html=html.replace('Suas redes, na mesma rotina.','Suas redes. Suas ferramentas. Seu universo criativo.');
html=html.replace(/<div class="se-phone-networks">[\s\S]*?<\/div>/,`<div class="se-phone-networks">${brands.map(([n,t])=>`<span title="${t}"><img src="/landing-v2/brands/${n}.svg" alt="${t}" width="25" height="25"></span>`).join('')}</div>`);
html=html.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/,`<div class="se-hero-kicker"><span></span> SUA PRÓXIMA FASE COMEÇA AQUI</div><h1 class="se-title se-title-new">Sua criatividade.<br><span>Em outro nível.</span></h1><div class="se-hero-controls" aria-label="Experimente seu planejamento">Quero criar <button type="button" data-cycle-posts aria-label="Alterar quantidade de posts"><span data-hero-count>12 posts</span></button> no <button type="button" data-cycle-network aria-label="Alterar rede social"><span data-hero-network>Instagram</span></button><span>e deixar minha semana pronta.</span></div>`);
html=html.replace(/<p class="frase__meta[^>]*>[\s\S]*?<\/p>/,'<p class="frase__meta">Da primeira ideia à próxima publicação.<br>Crie, organize e acompanhe suas redes em <strong>um só Estúdio.</strong></p>');
html=html.replace(/<p class="hero-frase__note"[^>]*>[\s\S]*?<\/p>/,'<div class="se-hero-benefits"><span>✦ Mais espaço para criar</span><span>◷ Sua semana organizada</span><span>↗ Suas redes conectadas</span></div>');
html=html.replace('<div class="hero-frase"','<div class="hero-frase"');
html=html.replace(/<p class="scribble[\s\S]*?<\/p>/,'');
const theme='<button class="se-theme-toggle" type="button" aria-label="Ativar tema escuro" aria-pressed="false"><svg class="se-theme-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20.8 13A9 9 0 0 1 11 3.2 9 9 0 1 0 20.8 13Z"/></svg><svg class="se-theme-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg></button>';
html=html.replace('<div class="se-nav-actions">',theme+'<div class="se-nav-actions">');
html=html.replace('</head>','<link rel="stylesheet" href="/landing-v2/personalidade.css?v=2"></head>');
html=html.replace('<meta charset="utf-8">','<meta charset="utf-8"><script src="/landing-v2/tema.js"></script>');
html=html.replace('/estudio.mjs?v=1','/estudio.mjs?v=2').replace('/estudio.css?v=1','/estudio.css?v=2');
html=html.replace('<body','<body');
await fs.writeFile('public/conheca.html',html);

function rgb(hex){let x=hex.slice(1);if(x.length===3||x.length===4)x=x.split('').map(c=>c+c).join('');return [parseInt(x.slice(0,2),16)/255,parseInt(x.slice(2,4),16)/255,parseInt(x.slice(4,6),16)/255,x.slice(6)];}
function hsl(r,g,b){const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;let h=0,s=0;if(d){s=d/(1-Math.abs(2*l-1));h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360;}return [h,s,l];}
function fromHsl(h,s,l,alpha=''){const a=s*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,'0');};return '#'+f(0)+f(8)+f(4)+alpha;}
for(const file of ['public/landing-v2/reference.css','public/landing-v2/estudio.css']){
 let css=await fs.readFile(file,'utf8');
 css=css.replace(/#[\da-f]{3,8}\b/gi,hex=>{
   if(![4,5,7,9].includes(hex.length))return hex;
   const [r,g,b,alpha]=rgb(hex);let [h,s,l]=hsl(r,g,b);
   if(h>=55&&h<=195){h=224;if(s>.1)s=Math.min(.85,Math.max(.35,s));}
   const light=fromHsl(h,s,l,alpha);
   let dl=l;
   if(l>.84)dl=.07+(1-l)*.65;
   else if(l>.67)dl=.20+(1-l)*.2;
   else if(l<.43)dl=.93-l*.36;
   else dl=Math.max(.6,l);
   const dark=fromHsl(h,s,dl,alpha);
   return `light-dark(${light},${dark})`;
 });
 await fs.writeFile(file,css);
}
console.log('Topo, marcas coloridas e paleta com suporte a temas aplicados.');
