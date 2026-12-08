import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { FORCAS, argumentosVariacao, filtroAudio, filtroVideo, nomeVariante, normalizarForca, planoVariacao, sementeDe, variarArquivo } from "../lib/variacao-midia.mjs";
import { ffmpegDisponivel } from "../lib/video-limpeza.mjs";

const junto = (args) => args.join(" ");

test("força inválida cai em nenhuma; níveis válidos são aceitos", () => {
  assert.equal(normalizarForca("media"), "media");
  assert.equal(normalizarForca("FORTE"), "forte");
  assert.equal(normalizarForca(""), "nenhuma");
  assert.equal(normalizarForca("exagerada"), "nenhuma");
  assert.deepEqual(Object.keys(FORCAS), ["leve", "media", "forte"]);
});

test("a mesma conta sempre recebe a mesma variação", () => {
  const a = planoVariacao({ tipo: "video", chave: "conta1/post7", forca: "media", largura: 1080, altura: 1920 });
  const b = planoVariacao({ tipo: "video", chave: "conta1/post7", forca: "media", largura: 1080, altura: 1920 });
  assert.deepEqual(a, b);
});

test("contas diferentes recebem variações diferentes", () => {
  const a = planoVariacao({ tipo: "video", chave: "conta1/post7", forca: "media", largura: 1080, altura: 1920 });
  const b = planoVariacao({ tipo: "video", chave: "conta2/post7", forca: "media", largura: 1080, altura: 1920 });
  assert.notEqual(`${a.espelhar}|${a.corte}|${a.focoX}|${a.velocidade}`, `${b.espelhar}|${b.corte}|${b.focoX}|${b.velocidade}`);
});

test("os valores ficam dentro do que a conta aguenta", () => {
  for (const forca of ["leve", "media", "forte"]) {
    for (let i = 0; i < 40; i++) {
      const p = planoVariacao({ tipo: "video", chave: `c${i}/p${i % 5}`, forca, largura: 1080, altura: 1920 });
      assert.ok(p.corte > 0.94 && p.corte <= 1, `corte fora da faixa: ${p.corte}`);
      assert.ok(Math.abs(p.brilho) <= FORCAS[forca].cor + 1e-9);
      assert.ok(p.contraste > 0.95 && p.contraste < 1.05);
      assert.ok(Math.abs(p.giro) <= FORCAS[forca].giro + 1e-9);
      assert.ok(p.crf >= 18 && p.crf <= 30);
      assert.ok(p.velocidade > 0.94 && p.velocidade < 1.06);
      assert.equal(typeof p.espelhar, "boolean");
    }
  }
});

test("nível forte mexe mais que o leve", () => {
  const amostras = (forca) => Array.from({ length: 60 }, (_, i) => planoVariacao({ tipo: "image", chave: `x/${i}`, forca, largura: 1080, altura: 1350 }));
  const medio = (lista) => lista.reduce((n, p) => n + (1 - p.corte), 0) / lista.length;
  assert.ok(medio(amostras("forte")) > medio(amostras("leve")) * 1.5);
});

test("foto varia com espelho, corte, tamanho par e sem metadados", () => {
  const plano = planoVariacao({ tipo: "image", chave: "a/1", forca: "media", largura: 1081, altura: 1351 });
  const args = argumentosVariacao({ entrada: "in.jpg", saida: "out.jpg", tipo: "image", plano: { ...plano, espelhar: true } });
  const filtro = args[args.indexOf("-vf") + 1];
  assert.match(filtro, /hflip/);
  assert.match(filtro, /crop=trunc\(iw\*/);
  assert.match(filtro, /scale=1080:1350/);
  assert.match(junto(args), /-map_metadata -1/);
  assert.match(junto(args), /-f image2 out\.jpg$/);
  assert.doesNotMatch(junto(args), /-map 0:a/);
});

test("vídeo varia velocidade e mantém o áudio em outro ritmo", () => {
  const plano = planoVariacao({ tipo: "video", chave: "a/1", forca: "media", largura: 1080, altura: 1920 });
  const args = argumentosVariacao({ entrada: "in.mp4", saida: "out.mp4", tipo: "video", plano });
  assert.match(junto(args), /-map 0:a\?/);
  assert.match(junto(args), /-af atempo=/);
  assert.match(junto(args), /-crf \d+/);
  assert.match(junto(args), /-c:a aac/);
  assert.match(junto(args), /-movflags \+faststart/);
  assert.ok(Math.abs(Number(filtroAudio(plano).split("=")[1]) - 1) <= 0.06);
});

test("o filtro de vídeo volta ao tamanho original depois do corte", () => {
  const plano = planoVariacao({ tipo: "video", chave: "a/1", forca: "forte", largura: 720, altura: 1280 });
  assert.match(filtroVideo({ ...plano, espelhar: true }), /^hflip,crop=.*,scale=720:1280:flags=bicubic/);
  assert.match(filtroVideo({ ...plano, espelhar: false }), /^crop=.*,scale=720:1280/);
  assert.match(filtroVideo(plano), /,eq=brightness=/);
});

test("nome da variante muda com o nível e com a semente", () => {
  const a = nomeVariante("01.mp4", { forca: "media", semente: "conta1/post1" });
  const b = nomeVariante("01.mp4", { forca: "media", semente: "conta2/post1" });
  const c = nomeVariante("01.mp4", { forca: "forte", semente: "conta1/post1" });
  assert.equal(a.endsWith(".mp4"), true);
  assert.notEqual(a, b);
  assert.notEqual(a, c);
  assert.equal(nomeVariante("01.mp4", { forca: "media", semente: "conta1/post1" }), a);
  assert.match(nomeVariante("foto 1.jpeg", { forca: "leve", semente: "x" }), /^foto1-v[a-z0-9]+\.jpeg$/);
});

test("a mesma conta reaproveita a versão já gerada na pasta do post", async (t) => {
  if (!(await ffmpegDisponivel())) return t.skip("ffmpeg não está disponível nesta máquina");
  const { Estudio } = await import("../lib/estudio.mjs");
  const fsPromises = await import("node:fs/promises");
  const tmp = mkdtempSync(path.join(os.tmpdir(), "teste-variacao-item-"));
  const id = "11111111-2222-3333-4444-555555555555";
  const pasta = path.join(tmp, id);
  await fsPromises.mkdir(pasta, { recursive: true });
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=540x675:duration=1", "-frames:v", "1", path.join(pasta, "01.jpg")]);
  const estudio = new Estudio({ conteudo: tmp, dados: tmp });
  const item = { id, importacao: { chave: "origem" } };
  const a = await estudio.arquivoVariado(item, { arquivo: "01.jpg", tipo: "image", w: 540, h: 675 }, { forca: "media", semente: "conta1/post1" });
  assert.ok(a && a.arquivo.startsWith(path.join(pasta, "01-v")));
  assert.ok(statSync(a.arquivo).size > 0);
  const antes = statSync(a.arquivo).mtimeMs;
  const b = await estudio.arquivoVariado(item, { arquivo: "01.jpg", tipo: "image", w: 540, h: 675 }, { forca: "media", semente: "conta1/post1" });
  assert.equal(b.arquivo, a.arquivo);
  assert.equal(statSync(b.arquivo).mtimeMs, antes);
  const outra = await estudio.arquivoVariado(item, { arquivo: "01.jpg", tipo: "image", w: 540, h: 675 }, { forca: "forte", semente: "conta1/post1" });
  assert.notEqual(outra.arquivo, a.arquivo);
});

test("sem variação escolhida nada é gerado", async () => {
  const { Estudio } = await import("../lib/estudio.mjs");
  const tmp = mkdtempSync(path.join(os.tmpdir(), "teste-variacao-nenhuma-"));
  const estudio = new Estudio({ conteudo: tmp, dados: tmp });
  assert.equal(await estudio.arquivoVariado({ id: "x", importacao: {} }, { arquivo: "01.jpg", tipo: "image" }, { forca: "nenhuma" }), null);
});

test("o rascunho da campanha guarda o nível e a semente da conta", async () => {
  const { Itens } = await import("../lib/itens.mjs");
  const { criarRascunhoImportado } = await import("../lib/profile-import.mjs");
  const tmp = mkdtempSync(path.join(os.tmpdir(), "teste-variacao-rascunho-"));
  const e = { itens: new Itens(tmp) };
  const base = { fonte: "perfil", origemId: "post1", tipo: "reel", legenda: "oi", quantidade: 1 };
  const r = await criarRascunhoImportado(e, { ...base, variacao: "forte", variacaoSemente: "integracao/conta/perfil/reel/post1" });
  const item = await e.itens.ler(r.id);
  assert.equal(item.importacao.variacao.forca, "forte");
  assert.equal(item.importacao.variacao.semente, "integracao/conta/perfil/reel/post1");
  const sem = await criarRascunhoImportado(e, { ...base, origemId: "post2" });
  const outro = await e.itens.ler(sem.id);
  assert.equal(outro.importacao.variacao, undefined);
  const invalida = await criarRascunhoImportado(e, { ...base, origemId: "post3", variacao: "absurda" });
  assert.equal((await e.itens.ler(invalida.id)).importacao.variacao, undefined);
});

test("o plano da campanha leva a variação e a semente por conta", async () => {
  const { montarPlano } = await import("../public/js/profile-batch.mjs");
  const contas = [{ integracao: "int1", conta: "c1", usuario: "conta1", rede: "instagram", fuso: "America/Sao_Paulo" }];
  const perfis = [{ perfil: { usuario: "perfil" }, posts: [{ id: "p1", tipo: "reel", legenda: "oi", selecionado: true, midias: ["01.mp4"] }] }];
  const plano = montarPlano(perfis, contas, { 0: ["int1/c1"] }, { modo: "agendar", inicio: "2026-12-10T09:00", intervalo: 60, variacao: "media" });
  assert.equal(plano[0].variacao, "media");
  assert.equal(plano[0].variacaoSemente, "int1/c1/perfil/reel/p1");
  const sem = montarPlano(perfis, contas, { 0: ["int1/c1"] }, { modo: "agendar", inicio: "2026-12-10T09:00", intervalo: 60, variacao: "nenhuma" });
  assert.equal(sem[0].variacao, undefined);
});

test("ffmpeg gera uma foto diferente do original", async (t) => {
  if (!(await ffmpegDisponivel())) return t.skip("ffmpeg não está disponível nesta máquina");
  const tmp = mkdtempSync(path.join(os.tmpdir(), "teste-variacao-"));
  const entrada = path.join(tmp, "in.jpg"), saida = path.join(tmp, "out.jpg");
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=1080x1350:duration=1", "-frames:v", "1", entrada]);
  const r = await variarArquivo(entrada, saida, { tipo: "image", chave: "conta1/post1", forca: "media", largura: 1080, altura: 1350 });
  assert.ok(statSync(saida).size > 0);
  assert.ok(r.bytes.length > 0);
  assert.equal(r.plano.tipo, "image");
  const original = statSync(entrada).size;
  assert.notEqual(r.bytes.length, original);
});

test("ffmpeg gera um vídeo mais curto ou mais longo pela velocidade", async (t) => {
  if (!(await ffmpegDisponivel())) return t.skip("ffmpeg não está disponível nesta máquina");
  const tmp = mkdtempSync(path.join(os.tmpdir(), "teste-variacao-video-"));
  const entrada = path.join(tmp, "in.mp4"), saida = path.join(tmp, "out.mp4");
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=360x640:duration=2:rate=24",
    "-f", "lavfi", "-i", "sine=frequency=440:duration=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", entrada]);
  const r = await variarArquivo(entrada, saida, { tipo: "video", chave: "conta1/post1", forca: "forte", largura: 360, altura: 640 });
  assert.ok(statSync(saida).size > 0);
  assert.equal(r.plano.tipo, "video");
  const dur = (arquivo) => Number(JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_format", "-of", "json", arquivo]).toString()).format.duration);
  assert.ok(Math.abs(dur(saida) - dur(entrada)) > 0.01);
  assert.equal(sementeDe("abc"), sementeDe("abc"));
  assert.notEqual(sementeDe("abc"), sementeDe("abd"));
});
