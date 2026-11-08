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
export async function uploadDireto(item, api) {
  const f = item.arquivo;
  const tipo = tipoArquivo(f);
  if (!["image/jpeg", "image/png", "video/mp4", "video/quicktime"].includes(tipo)) throw Error("Formato não aceito. Escolha uma foto JPG/PNG ou um vídeo MP4/MOV. Para fotos HEIC do iPhone, exporte uma cópia em JPG.");
  const medidas = await medirArquivoBrowser(f, item.urlLocal);
  const { uploadUrl, publicUrl } = await api("publicacao-upload", { metodo: "POST", corpo: { nome: item.nome, tipo, bytes: f.size } });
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
  return { url: publicUrl, tipo: tipo.startsWith("video/") ? "video" : "image", bytes: f.size, ...medidas };
}
