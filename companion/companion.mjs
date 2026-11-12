import {limparMetadadosVideo} from "./public/js/video-metadata.mjs";
﻿import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import readline from 'node:readline';
import {spawn} from 'node:child_process';
const ROOT=path.dirname(fileURLToPath(import.meta.url));
process.chdir(ROOT);
process.env.ESTUDIO_PASTA=ROOT;
for(const d of ['editar','editados','dados','conteudo','projetos'])await fs.mkdir(path.join(ROOT,d),{recursive:true});
const config=JSON.parse(await fs.readFile(path.join(ROOT,'vinculo.json'),'utf8'));
const base=new URL(config.url);if(base.protocol!=='https:' && !['127.0.0.1','localhost'].includes(base.hostname))throw new Error('Use HTTPS para conectar.');
const api=async(route,body)=>{const r=await fetch(new URL('/api/videos-locais/'+route,base),{method:body?'POST':'GET',headers:{'x-estudio':'1',authorization:'Bearer '+config.token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw new Error(d.erro||'Falha de conexão');return d;};
const seguro=async(relative)=>{const p=await fs.realpath(path.resolve(ROOT,relative));const raiz=await fs.realpath(ROOT);if(!p.startsWith(raiz+path.sep))throw new Error('Arquivo fora da pasta do estúdio.');return p;};
let enviados={};try{enviados=JSON.parse(await fs.readFile(path.join(ROOT,'.enviados.json'),'utf8'));}catch{}
async function enviar(arquivo){const p=await seguro(arquivo);const st=await fs.stat(p);if(!st.isFile()||! /\.(mp4|mov|webm)$/i.test(p))throw new Error('Selecione um vídeo pronto.');const assinatura=p+':'+st.size+':'+st.mtimeMs;if(enviados[assinatura])return {jaEnviado:true};if(st.size>50*1024*1024)throw new Error('Vídeo acima de 50 MB: comprima antes de enviar.');const tipo=/\.mov$/i.test(p)?'video/quicktime':/\.webm$/i.test(p)?'video/webm':'video/mp4';const limpo=await limparMetadadosVideo(new File([await fs.readFile(p)],path.basename(p),{type:tipo}));const {url}=await api('upload',{nome:path.basename(p),bytes:limpo.size,tipo,metadadosLimpos:true});const r=await fetch(url,{method:'PUT',headers:{'Content-Type':tipo},body:limpo});if(!r.ok)throw new Error('Upload falhou: '+r.status);enviados[assinatura]=true;await fs.writeFile(path.join(ROOT,'.enviados.json'),JSON.stringify(enviados));return {enviado:true,nome:path.basename(p)};}
async function arquivos(dir){const out=[];for(const e of await fs.readdir(path.join(ROOT,dir),{withFileTypes:true})){if(e.isSymbolicLink())continue;const p=path.join(dir,e.name);if(e.isDirectory())out.push(...await arquivos(p));else if(/\.(mp4|mov|webm)$/i.test(e.name))out.push(p);}return out;}
const run=(cmd,args)=>new Promise((resolve,reject)=>{const p=spawn(cmd,args,{cwd:ROOT,windowsHide:true,env:process.env});let out='',err='';p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);p.on('error',reject);p.on('close',c=>c?reject(new Error(err.slice(-3000)||'Falha '+c)):resolve(out.slice(-12000)));});
const tools=[
{name:'listar_brutos',description:'Lista vídeos em editar para planejar a edição.',inputSchema:{type:'object',properties:{}}},
{name:'ler_skill_edicao',description:'Lê instruções e estilos de edição do Seu Estúdio.',inputSchema:{type:'object',properties:{}}},
{name:'executar_receita',description:'Executa ferramenta de edição do projeto. Leia a skill antes; renderização pode demorar.',inputSchema:{type:'object',properties:{receita:{type:'string',enum:['ferramentas','entrada','preparar','transcrever','montar','capa','som','narrar']},args:{type:'array',items:{type:'string'}}},required:['receita']}},
{name:'enviar_editado',description:'Envia vídeo final revisado para a biblioteca privada na plataforma. Não publica nas redes.',inputSchema:{type:'object',properties:{arquivo:{type:'string'}},required:['arquivo']}},
{name:'listar_editados',description:'Lista vídeos da biblioteca privada.',inputSchema:{type:'object',properties:{}}}
];
async function call(name,a={}){switch(name){case'listar_brutos':return arquivos('editar');case'ler_skill_edicao':return await fs.readFile(path.join(ROOT,'skill/referencias/video.md'),'utf8');case'listar_editados':return api('');case'enviar_editado':return enviar(a.arquivo);case'executar_receita':{if(!tools[2].inputSchema.properties.receita.enum.includes(a.receita)||!Array.isArray(a.args||[])||!(a.args||[]).every(x=>typeof x==='string'))throw new Error('Receita ou argumentos inválidos');const result=await run(process.execPath,['ferramentas/video/'+a.receita+'.mjs',...(a.args||[])]);return result;}default:throw new Error('Ferramenta desconhecida');}}
if(process.argv.includes('--configurar')){
 const mcp={command:process.execPath,args:[path.join(ROOT,'companion.mjs')]};
 await fs.writeFile(path.join(ROOT,'.mcp.json'),JSON.stringify({mcpServers:{'seu-estudio':mcp}},null,2));
 const toml='[mcp_servers.seu_estudio]\ncommand = '+JSON.stringify(process.execPath)+'\nargs = ['+JSON.stringify(path.join(ROOT,'companion.mjs'))+']\n';
 await fs.writeFile(path.join(ROOT,'codex-mcp.toml'),toml);
 await fs.mkdir(path.join(ROOT,'.codex'),{recursive:true});
 await fs.writeFile(path.join(ROOT,'.codex','config.toml'),toml+'tool_timeout_sec = 1800\n');
 const pastaClaude=process.platform==='win32'?path.join(process.env.APPDATA||'', 'Claude'):process.platform==='darwin'?path.join(process.env.HOME||'','Library','Application Support','Claude'):path.join(process.env.HOME||'','.config','Claude');
 const arquivoClaude=path.join(pastaClaude,'claude_desktop_config.json');
 let avisoClaude='Claude Desktop não encontrado neste computador. Se instalar depois, rode este BAT de novo.';
 try{
   if(pastaClaude && await fs.stat(pastaClaude).then(s=>s.isDirectory()).catch(()=>false)){
     let cfg=null,bruto='';
     try{bruto=await fs.readFile(arquivoClaude,'utf8');}catch(e){if(e.code!=='ENOENT')throw e;}
     if(bruto.trim()){
       try{cfg=JSON.parse(bruto);}catch{cfg=null;}
       if(!cfg||typeof cfg!=='object')throw new Error('o arquivo existente do Claude Desktop não é um JSON válido; não mexi nele. Corrija ou apague '+arquivoClaude+' e rode o BAT de novo');
     }
     cfg=cfg||{};
     cfg.mcpServers={...(cfg.mcpServers||{}),'seu-estudio':mcp};
     await fs.writeFile(arquivoClaude,JSON.stringify(cfg,null,2));
     avisoClaude='Claude Desktop configurado: feche e abra o Claude para o servidor seu-estudio aparecer.';
   }
 }catch(e){avisoClaude='Não consegui configurar o Claude Desktop: '+e.message;}
 console.log('Pasta criada. Coloque os brutos em editar. Claude Code: abra esta pasta e aprove o MCP. Claude Desktop: '+avisoClaude+' Codex: use o comando do LEIA-ME para registrar o MCP.');
}else if(process.argv.includes('--acompanhar')){
 console.log('Acompanhando editados e conteudo. Deixe esta janela aberta para enviar automaticamente.');
 const estaveis=new Map();let ocupado=false;
 const tick=async()=>{if(ocupado)return;ocupado=true;try{const lista=[...await arquivos('editados'),...(await arquivos('conteudo')).filter(p=>path.basename(p)==='video.mp4')];for(const p of lista){const s=await fs.stat(path.join(ROOT,p));const sig=s.size+':'+s.mtimeMs;if(estaveis.get(p)===sig){try{const r=await enviar(p);if(r.enviado)console.log('Na biblioteca: '+p);}catch(e){console.error(p+': '+e.message);}}estaveis.set(p,sig);}}finally{ocupado=false;}};
 await tick();setInterval(()=>tick().catch(e=>console.error(e.message)),15000);
}else{
 // MCP stdio: stdout reservado ao protocolo JSON-RPC.
 const rl=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
 const handle=async(line)=>{let q;try{q=JSON.parse(line);if(q.id===undefined)return;let result;if(q.method==='initialize')result={protocolVersion:q.params?.protocolVersion||'2024-11-05',capabilities:{tools:{}},serverInfo:{name:'seu-estudio',version:'1.0.0'}};else if(q.method==='ping')result={};else if(q.method==='tools/list')result={tools};else if(q.method==='tools/call'){try{const data=await call(q.params.name,q.params.arguments);result={content:[{type:'text',text:typeof data==='string'?data:JSON.stringify(data)}]};}catch(e){result={isError:true,content:[{type:'text',text:e.message}]};}}else{process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:q.id,error:{code:-32601,message:'Método desconhecido'}})+'\n');return;}process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:q.id,result})+'\n');}catch(e){process.stderr.write(e.message+'\n');}};
 let fila=Promise.resolve();rl.on('line',line=>{fila=fila.then(()=>handle(line));});
}
