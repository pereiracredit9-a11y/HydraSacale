// Cloacker — camuflagem de imagem, áudio e vídeo do Estúdio.
//
// Mesmo produto que o CloakAds entrega (White Script + antifase no áudio, vídeo
// clássico com stream copiado, vídeo visual com zoom/rgb/jitter/capa/intro/tail e
// imagem com zoom, canais deslocados e texto tileado), com as correções que faltam
// lá: dono do job em toda rota, validação antes de cobrar, estorno em falha, erro
// sanitizado, limites reais e parâmetros que fazem o que prometem.
//
// O processamento roda no próprio servidor com FFmpeg. A fila é local e sequencial
// (um job pesado por vez) para o painel continuar respondendo.
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import { createReadStream, createWriteStream } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { gravarJSON, lerJSON, mimeDe, nomeSeguro } from "./util.mjs";
import { sintetizarVoz } from "./cloacker-tts.mjs";

export const FFMPEG = process.env.CLOACKER_FFMPEG || "ffmpeg";
export const FFPROBE = process.env.CLOACKER_FFPROBE || "ffprobe";

export const CUSTOS = { imagem: 0.5, audio: 1, video: 1, visual: 2 };
export const CUSTO_AUDIO = 1;
export const TIPOS = {
  imagem: ["jpg", "jpeg", "png", "webp", "bmp"],
  audio: ["mp3", "wav", "m4a", "aac", "ogg", "oga", "opus", "flac"],
  video: ["mp4", "mov", "webm", "mkv", "avi", "m4v"],
  visual: ["mp4", "mov", "webm", "mkv", "avi", "m4v"],
};
const EXTENSOES = new Set(Object.values(TIPOS).flat());
const PRESETS = { sutil: 1.01, leve: 1.02, moderado: 1.035, agressivo: 1.055, super: 1.085 };
const MODOS = ["whitescript", "compat"];
const PLATAFORMAS = ["tiktok", "facebook", "instagram", "youtube"];
const CATEGORIAS = {
  custom: "",
  geral: "Conteúdo original. Todos os direitos reservados ao autor. A reprodução sem autorização é proibida.",
  financas: "Planejamento financeiro é o primeiro passo para realizar seus objetivos. Organize suas contas e invista com calma.",
  receitas: "Receita caseira simples: separe os ingredientes, misture com cuidado e leve ao fogo na temperatura certa.",
  fitness: "Treino leve todos os dias melhora o condicionamento, a disposição e a qualidade do sono.",
  beleza: "Uma rotina de cuidados começa com a limpeza da pele e termina com proteção solar todos os dias.",
  viagem: "Antes de viajar, confira os documentos, o horário do embarque e leve apenas o necessário na bagagem.",
  pets: "Água limpa, alimentação equilibrada e visitas ao veterinário mantêm seu animal saudável por mais tempo.",
  tecnologia: "Mantenha seus aplicativos atualizados, use senhas diferentes e ative a verificação em duas etapas.",
  educacao: "Estudar um pouco por dia rende mais do que estudar tudo de uma vez na véspera da prova.",
  negocios: "Um bom negócio começa com um público bem definido e uma oferta clara, testada aos poucos.",
  saude: "Durma bem, beba água ao longo do dia e procure orientação médica antes de mudar sua rotina.",
};
const TEXTO_PADRAO = CATEGORIAS.geral;
const LIMITE_MB = Math.max(1, Math.min(1024, Number(process.env.CLOACKER_MAX_MB) || 200));
const SALDO_INICIAL = Math.max(0, Number(process.env.CLOACKER_CREDITOS) || 300);
const TTL_MS = 24 * 3600 * 1000;

const numero = (n, casas = 3) => Number(n).toFixed(casas).replace(/0+$/, "").replace(/\.$/, "");
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const booleano = (v) => v === true || v === "true" || v === "1" || v === 1;

function hashTexto(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rngDe(seed) {
  let a = hashTexto(String(seed)) || 1;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function slugDono(userId) {
  return String(userId || "local").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80) || "local";
}

// ---------- validação (o CloakAds cobra antes de validar; aqui é o contrário) ----------

export function validarOpcoes(kind, entrada = {}) {
  const o = entrada && typeof entrada === "object" && !Array.isArray(entrada) ? entrada : {};
  const erro = (mensagem) => { throw Object.assign(Error(mensagem), { status: 400, codigo: "OPCAO_INVALIDA" }); };
  if (!CUSTOS[kind]) erro("Tipo de proteção inválido.");
  const comum = {
    script: String(o.script || "").slice(0, 2000).trim(),
    categoria: Object.hasOwn(CATEGORIAS, o.categoria) ? o.categoria : "custom",
    voz: String(o.voz || "").slice(0, 80),
    idioma: String(o.idioma || "pt-BR").slice(0, 12),
    plataforma: PLATAFORMAS.includes(o.plataforma) ? o.plataforma : "tiktok",
    modo: MODOS.includes(o.modo) ? o.modo : "whitescript",
  };
  if (kind === "imagem") {
    const forca = Number(o.strength);
    if (!Number.isFinite(forca) || forca < 1 || forca > 10) erro("A força da imagem vai de 1 a 10.");
    return {
      ...comum,
      strength: Math.round(forca),
      flip: booleano(o.flip),
      // Marca d'água: sempre ligada (é a camada anti-IA), desligar é escolha do dono.
      texto: booleano(o.semTexto) === true ? "" : String(o.texto || "").slice(0, 1200),
    };
  }
  if (kind === "audio" || kind === "video") {
    return {
      ...comum,
      camuflarAudio: kind === "audio" ? true : booleano(o.camuflarAudio ?? true),
      limparMetadados: booleano(o.limparMetadados ?? true),
      velocidade: clamp(Number(o.velocidade) || 0, -10, 10),
    };
  }
  // visual
  const preset = Object.hasOwn(PRESETS, o.preset) ? o.preset : "moderado";
  const zoomPedido = o.zoom === undefined || o.zoom === null || o.zoom === "" ? PRESETS[preset] : Number(o.zoom);
  if (!Number.isFinite(zoomPedido) || zoomPedido < 1 || zoomPedido > 1.25) erro("O zoom vai de 1,00 a 1,25.");
  const fps = Number(o.fps);
  const opcoes = {
    ...comum,
    preset,
    zoom: clamp(zoomPedido, 1, 1.25),
    rgbShift: Math.round(clamp(Number(o.rgbShift) || 0, 0, 12)),
    jitter: Math.round(clamp(Number(o.jitter) || 0, 0, 15)),
    fps: o.fps === undefined || o.fps === null || o.fps === "" ? 0 : Math.round(clamp(fps || 0, 0, 60)),
    hflip: booleano(o.hflip),
    decoyOpacity: clamp(Number(o.decoyOpacity ?? 0.16), 0, 0.8),
    randomize: booleano(o.randomize),
    keepFraming: booleano(o.keepFraming),
    introDuration: clamp(Number(o.introDuration ?? 1.5), 0, 10),
    tailDuration: clamp(Number(o.tailDuration ?? 3), 0, 10),
    tailFps: Math.round(clamp(Number(o.tailFps) || 30, 1, 60)),
    tailMovement: o.tailMovement === "zoom" ? "zoom" : "static",
    extendBlackNoise: booleano(o.extendBlackNoise),
    extendMinutes: clamp(Number(o.extendMinutes ?? 10), 1, 15),
    audioCloak: booleano(o.audioCloak),
    camuflarAudio: booleano(o.camuflarAudio ?? true),
    limparMetadados: booleano(o.limparMetadados ?? true),
    velocidade: clamp(Number(o.velocidade) || 0, -10, 10),
  };
  if (opcoes.keepFraming) opcoes.zoom = 1;
  return opcoes;
}

// Parâmetros da imagem derivados do job: mesma semente = mesmo resultado, e a
// força muda o resultado de forma monotônica (o CloakAds sorteia e ignora a força).
export function parametrosImagem(seed, strength = 5) {
  const forca = clamp(Math.round(Number(strength) || 5), 1, 10);
  const r = rngDe(seed);
  const zoom = clamp(1 + 0.004 + (forca - 1) * 0.005 + r() * 0.012, 1, 1.12);
  const amplitude = clamp(1 + forca * 1.1, 2, 12);
  const angulo = r() * Math.PI * 2;
  const dx = Math.max(1, Math.round(Math.abs(Math.cos(angulo)) * amplitude));
  const dy = Math.round(Math.abs(Math.sin(angulo)) * amplitude * 0.7);
  return {
    zoom: Number(zoom.toFixed(4)),
    rdx: -dx, rdy: -dy, bdx: dx, bdy: dy,
    alpha: Number((0.10 + forca * 0.008).toFixed(3)),
    qualidade: forca >= 8 ? 4 : 3,
  };
}

export function filtroAudio({ x, w, alpha = 0.97, rev = -0.955, ganhoDb = 0, duracao }) {
  const d = Number(duracao) > 0 ? `,atrim=duration=${numero(duracao, 3)},asetpts=N/SR/TB` : "";
  return (
    `${x}aresample=44100,aformat=sample_fmts=fltp:channel_layouts=mono,pan=mono|c0=${numero(alpha)}*c0[x];` +
    `${w}aresample=44100,aformat=sample_fmts=fltp:channel_layouts=mono,volume=${numero(ganhoDb, 2)}dB${d}[w];` +
    `[x]asplit=2[xl][xr];[w]asplit=2[wl][wr];` +
    `[xl][wl]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[esq];` +
    `[xr]pan=mono|c0=${numero(rev)}*c0[xinv];` +
    `[xinv][wr]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[dir];` +
    `[esq][dir]join=inputs=2:channel_layout=stereo,alimiter=limit=0.97[a]`
  );
}

export function filtroVisual(o, { largura, altura }) {
  const W = Math.round(largura), H = Math.round(altura);
  const partes = [];
  const z = o.keepFraming ? 1 : clamp(Number(o.zoom) || 1, 1, 1.25);
  if (z > 1.0001) {
    partes.push(`scale=trunc(iw*${numero(z, 4)}/2)*2:trunc(ih*${numero(z, 4)}/2)*2`);
    partes.push(`crop=trunc(iw/${numero(z, 4)}/2)*2:trunc(ih/${numero(z, 4)}/2)*2`);
    partes.push(`scale=${W}:${H}`);
  }
  if (o.rgbShift > 0) partes.push(`rgbashift=rh=${-Math.abs(o.rgbShift)}:bh=${Math.abs(o.rgbShift)}`);
  if (o.jitter > 0) partes.push(`noise=alls=${o.jitter}:allf=${o.randomize ? "t+u" : "t"}:all_seed=${hashTexto(o.seed || "cloacker") % 100000}`);
  if (o.hflip) partes.push("hflip");
  partes.push("setsar=1", "format=yuv420p");
  return partes.join(",");
}

// Texto do White Script (ou da categoria) desenhado em tile. É a camada que
// envenena OCR/IA sem estragar a arte.
export function quebrarTexto(texto, largura = 34) {
  const palavras = String(texto || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const linhas = [];
  let atual = "";
  for (const p of palavras) {
    if ((atual + " " + p).trim().length > largura && atual) { linhas.push(atual); atual = p; }
    else atual = (atual + " " + p).trim();
  }
  if (atual) linhas.push(atual);
  return linhas.slice(0, 4).join("\n");
}

export function filtroTexto({ texto, alpha, largura, colunas = 2, linhas = 4 }) {
  const t = quebrarTexto(texto, 32);
  if (!t) return "";
  const a = numero(alpha, 3);
  const fonte = Math.max(12, Math.round(largura / 30));
  const filtros = [];
  for (let c = 0; c < colunas; c++) {
    for (let l = 0; l < linhas; l++) {
      const x = `w*${numero(0.04 + c * 0.5, 3)}`;
      const y = `h*${numero(0.06 + l * 0.24, 3)}`;
      filtros.push(
        `drawtext=fontfile=fonte.ttf:textfile=texto.txt:fontsize=${fonte}:line_spacing=${Math.round(fonte * 0.25)}` +
        `:fontcolor=0xEDEDED@${a}:shadowcolor=0x000000@${numero(a * 0.55, 3)}:shadowx=1:shadowy=1:x=${x}:y=${y}`
      );
    }
  }
  return filtros.join(",");
}

export function custoDe(kind, opcoes = {}) {
  const base = CUSTOS[kind];
  if (!base) return 0;
  return base + (kind === "visual" && opcoes.audioCloak ? CUSTO_AUDIO : 0);
}

// ---------- execução ----------

function rodar(bin, args, { cwd, timeoutMs = 30 * 60 * 1000, duracao = 0, aoProgresso, entrada } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { cwd, windowsHide: true });
    let erro = "", saida = "", encerrado = false;
    const relogio = setTimeout(() => { try { p.kill("SIGKILL"); } catch {} }, timeoutMs);
    p.stdout.on("data", (d) => {
      const s = d.toString();
      saida += s;
      if (aoProgresso && duracao > 0) {
        const m = /out_time_ms=(\d+)/.exec(s);
        if (m) {
          const seg = Number(m[1]) / 1e6;
          aoProgresso(clamp(seg / duracao, 0, 1));
        }
      }
      if (saida.length > 40000) saida = saida.slice(-40000);
    });
    p.stderr.on("data", (d) => { erro += d.toString(); if (erro.length > 40000) erro = erro.slice(-40000); });
    p.on("error", (e) => { encerrado = true; clearTimeout(relogio); reject(e); });
    p.on("close", (codigo) => {
      if (encerrado) return;
      clearTimeout(relogio);
      if (codigo === 0) resolve({ saida, erro });
      else reject(Object.assign(Error(`ffmpeg falhou (${codigo})`), { ffmpeg: erro.slice(-6000), status: 500 }));
    });
    if (entrada !== undefined) p.stdin.end(String(entrada)); else p.stdin.end();
  });
}

// O pacote portátil leva só o FFmpeg; sem ffprobe, a sonda sai do próprio -i.
export function sondaPeloFFmpeg(texto) {
  const streams = [];
  let largura = 0, altura = 0;
  for (const linha of String(texto || "").split(/\r?\n/)) {
    const tipo = /Stream #\S+.*?: (Video|Audio|Subtitle|Data): (\w+)/.exec(linha);
    if (!tipo) continue;
    const codec_type = tipo[1].toLowerCase();
    const codec_name = tipo[2];
    if (codec_type === "video") {
      const dim = /(\d{2,5})x(\d{2,5})/.exec(linha);
      if (dim) { largura = Number(dim[1]); altura = Number(dim[2]); }
      streams.push({ codec_type, codec_name, width: largura, height: altura });
    } else {
      streams.push({ codec_type, codec_name });
    }
  }
  const dur = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(texto || "");
  const duration = dur ? Number(dur[1]) * 3600 + Number(dur[2]) * 60 + Number(dur[3]) : 0;
  return { streams, format: { duration } };
}

async function sonda(arquivo, cwd) {
  try {
    const r = await rodar(FFPROBE, ["-v", "error", "-show_streams", "-show_format", "-of", "json", arquivo], { cwd, timeoutMs: 60_000 });
    return JSON.parse(r.saida || "{}");
  } catch {
    const r = await rodar(FFMPEG, ["-hide_banner", "-i", arquivo], { cwd, timeoutMs: 60_000 }).catch((e) => ({ erro: e.ffmpeg || "" }));
    return sondaPeloFFmpeg(r.erro || "");
  }
}

function fluxoDe(info, tipo) {
  return (Array.isArray(info.streams) ? info.streams : []).find((s) => s.codec_type === tipo) || null;
}
function duracaoDe(info) {
  const d = Number(info?.format?.duration);
  if (Number.isFinite(d) && d > 0) return d;
  return (Array.isArray(info?.streams) ? info.streams : []).reduce((maior, s) => Math.max(maior, Number(s.duration) || 0), 0) || 0;
}

async function rmsDb(arquivo, cwd) {
  const r = await rodar(FFMPEG, ["-hide_banner", "-i", arquivo, "-af", "volumedetect", "-f", "null", "-"], { cwd, timeoutMs: 60_000 });
  const m = /mean_volume:\s*(-?[\d.]+) dB/.exec(r.erro);
  return m ? Number(m[1]) : -20;
}

async function fonteDoTexto() {
  const candidatos = [
    "C:/Windows/Fonts/arial.ttf",
    "C:/Windows/Fonts/segoeui.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
  ];
  for (const c of candidatos) { try { await fs.access(c); return c; } catch {} }
  return null;
}

function textoDoJob(opcoes) {
  return String(opcoes.script || "").trim() || CATEGORIAS[opcoes.categoria] || TEXTO_PADRAO;
}

function alvoVozDb(plataforma) {
  if (plataforma === "facebook") return -53.5;
  if (plataforma === "youtube") return -50;
  return -45.7;
}

// ---------- Cloacker ----------

export class Cloacker {
  constructor(base) {
    this.base = path.join(base, "cloacker");
    this.fila = [];
    this.rodando = 0;
    this.concorrencia = Math.max(1, Math.min(3, Number(process.env.CLOACKER_CONCORRENCIA) || 1));
    this.estados = new Map();
    this.progressoSalvo = new Map();
  }

  pasta(userId) { return path.join(this.base, slugDono(userId)); }

  async estado(userId) {
    const chave = slugDono(userId);
    if (this.estados.has(chave)) return this.estados.get(chave);
    const arquivo = path.join(this.pasta(userId), "estado.json");
    let estado = await lerJSON(arquivo, null);
    if (!estado || typeof estado !== "object") estado = { saldo: SALDO_INICIAL, jobs: [], criadoEm: new Date().toISOString() };
    if (!Number.isFinite(Number(estado.saldo))) estado.saldo = SALDO_INICIAL;
    if (!Array.isArray(estado.jobs)) estado.jobs = [];
    // Jobs que estavam processando quando o servidor caiu não voltam sozinhos.
    for (const j of estado.jobs) {
      if (j.status === "processando" || j.status === "na_fila") {
        j.status = "erro";
        j.mensagem = "O servidor reiniciou durante o processamento. Tente de novo.";
        if (j.custo && !j.estornado) { estado.saldo = Number((estado.saldo + j.custo).toFixed(2)); j.estornado = true; }
      }
    }
    this.estados.set(chave, estado);
    return estado;
  }

  async salvar(userId, estado) {
    const alvo = await this.estado(userId);
    await gravarJSON(path.join(this.pasta(userId), "estado.json"), estado || alvo);
  }

  async painel(userId) {
    const estado = await this.estado(userId);
    await this.limparAntigos(userId, estado);
    return {
      saldo: Number(estado.saldo.toFixed(2)),
      custos: { ...CUSTOS, audioVisual: CUSTOS.visual + CUSTO_AUDIO },
      limiteMb: LIMITE_MB,
      concorrencia: this.concorrencia,
      jobs: estado.jobs.slice(0, 40).map((j) => this.publico(j)),
      categorias: Object.keys(CATEGORIAS).map((id) => ({ id, texto: CATEGORIAS[id] })),
      presets: PRESETS,
      voz: process.platform === "win32" ? "sapi" : "espeak-ng",
    };
  }

  publico(job) {
    return {
      id: job.id, kind: job.kind, status: job.status, progresso: Math.round((job.progresso || 0) * 100),
      criadoEm: job.criadoEm, atualizadoEm: job.atualizadoEm, custo: job.custo,
      nome: job.nome, saida: job.saida ? { nome: job.saida.nome, mime: job.saida.mime, bytes: job.saida.bytes } : null,
      mensagem: job.mensagem || "", opcoes: job.opcoesResumo || {},
    };
  }

  async limparAntigos(userId, estado) {
    const agora = Date.now();
    const vivos = [];
    for (const j of estado.jobs) {
      if (agora - Date.parse(j.criadoEm || 0) > TTL_MS && j.status !== "processando") {
        await fs.rm(path.join(this.pasta(userId), j.id), { recursive: true, force: true }).catch(() => {});
      } else vivos.push(j);
    }
    if (vivos.length !== estado.jobs.length) { estado.jobs = vivos; await this.salvar(userId, estado); }
    // assets sem job usando há mais de 24 h
    const pastaAssets = path.join(this.pasta(userId), "assets");
    try {
      for (const nome of await fs.readdir(pastaAssets)) {
        const p = path.join(pastaAssets, nome);
        const st = await fs.stat(p).catch(() => null);
        if (st && agora - st.mtimeMs > TTL_MS) await fs.rm(p, { force: true, recursive: true }).catch(() => {});
      }
    } catch {}
  }

  async criarArquivo(userId, req, { nome = "arquivo", limiteMb } = {}) {
    const seguro = nomeSeguro(nome);
    const ext = (seguro.split(".").pop() || "").toLowerCase();
    if (!EXTENSOES.has(ext)) throw Object.assign(Error("Formato não aceito. Use imagem, áudio ou vídeo comum."), { status: 400, codigo: "FORMATO" });
    const maxMb = Math.max(1, Math.min(LIMITE_MB, Number(limiteMb) || LIMITE_MB));
    const limite = maxMb * 1024 * 1024;
    const id = crypto.randomUUID();
    const pasta = path.join(this.pasta(userId), "assets");
    await fs.mkdir(pasta, { recursive: true });
    const destino = path.join(pasta, id + "." + ext);
    const parcial = destino + ".part";
    let total = 0, recusado = null;
    const saida = createWriteStream(parcial);
    try {
      await new Promise((resolve, reject) => {
        req.on("data", (pedaco) => {
          if (recusado) return;
          total += pedaco.length;
          if (total > limite) {
            recusado = Object.assign(Error(`Arquivo acima de ${maxMb} MB.`), { status: 413, codigo: "ARQUIVO_GRANDE" });
            req.unpipe(saida);
            saida.destroy();
            req.resume();
            reject(recusado);
          }
        });
        req.pipe(saida);
        saida.on("finish", resolve);
        saida.on("error", reject);
        req.on("error", reject);
      });
      if (!total) throw Object.assign(Error("Nenhum arquivo foi enviado."), { status: 400 });
      await fs.rename(parcial, destino);
      // Guarda o nome original para o arquivo final sair com nome legível.
      await fs.mkdir(path.join(pasta, "nomes"), { recursive: true });
      await fs.writeFile(path.join(pasta, "nomes", id + ".txt"), seguro, "utf8").catch(() => {});
      const tipo = mimeDe(destino);
      return { id, nome: seguro, ext, bytes: total, tipo };
    } catch (e) {
      await fs.rm(parcial, { force: true }).catch(() => {});
      await fs.rm(destino, { force: true }).catch(() => {});
      throw e;
    }
  }

  async nomeDoAsset(userId, id) {
    if (!/^[a-f0-9-]{36}$/.test(String(id || ""))) return "";
    const arq = path.join(this.pasta(userId), "assets", "nomes", id + ".txt");
    try { return (await fs.readFile(arq, "utf8")).trim(); } catch { return ""; }
  }

  async caminhoAsset(userId, id) {
    if (!/^[a-f0-9-]{36}$/.test(String(id || ""))) throw Object.assign(Error("Arquivo inválido."), { status: 400 });
    const pasta = path.join(this.pasta(userId), "assets");
    const nomes = await fs.readdir(pasta).catch(() => []);
    const achado = nomes.find((n) => n.startsWith(id + "."));
    if (!achado) throw Object.assign(Error("O arquivo enviado expirou. Envie de novo."), { status: 410, codigo: "ARQUIVO_EXPIRADO" });
    return path.join(pasta, achado);
  }

  async criarJob(userId, corpo = {}) {
    const kind = String(corpo.kind || "");
    if (!CUSTOS[kind]) throw Object.assign(Error("Escolha imagem, áudio, vídeo ou vídeo visual."), { status: 400 });
    const opcoes = validarOpcoes(kind, corpo.opcoes || corpo.options || {});
    const entrada = await this.caminhoAsset(userId, corpo.arquivo);
    const extras = {};
    for (const chave of ["capa", "decoy", "intro", "tail"]) {
      if (corpo[chave]) extras[chave] = await this.caminhoAsset(userId, corpo[chave]);
    }
    // Valida de verdade antes de cobrar: precisa ter o fluxo certo e abrir.
    const info = await sonda(entrada, this.base);
    const temVideo = !!fluxoDe(info, "video");
    const temAudio = !!fluxoDe(info, "audio");
    if ((kind === "video" || kind === "visual") && !temVideo) throw Object.assign(Error("Este arquivo não tem vídeo. Envie um MP4, MOV ou WebM."), { status: 400, codigo: "SEM_VIDEO" });
    if (kind === "audio" && !temAudio) throw Object.assign(Error("Este arquivo não tem áudio. Envie um MP3, WAV ou M4A."), { status: 400, codigo: "SEM_AUDIO" });
    if (kind === "imagem" && !temVideo) throw Object.assign(Error("Este arquivo não é uma imagem válida."), { status: 400, codigo: "SEM_IMAGEM" });
    if (!opcoes.script && kind !== "imagem" && opcoes.categoria === "custom") opcoes.script = TEXTO_PADRAO;

    const custo = custoDe(kind, opcoes);
    const estado = await this.estado(userId);
    if (estado.saldo + 1e-9 < custo) {
      throw Object.assign(Error(`Seu saldo é ${estado.saldo.toFixed(2)} crédito(s) e este job custa ${custo}.`), { status: 402, codigo: "SEM_CREDITO" });
    }
    estado.saldo = Number((estado.saldo - custo).toFixed(2));
    const id = crypto.randomUUID();
    const job = {
      id, userId: slugDono(userId), kind, status: "na_fila", progresso: 0,
      criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), custo,
      nome: (await this.nomeDoAsset(userId, corpo.arquivo)) || path.basename(entrada), opcoes,
      opcoesResumo: resumoOpcoes(kind, opcoes),
      saida: null, mensagem: "", estornado: false,
    };
    const pasta = path.join(this.pasta(userId), id);
    await fs.mkdir(pasta, { recursive: true });
    // Copia as entradas para a pasta do job (o asset pode expirar antes do fim da fila).
    job.entrada = "entrada" + path.extname(entrada);
    await fs.copyFile(entrada, path.join(pasta, job.entrada));
    for (const [chave, arquivo] of Object.entries(extras)) {
      const nome = chave + path.extname(arquivo);
      await fs.copyFile(arquivo, path.join(pasta, nome));
      job[chave] = nome;
    }
    await gravarJSON(path.join(pasta, "job.json"), job);
    estado.jobs.unshift(job);
    if (estado.jobs.length > 80) {
      for (const velho of estado.jobs.slice(80)) await fs.rm(path.join(this.pasta(userId), velho.id), { recursive: true, force: true }).catch(() => {});
      estado.jobs = estado.jobs.slice(0, 80);
    }
    await this.salvar(userId, estado);
    this.fila.push({ userId, id });
    this.bombear();
    return this.publico(job);
  }

  bombear() {
    while (this.rodando < this.concorrencia && this.fila.length) {
      const item = this.fila.shift();
      this.rodando++;
      this.executar(item.userId, item.id)
        .catch(() => {})
        .finally(() => { this.rodando--; this.bombear(); });
    }
  }

  async atualizar(userId, id, mudancas, { salvar = true } = {}) {
    const estado = await this.estado(userId);
    const job = estado.jobs.find((j) => j.id === id);
    if (!job) return null;
    Object.assign(job, mudancas, { atualizadoEm: new Date().toISOString() });
    if (salvar) await this.salvar(userId, estado);
    return job;
  }

  async executar(userId, id) {
    const estado = await this.estado(userId);
    const job = estado.jobs.find((j) => j.id === id);
    if (!job) return;
    const pasta = path.join(this.pasta(userId), id);
    await this.atualizar(userId, id, { status: "processando", progresso: 0.02, mensagem: "" });
    const progresso = (valor) => {
      const agora = Date.now(), ultimo = this.progressoSalvo.get(id) || 0;
      if (agora - ultimo < 900 && valor < 0.99) return;
      this.progressoSalvo.set(id, agora);
      this.atualizar(userId, id, { progresso: clamp(valor, 0, 0.99) }, { salvar: true }).catch(() => {});
    };
    try {
      let saida;
      if (job.kind === "imagem") saida = await this.imagem(job, pasta, progresso);
      else if (job.kind === "audio") saida = await this.audio(job, pasta, progresso);
      else if (job.kind === "video") saida = await this.video(job, pasta, progresso);
      else saida = await this.visual(job, pasta, progresso);
      const st = await fs.stat(path.join(pasta, saida.nome));
      await this.atualizar(userId, id, {
        status: "concluido", progresso: 1,
        saida: { nome: saida.nome, mime: saida.mime, bytes: st.size },
      });
    } catch (e) {
      // stderr do FFmpeg fica no log interno; o cliente recebe mensagem genérica.
      await fs.appendFile(path.join(pasta, "erro.log"), `[${new Date().toISOString()}] ${e.stack || e.message}\n${e.ffmpeg || ""}\n`).catch(() => {});
      const estadoAtual = await this.estado(userId);
      const atual = estadoAtual.jobs.find((j) => j.id === id);
      if (atual && !atual.estornado) {
        estadoAtual.saldo = Number((estadoAtual.saldo + atual.custo).toFixed(2));
        atual.estornado = true;
      }
      await this.atualizar(userId, id, {
        status: "erro", progresso: 1,
        mensagem: "Não foi possível processar este arquivo. Confira o formato e tente de novo. O crédito foi devolvido.",
      });
    } finally {
      this.progressoSalvo.delete(id);
      // A entrada e as imagens auxiliares já foram copiadas; os temporários saem.
      for (const nome of await fs.readdir(pasta).catch(() => [])) {
        if (/^(tmp|seg|intro|tail|ext|montagem|voz|silencio|list)/i.test(nome)) {
          await fs.rm(path.join(pasta, nome), { recursive: true, force: true }).catch(() => {});
        }
      }
    }
  }

  // ---------- pipelines ----------

  async prepararVoz(job, pasta, opcoes) {
    const texto = textoDoJob(opcoes);
    const r = await sintetizarVoz(texto, pasta, {
      voz: opcoes.voz, idioma: opcoes.idioma, velocidade: opcoes.velocidade, ffmpeg: FFMPEG,
    });
    return { arquivo: path.basename(r.arquivo), texto, motor: r.motor, aviso: r.aviso || "" };
  }

  async audio(job, pasta, progresso) {
    const o = job.opcoes;
    const info = await sonda(job.entrada, pasta);
    const dur = duracaoDe(info) || 1;
    const voz = await this.prepararVoz(job, pasta, o);
    const ganho = alvoVozDb(o.plataforma) - (await rmsDb(voz.arquivo, pasta));
    const rev = o.modo === "compat" ? -0.436 : -0.955;
    const filtro = filtroAudio({ x: "[0:a]", w: "[1:a]", alpha: 0.97, rev, ganhoDb: ganho, duracao: dur });
    const saida = "saida.mp3";
    // Stream_loop infinito da voz + atrim no filtro cobre áudios curtos e longos.
    await rodar(FFMPEG, [
      "-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-nostats",
      "-i", job.entrada, "-stream_loop", "-1", "-i", voz.arquivo,
      "-filter_complex", filtro, "-map", "[a]",
      "-c:a", "libmp3lame", "-b:a", "192k", "-ar", "44100", "-ac", "2",
      "-map_metadata", "-1", "-fflags", "+bitexact", "-t", numero(dur, 3),
      saida,
    ], { cwd: pasta, duracao: dur, aoProgresso: (p) => progresso(0.05 + p * 0.9) });
    job.voz = voz;
    return { nome: saida, mime: "audio/mpeg" };
  }

  async video(job, pasta, progresso) {
    const o = job.opcoes;
    const info = await sonda(job.entrada, pasta);
    const dur = duracaoDe(info) || 1;
    const temAudio = !!fluxoDe(info, "audio");
    let iVoz = 1;
    if (!temAudio) {
      await rodar(FFMPEG, ["-y", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", numero(dur, 3), "-c:a", "pcm_s16le", "silencio.wav"], { cwd: pasta });
      iVoz = 2;
    }
    const voz = await this.prepararVoz(job, pasta, o);
    const ganho = alvoVozDb(o.plataforma) - (await rmsDb(voz.arquivo, pasta));
    const rev = o.modo === "compat" ? -0.436 : -0.955;
    const filtro = o.camuflarAudio
      ? `[0:a]anull[x0];` + filtroAudio({ x: "[x0]", w: `[${iVoz}:a]`, alpha: 0.97, rev, ganhoDb: ganho, duracao: dur })
      : null;
    const args = [
      "-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-nostats",
      "-i", job.entrada,
      "-stream_loop", "-1", "-i", voz.arquivo,
    ];
    if (!temAudio) args.push("-i", "silencio.wav");
    if (filtro) args.push("-filter_complex", filtro);
    args.push("-map", "0:v:0");
    if (filtro) args.push("-map", "[a]");
    else args.push("-map", temAudio ? "0:a:0" : `${iVoz}:a:0`);
    args.push(
      "-c:v", "copy",
      "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
      "-map_metadata", "-1",
      "-metadata:s:v:0", "encoder=", "-metadata:s:a:0", "encoder=",
      "-fflags", "+bitexact", "-movflags", "+faststart",
      "-t", numero(dur, 3),
      "saida.mp4"
    );
    await rodar(FFMPEG, args, { cwd: pasta, duracao: dur, aoProgresso: (p) => progresso(0.05 + p * 0.9) });
    job.voz = voz;
    return { nome: "saida.mp4", mime: "video/mp4" };
  }

  async imagem(job, pasta, progresso) {
    const o = job.opcoes;
    const info = await sonda(job.entrada, pasta);
    const fluxo = fluxoDe(info, "video");
    const W = Math.max(2, Math.round(Number(fluxo?.width) || 900));
    const H = Math.max(2, Math.round(Number(fluxo?.height) || 900));
    const p = parametrosImagem(job.id, o.strength);
    const texto = String(o.texto || "").trim() || textoDoJob(o);
    if (texto) await fs.writeFile(path.join(pasta, "texto.txt"), quebrarTexto(texto, 32), "utf8");
    const fonte = await fonteDoTexto();
    if (fonte) await fs.copyFile(fonte, path.join(pasta, "fonte.ttf")).catch(() => {});

    const filtros = [
      `scale=${W}:${H}:force_original_aspect_ratio=decrease`,
      `pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black`,
      "setsar=1",
      "format=rgb24",
    ];
    const cadeia = [];
    if (job.capa) {
      cadeia.push(`[0:v]${filtros.join(",")}[base]`);
      cadeia.push(`[1:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,format=rgb24[capa]`);
      cadeia.push(`[base][capa]blend=all_expr='A*0.46+B*0.54'[mix]`);
    } else {
      cadeia.push(`[0:v]${filtros.join(",")}[mix]`);
    }
    const efeitos = [];
    efeitos.push(`scale=trunc(iw*${numero(p.zoom, 4)}/2)*2:trunc(ih*${numero(p.zoom, 4)}/2)*2`);
    efeitos.push(`crop=trunc(iw/${numero(p.zoom, 4)}/2)*2:trunc(ih/${numero(p.zoom, 4)}/2)*2`);
    efeitos.push(`scale=${W}:${H}`);
    if (o.flip) efeitos.push("hflip");
    efeitos.push(`rgbashift=rh=${p.rdx}:rv=${p.rdy}:bh=${p.bdx}:bv=${p.bdy}`);
    const textoFiltro = texto && fonte ? filtroTexto({ texto, alpha: p.alpha, largura: W }) : "";
    if (textoFiltro) efeitos.push(textoFiltro);
    cadeia.push(`[mix]${efeitos.join(",")}[v]`);
    const args = ["-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-nostats", "-i", job.entrada];
    if (job.capa) args.push("-i", job.capa);
    args.push(
      "-filter_complex", cadeia.join(";"), "-map", "[v]", "-frames:v", "1",
      "-c:v", "mjpeg", "-q:v", String(p.qualidade), "-pix_fmt", "yuvj420p",
      "-map_metadata", "-1", "-fflags", "+bitexact", "saida.jpg"
    );
    await rodar(FFMPEG, args, { cwd: pasta, duracao: 1, aoProgresso: (x) => progresso(0.05 + x * 0.9) });
    job.parametros = p;
    return { nome: "saida.jpg", mime: "image/jpeg" };
  }

  async visual(job, pasta, progresso) {
    const o = job.opcoes;
    const info = await sonda(job.entrada, pasta);
    const fluxo = fluxoDe(info, "video");
    const W = Math.max(2, Math.round(Number(fluxo?.width) || 720) / 2) * 2;
    const H = Math.max(2, Math.round(Number(fluxo?.height) || 1280) / 2) * 2;
    const fpsOrigem = Number(String(fluxo?.avg_frame_rate || fluxo?.r_frame_rate || "25").split("/")[0]) / (Number(String(fluxo?.avg_frame_rate || "25").split("/")[1]) || 1) || 25;
    const fps = o.fps > 0 ? o.fps : Math.round(clamp(fpsOrigem, 1, 60));
    const dur = duracaoDe(info) || 1;
    const temAudio = !!fluxoDe(info, "audio");
    const segmentos = [];

    // 1) conteúdo
    const filtroV = filtroVisual({ ...o, seed: job.id }, { largura: W, altura: H });
    let filtroConteudo;
    const argsConteudo = ["-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-nostats", "-i", job.entrada];
    let idxDecoy = -1;
    if (job.decoy) { idxDecoy = argsConteudo.filter((a) => a === "-i").length; argsConteudo.push("-i", job.decoy); }
    let idxSilencio = -1;
    if (!temAudio) { idxSilencio = argsConteudo.filter((a) => a === "-i").length; argsConteudo.push("-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo"); }
    const audioLabel = temAudio ? "[0:a]" : `[${idxSilencio}:a]`;
    filtroConteudo =
      `[0:v]fps=${fps},scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,${filtroV}[v0];` +
      (job.decoy
        ? `[${idxDecoy}:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,format=rgba,colorchannelmixer=aa=${numero(o.decoyOpacity, 2)}[dec];[v0][dec]overlay=0:0:format=auto[v];`
        : `[v0]null[v];`) +
      `${audioLabel}aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo[a]`;
    const duracaoConteudo = o.fps > 0 ? dur : dur;
    argsConteudo.push(
      "-filter_complex", filtroConteudo, "-map", "[v]", "-map", "[a]",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
      "-t", numero(duracaoConteudo, 3), "-video_track_timescale", "90000",
      "seg-conteudo.mp4"
    );
    await rodar(FFMPEG, argsConteudo, { cwd: pasta, duracao: dur, aoProgresso: (p) => progresso(0.02 + p * 0.35) });
    segmentos.push("seg-conteudo.mp4");

    // 2) intro e tail (imagens) — mesma resolução/fps/áudio para o concat
    let passo = 0.37;
    for (const [chave, duracao, movimento] of [["intro", o.introDuration, "static"], ["tail", o.tailDuration, o.tailMovement]]) {
      if (!job[chave] || !duracao) continue;
      const nome = `seg-${chave}.mp4`;
      const quadros = Math.max(1, Math.round(duracao * fps));
      let vf = `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${fps}`;
      if (movimento === "zoom") {
        // Animação real (o CloakAds anuncia "zoom" e entrega quadro parado):
        // a escala cresce por quadro e o crop central mantém o tamanho final.
        vf += `,scale=w='trunc(iw*(1+0.06*min(t/${numero(duracao, 3)},1))/2)*2':h=-2:eval=frame,crop=${W}:${H}:(iw-${W})/2:(ih-${H})/2`;
      }
      vf += ",format=yuv420p";
      await rodar(FFMPEG, [
        "-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-nostats",
        "-loop", "1", "-framerate", String(fps), "-i", job[chave],
        "-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo",
        "-filter_complex", `[0:v]${vf}[v];[1:a]atrim=duration=${numero(duracao, 3)},asetpts=N/SR/TB[a]`,
        "-map", "[v]", "-map", "[a]",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
        "-t", numero(duracao, 3), "-video_track_timescale", "90000", nome,
      ], { cwd: pasta, duracao, aoProgresso: (p) => progresso(passo + p * 0.04) });
      passo += 0.04;
      segmentos.push(nome);
    }

    // 3) extensão preta com ruído (minutos respeitados de verdade)
    if (o.extendBlackNoise && o.extendMinutes > 0) {
      const segundos = o.extendMinutes * 60;
      await rodar(FFMPEG, [
        "-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-nostats",
        "-f", "lavfi", "-i", `color=black:s=${W}x${H}:r=${fps}:d=${segundos}`,
        "-f", "lavfi", "-i", `anoisesrc=color=white:amplitude=0.07:sample_rate=44100:duration=${segundos}`,
        "-filter_complex", "[0:v]noise=alls=3:allf=t+u,format=yuv420p[v];[1:a]aformat=channel_layouts=stereo,volume=0.7[a]",
        "-map", "[v]", "-map", "[a]",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-ac", "2",
        "-t", String(segundos), "-video_track_timescale", "90000", "seg-extensao.mp4",
      ], { cwd: pasta, duracao: segundos, aoProgresso: (p) => progresso(0.45 + p * 0.1) });
      segmentos.push("seg-extensao.mp4");
    }

    // 4) concat
    await fs.writeFile(path.join(pasta, "lista.txt"), segmentos.map((n) => `file '${n}'`).join("\n"), "utf8");
    await rodar(FFMPEG, ["-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "lista.txt", "-c", "copy", "-video_track_timescale", "90000", "montagem.mp4"], { cwd: pasta });
    progresso(0.58);

    const infoMontagem = await sonda("montagem.mp4", pasta);
    const durFinal = duracaoDe(infoMontagem) || dur;

    // 5) áudio final: antifase + White Script, ou cópia do áudio montado
    if (o.audioCloak) {
      const voz = await this.prepararVoz(job, pasta, o);
      const ganho = alvoVozDb(o.plataforma) - (await rmsDb(voz.arquivo, pasta));
      const rev = o.modo === "compat" ? -0.436 : -0.955;
      const filtro = filtroAudio({ x: "[0:a]", w: "[1:a]", alpha: 0.97, rev, ganhoDb: ganho, duracao: durFinal });
      await rodar(FFMPEG, [
        "-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-nostats",
        "-i", "montagem.mp4", "-stream_loop", "-1", "-i", voz.arquivo,
        "-filter_complex", filtro, "-map", "0:v:0", "-map", "[a]",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
        "-map_metadata", "-1", "-metadata:s:v:0", "encoder=", "-metadata:s:a:0", "encoder=",
        "-fflags", "+bitexact", "-movflags", "+faststart", "-t", numero(durFinal, 3), "saida.mp4",
      ], { cwd: pasta, duracao: durFinal, aoProgresso: (p) => progresso(0.6 + p * 0.38) });
      job.voz = voz;
    } else {
      await rodar(FFMPEG, [
        "-y", "-hide_banner", "-loglevel", "error", "-i", "montagem.mp4",
        "-c", "copy", "-map_metadata", "-1", "-metadata:s:v:0", "encoder=", "-metadata:s:a:0", "encoder=",
        "-fflags", "+bitexact", "-movflags", "+faststart", "saida.mp4",
      ], { cwd: pasta });
      progresso(0.98);
    }
    return { nome: "saida.mp4", mime: "video/mp4" };
  }

  // ---------- leitura/entrega ----------

  async listar(userId) {
    const estado = await this.estado(userId);
    await this.limparAntigos(userId, estado);
    return estado.jobs.slice(0, 40).map((j) => this.publico(j));
  }

  async status(userId, id) {
    const estado = await this.estado(userId);
    const job = estado.jobs.find((j) => j.id === id);
    if (!job) throw Object.assign(Error("Job não encontrado."), { status: 404 });
    return this.publico(job);
  }

  async arquivoSaida(userId, id) {
    const estado = await this.estado(userId);
    const job = estado.jobs.find((j) => j.id === id);
    if (!job) throw Object.assign(Error("Job não encontrado."), { status: 404 });
    if (job.status !== "concluido" || !job.saida) throw Object.assign(Error("Este job ainda não tem arquivo pronto."), { status: 409 });
    const arquivo = path.join(this.pasta(userId), id, job.saida.nome);
    await fs.access(arquivo);
    return { arquivo, mime: job.saida.mime, nome: nomeSaida(job) };
  }

  async excluir(userId, id) {
    const estado = await this.estado(userId);
    const i = estado.jobs.findIndex((j) => j.id === id);
    if (i < 0) throw Object.assign(Error("Job não encontrado."), { status: 404 });
    const job = estado.jobs[i];
    if (job.status === "processando") throw Object.assign(Error("Espere o processamento terminar para apagar."), { status: 409 });
    estado.jobs.splice(i, 1);
    await this.salvar(userId, estado);
    await fs.rm(path.join(this.pasta(userId), id), { recursive: true, force: true }).catch(() => {});
    return { ok: true };
  }

  async adicionarCreditos(userId, valor) {
    const quantos = Number(valor);
    if (!Number.isFinite(quantos) || quantos <= 0 || quantos > 100000) throw Object.assign(Error("Valor de créditos inválido."), { status: 400 });
    const estado = await this.estado(userId);
    estado.saldo = Number((estado.saldo + quantos).toFixed(2));
    await this.salvar(userId, estado);
    return { saldo: estado.saldo };
  }

  // usado nos testes e no painel para explicar o que foi feito
  async detalhe(userId, id) {
    const estado = await this.estado(userId);
    return estado.jobs.find((j) => j.id === id) || null;
  }
}

function resumoOpcoes(kind, o) {
  if (kind === "imagem") return { strength: o.strength, flip: o.flip, categoria: o.categoria };
  if (kind === "visual") return {
    zoom: o.zoom, rgbShift: o.rgbShift, jitter: o.jitter, fps: o.fps, hflip: o.hflip,
    intro: o.introDuration, tail: o.tailDuration, extend: o.extendBlackNoise ? o.extendMinutes : 0,
    audioCloak: o.audioCloak, modo: o.modo,
  };
  return { plataforma: o.plataforma, modo: o.modo, categoria: o.categoria };
}

function nomeSaida(job) {
  const ext = job.saida?.nome?.split(".").pop() || "bin";
  const base = String(job.nome || "arquivo").replace(/\.[^.]+$/, "").replace(/[^\p{L}\p{N}._ -]/gu, "_").slice(0, 60) || "cloacker";
  return `${base}-cloacker.${ext}`;
}

export const cloackerUtil = { validarOpcoes, parametrosImagem, filtroAudio, filtroVisual, filtroTexto, custoDe, sondaPeloFFmpeg, CATEGORIAS, PRESETS, TEXTO_PADRAO, LIMITE_MB };
