// Gravador de funil: grava a conversa com um bot no Telegram Web (K ou A), extrai mensagens, botões, tempos de pausa e as
// mídias (fotos, vídeos, áudios) que o Telegram já carregou na tela, e gera (a) um código STG1… para importar em
// "Bot Telegram > Fluxos > Importar de outro bot" e (b) um ZIP com tudo organizado para você guardar numa pasta.
// Tudo acontece localmente, no seu navegador: nada é enviado para servidor nenhum.
(async () => { if (!(await globalThis.EstudioLicenca?.liberado())) return;
  "use strict";
  document.getElementById("stg-clonador")?.remove();
  if (window.__stgClonador) return;
  window.__stgClonador = true;

  const CHAVE = "stgCaptura";
  const SECOES = [["boas", "Boas-vindas"], ["previas", "Prévias"], ["planos", "Planos"], ["bump", "Order bump"], ["upsell", "Upsell"], ["downsell", "Downsell"], ["packs", "Packs"], ["entrega", "Entrega"], ["assinatura", "Assinatura"]];
  const LIMITE_ARQUIVO = 150 * 1024 * 1024, LIMITE_TOTAL = 600 * 1024 * 1024;
  const est = { gravando: false, sec: "boas", itens: [], vistos: new Map(), min: false, seq: 0, porId: new Map(), midias: new Map(), fila: Promise.resolve(), bytes: 0, foto: null, fotoUrl: "", usuario: "" };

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
  // Endereços de mídia já carregados pelo Telegram nesta mensagem (blob: ou do próprio web.telegram.org).
  function urlsDe(el, tipo) {
    const seletor = tipo === "video" ? "video[src], video source[src]" : tipo === "audio" ? "audio[src], audio source[src], video[src]" : tipo === "foto" ? "img.media-photo[src], .media-photo img[src], .attachment img[src], .media-inner img[src], img.full-media[src], .Photo img[src]" : "";
    if (!seletor) return [];
    const urls = new Set();
    el.querySelectorAll(seletor).forEach((n) => {
      if (n.closest(".reply, .reply-markup, .avatar, .forward, .emoji, .reactions, .peer-title")) return;
      const u = n.currentSrc || n.src || n.getAttribute("src") || "";
      if (/^(blob:|https:\/\/web\.telegram\.org\/)/.test(u)) urls.add(u);
    });
    return [...urls];
  }
  function botoesDe(el, seletor, rotulo) {
    return [...el.querySelectorAll(seletor)].map((b) => {
      const t = limpar(rotulo ? (b.querySelector(rotulo)?.textContent ?? b.textContent) : b.textContent), url = b.tagName === "A" ? b.href : b.querySelector("a")?.href || "";
      return { texto: t, url: /^https?:/.test(url) && !/^https?:\/\/web\.telegram\.org/.test(url) ? url : "" };
    }).filter((b) => b.texto);
  }
  // Telegram Web K: .bubble[data-mid] · Telegram Web A: .Message[id^=message-]
  function lerK() {
    return [...document.querySelectorAll(".bubble[data-mid]")].filter((el) => el.querySelector(".bubble-content") && !el.classList.contains("service")).map((el) => {
      const midia = tipoMidia(el);
      return {
        id: "k" + el.dataset.mid, d: el.classList.contains("is-out") ? "out" : "in", ts: Number(el.dataset.timestamp) * 1000 || 0,
        texto: textoDe(el.querySelector(".message"), ".time, .reactions, .reply-markup, .reply, .forward, .name, .peer-title, .bubble-beside-button"),
        botoes: botoesDe(el, ".reply-markup-button", ".reply-markup-button-text"), midia, urls: urlsDe(el, midia),
      };
    });
  }
  function lerA() {
    return [...document.querySelectorAll('.Message[id^="message-"], .message-list-item .Message')].map((el, i) => {
      const midia = tipoMidia(el);
      return {
        id: "a" + (el.id || i), d: el.classList.contains("own") ? "out" : "in", ts: Number((el.closest("[data-message-id]") || el).dataset?.timestamp) * 1000 || 0,
        texto: textoDe(el.querySelector(".text-content"), ".MessageMeta, .message-time, .Reactions, .InlineButtons, .reply-message"),
        botoes: botoesDe(el.closest(".message-list-item") || el, ".InlineButtons .Button"), midia, urls: urlsDe(el, midia),
      };
    });
  }
  const ler = () => { const k = lerK(); return k.length ? k : lerA(); };
  const assinatura = (m) => [m.d, m.texto, m.botoes.map((b) => b.texto).join(","), m.midia].join("|");

  // ---------- mídias: baixa o que o Telegram já carregou, na hora, antes de o endereço expirar ----------
  const EXT = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/webm": "webm", "audio/x-m4a": "m4a", "audio/aac": "aac" };
  const PADRAO = { video: "mp4", audio: "ogg", foto: "jpg", documento: "bin" };
  async function baixarCompleto(url) {
    const r = await fetch(url, { headers: { Range: "bytes=0-" } });
    if (!r.ok) throw Error("HTTP " + r.status);
    const tipo = (r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const primeira = await r.blob();
    if (r.status !== 206) return { blob: primeira, tipo };
    const total = Number(/\/(\d+)\s*$/.exec(r.headers.get("content-range") || "")?.[1]) || 0, partes = [primeira];
    let pos = primeira.size;
    if (total > LIMITE_ARQUIVO) throw Error("arquivo muito grande");
    while (total && pos < total) {
      const rr = await fetch(url, { headers: { Range: `bytes=${pos}-${Math.min(total, pos + 4 * 1024 * 1024) - 1}` } });
      if (!rr.ok) throw Error("HTTP " + rr.status);
      const b = await rr.blob(); if (!b.size) break;
      partes.push(b); pos += b.size;
    }
    return { blob: new Blob(partes, { type: tipo }), tipo };
  }
  function coletar(m) {
    const item = est.porId.get(m.id); if (!item || !m.urls?.length) return;
    for (const url of m.urls) {
      if (est.midias.has(url)) continue;
      const reg = { estado: "baixando", item, nome: "" }; est.midias.set(url, reg);
      est.fila = est.fila.then(async () => {
        try {
          if (est.bytes >= LIMITE_TOTAL) throw Error("limite de memória");
          const { blob, tipo } = await baixarCompleto(url);
          if (!blob.size) throw Error("arquivo vazio");
          if (blob.size > LIMITE_ARQUIVO || est.bytes + blob.size > LIMITE_TOTAL) throw Error("limite de memória");
          const ext = EXT[tipo] || PADRAO[item.midia] || "bin", k = (item.arquivos?.length || 0) + 1;
          reg.nome = `midias/${String(item.n).padStart(3, "0")}-${item.midia}${k > 1 ? "-" + k : ""}.${ext}`; reg.blob = blob; reg.estado = "ok"; est.bytes += blob.size;
          (item.arquivos ||= []).push(reg.nome); salvar();
        } catch (e) { reg.estado = "erro"; reg.erro = e.message; est.midias.delete(url); }
      });
    }
  }

  // ---------- gravação ----------
  function registrar(m, t) {
    if (!m.texto && !m.botoes.length && !m.midia) return false;
    est.vistos.set(m.id, assinatura(m));
    const n = ++est.seq;
    const item = m.d === "out" ? { n, d: "out", t, texto: m.texto } : { n, d: "in", t, texto: m.texto, botoes: m.botoes, midia: m.midia };
    est.itens.push(item); est.porId.set(m.id, item);
    return true;
  }
  function varrer() {
    if (!est.gravando) return;
    let novo = false;
    for (const m of ler()) { if (est.vistos.get(m.id) !== assinatura(m)) novo = registrar(m, Date.now()) || novo; coletar(m); }
    if (novo) { salvar(); pintar(); }
  }
  function iniciar() { capturarIdentidade(); est.vistos.clear(); for (const m of ler()) est.vistos.set(m.id, assinatura(m)); est.gravando = true; pintar(); }
  function capturarVisivel() {
    capturarIdentidade();
    const base = Date.now(), lista = ler(); let n = 0;
    lista.forEach((m, i) => { if (est.vistos.get(m.id) !== assinatura(m) || !est.itens.length) if (registrar(m, m.ts || base + i)) n++; coletar(m); });
    salvar(); pintar(n ? `${n} mensagens capturadas da tela` : "Nenhuma mensagem nova na tela");
  }
  function marcar(sec) { est.sec = sec; est.itens.push({ n: ++est.seq, d: "marca", t: Date.now(), sec }); salvar(); pintar(); }

  document.addEventListener("click", (e) => {
    if (!est.gravando) return;
    const b = e.target.closest?.(".reply-markup-button, .InlineButtons .Button"); if (!b) return;
    const texto = limpar(b.querySelector(".reply-markup-button-text")?.textContent ?? b.textContent);
    if (texto) { est.itens.push({ n: ++est.seq, d: "click", t: Date.now(), texto }); salvar(); pintar(); }
  }, true);

  let tempo = 0;
  new MutationObserver(() => { clearTimeout(tempo); tempo = setTimeout(varrer, 450); }).observe(document.documentElement, { subtree: true, childList: true, characterData: true });

  // ---------- código ----------
  const nomeDoBot = () => limpar((document.querySelector(".chat-info .peer-title, .ChatInfo .fullName, .chat-info .title, #MiddleColumn .title h3") || {}).textContent);
  function b64(bytes) { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  const gerarCodigo = () => "STG1." + b64(new TextEncoder().encode(JSON.stringify({ v: 1, origem: "extensao", bot: nomeDoBot(), itens: est.itens.map(({ n, arquivos, ...resto }) => resto) })));
  function limparTudo() { est.itens = []; est.vistos.clear(); est.porId.clear(); est.midias.clear(); est.bytes = 0; est.seq = 0; salvar(); pintar("Gravação limpa"); }

  // ---------- identidade do bot: @usuario e foto de perfil ----------
  const usuarioDoBot = () => {
    const h = typeof location !== "undefined" ? decodeURIComponent(location.hash || "") : "", m = /@([A-Za-z][A-Za-z0-9_]{3,31})/.exec(h);
    if (m) return m[1];
    const lado = document.querySelector(".sidebar-right, #column-right, .RightColumn"), k = /@([A-Za-z][A-Za-z0-9_]{2,28}bot)\b/i.exec(lado?.textContent || "");
    return k ? k[1] : "";
  };
  const avatarImg = () => document.querySelector(".chat-info img.avatar-photo, .chat-info .avatar img, .chat-info avatar-element img, .ChatInfo .Avatar img, .MiddleHeader .Avatar img, #column-center .chat-info img");
  const EXT_FOTO = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  // Prefere a foto grande do painel "Dados do bot" (clique no nome do bot); o cabeçalho do chat só tem uma miniatura de ~160 px.
  const SEL_AVATAR = ".sidebar-right .profile-avatars img, .sidebar-right .profile-avatars-avatar img, .sidebar-right avatar-element img, .sidebar-right .avatar img, #column-right avatar-element img, .RightColumn .ProfileInfo .Avatar img, .RightColumn .Avatar img, .chat-info img.avatar-photo, .chat-info .avatar img, .chat-info avatar-element img, .ChatInfo .Avatar img, .MiddleHeader .Avatar img, #column-center .chat-info img";
  async function capturarIdentidade() {
    est.usuario = usuarioDoBot() || est.usuario;
    let lista = [...document.querySelectorAll(SEL_AVATAR)]; if (!lista.length) { const u = avatarImg(); if (u) lista = [u]; }
    let melhor = null, larg = 0;
    for (const img of lista) { const src = img?.currentSrc || img?.src || ""; if (!/^(blob:|data:image|https:\/\/web\.telegram\.org\/)/.test(src)) continue; const w = Number(img.naturalWidth) || 0; if (!melhor || w > larg) { melhor = img; larg = w; } }
    if (!melhor || (est.foto && larg <= est.foto.largura)) return;
    try {
      const r = await fetch(melhor.currentSrc || melhor.src); if (!r.ok) return;
      const blob = await r.blob(); if (!blob.size || blob.size > 3_000_000) return;
      est.foto = { blob, ext: EXT_FOTO[blob.type] || "jpg", largura: larg };
      est.fotoUrl = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result || "")); fr.onerror = () => ok(""); fr.readAsDataURL(blob); });
    } catch { /* sem foto: segue sem ela */ }
  }
  // ---------- resumo e ZIP ----------
  function resumo() {
    const msgs = est.itens.filter((i) => i.d === "in" || i.d === "out"), comMidia = msgs.filter((i) => i.midia);
    const prontos = comMidia.filter((i) => i.arquivos?.length), baixando = [...est.midias.values()].filter((r) => r.estado === "baixando").length;
    return { bot: nomeDoBot(), mensagens: msgs.length, midias: comMidia.length, midiasSalvas: prontos.length, semArquivo: comMidia.length - prontos.length, baixando, bytes: est.bytes };
  }
  function pausas() {
    const itens = est.itens.filter((i) => i.d !== "marca"); let ant = 0; const mapa = new Map();
    for (const i of itens) { mapa.set(i, ant && i.t ? Math.max(0, Math.round((i.t - ant) / 100) / 10) : 0); ant = i.t || ant; }
    return mapa;
  }
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  async function montarZip(arquivos) {
    const enc = new TextEncoder(), d = new Date(), hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), data = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const partes = [], central = []; let desloc = 0;
    for (const [nome, conteudo] of arquivos) {
      const u8 = conteudo instanceof Blob ? new Uint8Array(await conteudo.arrayBuffer()) : enc.encode(String(conteudo)), nm = enc.encode(nome), crc = crc32(u8);
      const lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true); lh.setUint16(10, hora, true); lh.setUint16(12, data, true); lh.setUint32(14, crc, true); lh.setUint32(18, u8.length, true); lh.setUint32(22, u8.length, true); lh.setUint16(26, nm.length, true); lh.setUint16(28, 0, true);
      const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, hora, true); ch.setUint16(14, data, true); ch.setUint32(16, crc, true); ch.setUint32(20, u8.length, true); ch.setUint32(24, u8.length, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, desloc, true);
      partes.push(lh, nm, u8); central.push(ch, nm); desloc += 30 + nm.length + u8.length;
    }
    const tamCentral = central.reduce((s, p) => s + (p.byteLength ?? p.length), 0), fim = new DataView(new ArrayBuffer(22));
    fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true); fim.setUint32(12, tamCentral, true); fim.setUint32(16, desloc, true);
    return new Blob([...partes, ...central, fim], { type: "application/zip" });
  }
  const medianaSeg = (v) => { if (!v.length) return 0; const s = [...v].sort((a, b) => a - b), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  async function gerarZip() {
    if (!est.itens.some((i) => i.d === "in" || i.d === "out")) throw Error("Nada gravado ainda. Inicie a gravação e rode o funil.");
    await est.fila; await capturarIdentidade();
    const r = resumo(), pz = pausas(), arquivos = [], passos = [], lat = [];
    let ordem = 0, ant = null;
    for (const i of est.itens) {
      if (i.d === "marca") { passos.push({ tipo: "marca", secao: i.sec, marca: (SECOES.find(([k]) => k === i.sec) || [, i.sec])[1] }); continue; }
      ordem++;
      const aposAcao = !!ant && (ant.d === "out" || ant.d === "click"), pausa = pz.get(i);
      if (i.d === "in" && aposAcao && ant.t && i.t) lat.push(pausa);
      if (i.d === "click") passos.push({ ordem, tipo: "clique", origem: "você clicou", botao: i.texto, pausaSegundos: pausa });
      else passos.push({ ordem, tipo: i.d === "in" ? "bot" : "voce", origem: i.d === "in" ? "bot" : "você", pausaSegundos: pausa, aposAcaoDoUsuario: aposAcao, texto: i.texto || "", ...(i.botoes?.length ? { botoes: i.botoes } : {}), ...(i.midia ? { tipoMidia: i.midia, arquivos: i.arquivos || [] } : {}) });
      ant = i;
    }
    for (const reg of est.midias.values()) if (reg.estado === "ok" && reg.blob) arquivos.push([reg.nome, reg.blob]);
    const fotoNome = est.foto ? "foto-bot." + est.foto.ext : null; if (est.foto) arquivos.push([fotoNome, est.foto.blob]);
    const mediana = medianaSeg(lat), primeira = passos.find((p) => p.tipo === "bot");
    const faltam = r.semArquivo ? `\r\n\r\nATENÇÃO: ${r.semArquivo} mídia(s) não tinham arquivo carregado no momento da gravação (vídeos e áudios só existem depois que o Telegram os carrega: dê play ou abra a mídia durante a gravação). Elas aparecem em funil.json sem arquivo.` : "";
    const meta = { formato: "estudio-funil-telegram", versao: 2, gravadoEm: new Date().toISOString(), bot: { nome: r.bot || "", usuario: est.usuario || "", foto: fotoNome, fotoLargura: est.foto?.largura || 0 }, respostaImediata: lat.length ? mediana <= 2.5 : null, latenciaMedianaSeg: Number(mediana.toFixed(1)), primeiraMensagem: primeira ? { texto: primeira.texto, botoes: primeira.botoes || [], tipoMidia: primeira.tipoMidia || "", arquivos: primeira.arquivos || [] } : null, resumo: { mensagens: r.mensagens, midias: r.midias, midiasSalvas: r.midiasSalvas, midiasSemArquivo: r.semArquivo }, passos };
    arquivos.unshift(["funil.json", JSON.stringify(meta, null, 2)], ["codigo-stg1.txt", gerarCodigo()], ["LEIA-ME.txt", `Funil gravado do bot "${r.bot || "bot"}"${est.usuario ? " (@" + est.usuario + ")" : ""} pelo Seu Estúdio Companion.\r\n\r\nPara clonar: no Seu Estúdio, vá em Bot Telegram > Fluxos > Clonar fluxo Telegram e escolha este ZIP.\r\n\r\n- funil.json: nome e @ do bot, foto, se ele responde na hora, todas as mensagens na ordem, pausas (em segundos), botões e os arquivos de cada mídia.\r\n- foto-bot: foto de perfil do bot.\r\n- codigo-stg1.txt: alternativa em texto (Fluxos > Importar de outro bot).\r\n- midias/: fotos, vídeos e áudios, numerados pela ordem da conversa.\r\n\r\nUse apenas conteúdo que você tem direito de usar.${faltam}`]);
    const blob = await montarZip(arquivos), url = URL.createObjectURL(blob);
    const nome = `Funil Telegram - ${r.bot || "bot sem nome"}${est.usuario ? " (@" + est.usuario + ")" : ""}`;
    let resp; try { resp = await chrome.runtime.sendMessage({ tipo: "ESTUDIO_FUNIL_ZIP", url, nome }); } catch { /* sem resposta */ }
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
    if (!resp?.ok) throw Error(resp?.erro || "Não consegui abrir a janela de salvar. Atualize a extensão e recarregue o Telegram.");
    return { ok: true, arquivos: arquivos.length, midias: r.midiasSalvas, semArquivo: r.semArquivo, bytes: blob.size, bot: r.bot, usuario: est.usuario, foto: !!est.foto, respostaImediata: meta.respostaImediata, nomeArquivo: nome + ".zip" };
  }
  // ---------- persistência (sobrevive a recarregar a página; os arquivos de mídia ficam só na memória desta aba) ----------
  const arm = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
  function salvar() { try { if (arm) chrome.storage.local.set({ [CHAVE]: { itens: est.itens.slice(-1500), sec: est.sec } }); } catch { /* sem armazenamento */ } }
  try { if (arm) chrome.storage.local.get(CHAVE, (r) => { const s = r && r[CHAVE]; if (s && Array.isArray(s.itens)) { est.itens = s.itens; est.sec = s.sec || "boas"; est.seq = s.itens.reduce((a, i) => Math.max(a, Number(i.n) || 0), 0); pintar(); } }); } catch { /* ignora */ }

  // O popup da extensão é a única interface de captura. Não cria painel na página.
  function pintar() {}
  // comandos vindos do popup da extensão (Telegram Funil)
  if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) chrome.runtime.onMessage.addListener((m, _s, responder) => {
    if (m?.alvo !== "estudio") return;
    if (m.acao === "zip") { gerarZip().then(responder, (e) => responder({ ok: false, erro: e.message })); return true; }
    if (m.acao === "gravar") { if (est.gravando) { est.gravando = false; pintar("Gravação parada"); } else { iniciar(); pintar("Gravando: use o bot normalmente"); } }
    else if (m.acao === "tela") capturarVisivel();
    else if (m.acao === "secao" && SECOES.some(([k]) => k === m.sec)) marcar(m.sec);
    else if (m.acao === "limpar") limparTudo();
    if (m.acao === "estado") capturarIdentidade();
    responder({ ok: true, gravando: est.gravando, itens: est.itens.length, secao: est.sec, usuario: est.usuario, foto: est.fotoUrl, fotoLargura: est.foto?.largura || 0, ...resumo(), ...(m.acao === "codigo" && est.itens.length ? { codigo: gerarCodigo() } : {}) });
  });
})();
