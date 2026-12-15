// Voz do White Script no Cloacker.
// No Windows usa a voz neural instalada no próprio sistema (System.Speech/SAPI):
// custo zero, offline, sem chave de API. Em outro sistema tenta espeak-ng e, se
// não houver nenhum motor, devolve um leito de ruído para a camada antifase não
// quebrar (o job continua e o motivo fica registrado).
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const CULTURAS = {
  "pt-br": "pt-BR", "pt-pt": "pt-PT", "en-us": "en-US", "en-gb": "en-GB",
  "es-es": "es-ES", "es-mx": "es-MX", "fr-fr": "fr-FR", "it-it": "it-IT",
  "de-de": "de-DE", "ja-jp": "ja-JP", "ko-kr": "ko-KR", "zh-cn": "zh-CN",
};

export function culturaDe(idioma = "pt-BR") {
  const chave = String(idioma || "pt-BR").toLowerCase().replace("_", "-");
  if (CULTURAS[chave]) return CULTURAS[chave];
  const curta = chave.split("-")[0];
  return Object.values(CULTURAS).find((c) => c.toLowerCase().startsWith(curta + "-")) || "pt-BR";
}

function correr(bin, args, { entrada, timeoutMs = 90_000 } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { windowsHide: true });
    let erro = "", saida = "";
    const relogio = setTimeout(() => { try { p.kill("SIGKILL"); } catch {} reject(Error("A voz passou do tempo limite.")); }, timeoutMs);
    p.stdout.on("data", (d) => (saida += d.toString()));
    p.stderr.on("data", (d) => (erro += d.toString()));
    p.on("error", (e) => { clearTimeout(relogio); reject(e); });
    p.on("close", (codigo) => {
      clearTimeout(relogio);
      if (codigo === 0) resolve({ saida, erro });
      else reject(Error((erro || saida || "falha ao gerar a voz").slice(0, 500)));
    });
    if (entrada !== undefined) { p.stdin.end(String(entrada)); } else p.stdin.end();
  });
}

// Nome instalado que mais combina com o pedido (ex.: "Francisca", "pt-BR").
function escolherVoz(pedida = "") {
  const alvo = String(pedida || "").replace(/Neural$/i, "").replace(/^[a-z]{2}-[A-Z]{2}-/i, "").trim();
  return `$cultura='${culturaDe(String(pedida).includes("-") ? String(pedida).slice(0, 5) : "pt-BR")}';
$alvo='${alvo.replace(/'/g, "''")}';
$vozes=@($s.GetInstalledVoices() | Where-Object { $_.Enabled });
$v=$null;
if($alvo){ $v=$vozes | Where-Object { $_.VoiceInfo.Name -like "*$alvo*" } | Select-Object -First 1 }
if(-not $v){ $v=$vozes | Where-Object { $_.VoiceInfo.Culture.Name -eq $cultura } | Select-Object -First 1 }
if(-not $v){ $v=$vozes | Where-Object { $_.VoiceInfo.Culture.Name -like "$($cultura.Split('-')[0])-*" } | Select-Object -First 1 }
if(-not $v){ $v=$vozes | Select-Object -First 1 }
if($v){ $s.SelectVoice($v.VoiceInfo.Name) }
$s.VoiceInfo.Name`;
}

async function sintetizarWindows(texto, destino, { voz, velocidade = 0 } = {}) {
  const wav = destino.replace(/\\/g, "\\\\").replace(/'/g, "''");
  const comando = `$ErrorActionPreference='Stop';
Add-Type -AssemblyName System.Speech;
$s=New-Object System.Speech.Synthesis.SpeechSynthesizer;
${escolherVoz(voz)}
$s.Rate=${Math.max(-10, Math.min(10, Number(velocidade) || 0))};
$s.Volume=100;
$s.SetOutputToWaveFile('${wav}');
$s.Speak([Console]::In.ReadToEnd());
$s.Dispose();`;
  const r = await correr("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", comando], { entrada: texto });
  const nome = String(r.saida || "").trim().split(/\r?\n/).filter(Boolean).pop() || "";
  return { motor: "sapi", voz: nome };
}

async function sintetizarEspeak(texto, destino, { voz } = {}) {
  const idioma = String(voz || "pt-BR").slice(0, 5).toLowerCase();
  await correr("espeak-ng", ["-v", idioma, "-s", "165", "-w", destino, texto]);
  return { motor: "espeak-ng", voz: idioma };
}

async function leitoDeRuido(destino, { ffmpeg = "ffmpeg" } = {}) {
  // Sem motor de voz: um leito suave comum aos dois canais. A antifase continua
  // valendo (o original cancela em mono); só não há fala sintética no centro.
  await correr(ffmpeg, [
    "-y", "-hide_banner", "-loglevel", "error",
    "-f", "lavfi", "-i", "anoisesrc=color=pink:amplitude=0.035:sample_rate=44100",
    "-t", "3", "-ac", "1", "-c:a", "pcm_s16le", destino,
  ]);
  return { motor: "ruido", voz: "", aviso: "Nenhuma voz instalada: usei um leito suave no lugar do White Script." };
}

// Gera o WAV do White Script. Devolve {arquivo, motor, voz, aviso?}.
export async function sintetizarVoz(texto, pasta, { voz, idioma = "pt-BR", velocidade = 0, ffmpeg = "ffmpeg" } = {}) {
  const limpo = String(texto || "").replace(/\s+/g, " ").trim().slice(0, 2000);
  if (!limpo) throw Object.assign(Error("Escreva o White Script ou escolha uma categoria."), { status: 400 });
  await fs.mkdir(pasta, { recursive: true });
  const destino = path.join(pasta, `voz-${crypto.randomBytes(5).toString("hex")}.wav`);
  const tentativas = [];
  if (process.platform === "win32") {
    try { return { arquivo: destino, ...(await sintetizarWindows(limpo, destino, { voz, velocidade })) }; }
    catch (e) { tentativas.push("SAPI: " + e.message); }
  }
  try { return { arquivo: destino, ...(await sintetizarEspeak(limpo, destino, { voz: voz || idioma })) }; }
  catch (e) { tentativas.push("espeak-ng: " + e.message); }
  const leito = await leitoDeRuido(destino, { ffmpeg });
  return { arquivo: destino, ...leito, tentativas };
}

export const tts = { sintetizarVoz, culturaDe };
