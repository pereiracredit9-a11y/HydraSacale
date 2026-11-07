import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const raiz=path.resolve(path.dirname(fileURLToPath(import.meta.url)),".."),destino=path.resolve(process.argv[2]||path.join(raiz,"..","ENTREGA-GITHUB-VERCEL"));
if(destino===raiz||destino.startsWith(raiz+path.sep))throw Error("Escolha uma pasta fora do código de origem.");
if(await fs.access(destino).then(()=>true,()=>false))throw Error("A pasta de entrega já existe. Escolha outro destino para preservar a entrega anterior.");
const permitidos=["public","lib","tests","ferramentas","demo","extensao-story","supabase","docs","server.mjs","package.json","package-lock.json","vercel.json",".gitignore",".vercelignore",".env.example","README.md","RELATORIO-ENTREGA.md","Abrir Estudio.cmd","Abrir Estudio.command"];
const env=await fs.readFile(path.join(raiz,".env.local"),"utf8").catch(()=>"");
const segredos=env.split(/\r?\n/).map(l=>l.match(/^([A-Z_0-9]+)\s*=\s*(.*)$/)).filter(Boolean).map(m=>({nome:m[1],valor:m[2].replace(/^["']|["']$/g,"")})).filter(s=>s.valor.length>=20&&!/^https?:\/\//.test(s.valor));
const arquivos=[];
async function percorrer(rel){const origem=path.join(raiz,rel),st=await fs.lstat(origem).catch(()=>null);if(!st||st.isSymbolicLink())return;const nome=path.basename(rel);if(["build","node_modules",".git",".superpowers"].includes(nome)||/\.(log|tmp|zip)$/i.test(nome)||nome.startsWith(".env")&&nome!==".env.example")return;if(st.isDirectory()){for(const n of await fs.readdir(origem))await percorrer(path.join(rel,n));return;}const b=await fs.readFile(origem);for(const s of segredos)if(b.includes(Buffer.from(s.valor)))throw Error(`A entrega foi interrompida: ${rel} contém o valor de ${s.nome}.`);arquivos.push({rel,bytes:b.length});}
for(const rel of permitidos)await percorrer(rel);
await fs.mkdir(destino,{recursive:true});for(const a of arquivos){await fs.mkdir(path.dirname(path.join(destino,a.rel)),{recursive:true});await fs.copyFile(path.join(raiz,a.rel),path.join(destino,a.rel));}
await fs.writeFile(path.join(destino,"ENTREGA.json"),JSON.stringify({geradoEm:new Date().toISOString(),arquivos:arquivos.length,bytes:arquivos.reduce((n,a)=>n+a.bytes,0),credenciaisIncluidas:false,deployExecutado:false},null,2));
console.log(JSON.stringify({destino,arquivos:arquivos.length,bytes:arquivos.reduce((n,a)=>n+a.bytes,0)},null,2));
