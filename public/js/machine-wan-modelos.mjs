// Catálogo da Wan 3.0 no fal (usado pela tela e pelo servidor). Preços em US$ por segundo gerado, conferidos em 30/11/2026.
const PADRAO = { "480p": 0.05, "720p": 0.10, "1080p": 0.20 };
export const WAN_MODOS = {
  referencia: { nome: "Vídeo de referência", ajuda: "Envie seu vídeo e a foto do modelo e diga o que fazer.", endpoint: "alibaba/wan-3.0/reference-to-video", precos: PADRAO },
  imagem: { nome: "Foto para vídeo", ajuda: "Anima uma foto; a última foto é opcional.", endpoint: "alibaba/wan-3.0/image-to-video", precos: PADRAO, quadros: true },
  prime: { nome: "Foto para vídeo Prime", ajuda: "Versão Prime da foto para vídeo, mais cara.", endpoint: "alibaba/wan-3.0-prime/image-to-video", precos: { "480p": 0.068, "720p": 0.14, "1080p": 0.28 }, quadros: true },
  texto: { nome: "Só texto", ajuda: "Cria o vídeo a partir da descrição.", endpoint: "alibaba/wan-3.0/text-to-video", precos: PADRAO },
};
export const WAN_RESOLUCOES = ["480p", "720p", "1080p"];
export const WAN_PROPORCOES = ["adaptive", "9:16", "16:9", "1:1", "4:3", "3:4"];

// Estimativa em US$; no modo referência o fal cobra também os segundos do vídeo enviado.
export function estimativaWan(modo, resolucao, duracao, segundosReferencia = 0) {
  const preco = WAN_MODOS[modo]?.precos[resolucao];
  if (!preco || duracao === "auto") return null;
  return preco * (Number(duracao) + (modo === "referencia" ? segundosReferencia : 0));
}
