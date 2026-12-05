// Vídeo de fundo do redirecionador: vira um arquivo minúsculo (lado maior 160, sem áudio, até 4,5 s)
// no navegador, antes de subir. Com "ofuscar", o desfoque é gravado no arquivo: o original nunca sai do aparelho.
export const MAX_ENTRADA=50*1024*1024,ALVO=250*1024,MAX_FINAL=400*1024,LADO=160,SEGUNDOS=4.5;
const texto=(b,a,z)=>String.fromCharCode(...b.slice(a,z));
export function ehVideo(inicio){const b=inicio||[];return texto(b,4,8)==="ftyp"||b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3;}
export function validarVideo({tipo,bytes,inicio}){
  if(!["video/mp4","video/webm"].includes(tipo))return "Envie um vídeo MP4 ou WebM.";
  if(!(bytes>0&&bytes<=MAX_ENTRADA))return "O vídeo original precisa ter no máximo 50 MB.";
  if(!ehVideo(inicio))return "Esse arquivo não é um vídeo válido.";
  return "";
}
export function planoVideo({largura,altura,duracao}){
  const escala=Math.min(1,LADO/Math.max(largura,altura)),par=n=>Math.max(2,Math.round(n*escala/2)*2);
  return{largura:par(largura),altura:par(altura),segundos:Math.min(SEGUNDOS,duracao>0&&Number.isFinite(duracao)?duracao:SEGUNDOS)};
}
const esperar=(alvo,evento,ms=15000)=>new Promise((ok,erro)=>{const t=setTimeout(()=>erro(Error("Não foi possível ler o vídeo.")),ms);alvo.addEventListener(evento,()=>{clearTimeout(t);ok();},{once:true});alvo.addEventListener("error",()=>{clearTimeout(t);erro(Error("Esse vídeo não abre neste navegador."));},{once:true});});
const emBlob=(tela,q)=>new Promise((ok,erro)=>tela.toBlob(b=>b?ok(b):erro(Error("Não foi possível gerar a capa do vídeo.")),"image/jpeg",q));

export async function processarVideo(arquivo,{ofuscar},amb=globalThis){
  const inicio=new Uint8Array(await arquivo.slice(0,16).arrayBuffer());
  const erro=validarVideo({tipo:arquivo.type,bytes:arquivo.size,inicio});if(erro)throw Error(erro);
  const {document:doc,MediaRecorder:Gravador}=amb;
  const tipo=Gravador&&["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm","video/mp4;codecs=avc1","video/mp4"].find(t=>Gravador.isTypeSupported(t));
  if(!tipo)throw Error("Este navegador não consegue reduzir o vídeo. Use o Chrome, o Edge ou o Safari atualizados.");
  const v=doc.createElement("video"),url=amb.URL.createObjectURL(arquivo);v.muted=true;v.playsInline=true;v.preload="auto";
  try{
    const pronto=esperar(v,"loadeddata");v.src=url;await pronto;
    const plano=planoVideo({largura:v.videoWidth,altura:v.videoHeight,duracao:v.duration});
    const tela=doc.createElement("canvas");tela.width=plano.largura;tela.height=plano.altura;
    if(!tela.captureStream)throw Error("Este navegador não consegue reduzir o vídeo. Use o Chrome, o Edge ou o Safari atualizados.");
    const ctx=tela.getContext("2d");
    // Reduzir a ~24 pontos e ampliar destrói os detalhes em qualquer navegador (sem depender de ctx.filter).
    const mini=doc.createElement("canvas"),k=24/Math.max(plano.largura,plano.altura);mini.width=Math.max(2,Math.round(plano.largura*k));mini.height=Math.max(2,Math.round(plano.altura*k));
    const desenhar=()=>{if(!ofuscar)return ctx.drawImage(v,0,0,tela.width,tela.height);mini.getContext("2d").drawImage(v,0,0,mini.width,mini.height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";ctx.drawImage(mini,0,0,tela.width,tela.height);};
    desenhar();const poster=await emBlob(tela,.6);
    const gravar=async bits=>{
      const fluxo=tela.captureStream(15),g=new Gravador(fluxo,{mimeType:tipo,videoBitsPerSecond:bits}),partes=[];
      g.ondataavailable=e=>{if(e.data.size)partes.push(e.data);};
      const parado=new Promise(ok=>{g.onstop=ok;});
      v.currentTime=0;g.start();await v.play();
      let vivo=true;const quadro=()=>{if(!vivo)return;desenhar();amb.requestAnimationFrame(quadro);};quadro();
      await new Promise(ok=>amb.setTimeout(ok,plano.segundos*1000));
      vivo=false;g.stop();v.pause();await parado;fluxo.getTracks().forEach(t=>t.stop());
      return new Blob(partes,{type:tipo.split(";")[0]});
    };
    let video=await gravar(200000);
    if(video.size>ALVO)video=await gravar(110000);
    if(!video.size)throw Error("Não foi possível converter esse vídeo.");
    if(video.size>MAX_FINAL)throw Error(`O vídeo ficou com ${Math.round(video.size/1024)} KB depois da conversão (máximo 400 KB). Use um trecho mais parado.`);
    return{video,poster,ofuscado:!!ofuscar,bytes:video.size,...plano};
  }finally{v.pause();v.removeAttribute("src");v.load();amb.URL.revokeObjectURL(url);}
}
