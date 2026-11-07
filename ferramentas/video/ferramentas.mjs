// Confere se o computador tem o que a edição de vídeo precisa. Uso: node ferramentas/video/ferramentas.mjs
import { conferirFerramentas } from "./comum.mjs";

const r = await conferirFerramentas();
const linha = (ok, nome, dica) => console.log(`${ok ? "OK  " : "FALTA"} ${nome}${ok ? `  (${ok === true ? "sim" : ok})` : `  → ${dica}`}`);
linha(r.node, "Node.js", "instale o Node 20+ (nodejs.org)");
linha(r.ffmpeg, "FFmpeg", "Windows: winget install Gyan.FFmpeg · Mac: brew install ffmpeg");
linha(r.ffprobe, "FFprobe", "vem junto com o FFmpeg");
linha(r.python, "Python", "Windows: winget install Python.Python.3.12 · Mac: brew install python");
linha(r.faster_whisper || r.groq, "Transcrição", "python -m pip install faster-whisper (ou chave grátis do Groq em dados/config.json)");
linha(r.navegador, "Chrome ou Edge (capa e carrossel)", "instale o Google Chrome (google.com/chrome)");
linha(r.groq ? "chave do Groq" : false, "Transcrição rápida (opcional)", "chave grátis em console.groq.com/keys → dados/config.json \"groq\"");
console.log(JSON.stringify({ pronto: !!(r.node && r.ffmpeg && r.ffprobe && r.navegador && (r.groq || (r.python && r.faster_whisper))), ...r }));
