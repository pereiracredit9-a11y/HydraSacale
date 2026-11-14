import {renderizarMp4} from './maturador-mp4.mjs';
function linhas(ctx,texto,max){
  const out=[];let linha='';
  for(const palavra of String(texto).split(/\s+/)){const teste=linha?linha+' '+palavra:palavra;if(ctx.measureText(teste).width>max&&linha){out.push(linha);linha=palavra;}else linha=teste;}if(linha)out.push(linha);return out;
}
export function desenharTela(canvas,slide,{indice=0,total=3,usuario='Seu Estúdio',progresso=1,imagem=null}={}){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,pad=90;
  if(imagem){
    const scale=Math.max(w/imagem.width,h/imagem.height)*(1+.035*progresso),iw=imagem.width*scale,ih=imagem.height*scale;
    c.drawImage(imagem,(w-iw)*(.3+indice*.16),(h-ih)/2,iw,ih);
    const shade=c.createLinearGradient(0,0,0,h);shade.addColorStop(0,'#08132325');shade.addColorStop(.3,'#08132322');shade.addColorStop(.7,'#081323dc');shade.addColorStop(1,'#081323fa');c.fillStyle=shade;c.fillRect(0,0,w,h);
    c.fillStyle='#fff6e5';c.font='500 24px Arial';c.fillText('P E Q U E N O S   R I T U A I S',pad,h*.12);
    c.font='400 24px Arial';c.fillText(`${String(indice+1).padStart(2,'0')} / ${String(total).padStart(2,'0')}`,pad,h*.42);
    let size=86,ls;do{c.font=`400 ${size}px Georgia`;ls=linhas(c,slide.titulo,w-pad*2);if(ls.length<=4)break;size-=4;}while(size>40);
    let y=h*.51;for(const l of ls){c.fillText(l,pad,y);y+=size*1.13;}
    y+=40;c.font='400 34px Arial';c.fillStyle='#f0eadd';for(const l of linhas(c,slide.texto,w-pad*2).slice(0,4)){c.fillText(l,pad,y);y+=47;}
    c.fillStyle='#efdfb1';c.fillRect(pad,h*.9,(w-pad*2)*(indice+progresso)/total,3);c.font='400 22px Arial';c.fillText('UMA ROTINA COM MAIS PRESENÇA',pad,h*.94);return;
  }
  c.fillStyle='#0b1224';c.fillRect(0,0,w,h);
  const grad=c.createRadialGradient(w,h*.15,0,w,h*.15,w);grad.addColorStop(0,'#294dac');grad.addColorStop(1,'#0b1224');c.fillStyle=grad;c.fillRect(0,0,w,h);
  c.fillStyle='#a5baff';c.font='600 26px Arial';c.fillText(String(usuario).slice(0,35),pad,h*.12);
  c.fillStyle='#93abff';c.font='600 24px Arial';c.fillText(String(indice+1).padStart(2,'0')+' / '+String(total).padStart(2,'0'),pad,h*.21);
  let size=82,ls;do{c.font=`700 ${size}px Arial`;ls=linhas(c,slide.titulo,w-pad*2);if(ls.length<=4)break;size-=4;}while(size>38);
  c.fillStyle='#f4f6ff';let y=h*.32+(1-progresso)*18;for(const l of ls){c.fillText(l,pad,y);y+=size*1.15;}
  c.font='400 40px Arial';c.fillStyle='#c5cee5';y+=55;for(const l of linhas(c,slide.texto,w-pad*2).slice(0,8)){c.fillText(l,pad,y);y+=55;}
  c.fillStyle='#425991';c.fillRect(pad,h*.88,w-pad*2,5);c.fillStyle='#95adff';c.fillRect(pad,h*.88,(w-pad*2)*(indice+progresso)/total,5);
}
export async function arquivosDoRoteiro(roteiro,tipo,usuario,validar=()=>{}){
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=['carrossel','foto'].includes(tipo)?1350:1920;
  let imagem=null;if(roteiro.foto){imagem=new Image();imagem.src='/maturador/kit/'+roteiro.foto;await imagem.decode();}
  if(['carrossel','story','foto'].includes(tipo)){
    const files=[];for(const [indice,s]of (tipo==='story'?roteiro.slides.slice(0,1):roteiro.slides).entries()){validar();desenharTela(canvas,s,{indice,total:roteiro.slides.length,usuario,imagem});const mime=imagem?'image/jpeg':'image/png',blob=await new Promise(r=>canvas.toBlob(r,mime,.9));if(!blob)throw Error('Não foi possível criar a imagem.');files.push(new File([blob],`${indice+1}.${imagem?'jpg':'png'}`,{type:mime}));}return files;
  }
  const mp4=await renderizarMp4(canvas,roteiro.slides,(slide,indice,progresso)=>desenharTela(canvas,slide,{indice,total:roteiro.slides.length,usuario,imagem,progresso}),validar);
  if(mp4)return[new File([mp4],'reel.mp4',{type:'video/mp4'})];
  const mime=['video/mp4;codecs=avc1.424028','video/mp4'].find(m=>globalThis.MediaRecorder?.isTypeSupported(m));
  if(!mime||!canvas.captureStream)throw Error('Este navegador não exporta Reels em MP4. Envie um vídeo pronto ou use um navegador com gravação MP4.');
  desenharTela(canvas,roteiro.slides[0],{usuario,imagem});const stream=canvas.captureStream(25),chunks=[];
  try{
    const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:5_000_000});
    const resultado=new Promise((resolve,reject)=>{rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};rec.onerror=()=>reject(Error('Falha ao montar o vídeo MP4.'));rec.onstop=()=>resolve(new Blob(chunks,{type:'video/mp4'}));});
    rec.start();
    try{const inicio=performance.now(),duracao=roteiro.slides.length*4000;await new Promise((resolve,reject)=>{const pintar=()=>{try{validar();if(document.hidden)throw Error('Mantenha esta aba visível enquanto o Reel é montado.');const t=performance.now()-inicio,indice=Math.min(roteiro.slides.length-1,Math.floor(t/4000));desenharTela(canvas,roteiro.slides[indice],{indice,total:roteiro.slides.length,usuario,imagem,progresso:Math.min(1,(t%4000)/4000)});if(t>=duracao)return resolve();requestAnimationFrame(pintar);}catch(e){reject(e);}};pintar();});}finally{if(rec.state!=='inactive')rec.stop();}
    const blob=await resultado;if(!blob.size)throw Error('O vídeo gerado ficou vazio.');return[new File([blob],'reel.mp4',{type:'video/mp4'})];
  }finally{stream.getTracks().forEach(t=>t.stop());}
}
export async function capaDoRoteiro(roteiro,tipo){const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=['carrossel','foto'].includes(tipo)?1350:1920;const imagem=new Image();imagem.src='/maturador/kit/'+roteiro.foto;await imagem.decode();desenharTela(canvas,roteiro.slides[0],{imagem,total:roteiro.slides.length});return new Promise(r=>canvas.toBlob(r,'image/jpeg',.9));}
