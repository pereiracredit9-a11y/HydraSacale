// Prévia isolada da tela real: sem login, credenciais ou chamadas ao provedor de IA.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../public/', import.meta.url));
const types = { '.css':'text/css', '.mjs':'text/javascript', '.js':'text/javascript', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.png':'image/png', '.mp4':'video/mp4' };
const html = `<!doctype html><html lang="pt-BR" data-theme="dark"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Machine Studio · Prévia local</title><link rel="stylesheet" href="/css/app.css"><link rel="stylesheet" href="/css/machine-studio.css"><body><main id="preview"></main><script type="module">
import {vMachine,instalarMachine} from '/js/machine-studio-view.mjs';
const workflows={'motion-clone':{nome:'Motion Clone',descricao:'Clona o movimento de um vídeo de referência para o seu personagem (foto).',precisa:['imagem','video'],resolucoes:['480p','580p','720p'],resolucaoPadrao:'720p'},'motion-transfer':{nome:'Motion Transfer',descricao:'Transfere a performance de um vídeo para o personagem.',precisa:['imagem','video'],resolucoes:['480p','580p','720p'],resolucaoPadrao:'720p'},upscale:{nome:'Upscale V.2',descricao:'Aumenta a resolução de um vídeo.',precisa:['video'],resolucoes:[]}};
const cfg={configurado:false,modelos:{},workflows};
const S={aba:'machine',loginUsuario:{id:'preview',email:'v@example.com'},ehAdmin:new URLSearchParams(location.search).has('admin'),machine:{chave:'preview/local/local',cfg,carregando:false,erro:'',jobs:{},arquivos:{},aberto:'motion-clone',vista:null}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const render=()=>document.getElementById('preview').innerHTML=vMachine(S,esc);
instalarMachine(S,async()=>cfg,render,(m)=>{let a=document.getElementById('aviso');if(!a){a=document.createElement('div');a.id='aviso';a.style='position:fixed;z-index:9999;bottom:24px;left:50%;transform:translateX(-50%);padding:14px;background:#222;border:1px solid #555;border-radius:12px;color:white';document.body.append(a)}a.textContent=m;setTimeout(()=>a.remove(),4000)});render();
</script></body></html>`;
const server = http.createServer(async(req,res)=>{
  const url = new URL(req.url,'http://localhost');
  if(url.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);return;}
  const file = path.resolve(root,'.'+decodeURIComponent(url.pathname));
  if(!file.startsWith(root)||!/^\/(css|js|fonts|img|machine-media)\//.test(url.pathname)){res.writeHead(404);res.end();return;}
  try {
    const bytes=await fs.readFile(file);res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');res.setHeader('Accept-Ranges','bytes');
    const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
    if(range){const start=Number(range[1]),end=Math.min(Number(range[2]||bytes.length-1),bytes.length-1);if(start>end){res.writeHead(416);res.end();return;}res.writeHead(206,{'Content-Range':`bytes ${start}-${end}/${bytes.length}`,'Content-Length':end-start+1});res.end(bytes.subarray(start,end+1));}
    else {res.setHeader('Content-Length',bytes.length);res.end(bytes);}
  }catch{res.writeHead(404);res.end();}
});
server.listen(4798,'127.0.0.1',()=>console.log('Machine Studio: http://127.0.0.1:4798'));
