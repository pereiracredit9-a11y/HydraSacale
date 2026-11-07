// Peças comuns da edição de vídeo: rodar ffmpeg/ffprobe/python, pastas de projeto e conferência de ferramentas.
import { spawn } from "node:child_process";
import { promises as fs, existsSync } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { pastas, lerJSON, gravarJSON, slug, hojeLocal } from "../../lib/util.mjs";

export const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const P = pastas();
export const PROJETOS = path.join(P.base, "projetos");
export const HYPERFRAMES = "hyperframes@0.8.141";
export { lerJSON, gravarJSON, slug };

export function rodar(cmd, args, { cwd, entrada, silencioso = true, tempo = 0 } = {}) {
  return new Promise((resolve, reject) => {
    const noWin = process.platform === "win32" && /^(npx|npm)$/.test(cmd);
    const p = noWin
      ? spawn([cmd, ...args.map((a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a))].join(" "), { cwd, shell: true, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" } })
      : spawn(cmd, args, { cwd, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONUTF8: "1" } });
    let out = "", err = "";
    p.stdout.on("data", (d) => { out += d; if (!silencioso) process.stdout.write(d); });
    p.stderr.on("data", (d) => { err += d; if (!silencioso) process.stderr.write(d); });
    if (entrada) { p.stdin.write(entrada); p.stdin.end(); }
    let timer = tempo ? setTimeout(() => { p.kill(); reject(new Error(`${cmd} demorou demais`)); }, tempo) : null;
    p.on("error", (e) => { clearTimeout(timer); reject(e.code === "ENOENT" ? new Error(`Não achei o programa “${cmd}”. Rode a instalação do estúdio de novo.`) : e); });
    p.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve({ out, err });
      else reject(Object.assign(new Error(`${cmd} falhou (código ${code}): ${err.split("\n").filter(Boolean).slice(-6).join(" | ").slice(0, 900)}`), { out, err }));
    });
  });
}

export const ffmpeg = (args, o) => rodar("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], o);

export async function sondar(arquivo) {
  const { out } = await rodar("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", arquivo]);
  const j = JSON.parse(out);
  const v = j.streams.find((s) => s.codec_type === "video");
  const a = j.streams.find((s) => s.codec_type === "audio");
  let w = v ? Number(v.width) : 0, h = v ? Number(v.height) : 0;
  const rot = Number(v?.tags?.rotate || v?.side_data_list?.find((x) => x.rotation !== undefined)?.rotation || 0);
  if (Math.abs(rot) === 90 || Math.abs(rot) === 270) [w, h] = [h, w];
  return {
    dur: Number(j.format.duration),
    w, h,
    fps: v ? (([n, d]) => Number(n) / (Number(d) || 1))(String(v.r_frame_rate || "30/1").split("/")) : 30,
    hdr: !!v && /arib-std-b67|smpte2084/.test(v.color_transfer || ""),
    temAudio: !!a,
  };
}

export async function pythonCmd() {
  for (const c of process.platform === "win32" ? ["python", "py", "python3"] : ["python3", "python"]) {
    try { await rodar(c, ["--version"]); return c; } catch {}
  }
  return null;
}

export async function conferirFerramentas() {
  const r = {};
  const tenta = async (nome, cmd, args) => { try { const { out, err } = await rodar(cmd, args); r[nome] = (out || err).split(/\r?\n/)[0].trim().slice(0, 80); } catch { r[nome] = null; } };
  await tenta("node", "node", ["--version"]);
  await tenta("ffmpeg", "ffmpeg", ["-version"]);
  await tenta("ffprobe", "ffprobe", ["-version"]);
  const py = await pythonCmd();
  r.python = py;
  if (py) {
    await tenta("piper", py, ["-c", "import piper;print('ok')"]);
    await tenta("faster_whisper", py, ["-c", "import faster_whisper;print('ok')"]);
  }
  const { acharNavegador } = await import("../carrossel.mjs");
  r.navegador = acharNavegador();
  r.groq = !!(process.env.GROQ_API_KEY || (await lerJSON(path.join(P.dados, "config.json"), {}))?.groq);
  return r;
}

export async function novoProjeto(nome) {
  const id = `${hojeLocal()}-${slug(nome).slice(0, 40).replace(/-+$/, "") || "video"}`;
  const dir = path.join(PROJETOS, id);
  await fs.mkdir(path.join(dir, "hf", "assets"), { recursive: true });
  return { id, dir };
}

export async function acharProjeto(ref) {
  const dir = existsSync(ref) ? path.resolve(ref) : path.join(PROJETOS, ref);
  if (!existsSync(path.join(dir, "base.json"))) throw new Error(`Projeto de vídeo não encontrado: ${ref}. Rode primeiro “preparar” ou “narrar”.`);
  return dir;
}

// Folha de conferência: quadros lado a lado, cada um com o segundo em que aparece no vídeo.
export async function folha(video, saida, quadros = 8) {
  // Cada quadro é tirado NO segundo exato e o rótulo mostra esse mesmo segundo (o do vídeo, com 1 casa).
  const { dur } = await sondar(video);
  const passo = Math.max(dur / quadros, 0.1);
  const fonte = path.join(AQUI, "fontes", "BebasNeue-Regular.ttf").split(path.sep).join("/").replace(/^([A-Za-z]):/, "$1\\:");
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "folha-"));
  try {
    for (let k = 0; k < quadros; k++) {
      const t = Math.min(dur - 0.05, (k + 0.5) * passo);
      const txt = `${t.toFixed(1).replace(".", ",")}s`;
      const rotulo = `drawtext=fontfile='${fonte}':text='${txt}':x=12:y=12:fontsize=46:fontcolor=white:box=1:boxcolor=black@0.65:boxborderw=8`;
      const out = path.join(tmp, `q${String(k).padStart(2, "0")}.png`);
      try { await ffmpeg(["-ss", t.toFixed(3), "-i", video, "-frames:v", "1", "-vf", `scale=270:-1,${rotulo}`, out]); }
      catch { await ffmpeg(["-ss", t.toFixed(3), "-i", video, "-frames:v", "1", "-vf", "scale=270:-1", out]); }
    }
    await ffmpeg(["-framerate", "1", "-i", path.join(tmp, "q%02d.png"), "-vf", `tile=${quadros}x1:padding=6:color=gray`, "-frames:v", "1", saida]);
  } finally { await fs.rm(tmp, { recursive: true, force: true }); }
  return saida;
}
