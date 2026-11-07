export async function medirArquivoBrowser(file, url) {
  return new Promise((resolve) => {
    const video = file.type.startsWith("video/");
    const el = document.createElement(video ? "video" : "img");
    const fim = (dados) => { clearTimeout(timer); el.removeAttribute("src"); if (video) el.load(); resolve(dados); };
    const timer = setTimeout(() => fim({}), 10_000);
    el.onerror = () => fim({});
    if (video) { el.preload = "metadata"; el.onloadedmetadata = () => fim({ w: el.videoWidth, h: el.videoHeight, dur: Number.isFinite(el.duration) ? el.duration : undefined }); }
    else el.onload = () => fim({ w: el.naturalWidth, h: el.naturalHeight });
    el.src = url;
  });
}
export async function uploadDireto(item, api) {
  const f = item.arquivo;
  const medidas = await medirArquivoBrowser(f, item.urlLocal);
  const { uploadUrl, publicUrl } = await api("publicacao-upload", { metodo: "POST", corpo: { nome: item.nome, tipo: f.type, bytes: f.size } });
  const r = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": f.type }, body: f, credentials: "omit", signal: AbortSignal.timeout(15 * 60_000) });
  if (!r.ok) throw Error("O upload não terminou. Confira sua conexão e tente novamente.");
  return { url: publicUrl, tipo: item.tipoMidia === "video" ? "video" : "image", bytes: f.size, ...medidas };
}
