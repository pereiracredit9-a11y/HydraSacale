// Transcrição palavra a palavra (com o tempo de cada palavra).
// 1º Groq (grátis com conta, rápido): chave em GROQ_API_KEY ou em dados/config.json → "groq".
// 2º sem chave: faster-whisper no próprio computador (mais lento, sem custo).
import path from "node:path";
import os from "node:os";
import { promises as fs } from "node:fs";
import { ffmpeg, rodar, pythonCmd, P, lerJSON, AQUI } from "./comum.mjs";

async function chaveGroq() {
  return process.env.GROQ_API_KEY || (await lerJSON(path.join(P.dados, "config.json"), {}))?.groq || null;
}

// junta as palavras e corrige tempo sobreposto
function limpar(lista) {
  const out = [];
  let ant = 0;
  for (const x of lista) {
    const w = String(x.word ?? x.w ?? "").trim();
    if (!w) continue;
    let s = Number(x.start ?? x.s), e = Number(x.end ?? x.e);
    if (!isFinite(s) || !isFinite(e)) continue;
    s = Math.max(s, ant);
    e = Math.max(e, s + 0.05);
    out.push({ w, s: +s.toFixed(3), e: +e.toFixed(3) });
    ant = s + 0.01;
  }
  return out;
}

async function viaGroq(mp3, chave) {
  const corpo = new FormData();
  corpo.append("file", new Blob([await fs.readFile(mp3)], { type: "audio/mpeg" }), "audio.mp3");
  corpo.append("model", "whisper-large-v3-turbo");
  corpo.append("response_format", "verbose_json");
  corpo.append("timestamp_granularities[]", "word");
  corpo.append("language", "pt");
  const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${chave}` }, body: corpo, signal: AbortSignal.timeout(300_000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Groq recusou a transcrição (HTTP ${r.status}): ${j?.error?.message || ""}`.trim());
  return { palavras: limpar(j.words || []), texto: j.text || "" };
}

async function viaLocal(audio) {
  const py = await pythonCmd();
  if (!py) throw new Error("Sem chave do Groq e sem Python no computador. Rode a instalação do estúdio (ela instala o Python) ou cole uma chave grátis do Groq em dados/config.json.");
  const { out } = await rodar(py, [path.join(AQUI, "transcrever_local.py"), audio], { tempo: 60 * 60_000 });
  const j = JSON.parse(out.trim().split("\n").pop());
  return { palavras: limpar(j.words), texto: j.text };
}

export async function transcrever(arquivo) {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "transcr-"));
  const mp3 = path.join(tmp, "a.mp3");
  await ffmpeg(["-i", arquivo, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "48k", mp3]);
  try {
    const chave = await chaveGroq();
    if (chave) {
      try { return { ...(await viaGroq(mp3, chave)), via: "groq" }; }
      catch (e) { console.error(`[aviso] ${e.message} Tentando no computador…`); }
    }
    return { ...(await viaLocal(mp3)), via: "local" };
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
}

// Agrupa as palavras em frases com início e fim: é o que o Claude lê pra escolher os melhores trechos de um vídeo longo.
export function frases(palavras) {
  const out = [];
  let cur = [];
  for (const w of palavras) {
    if (cur.length && w.s - cur.at(-1).e > 1.2) { out.push(cur); cur = []; }
    cur.push(w);
    if (/[.?!]$/.test(w.w) && cur.length > 3) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out.map((f) => ({ de: f[0].s, ate: f.at(-1).e, texto: f.map((w) => w.w).join(" ") }));
}

// Uso: node ferramentas/video/transcrever.mjs <video longo>  → salva projetos/_transcricoes/<nome>.json e imprime as frases com tempo
if (process.argv[1] && path.resolve(process.argv[1]) === path.join(AQUI, "transcrever.mjs")) {
  const arq = process.argv[2];
  if (!arq) { console.error("Uso: node ferramentas/video/transcrever.mjs <video>"); process.exit(1); }
  transcrever(arq).then(async (r) => {
    const fr = frases(r.palavras);
    const pasta = path.join(P.base, "projetos", "_transcricoes");
    await fs.mkdir(pasta, { recursive: true });
    const saida = path.join(pasta, `${path.basename(arq, path.extname(arq)).replace(/[^\w-]+/g, "-")}.json`);
    await fs.writeFile(saida, JSON.stringify({ video: path.resolve(arq), palavras: r.palavras, frases: fr }, null, 1));
    const mmss = (t) => `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
    console.log(`Transcrição salva em ${saida}
`);
    for (const f of fr) console.log(`[${mmss(f.de)} ${f.de.toFixed(1)}s → ${f.ate.toFixed(1)}s] ${f.texto}`);
  }).catch((e) => { console.error(e.message); process.exit(1); });
}
