import test from "node:test";
import assert from "node:assert/strict";
import { filaPadrao, normalizarFila, filaPersonalizada, ordenarArquivos, horariosFila, avisosFila, copiasDaFila, sorteador, LIMITE_SEGURO_DIA } from "../public/js/fila-plano.mjs";

const arq = (nome, t) => ({ nome, arquivo: { lastModified: t } });

test("normalizarFila limita valores e ignora lixo", () => {
  const f = normalizarFila({ ordem: "x", repetir: 99, cadencia: { modo: "lote", quantidade: 0, cadaHoras: 999 }, aleatorio: { ativo: true, minMin: -3 }, aquecimento: { ativo: 1, videos: 500 } });
  assert.equal(f.ordem, "escolhida");
  assert.equal(f.repetir, 5);
  assert.deepEqual(f.cadencia, { modo: "lote", quantidade: 1, cadaHoras: 72 });
  assert.deepEqual(f.aleatorio, { ativo: true, minMin: 1 });
  assert.equal(f.aquecimento.ativo, false, "só true literal liga");
  assert.equal(normalizarFila(null).ordem, "escolhida");
});

test("filaPersonalizada só é verdadeira quando há regra além do intervalo simples", () => {
  assert.equal(filaPersonalizada(filaPadrao()), false);
  assert.equal(filaPersonalizada({ aleatorio: { ativo: true } }), true);
  assert.equal(filaPersonalizada({ cadencia: { modo: "lote" } }), true);
  assert.equal(filaPersonalizada({ aquecimento: { ativo: true } }), true);
});

test("ordenarArquivos: mais antigos, mais recentes e aleatória (com semente fixa)", () => {
  const l = [arq("b", 20), arq("a", 10), arq("c", 30)];
  assert.deepEqual(ordenarArquivos(l, "antigos").map((x) => x.nome), ["a", "b", "c"]);
  assert.deepEqual(ordenarArquivos(l, "recentes").map((x) => x.nome), ["c", "b", "a"]);
  assert.deepEqual(ordenarArquivos(l, "escolhida").map((x) => x.nome), ["b", "a", "c"]);
  const a1 = ordenarArquivos(l, "aleatoria", 7).map((x) => x.nome), a2 = ordenarArquivos(l, "aleatoria", 7).map((x) => x.nome);
  assert.deepEqual(a1, a2, "mesma semente, mesma ordem");
  assert.deepEqual([...a1].sort(), ["a", "b", "c"], "não perde nem duplica arquivos");
  assert.equal(l[0].nome, "b", "não altera a lista original");
});

test("sem regras extras o plano é a grade fixa de sempre", () => {
  const h = horariosFila({ n: 3, inicio: "2026-11-20T10:00", passoMin: 30, fila: filaPadrao() });
  assert.deepEqual(h, ["2026-11-20T10:00", "2026-11-20T10:30", "2026-11-20T11:00"]);
});

test("cadência em lotes: X posts a cada X horas, espalhados dentro da janela", () => {
  const h = horariosFila({ n: 7, inicio: "2026-11-20T08:00", passoMin: 30, fila: { cadencia: { modo: "lote", quantidade: 3, cadaHoras: 3 } } });
  assert.deepEqual(h.slice(0, 3), ["2026-11-20T08:00", "2026-11-20T09:00", "2026-11-20T10:00"]);
  assert.deepEqual(h.slice(3, 6), ["2026-11-20T11:00", "2026-11-20T12:00", "2026-11-20T13:00"]);
  assert.equal(h[6], "2026-11-20T14:00");
});

test("campanha de aquecimento: N vídeos de H em H horas antes de seguir a cadência normal", () => {
  const h = horariosFila({ n: 6, inicio: "2026-11-20T09:00", passoMin: 60, fila: { aquecimento: { ativo: true, videos: 4, cadaHoras: 3 } } });
  assert.deepEqual(h.slice(0, 4), ["2026-11-20T09:00", "2026-11-20T12:00", "2026-11-20T15:00", "2026-11-20T18:00"]);
  assert.equal(h[4], "2026-11-20T21:00", "a rotina normal começa depois do aquecimento");
  assert.equal(h[5], "2026-11-20T22:00");
});

test("tempo aleatório sorteia dentro da faixa, é estável e respeita o mínimo entre posts", () => {
  const fila = { aleatorio: { ativo: true, minMin: 10 }, semente: 42 };
  const a = horariosFila({ n: 12, inicio: "2026-11-20T00:00", passoMin: 120, fila }), b = horariosFila({ n: 12, inicio: "2026-11-20T00:00", passoMin: 120, fila });
  assert.deepEqual(a, b, "mesma semente, mesmo plano");
  const m = a.map((q) => Date.parse(q + ":00Z") / 60000);
  for (let i = 1; i < m.length; i++) assert.ok(m[i] - m[i - 1] >= 10, "mínimo de 10 min");
  assert.notDeepEqual(a, horariosFila({ n: 12, inicio: "2026-11-20T00:00", passoMin: 120, fila: { ...fila, semente: 43 } }), "outra semente, outro plano");
  assert.ok(a[0] >= "2026-11-20T00:00" && a[0] < "2026-11-20T02:00", "cada post cai na sua faixa");
});

test("avisosFila alerta quando passa do limite seguro por 24 h", () => {
  const muitos = horariosFila({ n: 24, inicio: "2026-11-20T00:00", passoMin: 60, fila: filaPadrao() });
  assert.equal(avisosFila(muitos).length, 1);
  assert.match(avisosFila(muitos)[0], new RegExp("24 posts"));
  const poucos = horariosFila({ n: LIMITE_SEGURO_DIA, inicio: "2026-11-20T00:00", passoMin: 60, fila: filaPadrao() });
  assert.equal(avisosFila(poucos).length, 0);
});

test("copiasDaFila repete a fila e recusa estourar o limite", () => {
  const itens = [{ n: 1 }, { n: 2 }];
  const extras = copiasDaFila(itens, 3, (it, v) => ({ ...it, volta: v }));
  assert.equal(extras.length, 4);
  assert.deepEqual(extras.map((x) => x.volta), [1, 1, 2, 2]);
  assert.throws(() => copiasDaFila(Array.from({ length: 300 }, () => ({})), 2, (x) => x), /passaria de 400/);
  assert.equal(copiasDaFila(itens, 1, (x) => x).length, 0);
});

test("descompassoAudio compara o áudio com o público escolhido", async () => {
  const { descompassoAudio } = await import("../public/js/fila-plano.mjs");
  assert.equal(descompassoAudio({ audio: "br" }), null);
  assert.equal(descompassoAudio({ audio: "musica" }), null, "sem público, não presume uma região");
  assert.equal(descompassoAudio({ audio: "outro", publico: "BR" }), "idioma");
  assert.equal(descompassoAudio({ audio: "br", publico: "US" }), "br-fora");
  assert.equal(descompassoAudio({ audio: "musica", publico: "US" }), null, "música serve para público de fora");
});

test("sorteador é determinístico", () => {
  const a = sorteador(5), b = sorteador(5);
  assert.equal(a(), b());
  assert.ok(a() >= 0 && a() < 1);
});
