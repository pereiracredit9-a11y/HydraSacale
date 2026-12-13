// Camuflagem dos vídeos da Biblioteca.
// O arquivo sobe recodificado: a imagem continua limpa para quem assiste, mas o
// material deixa de bater com o original (zoom leve, ruído, cor, áudio deslocado
// e — nos níveis mais altos — um selo pixelado no canto).
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import { createWriteStream, createReadStream } from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";

const LIMITE = 400 * 1024 * 1024;

// Cada nível é um conjunto de números; o filtro é montado a partir deles.
export const NIVEIS = {
  leve: { zoom: 1.03, ruido: 5, brilho: 0.015, contraste: 1.02, saturacao: 1.03, tom: 1.015, selo: 0, espelhar: false },
  media: { zoom: 1.04, ruido: 10, brilho: 0.02, contraste: 1.03, saturacao: 1.05, tom: 1.03, selo: 0.12, opacidade: 0.55, espelhar: false },
  forte: { zoom: 1.06, ruido: 16, brilho: 0.03, contraste: 1.05, saturacao: 1.07, tom: 1.05, selo: 0.2, opacidade: 0.85, espelhar: true },
};

const numero = (n, casas = 3) => Number(n).toFixed(casas).replace(/0+$/, "").replace(/\.$/, "");

export function montarFiltro(nivel, temAudio) {
  const c = NIVEIS[nivel];
  if (!c) throw Error("Nível de camuflagem inválido.");
  const z = numero(c.zoom);
  // Sobe um pouco, volta ao tamanho original e reencaixa em dimensões pares.
  const base = `scale=iw*${z}:ih*${z},crop=iw/${z}:ih/${z},scale=trunc(iw/2)*2:trunc(ih/2)*2`;
  const cor = `eq=brightness=${numero(c.brilho)}:contrast=${numero(c.contraste)}:saturation=${numero(c.saturacao)}`;
  const ruido = `noise=alls=${c.ruido}:allf=t+u`;
  const espelho = c.espelhar ? "hflip," : "";
  const audio = temAudio ? `;[0:a]aresample=44100,asetrate=44100*${numero(c.tom)},aresample=44100,atempo=${numero(1 / c.tom)}[a]` : "";
  if (!c.selo) {
    return { filtro: `[0:v]${espelho}${base},${cor},${ruido}[v]${audio}`, audio };
  }
  // Selo: um pedaço do próprio quadro, reduzido e ampliado em blocos, no canto inferior direito.
  const p = numero(c.selo, 4);
  const alfa = numero(c.opacidade ?? 0.6, 2);
  return {
    filtro:
      `[0:v]${espelho}${base},${cor},${ruido}[base];` +
      `[base]split[principal][selo];` +
      `[selo]crop=iw*${p}:ih*${p}:iw*(1-${p}):ih*(1-${p}),scale=trunc(iw/8):trunc(ih/8):flags=neighbor,scale=iw*8:ih*8:flags=neighbor,format=rgba,colorchannelmixer=aa=${alfa}[px];` +
      `[principal][px]overlay=x=W-w-12:y=H-h-12:format=auto[v]${audio}`,
    audio,
  };
}

function correr(bin, args, { timeoutMs = 15 * 60 * 1000 } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { windowsHide: true });
    let erro = "";
    const relogio = setTimeout(() => {
      p.kill("SIGKILL");
      reject(Error("A camuflagem passou do tempo limite."));
    }, timeoutMs);
    p.stderr.on("data", (d) => {
      erro += d.toString();
      if (erro.length > 20000) erro = erro.slice(-20000);
    });
    p.on("error", (e) => {
      clearTimeout(relogio);
      reject(e);
    });
    p.on("close", (codigo) => {
      clearTimeout(relogio);
      if (codigo === 0) resolve();
      else reject(Error(`ffmpeg falhou (${codigo}): ${erro.split("\n").filter(Boolean).slice(-3).join(" ").slice(0, 400)}`));
    });
  });
}

async function sonda(arquivo) {
  const p = await new Promise((resolve) => {
    const s = spawn("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", arquivo], { windowsHide: true });
    let saida = "";
    s.stdout.on("data", (d) => (saida += d.toString()));
    s.on("close", () => resolve(saida));
    s.on("error", () => resolve(""));
  });
  try {
    return JSON.parse(p || "{}");
  } catch {
    return {};
  }
}

// Converte o arquivo enviado e devolve o caminho do arquivo camuflado.
// Vídeo vira MP4; imagem vira JPEG — os dois passam pelo mesmo filtro.
export async function camuflarArquivo(entrada, pasta, nivel = "leve") {
  const info = await sonda(entrada);
  const fluxos = Array.isArray(info.streams) ? info.streams : [];
  const video = fluxos.find((s) => s.codec_type === "video");
  if (!video) throw Error("O arquivo enviado não tem vídeo nem imagem.");
  const imagem = ["mjpeg", "png", "webp", "gif", "bmp"].includes(String(video.codec_name || "")) || Number(video.nb_frames) === 1 || Number(info.format?.duration) === 0;
  const temAudio = !imagem && fluxos.some((s) => s.codec_type === "audio");
  const { filtro, audio } = montarFiltro(nivel, temAudio);
  const saida = path.join(pasta, `${crypto.randomUUID()}.${imagem ? "jpg" : "mp4"}`);
  const args = [
    "-y",
    "-hide_banner",
    "-loglevel", "error",
    "-i", entrada,
    "-filter_complex", filtro,
    "-map", "[v]",
    ...(audio ? ["-map", "[a]"] : ["-an"]),
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-crf", "21",
    "-maxrate", "6M",
    "-bufsize", "12M",
    "-pix_fmt", "yuv420p",
    ...(audio ? ["-c:a", "aac", "-b:a", "128k"] : []),
    ...(imagem ? ["-frames:v", "1", "-q:v", "2", "-c:v", "mjpeg"] : []),
    "-movflags", "+faststart",
    "-map_metadata", "-1",
    "-fflags", "+bitexact",
    saida,
  ];
  await correr("ffmpeg", args);
  const tamanho = (await fs.stat(saida)).size;
  if (!tamanho) throw Error("A camuflagem não gerou arquivo.");
  return { saida, tamanho, tipo: imagem ? "image/jpeg" : "video/mp4", imagem };
}

// Rota: recebe o vídeo cru no corpo e devolve o MP4 já camuflado.
export async function camuflarRequisicao(req, res, { nivel = "leve", nome = "video" } = {}) {
  const nivelSeguro = NIVEIS[nivel] ? nivel : "leve";
  const pasta = await fs.mkdtemp(path.join(os.tmpdir(), "estudio-camufla-"));
  const entrada = path.join(pasta, "entrada.bin");
  try {
    const tamanho = await new Promise((resolve, reject) => {
      let total = 0;
      const saida = createWriteStream(entrada);
      req.on("data", (pedaco) => {
        total += pedaco.length;
        if (total > LIMITE) {
          req.destroy();
          saida.destroy();
          reject(Object.assign(Error("Vídeo acima de 400 MB."), { status: 413 }));
        }
      });
      req.pipe(saida);
      saida.on("finish", () => resolve(total));
      saida.on("error", reject);
      req.on("error", reject);
    });
    if (!tamanho) throw Object.assign(Error("Nenhum vídeo foi enviado."), { status: 400 });
    const { saida, tamanho: convertido, tipo } = await camuflarArquivo(entrada, pasta, nivelSeguro);
    const arquivo = path.basename(String(nome || "video")).replace(/\.[^.]+$/, "") || "video";
    const ext = tipo === "image/jpeg" ? "jpg" : "mp4";
    res.writeHead(200, {
      "Content-Type": tipo,
      "Content-Length": convertido,
      "Content-Disposition": `inline; filename="${encodeURIComponent(arquivo)}-${nivelSeguro}.${ext}"`,
      "Cache-Control": "no-store",
      "X-Camuflagem": nivelSeguro,
    });
    const fluxo = createReadStream(saida);
    fluxo.pipe(res);
    res.on("close", () => fluxo.destroy());
    await new Promise((resolve) => fluxo.on("end", resolve).on("error", resolve));
  } finally {
    await fs.rm(pasta, { recursive: true, force: true }).catch(() => {});
  }
}

export const camuflagem = { NIVEIS, montarFiltro, camuflarArquivo, camuflarRequisicao };
