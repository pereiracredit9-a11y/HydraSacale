// Mono Bots temáticos: cada área ganha um acessório (e algumas, a forma do tema). Só decorativos.
// Desenho na mesma grade 48x48 do bonequinho; nada de imagem nem rede.
const T='#12001c',C='#fff3d8',O='#ffd23f',P='#c9cdd6';
// Formas chapadas com o contorno escuro dos olhos.
const f=(d,cor,extra='')=>`<path d="${d}" fill="${cor}" stroke="${T}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"${extra}/>`;
const l=(d,cor=T,w=1.8)=>`<path d="${d}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const o=(x,y,r,cor,extra='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${cor}" stroke="${T}" stroke-width="1.6"${extra}/>`;
const anima=(nome,miolo)=>`<g class="mb-a mb-a-${nome}">${miolo}</g>`;

// Contorno de engrenagem (ou borda serrilhada de moeda) em volta de (cx, cy).
export function dentes(n,fora,dentro,cx=24,cy=25,topo=.22,base=.38){
  const passo=Math.PI*2/n,p=(a,r)=>`${(cx+Math.cos(a)*r).toFixed(1)} ${(cy+Math.sin(a)*r).toFixed(1)}`;
  let d='';
  for(let i=0;i<n;i++){const a=i*passo-Math.PI/2;d+=`${i?'L':'M'}${p(a-passo*base,dentro)}L${p(a-passo*topo,fora)}L${p(a+passo*topo,fora)}L${p(a+passo*base,dentro)}`;}
  return d+'Z';
}

// área: {acessorio (grade 24x24, canto de baixo à direita), corpo? (silhueta de pelúcia), olhos? [x,y], gira?}
export const TEMAS={
  semana:{acessorio:f('M3 5h18v16H3z',C)+f('M3 5h18v5H3z','#ff6b6b')+l('M8 2v5M16 2v5')+anima('pulsa',f('M8 13h5v5H8z',T))},
  direct:{acessorio:f('M12 3c6 0 10 3.6 10 8.5S18 20 12 20c-1.4 0-2.8-.2-4-.6L3 22l1.5-5C3 15.5 2 13.6 2 11.5 2 6.6 6 3 12 3Z',C)+anima('ponto1',o(7.5,11.5,1.3,T))+anima('ponto2',o(12,11.5,1.3,T))+anima('ponto3',o(16.5,11.5,1.3,T))},
  pauta:{acessorio:f('M4 3h14v19H4z',C)+l('M8 9h6M8 13h6M8 17h3')+anima('escreve',f('M19 6l4 4-8 8-5 1 1-5z',O))},
  // Instagram / Posts: o corpo vira uma câmera.
  posts:{corpo:'M3 15Q3 10 8 10H12L15 4Q16 2 19 2H31Q34 2 35 4L38 10H41Q46 10 46 15V42Q46 47 41 47H8Q3 47 3 42Z',olhos:[19,23],acessorio:o(13,13,11,P)+o(13,13,7,'#2b2140')+'<circle cx="10.5" cy="10.5" r="2.4" fill="#fff"/>'+anima('flash',f('M19-1l1.6 3.4L24 4l-3.4 1.6L19 9l-1.6-3.4L14 4l3.4-1.6z',O))},
  storylink:{acessorio:o(12,12,11,'#ff7a59')+o(12,12,7.5,C)+anima('sobe',l('M12 16.5V8M8.5 11.5 12 8l3.5 3.5',T,2.4))},
  clonador:{acessorio:f('M3 3h13v13H3z',P)+anima('clona',f('M9 9h13v13H9z',C)+l('M15.5 12.5v6M12.5 15.5h6'))},
  biblioteca:{acessorio:f('M2 5h6v17H2z','#ff6b6b')+f('M8 3h6v19H8z',C)+anima('livro',f('M15 6l5-1.4 4 16-5 1.4z',O))},
  'importar-perfil':{acessorio:f('M3 14h5l2 3h4l2-3h5v8H3z',C)+anima('desce',f('M9 0h6v7h4l-7 8-7-8h4z',O))},
  maturador:{acessorio:f('M6 15h12l-2 8H8z','#d9774a')+anima('folha',l('M12 15V8')+f('M12 10C6 11 3 7 3 3c6 0 9 2 9 7Z','#a6f06a')+f('M12 9c0-5 3-7 9-7 0 5-3 8-9 7Z',C))},
  canvas:{acessorio:l('M6 6l13 4M6 7l6 13M19 10l-7 10',C,2.4)+o(6,6,4,C)+anima('pulsa',o(19,10,4,O))+o(12,20,4,C)},
  // Telegram: aviãozinho de papel em voo.
  telegram:{acessorio:anima('voa',l('M-3 20l5-3M1 24l5-4',C,1.6)+f('M24 1 0 10l8 4 3 10 4-7 5 3z','#fff')+l('M8 14 24 1M11 24l1-8',T,1.4))},
  machine:{acessorio:anima('chave',f('M21 8a6.5 6.5 0 0 1-8.5 7L6 22q-2 1.5-3.5 0t0-3.5L9 12a6.5 6.5 0 0 1 8.5-9L14 7l1 3 3 1z',P))},
  resultados:{acessorio:f('M1 2h22v20H1z',C)+anima('barra1',f('M4 14h4v5H4z','#ff6b6b'))+anima('barra2',f('M10 10h4v9h-4z',O))+anima('barra3',f('M16 6h4v13h-4z','#4fbf26'))},
  ranking:{acessorio:anima('pulsa',l('M6 5H2c0 5 2 6 5 6M18 5h4c0 5-2 6-5 6',C,2.2)+f('M6 2h12v7a6 6 0 0 1-12 0z',O)+f('M10 15h4v4h3v4H7v-4h3z',O))},
  campanhas:{acessorio:o(11,13,10,C)+o(11,13,6.5,'#ff6b6b')+o(11,13,2.5,C)+anima('dardo',l('M11 13 21 3')+f('M18 2l3-3v4h4l-3 3h-4z',O))},
  'priv-painel':{acessorio:f('M1 17a11 11 0 0 1 22 0v4H1z',C)+l('M5 17h2M12 9v2M17 17h2')+anima('ponteiro',l('M12 18l4-6','#e5484d',2.4))+o(12,18,2,T)},
  // Bio: elos de link.
  'bio-priv':{acessorio:anima('elo','<g transform="rotate(-40 12 12)">'+l('M12 7H6a5 5 0 0 0 0 10h4',T,6.4)+l('M12 7H6a5 5 0 0 0 0 10h4',C,3.4)+l('M12 17h6a5 5 0 0 0 0-10h-4',T,6.4)+l('M12 17h6a5 5 0 0 0 0-10h-4',O,3.4)+'</g>')},
  // Remarketing: megafone com o som saindo.
  remarketing:{acessorio:f('M4 15h5l2 8H7z',P)+anima('grita',f('M1 9h5l10-6v18L6 15H1z',C)+f('M15 2h3.5v20H15z',O))+anima('som',l('M21 8q2.5 4 0 8M23.5 4.5q4 7.5 0 15',C))},
  clientes:{acessorio:o(17,9,4,P)+f('M11 23a6 7 0 0 1 12 0z',P)+o(8,9,5,C)+f('M0 23a8 8.5 0 0 1 16 0z',C)+anima('pulsa',f('M18-1.5c2-3 7 0 4 3L18 5l-4-3.5c-3-3 2-6 4-3Z','#ff6b8a'))},
  cofre:{acessorio:f('M2 2h20v19H2z',P)+f('M5 21h3v2.5H5zM16 21h3v2.5h-3z',T)+anima('segredo',o(12,11.5,6,C)+l('M12 7v9M7.5 11.5h9'))+o(12,11.5,2,O)},
  // Integrações: cabeça de tomada, com os dois pinos no alto.
  integracoes:{corpo:'M4 20Q4 12 13 12H36Q45 12 45 20V32Q45 42 34 45Q30 46 30 51H19Q19 46 15 45Q4 42 4 32Z',pinos:true,olhos:[22,25],acessorio:anima('faisca',f('M15 0 4 14h7l-3 10 13-15h-7l4-9z',O))},
  // Ajustes: o próprio corpo é uma engrenagem que gira devagar; os olhos ficam parados.
  ajustes:{corpo:dentes(8,25.5,19.5,24,25,.21,.34),olhos:[23,22],gira:true,acessorio:anima('contra',f(dentes(8,11,7.8,14,14),P)+o(14,14,3,T))},
  hydrasms:{acessorio:f('M3 1h13v22H3z',P)+l('M8 20h3')+anima('sms',f('M8 4h16v11h-9l-4 4v-4H8z',C)+l('M12 9.5h.01M16 9.5h.01M20 9.5h.01',T,2.4))},
  // Proxies: um nó central ligado a duas pontas, com o sinal saindo.
  proxies:{acessorio:f('M1 20h22v4H1z',P)+o(12,12,5.5,C)+o(12,12,2.4,T)+o(4,7,3.2,O)+o(20,7,3.2,O)+l('M6.5 8.5 9 10.5M17.5 8.5 15 10.5',C,1.8)+anima('pulsa',f('M18-4q4 6 0 12M21-6q6 8 0 16',C))},
  // Criador: a ficha da conta nova com a foto e o sinal de mais.
  criador:{acessorio:f('M1 4h15v16H1z',C)+f('M4 1h16v16H4z',P)+o(12,7.5,3,'#2b2140')+l('M8 15a4 3.6 0 0 1 8 0',T,2.2)+anima('pulsa',f('M18 13h6v6h-6z',O)+l('M21 14.5v3M19.5 16h3',T,1.6))},
  admin:{acessorio:anima('pulsa',f('M12 1 2 5v7c0 6 4 10 10 12 6-2 10-6 10-12V5z',C)+l('M7 12l3.5 3.5L17 8.5','#15803d',3))},
  // Financeiro: corpo de moeda serrilhada, cifrão numa moeda dourada que vira e outra pingando.
  financeiro:{corpo:dentes(26,25.5,23,24,25,.2,.45),olhos:[24,19],aro:true,acessorio:anima('moeda',o(12,12,12,O)+'<circle cx="12" cy="12" r="9" fill="none" stroke="#b97f00" stroke-width="1.2"/>'+l('M16 8.5C14.5 6.5 8.5 7 9 10s7 2 6.5 5.5-5.5 3.5-7.5 1M12 4.5v15',T,2.2))+anima('pinga',o(-5,15,4,O)+l('M-5 13v4',T,1.4))},
  // Reels em massa: uma pilha de cartões de vídeo com um play que pulsa.
  'reels-massa':{acessorio:anima('pulsa',f('M2 6h11v12H2z',C)+f('M7 2h17v7H7z',P)+f('M15 10l7 4.5-7 4.5z',O))}
};

const prontos=new Map();
// Mesma pelúcia do bonequinho, para as silhuetas próprias do tema.
function felpa(tema,cor,px){
  const chave=tema.corpo+cor+px;if(prontos.has(chave))return prontos.get(chave);
  const tela=document.createElement('canvas');tela.width=tela.height=px;
  const c=tela.getContext('2d'),contorno=new Path2D(tema.corpo),k=px/54,rgb=[1,3,5].map(i=>parseInt(cor.slice(i,i+2),16));
  let s=[...cor+px].reduce((a,x)=>(a*31+x.charCodeAt(0))%2147483646,7)+1;const sorte=()=>(s=s*16807%2147483647)/2147483647;
  const raizes=[],total=Math.round(Math.min(17000,Math.max(1100,px*px*.085)));
  for(let i=0;raizes.length<total&&i<total*4;i++){const x=sorte()*54-3,y=sorte()*54-2;if(c.isPointInPath(contorno,x,y))raizes.push([x,y]);}
  c.setTransform(k,0,0,k,3*k,2*k);
  if(tema.pinos){c.fillStyle=P;for(const x of [13,30])c.fillRect(x,-1,6,16);}
  c.fillStyle=cor;c.fill(contorno);
  c.lineCap='round';c.lineWidth=Math.max(.75/k,.32);c.globalAlpha=.8;
  for(const [x,y] of raizes){
    const nx=(x-24)/24,ny=(y-25)/24,luz=Math.max(-.62,Math.min(.62,-(nx*.55+ny*.75)*.55-(nx*nx+ny*ny)*.26+.15+(sorte()-.5)*.36)),alvo=luz>0?[255,255,255]:[18,0,30];
    c.strokeStyle=`rgb(${rgb.map((v,i)=>Math.round(v+(alvo[i]-v)*Math.abs(luz))).join(',')})`;
    const a=Math.atan2(ny,nx)+(sorte()-.5)*1.7,t=.7+sorte(),dx=Math.cos(a)*t,dy=Math.sin(a)*t;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.5+(sorte()-.5),y+dy*.5+.3,x+dx,y+dy);c.stroke();
  }
  c.globalAlpha=1;
  if(tema.aro){c.strokeStyle='rgba(255,243,216,.7)';c.lineWidth=1.3;c.beginPath();c.arc(24,25,19.6,0,Math.PI*2);c.stroke();}
  c.globalCompositeOperation='source-atop';
  const brilho=c.createRadialGradient(15,12,0,15,12,24);brilho.addColorStop(0,'rgba(255,255,255,.3)');brilho.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=brilho;c.fillRect(-4,-4,60,62);
  prontos.set(chave,tela);return tela;
}

// Veste um bonequinho já criado. `centro` é onde os olhos dele foram desenhados.
export function vestir(bot,area,cor,centro){
  const nome=TEMAS[area]?area:'semana',tema=TEMAS[nome];
  bot.dataset.tema=nome;
  if(tema.corpo){
    const tela=bot.querySelector('canvas'),c=tela.getContext('2d');c.clearRect(0,0,tela.width,tela.height);c.drawImage(felpa(tema,cor,tela.width),0,0);
    if(tema.gira)tela.classList.add('mb-gira');
    const [x,y]=tema.olhos;bot.querySelector('svg').setAttribute('viewBox',`${-2-(x-centro[0])} ${-2-(y-centro[1])} 52 54`);
  }
  // O <g> de fora impede que regras de ícone do painel pintem o acessório.
  bot.querySelector('.mb-balanco').insertAdjacentHTML('beforeend',`<svg class="mb-acessorio" viewBox="-2 -2 52 54" focusable="false"><g fill="none" stroke="none"><g transform="translate(27 29) scale(.95)">${tema.acessorio}</g></g></svg>`);
  return bot;
}
