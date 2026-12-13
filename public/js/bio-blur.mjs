export function nivelOfuscacao(v){return Math.max(0,Math.min(100,Math.round(Number(v)||0)));}
// Desfoque do portão de conteúdo pago (public/js/bio-conversao.mjs). Usa a mesma escala de
// ofuscação das prévias: 0% fica nítido, 100% quase não deixa ver o conteúdo.
export function filtroDePortao(nivel){
  const n=nivelOfuscacao(nivel);
  if(!n)return{filter:"none",escala:1};
  const raio=(n/100*14).toFixed(2),saturacao=(1-n/220).toFixed(2);
  return{filter:`blur(${raio}px) saturate(${saturacao})`,escala:Math.round((1+n/100*.05)*1000)/1000};
}
export async function prepararPrevia(file,nivel,progresso=()=>{}){
  nivel=nivelOfuscacao(nivel);
  if(!file || file.size>100*1024*1024)throw Error("Escolha uma imagem ou vídeo de até 100 MB.");
  const video=file.type.startsWith("video/"),url=URL.createObjectURL(file),canvas=document.createElement("canvas");
  const elemento=video?document.createElement("video"):new Image();
  try{
    elemento.src=url;
    if(video){elemento.muted=true;elemento.playsInline=true;elemento.preload="auto";await new Promise((r,j)=>{elemento.onloadedmetadata=r;elemento.onerror=()=>j(Error("Não foi possível abrir este vídeo."));});if(!Number.isFinite(elemento.duration)||elemento.duration>120)throw Error("Use uma prévia em vídeo de até 2 minutos.");}
    else await elemento.decode();
    const w=video?elemento.videoWidth:elemento.naturalWidth,h=video?elemento.videoHeight:elemento.naturalHeight,scale=Math.min(1,800/Math.max(w,h));
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    const ctx=canvas.getContext("2d"),raio=nivel/100*Math.min(canvas.width,canvas.height)*.18;
    function desenhar(){ctx.save();ctx.fillStyle="#25201d";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.filter=nivel?`blur(${raio}px)`:"none";const margem=nivel?Math.max(8,raio*2):0;ctx.drawImage(elemento,-margem,-margem,canvas.width+2*margem,canvas.height+2*margem);ctx.restore();}
    if(!video){desenhar();const blob=await new Promise(r=>canvas.toBlob(r,"image/jpeg",.88));if(!blob)throw Error("Não foi possível preparar esta imagem.");return new File([blob],"previa.jpg",{type:"image/jpeg"});}
    if(!canvas.captureStream || !globalThis.MediaRecorder)throw Error("Seu navegador não consegue preparar vídeos ofuscados. Use Chrome no computador.");
    const tipo=["video/webm;codecs=vp9","video/webm;codecs=vp8","video/mp4"].find(t=>MediaRecorder.isTypeSupported(t));if(!tipo)throw Error("Formato de gravação não disponível neste navegador.");
    const stream=canvas.captureStream(24),rec=new MediaRecorder(stream,{mimeType:tipo,videoBitsPerSecond:1600000}),partes=[];let frame,timer;
    try{
      const resultado=new Promise((resolve,reject)=>{rec.ondataavailable=e=>{if(e.data.size)partes.push(e.data);};rec.onerror=()=>reject(Error("Não foi possível preparar o vídeo."));rec.onstop=()=>resolve(new Blob(partes,{type:tipo.split(";")[0]}));});
      desenhar();rec.start(250);await elemento.play();
      await new Promise((resolve,reject)=>{timer=setTimeout(()=>reject(Error("A preparação do vídeo demorou demais. Tente novamente.")),Math.max(30000,elemento.duration*2000+10000));function pintar(){desenhar();progresso(Math.min(99,Math.round(elemento.currentTime/elemento.duration*100)));if(elemento.ended)resolve();else frame=requestAnimationFrame(pintar);}pintar();elemento.onerror=()=>reject(Error("O vídeo falhou durante a preparação."));});
      rec.stop();const blob=await resultado;if(blob.size>50*1024*1024)throw Error("A prévia ficou maior que 50 MB. Use um vídeo menor.");progresso(100);return new File([blob],tipo.startsWith("video/mp4")?"previa.mp4":"previa.webm",{type:blob.type});
    }finally{clearTimeout(timer);cancelAnimationFrame(frame);if(rec.state!=="inactive")rec.stop();stream.getTracks().forEach(t=>t.stop());}
  }finally{if(video){elemento.pause();elemento.removeAttribute("src");elemento.load();}URL.revokeObjectURL(url);}
}
