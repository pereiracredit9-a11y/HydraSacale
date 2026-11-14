// Single H.264 video track, fixed frame rate, AVC samples from WebCodecs.
// Explicit timestamps keep exports independent of browser rendering speed.
const enc=new TextEncoder();
const bytes=(...parts)=>{const n=parts.reduce((s,p)=>s+p.length,0),out=new Uint8Array(n);let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
const zeros=n=>new Uint8Array(n);
const u32=n=>{const a=new Uint8Array(4);new DataView(a.buffer).setUint32(0,n);return a;};
const u16=n=>{const a=new Uint8Array(2);new DataView(a.buffer).setUint16(0,n);return a;};
const text=s=>enc.encode(s);
const box=(type,...parts)=>{const data=bytes(...parts);return bytes(u32(data.length+8),text(type),data);};
const full=(type,flags,...parts)=>box(type,u32(flags),...parts);
const matrix=()=>bytes(u32(0x10000),u32(0),u32(0),u32(0),u32(0x10000),u32(0),u32(0),u32(0),u32(0x40000000));
export function muxarMp4({width,height,description,samples,fps=25}){
 if(!samples.length||!description?.byteLength||!samples[0].key)throw Error('O codificador não retornou um vídeo H.264 completo.');
 const scale=fps*1000,duration=samples.length*1000;
 const moov=offset=>{
  const mvhd=full('mvhd',0,u32(0),u32(0),u32(scale),u32(duration),u32(0x10000),u16(0x100),zeros(10),matrix(),zeros(24),u32(2));
  const tkhd=full('tkhd',7,u32(0),u32(0),u32(1),u32(0),u32(duration),zeros(8),u16(0),u16(0),u16(0),u16(0),matrix(),u32(width*65536),u32(height*65536));
  const mdhd=full('mdhd',0,u32(0),u32(0),u32(scale),u32(duration),u16(0x55c4),u16(0));
  const hdlr=full('hdlr',0,u32(0),text('vide'),zeros(12),text('VideoHandler\0'));
  const avc1=box('avc1',zeros(6),u16(1),zeros(16),u16(width),u16(height),u32(0x480000),u32(0x480000),u32(0),u16(1),zeros(32),u16(24),u16(0xffff),box('avcC',new Uint8Array(description)));
  const stsd=full('stsd',0,u32(1),avc1),stts=full('stts',0,u32(1),u32(samples.length),u32(1000));
  const stsc=full('stsc',0,u32(1),u32(1),u32(samples.length),u32(1));
  const stsz=full('stsz',0,u32(0),u32(samples.length),...samples.map(s=>u32(s.data.length)));
  const stco=full('stco',0,u32(1),u32(offset)),keys=samples.flatMap((s,i)=>s.key?[i+1]:[]),stss=full('stss',0,u32(keys.length),...keys.map(u32));
  const stbl=box('stbl',stsd,stts,stsc,stsz,stco,stss),dinf=box('dinf',full('dref',0,u32(1),full('url ',1))),vmhd=full('vmhd',1,zeros(8));
  return box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,box('minf',vmhd,dinf,stbl))));
 };
 const ftyp=box('ftyp',text('isom'),u32(512),text('isomiso2avc1mp41')),header=moov(0),finalHeader=moov(ftyp.length+header.length+8),mdat=box('mdat',...samples.map(s=>s.data));
 return new Blob([ftyp,finalHeader,mdat],{type:'video/mp4'});
}
export async function renderizarMp4(canvas,slides,desenhar,validar=()=>{}){
 const fps=25,config={codec:'avc1.420028',width:canvas.width,height:canvas.height,bitrate:4_000_000,framerate:fps,latencyMode:'realtime',avc:{format:'avc'}};
 if(!globalThis.VideoEncoder||!globalThis.VideoFrame||!(await VideoEncoder.isConfigSupported(config)).supported)return null;
 const samples=[];let description=null,erro=null;
 const encoder=new VideoEncoder({output:(chunk,meta)=>{if(meta?.decoderConfig?.description)description=meta.decoderConfig.description;const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);samples.push({data,key:chunk.type==='key'});},error:e=>{erro=e;}});
 try{
  encoder.configure(config);const framesPorSlide=fps*4,total=slides.length*framesPorSlide;
  for(let i=0;i<total;i++){validar();if(erro)throw erro;const indice=Math.floor(i/framesPorSlide),progresso=(i%framesPorSlide)/framesPorSlide;desenhar(slides[indice],indice,progresso);const frame=new VideoFrame(canvas,{timestamp:i*40000,duration:40000});try{encoder.encode(frame,{keyFrame:i%fps===0});}finally{frame.close();}if((i+1)%fps===0)await encoder.flush();}
  await encoder.flush();if(erro)throw erro;if(samples.length!==total)throw Error('Nem todos os quadros do vídeo foram codificados.');
  return muxarMp4({width:canvas.width,height:canvas.height,description,samples,fps});
 }finally{encoder.close();}
}
