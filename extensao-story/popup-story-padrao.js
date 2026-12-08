// Popup: "Postar Story com link" com o Story padrão guardado pelo painel, na conta aberta no Instagram.
(() => {
  const IG = ["https://www.instagram.com/*", "https://instagram.com/*"];
  // ---- textos (puros, testados) ----
  function textoConta(info) {
    if (info?.conta?.username) return "Conta: @" + info.conta.username;
    return info?.erroConta || "Adicione uma conta em Contas do cofre ou abra o Instagram nesta conta.";
  }
  function podePostar(info) { return !!(info?.padrao && info?.conta?.username); }
  function textoPadrao(p) {
    if (!p) return { titulo: "Nenhum Story padrão", link: "No painel, abra Story com link e toque em Usar como padrão da extensão." };
    let host = p.link; try { host = new URL(p.link).host; } catch {}
    return { titulo: p.titulo || p.buttonText || "Story com link", link: (p.mediaType === "video/mp4" ? "Vídeo · " : "Imagem · ") + "link " + host + (p.mencao ? " · menciona @" + p.mencao : "") };
  }
  function textoResultado(r) {
    if (r?.published) return { erro: false, texto: "✓ Publicado em @" + r.username + "." + (r.linkVerified ? " O Instagram confirmou o link." : " Confira o link no Story.") + " Para postar em outra conta, escolha-a em Contas do cofre." };
    if (r?.jaPublicado) return { erro: true, repetir: true, texto: r.note };
    return { erro: true, texto: r?.note || "O Instagram não confirmou a publicação." };
  }
  globalThis.EstudioPopupStoryPadrao = { textoConta, podePostar, textoPadrao, textoResultado };
  if (!globalThis.document || !globalThis.chrome?.runtime?.sendMessage) return;

  const $ = id => document.getElementById(id);
  let tabId = null, info = null, repetir = false, ocupado = false, contaAnterior;
  async function abaAtual() {
    const escolhida = Number($("instagramTab")?.value);
    if (Number.isInteger(escolhida) && escolhida > 0) return escolhida;
    const abas = await chrome.tabs.query({ url: IG });
    const t = abas.find(a => a.active && a.lastAccessed) || abas.find(a => a.active) || abas.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];
    return t?.id ?? null;
  }
  function pintar() {
    const p = textoPadrao(info?.padrao);
    $("spTitulo").textContent = p.titulo; $("spLink").textContent = p.link;
    $("spConta").textContent = textoConta(info);
    const img = $("spThumb");
    if (info?.padrao?.thumb) { img.src = info.padrao.thumb; img.hidden = false; } else img.hidden = true;
    const b = $("spPostar");
    b.disabled = ocupado || !podePostar(info);
    b.textContent = ocupado ? "Publicando em @" + info.conta.username + "…" : repetir ? "Postar de novo em @" + (info?.conta?.username || "") : "Postar Story com link" + (info?.conta?.username ? " em @" + info.conta.username : "");
  }
  async function carregar() {
    try { tabId = await abaAtual(); info = await chrome.runtime.sendMessage({ tipo: "ESTUDIO_STORY_PADRAO_INFO", tabId }); }
    catch { info = { erroConta: "A extensão não respondeu. Recarregue-a em chrome://extensions." }; }
    if (info?.licenca === "bloqueada") info = { erroConta: info.nota || "Extensão bloqueada." };
    if (info?.conta?.username !== contaAnterior) repetir = false;   // trocou de conta: volta ao normal
    contaAnterior = info?.conta?.username;
    pintar();
  }
  async function postar() {
    if (ocupado || !podePostar(info)) return;
    ocupado = true; $("spResultado").textContent = ""; pintar();
    let r;
    try { r = await chrome.runtime.sendMessage({ tipo: "ESTUDIO_STORY_PADRAO_POSTAR", tabId, repetir }); }
    catch { r = { ok: false, uncertain: true, note: "A comunicação caiu durante o envio. Confira o perfil antes de repetir." }; }
    ocupado = false;
    const t = textoResultado(r);
    repetir = !!t.repetir;                     // só depois do aviso "já publicado nesta conta"
    $("spResultado").textContent = t.texto; $("spResultado").dataset.error = String(t.erro);
    await carregar();
  }
  document.addEventListener("DOMContentLoaded", () => {
    if (!$("storyPadrao")) return;
    $("spPostar").addEventListener("click", postar);
    $("spContas")?.addEventListener("click", () => chrome.tabs.create({ url: chrome.runtime.getURL("contas.html") }));
    $("instagramTab")?.addEventListener("change", () => { repetir = false; carregar(); });
    carregar();
  });
})();
