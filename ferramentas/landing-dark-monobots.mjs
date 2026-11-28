const equipe=[['quadrado','#b73a36',226,49,49,-9],['triangulo','#9a3b8f',150,77,21,12],['circulo','#7948bd',148,20,25,-14],['macio','#df6c23',166,80,70,14],['pentagono','#238c73',128,22,77,-8]];
const bot=(forma,cor,tam,classe='',estilo='')=>`<span class="${classe}" data-dark-bot="${forma},${cor},${tam}" style="--size:${tam}px;${estilo}" aria-hidden="true"></span>`;
const palco=classe=>`<div class="od-dark-stage ${classe}" aria-hidden="true">${equipe.map(([f,c,t,x,y,a])=>bot(f,c,t,'',`--x:${x}%;--y:${y}%;--a:${a}deg`)).join('')}</div>`;

export function vestirOperacaoDark(html){
  if(html.includes('od-monobots'))return html;
  html=html.replace('</head>','<link rel="stylesheet" href="/css/mono-bots.css?v=5"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&display=swap"><link rel="stylesheet" href="/landing-mono/dark.css?v=1"><script type="module" src="/landing-mono/dark.mjs?v=1"></script></head>');
  html=html.replace('<body>','<body class="od-monobots">');
  html=html.replace(/(<figure class="od-hero-art">)[\s\S]*?(<figcaption>)/,'$1'+palco('')+'$2');
  html=html.replace(/<img class="od-ending-art"[^>]*>/,palco('od-dark-finale'));
  let i=0;
  html=html.replace(/<div class="od-icon">/g,()=>{const [f,c]=equipe[i++%equipe.length];return '<div class="od-icon">'+bot(f,c,68,'od-dark-icon');});
  html=html.replace(/<img src="\/img\/(?:hydra|raposa)-simbolo\.svg[^>]*>/g,img=>bot('quadrado','#b73a36',38,'od-dark-brand')+img);
  html=html.replace(/<span style="--bot:(\d+)">[\s\S]*?<\/svg><\/span>/g,(_,n)=>{const [f,c]=equipe[Number(n)%equipe.length];return `<span style="--bot:${n}">${bot(f,c,110)}</span>`;});
  return html;
}
