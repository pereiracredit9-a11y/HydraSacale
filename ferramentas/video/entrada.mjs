// Pasta "editar": a pessoa joga os vídeos brutos (ou áudios e fotos) em ESTUDIO/editar/ e pede pro Claude editar.
//
//   node ferramentas/video/entrada.mjs                 → lista o que está esperando, com a sugestão de formato
//   node ferramentas/video/entrada.mjs --feito <arq>   → move o arquivo pra editar/feitos/AAAA-MM-DD/ depois de editado
//
// A sugestão é só um ponto de partida: quem decide é o Claude olhando a folha de quadros.
import path from "node:path";
import { promises as fs } from "node:fs";
import { sondar, P } from "./comum.mjs";
import { hojeLocal } from "../../lib/util.mjs";

const PASTA = path.join(P.base, "editar");
const VIDEO = /\.(mov|mp4|m4v|webm|mkv|avi)$/i, AUDIO = /\.(m4a|mp3|wav|aac|ogg|opus)$/i, FOTO = /\.(jpe?g|png|webp|heic)$/i;

function sugerir(info, arq) {
  if (AUDIO.test(arq)) return { formato: "narrado com a voz da pessoa", comando: `node ferramentas/video/narrar.mjs roteiro.txt --audio "${arq}" --nome "<assunto>"`, porque: "é só áudio: vira vídeo narrado com telas animadas" };
  if (FOTO.test(arq)) return { formato: "foto, Story ou imagem de carrossel", comando: null, porque: "é imagem: pode virar post de foto, Story, ou entrar num carrossel/cena de imagem" };
  const deitado = info.w > info.h;
  if (info.dur > 180) return { formato: "corte de vídeo longo", comando: `node ferramentas/video/transcrever.mjs "${arq}"`, porque: `tem ${Math.round(info.dur / 60)} min: escolher de 3 a 8 trechos fortes de 30 a 60 s` };
  return {
    formato: deitado ? "falando pra câmera (vídeo deitado)" : "falando pra câmera",
    comando: `node ferramentas/video/preparar.mjs "${arq}" --nome "<assunto>"${deitado ? " --x 0.5" : ""}`,
    porque: deitado ? "vídeo deitado: o preparar recorta em pé (ajuste --x pra onde está o rosto)" : `vídeo em pé de ${Math.round(info.dur)} s`,
  };
}

async function listar() {
  await fs.mkdir(PASTA, { recursive: true });
  const nomes = (await fs.readdir(PASTA, { withFileTypes: true })).filter((d) => d.isFile() && (VIDEO.test(d.name) || AUDIO.test(d.name) || FOTO.test(d.name))).map((d) => d.name).sort();
  const itens = [];
  for (const nome of nomes) {
    const arq = path.join(PASTA, nome);
    const { size } = await fs.stat(arq);
    let info = { dur: 0, w: 0, h: 0 };
    if (!FOTO.test(nome)) { try { info = await sondar(arq); } catch { info = null; } }
    itens.push({
      arquivo: arq, nome, mb: +(size / 1048576).toFixed(1),
      ...(info ? { segundos: +info.dur.toFixed(1), largura: info.w, altura: info.h, hdr: !!info.hdr, ...sugerir(info, arq) } : { erro: "Não consegui ler esse arquivo (ffmpeg instalado?)." }),
    });
  }
  return { pasta: PASTA, esperando: itens.length, itens, dica: itens.length ? "Mostre a lista pra pessoa e confirme o que fazer com cada um antes de editar." : "A pasta está vazia. Peça pra pessoa jogar os vídeos nela (ou arrastar o arquivo aqui no chat)." };
}

async function feito(arq) {
  const origem = path.resolve(PASTA, arq);
  if (path.dirname(origem) !== PASTA) throw new Error("Só dá pra mover arquivos que estão direto na pasta editar.");
  const dia = hojeLocal();
  const destino = path.join(PASTA, "feitos", dia);
  await fs.mkdir(destino, { recursive: true });
  await fs.rename(origem, path.join(destino, path.basename(origem)));
  return { movido: path.join(destino, path.basename(origem)) };
}

const a = process.argv.slice(2);
const i = a.indexOf("--feito");
(i > -1 ? feito(a[i + 1] || "") : listar())
  .then((r) => console.log(JSON.stringify({ ok: true, ...r }, null, 2)))
  .catch((e) => { console.error(JSON.stringify({ ok: false, erro: e.message })); process.exit(1); });
