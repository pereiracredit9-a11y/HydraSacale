const LIMITE=2*1024**3,MAX_ARQUIVOS=5000;
const seguro=n=>{n=String(n).replace(/\\/g,"/");if(!n||n.startsWith("/")||n.split("/").some(p=>p===".."||p.includes(":"))||n.includes("\0"))throw Error("O arquivo contém um caminho inválido.");return n;};
const midia=n=>/\.(jpe?g|png|mp4|mov)$/i.test(n),basename=n=>n.split("/").pop(),semExt=n=>n.replace(/\.[^.]+$/,"");
export function crcArquivo(b){let c=0xffffffff;for(const v of b){c^=v;for(let i=0;i<8;i++)c=c>>>1^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
export async function abrirEntradas(files){
  if(files.length!==1||!files[0].name.toLowerCase().endsWith(".zip"))return Array.from(files,f=>({nome:seguro(f.webkitRelativePath||f.name),bytes:f.size,blob:async()=>f}));
  const f=files[0];if(f.size>LIMITE)throw Error("Para arquivos acima de 2 GB, extraia e selecione a pasta.");
  const b=new Uint8Array(await f.arrayBuffer()),v=new DataView(b.buffer);let end=-1;
  for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(v.getUint32(i,true)===0x06054b50){end=i;break;}
  if(end<0)throw Error("ZIP inválido ou incompleto.");
  const n=v.getUint16(end+10,true),offset=v.getUint32(end+16,true);if(n===65535||offset===0xffffffff)throw Error("Este ZIP usa ZIP64. Extraia e selecione a pasta.");if(n>MAX_ARQUIVOS)throw Error("Selecione até 5.000 arquivos por importação.");
  const entries=[];let p=offset,total=0;
  for(let i=0;i<n;i++){
    if(p+46>b.length||v.getUint32(p,true)!==0x02014b50)throw Error("Índice ZIP inválido.");
    const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),crc=v.getUint32(p+16,true),compressed=v.getUint32(p+20,true),size=v.getUint32(p+24,true),len=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true),local=v.getUint32(p+42,true);
    const nome=seguro(new TextDecoder().decode(b.subarray(p+46,p+46+len)));p+=46+len+extra+comment;
    if(nome.endsWith("/"))continue;
    total+=size;if(total>LIMITE||size>400*1024**2)throw Error("Arquivo grande demais. Divida o acervo ou use uma pasta menor.");if(flags&1||![0,8].includes(method))throw Error("ZIP criptografado ou formato não suportado.");
    entries.push({nome,bytes:size,blob:async()=>{if(local+30>b.length||v.getUint32(local,true)!==0x04034b50)throw Error("Entrada ZIP inválida.");const start=local+30+v.getUint16(local+26,true)+v.getUint16(local+28,true);if(start+compressed>b.length)throw Error("ZIP truncado.");let data=b.slice(start,start+compressed);if(method===8){let dec;try{dec=new DecompressionStream("deflate-raw");}catch{throw Error("Seu navegador não abre este ZIP. Extraia e selecione a pasta.");}data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(dec)).arrayBuffer());}if(data.length!==size||crcArquivo(data)!==crc)throw Error("Uma mídia do ZIP está corrompida: "+nome);return new Blob([data]);}});
  }
  return entries;
}
const texto=async e=>{if(e.bytes>4*1024**2)throw Error("Metadados grandes demais: "+e.nome);return(await e.blob()).text();};
export async function organizarPerfil(files){
  const entries=(await abrirEntradas(files)).filter(e=>!/(^|\/)(__MACOSX|\.DS_Store|\.sessao|cookies|session)/i.test(e.nome));if(entries.length>MAX_ARQUIVOS)throw Error("Use até 5.000 arquivos por importação.");
  const index=new Map(entries.map(e=>[e.nome,e])),used=new Set(),avisos=[];let perfil={usuario:"",nome:"",bio:"",foto:""},posts=[];
  const manifest=entries.find(e=>basename(e.nome)==="perfil-estudio.json");
  if(manifest){const d=JSON.parse(await texto(manifest));if(d.formato!=="seu-estudio-perfil"||d.versao!==1||!Array.isArray(d.posts))throw Error("Manifesto do perfil inválido.");const prefix=manifest.nome.slice(0,-"perfil-estudio.json".length);perfil={...perfil,...d.perfil};if(perfil.foto)perfil.foto=prefix+seguro(perfil.foto);avisos.push(...(d.avisos||[]).map(String));posts=d.posts.map(p=>({...p,midias:(p.midias||[]).map(n=>prefix+seguro(n))}));}
  else{
    for(const e of entries.filter(e=>/\.json$/i.test(e.nome))){let d;try{d=JSON.parse(await texto(e));}catch{avisos.push("JSON ignorado: "+e.nome);continue;}const node=d.node||d,kind=d.instaloader?.node_type;if(kind==="Profile"||node.biography!==undefined){perfil={...perfil,usuario:node.username||perfil.usuario,nome:node.full_name||perfil.nome,bio:node.biography||perfil.bio};continue;}if(!["Post","StoryItem"].includes(kind)&&!/^Graph(Image|Video|Sidecar)$/.test(node.__typename||""))continue;const stem=semExt(e.nome);const paths=entries.filter(m=>midia(m.nome)&&(semExt(m.nome)===stem||new RegExp("^"+stem.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"_\\d+\\.[^.]+$").test(m.nome))).map(m=>m.nome);const caption=node.edge_media_to_caption?.edges?.[0]?.node?.text||node.caption?.text||node.caption||"";posts.push({id:String(node.shortcode||node.id||stem),legenda:String(caption),data:node.taken_at_timestamp||node.taken_at,tipo:kind==="StoryItem"?"destaque":"post",destaque:kind==="StoryItem"?basename(e.nome.slice(0,e.nome.lastIndexOf("/"))):"",midias:paths});}
    perfil.foto=entries.find(e=>/profile_pic\.(jpe?g|png)$/i.test(e.nome))?.nome||"";
    if(entries.some(e=>/\.json\.xz$/i.test(e.nome)))avisos.push("JSON.xz não é aberto no navegador. Use o kit do Estúdio para preservar todos os metadados; neste arquivo, legendas TXT e nomes de mídia serão usados quando disponíveis.");
  }
  for(const p of posts)for(const n of p.midias)used.add(n);if(perfil.foto)used.add(perfil.foto);
  if(!manifest){const groups=new Map();for(const e of entries.filter(e=>midia(e.nome)&&!used.has(e.nome)&&!/profile_pic/i.test(e.nome))){const stem=semExt(e.nome).replace(/_\d+$/,"");if(!groups.has(stem))groups.set(stem,[]);groups.get(stem).push(e.nome);}for(const [stem,midias]of groups){const txt=index.get(stem+".txt");posts.push({id:stem,legenda:txt?await texto(txt):"",tipo:/highlight|destaque/i.test(stem)?"destaque":"post",destaque:/highlight|destaque/i.test(stem)?stem.split("/").slice(-2,-1)[0]:"",midias});}}
  posts=posts.map(p=>{const paths=[...new Set(p.midias)].filter(n=>index.has(n)&&midia(n)).filter(n=>!(/\.jpe?g$/i.test(n)&&p.midias.includes(semExt(n)+".mp4"))).sort((a,b)=>a.localeCompare(b,"en",{numeric:true}));if(paths.length>20)avisos.push("Post com mais de 20 mídias: "+p.id);return{...p,id:String(p.id).slice(0,180),legenda:String(p.legenda||""),midias:paths,selecionado:paths.length>0&&paths.length<=20};}).filter(p=>p.midias.length);
  if(posts.length>1000)throw Error("Use até 1.000 posts por importação. Divida o acervo.");
  const abrir=async nome=>{const e=index.get(nome);if(!e)throw Error("Arquivo não encontrado: "+nome);const ext=nome.split(".").pop().toLowerCase(),type={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",mp4:"video/mp4",mov:"video/quicktime"}[ext];return new File([await e.blob()],basename(nome),{type:type||"application/octet-stream"});};
  return{perfil,posts,avisos,abrir,arquivos:entries.length};
}
