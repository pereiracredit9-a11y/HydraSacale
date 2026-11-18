// Narrado sem rosto: transforma o roteiro em voz e pega o tempo de cada palavra.
//
//   node ferramentas/video/narrar.mjs roteiro.txt --nome "5 erros no atendimento" [--voz openai|local] [--audio gravacao.m4a]
//
// Vozes (na ordem):
//   --audio: a própria pessoa gravou lendo o roteiro (o melhor resultado, e grátis).
//   openai : voz natural (precisa de chave da OpenAI em OPENAI_API_KEY ou dados/config.json → "openai"; centavos por vídeo).
//   local  : voz que roda no computador, grátis e sem internet (Piper, pt-BR). Mais robótica.
// Sai em projetos/<id>/ com base.json (tipo "narrado"), palavras.json e hf/assets/voz.wav.
import path from "node:path";
import os from "node:os";
import { promises as fs, existsSync } from "node:fs";
import { ffmpeg, rodar, pythonCmd, novoProjeto, gravarJSON, lerJSON, sondar, P, AQUI } from "./comum.mjs";
import { transcrever } from "./transcrever.mjs";

const VOZ_LOCAL = "pt_BR-faber-medium";

async function chaveOpenAI() {
  return process.env.OPENAI_API_KEY || (await lerJSON(path.join(P.dados, "config.json"), {}))?.openai || null;
}

async function vozOpenAI(texto, saida, chave) {
  const r = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini-tts", voice: "onyx", input: texto, response_format: "wav",
      instructions: "Português do Brasil, sotaque brasileiro natural. Tom de Reels: direto, confiante, ritmo animado, pausas curtas entre as frases.",
    }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!r.ok) throw new Error(`OpenAI recusou a voz (HTTP ${r.status}): ${(await r.text()).slice(0, 200)}`);
  await fs.writeFile(saida, Buffer.from(await r.arrayBuffer()));
}

async function vozLocal(texto, saida) {
  const py = await pythonCmd();
  if (!py) throw new Error("A voz local precisa do Python. Rode a instalação do estúdio de novo.");
  const pasta = path.join(P.dados, "vozes");
  const modelo = path.join(pasta, `${VOZ_LOCAL}.onnx`);
  if (!existsSync(modelo)) {
    await fs.mkdir(pasta, { recursive: true });
    try { await rodar(py, ["-m", "piper.download_voices", VOZ_LOCAL], { cwd: pasta, tempo: 15 * 60_000 }); }
    catch (e) { throw new Error(`Não consegui baixar a voz local (precisa de internet só nessa primeira vez). ${e.message}`); }
  }
  await rodar(py, ["-m", "piper", "-m", modelo, "-f", saida], { entrada: texto, tempo: 10 * 60_000 });
}

// troca as palavras da transcrição pelas do roteiro quando batem (garante acento e grafia certos)
export function alinhar(transcritas, roteiro) {
  const norm = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9%]/g, "");
  const toks = roteiro.split(/\s+/).filter(Boolean);
  const out = [];
  let j = 0;
  for (const w of transcritas) {
    const n = norm(w.w);
    let achou = -1;
    for (let k = j; k < Math.min(toks.length, j + 4); k++) if (norm(toks[k]) === n) { achou = k; break; }
    if (achou >= 0) { out.push({ ...w, w: toks[achou] }); j = achou + 1; }
    else out.push(w);
  }
  return out;
}

export async function narrar(arquivoTexto, { nome, voz = null, audio = null } = {}) {
  if (!existsSync(arquivoTexto)) throw new Error(`Roteiro não encontrado: ${arquivoTexto}`);
  const buf = await fs.readFile(arquivoTexto);
  let texto = buf.toString("utf8");
  if (texto.includes("\uFFFD")) texto = buf.toString("latin1"); // arquivo salvo fora do UTF-8 (Bloco de Notas antigo)
  texto = texto.replace(/^﻿/, "").trim();
  if (texto.length < 20) throw new Error("Roteiro curto demais.");
  const { id, dir } = await novoProjeto(nome || texto.slice(0, 40));
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "narra-"));
  const bruto = path.join(tmp, "voz.wav");
  let via;
  if (audio) {
    if (!existsSync(audio)) throw new Error(`Gravação não encontrada: ${audio}`);
    await ffmpeg(["-i", audio, "-vn", "-ac", "1", "-ar", "48000", bruto]);
    via = "gravacao";
  } else {
    const chave = await chaveOpenAI();
    const escolha = voz || (chave ? "openai" : "local");
    if (escolha === "openai") {
      if (!chave) throw new Error("Pra voz da OpenAI, coloque a chave em dados/config.json → \"openai\" (ou use --voz local).");
      await vozOpenAI(texto, bruto, chave);
    } else await vozLocal(texto, bruto);
    via = escolha;
  }
  const assets = path.join(dir, "hf", "assets");
  // respiro de 0,25 s no começo pro gancho entrar antes da primeira palavra
  await ffmpeg(["-i", bruto, "-af", "silenceremove=start_periods=1:start_threshold=-45dB,adelay=250|250,apad=pad_dur=0.6,highpass=f=60,acompressor=threshold=-20dB:ratio=2.5,loudnorm=I=-14:TP=-1.5:LRA=9,aresample=48000", "-ac", "2", "-c:a", "pcm_s16le", path.join(assets, "voz.wav")]);
  await fs.rm(tmp, { recursive: true, force: true });
  const t = await transcrever(path.join(assets, "voz.wav"));
  const palavras = alinhar(t.palavras, texto);
  const { dur } = await sondar(path.join(assets, "voz.wav"));
  await gravarJSON(path.join(dir, "palavras.json"), palavras);
  await gravarJSON(path.join(dir, "base.json"), { id, tipo: "narrado", dur: +dur.toFixed(3), voz: via, transcricao: t.via });
  return {
    projeto: dir, id, dur: +dur.toFixed(2), palavras: palavras.length, voz: via,
    proximo: `Escreva ${path.join(dir, "edicao.json")} (cenas do tipo "tela") e rode: node ferramentas/video/montar.mjs ${id}`,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(AQUI, "narrar.mjs")) {
  const a = process.argv.slice(2);
  const pega = (k) => { const i = a.indexOf(`--${k}`); return i >= 0 ? a[i + 1] : undefined; };
  if (!a[0]) { console.error('Uso: node ferramentas/video/narrar.mjs roteiro.txt --nome "..." [--voz openai|local] [--audio gravacao.m4a]'); process.exit(1); }
  narrar(a[0], { nome: pega("nome"), voz: pega("voz") || null, audio: pega("audio") || null })
    .then((r) => console.log(JSON.stringify({ ok: true, ...r }, null, 2)))
    .catch((e) => { console.error(JSON.stringify({ ok: false, erro: e.message })); process.exit(1); });
}
