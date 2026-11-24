// Mimo na página pública: valor livre a partir do mínimo, mensagem e áudio gravado no navegador.
import {gatewayPix,pedirCliente,colocarPixel} from './bio-cliente-public.mjs';
export function iniciarMimoBio(d){
  const byId=id=>document.getElementById(id),dialog=byId('bioMimo');
  if(!dialog||!d.mimo?.ativo)return;
  const minimo=Math.max(100,Number(d.mimo.minimo)||499),brl=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const status=byId('bioMimoStatus'),form=byId('bioMimoForm'),valor=byId('bioMimoValor');
  let visitante;try{visitante=sessionStorage.getItem('bio-visita/'+d.slug)||crypto.randomUUID();sessionStorage.setItem('bio-visita/'+d.slug,visitante);}catch{visitante=crypto.randomUUID();}
  let audio=null,gravador=null,fluxo=null,pedaços=[],timer=null,inicio=0,poll=null,seq=0;
  const atalhos=[minimo,...[990,1990,4990].filter(v=>v>minimo)].slice(0,4);
  byId('bioMimoAtalhos').innerHTML=atalhos.map(c=>`<button type="button" data-valor="${c}">${brl(c)}</button>`).join('');
  valor.value=(minimo/100).toFixed(2).replace('.',',');
  byId('bioMimoAtalhos').addEventListener('click',e=>{const b=e.target.closest('[data-valor]');if(b)valor.value=(Number(b.dataset.valor)/100).toFixed(2).replace('.',',');});
  const centavos=()=>Math.round(Number(String(valor.value).replace(/\./g,'').replace(',','.'))*100);
  function pararGravacao(){clearInterval(timer);timer=null;fluxo?.getTracks().forEach(t=>t.stop());fluxo=null;}
  const gravar=byId('bioMimoGravar');
  function limparAudio(){audio=null;const o=byId('bioMimoOuvir');if(o){o.hidden=true;o.removeAttribute('src');}byId('bioMimoRemover').hidden=true;byId('bioMimoTempo').hidden=true;gravar.textContent='Gravar um áudio';gravar.hidden=false;}
  gravar?.addEventListener('click',async()=>{
    if(gravador&&gravador.state==='recording'){gravador.stop();return;}
    if(d.preview||d.teste){status.textContent='Prévia: a gravação funciona na página publicada.';return;}
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){status.textContent='Seu navegador não permite gravar áudio aqui. Escreva a mensagem.';return;}
    try{fluxo=await navigator.mediaDevices.getUserMedia({audio:true});}catch{status.textContent='Permita o microfone para gravar, ou escreva sua mensagem.';return;}
    const tipo=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4'].find(t=>MediaRecorder.isTypeSupported(t))||'';
    pedaços=[];gravador=new MediaRecorder(fluxo,{...(tipo?{mimeType:tipo}:{}),audioBitsPerSecond:24000});
    gravador.ondataavailable=e=>{if(e.data.size)pedaços.push(e.data);};
    gravador.onstop=()=>{pararGravacao();const blob=new Blob(pedaços,{type:gravador.mimeType||tipo||'audio/webm'});
      if(blob.size>650000){status.textContent='Áudio muito longo. Grave até 60 segundos.';limparAudio();return;}
      const r=new FileReader();r.onload=()=>{audio={b64:String(r.result).split(',')[1],tipo:blob.type};const o=byId('bioMimoOuvir');o.src=URL.createObjectURL(blob);o.hidden=false;byId('bioMimoRemover').hidden=false;byId('bioMimoTempo').hidden=true;gravar.textContent='Gravar de novo';};r.readAsDataURL(blob);};
    gravador.start();inicio=Date.now();gravar.textContent='Parar gravação';byId('bioMimoTempo').hidden=false;status.textContent='';
    timer=setInterval(()=>{const s=Math.floor((Date.now()-inicio)/1000);byId('bioMimoTempo').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if(s>=60)gravador.stop();},300);
  });
  byId('bioMimoRemover')?.addEventListener('click',limparAudio);
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-bio-mimo-abrir]')){const pix=byId('bioPixDialog');if(pix?.open)pix.close();if(!dialog.open)dialog.showModal();}
    if(e.target.closest('[data-bio-fechar="bioMimo"]')){clearTimeout(poll);seq++;pararGravacao();if(gravador?.state==='recording'){gravador.onstop=null;gravador.stop();}}
  });
  function qr(el,code){el.replaceChildren();const q=globalThis.qrcode(0,'M');q.addData(code);q.make();el.innerHTML=q.createSvgTag({cellSize:4,margin:16,scalable:true});}
  const post=async(acao,corpo)=>{const r=await fetch('/api/bio-publica/'+encodeURIComponent(d.slug)+'/'+acao,{method:'POST',headers:{'Content-Type':'application/json','x-estudio':'1'},body:JSON.stringify(corpo)});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.erro||'Não foi possível enviar o mimo agora.');return j;};
  form.addEventListener('submit',async e=>{
    e.preventDefault();const c=centavos(),msg=byId('bioMimoMsg').value.trim();
    if(!Number.isFinite(c)||c<minimo){status.textContent='O mimo começa em '+brl(minimo)+'.';return;}
    if(!msg&&!audio){status.textContent='Escreva uma mensagem ou grave um áudio.';return;}
    if(d.preview||d.teste){status.textContent=d.teste?'Teste: nenhum mimo foi enviado.':'Prévia: nenhum mimo é enviado. Publique a página para receber.';return;}
    const btn=byId('bioMimoEnviar'),id=++seq;btn.disabled=true;status.textContent='Preparando seu Pix…';
    try{
      let cliente;if(gatewayPix(d)){cliente=await pedirCliente();if(!cliente){btn.disabled=false;status.textContent='';return;}status.textContent='Preparando seu Pix…';}
      const j=await post('mimo',{requestId:crypto.randomUUID(),visitante,centavos:c,mensagem:msg,...(cliente?{cliente}:{}),...(audio?{audio:audio.b64,audioTipo:audio.tipo}:{})});
      if(j.liveView)colocarPixel(dialog,j.liveView);
      if(id!==seq)return;
      byId('bioMimoPreco').textContent='Mimo de '+brl(j.centavos);byId('bioMimoCodigo').value=j.codigo||'';if(j.codigo)qr(byId('bioMimoQR'),j.codigo);
      byId('bioMimoPagamento').hidden=false;form.hidden=true;
      if(j.estatico){status.textContent='Pague pelo seu banco. Seu mimo já foi enviado para mim.';return;}
      status.textContent='Pix pronto. Assim que o pagamento for confirmado, seu mimo chega para mim.';
      const espera=async n=>{if(id!==seq||n>90)return;try{const s=await post('pagamento-status',{pedido:j.pedido,acesso:j.acesso});if(s.status==='paid'){status.textContent='Pagamento confirmado. Obrigado pelo mimo!';byId('bioMimoPagamento').hidden=true;return;}}catch{}poll=setTimeout(()=>espera(n+1),4000);};
      espera(0);
    }catch(err){status.textContent=err.message;btn.disabled=false;}
  });
  byId('bioMimoCopiar')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(byId('bioMimoCodigo').value);status.textContent='Código Pix copiado.';}catch{byId('bioMimoCodigo').select();}});
}
