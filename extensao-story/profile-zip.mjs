// ZIP sem compressão, gravado em fluxo: vídeos não ficam todos na memória.
const enc=new TextEncoder();
const tabela=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let n=0;n<8;n++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0;});
const crc=(c,b)=>{for(const v of b)c=(c>>>8)^tabela[(c^v)&255];return c>>>0;};
export class ZipPerfil{
  constructor(writer){this.writer=writer;this.pos=0;this.entries=[];this.closed=false;}
  async gravar(b){await this.writer.write(b);this.pos+=b.length;}
  async adicionar(nome,body,{maxBytes=400*1024**2,cancelado=()=>false}={}){
    if(this.closed||!nome||nome.startsWith('/')||nome.split('/').some(p=>p==='..'||p.includes(':'))||nome.includes('\\'))throw Error('Entrada ZIP inválida.');
    const name=enc.encode(nome);if(name.length>65535||this.entries.length>=65500)throw Error('Divida o acervo em mais ZIPs.');
    const start=this.pos,head=new Uint8Array(30),v=new DataView(head.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x808,true);v.setUint16(26,name.length,true);
    let size=0,c=0xffffffff;const stream=body instanceof Blob?body.stream():body;
    try{
      await this.gravar(head);await this.gravar(name);
      const reader=stream.getReader();
      try{while(true){if(cancelado())throw Error('Exportação cancelada.');const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>maxBytes||this.pos+r.value.length>0xffff0000)throw Error('Arquivo ou ZIP excede o tamanho suportado.');c=crc(c,r.value);await this.gravar(r.value);}}catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
      const checksum=(c^0xffffffff)>>>0,desc=new Uint8Array(16),d=new DataView(desc.buffer);d.setUint32(0,0x08074b50,true);d.setUint32(4,checksum,true);d.setUint32(8,size,true);d.setUint32(12,size,true);await this.gravar(desc);
      this.entries.push({name,start,size,checksum});return size;
    }catch(e){await this.writer.truncate(start);await this.writer.seek(start);this.pos=start;throw e;}
  }
  async fechar(){
    const start=this.pos;
    for(const e of this.entries){const h=new Uint8Array(46),v=new DataView(h.buffer);v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x808,true);v.setUint32(16,e.checksum,true);v.setUint32(20,e.size,true);v.setUint32(24,e.size,true);v.setUint16(28,e.name.length,true);v.setUint32(42,e.start,true);await this.gravar(h);await this.gravar(e.name);}
    const end=new Uint8Array(22),v=new DataView(end.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,this.entries.length,true);v.setUint16(10,this.entries.length,true);v.setUint32(12,this.pos-start,true);v.setUint32(16,start,true);await this.gravar(end);await this.writer.close();this.closed=true;
  }
}
export function usuarioPerfil(raw){
  let t=String(raw||'').trim();if(/^https?:/i.test(t)){const u=new URL(t);if(!['instagram.com','www.instagram.com'].includes(u.hostname))throw Error('Use um perfil do Instagram.');t=u.pathname.split('/').filter(Boolean)[0]||'';}
  t=t.replace(/^@/,'').toLowerCase();if(!/^[a-z0-9._]{1,30}$/.test(t)||['accounts','direct','explore','reels','p','reel','stories'].includes(t))throw Error('Informe um perfil, não uma publicação ou página de navegação.');return t;
}
export function urlMidiaInstagram(raw){const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port||!/(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(u.hostname))throw Error('O Instagram não forneceu um link de mídia permitido.');return u.href;}
export function planejarPerfil(perfil,posts,{tipo='ambos',foto=true}={}){
  const vistos=new Set(),out=[];
  for(const p of posts){if(vistos.has(p.id))continue;vistos.add(p.id);const midias=p.midias.filter(m=>tipo==='ambos'||m.tipo===tipo||tipo==='reels'&&m.tipo==='video').map((m,i)=>{if(m.pendente&&(!p.reel||m.tipo!=='video'||!/^[a-zA-Z0-9_-]{3,30}$/.test(p.codigo||'')))throw Error('Identificação do Reel pendente inválida.');return {url:m.pendente?null:urlMidiaInstagram(m.url),pendente:!!m.pendente,nome:`${p.reel?'reels':'posts'}/${String(p.id).replace(/[^\w-]/g,'_')}_${i+1}.${m.tipo==='video'?'mp4':'jpg'}`};});if(midias.length)out.push({id:p.id,codigo:p.codigo,reel:!!p.reel,legenda:p.legenda,data:p.data,tipo:'post',midias});}
  return{perfil:{usuario:perfil.usuario,nome:perfil.nome,bio:perfil.bio,foto:foto&&perfil.fotoUrl?'profile_pic.jpg':''},fotoUrl:foto&&perfil.fotoUrl?urlMidiaInstagram(perfil.fotoUrl):'',posts:out,avisos:[]};
}
export function selecionarCaptura(posts,{tipo='ambos',limite=null}={}){
  if(limite!==null&&(!Number.isInteger(limite)||limite<1))throw Error('Escolha uma quantidade inteira maior que zero.');
  let escolhidas=0;
  return [...posts].sort((a,b)=>(b.data||0)-(a.data||0)).filter(p=>{
    const video=p.midias.some(m=>m.tipo==='video');
    if(tipo==='reels'&&!p.reel)return false;
    if(tipo==='video'&&!video||tipo==='image'&&!p.midias.some(m=>m.tipo==='image'))return false;
    if(limite!==null&&escolhidas++>=limite)return false;
    return true;
  });
}
