import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {promises as fs} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('../public/',import.meta.url))),dest=path.join(root,'maturador','kit'),token=randomBytes(18).toString('hex');
await fs.mkdir(dest,{recursive:true});
http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://127.0.0.1');
 if(req.method==='PUT'&&url.pathname.startsWith('/save-'+token+'/')){const nome=url.pathname.split('/').at(-1);if(!/^(carrossel|reels|story|foto)-\d+(-\d+|-capa)?\.(jpg|mp4)$/.test(nome)){res.writeHead(400);return res.end();}const partes=[];let size=0;for await(const p of req){size+=p.length;if(size>30*1024**2)throw Error('Arquivo muito grande');partes.push(p);}await fs.writeFile(path.join(dest,nome),Buffer.concat(partes));return res.end('ok');}
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
 if(url.pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(`<html><body style="background:#101827;color:#fff;font:20px Arial;padding:50px"><h1>Preparando o pacote de conteúdo</h1><p id="status">Iniciando… mantenha esta prévia visível.</p><script type="module">import {construirKit} from '/js/maturador-kit-build.mjs';window.kitBuild={status:'rodando'};construirKit('/save-${token}',s=>{document.querySelector('#status').textContent=s;window.kitBuild.atual=s;},${JSON.stringify(url.searchParams.has('videos')?['reels']:url.searchParams.has('raposa')?['reels','foto']:url.searchParams.has('stories')?['story','foto']:['carrossel','reels','story','foto'])},${url.searchParams.has('videos')}).then(r=>{window.kitBuild={status:'pronto',...r};document.querySelector('#status').textContent='Pacote pronto.'}).catch(e=>{window.kitBuild={status:'erro',erro:e.message};document.querySelector('#status').textContent=e.message;});</script></body></html>`);}
 const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end();}const bytes=await fs.readFile(file),ext=path.extname(file);res.setHeader('Content-Type',({'.mjs':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.mp4':'video/mp4'})[ext]||'application/octet-stream');res.end(req.method==='HEAD'?undefined:bytes);
 }catch(e){res.writeHead(500);res.end(e.message);}}).listen(57905,'127.0.0.1',()=>console.log('http://127.0.0.1:57905'));
