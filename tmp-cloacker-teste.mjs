import { Cloacker } from "./lib/cloacker.mjs";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const base = process.env.CLOACKER_TESTE_BASE || path.join(process.cwd(), "dados-teste-cloacker");
const midias = process.env.CLOACKER_TESTE_MIDIAS || "C:/Users/devzxx/AppData/Local/Temp/opencode/ca_media";
const user = "teste-local";
const c = new Cloacker(base);
await fs.mkdir(path.join(c.pasta(user), "assets"), { recursive: true });

async function assetDe(origem) {
  const ext = path.extname(origem).toLowerCase();
  const id = crypto.randomUUID();
  const destino = path.join(c.pasta(user), "assets", id + ext);
  await fs.copyFile(origem, destino);
  return id;
}
const escolha = process.argv[2] || "imagem";
const mapa = {
  imagem: ["test_image.jpg", { strength: 7, flip: false, categoria: "financas" }],
  audio: ["test_audio.mp3", { categoria: "tecnologia", plataforma: "tiktok", modo: "whitescript" }],
  video: ["test_video.mp4", { categoria: "viagem", plataforma: "tiktok", modo: "whitescript" }],
  visual: ["test_video.mp4", { preset: "moderado", rgbShift: 6, jitter: 8, intensity: 0, audioCloak: false }],
  visualaudio: ["test_video.mp4", { preset: "moderado", rgbShift: 4, jitter: 6, audioCloak: true, categoria: "financas" }],
  capa: ["test_image.jpg", { strength: 8, categoria: "geral", capa: "capa.png" }],
  tail: ["test_video.mp4", { preset: "sutil", introDuration: 1, tailDuration: 2, tailMovement: "zoom", tail: "tail.png", decoy: "decoy.png", decoyOpacity: 0.25, extendBlackNoise: true, extendMinutes: 1 }],
};
const [arquivo, opcoes] = mapa[escolha];
const kind = escolha.startsWith("visual") ? "visual" : escolha === "audio" ? "audio" : escolha === "video" ? "video" : escolha === "imagem" || escolha === "capa" ? "imagem" : "visual";
const extra = {};
if (opcoes.capa) { extra.capa = await assetDe(path.join(midias, opcoes.capa)); delete opcoes.capa; }
for (const chave of ["decoy", "intro", "tail"]) {
  if (opcoes[chave]) { extra[chave] = await assetDe(path.join(midias, opcoes[chave])); delete opcoes[chave]; }
}
const arquivoId = await assetDe(path.join(midias, arquivo));
const inicio = Date.now();
const job = await c.criarJob(user, { kind, arquivo: arquivoId, ...extra, opcoes });
console.log("job", job.id, job.status, "custo", job.custo);
let atual;
for (let i = 0; i < 300; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  atual = await c.status(user, job.id);
  console.log(i, atual.status, atual.progresso + "%");
  if (["concluido", "erro"].includes(atual.status)) break;
}
const detalhe = await c.detalhe(user, job.id);
console.log("fim", atual.status, atual.progresso, "em", ((Date.now() - inicio) / 1000).toFixed(1) + "s", atual.mensagem || "");
if (detalhe?.saida) {
  const { arquivo: saida } = await c.arquivoSaida(user, job.id);
  console.log("saida", saida, (await fs.stat(saida)).size, "bytes");
  if (detalhe.voz) console.log("voz", detalhe.voz);
  if (detalhe.parametros) console.log("parametros", detalhe.parametros);
}
if (atual.status === "erro") {
  console.log(await fs.readFile(path.join(c.pasta(user), job.id, "erro.log"), "utf8").catch(() => "sem log"));
}
