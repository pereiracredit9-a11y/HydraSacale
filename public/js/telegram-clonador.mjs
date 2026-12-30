// Aba Telegram · Clonador — fluxo guiado em 4 etapas (origem → mídias →
// destinos → envio) ligado no programa local (ponte). A sessão do Telegram
// fica na máquina da pessoa; o site só desenha o painel.
// A conversão de funil (telegram-clonar.mjs) só existe no site, então é
// carregada na hora — a página local da ponte não tem esses módulos.

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brl = (n) => Number(n || 0) >= 1024 * 1024 * 1024
  ? (n / 1024 / 1024 / 1024).toFixed(2).replace(".", ",") + " GB"
  : Number(n || 0) >= 1024 * 1024
    ? (n / 1024 / 1024).toFixed(1).replace(".", ",") + " MB"
    : Math.max(1, Math.round((n || 0) / 1024)) + " KB";
const hora = (iso) => iso ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
const seg = (n) => String(Number(n || 0)).replace(".", ",");
const mil = (n) => Number(n || 0).toLocaleString("pt-BR");

// ---------- ícones (SVG, traço fino, sem depender do sistema) ----------
const SV = {
  star: '<path d="M12 3.2 14.4 9l6.2.6-4.7 4.1 1.4 6.1L12 16.6 6.7 19.8l1.4-6.1L3.4 9.6 9.6 9 12 3.2Z"/>',
  camera: '<path d="M4 8.5h3l1.4-2h7.2l1.4 2h3v10.5H4z"/><circle cx="12" cy="13.5" r="3.2"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4M4 4v3.5h3.5"/><path d="M4 13a8 8 0 0 0 14.5 4M20 20v-3.5h-3.5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  back: '<path d="M20 12H5M11 6l-6 6 6 6"/>',
  download: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/>',
  send: '<path d="M21.5 3.5 2.8 10.7c-.9.4-.9 1.6.1 1.9l4.7 1.5 1.8 5.6c.3.9 1.4 1.1 2 .4l2.6-2.9 4.6 3.4c.7.5 1.7.1 1.9-.8L22.9 5c.2-1-.7-1.9-1.4-1.5Z"/><path d="m8 14 9.5-7.5"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 5.3a3 3 0 0 1 0 5.4M18 14.8c1.8.7 3 2.3 3 5.2"/>',
  bot: '<rect x="4" y="8" width="16" height="11" rx="3.4"/><path d="M12 8V5.2"/><circle cx="12" cy="4" r="1.1"/><path d="M9.2 13v1.6M14.8 13v1.6"/>',
  flow: '<rect x="3" y="4" width="6" height="5" rx="1.6"/><rect x="15" y="4" width="6" height="5" rx="1.6"/><rect x="9" y="15" width="6" height="5" rx="1.6"/><path d="M6 9v2.6h12V9M12 11.6V15"/>',
  clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.4v4.9l3.1 1.9"/>',
  shield: '<path d="M12 3.2 5 6v5.4c0 4.2 2.9 7.5 7 9.4 4.1-1.9 7-5.2 7-9.4V6l-7-2.8Z"/><path d="m9 12 2.2 2.2L15.4 10"/>',
  folder: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.5h7.5A2.5 2.5 0 0 1 21 10v7.5A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5v-10Z"/>',
  image: '<rect x="3" y="4.5" width="18" height="15" rx="3.2"/><circle cx="9" cy="10" r="1.6"/><path d="m4.5 18 5-5 3.6 3.6L16.5 13l3 3.6"/>',
  video: '<rect x="3" y="5.5" width="18" height="13" rx="3.2"/><path d="m10.2 9.6 4.8 2.4-4.8 2.4V9.6Z"/>',
  audio: '<path d="M9 18V6.4l10-2v11"/><circle cx="7" cy="18" r="2.1"/><circle cx="17" cy="16" r="2.1"/>',
  mic: '<rect x="9" y="3.4" width="6" height="10.6" rx="3"/><path d="M5.6 11.6a6.4 6.4 0 0 0 12.8 0M12 18v2.6"/>',
  gif: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M9.5 10.5h-1a2 2 0 1 0 0 4h1v-2M13 10.5v4M16.6 14.5v-4H19"/>',
  sticker: '<path d="M12 3.4 8.6 9.4l-6 1 4.6 4.2-1.4 6 5.8-3.3 5.8 3.3-1.4-6 4.6-4.2-6-1L12 3.4Z"/>',
  file: '<path d="M7 3.4h7l5 5v12.2H7V3.4Z"/><path d="M14 3.4v5h5"/>',
  text: '<path d="M4 6h16M4 12h11M4 18h7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  trash: '<path d="M4 7h16M9.5 7V4.6h5V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4"/>',
  pause: '<path d="M9 5.5v13M15 5.5v13"/>',
  play: '<path d="m8.5 5.5 10 6.5-10 6.5v-13Z"/>',
  logout: '<path d="M15 4.5H6.5A2.5 2.5 0 0 0 4 7v10a2.5 2.5 0 0 0 2.5 2.5H15"/><path d="M18 8.5 21.5 12 18 15.5M10 12h11"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2.6"/><path d="M8 11V8.2a4 4 0 0 1 8 0V11"/>',
  unlock: '<rect x="5" y="11" width="14" height="9" rx="2.6"/><path d="M8 11V8.2a4 4 0 0 1 7.6-1.7"/>',
  qr: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><path d="M14 14h2.5v2.5H14zM19 19h1.5v1.5H19zM14 19h2M19 14h1.5"/>',
  phone: '<path d="M6.2 3.8 9 3l1.8 4.1-1.9 1.6a11 11 0 0 0 6.4 6.4l1.6-1.9L21 15l-.8 2.8a2 2 0 0 1-2.3 1.4C11.4 18 6 12.6 4.8 6.1a2 2 0 0 1 1.4-2.3Z"/>',
  sparkle: '<path d="M12 3v3.4M12 17.6V21M3 12h3.4M17.6 12H21M6.2 6.2l2.4 2.4M15.4 15.4l2.4 2.4M17.8 6.2l-2.4 2.4M8.6 15.4l-2.4 2.4"/>',
  live: '<circle cx="12" cy="12" r="2.2"/><path d="M7.6 7.6a6.2 6.2 0 0 0 0 8.8M16.4 7.6a6.2 6.2 0 0 1 0 8.8M4.6 4.6a10.4 10.4 0 0 0 0 14.8M19.4 4.6a10.4 10.4 0 0 1 0 14.8"/>',
};
const ico = (n, t = 16) => '<svg class="pe-svg" viewBox="0 0 24 24" width="' + t + '" height="' + t + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (SV[n] || "") + "</svg>";

// Bonequinhos de cada área: a carinha que identifica o trabalho.
const CARAS = {
  criar: '<rect x="5.2" y="7.4" width="13.6" height="11.6" rx="4.4"/><path d="M12 7.4V4.7"/><circle cx="12" cy="3.4" r="1.2"/>'
    + '<path d="M9.6 12.4h.01M14.4 12.4h.01" stroke-width="2.6"/><path d="M9.8 15.6h4.4"/>',
  clonar: '<rect x="3.4" y="5.4" width="11" height="8.4" rx="3.4"/><path d="M7.2 13.8v2.6l3.2-2.6"/>'
    + '<rect x="10.2" y="10.4" width="10.4" height="8" rx="3.4"/><path d="M13.6 13.4h.01M17.4 13.4h.01" stroke-width="2.4"/>',
  copias: '<path d="M4.6 12a7.4 7.4 0 0 1 12.6-5.2L19.8 9.2"/><path d="M19.8 4.8v4.4h-4.4"/>'
    + '<path d="M19.4 12a7.4 7.4 0 0 1-12.6 5.2L4.2 14.8"/><path d="M4.2 19.2v-4.4h4.4"/>'
    + '<path d="M9.6 11.8h.01M14.4 11.8h.01" stroke-width="2.4"/>',
  membros: '<circle cx="8.6" cy="9" r="3"/><path d="M3.4 18.4c.6-3 2.7-4.6 5.2-4.6s4.6 1.6 5.2 4.6"/>'
    + '<path d="M15.4 6.6a2.6 2.6 0 1 1 2 4.3"/><path d="M16.2 13.6c2.3.1 4.1 1.7 4.6 4.2"/>',
  funis: '<path d="M4.2 5.2h15.6l-6 7.2v6.2l-3.6 1.6v-7.8l-6-7.2Z"/>'
    + '<path d="M9.4 8.6h.01M12.6 8.6h.01" stroke-width="2.4"/>',
};
const carinha = (area, t = 30) => '<span class="pe-cara pe-cara-' + area + '" style="width:' + t + "px;height:" + t + 'px">'
  + '<svg viewBox="0 0 24 24" width="' + Math.round(t * 0.62) + '" height="' + Math.round(t * 0.62)
  + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
  + (CARAS[area] || "") + "</svg></span>";

// Cabeçalho de seção: bonequinho + etiqueta + título + explicação.
const titulo = (area, num, h, small = "") => '<div class="pe-titulo">' + carinha(area, 38)
  + '<div class="pe-titulo-txt">' + (num ? '<span class="pe-etapa-num">' + num + "</span>" : "")
  + "<h3>" + h + "</h3>" + (small ? "<small>" + small + "</small>" : "") + "</div></div>";

// Tipos de análise (chaves do motor).
const TIPOS_MIDIA = [
  ["photo", "image", "Fotos"], ["video", "video", "Vídeos"], ["audio", "audio", "Áudio"],
  ["voice", "mic", "Voz"], ["gif", "gif", "GIFs"], ["sticker", "sticker", "Stickers"], ["document", "file", "Ficheiros"],
];
const TIPOS_REGRA = [["texto", "text", "Textos"], ["foto", "image", "Fotos"], ["video", "video", "Vídeos"], ["audio", "audio", "Áudios"], ["arquivo", "file", "Arquivos"]];
const ICONE_TIPO = { photo: "image", video: "video", audio: "audio", voice: "mic", gif: "gif", sticker: "sticker", document: "file", voz: "mic", foto: "image", arquivo: "file" };
// O motor devolve o tipo em português ("foto"); os filtros usam a chave da análise ("photo").
const TIPO_CHAVE = { foto: "photo", voz: "voice", arquivo: "document" };
const chaveDoTipo = (tipo) => TIPO_CHAVE[tipo] || tipo;
const NOME_TIPO = { foto: "Foto", video: "Vídeo", audio: "Áudio", voz: "Voz", gif: "GIF", sticker: "Sticker", arquivo: "Arquivo" };
const itensVisiveis = () => (P.zip.analise?.itens || []).filter((i) => P.zip.tipos.has(chaveDoTipo(i.tipo)));
const itensEscolhidos = () => itensVisiveis().filter((i) => P.zip.itens.has(i.id));
// Ordem do envio (menores primeiro): a prévia e o envio usam a mesma lista.
const itensNaOrdem = () => itensEscolhidos().sort((a, b) => (a.bytes || 0) - (b.bytes || 0) || a.id - b.id);
const ETAPAS = [
  ["origem", "Origem", "de onde as mídias saem"],
  ["midias", "Mídias", "o que vai ser copiado"],
  ["destinos", "Destinos", "para onde vai"],
  ["envio", "Envio", "mensagem, pausa e botão"],
];
const ABAS = [["fluxo", "flow", "Clonar agora", "clonar"], ["bots", "bot", "Criar bot", "criar"], ["regras", "live", "Cópias 24/7", "copias"], ["membros", "users", "Extrair membros", "membros"], ["funis", "sparkle", "Funis de bots", "funis"]];

const P = {
  base: "", status: null, dialogs: [], filtro: "todos", busca: "", aba: "fluxo", etapa: "origem",
  origem: "", destinos: new Set(),
  regra: null, regras: [] ,
  zip: { chave: "", limite: 200, tipos: new Set(["photo", "video", "audio", "voice", "document"]), analise: null, itens: new Set() },
  membros: { chave: "", rajada: 1000 },
  funis: { bots: [], lista: [], chave: "" },
  envio: { msgs: [""], botaoTexto: "", botaoUrl: "", pausa: 3, legenda: "original", cabecalho: "", rodape: "", silencioso: false },
  previaPag: 0, minis: new Map(), semRotaMini: false,
  job: null, eventos: [], erro: "", ok: "", ocupado: "", timer: null, delays: null,
  login: { etapa: "dados", apiId: "", apiHash: "", telefone: "", codigo: "", senha: "", loginId: "" },
  qr: null, criando: false, novo: { titulo: "", sobre: "", tipo: "canal" },
  api: null, botsCriados: [], hydraBots: [],
  bot: { nome: "", usuario: "", descricao: "", sobre: "", token: "", link: "", criado: null, passos: [], hydra: null, hydraBots: [], vincular: "", fluxo: null, blocos: 0, fluxoBot: "", clonando: "", funil: null, avisos: [] },
  perfil: { foto: null, nome: "", usuario: "", bio: "", fonte: "", origem: "" },
};

async function pedir(rota, { metodo = "GET", corpo } = {}) {
  if (!P.base) throw Error("Programa local nao conectado.");
  const r = await fetch(P.base + rota, {
    method: metodo,
    headers: corpo ? { "content-type": "application/json" } : undefined,
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(dados.erro || "Falha no programa local.");
  return dados;
}

async function acharPonte() {
  // O programa desta máquina vem primeiro: é nele que a sessão do Telegram fica.
  // Sem ele, tenta o próprio servidor do painel (instalação própria, celular na rede).
  // Sem "credentials: include": o programa local não aceita cookies de outro site;
  // o padrão do fetch já manda o login quando o servidor é o do painel.
  const responde = async (base) => {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 1800);
    try {
      const r = await fetch(base + "/api/tg/status", { signal: c.signal });
      return r.ok && !!(await r.json()).ok;
    } catch { return false; } finally { clearTimeout(t); }
  };
  const local = /^(127\.0\.0\.1|localhost)$/i.test(location.hostname);
  const portas = local ? [] : [8790, 8791, 8792, 8793].map((n) => "http://127.0.0.1:" + n);
  const achados = await Promise.all(portas.map(responde));
  P.base = portas[achados.indexOf(true)] || (await responde(location.origin) ? location.origin : "");
  return !!P.base;
}
async function atualizarStatus(suave = false) {
  const s = await pedir("/api/tg/status");
  P.status = s;
  P.eventos = s.eventos || [];
  if (s.conectado) {
    if (!P.dialogs.length) await carregarDialogs().catch(() => {});
    if (!P.regras.length) await carregarRegras().catch(() => {});
    if (!P.funis.bots.length) await carregarBots().catch(() => {});
    if (!P.funis.lista.length) await carregarFunis().catch(() => {});
    if (!P.botsCriados.length) await carregarBotsCriados().catch(() => {});
  }
  pintar(suave);
}

async function carregarDialogs(forcar) {
  const d = await pedir("/api/tg/dialogs" + (forcar ? "?forcar=1" : ""));
  P.dialogs = d.dialogs || [];
  pintar();
}
async function carregarRegras() { P.regras = (await pedir("/api/tg/regras")).regras || []; }
async function carregarBots() { P.funis.bots = (await pedir("/api/tg/bots")).bots || []; }
async function carregarFunis() { P.funis.lista = (await pedir("/api/tg/funis")).funis || []; }
async function carregarBotsCriados() { P.botsCriados = (await pedir("/api/tg/bots-criados")).bots || []; }

// ---------- mídias do funil: saem do programa e entram no fluxo do Hydra ----------
const MIME_MIDIA = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", ogg: "audio/ogg", m4a: "audio/mp4", aac: "audio/aac" };
const tipoDaExtensao = (nome) => MIME_MIDIA[String(nome || "").split(".").pop().toLowerCase()] || "";

async function enviarArquivoFluxo(blob, tipo) {
  const { uploadUrl, publicUrl } = await P.api("telegram/fluxos/midia-upload", { metodo: "POST", corpo: { tipo, bytes: blob.size } });
  const r = await fetch(uploadUrl, { method: "PUT", headers: { "content-type": tipo, "x-upsert": "true" }, body: blob });
  if (!r.ok) throw Error("envio da mídia falhou (" + r.status + ").");
  return publicUrl;
}

async function subirFotoDoBot(foto) {
  if (!foto?.url || !P.api) return "";
  const r = await fetch(P.base + foto.url);
  if (!r.ok) return "";
  const blob = await r.blob();
  if (!blob.size) return "";
  return await enviarArquivoFluxo(blob, blob.type || "image/jpeg");
}

// Percorre o funil capturado, pega cada mídia no programa e devolve { arquivo -> URL pública }.
async function subirMidiasDoFunil(f, avisar = () => {}) {
  const urls = new Map();
  const itens = [];
  const vistos = new Set();
  const juntar = (msg) => {
    for (const a of msg?.arquivos || []) {
      if (!a || vistos.has(a)) continue;
      vistos.add(a);
      itens.push({ arquivo: a, tipo: msg.midia || "" });
    }
  };
  (f.raiz || []).forEach(juntar);
  (f.ramos || []).forEach((r) => (r.respostas || []).forEach(juntar));
  let feitos = 0, falhas = 0;
  const motivos = [];
  for (const it of itens) {
    try {
      const resp = await fetch(P.base + "/api/tg/funil-midia/" + encodeURIComponent(it.arquivo));
      if (!resp.ok) throw Error("o programa não achou o arquivo (" + resp.status + ")");
      const blob = await resp.blob();
      if (!blob.size) throw Error("arquivo vazio");
      const tipo = tipoDaExtensao(it.arquivo) || blob.type || "application/octet-stream";
      urls.set(it.arquivo, await enviarArquivoFluxo(blob, tipo));
      feitos++;
    } catch (e) { falhas++; motivos.push(it.arquivo + ": " + (e.message || "falhou")); }
    avisar("Subindo mídias do funil: " + (feitos + falhas) + "/" + itens.length + "…");
  }
  return { urls, feitos, falhas, total: itens.length, motivos };
}

// Nome como o BotFather aceita, só para mostrar no campo antes de criar.
function nomeBotVisivel(texto) {
  return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 _.-]/g, " ").replace(/[._-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 64);
}

function sugerirArroba(texto) {
  const partes = String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/^@/, "").replace(/[^A-Za-z0-9 _.-]/g, " ").trim().split(/[\s._-]+/).filter(Boolean);
  let base = partes.map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join("").replace(/[^A-Za-z0-9]/g, "");
  base = base.replace(/bot$/i, "").slice(0, 28) || "Meu";
  if (!/^[A-Za-z]/.test(base)) base = "Bot" + base;
  return base.charAt(0).toUpperCase() + base.slice(1) + "Bot";
}

function lerBase64(arquivo) {
  return new Promise((ok, erro) => {
    const fr = new FileReader();
    fr.onload = () => ok(String(fr.result || ""));
    fr.onerror = () => erro(Error("Não consegui ler o arquivo."));
    fr.readAsDataURL(arquivo);
  });
}

// Lê o ZIP do perfil (Tracker/extensão): foto + nome + bio caem no formulário do bot.
async function enviarZipPerfil(arquivo) {
  if (!arquivo) return;
  if (!/\.zip$/i.test(arquivo.name || "")) return avisoLocal("Mande o ZIP do perfil (.zip).");
  if (arquivo.size > 120 * 1024 * 1024) return avisoLocal("ZIP grande demais (máx. 120 MB).");
  P.ocupado = "perfil"; P.erro = ""; P.ok = ""; pintar();
  try {
    const bruto = await lerBase64(arquivo);
    const r = await pedir("/api/tg/perfil", { metodo: "POST", corpo: { zip: bruto } });
    P.perfil = { foto: r.foto || null, nome: r.nome || "", usuario: r.usuario || r.nome || "", bio: r.bio || "", fonte: "zip", origem: r.arquivo || "" };
    if (r.nome) P.bot.nome = nomeBotVisivel(r.nome) || r.nome;
    P.bot.usuario = sugerirArroba(r.usuario || r.nome);
    if (r.bio) {
      if (!P.bot.descricao) P.bot.descricao = r.bio.slice(0, 500);
      if (!P.bot.sobre) P.bot.sobre = r.bio.slice(0, 120);
    }
    P.ok = "Perfil lido do ZIP" + (r.foto ? " — foto pronta." : " (sem foto no arquivo).") + " Nome e @ já ajustados ao BotFather.";
  } catch (e) { P.erro = e.message; }
  P.ocupado = ""; pintar();
}

// Puxa nome, bio e foto do bot que vai ser copiado e já preenche o cartão.
async function carregarPerfilDoBot({ silencioso = false } = {}) {
  const chave = P.bot.clonando;
  if (!chave || !P.base) return;
  const anterior = P.perfil?.fonte;
  P.ocupado = "perfil"; P.erro = ""; pintar();
  try {
    const r = await pedir("/api/tg/perfil-bot", { metodo: "POST", corpo: { chave } });
    P.perfil = { foto: r.foto || null, nome: r.nome || "", usuario: r.usuario || r.nome || "", bio: r.bio || "", fonte: "bot", origem: chave };
    if (!P.bot.nome || anterior === "bot") P.bot.nome = nomeBotVisivel(r.nome) || P.bot.nome;
    P.bot.usuario = sugerirArroba(r.usuario || r.nome);
    if (r.bio) {
      if (!P.bot.descricao || anterior === "bot") P.bot.descricao = r.bio.slice(0, 500);
      if (!P.bot.sobre || anterior === "bot") P.bot.sobre = r.bio.slice(0, 120);
    }
    P.ok = "Perfil de " + (r.nome || nomeCurto(chave)) + " carregado" + (r.foto ? " com foto." : " (sem foto pública).") + " Nome, @ e bio já preenchidos.";
  } catch (e) {
    if (!silencioso) P.erro = e.message;
    // Sem foto do bot escolhido, não deixa a foto do bot anterior na prévia.
    if (P.perfil?.origem !== chave) P.perfil = { foto: null, nome: "", usuario: "", bio: "", fonte: "", origem: "" };
  }
  P.ocupado = ""; pintar();
}

async function carregarHydra() {
  if (!P.api) return;
  const d = await P.api("telegram");
  P.bot.hydraBots = d?.bots || [];
  if (!P.bot.vincular) P.bot.vincular = P.bot.hydra?.id || "";
}

async function acompanharJob(suave = false) {
  const j = await pedir("/api/tg/jobs/" + P.job.id);
  P.job = j;
  if (j.situacao !== "rodando") {
    P.ocupado = "";
    if (j.tipo === "zip" && j.arquivo) P.ok = "ZIP pronto: " + j.arquivo;
    if (j.tipo === "membros" && j.arquivo) P.ok = "Lista pronta: " + j.arquivo;
    if (j.tipo === "funil") {
      if (j.funil) {
        P.bot.funil = j.funil;
        P.ok = (j.funil.parcial ? "Funil parcial salvo: " : "Funil percorrido: ") + (j.ramos || 0) + " caminhos, " + (j.mensagens || 0) + " mensagens.";
        if (j.funil.parcial) P.erro = j.funil.aviso || j.erro || "O percurso parou antes do fim.";
        await carregarFunis().catch(() => {});
      } else if (j.erro) P.erro = j.erro;
    }
    await atualizarStatus(suave).catch(() => {});
  }
  pintar(suave);
}

async function atualizarQr() {
  if (!P.base) return;
  const q = await pedir("/api/tg/qr");
  if (q.link !== P.qr?.link || q.pronto !== P.qr?.pronto) {
    P.qr = q;
    if (q.pronto) { await atualizarStatus(); await carregarDialogs(true).catch(() => {}); }
    pintar();
  }
}

const canalDe = (chave) => P.dialogs.find((d) => d.chave === chave);
const nomeCurto = (chave) => canalDe(chave)?.nome || P.funis?.bots?.find((b) => b.chave === chave)?.nome || chave;

// ---------- modo demonstração (só com ?demo=1, para conferir o desenho) ----------
const DEMO = new URLSearchParams(location.search).has("demo");
const demoCanais = [
  ["canal:5894856449", "modo caverna | @vaxkoncelos 🦇👹", "canal", "@vaxkoncelos", false, 343],
  ["canal:5689180372", "Teste clonagem", "canal", "", false, 1],
  ["grupo:4479545157", "Novinhas Amadoras 🙂‍↔️", "grupo", "", false, 1842],
  ["grupo:3987480199", "GGSoma Group", "grupo", "", false, 921],
  ["grupo:3993985719", "GG2 Group", "grupo", "", false, 604],
  ["grupo:4391017165", "Comunidade SEVENIA #2", "grupo", "", true, 2311],
  ["grupo:4416879899", "Dividindo a Esposa 🔥", "grupo", "", false, 478],
  ["canal:4373339403", "GG2", "canal", "@gg2vip", false, 5120],
  ["canal:4393985719", "GGSoma", "canal", "@ggsoma", false, 3987],
  ["canal:4413136283", "DORAMA | INARMY 🎥📹", "canal", "@inarmy", false, 1204],
  ["grupo:4423956201", "ruook & Marcos", "grupo", "", false, 2],
  ["grupo:4435276755", "ACESS VIP - VALDIR +18", "grupo", "", false, 733],
  ["canal:4448117729", "🇧🇷 Putaria Novinhas", "canal", "", false, 2871],
  ["canal:4451281071", "teste enviar", "canal", "", false, 3],
  ["canal:4461134533", "MiniDoramaOficial - CATÁLOGO", "canal", "", false, 998],
  ["grupo:4473170001", "Grupo vip", "grupo", "", false, 121],
  ["grupo:4487024549", "𝗢𝗡𝗟𝗬𝗙𝗟𝗜𝗫 - 𝗩𝗜𝗣 🔞", "grupo", "", true, 1644],
  ["canal:4491141475", "Só videos de Corno", "canal", "", true, 887],
];

function demoDados() {
  const itens = [
    { id: 18, tipo: "gif", nome: "IMG_5945.MOV", bytes: 9062101, legenda: "" },
    { id: 14, tipo: "video", nome: "ScreenRecording_12-11-2026 00-44-15_1.mp4", bytes: 769631, legenda: "pix fora do ar deu uma quebradinha mas tamo chegando" },
    { id: 11, tipo: "video", nome: "ScreenRecording_12-10-2026 14-18-32_1.mp4", bytes: 1301385, legenda: "" },
    { id: 10, tipo: "voz", nome: "msg_10.ogg", bytes: 200282, legenda: "" },
    { id: 9, tipo: "video", nome: "IMG_5754.mp4", bytes: 13098275, legenda: "" },
    { id: 8, tipo: "video", nome: "IMG_5753.mp4", bytes: 23394010, legenda: "" },
    { id: 5, tipo: "foto", nome: "msg_5.jpg", bytes: 142643, legenda: "Mais uma noite virada com sucesso 🙏🏻" },
    { id: 4, tipo: "video", nome: "IMG_5632.mp4", bytes: 4718592, legenda: "" },
    { id: 3, tipo: "gif", nome: "IMG_5633.MOV", bytes: 3145728, legenda: "" },
  ];
  return {
    status: {
      ok: true, conectado: true, dialogs: demoCanais.length, regras: 1, jobs: 0, funis: 1,
      conta: { id: "7859838222", nome: "ruook", usuario: "ruook", telefone: "+5511934774580" },
      delays: { preset: "equilibrado", action_min: 1, action_max: 2.5, copy_min: 2, copy_max: 5, download_min: 1.5, download_max: 3.5 },
      presets: {
        seguro: { preset: "seguro", action_min: 2, action_max: 4, copy_min: 5, copy_max: 10, download_min: 3, download_max: 6 },
        equilibrado: { preset: "equilibrado", action_min: 1, action_max: 2.5, copy_min: 2, copy_max: 5, download_min: 1.5, download_max: 3.5 },
        rapido: { preset: "rapido", action_min: 0.4, action_max: 1, copy_min: 1, copy_max: 2, download_min: 0.5, download_max: 1.5 },
      },
      eventos: [
        { id: 4, quando: new Date().toISOString(), tipo: "copia", texto: "envio concluído: 9/9 • 0 erro(s) — Teste clonagem." },
        { id: 3, quando: new Date(Date.now() - 120000).toISOString(), tipo: "copia", texto: "modo caverna → Teste clonagem (Vídeo, 12.5 MB)." },
        { id: 2, quando: new Date(Date.now() - 300000).toISOString(), tipo: "sistema", texto: "ruook conectado ao Telegram." },
        { id: 1, quando: new Date(Date.now() - 360000).toISOString(), tipo: "sistema", texto: "regra \"caverna-vip\" salva e ativa." },
      ],
    },
    dialogs: demoCanais.map(([chave, nome, tipo, usuario, protegido, membros], i) => ({
      chave, nome, tipo, usuario, protegido, membros, papel: i === 1 ? "dono" : "admin",
      id: chave.split(":")[1], acesso: "0",
    })),
    regras: [{
      id: "demo-1", nome: "caverna-vip", origens: ["canal:5894856449"], destinos: ["canal:5689180372"],
      cabecalho: "", rodape: "", pausa: 1.5, links: "", mencoes: "",
      tipos: ["texto", "foto", "video", "audio", "arquivo"],
      semLegenda: false, sincronizar: true, silencioso: true, ativo: true, copiados: 9, falhas: 0,
    }],
    funis: {
      bots: [
        { chave: "bot:1", nome: "Ggsomabot", usuario: "@Ggsomabot" },
        { chave: "bot:2", nome: "SharkBot", usuario: "@SharkBot" },
      ],
      lista: [{ id: "demo-f1", bot: "Ggsomabot", passos: 11, botões: 25, criadoEm: new Date().toISOString() }],
      chave: "",
    },
    zip: { ...P.zip, chave: "canal:5894856449", analise: { itens, scanned: 15, chatTitulo: "modo caverna" }, itens: new Set(itens.map((i) => i.id)) },
    destinos: new Set(["canal:5689180372"]),
  };
}

// ---------- ações ----------
const acoes = {
  async "conectar-ponte"() {
    P.ocupado = "conectar"; P.erro = ""; pintar();
    const achou = await acharPonte();
    if (achou) await atualizarStatus().catch((e) => (P.erro = e.message));
    else P.erro = "Não achei o programa local. Abra o Cloacker.cmd e deixe a janela preta aberta.";
    P.ocupado = ""; pintar();
  },
  async "login-codigo"() {
    const { apiId, apiHash, telefone } = P.login;
    if (!telefone) return avisoLocal("Informe o número com DDI.");
    P.ocupado = "login"; P.erro = ""; pintar();
    try {
      const r = await pedir("/api/tg/login", { metodo: "POST", corpo: { apiId, apiHash, telefone } });
      P.login.loginId = r.loginId; P.login.etapa = "codigo";
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "login-confirmar"() {
    P.ocupado = "login"; P.erro = ""; pintar();
    try {
      await pedir("/api/tg/login/" + P.login.loginId + "/codigo", { metodo: "POST", corpo: { codigo: P.login.codigo, senha: P.login.senha } });
      P.login = { etapa: "dados", apiId: "", apiHash: "", telefone: "", codigo: "", senha: "", loginId: "" };
      await atualizarStatus(); await carregarDialogs(true); await carregarRegras(); await carregarBots();
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "qr-gerar"() {
    P.ocupado = "qr"; P.erro = ""; pintar();
    try { P.qr = await pedir("/api/tg/qr", { metodo: "POST", corpo: { apiId: P.login.apiId, apiHash: P.login.apiHash } }); P.login.etapa = "qr"; }
    catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async sair() {
    if (!confirm("Desconectar a conta do Telegram deste programa?")) return;
    await pedir("/api/tg/sair", { metodo: "POST", corpo: {} });
    P.status = null; P.dialogs = []; P.regras = []; P.zip = { ...P.zip, analise: null, itens: new Set(), chave: "" };
    P.funis = { bots: [], lista: [], chave: "" }; P.aba = "fluxo"; P.etapa = "origem"; P.job = null;
    await atualizarStatus().catch(() => {}); pintar();
  },
  async atualizar() {
    P.ocupado = "atualizar"; pintar();
    await carregarDialogs(true).catch((e) => (P.erro = e.message));
    await carregarRegras().catch(() => {});
    await carregarBots().catch(() => {});
    await carregarFunis().catch(() => {});
    P.ocupado = ""; P.ok = ""; pintar();
  },
  async aba(el) { P.aba = el.dataset.v; P.erro = ""; P.ok = ""; pintar(); },
  async etapa(el) { P.etapa = el.dataset.v; P.erro = ""; pintar(); },
  async filtro(el) { P.filtro = el.dataset.v; pintar(); },
  async origem(el) {
    const v = el.dataset.v;
    if (P.origem === v) { P.origem = ""; pintar(); return; }
    P.origem = v;
    P.etapa = "midias";
    P.zip.chave = v; P.zip.analise = null; P.zip.itens.clear(); P.previaPag = 0;
    pintar();
    if (!v.startsWith("bot:")) await acoes.analisar();
  },
  async destino(el) { const v = el.dataset.v; P.destinos.has(v) ? P.destinos.delete(v) : P.destinos.add(v); pintar(); },
  async proximo() {
    const ordem = ETAPAS.map(([v]) => v);
    const i = ordem.indexOf(P.etapa);
    if (P.etapa === "origem" && !P.origem) return avisoLocal("Escolha o canal ou grupo de origem.");
    if (P.etapa === "midias" && !P.zip.itens.size) return avisoLocal("Marque pelo menos uma mídia.");
    P.etapa = ordem[Math.min(ordem.length - 1, i + 1)];
    P.erro = ""; pintar();
  },
  async "etapa-voltar"() {
    const ordem = ETAPAS.map(([v]) => v);
    const i = ordem.indexOf(P.etapa);
    P.etapa = ordem[Math.max(0, i - 1)]; P.erro = ""; pintar();
  },
  // Desmarcar um tipo também tira da seleção as mídias dele já analisadas.
  async "zip-tipo"(el) {
    const v = el.dataset.v, liga = el.checked;
    liga ? P.zip.tipos.add(v) : P.zip.tipos.delete(v);
    const doTipo = (P.zip.analise?.itens || []).filter((i) => chaveDoTipo(i.tipo) === v);
    for (const i of doTipo) liga ? P.zip.itens.add(i.id) : P.zip.itens.delete(i.id);
    pintar();
  },
  async "zip-repor"() { P.zip.limite = 200; P.zip.tipos = new Set(["photo", "video", "audio", "voice", "document"]); pintar(); },
  async analisar() {
    if (!P.zip.chave) return avisoLocal("Escolha um canal ou grupo para analisar.");
    if (!P.zip.tipos.size) return avisoLocal("Marque pelo menos um tipo de multimédia.");
    P.ocupado = "analisar"; P.erro = ""; pintar();
    try {
      const r = await pedir("/api/tg/analisar", { metodo: "POST", corpo: { chave: P.zip.chave, limite: Number(P.zip.limite) || 200, tipos: [...P.zip.tipos] } });
      P.zip.analise = r;
      P.zip.itens = new Set((r.itens || []).map((i) => i.id));
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "zip-item"(el) {
    const v = Number(el.dataset.v);
    el.checked ? P.zip.itens.add(v) : P.zip.itens.delete(v);
    const pai = el.closest(".pe-item");
    if (pai) pai.classList.toggle("sel", P.zip.itens.has(v));
    pintarContadores();
  },
  async "zip-todos"() {
    const itens = itensVisiveis();
    P.zip.itens = itensEscolhidos().length === itens.length ? new Set() : new Set(itens.map((i) => i.id));
    pintar();
  },
  async "zip-baixar"() {
    if (!P.zip.itens.size) return avisoLocal("Selecione as mídias que quer baixar.");
    P.ocupado = "zip"; P.erro = ""; P.ok = ""; pintar();
    try { P.job = await pedir("/api/tg/exportar", { metodo: "POST", corpo: { chave: P.zip.chave, ids: [...P.zip.itens] } }); }
    catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async enviar() {
    if (!P.destinos.size) return avisoLocal("Marque pelo menos um destino.");
    if (!P.zip.itens.size) return avisoLocal("Selecione as mídias que quer enviar.");
    P.ocupado = "enviar"; P.erro = ""; P.ok = ""; pintar();
    try {
      P.job = await pedir("/api/tg/jobs", {
        metodo: "POST",
        corpo: {
          // já na ordem da prévia, então o motor não precisa reler o canal para ordenar
          origem: P.zip.chave, ids: itensNaOrdem().map((i) => i.id), destinos: [...P.destinos],
          mensagens: P.envio.msgs, cabecalho: P.envio.cabecalho, rodape: P.envio.rodape,
          botao: P.envio.botaoTexto && P.envio.botaoUrl ? { texto: P.envio.botaoTexto, url: P.envio.botaoUrl } : null,
          pausa: Number(P.envio.pausa) || 3, legenda: P.envio.legenda, silencioso: P.envio.silencioso,
          tipos: [...P.zip.tipos],
          ordenarPorTamanho: false,
        },
      });
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async parar() { if (P.job) { P.job = await pedir("/api/tg/jobs/" + P.job.id, { metodo: "DELETE" }); pintar(); } },
  async "modal-novo"() { P.criando = true; pintar(); },
  async "modal-fechar"() { P.criando = false; P.erro = ""; pintar(); },
  async "novo-tipo"(el) { P.novo.tipo = el.dataset.v; pintar(); },
  async "novo-criar"() {
    const { titulo, sobre, tipo } = P.novo;
    if (!titulo.trim()) return avisoLocal("Informe o nome do canal ou grupo.");
    P.ocupado = "novo"; P.erro = ""; pintar();
    try {
      await pedir("/api/tg/canais", { metodo: "POST", corpo: { titulo: titulo.trim(), sobre: sobre.trim(), tipo } });
      P.novo = { titulo: "", sobre: "", tipo: "canal" }; P.criando = false;
      await carregarDialogs(true);
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "regra-nova"() {
    P.regra = {
      nome: "", origens: P.origem ? [P.origem] : [], destinos: [...P.destinos],
      cabecalho: "", rodape: "", pausa: 1.5, links: "", mencoes: "",
      semLegenda: false, sincronizar: false, silencioso: false,
      tipos: TIPOS_REGRA.map(([k]) => k),
    };
    pintar();
  },
  async "regra-editar"(el) {
    const r = P.regras.find((x) => x.id === el.dataset.id);
    if (!r) return;
    P.regra = { ...r, origens: [...r.origens], destinos: [...r.destinos], tipos: [...(r.tipos || [])] };
    pintar();
  },
  async "regra-salvar"() {
    const r = P.regra; if (!r) return;
    if (!r.nome.trim()) return avisoLocal("Dê um nome para a regra.");
    if (!r.origens.length || !r.destinos.length) return avisoLocal("Escolha pelo menos 1 origem e 1 destino.");
    if (!r.tipos.length) return avisoLocal("Marque pelo menos 1 tipo de conteúdo.");
    P.ocupado = "regra"; pintar();
    try {
      await pedir("/api/tg/regras", { metodo: "POST", corpo: r });
      P.regra = null; await carregarRegras(); P.ok = 'Regra "' + r.nome + '" salva e ativa.';
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "regra-teste"(el) {
    P.ocupado = "teste"; P.ok = ""; pintar();
    try {
      const r = await pedir("/api/tg/regras/" + el.dataset.id + "/teste", { metodo: "POST", corpo: {} });
      P.ok = "Teste concluído: " + (r.sent || 0) + " mensagem(ns) copiada(s).";
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "regra-historico"(el) {
    const quantos = Number(prompt("Quantas mídias antigas puxar de cada origem?", "100") || 0);
    if (!quantos) return;
    try {
      const r = await pedir("/api/tg/regras/" + el.dataset.id + "/historico", { metodo: "POST", corpo: { quantos } });
      if (r.job) { P.job = r.job; P.aba = "fluxo"; P.etapa = "envio"; }
      P.erro = "";
    } catch (e) { P.erro = e.message; }
    pintar();
  },
  async "regra-reset"(el) {
    await pedir("/api/tg/regras/" + el.dataset.id + "/reset", { metodo: "POST", corpo: {} }).catch(() => {});
    P.ok = "Falhas zeradas.";
    await carregarRegras(); pintar();
  },
  async "regra-apagar"(el) {
    if (!confirm("Apagar esta regra de espelho?")) return;
    await pedir("/api/tg/regras/" + el.dataset.id, { metodo: "DELETE" });
    await carregarRegras(); pintar();
  },
  async delays() { P.delays = P.delays ? null : { ...(P.status?.delays || {}) }; pintar(); },
  async "delays-preset"(el) { P.delays = { ...(P.status?.presets?.[el.dataset.v] || P.delays) }; pintar(); },
  async "delays-salvar"() {
    if (!P.delays) return;
    const d = await pedir("/api/tg/delays", { metodo: "PUT", corpo: P.delays }).catch((e) => { P.erro = e.message; return null; });
    if (d) { P.delays = null; await atualizarStatus(); P.ok = "Delays de segurança salvos e aplicados."; }
    pintar();
  },
  async "membros-iniciar"() {
    if (!P.membros.chave) return avisoLocal("Selecione um grupo primeiro.");
    P.ocupado = "membros"; P.erro = ""; P.ok = ""; pintar();
    try { P.job = await pedir("/api/tg/membros", { metodo: "POST", corpo: { chave: P.membros.chave, rajada: Number(P.membros.rajada) || 1000 } }); }
    catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "funil-bot"(el) { P.funis.chave = el.dataset.v; pintar(); },
  async "funil-usar"(el) {
    const id = el.dataset.v;
    if (!id) return;
    P.ocupado = "carregar"; P.erro = ""; P.ok = ""; pintar();
    try {
      const f = await pedir("/api/tg/funis/" + encodeURIComponent(id));
      P.bot.funil = f;
      if (f.chave) P.bot.clonando = f.chave;
      P.bot.fluxo = null; P.bot.blocos = 0; P.bot.fluxoBot = ""; P.bot.avisos = [];
      P.aba = "bots";
      P.ok = "Funil de " + (f.bot || "bot") + " carregado: " + (f.percorrido ? (f.resumo?.ramos || 0) + " caminhos" : (f.passos || 0) + " passos") + ".";
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "funil-apagar"(el) {
    const id = el.dataset.v;
    if (!id) return;
    if (!confirm("Apagar este funil salvo? O JSON sai do programa; o fluxo já criado no bot não muda.")) return;
    P.ocupado = "apagar"; P.erro = ""; P.ok = ""; pintar();
    try {
      const r = await pedir("/api/tg/funis/" + encodeURIComponent(id), { metodo: "DELETE" });
      P.funis.lista = r.funis || [];
      if (P.bot.funil && P.bot.funil.id === id) { P.bot.funil = null; P.bot.fluxo = null; P.bot.blocos = 0; P.bot.fluxoBot = ""; }
      P.ok = "Funil apagado.";
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "limpar-eventos"() {
    if (!confirm("Limpar o monitor (telemetria do programa)?")) return;
    P.ocupado = "limpar"; P.erro = ""; P.ok = ""; pintar();
    try {
      const r = await pedir("/api/tg/eventos", { metodo: "DELETE" });
      P.eventos = [];
      P.ok = "Monitor limpo" + (r.apagados ? " (" + r.apagados + " evento(s))" : "") + ".";
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "funil-percorrer"(el) {
    const chave = el.dataset.v;
    if (!chave) return avisoLocal("Escolha um bot.");
    P.aba = "bots"; P.bot.clonando = chave; P.bot.funil = null; P.bot.fluxo = null; P.bot.blocos = 0; P.bot.fluxoBot = ""; P.bot.avisos = [];
    P.ocupado = "percorrer"; P.erro = ""; P.ok = ""; pintar();
    try {
      P.job = await pedir("/api/tg/funil-percorrer", { metodo: "POST", corpo: { chave, profundidade: 3 } });
    } catch (e) { P.erro = e.message; P.ocupado = ""; }
    pintar();
  },
  async "funil-capturar"(el) {
    const chave = el.dataset.v || P.funis.chave;
    if (!chave) return avisoLocal("Escolha um bot.");
    P.ocupado = "funil"; P.erro = ""; pintar();
    try {
      const r = await pedir("/api/tg/funis", { metodo: "POST", corpo: { chave, limite: 300 } });
      P.ok = "Funil capturado: " + (r.funil?.passos || 0) + " passos.";
      await carregarFunis();
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },

  // ---------- criar bot no @BotFather ----------
  async "bot-criar"() {
    const b = P.bot;
    if (!String(b.nome).trim() && P.perfil?.nome) b.nome = P.perfil.nome;
    if (!String(b.usuario).trim()) b.usuario = sugerirArroba(P.perfil?.usuario || b.nome);
    if (String(b.nome).trim().length < 3) return avisoLocal("Dê um nome ao bot (mínimo 3 letras) ou jogue o ZIP do perfil.");
    if (!/^[A-Za-z][A-Za-z0-9_]{2,29}bot$/i.test(String(b.usuario).trim())) return avisoLocal('O @ do bot precisa terminar em "bot" e ter de 5 a 32 caracteres.');
    P.ocupado = "botfather"; P.erro = ""; P.ok = ""; P.bot.passos = []; pintar();
    try {
      const r = await pedir("/api/tg/botfather", {
        metodo: "POST",
        corpo: {
          nome: b.nome.trim(), usuario: b.usuario.trim(),
          descricao: b.descricao.trim(), sobre: b.sobre.trim(),
          foto: P.perfil?.foto?.arquivo || "", origem: P.perfil?.origem || "",
        },
      });
      P.bot.criado = r.bot;
      P.bot.token = r.bot.token;
      P.bot.link = r.bot.link;
      P.bot.usuario = r.bot.usuario;
      P.bot.nome = r.bot.nome;
      P.bot.passos = r.passos || [];
      P.botsCriados = [r.bot, ...P.botsCriados];
      P.ok = "Bot @" + r.bot.usuario + " criado" + (r.bot.foto ? " com a foto do perfil" : "") + ". O token está abaixo.";
      if (P.perfil?.foto && r.bot.foto === false) P.erro = "O @BotFather não aceitou a foto desta vez — o bot está criado, o token serve.";
      // Grupo VIP sai junto: o grupo nasce, o bot entra e vira administrador.
      try {
        const g = await pedir("/api/tg/bot-grupo", { metodo: "POST", corpo: { usuario: r.bot.usuario, titulo: "VIP • " + r.bot.nome } });
        P.bot.grupo = g.grupo || null;
        P.bot.passos = [...(P.bot.passos || []), ...(g.passos || [])];
        P.ok += " Grupo " + (g.grupo?.titulo || "VIP") + " criado e o bot já é administrador" + (g.grupo?.link ? " — " + g.grupo.link : "") + ".";
      } catch (e) {
        P.erro = [P.erro, "O bot está criado; o grupo VIP não saiu: " + e.message].filter(Boolean).join(" ");
      }
      await carregarBots().catch(() => {});
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "perfil-bot"() {
    if (!P.bot.clonando) return avisoLocal("Escolha o bot na lista ao lado.");
    await carregarPerfilDoBot();
  },
  async "bot-foto"() {
    const usuario = P.bot.criado?.usuario || P.bot.usuario;
    if (!usuario) return avisoLocal("Crie ou carregue um bot primeiro.");
    if (!P.perfil?.foto) return avisoLocal("Jogue o ZIP do perfil (ou puxe do bot copiado) para ter uma foto.");
    P.ocupado = "foto"; P.erro = ""; P.ok = ""; pintar();
    try {
      await pedir("/api/tg/bot-foto", { metodo: "POST", corpo: { usuario, foto: P.perfil.foto.arquivo } });
      P.bot.criado = { ...(P.bot.criado || {}), foto: true };
      P.ok = "Foto do perfil aplicada em @" + usuario + ".";
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "perfil-limpar"() {
    P.perfil = { foto: null, nome: "", usuario: "", bio: "", fonte: "", origem: "" };
    P.erro = ""; P.ok = ""; pintar();
  },
  async "bot-sugerir"() {
    const base = String(P.bot.nome || P.perfil?.usuario || P.perfil?.nome || "").trim();
    if (!base) return avisoLocal("Escreva o nome do bot para eu sugerir o @.");
    P.bot.usuario = sugerirArroba(base);
    pintar();
  },
  async "bot-copiar"() {
    if (!P.bot.token) return;
    try { await navigator.clipboard.writeText(P.bot.token); P.ok = "Token copiado."; }
    catch { P.erro = "Selecione o token e copie manualmente."; }
    pintar();
  },
  async "bot-hydra"() {
    if (!P.bot.token) return avisoLocal("Crie o bot primeiro.");
    if (!P.api) return avisoLocal("Abra o Clonador pelo painel do Hydra Scale para adicionar o bot.");
    P.ocupado = "hydra"; P.erro = ""; P.ok = ""; pintar();
    try {
      const r = await P.api("telegram/bots", { metodo: "POST", corpo: { token: P.bot.token, nome: P.bot.criado?.nome || P.bot.nome } });
      P.bot.hydra = r.bot;
      P.bot.hydraBots = [r.bot, ...P.bot.hydraBots.filter((b) => b.id !== r.bot?.id)];
      P.bot.vincular = r.bot?.id || P.bot.vincular;
      P.ok = "Bot @" + (r.bot?.username || P.bot.usuario) + " adicionado no Bot do Telegram do Hydra Scale.";
      // Agora existe o código da plataforma: manda /vincular dentro do grupo (cria
      // o grupo na hora se ele ainda não existir).
      const codigo = r.bot?.codigoAdmin || "";
      if (codigo) {
        try {
          const g = await pedir("/api/tg/bot-grupo", {
            metodo: "POST",
            corpo: { usuario: r.bot.username || P.bot.usuario, codigo, grupoId: P.bot.grupo?.id || "", titulo: "VIP • " + (r.bot.nome || P.bot.nome) },
          });
          P.bot.grupo = g.grupo || P.bot.grupo;
          P.bot.passos = [...(P.bot.passos || []), ...(g.passos || [])];
          P.ok += g.vinculado ? " Grupo VIP vinculado (bot admin + /vincular enviado)." : " Grupo VIP pronto; o /vincular não saiu.";
        } catch (e) {
          P.bot.avisos = [...(P.bot.avisos || []), "Vincular grupo: " + e.message];
        }
      }
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "bot-pendencias"() {
    if (!P.api) return avisoLocal("Abra pelo painel do Hydra Scale para conferir as pendências.");
    P.ocupado = "hydra"; P.erro = ""; P.ok = ""; pintar();
    try {
      await carregarHydra();
      const dono = P.bot.hydraBots.find((x) => x.id === P.bot.vincular);
      const n = (dono?.problemas || []).length;
      P.ok = dono ? (n ? n + " pendência(s) em @" + dono.username + "." : "Nenhuma pendência em @" + dono.username + ".") : "Escolha o bot.";
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "bot-codigo"(el) {
    const comando = "/vincular " + el.dataset.v;
    try {
      await navigator.clipboard.writeText(comando);
      P.ok = "Comando copiado: " + comando + " — cole no grupo VIP com o bot como administrador.";
    } catch { P.erro = "Copie à mão: " + comando; }
    pintar();
  },
  // Cria o grupo (se ainda não existe), põe o bot como admin e manda o /vincular.
  async "bot-grupo"() {
    const dono = P.bot.hydraBots.find((x) => x.id === P.bot.vincular) || P.bot.hydra || null;
    if (!dono && !P.bot.usuario) return avisoLocal("Escolha o bot na lista.");
    P.ocupado = "grupo"; P.erro = ""; P.ok = ""; pintar();
    try {
      const g = await pedir("/api/tg/bot-grupo", {
        metodo: "POST",
        corpo: {
          usuario: dono?.username || P.bot.usuario,
          codigo: dono?.codigoAdmin || "",
          grupoId: P.bot.grupo?.id || "",
          titulo: "VIP • " + (dono?.nome || P.bot.nome || "Acesso"),
        },
      });
      P.bot.grupo = g.grupo || P.bot.grupo;
      P.bot.passos = [...(P.bot.passos || []), ...(g.passos || [])];
      P.ok = "Grupo " + (g.grupo?.titulo || "VIP") + ": bot como administrador" + (g.vinculado ? " e /vincular enviado." : " (o /vincular não saiu).") + (g.grupo?.link ? " " + g.grupo.link : "");
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "bot-usar"(el) {
    const b = P.botsCriados.find((x) => x.id === el.dataset.v);
    if (!b) return;
    P.bot = { ...P.bot, criado: b, token: b.token, link: b.link, usuario: b.usuario, nome: b.nome, passos: [] };
    P.erro = ""; P.ok = "Token de @" + b.usuario + " carregado."; pintar();
  },
  async "bot-reset"() {
    P.bot = { nome: "", usuario: "", descricao: "", sobre: "", token: "", link: "", criado: null, passos: [], hydra: null, fluxo: null, clonando: "", funil: null, avisos: [] };
    P.perfil = { foto: null, nome: "", usuario: "", bio: "", fonte: "", origem: "" };
    P.erro = ""; P.ok = ""; pintar();
  },
  async "bot-escolher"(el) {
    const antes = P.bot.clonando;
    P.bot.clonando = P.bot.clonando === el.dataset.v ? "" : el.dataset.v;
    P.bot.funil = null; P.bot.fluxo = null; P.bot.blocos = 0; P.bot.fluxoBot = ""; P.bot.avisos = []; pintar();
    // Trocar de bot não pode deixar a foto/nome do anterior na prévia.
    if (P.bot.clonando !== antes) P.perfil = { foto: null, nome: "", usuario: "", bio: "", fonte: "", origem: "" };
    if (P.bot.clonando) await carregarPerfilDoBot({ silencioso: true });
    pintar();
  },
  async "bot-clonar"() {
    const chave = P.bot.clonando;
    if (!chave) return avisoLocal("Escolha um bot para clonar.");
    P.ocupado = "clonar"; P.erro = ""; P.ok = ""; pintar();
    try {
      const r = await pedir("/api/tg/funis", { metodo: "POST", corpo: { chave, limite: 300 } });
      P.bot.funil = r.funil || null;
      P.ok = "Funil extraído: " + (r.funil?.passos || 0) + " passos.";
      await carregarFunis().catch(() => {});
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
  async "bot-percorrer"() {
    const chave = P.bot.clonando;
    if (!chave) return avisoLocal("Escolha um bot.");
    P.ocupado = "percorrer"; P.erro = ""; P.ok = ""; P.bot.funil = null; P.bot.fluxo = null; P.bot.blocos = 0; P.bot.fluxoBot = ""; P.bot.avisos = []; pintar();
    try {
      P.job = await pedir("/api/tg/funil-percorrer", { metodo: "POST", corpo: { chave, profundidade: 3 } });
    } catch (e) { P.erro = e.message; P.ocupado = ""; }
    pintar();
  },
  async "bot-fluxo"() {
    const f = P.bot.funil;
    if (!f) return avisoLocal("Extraia o funil primeiro.");
    if (!P.api) return avisoLocal("Abra o Clonador pelo painel do Hydra Scale para criar o fluxo.");
    P.ocupado = "fluxo"; P.erro = ""; P.ok = ""; pintar();
    try {
      const { converterFunil } = await import("./telegram-clonar.mjs?v=2");
      const meta = metaDoFunil(f, P.bot.criado);
      // Sobe as mídias que o percorrer baixou: o fluxo nasce com foto/vídeo e sem pendência.
      const envio = await subirMidiasDoFunil(f, (texto) => { P.ok = texto; pintar(); });
      const fotoUrl = await subirFotoDoBot(P.perfil?.foto).catch(() => "");
      const conv = converterFunil(meta, { urls: envio.urls, fotoUrl });
      const nome = String(conv.nome || P.bot.criado?.nome || "Funil clonado").slice(0, 40);
      // Follow-up automático já ligado: 10/20/30/60/120/240 min, depois 8 h e 16 h;
      // às 24 h sem pagar entra o desconto. Sem depender do lead clicar em nada.
      // O upsell automático segue a mesma cadência depois do pagamento.
      const config = {
        ...conv.config,
        followupAuto: true,
        upsellAuto: true,
        followupMinutos: [10, 20, 30, 60, 120, 240, 480, 960],
        upsellMinutos: [10, 20, 30, 60, 120, 240, 480, 960],
      };
      // Se o bot escolhido já tem fluxo, conserta esse em vez de criar outro (é o
      // caso do fluxo que nasceu com as mídias pendentes).
      const alvoBot = P.bot.hydraBots.find((b) => b.id === (P.bot.vincular || P.bot.hydra?.id)) || null;
      const idExistente = P.bot.fluxo?.id || alvoBot?.fluxoId || "";
      const r = idExistente
        ? await P.api("telegram/fluxos/" + idExistente, { metodo: "PUT", corpo: { nome, config } })
        : await P.api("telegram/fluxos", { metodo: "POST", corpo: { nome, config } });
      const fluxo = r.fluxo || { id: idExistente, config };
      P.bot.fluxo = fluxo;
      P.bot.blocos = fluxo?.config?.grafo?.nos?.length || 0;
      P.bot.avisos = [...(conv.avisos || [])];
      if (envio.falhas) P.bot.avisos.push(envio.falhas + " mídia(s) não subiram: " + (envio.motivos || []).slice(0, 3).join(" · "));
      let recado = (idExistente ? 'Fluxo "' : 'Fluxo "') + nome + '" ' + (idExistente ? "atualizado" : "criado") + " no Bot do Telegram" + (P.bot.blocos ? " com " + P.bot.blocos + " blocos" : "") + (envio.feitos ? " e " + envio.feitos + " mídia(s)" : "") + ".";
      const alvo = P.bot.vincular || P.bot.hydra?.id;
      if (alvo) {
        await P.api("telegram/bots/" + alvo, { metodo: "PUT", corpo: { fluxoId: fluxo.id } });
        const dono = P.bot.hydraBots.find((b) => b.id === alvo);
        P.bot.fluxoBot = dono?.username || "";
        recado += " Já vinculado ao bot" + (dono?.username ? " @" + dono.username : "") + ".";
      } else {
        recado += " Escolha o bot acima para vincular.";
      }
      recado += " Follow-up automático ligado (10/20/30/60/120/240 min, 8 h, 16 h e desconto às 24 h) e o upsell automático segue a mesma cadência depois do pagamento.";
      P.ok = recado;
    } catch (e) { P.erro = e.message; }
    P.ocupado = ""; pintar();
  },
};

function avisoLocal(texto) { P.erro = texto; pintar(); }

// ---------- desenho ----------
// `suave` é o redesenho do relógio (a cada 3 s): não mexe na tela se nada mudou e,
// com alguém digitando, troca só as áreas ao vivo (progresso e monitor).
let pintado = { raiz: null, html: "" };
const CAMPO_TEXTO = "textarea, select, input:not([type=checkbox]):not([type=file])";
const chaveDoCampo = (el) => ["campo", "i", "regra", "novo", "bot", "delay", "act", "v"]
  .filter((k) => el.dataset[k] !== undefined).map((k) => "[data-" + k + '="' + CSS.escape(el.dataset[k]) + '"]').join("");

function pintar(suave = false) {
  const raiz = document.getElementById("tgcRaiz");
  if (!raiz) return;
  const html = !P.base ? semPonte() : !P.status?.conectado ? loginTela() : painel();
  const foco = raiz.contains(document.activeElement) ? document.activeElement : null;
  if (suave && pintado.raiz === raiz) {
    if (pintado.html === html) return;
    if (foco?.matches(CAMPO_TEXTO)) {
      const novo = document.createElement("template");
      novo.innerHTML = html;
      for (const el of raiz.querySelectorAll("[data-vivo]")) {
        const par = novo.content.querySelector('[data-vivo="' + el.dataset.vivo + '"]');
        if (par && par.innerHTML !== el.innerHTML) el.innerHTML = par.innerHTML;
      }
      return;
    }
  }
  const rolagem = {};
  for (const el of raiz.querySelectorAll("[data-rolagem]")) rolagem[el.dataset.rolagem] = el.scrollTop;
  const seletor = foco ? chaveDoCampo(foco) : "";
  let cursor = null;
  try { if (foco && foco.selectionStart != null) cursor = [foco.selectionStart, foco.selectionEnd]; } catch {}
  raiz.innerHTML = html;
  pintado = { raiz, html };
  for (const el of raiz.querySelectorAll("[data-rolagem]")) {
    const v = rolagem[el.dataset.rolagem];
    if (v) el.scrollTop = v;
  }
  const volta = seletor ? raiz.querySelector(foco.tagName.toLowerCase() + seletor) : null;
  if (volta) {
    volta.focus({ preventScroll: true });
    try { if (cursor) volta.setSelectionRange(...cursor); } catch {}
  }
  ligar(raiz);
  carregarMiniaturas();
}

// Atualiza só os números do rodapé (sem redesenhar a lista inteira).
function pintarContadores() {
  const sel = itensEscolhidos();
  const total = sel.reduce((s, i) => s + (i.bytes || 0), 0);
  for (const el of document.querySelectorAll("[data-contador=midias]")) el.textContent = sel.length + " mídia" + (sel.length === 1 ? "" : "s") + " • " + brl(total);
  for (const el of document.querySelectorAll("[data-contador=botao]")) el.textContent = "Enviar " + sel.length + " → " + P.destinos.size;
  const todos = document.querySelector("[data-act=zip-todos]");
  if (todos && P.zip.analise) todos.textContent = sel.length === itensVisiveis().length ? "Desmarcar tudo" : "Marcar tudo";
  const resumo = document.querySelector("#tgcRaiz [data-contador=resumo]");
  if (resumo) resumo.textContent = resumoMidias();
  const zip = document.querySelector("#tgcRaiz [data-act=zip-baixar]");
  if (zip) zip.disabled = !!P.ocupado || !sel.length;
}

function resumoMidias() {
  if (!P.zip.analise) return "A lista aparece depois da análise.";
  const sel = itensEscolhidos();
  return sel.length + " de " + itensVisiveis().length + " selecionadas • " + brl(sel.reduce((s, i) => s + (i.bytes || 0), 0)) + " • " + (P.zip.analise.scanned || 0) + " msgs lidas";
}

function selo(texto, tom) { return '<span class="pe-selo ' + (tom || "") + '">' + esc(texto) + "</span>"; }

// Estado vazio padrão (ícone + recado).
function vazio(ic, texto) {
  return '<div class="pe-vazio"><span class="pe-vazio-ico">' + ico(ic, 22) + "</span><p>" + esc(texto) + "</p></div>";
}

function topo(sub) {
  const c = P.status?.conta;
  const presets = P.status?.delays?.preset || "equilibrado";
  const direita = P.status?.conectado
    ? '<span class="pe-conta-pill">' + '<span class="pe-avatar">' + esc((String(c?.nome || "T").match(/[\p{L}\p{N}]/u)?.[0] || "T").toUpperCase()) + "</span>"
      + '<span class="pe-conta-pill-txt">' + esc(c?.nome || "conta") + "<small>" + esc(c?.telefone || "") + "</small></span>"
      + '<button class="pe-icone" data-act="sair" title="Desconectar conta">' + ico("logout", 15) + "</button></span>"
    : '<button class="pe-btn pe-prim" data-act="aba" data-v="fluxo">' + ico("plus", 15) + "Adicionar Telegram</button>";
  return '<header class="pe-topo">'
    + '<div class="pe-marca">' + carinha("clonar", 42)
    + "<div><h2>Clonador Telegram</h2><small>" + esc(sub) + "</small></div></div>"
    + '<div class="pe-pills">'
    + '<span class="pe-pill ok"><i></i>MTProto ativo</span>'
    + '<button class="pe-btn" data-act="delays">' + ico("clock", 14) + "Delays · " + esc(presets) + "</button>"
    + '<button class="pe-btn pe-icone" data-act="atualizar" title="Atualizar canais"' + (P.ocupado ? " disabled" : "") + ">" + ico("refresh", 15) + "</button>"
    + direita + "</div></header>";
}

function barraPlano() {
  const c = P.status?.conta;
  const item = (rot, val) => '<span class="pe-plano-item"><b>' + val + "</b>" + rot + "</span>";
  return '<div class="pe-plano">'
    + '<span class="pe-plano-tag">' + ico("lock", 12) + "Local</span>"
    + item("canais", mil(P.dialogs.length))
    + item("regras", mil(P.regras.length))
    + item("funis", mil(P.funis.lista.length))
    + '<span class="pe-esp"></span>'
    + (c?.usuario ? '<span class="pe-plano-user">@' + esc(String(c.usuario)) + "</span>" : "")
    + "</div>";
}

function cartaoConta() {
  const c = P.status?.conta, d = P.status?.delays || {};
  const faixa = (tit, a, b) => '<div class="pe-faixa"><small>' + tit + "</small><b>" + seg(a) + "–" + seg(b) + "s</b></div>";
  return '<section class="pe-card pe-conta-card">'
    + '<div class="pe-conta-info"><span class="pe-avatar grande">' + esc((String(c?.nome || "T").match(/[\p{L}\p{N}]/u)?.[0] || "T").toUpperCase()) + "</span>"
    + "<div><b>" + esc(c?.nome || "conta") + '</b><small>' + esc(c?.telefone || "") + "</small></div>"
    + '<span class="pe-online"><i></i>Online 24/7</span></div>'
    + '<div class="pe-faixas">' + faixa("ações", d.action_min, d.action_max) + faixa("cópias", d.copy_min, d.copy_max) + faixa("downloads", d.download_min, d.download_max) + "</div>"
    + "</section>";
}

function stepper() {
  const ordem = ETAPAS.map(([v]) => v);
  const atual = ordem.indexOf(P.etapa);
  const feito = (v) => v === "origem" ? !!P.origem : v === "midias" ? P.zip.itens.size > 0 : v === "destinos" ? P.destinos.size > 0 : false;
  const dica = (v) => v === "origem" ? (P.origem ? nomeCurto(P.origem) : "escolher")
    : v === "midias" ? (P.zip.analise ? itensEscolhidos().length + " de " + itensVisiveis().length : "analisar")
      : v === "destinos" ? (P.destinos.size ? P.destinos.size + " marcado(s)" : "escolher")
        : "revisar";
  return '<nav class="pe-stepper" aria-label="Etapas da clonagem">'
    + ETAPAS.map(([v, rot], i) => {
      const on = i === atual, ok = feito(v) && !on;
      return '<button class="pe-passo' + (on ? " on" : "") + (ok ? " ok" : "") + '" data-act="etapa" data-v="' + v + '"'
        + (i > atual + 0 && !feito(ordem[i - 1]) && i !== atual ? "" : "") + ">"
        + '<span class="pe-passo-n">' + (ok ? ico("check", 13) : i + 1) + "</span>"
        + '<span class="pe-passo-txt"><b>' + rot + "</b><small>" + esc(dica(v)) + "</small></span>"
        + (i < ETAPAS.length - 1 ? '<span class="pe-passo-linha" aria-hidden="true"></span>' : "")
        + "</button>";
    }).join("")
    + "</nav>";
}

function telaFluxo() {
  const corpo = P.etapa === "origem" ? etapaOrigem() : P.etapa === "midias" ? etapaMidias() : P.etapa === "destinos" ? etapaDestinos() : etapaEnvio();
  return stepper() + corpo;
}

// ---- etapa 1 ----
function etapaOrigem() {
  const filtrados = P.dialogs.filter((d) => {
    if (P.filtro === "protegidos" && !d.protegido) return false;
    if (P.filtro === "livres" && d.protegido) return false;
    return !P.busca || (d.nome + " " + (d.usuario || "")).toLowerCase().includes(P.busca.toLowerCase());
  });
  const linhas = filtrados.map((d) => {
    const sel = P.origem === d.chave;
    return '<button class="pe-canal' + (sel ? " sel" : "") + '" data-act="origem" data-v="' + esc(d.chave) + '">'
      + '<span class="pe-canal-marca">' + ico(d.tipo === "bot" ? "bot" : d.tipo === "canal" ? "send" : "users", 16) + "</span>"
      + '<span class="pe-canal-txt"><b>' + esc(d.nome) + "</b><small>" + (d.tipo === "canal" ? "CANAL" : d.tipo === "bot" ? "BOT" : "GRUPO")
      + (d.membros ? " • " + mil(d.membros) + " membros" : "") + (d.papel ? " • " + esc(d.papel) : "") + "</small></span>"
      + (d.protegido ? selo("protegido", "amber") : "")
      + '<span class="pe-canal-acao">' + (sel ? ico("check", 15) : ico("arrow", 15)) + "</span></button>";
  }).join("");
  return '<section class="pe-card pe-etapa-card">'
    + '<header class="pe-etapa-topo">'
    + titulo("clonar", "Etapa 1", "De onde vamos copiar", "Escolha o canal ou grupo de origem. A conta vê tudo em que você é dono, admin ou membro.")
    + '<button class="pe-btn" data-act="atualizar"' + (P.ocupado ? " disabled" : "") + ">" + ico("refresh", 14) + "Atualizar</button></header>"
    + '<div class="pe-filtros">'
    + '<label class="pe-busca">' + ico("search", 15) + '<input data-campo="busca" value="' + esc(P.busca) + '" placeholder="Buscar por nome ou @usuário" autocomplete="off"></label>'
    + '<div class="pe-segmento">'
    + '<button class="' + (P.filtro === "todos" ? "on" : "") + '" data-act="filtro" data-v="todos">Todos</button>'
    + '<button class="' + (P.filtro === "livres" ? "on" : "") + '" data-act="filtro" data-v="livres">' + ico("unlock", 12) + "Livres</button>"
    + '<button class="' + (P.filtro === "protegidos" ? "on" : "") + '" data-act="filtro" data-v="protegidos">' + ico("lock", 12) + "Protegidos</button></div>"
    + '<button class="pe-btn pe-prim" data-act="modal-novo">' + ico("plus", 14) + "Criar canal/grupo</button>"
    + "</div>"
    + '<div class="pe-rolagem" data-rolagem="canais">' + (linhas || vazio("folder", "Nenhum canal com esse filtro.")) + "</div>"
    + "</section>";
}

// ---- etapa 2 ----
function etapaMidias() {
  const itens = itensVisiveis();
  const selecionados = itensEscolhidos();
  const total = selecionados.reduce((s, i) => s + (i.bytes || 0), 0);
  const c = canalDe(P.zip.chave);
  const tipos = TIPOS_MIDIA.map(([v, ic, rot]) =>
    '<label class="pe-chip' + (P.zip.tipos.has(v) ? " on" : "") + '"><input type="checkbox"' + (P.zip.tipos.has(v) ? " checked" : "") + ' data-act="zip-tipo" data-v="' + v + '">' + ico(ic, 14) + esc(rot) + "</label>").join("");
  const lista = itens.map((i) => '<label class="pe-item' + (P.zip.itens.has(i.id) ? " sel" : "") + '">'
    + '<input type="checkbox"' + (P.zip.itens.has(i.id) ? " checked" : "") + ' data-act="zip-item" data-v="' + i.id + '">'
    + '<span class="pe-item-ico">' + ico(ICONE_TIPO[i.tipo] || "file", 15) + "</span>"
    + '<span class="pe-item-nome">' + esc(i.nome) + (i.legenda ? "<small>" + esc(i.legenda.slice(0, 80)) + "</small>" : "") + "</span>"
    + '<span class="pe-item-tam">' + brl(i.bytes) + "</span></label>").join("");
  return '<section class="pe-card pe-etapa-card">'
    + '<header class="pe-etapa-topo">'
    + titulo("clonar", "Etapa 2", "O que vamos copiar",
      "De <b>" + esc(c?.nome || "escolha um canal") + "</b>. Marque os tipos, analise e escolha as mídias.")
    + '<button class="pe-btn" data-act="etapa" data-v="origem">' + ico("back", 14) + "Trocar origem</button></header>"
    + '<div class="pe-controles">'
    + '<label class="pe-campo curto">Mensagens a ler<input data-campo="zipLimite" type="number" min="10" max="5000" value="' + P.zip.limite + '"></label>'
    + '<div class="pe-campo cresce">Tipos de multimédia<div class="pe-chips">' + tipos + "</div></div>"
    + '<button class="pe-btn pe-prim" data-act="analisar"' + (P.ocupado ? " disabled" : "") + ">" + ico(P.ocupado === "analisar" ? "refresh" : "search", 14) + (P.ocupado === "analisar" ? "Analisando…" : "Analisar") + "</button>"
    + "</div>"
    + '<div class="pe-subtopo"><span class="pe-subtopo-txt" data-contador="resumo">' + esc(resumoMidias()) + "</span>"
    + (itens.length ? '<button class="pe-btn sm" data-act="zip-todos">' + (selecionados.length === itens.length ? "Desmarcar tudo" : "Marcar tudo") + "</button>" : "")
    + "</div>"
    + '<div class="pe-rolagem" data-rolagem="midias">' + (lista || vazio("image", P.ocupado === "analisar" ? "Lendo as mensagens do canal…" : P.zip.analise ? "Nenhuma mídia dos tipos marcados. Marque outro tipo e toque em Analisar." : "Sem mídia analisada ainda. Toque em Analisar.")) + "</div>"
    + '<footer class="pe-etapa-pe">'
    + '<div class="pe-contagem">' + ico("image", 14) + '<span data-contador="midias">' + selecionados.length + " mídia" + (selecionados.length === 1 ? "" : "s") + " • " + brl(total) + "</span></div>"
    + '<div class="pe-acoes-pe">'
    + '<button class="pe-btn" data-act="zip-baixar"' + (P.ocupado || !selecionados.length ? " disabled" : "") + ">" + ico("download", 14) + "Baixar ZIP</button>"
    + '<button class="pe-btn pe-prim" data-act="proximo">Escolher destinos' + ico("arrow", 14) + "</button>"
    + "</div></footer>"
    + progressoJob()
    + "</section>";
}

// ---- etapa 3 ----
function etapaDestinos() {
  const lista = P.dialogs.filter((d) => d.tipo !== "bot" && d.chave !== P.origem).map((d) => {
    const sel = P.destinos.has(d.chave);
    return '<button class="pe-canal' + (sel ? " sel" : "") + '" data-act="destino" data-v="' + esc(d.chave) + '">'
      + '<span class="pe-canal-marca">' + ico("send", 16) + "</span>"
      + '<span class="pe-canal-txt"><b>' + esc(d.nome) + "</b><small>" + (d.tipo === "canal" ? "CANAL" : "GRUPO")
      + (d.membros ? " • " + mil(d.membros) + " membros" : "") + (d.papel && d.papel !== "membro" ? " • " + esc(d.papel) : "") + "</small></span>"
      + (d.protegido ? selo("protegido", "amber") : "")
      + '<span class="pe-canal-check">' + (sel ? ico("check", 14) : "") + "</span></button>";
  }).join("");
  const escolhidos = [...P.destinos].map((ch) => '<span class="pe-escolhido">' + ico("send", 12) + esc(nomeCurto(ch)) + "</span>").join("");
  return '<section class="pe-card pe-etapa-card">'
    + '<header class="pe-etapa-topo">'
    + titulo("clonar", "Etapa 3", "Para onde vai", "Pode marcar mais de um destino. Cada cópia respeita a pausa de segurança entre envios.")
    + '<button class="pe-btn" data-act="etapa" data-v="midias">' + ico("back", 14) + "Voltar às mídias</button></header>"
    + (escolhidos ? '<div class="pe-escolhidos">' + escolhidos + "</div>" : "")
    + '<div class="pe-rolagem" data-rolagem="destinos">' + (lista || '<div class="pe-vazio"><p>Nenhum outro canal disponível.</p></div>') + "</div>"
    + '<footer class="pe-etapa-pe">'
    + '<div class="pe-contagem">' + ico("send", 14) + "<span>" + P.destinos.size + " destino" + (P.destinos.size === 1 ? "" : "s") + " marcado" + (P.destinos.size === 1 ? "" : "s") + "</span></div>"
    + '<div class="pe-acoes-pe"><button class="pe-btn pe-prim" data-act="proximo">Revisar envio' + ico("arrow", 14) + "</button></div>"
    + "</footer></section>";
}

// ---- etapa 4 ----
// Prévia: mesma montagem de texto que o motor usa em rodarJob (cabeçalho,
// mensagem em rodízio, legenda original e rodapé, separados por linha em branco).
const POR_PAGINA = 6;
function legendaFinal(item, n) {
  const e = P.envio;
  const modelos = e.msgs.filter((m) => m.trim());
  const dados = {
    nome: nomeCurto(P.zip.chave), origem: nomeCurto(P.zip.chave), tipo: NOME_TIPO[item.tipo] || "", n: n + 1,
    data: new Date().toLocaleDateString("pt-BR"), destino: P.destinos.size ? nomeCurto([...P.destinos][0]) : "",
  };
  const modelo = modelos.length
    ? modelos[n % modelos.length].replace(/\{(nome|tipo|data|n|origem|destino)\}/gi, (_, k) => dados[k.toLowerCase()] ?? "") : "";
  return [e.cabecalho, modelo, e.legenda === "nenhuma" ? "" : item.legenda, e.rodape]
    .map((t) => (t || "").trim()).filter(Boolean).join("\n\n");
}

const origemProtegida = () => !!canalDe(P.zip.chave)?.protegido;
const chaveMini = (item) => P.zip.chave + "|" + item.id;

function quadroMidia(item) {
  const mini = P.minis.get(chaveMini(item));
  const rotulo = '<span class="pe-pv-tipo">' + esc(NOME_TIPO[item.tipo] || item.tipo) + " • " + brl(item.bytes) + "</span>";
  if (["voz", "audio", "arquivo"].includes(item.tipo)) {
    return '<div class="pe-pv-arq"><span>' + ico(ICONE_TIPO[item.tipo] || "file", 18) + "</span><div><b>" + esc(item.nome) + "</b>" + rotulo + "</div></div>";
  }
  const recado = item.protegido || origemProtegida() ? "Sem miniatura: origem protegida" : mini === "carregando" ? "Carregando…" : "Sem miniatura";
  const toca = item.tipo === "video" || item.tipo === "gif" ? '<i class="pe-pv-play">' + ico("play", 20) + "</i>" : "";
  return '<div class="pe-pv-midia">'
    + (mini?.url ? '<img src="' + esc(mini.url) + '" alt="' + esc(item.nome) + '">' + toca
      : '<div class="pe-pv-vazia">' + ico(ICONE_TIPO[item.tipo] || "image", 24) + "<small>" + recado + "</small></div>")
    + rotulo + "</div>";
}

const paginaPrevia = () => {
  const itens = itensNaOrdem();
  const paginas = Math.max(1, Math.ceil(itens.length / POR_PAGINA));
  P.previaPag = Math.min(Math.max(0, P.previaPag), paginas - 1);
  const ini = P.previaPag * POR_PAGINA;
  return { itens, paginas, ini, vistos: itens.slice(ini, ini + POR_PAGINA) };
};

function previaHtml() {
  const { itens, paginas, ini, vistos } = paginaPrevia();
  if (!itens.length) return vazio("image", "Escolha as mídias na etapa 2 para ver a prévia aqui.");
  const botao = P.envio.botaoTexto.trim() && P.envio.botaoUrl.trim()
    ? '<div class="pe-pv-botao">' + esc(P.envio.botaoTexto) + "</div>" : "";
  const balao = (item, i) => {
    const texto = legendaFinal(item, ini + i);
    return '<div class="pe-pv-msg"><div class="pe-pv-balao">' + quadroMidia(item)
      + (texto ? '<p class="pe-pv-texto">' + esc(texto) + "</p>" : "") + "</div>" + botao + "</div>";
  };
  return (P.semRotaMini ? '<p class="pe-nada">Para ver as miniaturas, atualize o programa local.</p>' : "")
    + '<div class="pe-pv-conversa" data-rolagem="previa">' + vistos.map(balao).join("") + "</div>"
    + '<div class="pe-pv-nav"><button class="pe-btn sm" data-act="previa-pag" data-v="-1"' + (P.previaPag ? "" : " disabled") + ">" + ico("back", 13) + "Anteriores</button>"
    + "<span>" + (ini + 1) + "–" + (ini + vistos.length) + " de " + itens.length + "</span>"
    + '<button class="pe-btn sm" data-act="previa-pag" data-v="1"' + (P.previaPag < paginas - 1 ? "" : " disabled") + ">Próximas" + ico("arrow", 13) + "</button></div>";
}

// Redesenha só a prévia (enquanto a pessoa digita o resto fica parado).
function atualizarPrevia() {
  const el = document.querySelector("#tgcRaiz [data-previa]");
  if (!el) return;
  const antes = el.querySelector("[data-rolagem]")?.scrollTop || 0;
  el.innerHTML = previaHtml();
  const conversa = el.querySelector("[data-rolagem]");
  if (conversa) conversa.scrollTop = antes;
  carregarMiniaturas();
}

// Busca só as miniaturas da página visível, uma por vez. Origem protegida não é baixada.
let buscandoMinis = false;
async function carregarMiniaturas() {
  if (buscandoMinis || P.semRotaMini || DEMO || !P.base || !document.querySelector("#tgcRaiz [data-previa]") || origemProtegida()) return;
  buscandoMinis = true;
  try {
    for (;;) {
      const item = paginaPrevia().vistos.find((i) => !i.protegido && ["foto", "video", "gif", "sticker"].includes(i.tipo) && !P.minis.has(chaveMini(i)));
      if (!item || P.semRotaMini || !document.querySelector("#tgcRaiz [data-previa]")) break;
      const k = chaveMini(item);
      P.minis.set(k, "carregando");
      try {
        const r = await fetch(P.base + "/api/tg/miniatura", {
          method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chave: P.zip.chave, id: item.id }),
        });
        if (r.ok) P.minis.set(k, { url: URL.createObjectURL(await r.blob()) });
        else {
          P.minis.set(k, "sem");
          const erro = await r.json().catch(() => ({}));
          // programa antigo: a rota não existe (404 sem código)
          if (r.status === 404 && !erro.codigo) { P.semRotaMini = true; P.minis.clear(); }
        }
      } catch { P.minis.set(k, "sem"); }
      const alvo = document.querySelector("#tgcRaiz [data-previa]");
      if (alvo) {
        const topo = alvo.querySelector("[data-rolagem]")?.scrollTop || 0;
        alvo.innerHTML = previaHtml();
        const conversa = alvo.querySelector("[data-rolagem]");
        if (conversa) conversa.scrollTop = topo;
      }
    }
  } finally { buscandoMinis = false; }
}

function etapaEnvio() {
  const itens = itensEscolhidos();
  const total = itens.reduce((s, i) => s + (i.bytes || 0), 0);
  const j = P.job;
  const itensLog = (j?.log || []).slice(0, 40);
  const msgs = P.envio.msgs.map((m, i) => '<div class="pe-msg"><textarea data-campo="msg" data-i="' + i + '" rows="3" aria-label="Mensagem ' + (i + 1) + '" placeholder="Ex.: {nome}, mídia nova no VIP">' + esc(m) + "</textarea>"
    + (P.envio.msgs.length > 1 ? '<button class="pe-btn pe-icone" data-act="msg-del" data-v="' + i + '" title="Remover">' + ico("close", 14) + "</button>" : "") + "</div>").join("");
  const destinos = [...P.destinos].map((ch) => '<span class="pe-escolhido">' + ico("send", 12) + esc(nomeCurto(ch)) + "</span>").join("");
  const origem = P.dialogs.find((d) => d.chave === P.zip.chave) || null;
  const algumaProtegida = itens.some((i) => i.protegido);
  const avisoProtegido = (origem?.protegido || algumaProtegida)
    ? '<div class="pe-aviso alerta">' + ico("shield", 14) + "<span>Origem protegida: o dono ligou <b>Restringir salvamento</b>, então estas mídias não podem ser enviadas daqui. Se o canal for seu, desligue a restrição no Telegram e analise de novo.</span></div>"
    : "";
  return '<div class="pe-duas">'
    + '<section class="pe-card pe-etapa-card">'
    + '<header class="pe-etapa-topo">'
    + titulo("clonar", "Etapa 4", "Revisar e enviar", "Confira o resumo. O envio roda no seu programa local, com pausa entre as mensagens.")
    + '<button class="pe-btn" data-act="etapa" data-v="destinos">' + ico("back", 14) + "Destinos</button></header>"
    + '<div class="pe-resumo">'
    + '<div class="pe-resumo-bloco"><small>Origem</small><b>' + esc(nomeCurto(P.zip.chave)) + "</b></div>"
    + '<span class="pe-resumo-seta">' + ico("arrow", 18) + "</span>"
    + '<div class="pe-resumo-bloco"><small>Destinos</small><div class="pe-escolhidos">' + (destinos || "<b>nenhum</b>") + "</div></div>"
    + "</div>"
    + '<div class="pe-resumo-nums"><span>' + itens.length + " mídias</span><span>" + brl(total) + "</span><span>pausa " + seg(P.envio.pausa) + "s</span></div>"
    + avisoProtegido
    + '<div class="pe-bloco"><div class="pe-bloco-topo"><b>Mensagens enviadas com a mídia</b><small>Variáveis: {nome} {tipo} {n} {data}</small></div>'
    + (P.envio.msgs.length > 1 ? '<p class="pe-nada">As mensagens se revezam: cada mídia leva uma, na ordem da lista.</p>' : "")
    + msgs + '<button class="pe-btn sm" data-act="msg-add">' + ico("plus", 13) + "Outra mensagem</button></div>"
    + '<div class="pe-bloco"><div class="pe-bloco-topo"><b>Botão com link</b><small>Aparece embaixo da mídia</small></div>'
    + '<div class="pe-grade2">'
    + '<label class="pe-campo">Texto do botão<input data-campo="botaoTexto" value="' + esc(P.envio.botaoTexto) + '" placeholder="Entrar no VIP"></label>'
    + '<label class="pe-campo">Link<input data-campo="botaoUrl" value="' + esc(P.envio.botaoUrl) + '" placeholder="https://t.me/seucanal"></label>'
    + "</div></div>"
    + '<div class="pe-bloco"><div class="pe-bloco-topo"><b>Ajustes do envio</b></div>'
    + '<div class="pe-grade3">'
    + '<label class="pe-campo">Pausa entre envios (s)<input data-campo="pausa" type="number" min="0.5" step="0.5" value="' + P.envio.pausa + '"></label>'
    + '<label class="pe-campo">Cabeçalho<input data-campo="cabecalho" value="' + esc(P.envio.cabecalho) + '" placeholder="opcional"></label>'
    + '<label class="pe-campo">Rodapé<input data-campo="rodape" value="' + esc(P.envio.rodape) + '" placeholder="opcional"></label>'
    + "</div>"
    + '<div class="pe-grade2 pe-grade-fim">'
    + '<label class="pe-campo">Legenda<select data-campo="legenda">'
    + '<option value="original"' + (P.envio.legenda === "original" ? " selected" : "") + ">Manter a original</option>"
    + '<option value="nenhuma"' + (P.envio.legenda === "nenhuma" ? " selected" : "") + ">Só a minha mensagem</option></select></label>"
    + '<label class="pe-chip linha"><input type="checkbox" data-campo="envioSilencioso"' + (P.envio.silencioso ? " checked" : "") + ">Enviar sem notificação</label>"
    + "</div></div>"
    + '<footer class="pe-etapa-pe">'
    + '<div class="pe-dica">' + ico("shield", 14) + "<span>" + itens.length + " cópias • ~" + Math.ceil(itens.length * Math.max(1, Number(P.envio.pausa) || 3)) + "s de fila</span></div>"
    + '<button class="pe-btn pe-prim grande" data-act="enviar"' + (((j && j.situacao === "rodando") || P.ocupado || !itens.length || avisoProtegido) ? " disabled" : "") + ">"
    + ico("send", 15) + '<span data-contador="botao">Enviar ' + itens.length + " → " + P.destinos.size + "</span></button>"
    + "</footer></section>"
    + '<aside class="pe-lado"><section class="pe-card pe-previa"><header class="pe-etapa-topo">'
    + titulo("clonar", "", "Prévia", "Como cada mídia vai chegar em " + esc(P.destinos.size ? nomeCurto([...P.destinos][0]) : "seu destino")) + "</header>"
    + '<div data-previa>' + previaHtml() + "</div></section>"
    + '<section class="pe-card pe-progresso" data-vivo="progresso">'
    + '<header class="pe-etapa-topo">'
    + titulo("copias", "", "Progresso", j ? esc(j.atual || j.situacao) : "nenhum envio iniciado")
    + (j && j.situacao === "rodando" ? '<button class="pe-btn sm pe-perigo" data-act="parar">' + ico("pause", 13) + "Parar</button>" : "")
    + "</header>"
    + barraProgresso(j)
    + '<div class="pe-eventos">' + (itensLog.length ? itensLog.map(linhaEvento).join("") : '<p class="pe-nada">As mensagens enviadas aparecem aqui.</p>') + "</div>"
    + "</section></aside></div>";
}

function barraProgresso(j) {
  const pct = j ? Math.round(((j.feito || 0) / Math.max(1, j.total || 1)) * 100) : 0;
  const ok = j && j.situacao === "concluido";
  return '<div class="pe-barra"><i class="' + (ok ? "ok" : "") + '" style="width:' + pct + '%"></i></div>'
    + '<div class="pe-barra-legenda"><span>' + (j ? (j.feito || 0) + "/" + (j.total || 0) : "0/0") + "</span>"
    + "<span>" + (j?.erros ? j.erros + " erro(s)" : ok ? "concluído" : pct + "%") + "</span></div>";
}

const linhaEvento = (l) => "<div><time>" + hora(l.quando) + '</time><span class="' + (l.ok ? "" : "erro") + '">' + esc(l.texto) + "</span></div>";

function progressoJob() {
  const j = P.job;
  if (!j || j.tipo === "envio") return "";
  const pct = Math.round(((j.feito || 0) / Math.max(1, j.total || 1)) * 100);
  return '<div class="pe-job">' + barraProgresso(j)
    + '<p class="pe-nada">' + esc(j.situacao) + (j.bytes ? " • " + brl(j.bytes) : "") + "</p>"
    + (j.arquivo ? '<a class="pe-btn pe-prim" href="' + P.base + "/api/tg/exportacoes/" + encodeURIComponent(j.arquivo) + '" download>' + ico("download", 14) + esc(j.arquivo) + "</a>" : "")
    + "</div>";
}

// ---------- regras 24/7 ----------
function cardRegras() {
  const lista = P.regras.map((x) => {
    const origens = x.origens.map((ch) => '<span class="pe-mini-tag">' + esc(nomeCurto(ch)) + "</span>").join("");
    const destinos = x.destinos.map((ch) => '<span class="pe-mini-tag">' + esc(nomeCurto(ch)) + "</span>").join("");
    return '<article class="pe-regra' + (x.ativo ? "" : " off") + '">'
      + '<header><div class="pe-regra-nome"><b>' + esc(x.nome) + "</b>" + (x.ativo ? selo("24/7", "verde") : selo("pausada")) + "</div>"
      + '<div class="pe-regra-nums"><span>' + mil(x.copiados || 0) + " copiadas</span>" + (x.falhas ? '<span class="err">' + x.falhas + " falha(s)</span>" : "") + "</div></header>"
      + '<div class="pe-regra-rotas">' + origens + ico("arrow", 14) + destinos + "</div>"
      + '<div class="pe-regra-acoes">'
      + '<button class="pe-btn sm" data-act="regra-teste" data-id="' + esc(x.id) + '">' + ico("play", 12) + "Testar</button>"
      + '<button class="pe-btn sm" data-act="regra-historico" data-id="' + esc(x.id) + '">' + ico("download", 12) + "Puxar antigas</button>"
      + '<button class="pe-btn sm" data-act="regra-editar" data-id="' + esc(x.id) + '">' + ico("edit", 12) + "Editar</button>"
      + '<button class="pe-btn sm" data-act="regra-reset" data-id="' + esc(x.id) + '" title="Zerar falhas">' + ico("refresh", 12) + "</button>"
      + '<button class="pe-btn sm pe-perigo" data-act="regra-apagar" data-id="' + esc(x.id) + '">' + ico("trash", 12) + "</button>"
      + "</div></article>";
  }).join("");
  return '<section class="pe-card pe-etapa-card">'
    + '<header class="pe-etapa-topo">'
    + titulo("copias", "Espelho", "Cópias automáticas 24/7", "Enquanto o programa estiver aberto, toda mídia nova da origem é copiada para os destinos com pausa.")
    + '<button class="pe-btn pe-prim" data-act="regra-nova">' + ico("plus", 14) + "Nova regra</button></header>"
    + (lista ? '<div class="pe-regras">' + lista + "</div>" : '<div class="pe-vazio"><span class="pe-vazio-ico">' + ico("live", 22) + "</span><p>Nenhuma regra ainda. Crie uma para espelhar as novidades automaticamente.</p></div>")
    + "</section>";
}

function cardDelays() {
  const d = P.delays;
  const cartao = (k, rot, dica) => '<button class="pe-preset' + (d.preset === k ? " on" : "") + '" data-act="delays-preset" data-v="' + k + '">'
    + '<b>' + rot + "</b><small>" + dica + "</small></button>";
  return '<section class="pe-card pe-delays"><header class="pe-etapa-topo">'
    + titulo("copias", "Ritmo", "Delays de segurança", "Intervalos entre ações, cópias e downloads — reduz o risco de bloqueio.")
    + '<button class="pe-btn sm" data-act="delays">Fechar</button></header>'
    + '<div class="pe-presets">' + cartao("seguro", "Seguro", "2–4s · 5–10s") + cartao("equilibrado", "Equilibrado", "1–2,5s · 2–5s") + cartao("rapido", "Rápido", "0,4–1s · 1–2s") + "</div>"
    + '<div class="pe-grade3" style="margin-top:12px">'
    + '<label class="pe-campo">Ações mín/máx (s)<input data-delay="action" value="' + seg(d.action_min) + " – " + seg(d.action_max) + '"></label>'
    + '<label class="pe-campo">Cópias mín/máx (s)<input data-delay="copy" value="' + seg(d.copy_min) + " – " + seg(d.copy_max) + '"></label>'
    + '<label class="pe-campo">Downloads mín/máx (s)<input data-delay="download" value="' + seg(d.download_min) + " – " + seg(d.download_max) + '"></label></div>'
    + '<div class="pe-rodape"><button class="pe-btn pe-prim" data-act="delays-salvar">Aplicar delays</button></div></section>';
}

// ---------- criar bot / clonar bot ----------
// Converte o funil capturado do Telegram para o formato que o Hydra Scale importa.
// Dois formatos: caminho único (histórico da conversa) ou percorrido (raiz + ramos
// com a resposta de cada botão, plano por plano).
function msgDoFunil(m) {
  return {
    texto: String(m?.texto || "").slice(0, 4096),
    midia: m?.midia || "",
    botoes: (m?.botoes || []).filter((b) => b.texto).map((b) => ({ texto: b.texto, url: b.url || "" })),
    arquivos: Array.isArray(m?.arquivos) ? m.arquivos : [],
  };
}

function metaDoFunil(f, bot) {
  const ident = { nome: f?.bot || bot?.nome || "", usuario: bot?.usuario || "" };
  if (f?.percorrido && Array.isArray(f?.ramos)) {
    return {
      formato: "estudio-funil-telegram",
      bot: ident,
      raiz: (f.raiz || []).map(msgDoFunil),
      ramos: (f.ramos || []).map((r) => ({
        caminho: (r.caminho || []).map((p) => ({ mensagem: p.mensagem || "", indice: Number(p.indice) || 0, texto: p.texto || "" })),
        respostas: (r.respostas || []).map(msgDoFunil),
        estado: r.estado || "",
      })),
    };
  }
  const conteudo = Array.isArray(f?.conteudo) ? f.conteudo : [];
  const ordem = conteudo.slice().sort((a, b) => Number(a.id) - Number(b.id));
  return {
    formato: "estudio-funil-telegram",
    bot: ident,
    passos: ordem.map((p) => ({
      tipo: p.deBot === false ? "voce" : "bot",
      texto: p.texto || "",
      botoes: (p.botoes || []).filter((b) => b.texto).map((b) => ({ texto: b.texto, url: b.url || "" })),
      tipoMidia: p.tipo && p.tipo !== "texto" ? p.tipo : "",
      pausaSegundos: 2,
    })),
  };
}

function cardBots() {
  const b = P.bot;
  const criando = P.ocupado === "botfather";
  const pf = P.perfil || {};
  const lendoPerfil = P.ocupado === "perfil";
  const fontePerfil = pf.fonte === "zip"
    ? "do ZIP do perfil" + (pf.origem ? " · " + esc(pf.origem) : "")
    : pf.fonte === "bot"
      ? "do bot " + esc(pf.origem ? nomeCurto(pf.origem) : "")
      : "arraste o ZIP do perfil ou puxe do bot que vai copiar";

  const perfilBloco = '<div class="pe-perfil">'
    + '<div class="pe-perfil-cab">'
    + (pf.foto?.url
      ? '<img class="pe-perfil-avatar" src="' + esc(P.base + pf.foto.url) + '" alt="Foto do perfil do bot">'
      : '<span class="pe-perfil-avatar vazio">' + carinha("criar", 34) + "</span>")
    + '<div class="pe-perfil-txt"><b>' + (pf.nome ? esc(pf.nome) : "Foto e nome do bot") + "</b><small>" + fontePerfil + "</small>"
    + (pf.bio ? "<em>" + esc(pf.bio.slice(0, 90)) + "</em>" : "") + "</div>"
    + (pf.foto || pf.nome ? '<button class="pe-btn sm" data-act="perfil-limpar" title="Esquecer este perfil">' + ico("close", 12) + "</button>" : "")
    + "</div>"
    + '<label class="pe-perfil-zona" data-drop="perfil">'
    + (lendoPerfil ? '<span class="pe-gira">' + ico("refresh", 16) + "</span>" : ico("download", 16))
    + "<span>" + (lendoPerfil ? "Lendo o ZIP…" : "Jogar o ZIP do perfil aqui") + "</span>"
    + "<small>foto + nome + bio saem prontos do arquivo do Tracker</small>"
    + '<input type="file" accept=".zip,application/zip" data-perfil-zip hidden></label>'
    + '<div class="pe-perfil-acoes">'
    + '<button class="pe-btn sm" data-act="perfil-bot"' + (P.ocupado || !b.clonando ? " disabled" : "") + ">" + ico("download", 13) + "Puxar do bot copiado</button>"
    + '<span class="pe-nada">' + (b.clonando ? "lê a foto e o nome de " + esc(nomeCurto(b.clonando)) : "escolha o bot ao lado para puxar o perfil") + "</span>"
    + "</div></div>";

  const dono = P.bot.hydraBots.find((x) => x.id === P.bot.vincular) || null;
  const pendencias = (dono?.problemas || []).filter(Boolean);
  const blocoPendencias = dono
    ? '<div class="pe-pendencias' + (pendencias.length ? " alerta" : " ok") + '">'
      + '<div class="pe-pendencias-topo"><b>' + (pendencias.length ? pendencias.length + " pendência" + (pendencias.length === 1 ? "" : "s") : "sem pendências") + " em @" + esc(dono.username || dono.nome) + "</b>"
      + '<button class="pe-btn sm" data-act="bot-pendencias">' + ico("refresh", 12) + "Conferir</button></div>"
      + (pendencias.length ? "<ul>" + pendencias.map((p) => "<li>" + esc(p) + "</li>").join("") + "</ul>" : "")
      + (dono.codigoAdmin
        ? '<div class="pe-pendencias-acao"><span>Grupo VIP: bot admin e <code>/vincular ' + esc(dono.codigoAdmin) + "</code> enviado dentro do grupo.</span>"
          + '<button class="pe-btn sm" data-act="bot-grupo"' + (P.ocupado ? " disabled" : "") + ">" + ico("send", 12) + "Criar grupo e vincular</button>"
          + '<button class="pe-btn sm" data-act="bot-codigo" data-v="' + esc(dono.codigoAdmin) + '">' + ico("check", 12) + "Copiar comando</button></div>"
        : "")
      + (P.bot.grupo?.link
        ? '<div class="pe-pendencias-acao"><span>Grupo do bot: <b>' + esc(P.bot.grupo.titulo || "VIP") + "</b></span>"
          + '<a class="pe-btn sm" href="' + esc(P.bot.grupo.link) + '" target="_blank" rel="noopener noreferrer">' + ico("send", 12) + "Abrir grupo</a></div>"
        : "")
      + "</div>"
    : "";

  const formulario = perfilBloco
    + '<div class="pe-bloco"><div class="pe-bloco-topo"><b>Dados do bot</b><small>o @ precisa terminar em "bot"; se estiver em uso, o fim ganha letra ou número</small></div>'
    + '<label class="pe-campo">Nome do bot<input data-bot="nome" value="' + esc(b.nome) + '" placeholder="Hydra VIP" maxlength="64"></label>'
    + '<div class="pe-campo">@ do bot<div class="pe-linha-campo"><span class="pe-arroba">@</span>'
    + '<input data-bot="usuario" value="' + esc(b.usuario) + '" placeholder="HydraVipBot" maxlength="32">'
    + '<button class="pe-btn sm" data-act="bot-sugerir">Sugerir</button></div></div>'
    + '<label class="pe-campo">Descrição (aparece quando abrem o bot)<textarea data-bot="descricao" rows="2" placeholder="Acesso ao VIP, planos e suporte">' + esc(b.descricao) + "</textarea></label>"
    + '<label class="pe-campo">Sobre (texto curto do perfil)<input data-bot="sobre" value="' + esc(b.sobre) + '" placeholder="VIP • planos • suporte" maxlength="120"></label>'
    + "</div>"
    + '<div class="pe-etapa-pe"><div class="pe-dica">' + ico("shield", 14) + "<span>roda na sua conta conectada — sem digitar nada no Telegram</span></div>"
    + '<button class="pe-btn pe-prim" data-act="bot-criar"' + (P.ocupado ? " disabled" : "") + ">" + ico("sparkle", 15) + (criando ? "Criando no BotFather…" : "Criar bot sozinho") + "</button></div>";

  const token = b.token
    ? '<div class="pe-bloco pe-token-bloco"><div class="pe-bloco-topo"><b>Token do bot</b><small>é isso que o Bot do Telegram precisa</small></div>'
      + '<div class="pe-token"><code>' + esc(b.token) + "</code>"
      + '<button class="pe-btn sm" data-act="bot-copiar">' + ico("check", 12) + "Copiar</button></div>"
      + '<div class="pe-token-acoes">'
      + '<button class="pe-btn pe-prim" data-act="bot-hydra"' + (P.ocupado ? " disabled" : "") + ">" + ico("plus", 14) + (b.hydra ? "Adicionado no Hydra" : "Adicionar no meu Bot do Telegram") + "</button>"
      + '<a class="pe-btn" href="' + esc(b.link || "#") + '" target="_blank" rel="noopener noreferrer">' + ico("send", 14) + "Abrir no Telegram</a>"
      + '<button class="pe-btn" data-act="bot-foto"' + (P.ocupado || !P.perfil?.foto ? " disabled" : "") + " title=\"Aplicar a foto do perfil neste bot\">" + ico("camera", 14) + "Trocar foto</button>"
      + '<button class="pe-btn" data-act="bot-reset">Criar outro</button></div>'
      + (b.hydra ? '<div class="pe-aviso ok">' + ico("check", 14) + "<span>@" + esc(b.hydra.username || b.usuario) + " está no Bot do Telegram do Hydra Scale.</span></div>" : "")
      + "</div>"
    : "";

  const log = (b.passos || []).length
    ? '<div class="pe-aviso ok">' + ico("check", 14) + "<span>" + esc(b.passos[b.passos.length - 1].texto) + "</span></div>"
    : "";

  const jaCriados = !b.token && P.botsCriados.length
    ? '<div class="pe-bloco"><div class="pe-bloco-topo"><b>Bots que você já criou</b><small>toque para reusar o token</small></div>'
      + P.botsCriados.slice(0, 5).map((x) => '<button class="pe-btn sm pe-bot-antigo" data-act="bot-usar" data-v="' + esc(x.id) + '">'
        + ico("bot", 13) + "@" + esc(x.usuario) + "<em>" + esc(x.nome) + "</em></button>").join("")
      + "</div>"
    : "";

  const bots = P.funis.bots.map((x) => {
    const sel = b.clonando === x.chave;
    return '<button class="pe-canal' + (sel ? " sel" : "") + '" data-act="bot-escolher" data-v="' + esc(x.chave) + '">'
      + '<span class="pe-canal-marca">' + carinha("clonar", 26) + "</span>"
      + '<span class="pe-canal-txt"><b>' + esc(x.nome) + "</b><small>" + esc(x.usuario || x.id) + "</small></span>"
      + '<span class="pe-canal-check">' + (sel ? ico("check", 14) : "") + "</span></button>";
  }).join("");

  const resultado = b.funil
    ? '<div class="pe-bloco pe-clone-resultado"><div class="pe-bloco-topo"><b>' + esc(b.funil.bot || "Funil") + "</b>"
      + '<small>' + (b.funil.percorrido ? (b.funil.resumo?.ramos || 0) + " caminhos" : (b.funil.passos || 0) + " passos") + (b.funil.parcial ? " • parcial" : "") + "</small></div>"
      + '<div class="pe-resumo-nums"><span>' + (b.funil.passos || 0) + " mensagens</span><span>" + (b.funil.percorrido ? (b.funil.resumo?.cliques || 0) + " cliques" : ((b.funil.conteudo || []).reduce((n, p) => n + (p.botoes || []).length, 0)) + " botões") + "</span></div>"
      + (b.funil.percorrido ? '<div class="pe-ramos">' + (b.funil.ramos || []).slice(0, 12).map((r) => {
        const nome = (r.caminho || []).map((p) => p.texto).join(" › ") || "início";
        return '<div class="pe-ramo"><span class="pe-ramo-nome">' + esc(nome.slice(0, 70)) + "</span><small>" + (r.respostas || []).length + " msg</small></div>";
      }).join("") + ((b.funil.ramos || []).length > 12 ? '<div class="pe-ramo"><span class="pe-ramo-nome">mais ' + ((b.funil.ramos || []).length - 12) + " caminhos no JSON</span><small>…</small></div>" : "") + "</div>" : "")
      + (P.bot.hydraBots.length
        ? '<label class="pe-campo">Vincular ao bot do Hydra Scale<select data-campo="vincular">'
          + '<option value=""' + (P.bot.vincular ? "" : " selected") + ">Escolha o bot (opcional)</option>"
          + P.bot.hydraBots.map((x) => '<option value="' + esc(x.id) + '"' + (P.bot.vincular === x.id ? " selected" : "") + ">" + esc(x.nome) + " · @" + esc(x.username) + "</option>").join("")
          + "</select></label>"
        : "")
      + blocoPendencias
      + '<button class="pe-btn pe-prim" data-act="bot-fluxo"' + (P.ocupado ? " disabled" : "") + ">" + ico("flow", 14) + "Colocar no meu Bot do Telegram</button>"
      + (b.fluxo ? '<div class="pe-aviso ok">' + ico("check", 14) + '<span>Fluxo "' + esc(b.fluxo.nome || "novo fluxo") + '" criado' + (b.blocos ? " com " + b.blocos + " blocos" : "") + (b.fluxoBot ? " e vinculado ao bot @" + esc(b.fluxoBot) : b.hydra ? " e vinculado ao seu bot" : "") + ".</span></div>" : "")
      + (b.avisos || []).map((a) => '<p class="pe-nada">• ' + esc(a) + "</p>").join("")
      + "</div>"
    : "";

  return '<div class="pe-duas pe-bots">'
    + '<section class="pe-card pe-etapa-card">'
    + '<header class="pe-etapa-topo">'
    + titulo("criar", "Bot novo", "Criar bot no @BotFather", "O programa conversa com o @BotFather pela sua conta: escolhe o nome, registra o @ e traz o token. Você não digita nada no Telegram.")
    + (b.token ? '<span class="pe-selo verde">pronto</span>' : '<span class="pe-selo">3 passos</span>') + "</header>"
    + (b.token ? token : formulario)
    + jaCriados
    + (criando ? '<div class="pe-pendente"><span class="pe-gira">' + ico("refresh", 14) + "</span><span>Conversando com o @BotFather… nome → @usuário → token</span></div>" : "")
    + log
    + "</section>"
    + '<section class="pe-card pe-etapa-card">'
    + '<header class="pe-etapa-topo">'
    + titulo("clonar", "Clonar", "Copiar um bot que já existe", "Escolha um bot das suas conversas, extraia o funil (mensagens, botões e links) e ele entra como fluxo novo no seu Bot do Telegram.")
    + "</header>"
    + '<div class="pe-rolagem curto" data-rolagem="bots">' + (bots || vazio("bot", "Nenhum bot nas suas conversas.")) + "</div>"
    + '<footer class="pe-etapa-pe"><div class="pe-contagem">' + ico("sparkle", 14) + "<span>" + (b.clonando ? esc(nomeCurto(b.clonando)) : "escolha um bot") + "</span></div>"
    + '<button class="pe-btn" data-act="bot-percorrer"' + (P.ocupado || !b.clonando ? " disabled" : "") + ">" + ico("live", 14) + (P.ocupado === "percorrer" ? "Percorrendo…" : "Percorrer botões") + "</button>"
    + '<button class="pe-btn pe-prim" data-act="bot-clonar"' + (P.ocupado || !b.clonando ? " disabled" : "") + ">" + ico("download", 14) + (P.ocupado === "clonar" ? "Extraindo…" : "Extrair funil") + "</button></footer>"
    + (P.ocupado === "percorrer"
      ? '<div class="pe-pendente"><span class="pe-gira">' + ico("refresh", 14) + "</span><span>"
        + esc(P.job?.atual || "abrindo o bot") + " — " + (P.job?.feito || 0) + "/" + (P.job?.total || 0) + " cliques, " + (P.job?.ramos || 0) + " caminhos.</span></div>"
        + (P.job?.tipo === "funil" ? barraProgresso(P.job) : "")
      : "")
    + resultado
    + "</section></div>";
}

// ---------- membros ----------
function cardMembros() {
  return '<div class="pe-duas">'
    + '<section class="pe-card pe-etapa-card"><header class="pe-etapa-topo">' + titulo("membros", "Membros", "Extrair membros", "Lê a lista completa do grupo aberto. Se a lista estiver oculta, lê mensagens em rajadas seguras.") + "</header>"
    + '<label class="pe-campo">Grupo do Telegram<select data-campo="membrosChave"><option value="">Selecione um grupo…</option>' + opcoesCanal(P.membros.chave) + "</select></label>"
    + '<div class="pe-bloco"><div class="pe-bloco-topo"><b>Mensagens a ler se os membros estiverem ocultos</b></div>'
    + '<label class="pe-campo">Quantidade<input data-campo="membrosRajada" type="number" min="100" max="20000" value="' + P.membros.rajada + '"></label>'
    + '<p class="pe-nada">A extração pausa para você decidir continuar — rajadas com delay são mais seguras para a conta.</p></div>'
    + '<div class="pe-rodape"><button class="pe-btn pe-prim" data-act="membros-iniciar"' + (P.ocupado ? " disabled" : "") + ">" + ico("users", 14) + "Iniciar extração</button></div>"
    + progressoJob() + "</section>"
    + '<section class="pe-card"><header class="pe-etapa-topo">' + titulo("membros", "", "Listas extraídas", "CSV com id, nome, @usuário e telefone quando público") + "</header>"
    + '<div class="pe-vazio"><span class="pe-vazio-ico">' + ico("users", 22) + "</span><p>As listas aparecem aqui depois da extração.</p></div></section></div>";
}

// ---------- funis ----------
function cardFunis() {
  const bots = P.funis.bots.map((b) => '<div class="pe-canal">'
    + '<span class="pe-canal-marca">' + carinha("clonar", 26) + "</span>"
    + '<span class="pe-canal-txt"><b>' + esc(b.nome) + "</b><small>" + esc(b.usuario || b.id) + "</small></span>"
    + '<button class="pe-btn sm" data-act="funil-percorrer" data-v="' + esc(b.chave) + '"' + (P.ocupado ? " disabled" : "") + ">" + ico("live", 12) + "Percorrer</button>"
    + '<button class="pe-btn sm pe-prim" data-act="funil-capturar" data-v="' + esc(b.chave) + '"' + (P.ocupado ? " disabled" : "") + ">" + ico("sparkle", 12) + "Capturar</button></div>").join("");
  const salvos = P.funis.lista.map((f) => '<div class="pe-canal">'
    + '<span class="pe-canal-marca">' + carinha("funis", 26) + "</span>"
    + '<span class="pe-canal-txt"><b>' + esc(f.bot) + "</b><small>" + (f.passos || 0) + " passos" + (f.percorrido ? " • " + (f.ramos || 0) + " caminhos" + (f.parcial ? " • parcial" : "") : "") + " • " + hora(f.criadoEm) + "</small></span>"
    + '<button class="pe-btn sm" data-act="funil-usar" data-v="' + esc(f.id) + '">' + ico("arrow", 12) + "Usar</button>"
    + '<button class="pe-btn sm pe-perigo" data-act="funil-apagar" data-v="' + esc(f.id) + '" title="Apagar este funil">' + ico("trash", 12) + "</button>"
    + '<a class="pe-btn sm" href="' + P.base + "/api/tg/funis/" + encodeURIComponent(f.id) + '" download>' + ico("download", 12) + "JSON</a></div>").join("");
  return '<div class="pe-duas">'
    + '<section class="pe-card"><header class="pe-etapa-topo">'
    + titulo("funis", "", "Bots nas suas conversas (" + P.funis.bots.length + ")", "Lê o histórico do bot e os botões inline (planos, preços, links) e salva tudo em JSON.")
    + "</header>"
    + '<div class="pe-rolagem curto" data-rolagem="bots">' + (bots || '<div class="pe-vazio"><p>Nenhum bot nas suas conversas.</p></div>') + "</div></section>"
    + '<section class="pe-card"><header class="pe-etapa-topo">'
    + titulo("funis", "", "Funis salvos (" + P.funis.lista.length + ")", "Pacotes prontos no programa para baixar")
    + "</header>"
    + '<div class="pe-rolagem curto" data-rolagem="funis">' + (salvos || vazio("folder", "Nenhum funil capturado ainda.")) + "</div></section></div>";
}

// ---------- painel ----------
function painel() {
  const abas = ABAS.map(([v, ic, rot, cara]) => '<button class="' + (P.aba === v ? "on" : "") + '" data-act="aba" data-v="' + v + '">'
    + carinha(cara, 24) + "<span>" + rot + "</span>" + (v === "regras" && P.regras.length ? '<i class="pe-aba-n">' + P.regras.length + "</i>" : "")
    + (v === "funis" && P.funis.lista.length ? '<i class="pe-aba-n">' + P.funis.lista.length + "</i>" : "") + "</button>").join("");
  const corpo = P.aba === "fluxo" ? telaFluxo() : P.aba === "bots" ? cardBots() : P.aba === "regras" ? cardRegras() : P.aba === "membros" ? cardMembros() : cardFunis();
  return '<div class="pe-pagina">'
    + topo("cópias 24/7, multimédia seletiva, extração de membros e funis de bots")
    + barraPlano()
    + cartaoConta()
    + (P.delays ? cardDelays() : "")
    + '<nav class="pe-navegacao" aria-label="Áreas">' + abas + "</nav>"
    + (P.erro ? '<div class="pe-aviso erro">' + ico("close", 14) + "<span>" + esc(P.erro) + "</span></div>" : "")
    + (P.ok ? '<div class="pe-aviso ok">' + ico("check", 14) + "<span>" + esc(P.ok) + "</span></div>" : "")
    + corpo
    + monitor()
    + (P.criando ? modalNovo() : "")
    + (P.regra ? modalRegra(P.regra) : "")
    + "</div>";
}

function monitor() {
  const eventos = P.eventos.slice(0, 24).map((e) => {
    const classe = e.tipo === "erro" ? "erro" : e.tipo === "copia" ? "copia" : "";
    return '<div class="pe-evento"><time>' + hora(e.quando) + "</time><b>" + esc(String(e.tipo || "").toUpperCase())
      + '</b><span class="' + classe + '">' + esc(e.texto) + "</span></div>";
  }).join("");
  return '<section class="pe-card pe-monitor" data-vivo="monitor"><header class="pe-etapa-topo">'
    + titulo("copias", "", "Monitor ao vivo", "Telemetria das transferências, cópias e eventos")
    + '<div class="pe-mon-acoes"><span class="pe-pill ok"><i></i>ao vivo · 3s</span>'
    + '<button class="pe-btn sm pe-perigo" data-act="limpar-eventos" title="Limpar a telemetria">' + ico("trash", 12) + "Limpar</button></div></header>"
    + '<div class="pe-eventos">' + (eventos || '<p class="pe-nada">Sem eventos ainda.</p>') + "</div></section>";
}

function opcoesCanal(selecionado) {
  return P.dialogs.filter((d) => d.tipo !== "bot").map((d) =>
    '<option value="' + esc(d.chave) + '"' + (d.chave === selecionado ? " selected" : "") + ">"
    + esc(d.nome) + (d.protegido ? " (protegido)" : "") + (d.tipo === "canal" ? " · canal" : " · grupo") + "</option>").join("");
}

function modalNovo() {
  return '<div class="pe-modal"><div class="pe-modal-caixa sm">'
    + '<header><div class="pe-titulo">' + carinha("criar", 34) + "<div class=\"pe-titulo-txt\"><h3>Criar canal ou grupo</h3><small>Nasce na sua conta, já disponível para cópias</small></div></div>"
    + '<button class="pe-btn pe-icone" data-act="modal-fechar">' + ico("close", 15) + "</button></header>"
    + '<label class="pe-campo">Nome<input data-novo="titulo" value="' + esc(P.novo.titulo) + '" placeholder="VIP Principal"></label>'
    + '<label class="pe-campo" style="margin-top:10px">Descrição<input data-novo="sobre" value="' + esc(P.novo.sobre) + '" placeholder="opcional"></label>'
    + '<div class="pe-segmento" style="margin-top:12px">'
    + '<button class="' + (P.novo.tipo === "canal" ? "on" : "") + '" data-act="novo-tipo" data-v="canal">Canal</button>'
    + '<button class="' + (P.novo.tipo === "grupo" ? "on" : "") + '" data-act="novo-tipo" data-v="grupo">Grupo</button></div>'
    + '<div class="pe-rodape"><button class="pe-btn pe-prim" data-act="novo-criar"' + (P.ocupado ? " disabled" : "") + ">Criar</button></div>"
    + "</div></div>";
}

function colunaRegra(r, campo, rotulo) {
  const lista = r[campo];
  const itens = P.dialogs.filter((d) => d.tipo !== "bot").map((d) =>
    '<label class="pe-mini' + (lista.includes(d.chave) ? " on" : "") + '">'
    + '<input type="checkbox"' + (lista.includes(d.chave) ? " checked" : "") + ' data-act="regra-lista" data-campo="' + campo + '" data-v="' + esc(d.chave) + '">'
    + "<span>" + esc(d.nome) + "</span></label>").join("");
  return '<div class="pe-col"><div class="pe-col-topo"><b>' + rotulo + '</b><span class="pe-selo">' + lista.length + "</span></div>"
    + '<div class="pe-rolagem curto">' + itens + "</div></div>";
}

function modalRegra(r) {
  const tipos = TIPOS_REGRA.map(([v, ic, rot]) =>
    '<label class="pe-chip' + (r.tipos.includes(v) ? " on" : "") + '"><input type="checkbox"' + (r.tipos.includes(v) ? " checked" : "") + ' data-regra="tipo" data-v="' + v + '">' + ico(ic, 14) + esc(rot) + "</label>").join("");
  return '<div class="pe-modal"><div class="pe-modal-caixa">'
    + '<header><div><span class="pe-etapa-num">Regra</span><h3>' + (r.id ? "Editar regra 24/7" : "Nova regra 24/7") + "</h3>"
    + "<small>Copia em tempo real enquanto o programa estiver aberto</small></div>"
    + '<button class="pe-btn pe-icone" data-act="regra-cancelar">' + ico("close", 15) + "</button></header>"
    + '<div class="pe-bloco"><div class="pe-bloco-topo"><b>Identificação</b><small>Origem → destino</small></div>'
    + '<label class="pe-campo">Nome da regra<input data-regra="nome" value="' + esc(r.nome) + '" placeholder="vip-principal"></label>'
    + '<div class="pe-grade2" style="margin-top:10px">' + colunaRegra(r, "origens", "Origem") + colunaRegra(r, "destinos", "Destino") + "</div></div>"
    + '<div class="pe-bloco"><div class="pe-bloco-topo"><b>Conteúdo</b><small>O que copiar e como fica a legenda</small></div>'
    + '<div class="pe-chips">' + tipos + "</div>"
    + '<div class="pe-grade3" style="margin-top:10px">'
    + '<label class="pe-campo">Cabeçalho<input data-regra="cabecalho" value="' + esc(r.cabecalho) + '" placeholder="opcional"></label>'
    + '<label class="pe-campo">Rodapé<input data-regra="rodape" value="' + esc(r.rodape) + '" placeholder="opcional"></label>'
    + '<label class="pe-campo">Pausa (s)<input data-regra="pausa" type="number" min="0.5" step="0.5" value="' + r.pausa + '"></label></div></div>'
    + '<div class="pe-bloco"><div class="pe-bloco-topo"><b>Substituições</b><small>Troca links e @menções do conteúdo original</small></div>'
    + '<div class="pe-grade2">'
    + '<label class="pe-campo">Substituir links por<input data-regra="links" value="' + esc(r.links) + '" placeholder="https://t.me/SeuBotVIP"></label>'
    + '<label class="pe-campo">Substituir @menções por<input data-regra="mencoes" value="' + esc(r.mencoes) + '" placeholder="@seucanal"></label></div></div>'
    + '<div class="pe-rodape">'
    + '<label class="pe-chip linha"><input type="checkbox" data-regra="semLegenda"' + (r.semLegenda ? " checked" : "") + ">Sem legenda original</label>"
    + '<label class="pe-chip linha"><input type="checkbox" data-regra="sincronizar"' + (r.sincronizar ? " checked" : "") + ">Sincronizar edições</label>"
    + '<label class="pe-chip linha"><input type="checkbox" data-regra="silencioso"' + (r.silencioso ? " checked" : "") + ">Enviar silencioso</label>"
    + '<span class="pe-esp"></span>'
    + '<button class="pe-btn" data-act="regra-cancelar">Cancelar</button>'
    + '<button class="pe-btn pe-prim" data-act="regra-salvar"' + (P.ocupado ? " disabled" : "") + ">" + ico("check", 14) + "Salvar e ativar</button></div>"
    + "</div></div>";
}

// ---------- sem programa local ----------
function semPonte() {
  return '<div class="pe-pagina">' + topo("o programa roda na sua máquina")
    + '<section class="pe-card pe-etapa-card"><header class="pe-etapa-topo"><div><h3>Programa local</h3>'
    + "<small>O Clonador usa o programa aberto no seu PC — é ele que guarda a sessão do Telegram e faz as cópias. O site só mostra o painel.</small></div></header>"
    + '<ol class="pe-lista-passos">'
    + '<li><span>1</span><div><b>Baixe o pacote</b><small>e extraia o ZIP (não execute de dentro dele)</small></div></li>'
    + '<li><span>2</span><div><b>Abra o Cloacker.cmd</b><small>e deixe a janela preta aberta</small></div></li>'
    + '<li><span>3</span><div><b>Volte aqui e conecte</b><small>o painel encontra o programa sozinho</small></div></li>'
    + "</ol>"
    + (P.erro ? '<div class="pe-aviso erro">' + ico("close", 14) + "<span>" + esc(P.erro) + "</span></div>" : "")
    + '<div class="pe-rodape"><button class="pe-btn pe-prim" data-act="conectar-ponte"' + (P.ocupado ? " disabled" : "") + ">Conectar</button>"
    + '<a class="pe-btn" href="/Cloacker-Portable.zip" download>' + ico("download", 14) + "Baixar o programa</a></div></section></div>";
}

// ---------- login ----------
function loginTela() {
  const l = P.login;
  if (l.etapa === "qr") {
    const q = P.qr;
    return '<div class="pe-pagina">' + topo("conecte sua conta")
      + '<section class="pe-card pe-login"><header class="pe-etapa-topo"><div><span class="pe-etapa-num">Acesso</span><h3>Entrar com QR code</h3>'
      + "<small>Telegram → Configurações → Dispositivos → Conectar dispositivo. Aponte a câmera para o código.</small></div></header>"
      + '<div class="pe-login-corpo">'
      + (q?.svg ? '<div class="pe-qr">' + q.svg + "</div>" : '<div class="pe-qr vazio">' + ico("qr", 34) + "<small>" + esc(q?.erro || "Toque em gerar código") + "</small></div>")
      + '<div class="pe-login-lado"><div class="pe-pill ok"><i></i>' + (q?.pronto ? "conectado" : "aguardando leitura") + "</div>"
      + '<p class="pe-nada">O código expira em poucos minutos. A sessão fica só nesta máquina.</p>'
      + '<button class="pe-btn pe-prim" data-act="qr-gerar"' + (P.ocupado ? " disabled" : "") + ">" + ico("refresh", 14) + (q?.svg ? "Novo código" : "Gerar código") + "</button>"
      + '<button class="pe-btn" data-act="aba-login" data-v="numero">Usar número' + "</button></div></div></section></div>";
  }
  if (l.etapa === "codigo") {
    return '<div class="pe-pagina">' + topo("confirme o código")
      + '<section class="pe-card pe-login"><header class="pe-etapa-topo"><div><span class="pe-etapa-num">Acesso</span><h3>Confirmar código</h3>'
      + "<small>O código chegou no seu Telegram. Se a conta tiver senha de duas etapas, informe também.</small></div></header>"
      + '<div class="pe-grade2">'
      + '<label class="pe-campo">Código<input data-campo="codigo" value="' + esc(l.codigo) + '" inputmode="numeric" placeholder="12345" autocomplete="one-time-code"></label>'
      + '<label class="pe-campo">Senha 2FA (se tiver)<input data-campo="senha" type="password" value="' + esc(l.senha) + '" placeholder="opcional"></label>'
      + "</div>"
      + (P.erro ? '<div class="pe-aviso erro">' + ico("close", 14) + "<span>" + esc(P.erro) + "</span></div>" : "")
      + '<div class="pe-rodape"><button class="pe-btn pe-prim" data-act="login-confirmar"' + (P.ocupado ? " disabled" : "") + ">" + ico("check", 14) + (P.ocupado === "login" ? "Confirmando…" : "Confirmar") + "</button>"
      + '<button class="pe-btn" data-act="aba-login" data-v="numero">Trocar número</button></div></section></div>';
  }
  return '<div class="pe-pagina">' + topo("conecte sua conta")
    + '<section class="pe-card pe-login"><header class="pe-etapa-topo"><div><span class="pe-etapa-num">Acesso</span><h3>Conectar conta do Telegram</h3>'
    + "<small>É a sua conta que enxerga os grupos em que você é dono, admin ou membro. A sessão fica só nesta máquina.</small></div></header>"
    + '<div class="pe-segmento" style="margin-bottom:12px">'
    + '<button class="on" data-act="aba-login" data-v="numero">' + ico("phone", 13) + "Número</button>"
    + '<button data-act="aba-login" data-v="qr">' + ico("qr", 13) + "QR code</button></div>"
    + '<label class="pe-campo">Número com DDI<input data-campo="telefone" value="' + esc(l.telefone) + '" placeholder="+5511934774580" inputmode="tel" autocomplete="tel"></label>'
    + '<details class="pe-det"><summary>Usar meu próprio api_id / api_hash (opcional)</summary>'
    + '<div class="pe-grade3">'
    + '<label class="pe-campo">api_id<input data-campo="apiId" value="' + esc(l.apiId) + '" inputmode="numeric" placeholder="1234567"></label>'
    + '<label class="pe-campo" style="grid-column:span 2">api_hash<input data-campo="apiHash" value="' + esc(l.apiHash) + '" placeholder="32 caracteres"></label></div>'
    + '<p class="pe-nada">Em branco, o programa usa as credenciais do cliente do Telegram Desktop.</p></details>'
    + (P.erro ? '<div class="pe-aviso erro">' + ico("close", 14) + "<span>" + esc(P.erro) + "</span></div>" : "")
    + '<div class="pe-rodape"><button class="pe-btn pe-prim" data-act="login-codigo"' + (P.ocupado ? " disabled" : "") + ">" + ico("send", 14) + (P.ocupado === "login" ? "Enviando…" : "Enviar código") + "</button></div></section></div>";
}

// ---------- ligações ----------
function ligar(raiz) {
  raiz.onclick = async (ev) => {
    const el = ev.target.closest("[data-act]");
    if (!el || el.tagName === "INPUT") return;
    const act = el.dataset.act;
    if (act === "aba-login") { P.login.etapa = el.dataset.v === "qr" ? "qr" : "dados"; P.erro = ""; return pintar(); }
    if (act === "regra-cancelar") { P.regra = null; P.erro = ""; return pintar(); }
    if (act === "msg-add") { P.envio.msgs.push(""); return pintar(); }
    if (act === "msg-del") { P.envio.msgs.splice(Number(el.dataset.v), 1); return pintar(); }
    if (act === "previa-pag") { P.previaPag += Number(el.dataset.v); return atualizarPrevia(); }
    const fn = acoes[act];
    if (fn) { ev.preventDefault(); await fn(el); }
  };

  raiz.oninput = (ev) => {
    const a = ev.target, campo = a.dataset.campo;
    if (campo === "busca") {
      P.busca = a.value;
      const lista = raiz.querySelector('[data-rolagem="canais"]');
      if (lista) {
        const filtrados = P.dialogs.filter((d) => {
          if (P.filtro === "protegidos" && !d.protegido) return false;
          if (P.filtro === "livres" && d.protegido) return false;
          return !P.busca || (d.nome + " " + (d.usuario || "")).toLowerCase().includes(P.busca.toLowerCase());
        });
        lista.innerHTML = filtrados.map(linhaCanalSimples).join("") || '<div class="pe-vazio"><p>Nenhum canal com esse filtro.</p></div>';
      }
      return;
    }
    if (campo === "vincular") { P.bot.vincular = a.value; return pintar(); }
    if (campo === "msg") { P.envio.msgs[Number(a.dataset.i)] = a.value; return atualizarPrevia(); }
    if (a.dataset.bot) { P.bot[a.dataset.bot] = a.value; return; }
    if (campo === "zipLimite") { P.zip.limite = Number(a.value) || 200; return; }
    if (campo === "membrosRajada") { P.membros.rajada = Number(a.value) || 1000; return; }
    if (campo === "pausa") { P.envio.pausa = Number(a.value) || 3; return; }
    if (["botaoTexto", "botaoUrl", "cabecalho", "rodape"].includes(campo)) { P.envio[campo] = a.value; return atualizarPrevia(); }
    if (campo && campo in P.login) { P.login[campo] = a.value; return; }
    const atraso = a.dataset.delay;
    if (atraso && P.delays) {
      const partes = a.value.split(/[–-]/).map((x) => Number(String(x).trim().replace(",", ".")) || 0);
      P.delays[atraso + "_min"] = partes[0];
      P.delays[atraso + "_max"] = partes[1];
      return;
    }
    const regra = a.dataset.regra;
    if (regra && P.regra && regra !== "tipo") {
      P.regra[regra] = a.type === "number" ? Number(a.value) : a.value;
      return;
    }
    const novo = a.dataset.novo;
    if (novo) P.novo[novo] = a.value;
  };

  raiz.onchange = (ev) => {
    const a = ev.target;
    // Caixas de marcar: o clique em INPUT é ignorado no onclick (o rótulo
    // dispararia duas vezes), então é aqui que a escolha entra no estado.
    if (a.dataset.act === "zip-tipo" || a.dataset.act === "zip-item") return void acoes[a.dataset.act](a);
    if (a.dataset.act === "regra-lista") {
      if (!P.regra) return;
      const lista = P.regra[a.dataset.campo], v = a.dataset.v, i = lista.indexOf(v);
      if (a.checked && i < 0) lista.push(v);
      if (!a.checked && i >= 0) lista.splice(i, 1);
      return pintar();
    }
    if (a.dataset.perfilZip !== undefined) return void enviarZipPerfil(a.files && a.files[0]);
    if (a.dataset.campo === "legenda") { P.envio.legenda = a.value; return atualizarPrevia(); }
    if (a.dataset.campo === "membrosChave") { P.membros.chave = a.value; return; }
    if (a.dataset.campo === "envioSilencioso") { P.envio.silencioso = a.checked; return; }
    if (a.dataset.regra && P.regra) {
      const r = a.dataset.regra;
      if (r === "tipo") {
        const i = P.regra.tipos.indexOf(a.dataset.v);
        i >= 0 ? P.regra.tipos.splice(i, 1) : P.regra.tipos.push(a.dataset.v);
        return pintar();
      }
      P.regra[r] = a.type === "checkbox" ? a.checked : a.type === "number" ? Number(a.value) : a.value;
    }
  };

  // Soltar o ZIP do perfil direto na zona do cartão "Criar bot".
  const zonaPerfil = (alvo) => (alvo && alvo.closest ? alvo.closest('[data-drop="perfil"]') : null);
  raiz.ondragover = (ev) => {
    const zona = zonaPerfil(ev.target);
    if (!zona) return;
    ev.preventDefault();
    zona.classList.add("sobre");
  };
  raiz.ondragleave = (ev) => {
    const zona = zonaPerfil(ev.target);
    if (zona && !zona.contains(ev.relatedTarget)) zona.classList.remove("sobre");
  };
  raiz.ondrop = (ev) => {
    const zona = zonaPerfil(ev.target);
    if (!zona) return;
    ev.preventDefault();
    zona.classList.remove("sobre");
    const arquivo = ev.dataTransfer?.files?.[0];
    if (arquivo) enviarZipPerfil(arquivo);
  };
}

// Linha simplificada usada só para redesenhar a lista durante a busca.
function linhaCanalSimples(d) {
  return '<button class="pe-canal' + (P.origem === d.chave ? " sel" : "") + '" data-act="origem" data-v="' + esc(d.chave) + '">'
    + '<span class="pe-canal-marca">' + ico(d.tipo === "bot" ? "bot" : d.tipo === "canal" ? "send" : "users", 16) + "</span>"
    + '<span class="pe-canal-txt"><b>' + esc(d.nome) + "</b><small>" + (d.tipo === "canal" ? "CANAL" : d.tipo === "bot" ? "BOT" : "GRUPO")
    + (d.membros ? " • " + mil(d.membros) + " membros" : "") + "</small></span>"
    + (P.origem === d.chave ? '<span class="pe-canal-acao">' + ico("check", 15) + "</span>" : "") + "</button>";
}

export function vClonadorTg(S) {
  return '<div id="tgcRaiz"></div>';
}

export async function montarClonadorTg(S, api, aviso) {
  const raiz = document.getElementById("tgcRaiz");
  if (!raiz) return;
  P.api = api;
  if (DEMO) {
    const demo = demoDados();
    P.base = "demo"; P.status = demo.status; P.dialogs = demo.dialogs; P.regras = demo.regras;
    P.eventos = demo.status.eventos; P.funis = demo.funis; P.zip = demo.zip; P.destinos = demo.destinos;
    pintar();
    ligar(raiz);
    return;
  }
  if (!P._boot) {
    P._boot = true;
    pintar();
    ligar(raiz);
    const achou = await acharPonte();
    if (achou) await atualizarStatus().catch((e) => { P.erro = e.message; });
    await carregarHydra().catch(() => {});
    pintar();
    if (!P.timer) {
      P.timer = setInterval(async () => {
        if (!document.getElementById("tgcRaiz") || document.visibilityState !== "visible") return;
        if (P.job && P.job.situacao === "rodando") await acompanharJob(true).catch(() => {});
        else await atualizarStatus(true).catch(() => {});
        if (P.qr && !P.qr.pronto && P.login.etapa === "qr") await atualizarQr().catch(() => {});
      }, 3000);
    }
  } else {
    pintar();
    ligar(raiz);
  }
}