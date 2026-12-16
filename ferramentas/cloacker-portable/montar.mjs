// Monta o pacote portátil do Cloacker (Windows 64 bits) e gera o ZIP publicado
// em public/Cloacker-Portable.zip. O pacote roda sem Node instalado: leva
// node.exe e ffmpeg.exe junto.
//
// Uso: node ferramentas/cloacker-portable/montar.mjs
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, execSync } from "node:child_process";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, "..", "..");
const DESTINO = path.join(AQUI, "dist", "Cloacker");
const ZIP = path.join(RAIZ, "public", "Cloacker-Portable.zip");

const copiar = async (de, para) => {
  await fs.mkdir(path.dirname(para), { recursive: true });
  await fs.copyFile(de, para);
};

async function existe(p) {
  try { await fs.access(p); return true; } catch { return false; }
}

async function main() {
  await fs.rm(path.join(AQUI, "dist"), { recursive: true, force: true });
  await fs.mkdir(DESTINO, { recursive: true });

  // motor + servidor + interface (uma fonte só: os mesmos arquivos do Estúdio)
  await copiar(path.join(AQUI, "servidor.mjs"), path.join(DESTINO, "servidor.mjs"));
  await copiar(path.join(RAIZ, "lib", "cloacker.mjs"), path.join(DESTINO, "lib", "cloacker.mjs"));
  await copiar(path.join(RAIZ, "lib", "cloacker-tts.mjs"), path.join(DESTINO, "lib", "cloacker-tts.mjs"));
  await copiar(path.join(RAIZ, "lib", "util.mjs"), path.join(DESTINO, "lib", "util.mjs"));
  await copiar(path.join(RAIZ, "lib", "telegram-clonador.mjs"), path.join(DESTINO, "lib", "telegram-clonador.mjs"));
  await copiar(path.join(AQUI, "public", "index.html"), path.join(DESTINO, "public", "index.html"));
  await copiar(path.join(AQUI, "public", "telegram.html"), path.join(DESTINO, "public", "telegram.html"));
  await copiar(path.join(RAIZ, "public", "css", "cloacker.css"), path.join(DESTINO, "public", "css", "cloacker.css"));
  await copiar(path.join(RAIZ, "public", "css", "telegram-clonador.css"), path.join(DESTINO, "public", "css", "telegram-clonador.css"));
  await copiar(path.join(RAIZ, "public", "js", "cloacker.mjs"), path.join(DESTINO, "public", "js", "cloacker.mjs"));
  await copiar(path.join(RAIZ, "public", "js", "telegram-clonador.mjs"), path.join(DESTINO, "public", "js", "telegram-clonador.mjs"));
  await copiar(path.join(AQUI, "Cloacker.cmd"), path.join(DESTINO, "Cloacker.cmd"));
  await copiar(path.join(AQUI, "LEIA-ME.txt"), path.join(DESTINO, "LEIA-ME.txt"));

  // binários: node que está rodando este script + ffmpeg do pacote npm
  await copiar(process.execPath, path.join(DESTINO, "bin", "node.exe"));
  const ffmpeg = path.join(RAIZ, "node_modules", "ffmpeg-static", "ffmpeg.exe");
  if (!(await existe(ffmpeg))) throw Error("ffmpeg-static sem binário do Windows: rode npm install de novo.");
  await copiar(ffmpeg, path.join(DESTINO, "bin", "ffmpeg.exe"));
  const ffprobe = path.join(RAIZ, "node_modules", "ffprobe-static", "bin", "win32", "x64", "ffprobe.exe");
  if (await existe(ffprobe)) await copiar(ffprobe, path.join(DESTINO, "bin", "ffprobe.exe"));

  // dependências do clonador de Telegram (sessão MTProto + QR)
  const pkgRaiz = JSON.parse(await fs.readFile(path.join(RAIZ, "package.json"), "utf8"));
  const deps = {};
  for (const nome of ["telegram", "qrcode-generator"]) {
    if (pkgRaiz.dependencies?.[nome]) deps[nome] = pkgRaiz.dependencies[nome];
  }
  await fs.writeFile(path.join(DESTINO, "package.json"), JSON.stringify({
    name: "estudio-local", private: true, type: "module", dependencies: deps,
  }, null, 2), "utf8");
  execSync(`cd /d "${DESTINO}" && npm install --omit=dev --no-audit --no-fund`, { stdio: "inherit" });

  if (await existe(ZIP)) await fs.rm(ZIP, { force: true });
  execFileSync("powershell.exe", ["-NoProfile", "-Command",
    `Compress-Archive -Path '${DESTINO}\\*' -DestinationPath '${ZIP}' -CompressionLevel Optimal -Force`], { stdio: "inherit" });

  const st = await fs.stat(ZIP);
  const partes = (await fs.readdir(DESTINO, { recursive: true })).length;
  console.log(`pacote pronto: ${ZIP} (${(st.size / 1024 / 1024).toFixed(1)} MB, ${partes} arquivos)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
