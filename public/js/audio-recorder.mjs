export function codificarWav(partes, sampleRate) {
  if (sampleRate > 16000) {
    const total = partes.reduce((n,p) => n+p.length,0), entrada = new Float32Array(total);
    let offset = 0; for(const p of partes) { entrada.set(p,offset); offset+=p.length; }
    const fator=sampleRate/16000, saida=new Float32Array(Math.floor(total/fator));
    for(let i=0;i<saida.length;i++) { const ini=Math.floor(i*fator),fim=Math.max(ini+1,Math.floor((i+1)*fator)); let soma=0; for(let j=ini;j<fim;j++)soma+=entrada[j]; saida[i]=soma/(fim-ini); }
    partes=[saida]; sampleRate=16000;
  }
  const tamanho = partes.reduce((n, p) => n + p.length, 0);
  const buffer = new ArrayBuffer(44 + tamanho * 2), view = new DataView(buffer);
  const texto = (i, t) => [...t].forEach((c, n) => view.setUint8(i + n, c.charCodeAt(0)));
  texto(0, "RIFF"); view.setUint32(4, 36 + tamanho * 2, true); texto(8, "WAVE"); texto(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  texto(36, "data"); view.setUint32(40, tamanho * 2, true);
  let offset = 44;
  for (const p of partes) for (const s of p) { const v = Math.max(-1, Math.min(1, s)); view.setInt16(offset, Math.round(v * (v < 0 ? 32768 : 32767)), true); offset += 2; }
  return new Blob([buffer], { type: "audio/wav" });
}

export async function iniciarGravacao() {
  if (!navigator.mediaDevices?.getUserMedia || !globalThis.AudioContext) throw Error("Seu navegador não permite gravar áudio aqui. Abra o Estúdio em HTTPS e permita o microfone.");
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  let contexto, fonte, node, encerrado = false;
  const partes = [];
  try {
    contexto = new AudioContext({ sampleRate: 16000 });
    const codigo = `class CapturaPCM extends AudioWorkletProcessor { process(inputs) { const p=inputs[0]?.[0]; if(p) this.port.postMessage(new Float32Array(p)); return true; } } registerProcessor('captura-pcm',CapturaPCM);`;
    const u = URL.createObjectURL(new Blob([codigo], { type: "text/javascript" }));
    try { await contexto.audioWorklet.addModule(u); } finally { URL.revokeObjectURL(u); }
    node = new AudioWorkletNode(contexto, "captura-pcm");
    node.port.onmessage = (ev) => { if (!encerrado) partes.push(ev.data); };
    fonte = contexto.createMediaStreamSource(stream); fonte.connect(node); node.connect(contexto.destination);
    await contexto.resume();
  } catch (e) { stream.getTracks().forEach((t) => t.stop()); await contexto?.close(); throw e; }
  return {
    async parar() {
      if (encerrado) return null;
      encerrado = true; fonte.disconnect(); node.disconnect(); stream.getTracks().forEach((t) => t.stop());
      const rate = contexto.sampleRate; await contexto.close();
      if (!partes.length) throw Error("Nenhum som foi gravado. Confira o microfone e tente novamente.");
      return codificarWav(partes, rate);
    },
  };
}
