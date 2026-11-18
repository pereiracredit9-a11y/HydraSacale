// Clonador de fluxo: grava a conversa com um bot no Telegram Web (K ou A) e gera um código (STG1…) para importar
// em "Bot Telegram > Fluxos > Importar de outro bot" no Seu Estúdio. Tudo acontece localmente, no seu navegador:
// o script só lê as mensagens da tela e não envia nada para nenhum servidor.
(async () => { if (!(await globalThis.EstudioLicenca?.liberado())) return;
  "use strict";
  document.getElementById("stg-clonador")?.remove();
  if (window.__stgClonador) return;
  window.__stgClonador = true;

  const CHAVE = "stgCaptura";
  const SECOES = [["boas", "Boas-vindas"], ["previas", "Prévias"], ["planos", "Planos"], ["bump", "Order bump"], ["upsell", "Upsell"], ["downsell", "Downsell"], ["packs", "Packs"], ["entrega", "Entrega"], ["assinatura", "Assinatura"]];
  const est = { gravando: false, sec: "boas", itens: [], vistos: new Map(), min: false };

  // ---------- leitura da página ----------
  const limpar = (s) => String(s || "").replace(/​/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  function textoDe(el, remover) {
    if (!el) return "";
    const c = el.cloneNode(true);
    c.querySelectorAll(remover).forEach((n) => n.remove());
    c.querySelectorAll("br").forEach((b) => b.replaceWith("\n"));
    return limpar(c.textContent);
  }
  function tipoMidia(el) {
    if (el.querySelector("video, .media-video, .video-time, .MediaViewerButton")) return "video";
    if (el.querySelector("audio-element, .audio, .voice, .Audio, .voice-message, .media-voice")) return "audio";
    if (el.querySelector(".document, .Document, .document-wrapper")) return "documento";
    if (el.querySelector(".media-photo, .attachment img, .media-inner img, img.full-media, .Photo")) return "foto";
    return "";
  }
  function botoesDe(el, seletor, rotulo) {
    return [...el.querySelectorAll(seletor)].map((b) => {
      const t = limpar(rotulo ? (b.querySelector(rotulo)?.textContent ?? b.textContent) : b.textContent), url = b.tagName === "A" ? b.href : b.querySelector("a")?.href || "";
      return { texto: t, url: /^https?:/.test(url) && !/^https?:\/\/web\.telegram\.org/.test(url) ? url : "" };
    }).filter((b) => b.texto);
  }
  // Telegram Web K: .bubble[data-mid] · Telegram Web A: .Message[id^=message-]
  function lerK() {
    return [...document.querySelectorAll(".bubble[data-mid]")].filter((el) => el.querySelector(".bubble-content") && !el.classList.contains("service")).map((el) => ({
      id: "k" + el.dataset.mid, d: el.classList.contains("is-out") ? "out" : "in", ts: Number(el.dataset.timestamp) * 1000 || 0,
      texto: textoDe(el.querySelector(".message"), ".time, .reactions, .reply-markup, .reply, .forward, .name, .peer-title, .bubble-beside-button"),
      botoes: botoesDe(el, ".reply-markup-button", ".reply-markup-button-text"), midia: tipoMidia(el),
    }));
  }
  function lerA() {
    return [...document.querySelectorAll('.Message[id^="message-"], .message-list-item .Message')].map((el, i) => ({
      id: "a" + (el.id || i), d: el.classList.contains("own") ? "out" : "in", ts: Number((el.closest("[data-message-id]") || el).dataset?.timestamp) * 1000 || 0,
      texto: textoDe(el.querySelector(".text-content"), ".MessageMeta, .message-time, .Reactions, .InlineButtons, .reply-message"),
      botoes: botoesDe(el.closest(".message-list-item") || el, ".InlineButtons .Button"), midia: tipoMidia(el),
    }));
  }
  const ler = () => { const k = lerK(); return k.length ? k : lerA(); };
  const assinatura = (m) => [m.d, m.texto, m.botoes.map((b) => b.texto).join(","), m.midia].join("|");

  // ---------- gravação ----------
  function registrar(m, t) {
    if (!m.texto && !m.botoes.length && !m.midia) return false;
    est.vistos.set(m.id, assinatura(m));
    est.itens.push(m.d === "out" ? { d: "out", t, texto: m.texto } : { d: "in", t, texto: m.texto, botoes: m.botoes, midia: m.midia });
    return true;
  }
  function varrer() {
    if (!est.gravando) return;
    let novo = false;
    for (const m of ler()) if (est.vistos.get(m.id) !== assinatura(m)) novo = registrar(m, Date.now()) || novo;
    if (novo) { salvar(); pintar(); }
  }
  function iniciar() { est.vistos.clear(); for (const m of ler()) est.vistos.set(m.id, assinatura(m)); est.gravando = true; pintar(); }
  function capturarVisivel() {
    const base = Date.now(), lista = ler(); let n = 0;
    lista.forEach((m, i) => { if (est.vistos.get(m.id) !== assinatura(m) || !est.itens.length) if (registrar(m, m.ts || base + i)) n++; });
    salvar(); pintar(n ? `${n} mensagens capturadas da tela` : "Nenhuma mensagem nova na tela");
  }
  function marcar(sec) { est.sec = sec; est.itens.push({ d: "marca", t: Date.now(), sec }); salvar(); pintar(); }

  document.addEventListener("click", (e) => {
    if (!est.gravando) return;
    const b = e.target.closest?.(".reply-markup-button, .InlineButtons .Button"); if (!b) return;
    const texto = limpar(b.querySelector(".reply-markup-button-text")?.textContent ?? b.textContent);
    if (texto) { est.itens.push({ d: "click", t: Date.now(), texto }); salvar(); pintar(); }
  }, true);

  let tempo = 0;
  new MutationObserver(() => { clearTimeout(tempo); tempo = setTimeout(varrer, 450); }).observe(document.documentElement, { subtree: true, childList: true, characterData: true });

  // ---------- código ----------
  const nomeDoBot = () => limpar((document.querySelector(".chat-info .peer-title, .ChatInfo .fullName, .chat-info .title, #MiddleColumn .title h3") || {}).textContent);
  function b64(bytes) { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  const gerarCodigo = () => "STG1." + b64(new TextEncoder().encode(JSON.stringify({ v: 1, origem: "extensao", bot: nomeDoBot(), itens: est.itens })));
  function limparTudo() { est.itens = []; est.vistos.clear(); salvar(); pintar("Gravação limpa"); }

  // ---------- persistência (sobrevive a recarregar a página) ----------
  const arm = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
  function salvar() { try { if (arm) chrome.storage.local.set({ [CHAVE]: { itens: est.itens.slice(-1500), sec: est.sec } }); } catch { /* sem armazenamento */ } }
  try { if (arm) chrome.storage.local.get(CHAVE, (r) => { const s = r && r[CHAVE]; if (s && Array.isArray(s.itens)) { est.itens = s.itens; est.sec = s.sec || "boas"; pintar(); } }); } catch { /* ignora */ }

  // O Tracker é a única interface de captura. Não cria painel na página.
  function pintar() {}
  // comandos vindos do popup da extensão (modo Clonador de funil)
  if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) chrome.runtime.onMessage.addListener((m, _s, responder) => {
    if (m?.alvo !== "estudio") return;
    if (m.acao === "gravar") { if (est.gravando) { est.gravando = false; pintar("Gravação parada"); } else { iniciar(); pintar("Gravando: use o bot normalmente"); } }
    else if (m.acao === "tela") capturarVisivel();
    else if (m.acao === "secao" && SECOES.some(([k]) => k === m.sec)) marcar(m.sec);
    else if (m.acao === "limpar") limparTudo();
    responder({ ok: true, gravando: est.gravando, itens: est.itens.length, secao: est.sec, ...(m.acao === "codigo" && est.itens.length ? { codigo: gerarCodigo() } : {}) });
  });
})();
