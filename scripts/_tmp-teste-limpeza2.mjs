import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { limparArquivo } from "../lib/video-limpeza.mjs";

const tmp = mkdtempSync(path.join(os.tmpdir(), "teste-limpeza2-"));
const ff = (args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "pipe", "pipe"] });
const probe = (f) => JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_format", "-show_streams", "-of", "json", f]).toString());
const video = path.join(tmp, "sujo.mp4");
ff(["-f", "lavfi", "-i", "color=c=blue:s=320x240:d=1", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-metadata", "creation_time=2020-01-01T00:00:00Z", video]);
const out = path.join(tmp, "limpo.mp4");
await limparArquivo(video, out, { tipo: "video", perfil: "iphone15" });
const a = probe(video), b = probe(out);
console.log("origem format:", JSON.stringify(a.format.tags), "| streams:", a.streams.map((s) => JSON.stringify(s.tags)));
console.log("limpo  format:", JSON.stringify(b.format.tags), "| streams:", b.streams.map((s) => JSON.stringify(s.tags)));
