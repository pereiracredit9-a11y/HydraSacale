import test from "node:test";
import assert from "node:assert/strict";
import { normalizarFluxo, planejar, GAP_ENTRE_POSTS_MIN } from "../public/js/canvas-plano.mjs";

const no = (id, tipo, dados = {}, x = 0, y = 0) => ({ id, tipo, x, y, dados });
const lig = (de, para) => ({ de, para });
const base = (nos, ligacoes) => ({ id: "f1", nome: "Funil", nos, ligacoes });

test("o primeiro post sai no horário do Início e o seguinte ganha o intervalo mínimo", () => {
  const f = base([no("i", "inicio", { quando: "2026-11-20T10:00" }), no("a", "post", { itemId: "p1" }), no("b", "reels", { itemId: "p2" })], [lig("i", "a"), lig("a", "b")]);
  const r = planejar(f, "2026-11-19T09:00");
  assert.deepEqual(r.erros, []);
  assert.deepEqual(r.passos.map((p) => [p.noId, p.quando]), [["a", "2026-11-20T10:00"], ["b", "2026-11-20T10:10"]]);
  assert.equal(GAP_ENTRE_POSTS_MIN, 10);
});

test("Espera soma o tempo ao caminho (horas e dias viram minutos)", () => {
  const f = base([no("i", "inicio", { quando: "2026-11-20T10:00" }), no("a", "post", { itemId: "p1" }), no("w", "espera", { minutos: 1440 }), no("b", "story", { itemId: "p2" })], [lig("i", "a"), lig("a", "w"), lig("w", "b")]);
  const r = planejar(f);
  assert.equal(r.passos.find((p) => p.noId === "b").quando, "2026-11-21T10:00", "depois de 1 dia exato (sem somar o intervalo de post→post)");
});

test("caminhos paralelos saem juntos e o bloco que junta caminhos espera o mais tarde", () => {
  const f = base([
    no("i", "inicio", { quando: "2026-11-20T10:00" }), no("a", "post", { itemId: "p1" }), no("b", "reels", { itemId: "p2" }),
    no("w", "espera", { minutos: 120 }), no("c", "story", { itemId: "p3" }),
  ], [lig("i", "a"), lig("i", "b"), lig("a", "w"), lig("b", "c"), lig("w", "c")]);
  const r = planejar(f);
  assert.equal(r.passos.find((p) => p.noId === "a").quando, "2026-11-20T10:00");
  assert.equal(r.passos.find((p) => p.noId === "b").quando, "2026-11-20T10:00");
  assert.equal(r.passos.find((p) => p.noId === "c").quando, "2026-11-20T12:00", "vale o caminho mais demorado (a → espera 2h)");
});

test("sem Início, sem data no Início e laço são erros claros", () => {
  assert.match(planejar(base([no("a", "post", { itemId: "p" })], [])).erros[0], /Início/);
  assert.match(planejar(base([no("i", "inicio", {}), no("a", "post", { itemId: "p" })], [lig("i", "a")])).erros[0], /dia e a hora/);
  const laco = planejar(base([no("i", "inicio", { quando: "2026-11-20T10:00" }), no("a", "post", { itemId: "p" }), no("b", "post", { itemId: "q" })], [lig("i", "a"), lig("a", "b"), lig("b", "a")]));
  assert.match(laco.erros.join(" "), /laço/);
  assert.deepEqual(laco.passos, []);
});

test("bloco solto (sem ligação com o Início) não roda e gera aviso", () => {
  const f = base([no("i", "inicio", { quando: "2026-11-20T10:00" }), no("a", "post", { itemId: "p1" }), no("solto", "reels", { itemId: "p2" })], [lig("i", "a")]);
  const r = planejar(f);
  assert.deepEqual(r.passos.map((p) => p.noId), ["a"]);
  assert.deepEqual(r.ignorados, ["solto"]);
  assert.match(r.avisos[0], /sem ligação/);
});

test("passo sem conteúdo ou no passado carrega o problema e Story com link é marcado como extensão", () => {
  const f = base([no("i", "inicio", { quando: "2026-11-20T10:00" }), no("a", "post", {}), no("s", "storylink", { link: "https://exemplo.com/oferta" })], [lig("i", "a"), lig("a", "s")]);
  const r = planejar(f, "2026-11-20T09:58");
  const a = r.passos.find((p) => p.noId === "a"), s = r.passos.find((p) => p.noId === "s");
  assert.equal(a.passado, true, "10:00 está a menos de 5 min de 09:58");
  assert.ok(a.problemas.some((x) => /sem conteúdo/i.test(x)));
  assert.equal(s.extensao, true);
  assert.equal(s.itemId, null);
  const semLink = planejar(base([no("i", "inicio", { quando: "2026-11-20T10:00" }), no("s", "storylink", {})], [lig("i", "s")]));
  assert.ok(semLink.passos[0].problemas.some((x) => /link/i.test(x)));
});

test("normalizarFluxo remove lixo, duplicatas, tipos inválidos, laços de si mesmo e portas que não existem", () => {
  const f = normalizarFluxo({
    id: "f1", nome: "  ",
    nos: [
      no("i", "inicio", { quando: "2026-11-20T10:00" }), no("i2", "inicio", { quando: "2026-11-21T10:00" }), no("i", "post", {}),
      no("x", "hacker", {}), { id: "../ruim", tipo: "post" }, no("a", "post", { itemId: "../../etc" }),
      no("c", "contas", { destinos: [{ integracao: "a", conta: "1" }, { integracao: "a", conta: "1" }, { integracao: "../", conta: "2" }], atrasoMin: 9999 }), no("c2", "contas", {}),
      no("w", "espera", { minutos: -5 }),
    ],
    ligacoes: [lig("i", "a"), lig("i", "a"), lig("a", "a"), lig("a", "i"), lig("c", "a"), lig("a", "c"), lig("a", "nada"), lig("a", "w")],
    execucao: { a: { ok: true, status: "agendado", clones: [{ conta: "1", ok: false, erro: "x" }] }, fantasma: { ok: true } },
  });
  assert.equal(f.nome, "Novo funil");
  assert.deepEqual(f.nos.map((n) => n.id), ["i", "a", "c", "w"], "um Início, um Rodar em, ids e tipos válidos");
  assert.equal(f.nos.find((n) => n.id === "a").dados.itemId, "", "itemId fora do padrão é descartado");
  assert.deepEqual(f.nos.find((n) => n.id === "c").dados.destinos, [{ integracao: "a", conta: "1" }]);
  assert.equal(f.nos.find((n) => n.id === "c").dados.atrasoMin, 120);
  assert.equal(f.nos.find((n) => n.id === "w").dados.minutos, 1);
  assert.deepEqual(f.ligacoes, [lig("i", "a"), lig("a", "w")]);
  assert.deepEqual(Object.keys(f.execucao), ["a"]);
});
