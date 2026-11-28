// Gera public/css/mono-bots-neutros.css: cada cor azulada dos CSS do painel vira um cinza de mesma
// luminância (o contraste não muda), só dentro do tema Mono Bots. Rode depois de mexer nos CSS:
//   node ferramentas/gerar-mono-bots-neutros.mjs
import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const raiz=new URL('../public/',import.meta.url);
const COR=/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])|(?:rgb|hsl)a?\([^()]*\)/gi;
const linear=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;};
const srgb=l=>Math.round(255*(l<=.0030402?l*12.92:1.055*l**(1/2.4)-.055));

function ler(cor){
  if(cor[0]==='#'){
    let h=cor.slice(1);if(h.length<5)h=[...h].map(c=>c+c).join('');
    return {rgb:[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)),alfa:h.slice(6)};
  }
  const p=cor.slice(cor.indexOf('(')+1,-1).split(/[\s,/]+/).filter(Boolean);
  if(p.length<3||p.slice(0,3).some(v=>!/^-?[\d.]+(%|deg)?$/.test(v)))return null;
  if(/^rgb/i.test(cor))return {rgb:p.slice(0,3).map(v=>v.endsWith('%')?parseFloat(v)*2.55:+v),alfa:p[3]};
  const h=((parseFloat(p[0])%360)+360)%360,s=parseFloat(p[1])/100,l=parseFloat(p[2])/100,a=s*Math.min(l,1-l);
  const f=n=>{const k=(n+h/30)%12;return 255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)));};
  return {rgb:[f(0),f(8),f(4)],alfa:p[3]};
}
function azulado([r,g,b]){
  const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;if(!d)return false;
  const l=(max+min)/510,s=d/255/(1-Math.abs(2*l-1)||1);
  const h=60*(max===r?((g-b)/d+6)%6:max===g?(b-r)/d+2:(r-g)/d+4);
  return h>=185&&h<=268&&s>=.18&&l<.97;
}
// Devolve a própria cor quando ela não é azulada.
export function cinza(cor){
  const c=ler(cor);if(!c||!azulado(c.rgb))return cor;
  const v=srgb(.2126*linear(c.rgb[0])+.7152*linear(c.rgb[1])+.0722*linear(c.rgb[2]));
  if(cor[0]==='#')return '#'+v.toString(16).padStart(2,'0').repeat(3)+c.alfa;
  return c.alfa===undefined?`rgb(${v},${v},${v})`:`rgba(${v},${v},${v},${c.alfa})`;
}
const trocar=valor=>valor.split(/(url\((?:"[^"]*"|'[^']*'|[^)]*)\))/i).map((p,i)=>i%2?p:p.replace(COR,cinza)).join('');

// Divide respeitando aspas e parênteses.
function dividir(texto,sep){
  const partes=[];let nivel=0,aspas='',de=0;
  for(let i=0;i<texto.length;i++){
    const c=texto[i];
    if(aspas){if(c==='\\')i++;else if(c===aspas)aspas='';}
    else if(c==='"'||c==="'")aspas=c;else if(c==='('||c==='[')nivel++;else if(c===')'||c===']')nivel--;
    else if(c===sep&&!nivel){partes.push(texto.slice(de,i));de=i+1;}
  }
  partes.push(texto.slice(de));return partes.map(p=>p.trim()).filter(Boolean);
}
function regras(css,contexto,saida){
  let de=0,aspas='';
  for(let i=0;i<css.length;i++){
    const c=css[i];
    if(aspas){if(c==='\\')i++;else if(c===aspas)aspas='';continue;}
    if(c==='"'||c==="'"){aspas=c;continue;}
    if(c===';'){de=i+1;continue;}
    if(c!=='{')continue;
    const antes=css.slice(de,i).trim();let n=1,j=i+1,q='';
    for(;j<css.length&&n;j++){
      const d=css[j];
      if(q){if(d==='\\')j++;else if(d===q)q='';}else if(d==='"'||d==="'")q=d;else if(d==='{')n++;else if(d==='}')n--;
    }
    const corpo=css.slice(i+1,j-1);
    if(/^@(media|supports|container|layer)\b/i.test(antes))regras(corpo,[...contexto,antes.replace(/\s+/g,' ')],saida);
    else if(!antes.startsWith('@')){
      const decls=dividir(corpo,';').map(d=>{const k=d.indexOf(':');if(k<1)return null;const prop=d.slice(0,k).trim(),valor=d.slice(k+1).trim();return {prop,valor,forte:/!\s*important$/i.test(valor)};}).filter(Boolean);
      saida.push({contexto,seletores:dividir(antes.replace(/\s+/g,' '),','),decls});
    }
    i=j-1;de=j;
  }
}
const OUTRO_TEMA=/(?<!:not\()\[data-theme\s*[~|^]?=\s*["']?(?!monobots)/;
const escopo=s=>/^(:root|html)(?![\w-])/.test(s)?s.replace(/^(:root|html)/,'$1:where([data-theme="monobots"])'):':where(:root[data-theme="monobots"]) '+s;

export function neutralizar(folhas){
  const todas=[];for(const css of folhas)regras(css.replace(/\r/g,'').replace(/\/\*[\s\S]*?\*\//g,''),[],todas);
  // Só a última declaração de cada (contexto, seletor, propriedade) vale, como na cascata original.
  const dono=new Map(),chave=(r,s,p)=>r.contexto.join('|')+'\n'+s+'\n'+p;
  todas.forEach((r,n)=>{for(const s of r.seletores)for(const d of r.decls){const k=chave(r,s,d.prop),a=dono.get(k);if(!a||d.forte||!a.forte)dono.set(k,{n,forte:d.forte});}});
  const saida=[];
  todas.forEach((r,n)=>{
    // Atalhos (background, border, outline) reiniciam as irmãs: vão juntas, na ordem original.
    const familia=p=>p.startsWith('--')?p:p.match(/^(background|border|outline)(?=-|$)/)?.[0]||p;
    const azuis=new Set(r.decls.filter(d=>trocar(d.valor)!==d.valor).map(d=>familia(d.prop)));
    if(!azuis.size)return;
    const grupos=new Map();
    for(const s of r.seletores){
      if(OUTRO_TEMA.test(s))continue;
      const corpo=r.decls.filter(d=>azuis.has(familia(d.prop))&&dono.get(chave(r,s,d.prop)).n===n).map(d=>d.prop+':'+trocar(d.valor)).join(';');
      if(corpo)grupos.set(corpo,[...(grupos.get(corpo)||[]),escopo(s)]);
    }
    for(const [corpo,sels] of grupos)saida.push(r.contexto.map(c=>c+'{').join('')+sels.join(',')+'{'+corpo+'}'+'}'.repeat(r.contexto.length));
  });
  return saida.join('\n')+'\n';
}

export async function gerar(){
  const nomes=[];
  for(const pagina of ['index.html','ranking.html'])
    for(const [,n] of (await readFile(new URL(pagina,raiz),'utf8')).matchAll(/href="\/(css\/[\w-]+\.css)/g))
      if(!/mono-bots|mono-abertura|bio-public/.test(n)&&!nomes.includes(n))nomes.push(n);
  const folhas=await Promise.all(nomes.map(n=>readFile(new URL(n,raiz),'utf8').catch(e=>{if(e.code==='ENOENT')return '';throw e;})));
  return '/* Gerado por ferramentas/gerar-mono-bots-neutros.mjs. Não edite à mão. */\n'+neutralizar(folhas);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const css=await gerar();await writeFile(new URL('css/mono-bots-neutros.css',raiz),css);
  console.log('mono-bots-neutros.css:',css.split('\n').length-2,'regras,',css.length,'bytes');
}
