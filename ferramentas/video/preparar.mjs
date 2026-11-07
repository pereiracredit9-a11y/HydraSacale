// Prepara um vídeo gravado pra edição: pega o trecho, deixa em pé (1080x1920), corrige cor do iPhone (HDR),
// tira os silêncios pelas palavras faladas, nivela o som e transcreve com o tempo de cada palavra.
//
//   node ferramentas/video/preparar.mjs <video> --nome "dica clareamento" [--de 12.5] [--ate 70] [--x 0.5] [--sem-corte]
//
// --de/--ate: trecho em segundos (pra cortes de vídeo longo). --x: onde está o rosto na horizontal (0 a 1)
// quando o vídeo é deitado. Sai em projetos/<id>/ com base.json, palavras.json, folha.jpg e hf/assets/.
import path from "node:path";
import os from "node:os";
import { promises as fs, existsSync } from "node:fs";
import { ffmpeg, sondar, novoProjeto, gravarJSON, folha, AQUI } from "./comum.mjs";
import { transcrever } from "./transcrever.mjs";

const TONEMAP = "zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=mobius:param=0.4:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p";

export function blocosDeFala(palavras, inicio, fim, { folga = 0.35, antes = 0.12, depois = 0.18 } = {}) {
  const ws = palavras.filter((w) => w.e > inicio && w.s < fim);
  if (!ws.length) return [];
  const blocos = [];
  let a = Math.max(inicio, ws[0].s - antes), b = ws[0].e;
  for (let i = 1; i < ws.length; i++) {
    if (ws[i].s - b > folga) { blocos.push([a, Math.min(fim, b + depois)]); a = Math.max(inicio, ws[i].s - antes); }
    b = Math.max(b, ws[i].e);
  }
  blocos.push([a, Math.min(fim, b + depois)]);
  // junta pedaços que ficaram colados depois da folga
  const out = [];
  for (const [x, y] of blocos) {
    if (out.length && x - out.at(-1)[1] < 0.12) out.at(-1)[1] = y;
    else out.push([x, y]);
  }
  return out.filter(([x, y]) => y - x > 0.15);
}

export function remapear(palavras, blocos) {
  const out = [];
  let t = 0;
  for (const [a, b] of blocos) {
    for (const w of palavras) {
      if (w.s >= a - 0.001 && w.s < b) out.push({ w: w.w, s: +(t + w.s - a).toFixed(3), e: +(t + Math.min(w.e, b) - a).toFixed(3) });
    }
    t += b - a;
  }
  return out;
}

export async function preparar(entrada, { nome, de = 0, ate = null, x = 0.5, semCorte = false } = {}) {
  if (!existsSync(entrada)) throw new Error(`Arquivo não encontrado: ${entrada}`);
  const info = await sondar(entrada);
  if (!info.temAudio) throw new Error("O vídeo não tem som. Pra vídeo sem fala, use o formato narrado.");
  const fim = Math.min(ate ?? info.dur, info.dur);
  if (fim - de < 2) throw new Error("Trecho curto demais (menos de 2 segundos).");
  const { id, dir } = await novoProjeto(nome || path.basename(entrada, path.extname(entrada)));
  const assets = path.join(dir, "hf", "assets");

  // 1. transcreve o trecho original pra achar onde tem fala
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "prep-"));
  const trecho = path.join(tmp, "trecho.wav");
  await ffmpeg(["-ss", String(de), "-to", String(fim), "-i", entrada, "-vn", "-ac", "1", "-ar", "16000", trecho]);
  const t1 = await transcrever(trecho);
  const palavras = t1.palavras.map((w) => ({ ...w, s: w.s + de, e: w.e + de }));
  if (!palavras.length) throw new Error("Não ouvi fala nesse vídeo. Confira o som ou use o formato narrado.");
  const blocos = semCorte ? [[de, fim]] : blocosDeFala(palavras, de, fim);

  // 2. corta, deixa em pé e nivela o som
  const alvo = 9 / 16;
  const asp = info.w / info.h;
  const enquadra = asp > alvo + 0.01
    ? `crop=ih*9/16:ih:(iw-ih*9/16)*${Math.min(1, Math.max(0, x))}:0,scale=1080:1920`
    : `scale=1080:-2,crop=1080:min(ih\\,1920):0:(ih-min(ih\\,1920))/2,pad=1080:1920:0:(1920-ih)/2:black`;
  const cor = info.hdr ? `${TONEMAP},` : "";
  const f = [];
  blocos.forEach(([a, b], i) => {
    f.push(`[0:v]trim=start=${a.toFixed(3)}:end=${b.toFixed(3)},setpts=PTS-STARTPTS,${cor}${enquadra},fps=30,setsar=1,format=yuv420p[v${i}]`);
    f.push(`[0:a]atrim=start=${a.toFixed(3)}:end=${b.toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,afade=t=out:st=${Math.max(0, b - a - 0.03).toFixed(3)}:d=0.03[a${i}]`);
  });
  f.push(`${blocos.map((_, i) => `[v${i}][a${i}]`).join("")}concat=n=${blocos.length}:v=1:a=1[vc][ac]`);
  f.push("[ac]highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=120,loudnorm=I=-14:TP=-1.5:LRA=9,aresample=48000[aout]");
  const script = path.join(tmp, "filtro.txt");
  await fs.writeFile(script, f.join(";\n"));
  await ffmpeg(["-i", entrada, "-filter_complex_script", script,
    "-map", "[vc]", "-an", "-c:v", "libx264", "-crf", "17", "-preset", "medium", "-pix_fmt", "yuv420p", path.join(assets, "main.mp4"),
    "-map", "[aout]", "-c:a", "pcm_s16le", "-ac", "2", path.join(assets, "voz.wav")], { tempo: 60 * 60_000 });
  await fs.rm(tmp, { recursive: true, force: true });

  const final = remapear(palavras, blocos);
  const dur = +blocos.reduce((s, [a, b]) => s + (b - a), 0).toFixed(3);
  await gravarJSON(path.join(dir, "palavras.json"), final);
  await gravarJSON(path.join(dir, "base.json"), {
    id, tipo: "camera", dur, fonte: path.resolve(entrada), de, ate: fim,
    cortes: blocos.map(([a, b]) => [+a.toFixed(3), +b.toFixed(3)]),
    rosto: { x: 540, y: 760 }, transcricao: t1.via,
  });
  await folha(path.join(assets, "main.mp4"), path.join(dir, "folha.jpg"));
  return {
    projeto: dir, id, dur, cortes: blocos.length, segundosTirados: +((fim - de) - dur).toFixed(1),
    texto: final.map((w) => w.w).join(" "),
    proximo: `Escreva ${path.join(dir, "edicao.json")} usando os tempos de ${path.join(dir, "palavras.json")} e rode: node ferramentas/video/montar.mjs ${id}`,
  };
}

function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--sem-corte") o.semCorte = true;
    else if (a.startsWith("--")) o[a.slice(2)] = argv[++i];
    else o._.push(a);
  }
  return o;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.join(AQUI, "preparar.mjs")) {
  const o = args(process.argv.slice(2));
  if (!o._[0]) { console.error("Uso: node ferramentas/video/preparar.mjs <video> --nome \"...\" [--de s] [--ate s] [--x 0.5] [--sem-corte]"); process.exit(1); }
  preparar(o._[0], { nome: o.nome, de: o.de ? Number(o.de) : 0, ate: o.ate ? Number(o.ate) : null, x: o.x ? Number(o.x) : 0.5, semCorte: !!o.semCorte })
    .then((r) => console.log(JSON.stringify({ ok: true, ...r }, null, 2)))
    .catch((e) => { console.error(JSON.stringify({ ok: false, erro: e.message })); process.exit(1); });
}
