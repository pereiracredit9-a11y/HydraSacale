// Botão de link GRAVADO na imagem (um adesivo que veio pronto no vídeo, sem clique):
// achar a pílula branca parada e pôr o adesivo de link real em cima. Tudo no navegador, nada é enviado.
const limitar=(v,a,b)=>Math.max(a,Math.min(b,v));
const uma=v=>Math.round(v*10)/10;

// quadros: [{data (RGBA), width, height}] do mesmo tamanho. Devolve {x,y,largura,altura} em %, com x/y no centro.
export function detectarBotao(quadros){
 if(!quadros?.length)return null;
 const {width:W,height:H}=quadros[0],total=W*H,minimo=Math.max(1,quadros.length-1),votos=new Uint8Array(total);
 for(const {data} of quadros)for(let p=0,i=0;p<total;p++,i+=4){const r=data[i],g=data[i+1],b=data[i+2],baixo=Math.min(r,g,b);if(baixo>=205&&Math.max(r,g,b)-baixo<=35)votos[p]++;}
 const visto=new Uint8Array(total),fila=new Int32Array(total);let melhor=null;
 for(let inicio=0;inicio<total;inicio++){
  if(visto[inicio]||votos[inicio]<minimo)continue;
  let n=1,x0=W,x1=0,y0=H,y1=0;fila[0]=inicio;visto[inicio]=1;const linhas=new Map();
  for(let k=0;k<n;k++){const p=fila[k],x=p%W,y=(p-x)/W;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
   const l=linhas.get(y);if(!l)linhas.set(y,[x,x]);else{if(x<l[0])l[0]=x;if(x>l[1])l[1]=x;}
   for(const q of [x>0?p-1:-1,x<W-1?p+1:-1,p-W,p+W])if(q>=0&&q<total&&!visto[q]&&votos[q]>=minimo){visto[q]=1;fila[n++]=q;}}
  const w=x1-x0+1,h=y1-y0+1,razao=w/h,alta=h/H;
  if(razao<3||razao>14||alta<.02||alta>.09||w/W<.15||w/W>.95)continue;
  // pílula cheia: cada linha vai quase de ponta a ponta (texto e ícone são só buracos) e há branco de sobra
  let vao=0;for(const [a,b]of linhas.values())vao+=b-a+1;
  if(vao/(w*h)<.75||n/(w*h)<.4)continue;
  if(!melhor||n>melhor.n)melhor={n,x0,y0,w,h};
 }
 if(!melhor)return null;
 const {x0,y0,w,h}=melhor;
 return {x:uma((x0+w/2)/W*100),y:uma((y0+h/2)/H*100),largura:uma(w/W*100),altura:uma(h/H*100)};
}

let tela;
export function medirTexto(texto,px){
 tela||=globalThis.document?.createElement?.('canvas')?.getContext?.('2d');
 if(tela){tela.font='700 '+px+'px system-ui';return tela.measureText(texto).width;}
 return String(texto).length*px*.52;
}
const texto=t=>String(t||'').trim()||'Ver mais';
// Área clicável exatamente como o Companion calcula (base 1080x1920): largura pelo texto + escala.
export function areaAdesivo(estilo,rotulo,medir=medirTexto){
 const s=estilo.scale/100,w=Math.min(980,medir(texto(rotulo),44*s)+150*s),h=136*s;
 const x=limitar(estilo.x*10.8,w/2,1080-w/2),y=limitar(estilo.y*19.2,h/2,1920-h/2);
 return {x:x/10.8,y:y/19.2,largura:w/10.8,altura:h/19.2};
}
export function botaoGravado(d){
 const c={x:d?.botaoX,y:d?.botaoY,largura:d?.botaoLargura,altura:d?.botaoAltura};
 return Object.values(c).every(Number.isFinite)&&c.largura>0?c:null;
}
// Escala (70 a 160%) que faz a largura do adesivo casar com a do botão gravado.
export function ajustarTamanho(d,medir=medirTexto){
 const c=botaoGravado(d);if(!c)return;
 d.tamanhoBotao=Math.round(limitar(c.largura*10.8/(medir(texto(d.textoBotao),44)+150)*100,70,160));
}
export function aplicarBotao(d,c,medir=medirTexto){
 if(!botaoGravado(d))d.botaoAntes={stickerX:d.stickerX??50,stickerY:d.stickerY??70,tamanhoBotao:d.tamanhoBotao??100};
 Object.assign(d,{botaoX:c.x,botaoY:c.y,botaoLargura:c.largura,botaoAltura:c.altura,botaoTamanhoManual:false,stickerX:c.x,stickerY:c.y});ajustarTamanho(d,medir);
}
export function removerBotao(d){
 if(!botaoGravado(d))return;
 Object.assign(d,d.botaoAntes||{stickerX:50,stickerY:70,tamanhoBotao:100});
 for(const k of ['botaoX','botaoY','botaoLargura','botaoAltura','botaoAntes','botaoTamanhoManual'])delete d[k];
}

// ~8 quadros do vídeo (ou a própria foto), reduzidos a 360 px de largura.
export async function amostrarQuadros(arquivo,quantos=8){
 const c=document.createElement('canvas');c.width=360;c.height=640;const g=c.getContext('2d',{willReadFrequently:true});
 const foto=()=>{const q=g.getImageData(0,0,360,640);return {data:q.data,width:360,height:640};};
 if(arquivo.type!=='video/mp4'){const b=await createImageBitmap(arquivo);g.drawImage(b,0,0,360,640);b.close();return [foto()];}
 const v=document.createElement('video'),url=URL.createObjectURL(arquivo);v.muted=true;v.playsInline=true;v.preload='auto';
 const esperar=(evento,agir)=>new Promise((ok,erro)=>{const t=setTimeout(()=>erro(Error('O vídeo demorou para abrir.')),8000);v.addEventListener(evento,()=>{clearTimeout(t);ok();},{once:true});v.addEventListener('error',()=>{clearTimeout(t);erro(Error('Vídeo inválido.'));},{once:true});agir();});
 try{
  await esperar('loadeddata',()=>{v.src=url;v.load();});
  const quadros=[];for(let i=0;i<quantos;i++){await esperar('seeked',()=>{v.currentTime=v.duration*(i+.5)/quantos;});g.drawImage(v,0,0,360,640);quadros.push(foto());}
  return quadros;
 }finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url);}
}

// Chamado ao escolher a mídia. Sem botão (ou sem conseguir ler), nada muda.
export async function procurarBotao(d,{amostrar=amostrarQuadros,medir=medirTexto,linkSalvo='',repintar=()=>{}}={}){
 const arquivo=d.arquivo;removerBotao(d);d.procurandoBotao=true;repintar();
 let caixa=null;try{caixa=detectarBotao(await amostrar(arquivo));}catch{}
 if(d.arquivo!==arquivo)return;
 d.procurandoBotao=false;
 if(caixa){aplicarBotao(d,caixa,medir);if(!d.link&&linkSalvo)d.link=linkSalvo;}
 repintar();
}
