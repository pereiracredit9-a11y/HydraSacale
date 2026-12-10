import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, statSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { argumentosLimpeza, normalizarPerfil, resolverPerfil, tipoDaMidia, limparArquivo, ffmpegDisponivel } from "../lib/video-limpeza.mjs";
import { ContentLibrary } from "../lib/content-library.mjs";

const junto = (args) => args.join(" ");

test("vídeo limpo perde o original e ganha as tags do aparelho", () => {
  const args = argumentosLimpeza({ entrada: "in.mp4", saida: "out.mp4", perfil: "iphone15" });
  assert.match(junto(args), /-map_metadata -1/);
  assert.match(junto(args), /-map_metadata:s -1/);
  assert.match(junto(args), /-map_chapters -1/);
  assert.match(junto(args), /-c:v libx264/);
  assert.match(junto(args), /-bsf:v filter_units=remove_types=6/);
  assert.match(junto(args), /-brand mp42/);
  assert.match(junto(args), /-movflags \+faststart\+use_metadata_tags/);
  assert.match(junto(args), /make=Apple/);
  assert.match(junto(args), /model=iPhone 15 Pro/);
  assert.match(junto(args), /com\.apple\.quicktime\.creationdate=\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{4}/);
  assert.match(junto(args), /-f mp4 out\.mp4$/);
});

test("perfil neutro limpa sem inventar aparelho", () => {
  const args = argumentosLimpeza({ entrada: "in.mov", saida: "out.mov", perfil: "neutro" });
  assert.doesNotMatch(junto(args), /make=/);
  assert.match(junto(args), /-f mov out\.mov$/);
});

test("foto só perde metadados; não recebe tag de aparelho", () => {
  const args = argumentosLimpeza({ entrada: "in.jpg", saida: "out.jpg", perfil: "iphone15" });
  assert.match(junto(args), /-map 0:v:0/);
  assert.match(junto(args), /-map_metadata -1/);
  assert.doesNotMatch(junto(args), /-map 0:a/);
  assert.doesNotMatch(junto(args), /make=/);
  assert.doesNotMatch(junto(args), /-c copy/);
  assert.match(junto(args), /-c:v mjpeg -q:v 1/);
  assert.match(junto(args), /-f image2 out\.jpg$/);
  const png = junto(argumentosLimpeza({ entrada: "in.png", saida: "out.png", perfil: "neutro" }));
  assert.match(png, /-c:v png/);
  assert.match(png, /-f image2 out\.png$/);
});

test("iphone sorteia um modelo por arquivo", () => {
  assert.equal(normalizarPerfil("iphone"), "iphone");
  assert.equal(resolverPerfil("iphone", () => 0), "iphone15");
  assert.equal(resolverPerfil("iphone", () => 0.99), "iphone12");
  assert.equal(resolverPerfil("galaxy"), "galaxy");
  assert.equal(normalizarPerfil("inventado"), "neutro");
  assert.equal(tipoDaMidia("a.MP4"), "video");
  assert.equal(tipoDaMidia("a.jpg"), "imagem");
  assert.equal(tipoDaMidia("a.pdf"), null);
});

test("limpar só aceita mídia da própria coleção do dono", async () => {
  const lib = new ContentLibrary({}, {});
  await assert.rejects(lib.limpar("alice", { colecao: "col", path: "bob/col/00000000-0000-0000-0000-000000000000.mp4" }), /não pertence/);
  await assert.rejects(lib.limpar("alice", { colecao: "col", path: "alice/outra/00000000-0000-0000-0000-000000000000.mp4" }), /não pertence/);
  await assert.rejects(lib.limpar("alice", { colecao: "col", path: "alice/col/arquivo.txt" }), /não pertence/);
});

test("ffmpeg remove GPS e comentário e grava as tags do iPhone", async (t) => {
  if (!(await ffmpegDisponivel())) return t.skip("ffmpeg não está disponível nesta máquina");
  const tmp = mkdtempSync(path.join(os.tmpdir(), "teste-limpeza-"));
  const video = path.join(tmp, "sujo.mp4");
  const limpo = path.join(tmp, "limpo.mp4");
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=c=blue:s=160x120:d=1",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-metadata", "location=+23.5505-046.6333/", "-metadata", "comment=baixado-do-tiktok",
    "-metadata", "make=Android-XYZ", video]);
  await limparArquivo(video, limpo, { tipo: "video", perfil: "iphone13" });
  assert.ok(statSync(limpo).size > 0);
  const tags = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_format", "-of", "json", limpo]).toString()).format.tags || {};
  assert.equal(tags.comment, undefined);
  assert.equal(tags.location, undefined);
  assert.equal(tags.make, "Apple");
  assert.equal(tags.model, "iPhone 13");
});

test("ffmpeg tira o APP1/EXIF junto com o GPS da foto", async (t) => {
  if (!(await ffmpegDisponivel())) return t.skip("ffmpeg não está disponível nesta máquina");
  const tmp = mkdtempSync(path.join(os.tmpdir(), "teste-exif-"));
  const base = path.join(tmp, "base.jpg"), suja = path.join(tmp, "suja.jpg"), limpa = path.join(tmp, "limpa.jpg");
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "color=c=blue:s=160x120:d=1", "-frames:v", "1", base]);
  // Insere um APP1 com EXIF/GPS reconhecível logo depois do SOI, como uma foto de celular.
  const b = readFileSync(base), corpo = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), Buffer.from("GPS:-23.5505,-46.6333|SAO-PAULO-BRASIL", "latin1")]);
  const cabeca = Buffer.alloc(4); cabeca.writeUInt16BE(0xffe1, 0); cabeca.writeUInt16BE(corpo.length + 2, 2);
  writeFileSync(suja, Buffer.concat([b.subarray(0, 2), cabeca, corpo, b.subarray(2)]));
  assert.ok(readFileSync(suja).includes(Buffer.from("GPS:-23.5505", "latin1")));
  await limparArquivo(suja, limpa, { tipo: "imagem", perfil: "neutro" });
  const depois = readFileSync(limpa);
  assert.ok(!depois.includes(Buffer.from("GPS:-23.5505", "latin1")), "o GPS ainda está na foto limpa");
  assert.ok(!depois.includes(Buffer.from("SAO-PAULO-BRASIL", "latin1")), "o EXIF ainda está na foto limpa");
  assert.ok(depois.length > 100 && depois[0] === 0xff && depois[1] === 0xd8, "a saída precisa continuar sendo um JPEG");
});
