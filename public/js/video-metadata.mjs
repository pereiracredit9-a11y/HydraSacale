// Limpeza de tags de contêiner. Mantém offsets e os pacotes de áudio/vídeo intactos.
const cache=new WeakMap(),limpos=new WeakSet();
const falha=m=>Object.assign(Error("Não foi possível limpar os metadados: "+m),{status:400});
const bytes=async(f,a,n)=>new Uint8Array(await f.slice(a,a+n).arrayBuffer());
const str=b=>String.fromCharCode(...b);
const zerar=(p,a,n)=>p.push({a,n,partes:[new Uint8Array(n)]});
async function mp4(f){
  const patches=[],containers=new Set(["moov","trak","mdia","minf","stbl","edts","moof","traf","mvex","dinf"]),remover=new Set(["udta","meta","uuid","XMP_","xml ","ilst","jumb","c2pa","free","skip","cprt","loci"]);let count=0,moov=false,mdat=false;
  async function box(pos,end){if(pos+8>end)throw falha("estrutura MP4 truncada.");const b=await bytes(f,pos,Math.min(16,end-pos)),v=new DataView(b.buffer),tipo=str(b.slice(4,8));let size=v.getUint32(0),header=8;if(size===1){if(b.length<16)throw falha("átomo incompleto.");const n=v.getBigUint64(8);if(n>BigInt(Number.MAX_SAFE_INTEGER))throw falha("átomo grande demais.");size=Number(n);header=16;}else if(size===0)size=end-pos;if(size<header||pos+size>end)throw falha("tamanho de átomo inválido.");return{pos,end:pos+size,size,header,tipo};}
  async function walk(start,end,parent="",depth=0){if(depth>16)throw falha("estrutura muito profunda.");let pos=start;while(pos<end){if(++count>100000)throw falha("estrutura muito complexa.");const b=await box(pos,end);if(b.tipo==="moov")moov=true;if(b.tipo==="mdat")mdat=true;
    if(remover.has(b.tipo)){if(parent==="traf"&&b.tipo==="uuid")throw falha("vídeo protegido não suportado.");if(b.size>32*1024**2)throw falha("bloco de metadados grande demais.");const h=await bytes(f,pos,b.header);h.set([102,114,101,101],4);patches.push({a:pos,n:b.size,partes:[h,new Uint8Array(b.size-b.header)]});}
    else if(["mvhd","tkhd","mdhd"].includes(b.tipo)){const version=(await bytes(f,pos+b.header,1))[0],n=version===1?16:version===0?8:0;if(!n||pos+b.header+4+n>b.end)throw falha("cabeçalho de tempo inválido.");zerar(patches,pos+b.header+4,n);}
    else if(b.tipo==="stsd"){let entry=pos+b.header+8;if(entry>b.end)throw falha("descrição de mídia inválida.");while(entry<b.end){const e=await box(entry,b.end);if(["avc1","avc3","hvc1","hev1","mp4v","av01","vp09"].includes(e.tipo)){if(e.size<e.header+78)throw falha("descrição de vídeo truncada.");zerar(patches,entry+e.header+42,32);await walk(entry+e.header+78,e.end,e.tipo,depth+1);}else if(["encv","enca"].includes(e.tipo))throw falha("vídeo criptografado não suportado.");entry=e.end;}}
    else if(containers.has(b.tipo))await walk(pos+b.header,b.end,b.tipo,depth+1);
    pos=b.end;
  }}await walk(0,f.size);if(!moov||!mdat)throw falha("MP4/MOV sem filme ou mídia completos.");return patches;
}
function voidEbml(n){for(let width=1;width<=8;width++){const payload=n-1-width;if(payload<0)continue;if(BigInt(payload)<(1n<<BigInt(width*7))-1n){let value=(1n<<BigInt(width*7))|BigInt(payload);const h=new Uint8Array(width+1);h[0]=0xec;for(let i=width;i>=1;i--){h[i]=Number(value&255n);value>>=8n;}return[h,new Uint8Array(payload)];}}throw falha("elemento WebM inválido.");}
async function webm(f){
  const patches=[],containers=new Set([0x18538067,0x1549a966,0x1654ae6b,0xae,0xe0,0xe1]),top=new Set([0x114d9b74,0x1549a966,0x1654ae6b,0x1f43b675,0x1c53bb6b,0x1254c367,0x1941a469,0x1043a770]),remover=new Set([0x1254c367,0x1941a469,0x1043a770,0x4461,0x7ba9,0x536e,0x258688,0x7384,0xbf]);let count=0,segment=false,tracks=false,cluster=false;
  async function elem(pos,end){const b=await bytes(f,pos,Math.min(12,end-pos));if(!b.length)throw falha("WebM truncado.");let idlen=1;while(idlen<=4&&!(b[0]&(128>>(idlen-1))))idlen++;if(idlen>4||b.length<idlen+1)throw falha("identificador WebM inválido.");let id=0;for(let i=0;i<idlen;i++)id=id*256+b[i];let n=1;while(n<=8&&!(b[idlen]&(128>>(n-1))))n++;if(n>8||b.length<idlen+n)throw falha("tamanho WebM inválido.");let size=BigInt(b[idlen]&((128>>(n-1))-1));for(let i=1;i<n;i++)size=size*256n+BigInt(b[idlen+i]);const unknown=size===(1n<<BigInt(n*7))-1n,header=idlen+n;if(!unknown&&size>BigInt(end-pos-header))throw falha("WebM incompleto.");return{id,pos,header,unknown,end:unknown?end:pos+header+Number(size)};}
  async function walk(start,end,parent=0,unknown=false,depth=0){if(depth>12)throw falha("estrutura WebM profunda demais.");let pos=start;while(pos<end){if(++count>150000)throw falha("WebM complexo demais.");const e=await elem(pos,end);if(parent===0x1f43b675&&unknown&&top.has(e.id))return pos;if(e.id===0x18538067)segment=true;if(e.id===0x1654ae6b)tracks=true;if(e.id===0x1f43b675)cluster=true;
    if(remover.has(e.id)){const n=e.end-pos;if(e.unknown||n>32*1024**2)throw falha("metadados WebM inválidos.");patches.push({a:pos,n,partes:voidEbml(n)});}
    else if([0x4d80,0x5741].includes(e.id)){const n=e.end-pos-e.header;if(n>65536)throw falha("tag WebM grande demais.");patches.push({a:pos+e.header,n,partes:[new Uint8Array(n).fill(32)]});}
    else if(containers.has(e.id)||e.id===0x1f43b675&&e.unknown){pos=await walk(pos+e.header,e.end,e.id,e.unknown,depth+1);continue;}
    pos=e.end;
  }return pos;}await walk(0,f.size);if(!segment||!tracks||!cluster)throw falha("WebM sem trilhas ou quadros completos.");return patches;
}
export async function limparMetadadosVideo(f){
  if(limpos.has(f))return f;if(cache.has(f))return cache.get(f);
  const task=(async()=>{if(!f?.size||f.size>500*1024**2)throw falha("tamanho não suportado.");const magic=await bytes(f,0,12),ebml=magic[0]===0x1a&&magic[1]===0x45&&magic[2]===0xdf&&magic[3]===0xa3;const patches=await(ebml?webm(f):mp4(f));patches.sort((a,b)=>a.a-b.a);const partes=[];let pos=0;for(const p of patches){if(p.a<pos||p.a+p.n>f.size)throw falha("regiões de metadados sobrepostas.");partes.push(f.slice(pos,p.a),...p.partes);pos=p.a+p.n;}partes.push(f.slice(pos));const type=f.type||(ebml?"video/webm":"video/mp4"),out=new File(partes,f.name||(ebml?"video.webm":"video.mp4"),{type,lastModified:Date.now()});if(out.size!==f.size)throw falha("o tamanho estrutural do vídeo mudou.");limpos.add(out);return out;})();cache.set(f,task);try{return await task;}catch(e){cache.delete(f);throw e;}
}
