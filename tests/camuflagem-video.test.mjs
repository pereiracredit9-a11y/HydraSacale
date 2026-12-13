import test from "node:test";
import assert from "node:assert/strict";
import { montarFiltro, NIVEIS } from "../lib/camuflagem-video.mjs";

test("os três níveis existem e ficam mais fortes na ordem", () => {
  assert.deepEqual(Object.keys(NIVEIS), ["leve", "media", "forte"]);
  assert.ok(NIVEIS.leve.zoom < NIVEIS.media.zoom);
  assert.ok(NIVEIS.media.zoom < NIVEIS.forte.zoom);
  assert.ok(NIVEIS.leve.ruido < NIVEIS.forte.ruido);
});

test("leve não desenha selo nem espelha: a imagem fica limpa", () => {
  const { filtro } = montarFiltro("leve", true);
  assert.match(filtro, /scale=iw\*1\.03:ih\*1\.03/);
  assert.match(filtro, /noise=alls=5/);
  assert.doesNotMatch(filtro, /overlay/);
  assert.doesNotMatch(filtro, /hflip/);
});

test("media e forte usam o selo pixelado", () => {
  const media = montarFiltro("media", true).filtro;
  assert.match(media, /scale=trunc\(iw\/8\):trunc\(ih\/8\):flags=neighbor/);
  assert.match(media, /overlay=x=W-w-12:y=H-h-12/);
  assert.match(montarFiltro("forte", true).filtro, /hflip/);
});

test("o áudio só entra no filtro quando o vídeo tem áudio", () => {
  assert.match(montarFiltro("leve", true).filtro, /asetrate=44100\*1\.015/);
  const mudo = montarFiltro("leve", false);
  assert.doesNotMatch(mudo.filtro, /asetrate/);
  assert.equal(mudo.audio, "");
});

test("nível desconhecido é recusado", () => {
  assert.throws(() => montarFiltro("extremo", true), /Nível de camuflagem inválido/);
});
