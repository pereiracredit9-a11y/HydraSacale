// Regera public/Cloacker-Portable.zip SEM derrubar a ponte local.
// O pacote do Cloacker precisa incluir node.exe/ffmpeg/node_modules que só existem
// depois do npm install; em vez de apagar dist/Cloacker (que pode estar em uso),
// este script monta uma cópia em %TEMP% e regrava por cima os arquivos-fonte
// atuais, que é exatamente o que ferramentas/cloacker-portable/montar.mjs faz.
//
// Uso: node scripts/zip-portable.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, "..");
const PORTATIL = path.join(RAIZ, "ferramentas", "cloacker-portable");
const DIST = path.join(PORTATIL, "dist", "Cloacker");
const ESTAGIO = path.join(process.env.TEMP || RAIZ, "cloacker-zip", "Cloacker");
const ZIP = path.join(RAIZ, "public", "Cloacker-Portable.zip");

const fonte = (rel) => path.join(RAIZ, rel);
const portatil = (rel) => path.join(PORTATIL, rel);

const fonteDoPacote = [
  [portatil("servidor.mjs"), "servidor.mjs"],
  [fonte("lib/cloacker.mjs"), "lib/cloacker.mjs"],
  [fonte("lib/cloacker-tts.mjs"), "lib/cloacker-tts.mjs"],
  [fonte("lib/util.mjs"), "lib/util.mjs"],
  [fonte("lib/telegram-clonador.mjs"), "lib/telegram-clonador.mjs"],
  [portatil("public/index.html"), "public/index.html"],
  [portatil("public/telegram.html"), "public/telegram.html"],
  [fonte("public/css/cloacker.css"), "public/css/cloacker.css"],
  [fonte("public/css/telegram-clonador.css"), "public/css/telegram-clonador.css"],
  [fonte("public/js/cloacker.mjs"), "public/js/cloacker.mjs"],
  [fonte("public/js/telegram-clonador.mjs"), "public/js/telegram-clonador.mjs"],
  [portatil("Cloacker.cmd"), "Cloacker.cmd"],
  [portatil("LEIA-ME.txt"), "LEIA-ME.txt"],
];

if (!fs.existsSync(path.join(DIST, "bin", "node.exe"))) {
  console.error("dist/Cloacker sem bin/node.exe: rode ferramentas/cloacker-portable/montar.mjs primeiro.");
  process.exit(1);
}

console.log("copiando dist/Cloacker para o estágio...");
fs.rmSync(ESTAGIO, { recursive: true, force: true });
fs.mkdirSync(path.dirname(ESTAGIO), { recursive: true });
fs.cpSync(DIST, ESTAGIO, { recursive: true });

console.log("regravando arquivos-fonte atuais...");
for (const [de, rel] of fonteDoPacote) {
  if (!fs.existsSync(de)) { console.error("faltando:", de); process.exit(1); }
  const para = path.join(ESTAGIO, rel);
  fs.mkdirSync(path.dirname(para), { recursive: true });
  fs.copyFileSync(de, para);
}

// package.json do pacote é gerado, não copiado do dist (que pode estar velho)
const pkgRaiz = JSON.parse(fs.readFileSync(fonte("package.json"), "utf8"));
const deps = {};
for (const nome of ["telegram", "qrcode-generator"]) {
  if (pkgRaiz.dependencies?.[nome]) deps[nome] = pkgRaiz.dependencies[nome];
}
fs.writeFileSync(path.join(ESTAGIO, "package.json"), JSON.stringify({
  name: "estudio-local", private: true, type: "module", dependencies: deps,
}, null, 2), "utf8");

console.log("compactando...");
if (fs.existsSync(ZIP)) fs.rmSync(ZIP, { force: true });
execFileSync("powershell.exe", ["-NoProfile", "-Command",
  `Compress-Archive -Path '${ESTAGIO}\\*' -DestinationPath '${ZIP}' -CompressionLevel Optimal -Force`],
  { stdio: "inherit" });

const kb = fs.statSync(ZIP).size / 1024 / 1024;
const quantos = fs.readdirSync(ESTAGIO, { recursive: true }).length;
console.log(`pacote pronto: ${ZIP} (${kb.toFixed(1)} MB, ${quantos} arquivos)`);
