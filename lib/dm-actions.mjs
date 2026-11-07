export const LIMITE_AUDIO = 25 * 1024 * 1024;
export function idMensagemValido(id) {
  return typeof id === "string" && id.length <= 2048 && /^[A-Za-z0-9_+/:=.-]+$/.test(id) && /[A-Za-z0-9]/.test(id) && !id.split("/").some((p) => p === "." || p === "..");
}
export function validarWav(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 46 || bytes.length > LIMITE_AUDIO || bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WAVE") throw Object.assign(new Error("Áudio inválido. Grave novamente em WAV (até 25 MB)."), { status: 400 });
  let formato = false, dados = false;
  for (let i = 12; i + 8 <= bytes.length;) {
    const tipo = bytes.toString("ascii", i, i + 4), n = bytes.readUInt32LE(i + 4);
    if (i + 8 + n > bytes.length) throw Object.assign(new Error("O áudio chegou incompleto. Grave novamente."), { status: 400 });
    if (tipo === "fmt " && n >= 16) formato = bytes.readUInt16LE(i + 8) === 1 && [1, 2].includes(bytes.readUInt16LE(i + 10)) && bytes.readUInt16LE(i + 22) === 16;
    if (tipo === "data") dados = n > 0;
    i += 8 + n + (n % 2);
  }
  if (!formato || !dados) throw Object.assign(new Error("Use uma gravação WAV PCM de 16 bits."), { status: 400 });
}
export function textoResposta(texto, respostaA) {
  const t = String(texto || "").trim();
  if (!respostaA) return t;
  const original = String(respostaA.texto || "Mensagem").replace(/[\r\n]+/g, " ").slice(0, 160);
  return `↪ ${original}\n\n${t}`.trim();
}
