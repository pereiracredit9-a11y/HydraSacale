import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const tmp = mkdtempSync(path.join(os.tmpdir(), "teste-limpeza3-"));
const ff = (args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "pipe", "pipe"] });
const probe = (f) => JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_format", "-show_streams", "-of", "json", f]).toString());
const video = path.join(tmp, "sujo.mp4");
ff(["-f", "lavfi", "-i", "color=c=blue:s=320x240:d=1", "-c:v", "libx264", "-pix_fmt", "yuv420p", video]);
const base = ["-i", video, "-map", "0:v:0", "-map_metadata", "-1", "-map_metadata:s", "-1", "-c", "copy", "-fflags", "+bitexact", "-flags", "+bitexact"];
const metadados = ["-metadata", "make=Apple", "-metadata", "model=iPhone 15 Pro", "-metadata", "software=17.5.1", "-metadata", "com.apple.quicktime.make=Apple", "-metadata", "com.apple.quicktime.model=iPhone 15 Pro", "-metadata", "com.apple.quicktime.software=17.5.1"];
const variantes = {
  semFluxoTags: [...base, ...metadados, path.join(tmp, "a.mp4")],
  comFluxoTagsSemCriacao: [...base, "-movflags", "+faststart+use_metadata_tags", ...metadados, path.join(tmp, "b.mp4")],
  comFluxoTagsCriacao: [...base, "-movflags", "+faststart+use_metadata_tags", "-metadata", "creation_time=2026-11-30T10:00:00Z", ...metadados, path.join(tmp, "c.mp4")],
};
for (const [nome, args] of Object.entries(variantes)) {
  try {
    ff(args);
    const p = probe(args.at(-1));
    console.log(nome, "| format:", JSON.stringify(p.format.tags), "| stream:", JSON.stringify(p.streams[0].tags));
  } catch (e) {
    console.log(nome, "FALHOU:", String(e.stderr || e.message).slice(0, 300));
  }
}
