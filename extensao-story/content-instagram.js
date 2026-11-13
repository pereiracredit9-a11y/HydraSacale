(() => {
  const VERSAO = "2.1.0", BUILD = "session-transport-1";
  if (globalThis.__ESTUDIO_INSTAGRAM__?.build === BUILD) return;
  const estado = globalThis.__ESTUDIO_INSTAGRAM__ = { versao: VERSAO, build: BUILD, draftId: null, ocupado: false, enviado: false };
  function visible(e) {
    if (!e) return false;
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
  }
  function usuarioAtual() {
    const nomes = [...document.querySelectorAll('a[href]')].flatMap(a => {
      if (!visible(a)) return [];
      const match = new URL(a.href, location.origin).pathname.match(/^\/([a-z0-9._]+)\/?$/i);
      if (!match || /^(explore|reels|direct|accounts|stories|p|reel)$/i.test(match[1])) return [];
      const labels = [a.getAttribute("aria-label"), ...[...a.querySelectorAll("img[alt]")].map(i => i.alt)].filter(Boolean);
      const rect = a.getBoundingClientRect();
      const ownPicture = labels.some(label => /^(foto do perfil de|profile picture of)\s+/i.test(label) && label.replace(/^(foto do perfil de|profile picture of)\s+/i, "").trim().toLowerCase() === match[1].toLowerCase());
      return (ownPicture && rect.left < 260 && rect.width < 260 || labels.some(label => /^(perfil|profile)$/i.test(label.trim()))) ? [match[1].toLowerCase()] : [];
    });
    const unique = [...new Set(nomes)]; return unique.length === 1 ? unique[0] : null;
  }
  function sessionLooksActive() {
    return !location.pathname.includes("/accounts/login") && !document.querySelector('input[name="username"], input[name="password"]') &&
      !/security checkpoint|challenge_required|confirme sua identidade|verifique sua conta/i.test(document.body?.innerText || "") &&
      !!document.querySelector('nav, [role="navigation"], a[href="/direct/inbox/"]');
  }
  function progresso(text, error = false) {
    let box = document.getElementById("estudio-story-progresso");
    if (!box) {
      box = document.createElement("div"); box.id = "estudio-story-progresso"; box.setAttribute("role", "status");
      box.style.cssText = "position:fixed;right:20px;bottom:20px;z-index:2147483647;max-width:360px;padding:18px;border-radius:16px;background:#101527;color:white;font:14px/1.5 system-ui;border:1px solid #7085ff";
      const title = document.createElement("strong"); title.textContent = "Seu Estúdio · Story com link";
      const p = document.createElement("p"), close = document.createElement("button"); close.textContent = "Fechar aviso"; close.onclick = () => box.remove();
      close.style.cssText = "color:white;background:transparent;border:1px solid #888;border-radius:8px;padding:6px 10px";
      box.append(title, p, close); document.body.append(box);
    }
    box.querySelector("p").textContent = text; box.style.borderColor = error ? "#ff7373" : "#7085ff";
  }
  const number = (v, fallback, min, max) => Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Number(v))) : fallback;
  const color = (v, fallback) => /^#[0-9a-f]{6}$/i.test(v || "") ? v : fallback;
  async function compose(draft) {
    if (!/^data:image\/jpeg;base64,/.test(draft?.imageDataUrl || "")) throw Error("Selecione uma imagem JPEG.");
    const blob = await (await fetch(draft.imageDataUrl)).blob(), bitmap = await createImageBitmap(blob);
    const valid = EstudioStoryDraft.validar({ mimeType: blob.type, size: blob.size, width: bitmap.width, height: bitmap.height, link: draft.link, buttonText: draft.buttonText });
    if (!valid.ok) { bitmap.close(); throw Error(valid.errors.join(" ")); }
    const canvas = document.createElement("canvas"); canvas.width = 1080; canvas.height = 1920;
    const ctx = canvas.getContext("2d"); ctx.drawImage(bitmap, 0, 0, 1080, 1920); bitmap.close();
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
    return { imageDataUrl: canvas.toDataURL("image/jpeg", .92), geometry: { x: x / 1080, y: y / 1920, width: width / 1080, height: height / 1920 } };
  }
  function showPreview(draft, imageDataUrl, username) {
    document.getElementById("estudio-story-preview")?.remove();
    const host = document.createElement("div"); host.id = "estudio-story-preview"; host.style.cssText = "position:fixed;inset:0;z-index:2147483646";
    const shadow = host.attachShadow({ mode: "closed" });
    const css = document.createElement("style"); css.textContent = ":host{color:white;font:16px system-ui}.backdrop{position:absolute;inset:0;background:#060910ed;display:flex;align-items:center;justify-content:center;padding:20px}.panel{display:flex;gap:30px;max-height:90vh;max-width:900px;background:#101527;border:1px solid #52629b;border-radius:20px;padding:24px;box-sizing:border-box;overflow:auto}img{width:auto;max-width:48vw;max-height:78vh;border-radius:12px;object-fit:contain}.details{max-width:360px}p{line-height:1.6;overflow-wrap:anywhere}a{color:#8ab4ff}button{padding:12px 18px;background:#246bfe;color:white;border:0;border-radius:9px;cursor:pointer}h1{font-size:24px}.badge{color:#6ee7a5}@media(max-width:650px){.panel{flex-direction:column}img{max-width:100%;max-height:45vh}}";
    const backdrop = document.createElement("div"); backdrop.className = "backdrop";
    const panel = document.createElement("section"); panel.className = "panel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-label", "Revisar Story preparado pelo Companion");
    const image = document.createElement("img"); image.src = imageDataUrl; image.alt = "Story preparado com a posição, cor e texto escolhidos";
    const details = document.createElement("div"); details.className = "details";
    const add = (tag, text, className) => { const el = document.createElement(tag); el.textContent = text; if (className) el.className = className; details.append(el); return el; };
    add("h1", "Story preparado no Chrome"); add("p", "Conta: @" + username); add("p", "Imagem recebida pelo Instagram · Link validado", "badge");
    const link = add("a", draft.link); link.href = draft.link; link.target = "_blank"; link.rel = "noopener noreferrer";
    add("p", "Texto do botão: " + draft.buttonText);
    add("p", "Confira a prévia. Volte ao Seu Estúdio, escolha Publicar agora ou Agendar e confirme. Nenhum Story foi publicado ainda.");
    const close = add("button", "Fechar prévia"); close.onclick = () => host.remove();
    panel.append(image, details); backdrop.append(panel); shadow.append(css, backdrop); document.body.append(host); close.focus();
  }
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if(msg.tipo === "ESTUDIO_STORY_AGENDADO") {
      estado.enviado = true; document.getElementById("estudio-story-preview")?.remove();
      progresso("Story agendado para " + new Date(msg.when).toLocaleString("pt-BR") + ". Acompanhe no Seu Estúdio.");
      sendResponse({ok:true}); return false;
    }
    if (msg.tipo === "ESTUDIO_CHECK_INSTAGRAM_SESSION") {
      sendResponse({ ok: true, versao: VERSAO, username: usuarioAtual(), editorAberto: !!document.getElementById("estudio-story-preview"), instagramTab: true, sessionLooksActive: sessionLooksActive(), storyTransport: true }); return false;
    }
    if (msg.tipo === "ESTUDIO_PREPARAR_STORY_COM_LINK") {
      if (estado.ocupado) { sendResponse({ ok: false, note: "Já existe uma preparação em andamento." }); return false; }
      estado.ocupado = true;
      (async () => {
        if (!sessionLooksActive()) throw Error("Entre no Instagram antes de preparar o Story.");
        progresso("Preparando a imagem e validando o link no Instagram…");
        const composed = await compose(msg.draft);
        const result = await chrome.runtime.sendMessage({ tipo: "ESTUDIO_TRANSPORT_PREPARE", draftId: msg.draftId, draft: { ...msg.draft, ...composed } });
        if (!result?.ok) throw Error(result?.note || "O Instagram não confirmou a preparação.");
        estado.draftId = msg.draftId; estado.enviado = false; showPreview(msg.draft, composed.imageDataUrl, result.username);
        progresso("Prévia pronta. Revise o Story e confirme a publicação no Seu Estúdio.");
        return { ...result, ajustes: { posicao: true, cor: true, tamanho: true }, ajustesManuais: false, note: "Imagem recebida e link validado pelo Instagram. Confira a prévia no Chrome e confirme a publicação no Estúdio." };
      })().then(sendResponse, error => { progresso(error.message, true); sendResponse({ ok: false, published: false, note: error.message }); }).finally(() => { estado.ocupado = false; }); return true;
    }
    if (msg.tipo === "ESTUDIO_PUBLICAR_STORY") {
      if (estado.ocupado || !estado.draftId || estado.draftId !== msg.draftId || estado.enviado) {
        sendResponse({ ok: false, published: false, note: "Abra e confira a prévia do Story antes de publicar." }); return false;
      }
      estado.enviado = true; estado.ocupado = true; progresso("Enviando o Story confirmado…");
      chrome.runtime.sendMessage({ tipo: "ESTUDIO_TRANSPORT_PUBLISH", draftId: msg.draftId }).then(result => {
        progresso(result?.note || "O Instagram não confirmou o envio.", !result?.published);
        if (result?.published) document.getElementById("estudio-story-preview")?.remove(); sendResponse(result);
      }, () => sendResponse({ ok: false, published: false, uncertain: true, note: "A comunicação caiu durante o envio. Confira o perfil antes de repetir." })).finally(() => { estado.ocupado = false; }); return true;
    }
    return false;
  });
})();
