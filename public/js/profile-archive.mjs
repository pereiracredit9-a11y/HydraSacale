const LIMITE=2*1024**3,MAX_ARQUIVOS=50000;
const seguro=n=>{n=String(n).replace(/\\/g,"/");if(!n||n.startsWith("/")||n.split("/").some(p=>p===".."||p.includes(":"))||n.includes("\0"))throw Error("O arquivo contém um caminho inválido.");return n;};
const midia=n=>/\.(jpe?g|png|mp4|mov)$/i.test(n),basename=n=>n.split("/").pop(),semExt=n=>n.replace(/\.[^.]+$/,"");
const tabelaCRC=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let n=0;n<8;n++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0;});
export function crcArquivo(b){let c=0xffffffff;for(let i=0;i<b.length;i++)c=(c>>>8)^tabelaCRC[(c^b[i])&255];return(c^0xffffffff)>>>0;}
export async function abrirEntradas(files){
  if(files.length!==1||!files[0].name.toLowerCase().endsWith(".zip"))return Array.from(files,f=>({nome:seguro(f.webkitRelativePath||f.name),bytes:f.size,blob:async()=>f}));
  const f=files[0];if(f.size>LIMITE)throw Error("Para arquivos acima de 2 GB, extraia e selecione a pasta.");
  // Somente o índice fica na memória; cada vídeo é aberto quando necessário.
  const tailStart=Math.max(0,f.size-65557),b=new Uint8Array(await f.slice(tailStart).arrayBuffer()),v=new DataView(b.buffer);let end=-1;
  for(let i=b.length-22;i>=0;i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===b.length){end=i;break;}
  if(end<0)throw Error("ZIP inválido ou incompleto.");
  const n=v.getUint16(end+10,true),offset=v.getUint32(end+16,true),length=v.getUint32(end+12,true);
  if(v.getUint16(end+4,true)||v.getUint16(end+6,true)||n!==v.getUint16(end+8,true))throw Error("ZIP dividido em volumes não é suportado.");
  if(n===65535||offset===0xffffffff)throw Error("Extraia este ZIP64 e selecione a pasta.");
  if(n>MAX_ARQUIVOS||length>16*1024**2||offset+length>tailStart+end)throw Error("Índice ZIP inválido ou grande demais.");
  const directory=new Uint8Array(await f.slice(offset,offset+length).arrayBuffer()),dv=new DataView(directory.buffer),entries=[];let p=0,total=0;const names=new Set();
  for(let i=0;i<n;i++){
    if(p+46>directory.length||dv.getUint32(p,true)!==0x02014b50)throw Error("Índice ZIP inválido.");
    const flags=dv.getUint16(p+8,true),method=dv.getUint16(p+10,true),crc=dv.getUint32(p+16,true),compressed=dv.getUint32(p+20,true),size=dv.getUint32(p+24,true),len=dv.getUint16(p+28,true),extra=dv.getUint16(p+30,true),comment=dv.getUint16(p+32,true),local=dv.getUint32(p+42,true);
    if(p+46+len+extra+comment>directory.length)throw Error("Índice ZIP truncado.");
    const nome=seguro(new TextDecoder().decode(directory.subarray(p+46,p+46+len)));p+=46+len+extra+comment;
    if(nome.endsWith("/"))continue;
    if(names.has(nome))throw Error("Caminho repetido no ZIP: "+nome);names.add(nome);
    total+=size;if(total>LIMITE||size>400*1024**2)throw Error("Divida o acervo em partes menores.");
    if(flags&1||![0,8].includes(method)||local+30>offset)throw Error("Entrada ZIP não suportada.");
    entries.push({nome,bytes:size,blob:async()=>{
      const header=new DataView(await f.slice(local,local+30).arrayBuffer());
      if(header.getUint32(0,true)!==0x04034b50)throw Error("Entrada ZIP inválida.");
      const begin=local+30+header.getUint16(26,true)+header.getUint16(28,true);
      if(begin+compressed>offset)throw Error("ZIP truncado.");
      let data=f.slice(begin,begin+compressed);
      if(method===8){let dec;try{dec=new DecompressionStream("deflate-raw");}catch{throw Error("Extraia o ZIP e selecione a pasta.");}
        const reader=data.stream().pipeThrough(dec).getReader(),chunks=[];let count=0;
        try{while(true){const r=await reader.read();if(r.done)break;count+=r.value.length;if(count>size)throw Error("ZIP excede o tamanho declarado.");chunks.push(r.value);}}catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}data=new Blob(chunks);
      }
      const bytes=new Uint8Array(await data.arrayBuffer());if(bytes.length!==size||crcArquivo(bytes)!==crc)throw Error("Mídia corrompida: "+nome);return data;
    }});
  }
  return entries;
}
const texto=async e=>{if(e.bytes>16*1024**2)throw Error("Metadados grandes demais: "+e.nome);return(await e.blob()).text();};
export async function organizarPerfil(files){return organizarEntradasPerfil(await abrirEntradas(files));}
async function organizarEntradasPerfil(entrada){
  const entries=entrada.filter(e=>!/(^|\/)(__MACOSX|\.DS_Store|\.sessao|cookies|session)/i.test(e.nome));if(entries.length>MAX_ARQUIVOS)throw Error("Use até 50.000 arquivos por importação.");
  const index=new Map(entries.map(e=>[e.nome,e])),used=new Set(),avisos=[];let perfil={usuario:"",nome:"",bio:"",categoria:"",foto:""},posts=[];
  const manifest=entries.find(e=>basename(e.nome)==="perfil-estudio.json");
  if(manifest){const d=JSON.parse(await texto(manifest));if(d.formato!=="seu-estudio-perfil"||d.versao!==1||!Array.isArray(d.posts))throw Error("Manifesto do perfil inválido.");const prefix=manifest.nome.slice(0,-"perfil-estudio.json".length);perfil={...perfil,...d.perfil};if(perfil.foto)perfil.foto=prefix+seguro(perfil.foto);avisos.push(...(d.avisos||[]).map(String));posts=d.posts.map(p=>({...p,midias:(p.midias||[]).map(n=>prefix+seguro(n))}));}
  else{
    for(const e of entries.filter(e=>/\.json$/i.test(e.nome))){let d;try{d=JSON.parse(await texto(e));}catch{avisos.push("JSON ignorado: "+e.nome);continue;}const node=d.node||d,kind=d.instaloader?.node_type;if(kind==="Profile"||node.biography!==undefined||node.bio!==undefined){perfil={...perfil,usuario:node.username||node.usuario||perfil.usuario,nome:node.full_name||node.name||node.nome||perfil.nome,bio:node.biography||node.bio||perfil.bio,categoria:node.category_name||node.business_category_name||node.category||node.categoria||perfil.categoria};continue;}if(!["Post","StoryItem"].includes(kind)&&!/^Graph(Image|Video|Sidecar)$/.test(node.__typename||""))continue;const stem=semExt(e.nome);const paths=entries.filter(m=>midia(m.nome)&&(semExt(m.nome)===stem||new RegExp("^"+stem.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"_\\d+\\.[^.]+$").test(m.nome))).map(m=>m.nome);const caption=node.edge_media_to_caption?.edges?.[0]?.node?.text||node.caption?.text||node.caption||"";posts.push({id:String(node.shortcode||node.id||stem),legenda:String(caption),data:node.taken_at_timestamp||node.taken_at,tipo:kind==="StoryItem"?"destaque":"post",destaque:kind==="StoryItem"?basename(e.nome.slice(0,e.nome.lastIndexOf("/"))):"",midias:paths});}
    perfil.foto=entries.find(e=>/profile_pic\.(jpe?g|png)$/i.test(e.nome))?.nome||"";
    if(entries.some(e=>/\.json\.xz$/i.test(e.nome)))avisos.push("JSON.xz não é aberto no navegador. Use o kit do Estúdio para preservar todos os metadados; neste arquivo, legendas TXT e nomes de mídia serão usados quando disponíveis.");
  }
  for(const p of posts)for(const n of p.midias)used.add(n);if(perfil.foto)used.add(perfil.foto);
  if(!manifest){const groups=new Map();for(const e of entries.filter(e=>midia(e.nome)&&!used.has(e.nome)&&!/profile_pic/i.test(e.nome))){const stem=semExt(e.nome).replace(/_\d+$/,"");if(!groups.has(stem))groups.set(stem,[]);groups.get(stem).push(e.nome);}for(const [stem,midias]of groups){const txt=index.get(stem+".txt");posts.push({id:stem,legenda:txt?await texto(txt):"",tipo:/highlight|destaque/i.test(stem)?"destaque":"post",destaque:/highlight|destaque/i.test(stem)?stem.split("/").slice(-2,-1)[0]:"",midias});}}
  posts=posts.map(p=>{const paths=[...new Set(p.midias)].filter(n=>index.has(n)&&midia(n)).filter(n=>!(/\.jpe?g$/i.test(n)&&p.midias.includes(semExt(n)+".mp4"))).sort((a,b)=>a.localeCompare(b,"en",{numeric:true}));const incompleto=paths.length<Number(p.midiasEsperadas||p.midias.length);if(incompleto)avisos.push("Post incompleto; selecione todas as partes: "+p.id);if(paths.length>20)avisos.push("Post com mais de 20 mídias: "+p.id);return{...p,id:String(p.id).slice(0,180),legenda:String(p.legenda||""),midias:paths,incompleto,selecionado:!incompleto&&paths.length>0&&paths.length<=20};}).filter(p=>p.midias.length);
  if(posts.length>20000)throw Error("Use até 20.000 posts por importação. Divida o acervo.");
  if(perfil.foto&&!index.has(perfil.foto)){avisos.push("A foto de perfil não está nesta seleção de arquivos.");perfil.foto="";}
  const abrir=async nome=>{const e=index.get(nome);if(!e)throw Error("Arquivo não encontrado: "+nome);const ext=nome.split(".").pop().toLowerCase(),type={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",mp4:"video/mp4",mov:"video/quicktime"}[ext];return new File([await e.blob()],basename(nome),{type:type||"application/octet-stream"});};
  return{perfil,posts,avisos,abrir,arquivos:entries.length};
}

// Reúne as partes do mesmo perfil sem misturar caminhos de perfis diferentes.
export async function organizarPerfis(files){
  const groups=new Map(),legacy=[];
  const batches=Array.from(files).every(f=>/\.zip$/i.test(f.name))?await Promise.all(Array.from(files,f=>abrirEntradas([f]))):[await abrirEntradas(files)];
  for(const entries of batches){
    const manifests=entries.filter(e=>basename(e.nome)==='perfil-estudio.json');
    if(!manifests.length){legacy.push(await organizarEntradasPerfil(entries));continue;}
    for(const manifest of manifests){
      const d=JSON.parse(await texto(manifest));
      if(d.formato!=='seu-estudio-perfil'||d.versao!==1||!Array.isArray(d.posts)||!d.perfil?.usuario)throw Error('Manifesto de perfil inválido.');
      const user=String(d.perfil.usuario).toLowerCase();if(!/^[a-z0-9._]{1,30}$/.test(user))throw Error('Usuário inválido no arquivo.');
      if(!groups.has(user))groups.set(user,{perfil:d.perfil,posts:new Map(),entries:new Map(),avisos:[]});
      const g=groups.get(user),prefix=manifest.nome.slice(0,-'perfil-estudio.json'.length);
      g.avisos.push(...(d.avisos||[]).map(String));
      for(const e of entries.filter(e=>e.nome.startsWith(prefix)&&e!==manifest)){
        const relative=e.nome.slice(prefix.length);if(relative==='perfil-estudio.json')continue;
        if(g.entries.has(relative))throw Error('Arquivo repetido nas partes de @'+user+': '+relative);
        g.entries.set(relative,{...e,nome:relative});
      }
      for(const post of d.posts){const id=String(post.id),key=(post.tipo||'post')+'/'+id;
        if(!Array.isArray(post.midias))throw Error('Lista de mídias inválida.');
        const paths=post.midias.map(seguro),previous=g.posts.get(key);
        if(previous){previous.midias=[...new Set([...previous.midias,...paths])];previous.midiasEsperadas=Math.max(previous.midiasEsperadas||0,post.midiasEsperadas||paths.length);}
        else g.posts.set(key,{...post,midias:paths,midiasEsperadas:post.midiasEsperadas||paths.length});
      }
    }
  }
  const out=[...legacy];
  for(const g of groups.values()){
    const payload=JSON.stringify({formato:'seu-estudio-perfil',versao:1,perfil:g.perfil,posts:[...g.posts.values()],avisos:[...new Set(g.avisos)]});
    out.push(await organizarEntradasPerfil([...g.entries.values(),{nome:'perfil-estudio.json',bytes:new TextEncoder().encode(payload).length,blob:async()=>new Blob([payload])}]));
  }
  return out;
}
