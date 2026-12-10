// Limpeza de metadados de mídia na importação da Biblioteca.
// Tira EXIF/GPS/atoms do arquivo e, nos vídeos, grava as tags de um celular
// (Apple QuickTime) para o arquivo não carregar o rastro da origem.
// Usa o ffmpeg do sistema; sem ele a importação avisa e segue com o original.
import { spawn } from "node:child_process";
import { constants as FS } from "node:fs";
import { access } from "node:fs/promises";

// Perfis de aparelho: o que vai nas tags do arquivo. "neutro" só limpa, sem inventar aparelho.
const iPhones = {
  iphone15: { marca: "Apple", modelo: "iPhone 15 Pro", software: "17.5.1" },
  iphone14: { marca: "Apple", modelo: "iPhone 14", software: "16.6.1" },
  iphone13: { marca: "Apple", modelo: "iPhone 13", software: "15.7" },
  iphone12: { marca: "Apple", modelo: "iPhone 12", software: "14.8.1" },
};
export const PERFIS = {
  ...iPhones,
  galaxy: { marca: "samsung", modelo: "SM-S918B", software: "14" },
  neutro: null,
};
const APARELHOS_IPHONE = Object.keys(iPhones);

export const EXTENSOES_VIDEO = new Set(["mp4", "mov"]);
export const EXTENSOES_IMAGEM = new Set(["jpg", "jpeg", "png"]);

export function normalizarPerfil(perfil) {
  return Object.prototype.hasOwnProperty.call(PERFIS, perfil) || perfil === "iphone" ? perfil : "neutro";
}

// "iphone" sorteia um modelo por arquivo: dois vídeos da mesma coleção não saem com o mesmo aparelho.
export function resolverPerfil(perfil, sorteio = Math.random) {
  const nome = normalizarPerfil(perfil);
  if (nome !== "iphone") return nome;
  return APARELHOS_IPHONE[Math.floor(sorteio() * APARELHOS_IPHONE.length)] || APARELHOS_IPHONE[0];
}

export function extensaoDe(nome) {
  return String(nome || "").split(".").pop().toLowerCase();
}

// Data de criação espalhada nos últimos dias: dois arquivos iguais deixam de ter bytes idênticos.
function dataCriacao(agora = new Date()) {
  const minutos = Number(process.env.ESTUDIO_LIMPEZA_JANELA_MIN || 60 * 24 * 9);
  const atraso = Math.floor(Math.random() * Math.max(1, minutos)) * 60000;
  return new Date(agora.getTime() - atraso);
}

// O iPhone grava a data no formato local com fuso: 2026-05-01T18:22:31-0300.
function dataLocal(data) {
  const p = (n) => String(Math.abs(n)).padStart(2, "0");
  const fuso = -data.getTimezoneOffset();
  return `${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}T${p(data.getHours())}:${p(data.getMinutes())}:${p(data.getSeconds())}${fuso >= 0 ? "+" : "-"}${p(Math.floor(Math.abs(fuso) / 60))}${p(Math.abs(fuso) % 60)}`;
}

export function argumentosLimpeza({ entrada, saida, tipo, perfil = "neutro", agora = new Date() }) {
  const ext = extensaoDe(saida);
  const video = EXTENSOES_VIDEO.has(ext);
  const args = ["-hide_banner", "-loglevel", "error", "-y", "-i", entrada];
  // Só as faixas de imagem/som: legendas, capítulos e trilhas de dados ficam de fora.
  args.push("-map", "0:v:0", ...(video ? ["-map", "0:a?"] : []));
  // -map_metadata -1 no formato e nos fluxos: sobra só o que o container precisa.
  args.push("-map_metadata", "-1", "-map_metadata:s", "-1", "-map_chapters", "-1");
  if (!video) {
    // Foto: recodifica. Em -c copy o bitstream JPEG vai inteiro e leva o APP1/EXIF junto.
    args.push("-c:v", ext === "png" ? "png" : "mjpeg", ...(ext === "png" ? [] : ["-q:v", "1"]), "-fflags", "+bitexact", "-flags", "+bitexact", "-f", "image2", saida);
    return args;
  }
  // Re-encode em vez de -c copy: o bitstream original leva SEI (mensagem do x264 e
  // dados do encoder) junto com o frames. filter_units=remove_types=6 tira o SEI.
  args.push(
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
    "-c:a", "aac", "-b:a", "128k",
    "-bsf:v", "filter_units=remove_types=6",
    "-fflags", "+bitexact", "-flags", "+bitexact",
    "-brand", ext === "mov" ? "qt  " : "mp42",
  );
  // use_metadata_tags move as chaves para o átomo udta/meta do QuickTime, como o iPhone grava.
  args.push("-movflags", "+faststart+use_metadata_tags");
  const aparelho = PERFIS[resolverPerfil(perfil)];
  if (aparelho) {
    args.push(
      "-metadata", "make=" + aparelho.marca,
      "-metadata", "model=" + aparelho.modelo,
      "-metadata", "software=" + aparelho.software,
      "-metadata", "com.apple.quicktime.make=" + aparelho.marca,
      "-metadata", "com.apple.quicktime.model=" + aparelho.modelo,
      "-metadata", "com.apple.quicktime.software=" + aparelho.software,
    );
    if (aparelho.marca === "Apple") {
      args.push(
        "-metadata", "com.apple.quicktime.creationdate=" + dataLocal(dataCriacao(agora)),
        "-metadata:s:v:0", "handler_name=Core Media Video",
        "-metadata:s:a:0", "handler_name=Core Media Audio",
      );
    }
  }
  args.push("-f", ext === "mov" ? "mov" : "mp4", saida);
  return args;
}

function rodar(comando, args) {
  return new Promise((resolve, reject) => {
    const processo = spawn(comando, args, { windowsHide: true });
    let erro = "";
    processo.stderr.on("data", (pedaco) => {
      erro = (erro + pedaco.toString()).slice(-4000);
    });
    processo.on("error", (e) => reject(Object.assign(new Error("O ffmpeg não está disponível neste servidor."), { codigo: "sem-ffmpeg", causa: e })));
    processo.on("close", (codigo) => {
      if (codigo === 0) return resolve();
      reject(Object.assign(new Error("Não foi possível limpar o arquivo." + (erro ? " " + erro.trim().split(/\r?\n/).pop() : "")), { codigo: "falha-ffmpeg", status: 422 }));
    });
  });
}

let caminhoCache;
export async function ffmpegDisponivel() {
  if (caminhoCache !== undefined) return caminhoCache;
  const caminho = process.env.FFMPEG_CAMINHO || "ffmpeg";
  try {
    await rodar(caminho, ["-version"]);
    caminhoCache = caminho;
  } catch {
    caminhoCache = null;
  }
  return caminhoCache;
}

export async function limparArquivo(entrada, saida, opcoes = {}) {
  const caminho = await ffmpegDisponivel();
  if (!caminho) throw Object.assign(new Error("O ffmpeg não está disponível neste servidor."), { codigo: "sem-ffmpeg", status: 503 });
  await access(entrada, FS.R_OK);
  await rodar(caminho, argumentosLimpeza({ entrada, saida, ...opcoes }));
  return { tipo: EXTENSOES_VIDEO.has(extensaoDe(saida)) ? "video" : "imagem", perfil: normalizarPerfil(opcoes.perfil) };
}

// Tipo do arquivo pela extensão, para validar o que pode ser limpo.
export function tipoDaMidia(nome) {
  const ext = extensaoDe(nome);
  if (EXTENSOES_VIDEO.has(ext)) return "video";
  if (EXTENSOES_IMAGEM.has(ext)) return "imagem";
  return null;
}
