// Teste rápido: gera mídia com metadados sujos, limpa e confere o resultado.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { limparArquivo, argumentosLimpeza } from "../lib/video-limpeza.mjs";

const tmp = mkdtempSync(path.join(os.tmpdir(), "teste-limpeza-"));
const ff = (args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "pipe", "pipe"] });
const probe = (f) => execFileSync("ffprobe", ["-v", "error", "-show_format", "-show_streams", "-of", "json", f]).toString();

const video = path.join(tmp, "sujo.mp4");
ff(["-f", "lavfi", "-i", "color=c=blue:s=320x240:d=1", "-f", "lavfi", "-i", "sine=frequency=440:duration=1", "-shortest",
  "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac",
  "-metadata", "location=+23.5505-046.6333/", "-metadata", "make=Android-XYZ", "-metadata", "model=Pixel 4",
  "-metadata", "comment=baixado-do-tiktok", video]);

const foto = path.join(tmp, "suja.jpg");
ff(["-f", "lavfi", "-i", "color=c=red:s=320x240:d=1", "-frames:v", "1", foto]);

const saidaVideo = path.join(tmp, "limpo.mp4");
const saidaFoto = path.join(tmp, "limpa.jpg");
await limparArquivo(video, saidaVideo, { tipo: "video", perfil: "iphone15" });
await limparArquivo(foto, saidaFoto, { tipo: "imagem", perfil: "iphone15" });
console.log("video ok:", statSync(saidaVideo).size, "bytes");
console.log("foto ok:", statSync(saidaFoto).size, "bytes");
const antes = JSON.parse(probe(video));
const depois = JSON.parse(probe(saidaVideo));
console.log("ANTES tags:", JSON.stringify(antes.format.tags || {}));
console.log("DEPOIS tags:", JSON.stringify(depois.format.tags || {}));
console.log("DEPOIS streams:", depois.streams.map((s) => s.codec_type).join(","));
console.log("bytes diferentes:", readFileSync(video).equals(readFileSync(saidaVideo)) ? "NAO" : "sim");
console.log("args video:", argumentosLimpeza({ entrada: "a.mp4", saida: "b.mp4", perfil: "iphone15" }).join(" "));
