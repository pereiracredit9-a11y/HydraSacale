(() => {
  const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
  const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
  const MAX_BUTTON_TEXT = 30;
  const TARGET_RATIO = 9 / 16;

  function validar(draft = {}) {
    const errors = [];
    // Story sem link: a conta ainda não tem o sticker de link do Instagram.
    const semLink = draft.semLink === true;
    const video = draft.mimeType === "video/mp4";
    if (!video && draft.mimeType !== "image/jpeg") errors.push("Selecione uma imagem JPEG ou vídeo MP4.");
    if (!Number.isFinite(draft.size) || draft.size <= 0) errors.push("Selecione uma imagem válida.");
    else if (draft.size > (video ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES)) errors.push(video ? "O vídeo deve ter no máximo 30 MB." : "A imagem deve ter no máximo 10 MB.");

    const ratio = Number(draft.width) / Number(draft.height);
    if (!Number.isFinite(ratio) || Math.abs(ratio - TARGET_RATIO) > 0.005) {
      errors.push("A mídia precisa estar na proporção 9:16.");
    }
    if(video && (!Number.isFinite(draft.duration) || draft.duration <= 0 || draft.duration > 60)) errors.push("O vídeo deve ter até 60 segundos.");

    if (!semLink) {
      let link;
      try {
        link = new URL(String(draft.link || "").trim());
      } catch {
        link = null;
      }
      if (!link || link.protocol !== "https:" || !link.hostname || link.username || link.password) {
        errors.push("O link do sticker precisa começar com https://.");
      }

      const buttonText = String(draft.buttonText || "").trim();
      if (!buttonText) errors.push("Informe o texto do sticker.");
      else if (buttonText.length > MAX_BUTTON_TEXT) errors.push("O texto do sticker deve ter até 30 caracteres.");
    }
    if(draft.mention&&!/^[a-z0-9._]{1,30}$/i.test(String(draft.mention.username||'').trim().replace(/^@/,'')))errors.push('Informe somente o @usuário da menção, com até 30 caracteres.');

    return { ok: errors.length === 0, errors };
  }

  globalThis.EstudioStoryDraft = { validar, MAX_IMAGE_BYTES, MAX_BUTTON_TEXT };
})();
