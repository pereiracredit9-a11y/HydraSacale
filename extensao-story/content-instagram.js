(() => {
  const VERSAO = "2.0.0";
  if (globalThis.__ESTUDIO_INSTAGRAM__?.versao === VERSAO) return;
  const estado = globalThis.__ESTUDIO_INSTAGRAM__ = { versao: VERSAO, draftId:null, ocupado:false, enviado:false };
  function usuarioAtual() {
    const links=[...document.querySelectorAll('nav a[href], [role="navigation"] a[href]')];
    const perfil=links.filter(a=>/profile|perfil/i.test([a.getAttribute("aria-label"),a.innerText,...[...a.querySelectorAll("img")].map(i=>i.alt)].join(" "))).map(a=>new URL(a.href,location.origin).pathname).filter(p=>/^\/[a-z0-9._]+\/?$/i.test(p) && !/^\/(explore|reels|direct|accounts|stories)\/?$/i.test(p));
    const nomes=[...new Set(perfil.map(p=>p.split("/").filter(Boolean)[0]))]; return nomes.length===1?nomes[0]:null;
  }
  const loginForm = () => !!document.querySelector('input[name="username"], input[name="password"]');
  const loginRoute = () => location.pathname.includes("/accounts/login");
  const sessionLooksActive = () => {
    const challenge = /security checkpoint|challenge_required|confirme sua identidade|verifique sua conta/i.test(document.body?.innerText || "");
    return !loginForm() && !loginRoute() && !challenge && !!document.querySelector('nav, [role="navigation"], a[href="/direct/inbox/"]');
  };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function visible(element) {
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
  }

  function labelsOf(element) {
    return [...new Set([element.getAttribute("aria-label"), element.getAttribute("title"), element.innerText, element.textContent,
      ...[...element.querySelectorAll('svg[aria-label],img[alt],svg title')].map(e => e.getAttribute("aria-label") || e.getAttribute("alt") || e.textContent)]
      .filter(Boolean).map(s => s.replace(/\s+/g, " ").trim()).filter(Boolean))];
  }
  const labelOf = element => labelsOf(element).join(" ");

  function progresso(texto, erro = false) {
    let box = document.getElementById("estudio-story-progresso");
    if (!box) {
      box = document.createElement("div"); box.id = "estudio-story-progresso";
      box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite");
      box.style.cssText = "position:fixed;right:20px;bottom:20px;z-index:2147483647;max-width:360px;padding:18px;border-radius:16px;background:#101527;color:#fff;font:14px/1.5 system-ui;box-shadow:0 12px 40px #0006;border:1px solid #7085ff;";
      const titulo = document.createElement("strong"); titulo.textContent = "Seu Estúdio · Story com link";
      const detalhe = document.createElement("p"); detalhe.style.margin = "8px 0 0";
      const fechar = document.createElement("button"); fechar.textContent = "Fechar aviso"; fechar.style.cssText = "margin-top:12px;color:white;background:transparent;border:1px solid #ffffff66;border-radius:8px;padding:5px 10px;cursor:pointer";
      fechar.onclick = () => box.remove(); box.append(titulo, detalhe, fechar); document.body.append(box);
    }
    box.querySelector("p").textContent = texto; box.style.borderColor = erro ? "#ff7373" : "#7085ff";
  }

  function findControl(pattern, root = document) {
    return [...root.querySelectorAll('button, [role="button"], [role="menuitem"], a, [tabindex="0"]')]
      .find((element) => !element.closest("#estudio-story-progresso") && visible(element) && labelsOf(element).some(label => pattern.test(label)));
  }

  async function clickControl(pattern, name, required = true) {
    const control = findControl(pattern);
    if (!control) {
      if (!required) return null;
      throw new Error(`Não encontrei “${name}” no Instagram. Confira a interface e tente novamente.`);
    }
    control.click();
    await wait(700);
    return control;
  }

  async function waitFor(getter, description, timeoutMs = 12000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const result = getter();
      if (result) return result;
      await wait(250);
    }
    throw new Error(`O Instagram não abriu ${description} a tempo. Nenhum Story foi publicado.`);
  }

  function setInputValue(input, value) {
    const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
    if (setter) setter.call(input, value);
    else input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  async function enviarImagem(blob) {
    const file = new File([blob], "story.jpg", { type: "image/jpeg" });
    const input = await waitFor(
      () => [...document.querySelectorAll('input[type="file"]')].find((item) => !item.accept || /image/i.test(item.accept)),
      "o seletor de mídia",
    );
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await waitFor(() => findControl(/^(next|avançar|seguinte)$/i), "a prévia da mídia");
  }

  function findTextInput(pattern) {
    return [...document.querySelectorAll('input:not([type="file"]), textarea')]
      .find((input) => visible(input) && pattern.test([
        input.getAttribute("aria-label"), input.getAttribute("placeholder"), input.getAttribute("name"),
      ].filter(Boolean).join(" ")));
  }

  async function ajustarSticker(style = {}, text) {
    const root=[...document.querySelectorAll('[role="dialog"]')].find(visible) || document;
    const candidatos=[...root.querySelectorAll('button,[role="button"],[draggable="true"]')].filter(e=>visible(e) && (e.innerText || "").trim()===text);
    const alvo=candidatos.length===1?candidatos[0]:null;
    if(!alvo) return {posicao:false,cor:false};
    let posicao=false,cor=false;
    const rect=alvo.getBoundingClientRect();
    const midia=[...root.querySelectorAll("canvas,img")].find(e=>{const r=e.getBoundingClientRect();return visible(e) && r.height>200 && Math.abs(r.width/r.height-9/16)<.04 && rect.x>=r.x && rect.right<=r.right && rect.y>=r.y && rect.bottom<=r.bottom;});
    if(midia && Number.isFinite(style.x) && Number.isFinite(style.y)) {
      const box=midia.getBoundingClientRect(), x=box.x+box.width*style.x/100,y=box.y+box.height*style.y/100;
      const ini={clientX:rect.x+rect.width/2,clientY:rect.y+rect.height/2,pointerId:81,pointerType:"mouse",bubbles:true,button:0,buttons:1};
      alvo.dispatchEvent(new PointerEvent("pointerdown",ini));
      for(let i=1;i<=5;i++){document.dispatchEvent(new PointerEvent("pointermove",{...ini,clientX:ini.clientX+(x-ini.clientX)*i/5,clientY:ini.clientY+(y-ini.clientY)*i/5}));await wait(30);}
      document.dispatchEvent(new PointerEvent("pointerup",{...ini,clientX:x,clientY:y,buttons:0}));await wait(200);
      const depois=alvo.getBoundingClientRect();posicao=Math.abs(depois.x+depois.width/2-x)<8 && Math.abs(depois.y+depois.height/2-y)<8;
    }
    if(/^#[0-9a-f]{6}$/i.test(style.cor || "")) {
      const normal=hex=>{const n=hex.slice(1).match(/../g).map(n=>parseInt(n,16));return `rgb(${n.join(", ")})`;};
      const corRgb=normal(style.cor);
      const input=[...root.querySelectorAll('input[type="color"]')].find(visible);
      const swatches=[...root.querySelectorAll('button,[role="button"]')].filter(e=>visible(e) && /color|cor|fundo|background/i.test(labelOf(e)) && getComputedStyle(e).backgroundColor===corRgb);
      if(input) setInputValue(input,style.cor); else if(swatches.length===1) swatches[0].click();
      await wait(150); cor=getComputedStyle(alvo).backgroundColor===corRgb;
    }
    return {posicao,cor,tamanho:false};
  }
  async function prepararSticker(draft, imageBlob) {
    progresso("Abrindo o editor de Story…");
    const storyPattern = /^(story|your story|seu story|seu story,? criar|história|create story|criar story|adicionar (ao|a seu) story|add to (your )?story|novo story)$/i;
    const direto = findControl(storyPattern);
    if (direto) direto.click();
    else {
      const criar = await waitFor(() => findControl(/^(create|criar|new post|nova publicação|novo post)$/i), "o botão Criar");
      criar.click();
      const story = await waitFor(() => findControl(storyPattern), "a opção Story", 6000).catch(() => null);
      if (!story) throw new Error("Esta aba do Instagram não mostrou a opção Story no menu Criar. A conexão com a conta funciona, mas isso não confirma que o editor de Story com link esteja disponível nesta interface. Use um editor que ofereça o sticker Link; nenhum Story foi publicado.");
      story.click();
    }
    progresso("Editor aberto. Carregando sua imagem…");
    await enviarImagem(imageBlob);

    let next = findControl(/^(next|avançar|seguinte)$/i);
    if (next) await clickControl(/^(next|avançar|seguinte)$/i, "Avançar");
    next = findControl(/^(next|avançar|seguinte)$/i);
    if (next) await clickControl(/^(next|avançar|seguinte)$/i, "Avançar");

    progresso("Procurando a ferramenta de figurinhas e o sticker Link…");
    const stickers = await waitFor(() => findControl(/sticker|figurinha|adesivo/i), "a ferramenta Figurinhas", 6000).catch(() => null);
    if (!stickers) throw new Error("O editor desta aba não disponibilizou a ferramenta Figurinhas. Não é possível inserir um link clicável desenhando um botão na imagem. Nenhum Story foi publicado.");
    stickers.click(); await wait(500);
    await waitFor(() => findControl(/^(link|link sticker|figurinha de link)$/i), "a figurinha de link");
    await clickControl(/^(link|link sticker|figurinha de link)$/i, "Link");

    const urlInput = await waitFor(
      () => findTextInput(/url|link/i) || [...document.querySelectorAll('input[type="url"]')].find(visible),
      "o campo do link",
    );
    progresso("Inserindo o link e o texto do sticker…");
    setInputValue(urlInput, draft.link);

    await clickControl(/custom.*text|customizar.*texto|texto do sticker|sticker text/i, "Personalizar texto do sticker", false);
    const textInput = await waitFor(
      () => findTextInput(/sticker text|texto do sticker|custom.*text|personalizar/i),
      "o campo do texto do sticker",
      5000,
    ).catch(() => null);
    if (textInput) setInputValue(textInput, draft.buttonText);

    await clickControl(/^(done|concluir|pronto)$/i, "Concluir");
    await wait(900);
    const ajustes=await ajustarSticker(draft.style,draft.buttonText);
    progresso("Rascunho preparado. Confira imagem, conta e link. Volte ao Estúdio para confirmar a publicação.");
    return {
      ok: true,
      prepared: true,
      published: false,
      ajustes, ajustesManuais:!ajustes.posicao || !ajustes.cor || !!draft.style?.corTexto || (draft.style?.scale || 100)!==100,
      note: "Rascunho preparado no Instagram. Confira mídia, perfil, link e texto. Se o Instagram não aceitar posição, cor ou tamanho automaticamente, ajuste no editor nativo e confirme a revisão no Estúdio.",
    };
  }

  async function publicarStory() {
    const dialog = [...document.querySelectorAll('[role="dialog"]')].find(visible);
    if (!dialog) throw new Error("Não encontrei o editor do Story aberto. Nenhuma publicação foi enviada.");
    const botao = findControl(/^(share|share to story|share now|compartilhar|compartilhar agora|partilhar|publicar)$/i, dialog);
    if (!botao || botao.disabled) throw new Error("Não encontrei o botão de Compartilhar no editor. Nenhuma publicação foi enviada.");

    botao.click();
    const limite = Date.now() + 15000;
    const confirmacao = /your story (has been |was )?shared|story shared|seu story (foi )?compartilhado|story (foi )?compartilhado/i;
    while (Date.now() < limite) {
      if (confirmacao.test(document.body?.innerText || "")) {
        return { ok: true, published: true, note: "O Instagram confirmou a publicação do Story." };
      }
      await wait(300);
    }
    return {
      ok: false,
      published: false,
      uncertain: true,
      note: "O Instagram não confirmou o envio. Confira seu perfil antes de tentar novamente; não publique outra vez enquanto não verificar.",
    };
  }

  async function validarImagemRecebida(draft) {
    if (!draft?.imageDataUrl?.startsWith("data:image/jpeg;base64,")) throw new Error("Selecione um JPEG válido.");
    const response = await fetch(draft.imageDataUrl);
    const blob = await response.blob();
    const bitmap = await createImageBitmap(blob);
    const validation = EstudioStoryDraft.validar({
      mimeType: blob.type,
      size: blob.size,
      width: bitmap.width,
      height: bitmap.height,
      link: draft.link,
      buttonText: draft.buttonText,
    });
    bitmap.close();
    if (!validation.ok) throw new Error(validation.errors.join(" "));
    return blob;
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.tipo === "ESTUDIO_CHECK_INSTAGRAM_SESSION") {
      const active = sessionLooksActive();
      sendResponse({
        ok: true,
        versao:VERSAO, username:usuarioAtual(), editorAberto:!![...document.querySelectorAll('[role="dialog"]')].find(visible),
        instagramTab: true,
        sessionLooksActive: active,
        note: active ? "Aba aberta; confira visualmente se o perfil correto está conectado." : "Entre na conta desejada no Instagram e tente novamente.",
      });
      return false;
    }

    if (msg.tipo === "ESTUDIO_PREPARAR_STORY_COM_LINK") {
      if(estado.ocupado) {sendResponse({ok:false,note:"Já existe uma preparação em andamento."});return false;}
      if (!sessionLooksActive()) {
        sendResponse({ ok: false, published: false, note: "A sessão não parece estar conectada. Entre no Instagram antes de preparar o Story." });
        return false;
      }
      (async () => {
        estado.ocupado=true;
        progresso("Recebendo e validando a imagem do Estúdio…");
        const usuario=usuarioAtual(); if(usuario && msg.expectedUsername && usuario.toLowerCase()!==msg.expectedUsername.replace(/^@/,"").toLowerCase()) throw Error("O perfil aberto mudou. Faça o teste de conexão novamente.");
        const imageBlob = await validarImagemRecebida(msg.draft);
        const r=await prepararSticker(msg.draft,imageBlob); estado.draftId=msg.draftId;estado.enviado=false;return r;
      })().then(sendResponse, (error) => {const note=error?.message || "Não foi possível preparar o sticker. Nenhum Story foi publicado.";progresso(note,true);sendResponse({ ok: false, published: false, note });}).finally(()=>{estado.ocupado=false;});
      return true;
    }

    if (msg.tipo === "ESTUDIO_PUBLICAR_STORY") {
      if(!estado.draftId || estado.draftId!==msg.draftId || estado.enviado) {sendResponse({ok:false,note:"Rascunho não confirmado nesta aba. Confira o perfil antes de repetir."});return false;}
      if (!sessionLooksActive()) {
        sendResponse({ ok: false, published: false, note: "A sessão não parece estar conectada. Nenhum Story foi enviado." });
        return false;
      }
      estado.enviado=true;
      publicarStory().then(sendResponse, (error) => sendResponse({ ok: false, published: false, note: error?.message || "Não foi possível enviar o Story." }));
      return true;
    }
    return false;
  });
})();
