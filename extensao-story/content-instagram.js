(() => {
  const loginForm = () => !!document.querySelector('input[name="username"], input[name="password"]');
  const loginRoute = () => location.pathname.includes("/accounts/login");
  const sessionLooksActive = () => {
    const challenge = /security checkpoint|challenge_required|confirme sua identidade|verifique sua conta/i.test(document.body?.innerText || "");
    return !loginForm() && !loginRoute() && !challenge && !!document.querySelector("nav");
  };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function visible(element) {
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
  }

  function labelOf(element) {
    return [element.getAttribute("aria-label"), element.getAttribute("title"), element.innerText, element.textContent]
      .filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  }

  function findControl(pattern, root = document) {
    return [...root.querySelectorAll('button, [role="button"], [role="menuitem"], a, [tabindex="0"]')]
      .find((element) => visible(element) && pattern.test(labelOf(element)));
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

  async function prepararSticker(draft, imageBlob) {
    await clickControl(/create|criar/i, "Criar");
    const storyPattern = /^(story|your story|seu story|história|create story|criar story)$/i;
    await waitFor(() => findControl(storyPattern), "a opção Story");
    await clickControl(storyPattern, "Story");
    await enviarImagem(imageBlob);

    let next = findControl(/^(next|avançar|seguinte)$/i);
    if (next) await clickControl(/^(next|avançar|seguinte)$/i, "Avançar");
    next = findControl(/^(next|avançar|seguinte)$/i);
    if (next) await clickControl(/^(next|avançar|seguinte)$/i, "Avançar");

    await clickControl(/sticker|figurinhas|adesivos/i, "Figurinhas");
    await waitFor(() => findControl(/^(link|link sticker|figurinha de link)$/i), "a figurinha de link");
    await clickControl(/^(link|link sticker|figurinha de link)$/i, "Link");

    const urlInput = await waitFor(
      () => findTextInput(/url|link/i) || [...document.querySelectorAll('input[type="url"]')].find(visible),
      "o campo do link",
    );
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
    return {
      ok: true,
      prepared: true,
      published: false,
      note: "Rascunho preparado no editor do Instagram. Confira mídia, conta, link e texto; depois use Publicar Story para confirmar o envio.",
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
        instagramTab: true,
        sessionLooksActive: active,
        note: active ? "Aba aberta; confira visualmente se o perfil correto está conectado." : "Entre na conta desejada no Instagram e tente novamente.",
      });
      return false;
    }

    if (msg.tipo === "ESTUDIO_PREPARAR_STORY_COM_LINK") {
      if (!sessionLooksActive()) {
        sendResponse({ ok: false, published: false, note: "A sessão não parece estar conectada. Entre no Instagram antes de preparar o Story." });
        return false;
      }
      (async () => {
        const imageBlob = await validarImagemRecebida(msg.draft);
        return prepararSticker(msg.draft, imageBlob);
      })().then(sendResponse, (error) => sendResponse({ ok: false, published: false, note: error?.message || "Não foi possível preparar o sticker. Nenhum Story foi publicado." }));
      return true;
    }

    if (msg.tipo === "ESTUDIO_PUBLICAR_STORY") {
      if (!sessionLooksActive()) {
        sendResponse({ ok: false, published: false, note: "A sessão não parece estar conectada. Nenhum Story foi enviado." });
        return false;
      }
      publicarStory().then(sendResponse, (error) => sendResponse({ ok: false, published: false, note: error?.message || "Não foi possível enviar o Story." }));
      return true;
    }
    return false;
  });
})();
