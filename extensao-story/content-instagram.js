(() => {
  const VERSAO = "1.1.5", BUILD = "session-transport-250-runner";
  if (globalThis.__ESTUDIO_INSTAGRAM__?.build === BUILD && globalThis.__ESTUDIO_INSTAGRAM__?.versao === VERSAO) return;
  const estado = globalThis.__ESTUDIO_INSTAGRAM__ = { versao: VERSAO, build: BUILD, draftId: null, ocupado: false, enviado: false };
  function visible(e) {
    if (!e) return false;
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
  }
  function usuarioAtual() {
    if(globalThis.EstudioInstagramIdentity)return EstudioInstagramIdentity.usuario(document,location,getComputedStyle);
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
    return !location.pathname.includes("/accounts/login") && !document.querySelector('input[name="username"], input[name="password"], a[href*="/accounts/emailsignup"]') &&
      !/(^|\n)\s*(Entrar no Instagram|Usar outro perfil|Criar nova conta|Log into Instagram|Switch profiles|Create new account)\s*(\n|$)/i.test(document.body?.innerText || "") &&
      !/security checkpoint|challenge_required|confirme sua identidade|verifique sua conta/i.test(document.body?.innerText || "") &&
      !!document.querySelector('nav, [role="navigation"], a[href="/direct/inbox/"]');
  }
  function progresso(text, error = false) {
    if (!error && text.startsWith("Prévia pronta.") && document.getElementById("estudio-story-preview")) { document.getElementById("estudio-story-progresso")?.remove(); return; }
    let box = document.getElementById("estudio-story-progresso");
    if (!box) {
      box = document.createElement("div"); box.id = "estudio-story-progresso"; box.setAttribute("role", "status");
      box.style.cssText = "position:fixed;right:20px;bottom:20px;z-index:2147483647;width:320px;max-width:calc(100vw - 40px);padding:18px 20px;border-radius:18px;background:#111725;color:#edf0f8;font:13px/1.6 system-ui;border:1px solid #ffffff20;box-shadow:0 16px 50px #0005;box-sizing:border-box";
      const title = document.createElement("strong"); title.textContent = "Hydra Scale · Story com link";
      const p = document.createElement("p"), close = document.createElement("button"); close.textContent = "Fechar aviso"; close.onclick = () => box.remove();
      close.style.cssText = "color:white;background:transparent;border:1px solid #888;border-radius:8px;padding:6px 10px";
      box.append(title, p, close); document.body.append(box);
    }
    box.querySelector("p").textContent = text; box.style.borderColor = error ? "#ff7373" : "#7085ff";
  }
  const number = (v, fallback, min, max) => Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Number(v))) : fallback;
  const color = (v, fallback) => /^#[0-9a-f]{6}$/i.test(v || "") ? v : fallback;
  // Capa JPEG 1080x1920 do vídeo: o Instagram só mostra um Story de vídeo quando recebe também a capa com o mesmo upload_id.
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
    if(draft?.mediaType==='video/mp4'){
      const valid=EstudioStoryDraft.validar({mimeType:'video/mp4',size:Math.floor((draft.imageDataUrl?.length||0)*.75),width:draft.width,height:draft.height,duration:draft.duration,...(semLink?{semLink:true}:{link:draft.link,buttonText:draft.buttonText}),mention:draft.mention});
      if(!valid.ok)throw Error(valid.errors.join(' '));
      const mention=draft.mention?{username:String(draft.mention.username).replace(/^@/,'').toLowerCase(),x:number(draft.mention.x,50,5,95)/100,y:number(draft.mention.y,45,5,95)/100,width:.3,height:.052}:null;
      const capa=await capaDoVideo(draft.imageDataUrl);
      if(semLink)return {imageDataUrl:draft.imageDataUrl,mediaType:'video/mp4',width:draft.width,height:draft.height,duration:draft.duration,coverDataUrl:capa,geometry:null,mention};
      const style=draft.style||{},scale=number(style.scale,100,70,160)/100,c=document.createElement('canvas').getContext('2d');c.font=`700 ${44*scale}px system-ui`;
      const width=Math.min(980,c.measureText(draft.buttonText.trim()).width+150*scale),height=136*scale,x=Math.max(width/2,Math.min(1080-width/2,number(style.x,50,0,100)*10.8)),y=Math.max(height/2,Math.min(1920-height/2,number(style.y,70,0,100)*19.2));
      return {imageDataUrl:draft.imageDataUrl,mediaType:'video/mp4',width:draft.width,height:draft.height,duration:draft.duration,coverDataUrl:capa,geometry:{x:x/1080,y:y/1920,width:width/1080,height:height/1920},mention};
    }
    if (!/^data:image\/jpeg;base64,/.test(draft?.imageDataUrl || "")) throw Error("Selecione uma imagem JPEG.");
    const blob = await (await fetch(draft.imageDataUrl)).blob(), bitmap = await createImageBitmap(blob);
    const valid = EstudioStoryDraft.validar({ mimeType: blob.type, size: blob.size, width: bitmap.width, height: bitmap.height, ...(semLink ? { semLink: true } : { link: draft.link, buttonText: draft.buttonText }), mention:draft.mention });
    if (!valid.ok) { bitmap.close(); throw Error(valid.errors.join(" ")); }
    const canvas = document.createElement("canvas"); canvas.width = 1080; canvas.height = 1920;
    const ctx = canvas.getContext("2d"); ctx.drawImage(bitmap, 0, 0, 1080, 1920); bitmap.close();
    const style = draft.style || {}, scale = number(style.scale, 100, 70, 160) / 100, height = 136 * scale;
    let geometry = !semLink && draft.stickerPng === true ? draft.geometry : null;
    if (geometry) {
      // Figurinha PNG já queimada na imagem: não redesenha a pílula; o hotspot é o retângulo dela.
      geometry = { x: Number(geometry.x), y: Number(geometry.y), width: Number(geometry.width), height: Number(geometry.height) };
    } else if (!semLink) {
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
    let mention=null;
    if(draft.mention){
      const username=String(draft.mention.username).trim().replace(/^@/,'').toLowerCase();ctx.font='700 42px system-ui';
      const mw=Math.min(980,ctx.measureText('@'+username).width+80),mh=100;
      const mx=Math.max(mw/2,Math.min(1080-mw/2,number(draft.mention.x,50,0,100)*10.8)),my=Math.max(mh/2,Math.min(1920-mh/2,number(draft.mention.y,45,0,100)*19.2));
      ctx.fillStyle='#ffffff';ctx.beginPath();ctx.roundRect(mx-mw/2,my-mh/2,mw,mh,22);ctx.fill();ctx.fillStyle='#111827';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('@'+username,mx,my,mw-50);
      mention={username,x:mx/1080,y:my/1920,width:mw/1080,height:mh/1920};
    }
    return { imageDataUrl: canvas.toDataURL("image/jpeg", .92), geometry, mention };
  }
  globalThis.EstudioStoryComposer={compose};
  function showPreview(draft, imageDataUrl, username) {
    document.getElementById("estudio-story-preview")?.remove();
    document.getElementById("estudio-story-progresso")?.remove();
    const anterior = document.activeElement;
    const host = document.createElement("div"); host.id = "estudio-story-preview"; host.style.cssText = "position:fixed;inset:0;z-index:2147483646";
    const shadow = host.attachShadow({ mode: "closed" });
    const css = document.createElement("style"); css.textContent = `
      :host{color:#edf0f8;font:14px/1.6 system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;color-scheme:dark}*{box-sizing:border-box}
      .backdrop{position:absolute;inset:0;background:#04070cda;backdrop-filter:blur(12px);display:grid;place-items:center;padding:28px;overflow:auto}
      .panel{position:relative;display:grid;grid-template-columns:minmax(0,320px) minmax(0,1fr);width:min(860px,100%);max-height:calc(100dvh - 56px);border:1px solid #ffffff16;border-radius:26px;background:#111622;box-shadow:0 32px 100px #0008;overflow:auto;outline:none}
      .visual{display:flex;align-items:center;justify-content:center;min-width:0;padding:24px;background:radial-gradient(ellipse at 50% 0,#29314855,transparent 65%),#090d15;border-right:1px solid #ffffff0d}
      .visual img,.visual video{display:block;width:100%;max-height:min(72dvh,600px);aspect-ratio:9/16;object-fit:contain;border-radius:16px;background:#05080e;box-shadow:0 12px 40px #0005}
      .details{display:flex;flex-direction:column;justify-content:center;gap:22px;min-width:0;padding:38px 32px 30px}
      .eyebrow{font-size:10px;font-weight:650;letter-spacing:.16em;color:#a5b1cd;margin:0 0 8px}.details h1{font-size:28px;font-weight:650;letter-spacing:-.045em;line-height:1.16;margin:0 0 12px;padding-right:15px}
      .badge{display:inline-flex;align-items:center;gap:7px;width:fit-content;padding:5px 10px;border:1px solid #54d7a42b;border-radius:20px;color:#8fe6bc;background:#54d7a40b;font-size:11px;font-weight:550}.badge:before{content:'';width:6px;height:6px;border-radius:50%;background:#70dfab}
      .fields{display:grid;gap:17px}.field{min-width:0}.label{display:block;margin-bottom:5px;color:#8794af;font-size:9px;font-weight:600;letter-spacing:.14em;text-transform:uppercase}.value{margin:0;color:#e4e9f5;font-size:14px;font-weight:550;overflow-wrap:anywhere}
      .link{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 14px;border:1px solid #ffffff12;border-radius:12px;background:#ffffff03;color:#a9c0ff;font-size:13px;text-decoration:none;overflow-wrap:anywhere;transition:border-color .15s,background .15s}.link:hover{background:#ffffff08;border-color:#83a6ff66}.link:after{content:'↗';flex:none;font-size:18px}.link span{min-width:0}
      .note{padding:14px 15px;border:1px solid #ffffff0c;border-radius:12px;background:#ffffff03;color:#a7b1c7;font-size:12px;margin:0;line-height:1.7}.note strong{display:block;color:#d7deee;font-weight:550;margin-bottom:4px}
      .footer{display:grid;gap:10px;margin-top:auto;padding-top:4px}.footer p{color:#7f8ca6;font-size:10px;line-height:1.6;margin:0;text-align:center}
      button{font:inherit;cursor:pointer;transition:background .15s,transform .15s}button:focus-visible,a:focus-visible{outline:2px solid #94b0ff;outline-offset:4px}
      .close{width:100%;min-height:44px;border:1px solid #7190f466;border-radius:12px;background:linear-gradient(120deg,#365de0,#3152c2);color:#fff;font-weight:600;font-size:13px;box-shadow:inset 0 1px 0 #ffffff14}.close:hover{background:#4168e9;transform:translateY(-1px)}
      .dismiss{position:absolute;top:14px;right:14px;width:32px;height:32px;display:grid;place-items:center;padding:0;border:1px solid #ffffff10;border-radius:10px;color:#a3aec4;background:#111622;font-size:21px;line-height:1;z-index:2}.dismiss:hover{background:#242d40;color:#fff}
      @media(max-width:650px){.backdrop{padding:14px}.panel{grid-template-columns:1fr;max-height:calc(100dvh - 28px);border-radius:22px}.visual{padding:20px;border-right:0;border-bottom:1px solid #ffffff0d}.visual img{width:auto;max-width:100%;max-height:38dvh;aspect-ratio:9/16}.details{padding:25px 22px;gap:19px}.details h1{font-size:25px}.footer{margin-top:0}}
      @media(prefers-reduced-motion:reduce){button,a{transition:none}.close:hover{transform:none}}
    `;
    const backdrop = document.createElement("div"); backdrop.className = "backdrop";
    const panel = document.createElement("section"); panel.className = "panel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-label", "Revisar Story preparado pelo Companion"); panel.tabIndex = -1;
    const visual = document.createElement("div"); visual.className = "visual";
    const image = document.createElement(draft.mediaType==='video/mp4'?'video':'img'); image.src = imageDataUrl;if(draft.mediaType==='video/mp4'){image.controls=true;image.muted=true;image.playsInline=true;}else image.alt = "Story preparado com a posição, cor e texto escolhidos"; visual.append(image);
    const details = document.createElement("div"); details.className = "details";
    const add = (parent, tag, text, cls) => { const el = document.createElement(tag); el.textContent = text; if (cls) el.className = cls; parent.append(el); return el; };
    const header=add(details,"header","",""); add(header,"p","HYDRA SCALE / STORY COM LINK","eyebrow"); add(header,"h1","Seu Story está pronto."); add(header,"span",draft.mediaType==='video/mp4'?"Vídeo recebido · Link validado":"Imagem recebida · Link validado","badge");
    const fields=add(details,"div","","fields");
    const account=add(fields,"div","","field");add(account,"span","Conta selecionada","label");add(account,"p","@"+username,"value");
    if(draft.mention){const mention=add(fields,'div','','field');add(mention,'span','Perfil mencionado','label');add(mention,'p','@'+String(draft.mention.username).replace(/^@/,''),'value');}
    const destination=add(fields,"div","","field");add(destination,"span","Link de destino","label");
    const link=add(destination,"a","","link");add(link,"span",draft.link);link.href=draft.link;link.target="_blank";link.rel="noopener noreferrer";
    const sticker=add(fields,"div","","field");add(sticker,"span","Texto do botão","label");add(sticker,"p",draft.buttonText,"value");
    const note=add(details,"div","","note");add(note,"strong","Confira antes de publicar.");add(note,"span","Revise a mídia e o link. Depois, volte ao Hydra Scale, escolha Publicar agora ou Agendar e confirme.");
    const footer=add(details,"footer","","footer");const close=add(footer,"button","Fechar prévia","close");add(footer,"p","Nenhum Story foi publicado ainda.");
    const dismiss=add(panel,"button","×","dismiss");dismiss.setAttribute("aria-label","Fechar prévia");
    const fechar=()=>{host.remove();host.removeEventListener("keydown",teclado,true);anterior?.focus?.();};
    const teclado=e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();fechar();}if(e.key==="Tab"){const itens=[dismiss,link,close],atual=shadow.activeElement;const i=itens.indexOf(atual);if(e.shiftKey&&(i<=0)){e.preventDefault();close.focus();}else if(!e.shiftKey&&(i===itens.length-1)){e.preventDefault();dismiss.focus();}}};
    close.onclick=dismiss.onclick=fechar;host.addEventListener("keydown",teclado,true);
    panel.append(visual,details);backdrop.append(panel);shadow.append(css,backdrop);document.body.append(host);close.focus();
  }
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if(globalThis.__ESTUDIO_INSTAGRAM__!==estado)return false;
    // Story padrão do popup: só monta a mídia (sticker de link e menção); quem publica é o motor no background.
    if(msg.tipo === "ESTUDIO_STORY_PADRAO_COMPOR") {
      if (!sessionLooksActive()) { sendResponse({ ok: false, note: "Entre no Instagram nesta aba antes de postar." }); return false; }
      progresso("Montando o Story padrão com link…");
      compose(msg.draft).then(composed => sendResponse({ ok: true, composed }), error => { progresso(error.message, true); sendResponse({ ok: false, note: error.message }); });
      return true;
    }
    if(msg.tipo === "ESTUDIO_STORY_AGENDADO") {
      estado.enviado = true; document.getElementById("estudio-story-preview")?.remove();
      progresso("Story agendado para " + new Date(msg.when).toLocaleString("pt-BR") + ". Acompanhe no Hydra Scale.");
      sendResponse({ok:true}); return false;
    }
    if (msg.tipo === "ESTUDIO_CHECK_INSTAGRAM_SESSION") {
      sendResponse({ ok: true, versao: VERSAO, username: usuarioAtual(), editorAberto: !!document.getElementById("estudio-story-preview"), instagramTab: true, sessionLooksActive: sessionLooksActive(), storyTransport: true, profileCompanion: !!globalThis.__ESTUDIO_MATURADOR__ }); return false;
    }
    if (msg.tipo === "ESTUDIO_PREPARAR_STORY_COM_LINK") {
      if (estado.ocupado) { sendResponse({ ok: false, note: "Já existe uma preparação em andamento." }); return false; }
      estado.ocupado = true;
      (async () => {
        if (!sessionLooksActive()) throw Error("Entre no Instagram antes de preparar o Story.");
        progresso("Preparando a mídia e validando o link no Instagram…");
        const composed = await compose(msg.draft);
        const result = await chrome.runtime.sendMessage({ tipo: "ESTUDIO_TRANSPORT_PREPARE", draftId: msg.draftId, draft: { ...msg.draft, ...composed } });
        if (!result?.ok) throw Error(result?.note || "O Instagram não confirmou a preparação.");
        estado.draftId = msg.draftId; estado.enviado = false; showPreview(msg.draft, composed.imageDataUrl, result.username);
        progresso("Prévia pronta. Confirme a publicação no Hydra Scale.");
        return { ...result, ajustes: { posicao: true, cor: true, tamanho: true }, ajustesManuais: false, note: "Tudo pronto: mídia recebida e link validado pelo Instagram. Confira aqui e confirme a publicação no Hydra Scale." };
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
