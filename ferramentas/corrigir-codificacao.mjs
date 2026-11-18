import {readFile,writeFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const utf8=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
const win=new TextDecoder('windows-1252');
const inverso=new Map();
for(let i=0;i<256;i++)inverso.set(win.decode(Uint8Array.of(i)),i);
function byte(c){return inverso.get(c)??(c.codePointAt(0)<=255?c.codePointAt(0):undefined);}
function largura(b){return b>=0xc2&&b<=0xdf?2:b>=0xe0&&b<=0xef?3:b>=0xf0&&b<=0xf4?4:0;}

// Corrige somente sequências reversíveis de UTF-8 lidas como Windows-1252/Latin-1.
// Não converte o arquivo inteiro para Latin-1: acentos e emojis já corretos são preservados.
export function corrigirMojibake(texto){
  let atual=texto;
  for(let rodada=0;rodada<4;rodada++){
    const chars=[...atual],out=[];let alterou=false;
    for(let i=0;i<chars.length;i++){
      const inicio=byte(chars[i]),n=largura(inicio),bytes=[inicio];
      for(let j=1;j<n&&i+j<chars.length;j++)bytes.push(byte(chars[i+j]));
      if(n&&bytes.length===n&&bytes.slice(1).every(b=>b>=0x80&&b<=0xbf)){
        try{out.push(utf8.decode(Uint8Array.from(bytes)));i+=n-1;alterou=true;continue;}catch{}
      }
      out.push(chars[i]);
    }
    atual=out.join('');if(!alterou)break;
  }
  return atual;
}

// Alguns trechos antigos foram salvos em Latin-1 dentro de arquivos UTF-8.
// Recupera apenas bytes inválidos isolados, sem substituir os demais caracteres.
export function decodificarFonte(buf){
  try{return utf8.decode(buf);}catch{}
  let out='';
  for(let i=0;i<buf.length;i++){
    const b=buf[i];if(b<128){out+=String.fromCharCode(b);continue;}
    const n=largura(b);
    if(n&&i+n<=buf.length){try{out+=utf8.decode(buf.subarray(i,i+n));i+=n-1;continue;}catch{}}
    out+=win.decode(Uint8Array.of(b));
  }
  return out;
}

const raiz=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const extensoes=new Set(['.html','.htm','.mjs','.js','.css','.json','.md','.txt','.svg','.webmanifest','.cmd','.ps1']);
const ignorar=new Set(['node_modules','.git','.venv','privado','__pycache__','build','dist']);
export async function arquivosFonte(){
  const arquivos=[];
  async function visitar(dir){
    for(const e of await readdir(path.join(raiz,dir),{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory()){if(!ignorar.has(e.name))await visitar(f);}else if(e.isFile()&&extensoes.has(path.extname(e.name)))arquivos.push(f);}
  }
  for(const d of ['public','lib','extensao-story','companion','companion-perfil','ferramentas','demo'])await visitar(d);
  for(const f of ['package.json','server.mjs','README.md'])arquivos.push(f);
  return arquivos.sort();
}
export async function auditar({aplicar=false}={}){
  const resultados=[];
  for(const f of await arquivosFonte()){
    const buf=await readFile(path.join(raiz,f));const antes=buf.toString('utf8'),depois=corrigirMojibake(decodificarFonte(buf));
    if(antes===depois)continue;
    const novasLinhas=depois.split('\n');
    resultados.push({arquivo:f,linhas:antes.split('\n').filter((l,i)=>l!==novasLinhas[i]).length,invalidos:(antes.match(/\uFFFD/g)||[]).length});
    if(aplicar)await writeFile(path.join(raiz,f),depois,'utf8');
  }
  return resultados;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){const aplicar=process.argv.includes('--aplicar');console.log(JSON.stringify({aplicado:aplicar,arquivos:await auditar({aplicar})},null,2));}
