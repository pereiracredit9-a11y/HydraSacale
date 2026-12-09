// Variação de mídia por conta: o mesmo conteúdo sai diferente em cada perfil.
// O arquivo muda de bytes e de leitura (espelho, corte, velocidade, cor) sem mudar o que a pessoa vê,
// o que quebra o hash do arquivo e parte do hash perceptual usado para ligar cópias entre contas.
// Tudo com ffmpeg e semente determinística: a mesma conta sempre recebe a mesma versão daquele post.
import { spawn } from "node:child_process";
import { access, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { constants as FS } from "node:fs";
import os from "node:os";
import path from "node:path";
import { EXTENSOES_VIDEO, extensaoDe, ffmpegDisponivel } from "./video-limpeza.mjs";

// Quanto cada nível mexe. "leve" já muda bytes e enquadramento; "forte" chega perto do limite
// em que a diferença entre duas contas começa a ser percebida por quem acompanha as duas.
export const FORCAS = {
  leve: { espelho: 0.45, corte: 0.008, velocidade: 0.010, cor: 0.010, giro: 0.05, crf: [20, 22], ruido: 1.6, corteInicio: 0.05 },
  media: { espelho: 0.68, corte: 0.018, velocidade: 0.022, cor: 0.020, giro: 0.10, crf: [21, 25], ruido: 2.6, corteInicio: 0.09 },
  forte: { espelho: 0.85, corte: 0.034, velocidade: 0.034, cor: 0.034, giro: 0.16, crf: [22, 27], ruido: 4.0, corteInicio: 0.14 },
};
export const FORCA_PADRAO = "media";
const NIVEIS = ["nenhuma", ...Object.keys(FORCAS)];
const falha = (texto, status = 400) => Object.assign(Error(texto), { status });

// Assinatura de codificação por família de celular. O mesmo perfil usa sempre o mesmo fps,
// perfil/level, GOP e áudio — então os vídeos de uma conta parecem sair do mesmo aparelho,
// enquanto contas diferentes têm assinaturas diferentes. É o que fecha o "veio do mesmo celular".
export const PERFIS_APARELHO = {
  iphone: { fps: "30", perfil: "high", nivel: "4.0", gop: 30, audioRate: 44100, audioBitrate: "128k", ruido: 1.0 },
  samsung: { fps: "30000/1001", perfil: "high", nivel: "4.1", gop: 30, audioRate: 48000, audioBitrate: "128k", ruido: 1.1 },
  motorola: { fps: "30", perfil: "main", nivel: "4.0", gop: 60, audioRate: 44100, audioBitrate: "96k", ruido: 1.2 },
  pixel: { fps: "30000/1001", perfil: "high", nivel: "4.1", gop: 48, audioRate: 48000, audioBitrate: "160k", ruido: 1.0 },
};
export const FAMILIAS = Object.keys(PERFIS_APARELHO);

export function familiaDoAparelho(aparelho, semente = 0) {
  const id = String(aparelho || "").trim().toLowerCase();
  if (/^iphone|^apple/.test(id)) return "iphone";
  if (/^s\d|^galaxy|^samsung/.test(id)) return "samsung";
  if (/^motog|^moto|^motorola/.test(id)) return "motorola";
  if (/^pixel|^google/.test(id)) return "pixel";
  return FAMILIAS[Math.abs(Number(semente) || 0) % FAMILIAS.length];
}

export function normalizarForca(valor) {
  const nome = String(valor || "").trim().toLowerCase();
  return NIVEIS.includes(nome) ? nome : "nenhuma";
}

// FNV-1a: mesma semente para o mesmo destino, independente de ordem ou de reinício do servidor.
export function sementeDe(chave) {
  let h = 2166136261 >>> 0;
  const texto = String(chave || "");
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function sorteador(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const entre = (sorteio, min, max) => min + sorteio() * (max - min);
const arredonda = (n, casas) => Math.round(n * 10 ** casas) / 10 ** casas;

// Parâmetros da versão desta conta. Sem largura/altura, o corte só é aplicado quando o ffmpeg
// consegue devolver a medida original; por isso o servidor sempre informa as duas.
export function planoVariacao({ tipo, chave, forca = FORCA_PADRAO, largura = 0, altura = 0 } = {}) {
  const nivel = normalizarForca(forca);
  if (nivel === "nenhuma") throw falha("Escolha uma variação por conta.", 400);
  if (!["image", "video"].includes(tipo)) throw falha("Só vario fotos e vídeos.", 400);
  const regra = FORCAS[nivel];
  const sorteio = sorteador(sementeDe(chave));
  const corte = 1 - entre(sorteio, regra.corte * 0.25, regra.corte);
  const base = {
    forca: nivel, tipo, semente: String(chave || ""), corte,
    focoX: arredonda(entre(sorteio, 0.15, 0.85), 3),
    focoY: arredonda(entre(sorteio, 0.15, 0.85), 3),
    espelhar: sorteio() < regra.espelho,
    brilho: arredonda(entre(sorteio, -regra.cor, regra.cor), 4),
    contraste: arredonda(1 + entre(sorteio, -regra.cor, regra.cor), 4),
    saturacao: arredonda(1 + entre(sorteio, -regra.cor, regra.cor), 4),
    gamma: arredonda(1 + entre(sorteio, -regra.cor * 0.6, regra.cor * 0.6), 4),
    giro: arredonda(entre(sorteio, -regra.giro, regra.giro), 3),
    crf: Math.round(entre(sorteio, regra.crf[0], regra.crf[1])),
    largura: Math.max(0, Math.floor(Number(largura) || 0)),
    altura: Math.max(0, Math.floor(Number(altura) || 0)),
  };
  return {
    ...base,
    ...(tipo === "video" ? { velocidade: arredonda(1 + entre(sorteio, -regra.velocidade, regra.velocidade), 4) } : {}),
  };
}

const par = (n) => Math.max(2, n - (n % 2));
const comVirgula = (numero) => String(arredonda(numero, 4));

// Filtro de vídeo: espelho, corte proporcional, volta ao tamanho original, cor e giro mínimo.
export function filtroVideo(plano) {
  const partes = [];
  if (plano.espelhar) partes.push("hflip");
  if (plano.largura > 1 && plano.altura > 1) {
    const c = comVirgula(plano.corte);
    partes.push(`crop=trunc(iw*${c}/2)*2:trunc(ih*${c}/2)*2:trunc(iw*(1-${c})*${comVirgula(plano.focoX)}/2)*2:trunc(ih*(1-${c})*${comVirgula(plano.focoY)}/2)*2`);
    partes.push(`scale=${par(plano.largura)}:${par(plano.altura)}:flags=bicubic`);
  }
  if (Math.abs(plano.giro) >= 0.01) {
    partes.push(`rotate=${comVirgula((plano.giro * Math.PI) / 180)}:ow=iw:oh=ih:fillcolor=black`);
  }
  partes.push(`eq=brightness=${comVirgula(plano.brilho)}:contrast=${comVirgula(plano.contraste)}:saturation=${comVirgula(plano.saturacao)}:gamma=${comVirgula(plano.gamma)}`);
  return partes.join(",");
}

// Áudio: a mesma música em outra velocidade (sem mudar o tom), o suficiente para o áudio não bater.
export function filtroAudio(plano) {
  const v = Number(plano.velocidade) || 1;
  return `atempo=${comVirgula(Math.min(1.15, Math.max(0.9, v)))}`;
}

export function argumentosVariacao({ entrada, saida, tipo, plano }) {
  if (!entrada || !saida) throw falha("Informe o arquivo de entrada e o de saída.", 400);
  const ext = extensaoDe(saida);
  const video = EXTENSOES_VIDEO.has(ext) || plano.tipo === "video";
  const args = ["-hide_banner", "-loglevel", "error", "-y", "-i", entrada];
  if (!video) {
    args.push("-map", "0:v:0", "-vf", filtroVideo(plano), "-frames:v", "1", "-an");
    args.push("-map_metadata", "-1", "-map_metadata:s", "-1", "-map_chapters", "-1");
    if (ext === "png") args.push("-c:v", "png");
    else args.push("-c:v", "mjpeg", "-q:v", String(Math.max(2, Math.min(5, Math.round(plano.crf - 18)))));
    args.push("-f", "image2", saida);
    return args;
  }
  args.push("-map", "0:v:0", "-map", "0:a?");
  args.push("-vf", filtroVideo(plano), "-af", filtroAudio(plano));
  args.push("-c:v", "libx264", "-preset", "veryfast", "-crf", String(plano.crf), "-pix_fmt", "yuv420p");
  args.push("-c:a", "aac", "-b:a", "128k", "-ar", "44100");
  args.push("-map_metadata", "-1", "-map_metadata:s", "-1", "-map_chapters", "-1", "-fflags", "+bitexact", "-flags", "+bitexact");
  args.push("-movflags", "+faststart", "-shortest", "-f", "mp4", saida);
  return args;
}

function rodar(comando, args, { prazoMs = 300000 } = {}) {
  return new Promise((resolve, reject) => {
    const processo = spawn(comando, args, { windowsHide: true });
    let erro = "";
    const relogio = setTimeout(() => {
      try { processo.kill(); } catch {}
      reject(Object.assign(Error("A variação passou do tempo limite."), { codigo: "tempo", status: 504 }));
    }, prazoMs);
    processo.stderr.on("data", (pedaco) => { erro = (erro + pedaco.toString()).slice(-4000); });
    processo.on("error", (e) => {
      clearTimeout(relogio);
      reject(Object.assign(Error("O ffmpeg não está disponível neste servidor."), { codigo: "sem-ffmpeg", causa: e, status: 503 }));
    });
    processo.on("close", (codigo) => {
      clearTimeout(relogio);
      if (codigo === 0) return resolve();
      reject(Object.assign(Error("Não foi possível variar o arquivo." + (erro ? " " + erro.trim().split(/\r?\n/).pop() : "")), { codigo: "falha-ffmpeg", status: 422 }));
    });
  });
}

// Gera a versão do arquivo. Devolve bytes e o plano usado (para guardar na mídia e conferir depois).
export async function variarArquivo(entrada, saida, { tipo, chave, forca = FORCA_PADRAO, largura, altura, prazoMs } = {}) {
  const caminho = await ffmpegDisponivel();
  if (!caminho) throw Object.assign(Error("O ffmpeg não está disponível neste servidor."), { codigo: "sem-ffmpeg", status: 503 });
  await access(entrada, FS.R_OK);
  const plano = planoVariacao({ tipo, chave, forca, largura, altura });
  await rodar(caminho, argumentosVariacao({ entrada, saida, tipo, plano }), { prazoMs });
  const info = await stat(saida);
  if (!info.size) throw falha("A variação saiu vazia.", 422);
  return { bytes: await readFile(saida), plano, tipo: plano.tipo };
}

// Versão em memória, para quando a mídia chega por upload e não existe em disco.
export async function variarBytes(bytes, { tipo, ext, chave, forca, largura, altura } = {}) {
  const pasta = await mkdtemp(path.join(os.tmpdir(), "estudio-variacao-"));
  const saida = path.join(pasta, "saida." + (ext || (tipo === "video" ? "mp4" : "jpg")));
  const entrada = path.join(pasta, "entrada." + (ext || (tipo === "video" ? "mp4" : "jpg")));
  try {
    await writeFile(entrada, bytes);
    const r = await variarArquivo(entrada, saida, { tipo, chave, forca, largura, altura });
    return { ...r, ext: extensaoDe(saida) };
  } finally {
    await rm(pasta, { recursive: true, force: true }).catch(() => {});
  }
}

// Nome do arquivo da versão dentro da pasta do post: muda com a força e com a semente,
// então trocar a opção gera outra versão em vez de reaproveitar a antiga.
export function nomeVariante(nomeOriginal, { forca, semente, ext } = {}) {
  const extFinal = String(ext || extensaoDe(nomeOriginal) || "jpg");
  const base = path.basename(String(nomeOriginal || "midia"), "." + (extensaoDe(nomeOriginal) || extFinal)).replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 60) || "midia";
  return `${base}-v${sementeDe(`${forca}:${semente}`).toString(36)}.${extFinal}`;
}

// Tipo do arquivo variado (o ffmpeg devolve mp4 para vídeo e mantém a extensão da foto).
export function tipoVariado(plano) {
  return plano?.tipo === "video" ? "video" : "image";
}
