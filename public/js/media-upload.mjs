import {prepararMetadadosVideo,opcoesMetadados} from "./video-metadata-options.mjs";
export function tipoArquivo(file) {
  const tipo = String(file.type || "").toLowerCase().split(";")[0].trim();
  const aliases = { "image/jpg": "image/jpeg", "image/pjpeg": "image/jpeg", "video/x-m4v": "video/mp4" };
  if (tipo && tipo !== "application/octet-stream") return aliases[tipo] || tipo;
  const extensao = String(file.name || "").split(".").pop().toLowerCase();
  return { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime" }[extensao] || "";
}

export async function medirArquivoBrowser(file, url) {
  return new Promise((resolve) => {
    const video = tipoArquivo(file).startsWith("video/");
    const el = document.createElement(video ? "video" : "img");
    let terminou = false;
    const fim = (dados) => {
      if (terminou) return;
      terminou = true;
      clearTimeout(timer);
      el.onerror = el.onload = el.onloadedmetadata = null;
      el.removeAttribute("src");
      if (video) el.load();
      resolve(dados);
    };
    const timer = setTimeout(() => fim({}), 10_000);
    el.onerror = () => fim({});
    if (video) { el.preload = "metadata"; el.muted = true; el.playsInline = true; el.onloadedmetadata = () => fim({ w: el.videoWidth, h: el.videoHeight, dur: Number.isFinite(el.duration) ? el.duration : undefined }); }
    else el.onload = () => fim({ w: el.naturalWidth, h: el.naturalHeight });
    el.src = url;
  });
}
export function enquadramentoFeed(w, h) {
  if (!w || !h || (w / h >= .8 && w / h <= 1.91)) return null;
  const largura = Math.min(1080, w / h < .8 ? Math.round(h * .8) : w);
  const altura = w / h < .8 ? Math.floor(largura / .8) : Math.ceil(largura / 1.91); // arredonda para dentro do limite (4:5 a 1,91:1)
  const escala = Math.min(largura / w, altura / h);
  return { largura, altura, w: Math.round(w * escala), h: Math.round(h * escala) };
}

export async function adequarFotoFeed(item) {
  if (!tipoArquivo(item.arquivo).startsWith("image/") || item.adequadaFeed) return;
  const img = new Image();
  img.src = item.urlLocal;
  await img.decode();
  const quadro = enquadramentoFeed(img.naturalWidth, img.naturalHeight);
  if (quadro) {
    const canvas = document.createElement("canvas");
    canvas.width = quadro.largura; canvas.height = quadro.altura;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#0a1020";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, (canvas.width - quadro.w) / 2, (canvas.height - quadro.h) / 2, quadro.w, quadro.h);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .94));
    if (!blob) throw Error("Não foi possível preparar esta foto. Tente selecionar o arquivo novamente.");
    const nome = item.nome.replace(/\.[^.]+$/, "") + ".jpg";
    const anterior = item.urlLocal;
    item.arquivo = new File([blob], nome, { type: "image/jpeg" });
    item.nome = nome;
    item.urlLocal = URL.createObjectURL(item.arquivo);
    item.ajusteFeed = "Foto ajustada com margens, sem cortar, para o feed.";
    if (anterior.startsWith("blob:")) URL.revokeObjectURL(anterior);
  }
  item.adequadaFeed = true;
}

// Prepara o arquivo no navegador (metadados do vídeo, formato, medidas e JPEG para o Instagram oficial).
export async function prepararArquivoEnvio(item, linha, progresso = () => {}, videoPronto = null) {
  let f = item.arquivo;
  let tipo = tipoArquivo(f); // o tipo vem do arquivo original (MOV continua MOV depois de limpar os metadados)
  if(tipo.startsWith("video/")){progresso(0);f=videoPronto||await prepararMetadadosVideo(f,item.metadados);item.metadadosLimpos=item.metadados?.limpar!==false;}
  if (!["image/jpeg", "image/png", "video/mp4", "video/quicktime"].includes(tipo)) throw Error("Formato não aceito. Escolha uma foto JPG/PNG ou um vídeo MP4/MOV. Para fotos HEIC do iPhone, exporte uma cópia em JPG.");
  let medidas = await medirArquivoBrowser(f, item.urlLocal);
  if (linha === 'instagram' && tipo.startsWith('image/')) {
    const image = new Image(); image.src = item.urlLocal; await image.decode();
    const scale = Math.min(1, 1440 / image.naturalWidth, 4096 / image.naturalHeight);
    const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d'); context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .95));
    if (!blob) throw Error('Não foi possível converter esta imagem para o Instagram.');
    item.nome = item.nome.replace(/\.[^.]+$/, '') + '.jpg';
    f = new File([blob], item.nome, { type: 'image/jpeg' }); tipo = 'image/jpeg';
    medidas = { w: canvas.width, h: canvas.height };
  }
  return { f, tipo, medidas };
}
export function descreverEnvio(item, { f, tipo, medidas }) {
  return { tipo: tipo.startsWith("video/") ? "video" : "image", bytes: f.size,metadadosLimpos:tipo.startsWith("video/") && item.metadados?.limpar!==false, ...(tipo.startsWith("video/")?{metadados:opcoesMetadados(item.metadados)}:{}), ...medidas };
}
// PUT do arquivo no endereço assinado. XHR exposes real byte progress on Safari as well as desktop browsers.
export async function enviarParaEndereco(uploadUrl, f, tipo, progresso = () => {}) {
  if (typeof XMLHttpRequest !== "undefined") {
    await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", uploadUrl);
      xhr.setRequestHeader("Content-Type", tipo);
      xhr.timeout = 15 * 60_000;
      xhr.upload.onprogress = e => { if (e.lengthComputable) progresso(Math.round(e.loaded / e.total * 100)); };
      xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(Error(`O armazenamento recusou o upload (HTTP ${xhr.status}).`));
      xhr.onerror = () => reject(Error("A conexão caiu durante o upload. Mantenha o Estúdio aberto e tente novamente."));
      xhr.ontimeout = () => reject(Error("O upload demorou demais. Tente novamente em uma conexão mais rápida."));
      xhr.onabort = () => reject(Error("O upload foi interrompido."));
      xhr.send(f);
    });
    return;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15 * 60_000);
  try {
    const r = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": tipo }, body: f, credentials: "omit", signal: controller.signal });
    if (!r.ok) throw Error(`O armazenamento recusou o upload (HTTP ${r.status}). Tente enviar novamente.`);
  } catch (e) {
    if (e.name === "AbortError") throw Error("O upload demorou demais. Mantenha o Estúdio aberto e tente em uma conexão mais rápida.");
    if (e instanceof TypeError) throw Error("A conexão caiu durante o upload. Mantenha o Estúdio aberto no celular e tente novamente.");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function uploadDireto(item, api, progresso = () => {}) {
  let f = item.arquivo;
  let tipo = tipoArquivo(f);
  if(tipo.startsWith("video/")){progresso(0);f=await prepararMetadadosVideo(f,item.metadados);item.metadadosLimpos=item.metadados?.limpar!==false;}
  if (!["image/jpeg", "image/png", "video/mp4", "video/quicktime"].includes(tipo)) throw Error("Formato não aceito. Escolha uma foto JPG/PNG ou um vídeo MP4/MOV. Para fotos HEIC do iPhone, exporte uma cópia em JPG.");
  const { uploadUrl, mediaPath, publicUrl: initialUrl, provider } = await api("publicacao-upload", { metodo: "POST", corpo: { nome: item.nome, tipo, bytes: f.size,metadadosLimpos:tipo.startsWith("video/") && item.metadados?.limpar!==false } });
  // O vídeo já teve os metadados preparados acima; a conversão para JPEG depende da linha devolvida pelo servidor.
  const pronto = await prepararArquivoEnvio(item, provider, () => {}, tipo.startsWith("video/") ? f : null);
  await enviarParaEndereco(uploadUrl, pronto.f, pronto.tipo, progresso);
  const publicUrl = provider === 'instagram' && mediaPath ? (await api('publicacao-upload-confirmar', { metodo: 'POST', corpo: { path: mediaPath } })).publicUrl : initialUrl;
  return { url: publicUrl, ...descreverEnvio(item, pronto) };
}
