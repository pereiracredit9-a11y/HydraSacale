// "Baixar PNG" do ranking: o que vai desenhado na imagem e o nome do arquivo.
import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import { montarCartaz, nomeArquivo } from "../public/js/ranking-png.mjs";
import { vRankingGeral } from "../public/js/ranking-flutuante.mjs";

const linhas = [1, 2, 3, 4, 5, 6].map((posicao) => ({ posicao, nome: "Player " + posicao, foto: posicao === 1 ? "/img/ranking/cortez.png" : posicao === 2 ? "https://fora.example/x.png" : "", contas: posicao * 3, posts: posicao * 100, views: 7_000_000 - posicao * 1_000_000, meu: posicao === 6 }));
const textos = (c) => c.itens.filter((i) => i.t === "texto").map((i) => i.txt);

test("nome do arquivo usa o dia do ranking; sem ele, o dia no fuso de São Paulo", () => {
  assert.equal(nomeArquivo({ dia: "2026-12-05" }), "ranking-2026-12-05.png");
  assert.equal(nomeArquivo({}, Date.parse("2026-12-06T01:30:00Z")), "ranking-2026-12-05.png");
});

test("cartaz: título, data, marca, pódio com bonequinhos e prêmios, 4º e 5º; o 6º fica de fora", () => {
  const c = montarCartaz({ dia: "2026-12-05", linhas }, "dia");
  const t = textos(c);
  for (const esperado of ["HYDRA SCALE", "Pódio dos players em destaque", "Hoje · 05/12/2026", "Player 1", "6.000.000", "3 contas", "100 posts", "Player 4", "12 contas · 400 posts", "Player 5"]) assert.ok(t.includes(esperado), "falta: " + esperado);
  assert.ok(!t.includes("Player 6"));
  assert.deepEqual(c.itens.filter((i) => i.t === "bot").map((i) => i.cor), ["#f7c21a", "#d9dbe0", "#d98a4e"]);
  assert.equal(c.itens.filter((i) => i.t === "trofeu").length, 1);
  assert.deepEqual(c.itens.filter((i) => i.t === "medalha").map((i) => i.n), [2, 3]);
  assert.equal(c.arquivo, "ranking-2026-12-05.png");
  for (const i of c.itens) if ("y" in i) assert.ok(i.y >= 0 && i.y <= c.altura, i.t + " fora da imagem");
});

test("fotos: só as da própria plataforma entram; as outras viram iniciais", () => {
  const fotos = montarCartaz({ dia: "2026-12-05", linhas }, "dia").itens.filter((i) => i.t === "foto");
  assert.deepEqual(fotos.slice(0, 2).map((f) => [f.foto, f.iniciais]), [["/img/ranking/cortez.png", "PL"], ["", "PL"]]);
});

test("mês e pódio incompleto: data do mês, lugares vagos e imagem mais baixa sem 4º e 5º", () => {
  const c = montarCartaz({ dia: "2026-12-05", linhas: linhas.slice(0, 1) }, "mes");
  assert.ok(textos(c).includes("Mês 12/2026 · até 05/12/2026"));
  assert.equal(textos(c).filter((x) => x === "Lugar vago").length, 2);
  assert.ok(c.altura < montarCartaz({ dia: "2026-12-05", linhas }, "dia").altura);
});

test("tela: botão Baixar PNG ao lado da engrenagem, desligado sem ranking e escondido nos ajustes", async () => {
  const h = vRankingGeral({ aberto: true, dados: { linhas, eu: {} } });
  assert.match(h, /data-rg="png"[^>]*aria-label="Baixar PNG"[\s\S]*data-rg="ajustes"/);
  assert.doesNotMatch(h.match(/<button[^>]*data-rg="png"[^>]*>/)[0], /disabled/);
  assert.match(vRankingGeral({ aberto: true, dados: { linhas: [], eu: {} } }).match(/<button[^>]*data-rg="png"[^>]*>/)[0], /disabled/);
  assert.doesNotMatch(vRankingGeral({ aberto: true, ajustes: true, dados: { linhas, eu: {} }, rascunho: {} }), /data-rg="png"/);
  assert.match(await fs.readFile(new URL("../public/js/ranking-flutuante.mjs", import.meta.url), "utf8"), /import\("\.\/ranking-png\.mjs\?v=\d+"\)/);
});
