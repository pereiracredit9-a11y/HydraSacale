// Story com link PADRÃO da extensão.
// O painel (Story com link) guarda aqui um Story pronto: mídia, link, texto do botão, estilo e menção.
// No popup, "Postar Story com link" usa a conta logada na aba do Instagram e o mesmo motor do painel
// (EstudioStoryTransport.prepare/publish com expectedUsername da aba). Nunca lê nem guarda senha.
(() => {
  const CHAVE = "storyPadrao", HIST = "storyPadraoHistorico", JANELA_REPETIR = 6 * 3600000;
  const ORIGENS = ["https://escallehot.vercel.app", "https://hydrascale.vercel.app", "https://hydra-sacale.vercel.app", "https://hydrascale.com.br", "https://www.hydrascale.com.br"];
  const limpo = u => String(u || "").replace(/^@/, "").trim().toLowerCase();
  const prazo = (p, ms, msg) => new Promise((resolve, reject) => { const t = setTimeout(() => reject(Error(msg)), ms); Promise.resolve(p).then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); }); });
  const numero = (v, min, max) => v !== null && v !== "" && Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Number(v))) : undefined;
  const cor = v => /^#[0-9a-f]{6}$/i.test(v || "") ? v : undefined;

  function doPainel(sender) {
    try { const u = new URL(sender?.url || sender?.tab?.url); return ORIGENS.includes(u.origin) || u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname); } catch { return false; }
  }
  // Postar só a partir de uma página da própria extensão (o popup): o painel não dispara publicação por aqui.
  function daExtensao(sender) {
    return !!sender && sender.id === chrome.runtime.id && String(sender.url || "").startsWith("chrome-extension://" + chrome.runtime.id + "/");
  }

  // Confere e copia só os campos conhecidos (nada de credenciais ou campos extras).
  function validarPadrao(p) {
    if (!p || typeof p !== "object") throw Error("Story padrão inválido.");
    const video = p.mediaType === "video/mp4";
    if (!video && p.mediaType !== "image/jpeg") throw Error("O Story padrão precisa ser imagem JPEG ou vídeo MP4.");
    if (!new RegExp(video ? "^data:video/mp4;base64," : "^data:image/jpeg;base64,").test(p.imageDataUrl || "")) throw Error(video ? "Selecione um vídeo MP4." : "Selecione uma imagem JPEG.");
    if (p.imageDataUrl.length * 0.75 > (video ? 30 : 8) * 1024 * 1024) throw Error(video ? "O vídeo passa de 30 MB." : "A imagem passa de 8 MB.");
    let link; try { link = new URL(p.link); } catch { throw Error("Informe um link https:// válido."); }
    if (link.protocol !== "https:" || link.username || link.password) throw Error("Informe um link https:// válido.");
    const texto = String(p.buttonText || "").trim();
    if (!texto || texto.length > 30) throw Error("O texto do botão precisa ter até 30 caracteres.");
    if (video && (!Number.isFinite(p.duration) || p.duration <= 0 || p.duration > 60 || !Number.isFinite(p.width) || !Number.isFinite(p.height))) throw Error("Vídeo inválido ou acima de 60 segundos.");
    let mention = null;
    if (p.mention) {
      const u = limpo(p.mention.username);
      if (!/^[a-z0-9._]{1,30}$/.test(u)) throw Error("A menção precisa ser um @usuário válido.");
      mention = { username: u, x: numero(p.mention.x, 0, 100) ?? 50, y: numero(p.mention.y, 0, 100) ?? 45 };
    }
    const s = p.style || {}, style = { x: numero(s.x, 0, 100), y: numero(s.y, 0, 100), scale: numero(s.scale, 70, 160), cor: cor(s.cor), corTexto: cor(s.corTexto) };
    for (const k of Object.keys(style)) if (style[k] === undefined) delete style[k];
    const thumb = /^data:image\/jpeg;base64,/.test(p.thumb || "") && p.thumb.length < 300000 ? p.thumb : "";
    return {
      titulo: String(p.titulo || "").trim().slice(0, 60) || texto, link: link.href, buttonText: texto, style, mention,
      mediaType: video ? "video/mp4" : "image/jpeg", imageDataUrl: p.imageDataUrl, thumb,
      ...(video ? { duration: p.duration, width: p.width, height: p.height } : {}),
    };
  }

  async function ler() { return (await chrome.storage.local.get(CHAVE))[CHAVE] || null; }
  const resumo = p => p ? { id: p.id, titulo: p.titulo, link: p.link, buttonText: p.buttonText, mediaType: p.mediaType, thumb: p.thumb, mencao: p.mention?.username || "", salvoEm: p.salvoEm } : null;
  async function salvar(p) {
    const padrao = { ...validarPadrao(p), id: crypto.randomUUID(), salvoEm: Date.now() };
    await chrome.storage.local.set({ [CHAVE]: padrao });
    return { ok: true, padrao: resumo(padrao) };
  }

  async function abaInstagram(tabId) {
    const tab = Number.isInteger(tabId) ? await chrome.tabs.get(tabId).catch(() => null) : null;
    if (!tab || !/^https:\/\/(www\.)?instagram\.com\//.test(tab.url || "")) throw Error("Abra o Instagram nesta janela e deixe a aba dele ativa.");
    let r; try { r = await prazo(chrome.tabs.sendMessage(tab.id, { tipo: "ESTUDIO_CHECK_INSTAGRAM_SESSION" }), 8000, "A aba do Instagram não respondeu. Recarregue a página do Instagram."); }
    catch (e) { throw Error(/não respondeu/.test(e.message) ? e.message : "Recarregue a página do Instagram depois de atualizar a extensão."); }
    if (!r?.sessionLooksActive) throw Error("Entre no Instagram nesta aba antes de postar.");
    return { tab, username: limpo(r.username) };
  }

  async function info(tabId) {
    const padrao = resumo(await ler());
    let conta = null, erroConta = "";
    try {
      const id = await EstudioStoryTransport.identity();
      // Conta no cofre: não depende de aba do Instagram, então a aba aberta não é consultada.
      const doCofre = !!(await globalThis.EstudioContaCofre?.obter(id.username));
      let aba = null;
      if (!doCofre) aba = await abaInstagram(tabId);
      conta = { username: id.username, nome: id.nome || "", fotoUrl: id.fotoUrl || "", cofre: doCofre };
    } catch (e) { erroConta = e.message; }
    return { ok: true, padrao, conta, erroConta };
  }

  let ocupado = false;
  async function postar(tabId, { repetir = false } = {}) {
    if (ocupado) throw Error("Já existe uma publicação em andamento. Aguarde o resultado.");
    ocupado = true;
    try {
      const padrao = await ler();
      if (!padrao) throw Error("Nenhum Story padrão. No painel, abra Story com link e toque em Usar como padrão da extensão.");
      const id = await EstudioStoryTransport.identity(), username = id.username;
      // Conta no cofre: publica sem aba do Instagram e sem login no navegador.
      const doCofre = !!(await globalThis.EstudioContaCofre?.obter(username));
      const aba = doCofre ? null : await abaInstagram(tabId);
      if (aba?.username && aba.username !== username) throw Error("A aba mostra @" + aba.username + ", mas a conta do Story é @" + username + ". Recarregue a aba e tente de novo.");
      const hist = (await chrome.storage.local.get(HIST))[HIST] || {}, marca = username + ":" + padrao.id, antes = hist[marca];
      if (!repetir && antes && Date.now() - antes.em < JANELA_REPETIR) return { ok: false, published: false, jaPublicado: true, incerto: !!antes.incerto, username, em: antes.em, note: (antes.incerto ? "Houve um envio sem confirmação em @" : "Este Story já foi publicado em @") + username + ". Confira o perfil antes de postar de novo." };
      const { imageDataUrl, mediaType, link, buttonText, style, mention, duration, width, height } = padrao;
      const base = { imageDataUrl, mediaType, link, buttonText, style, mention, ...(mediaType === "video/mp4" ? { duration, width, height } : {}) };
      let c;
      if (aba) {
        c = await prazo(chrome.tabs.sendMessage(aba.tab.id, { tipo: "ESTUDIO_STORY_PADRAO_COMPOR", draft: base }), 60000, "A aba do Instagram demorou para montar o Story. Recarregue a aba e tente de novo.");
      } else {
        if (!globalThis.EstudioStoryOffscreen) throw Error("Recarregue a extensão: o modo sem aba não foi carregado.");
        c = { ok: true, composed: await globalThis.EstudioStoryOffscreen.compor(base) };
      }
      if (!c?.ok) throw Error(c?.note || "Não foi possível montar o Story.");
      const draftId = "padrao-" + crypto.randomUUID();
      await EstudioStoryTransport.prepare("padrao", { draftId, expectedUsername: username, draft: { ...base, ...c.composed } });
      const r = await EstudioStoryTransport.publish("padrao", { draftId, expectedUsername: username });
      if (r?.published || r?.uncertain) { hist[marca] = { em: Date.now(), incerto: !r.published }; await chrome.storage.local.set({ [HIST]: hist }); }
      return r?.published
        ? { ok: true, published: true, username, linkVerified: !!r.linkVerified, note: "Publicado em @" + username + "." + (r.linkVerified ? " O Instagram confirmou o link." : " Confira o link no Story.") }
        : { ok: false, published: false, uncertain: !!r?.uncertain, username, note: r?.note || "O Instagram não confirmou a publicação." };
    } finally { ocupado = false; }
  }

  globalThis.EstudioStoryPadrao = { validarPadrao, salvar, ler, info, postar, resumo, doPainel, daExtensao };

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    const tipo = msg?.tipo;
    if (!["ESTUDIO_STORY_PADRAO_SALVAR", "ESTUDIO_STORY_PADRAO_INFO", "ESTUDIO_STORY_PADRAO_POSTAR", "ESTUDIO_STORY_PADRAO_REMOVER"].includes(tipo)) return false;
    (async () => {
      if (tipo === "ESTUDIO_STORY_PADRAO_SALVAR") { if (!doPainel(sender)) throw Error("Origem não autorizada."); return salvar(msg.padrao); }
      if (!daExtensao(sender)) throw Error("Use o popup da extensão.");
      if (tipo === "ESTUDIO_STORY_PADRAO_INFO") return info(msg.tabId);
      if (tipo === "ESTUDIO_STORY_PADRAO_REMOVER") { await chrome.storage.local.remove(CHAVE); return { ok: true }; }
      return postar(msg.tabId, { repetir: msg.repetir === true });
    })().then(sendResponse, e => sendResponse({ ok: false, published: false, note: e?.message || "Falha no Story padrão." }));
    return true;
  });
})();
