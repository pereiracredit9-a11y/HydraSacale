// Montagem da mídia do Story (sticker de link + menção) fora da aba do Instagram.
// Mesma lógica do content-instagram.js, para rodar em página/offscreen da extensão.
(() => {
  const number = (v, fallback, min, max) => Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Number(v))) : fallback;
  const color = (v, fallback) => /^#[0-9a-f]{6}$/i.test(v || "") ? v : fallback;

  async function capaDoVideo(dataUrl) {
    const url = URL.createObjectURL(await (await fetch(dataUrl)).blob()), video = document.createElement("video");
    try {
      video.muted = true; video.playsInline = true; video.preload = "auto"; video.src = url;
      await new Promise((ok, no) => {
        const t = setTimeout(() => no(Error("Não foi possível ler o vídeo para gerar a capa. Use um MP4 (H.264).")), 15000);
        video.onloadeddata = () => { video.currentTime = Math.min(0.2, (video.duration || 1) / 2); };
        video.onseeked = () => { clearTimeout(t); ok(); };
        video.onerror = () => { clearTimeout(t); no(Error("Não foi possível ler o vídeo para gerar a capa. Use um MP4 (H.264).")); };
      });
      const canvas = document.createElement("canvas"); canvas.width = 1080; canvas.height = 1920;
      const ctx = canvas.getContext("2d"), vw = video.videoWidth || 1080, vh = video.videoHeight || 1920, k = Math.max(1080 / vw, 1920 / vh);
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, 1080, 1920);
      ctx.drawImage(video, (1080 - vw * k) / 2, (1920 - vh * k) / 2, vw * k, vh * k);
      return canvas.toDataURL("image/jpeg", 0.9);
    } finally { video.removeAttribute("src"); video.load(); URL.revokeObjectURL(url); }
  }

  async function compose(draft) {
    const semLink = draft?.semLink === true;
    if (draft?.mediaType === "video/mp4") {
      const valid = EstudioStoryDraft.validar({ mimeType: "video/mp4", size: Math.floor((draft.imageDataUrl?.length || 0) * .75), width: draft.width, height: draft.height, duration: draft.duration, ...(semLink ? { semLink: true } : { link: draft.link, buttonText: draft.buttonText }), mention: draft.mention });
      if (!valid.ok) throw Error(valid.errors.join(" "));
      const mentionData = draft.mention ? { username: String(draft.mention.username).replace(/^@/, "").toLowerCase(), x: number(draft.mention.x, 50, 5, 95) / 100, y: number(draft.mention.y, 45, 5, 95) / 100, width: .3, height: .052 } : null;
      const capa = await capaDoVideo(draft.imageDataUrl);
      if (semLink) return { imageDataUrl: draft.imageDataUrl, mediaType: "video/mp4", width: draft.width, height: draft.height, duration: draft.duration, coverDataUrl: capa, geometry: null, mention: mentionData };
      const style = draft.style || {}, scale = number(style.scale, 100, 70, 160) / 100, c = document.createElement("canvas").getContext("2d"); c.font = `700 ${44 * scale}px system-ui`;
      const width = Math.min(980, c.measureText(draft.buttonText.trim()).width + 150 * scale), height = 136 * scale, x = Math.max(width / 2, Math.min(1080 - width / 2, number(style.x, 50, 0, 100) * 10.8)), y = Math.max(height / 2, Math.min(1920 - height / 2, number(style.y, 70, 0, 100) * 19.2));
      return { imageDataUrl: draft.imageDataUrl, mediaType: "video/mp4", width: draft.width, height: draft.height, duration: draft.duration, coverDataUrl: capa, geometry: { x: x / 1080, y: y / 1920, width: width / 1080, height: height / 1920 }, mention: mentionData };
    }
    if (!/^data:image\/jpeg;base64,/.test(draft?.imageDataUrl || "")) throw Error("Selecione uma imagem JPEG.");
    const blob = await (await fetch(draft.imageDataUrl)).blob(), bitmap = await createImageBitmap(blob);
    const valid = EstudioStoryDraft.validar({ mimeType: blob.type, size: blob.size, width: bitmap.width, height: bitmap.height, ...(semLink ? { semLink: true } : { link: draft.link, buttonText: draft.buttonText }), mention: draft.mention });
    if (!valid.ok) { bitmap.close(); throw Error(valid.errors.join(" ")); }
    const canvas = document.createElement("canvas"); canvas.width = 1080; canvas.height = 1920;
    const ctx = canvas.getContext("2d"); ctx.drawImage(bitmap, 0, 0, 1080, 1920); bitmap.close();
    let geometry = null;
    if (!semLink) {
      const style = draft.style || {}, scale = number(style.scale, 100, 70, 160) / 100, height = 136 * scale;
      ctx.font = `700 ${44 * scale}px system-ui`;
      const width = Math.min(980, ctx.measureText(draft.buttonText.trim()).width + 150 * scale);
      const x = Math.max(width / 2, Math.min(1080 - width / 2, number(style.x, 50, 0, 100) * 10.8));
      const y = Math.max(height / 2, Math.min(1920 - height / 2, number(style.y, 70, 0, 100) * 19.2));
      const background = color(style.cor, "#ffffff"), rgb = background.slice(1).match(/../g).map(v => parseInt(v, 16));
      const foreground = color(style.corTexto, rgb[0] * .299 + rgb[1] * .587 + rgb[2] * .114 > 160 ? "#111827" : "#ffffff");
      ctx.fillStyle = background; ctx.beginPath(); ctx.roundRect(x - width / 2, y - height / 2, width, height, height / 2); ctx.fill();
      ctx.fillStyle = foreground; ctx.textBaseline = "middle"; ctx.textAlign = "left";
      ctx.fillText("↗", x - width / 2 + 35 * scale, y); ctx.fillText(draft.buttonText.trim(), x - width / 2 + 100 * scale, y, Math.max(1, width - 130 * scale));
      geometry = { x: x / 1080, y: y / 1920, width: width / 1080, height: height / 1920 };
    }
    let mention = null;
    if (draft.mention) {
      const username = String(draft.mention.username).trim().replace(/^@/, "").toLowerCase(); ctx.font = "700 42px system-ui";
      const mw = Math.min(980, ctx.measureText("@" + username).width + 80), mh = 100;
      const mx = Math.max(mw / 2, Math.min(1080 - mw / 2, number(draft.mention.x, 50, 0, 100) * 10.8)), my = Math.max(mh / 2, Math.min(1920 - mh / 2, number(draft.mention.y, 45, 0, 100) * 19.2));
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.roundRect(mx - mw / 2, my - mh / 2, mw, mh, 22); ctx.fill(); ctx.fillStyle = "#111827"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("@" + username, mx, my, mw - 50);
      mention = { username, x: mx / 1080, y: my / 1920, width: mw / 1080, height: mh / 1920 };
    }
    return { imageDataUrl: canvas.toDataURL("image/jpeg", .92), geometry, mention };
  }

  globalThis.EstudioStoryComposer = { compose };
})();
