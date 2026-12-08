import test from "node:test";
import assert from "node:assert/strict";
import { aparelhosPorConta, comentarioDaConta, montarPlano, separarLegendas } from "../public/js/profile-batch.mjs";
import { variacoesPorConta } from "../public/js/nome-perfil.mjs";
import { auditarPlano, auditarCampanha } from "../public/js/separacao-contas.mjs";

const conta = (n) => ({ integracao: "int", conta: "c" + n, usuario: "conta" + n, rede: "instagram" });

test("cada conta declara um aparelho diferente enquanto houver modelo", () => {
  const chaves = ["int/a", "int/b", "int/c", "int/d", "int/e"];
  const mapa = aparelhosPorConta("iphone", chaves);
  assert.equal(mapa.size, 5);
  assert.equal(new Set(mapa.values()).size, 5);
  assert.deepEqual(aparelhosPorConta("iphone", chaves), mapa);
});

test("mais contas que modelos: ninguém fica sem aparelho", () => {
  const chaves = Array.from({ length: 12 }, (_, i) => "int/c" + i);
  const mapa = aparelhosPorConta("motorola", chaves);
  assert.equal(mapa.size, 12);
  assert.equal(new Set(mapa.values()).size, 4);
});

test("aparelho fixo escolhido à mão é respeitado, e nenhum vira nenhum", () => {
  const mapa = aparelhosPorConta("iphone15", ["int/a", "int/b"]);
  assert.deepEqual([...mapa.values()], ["iphone15", "iphone15"]);
  assert.deepEqual([...aparelhosPorConta("nenhum", ["int/a"]).values()], ["nenhum"]);
});

test("o comentário automático sai próprio em cada conta", () => {
  const texto = "PRESENTINHO NOS STORYS";
  const a = comentarioDaConta(texto, "int/a");
  const b = comentarioDaConta(texto, "int/b");
  assert.notEqual(a, b);
  assert.ok(a.startsWith(texto));
  assert.equal(comentarioDaConta(texto, "int/a"), a);
  assert.ok(a.length <= 2200);
  assert.equal(comentarioDaConta("", "int/a"), "");
});

test("comentário que já termina em emoji troca o emoji em vez de empilhar", () => {
  const a = comentarioDaConta("Corre lá 🔥", "int/a");
  assert.ok(a.startsWith("Corre lá"));
  assert.ok(!a.includes("🔥 🔥"));
});

test("bio repetida ganha enfeite próprio e respeita o limite", () => {
  const contas = ["a", "b", "c", "d"];
  const r = variacoesPorConta(contas, { variarBio: true, bios: ["Bio única\r\nnome@gmail.com"] });
  const textos = r.map((x) => x.bio);
  assert.equal(textos[0], "Bio única\r\nnome@gmail.com");
  assert.equal(new Set(textos.map((t) => t.toLowerCase())).size, 4);
  assert.ok(textos.every((t) => t.length <= 150));
  assert.ok(r.slice(1).every((x) => x.bioRepetida && x.bioUnica));
});

test("auditoria aponta legenda e comentário repetidos e falta de variação", () => {
  const plano = [
    { conta: conta("1"), p: { legenda: "mesma legenda" }, primeiroComentario: "mesmo comentário", quando: "2026-12-10T09:00", variacao: "media" },
    { conta: conta("2"), p: { legenda: "mesma legenda" }, primeiroComentario: "mesmo comentário", quando: "2026-12-10T10:00", variacao: "media" },
  ];
  const a = auditarPlano(plano, { aparelho: "iphone" });
  assert.equal(a.ok, false);
  assert.ok(a.problemas.some((p) => p.tipo === "legenda" && p.nivel === "erro"));
  assert.ok(a.problemas.some((p) => p.tipo === "comentario" && p.nivel === "erro"));
  assert.equal(a.problemas.some((p) => p.tipo === "midia"), false);
});

test("auditoria aprova contas realmente separadas", () => {
  const plano = [
    { conta: conta("1"), p: { legenda: "primeira legenda" }, primeiroComentario: "oi 🔥", quando: "2026-12-10T09:00", variacao: "media" },
    { conta: conta("2"), p: { legenda: "segunda legenda" }, primeiroComentario: "oi 🎁", quando: "2026-12-10T10:00", variacao: "media" },
  ];
  const a = auditarPlano(plano, { aparelho: "iphone" });
  assert.equal(a.ok, true);
  assert.equal(a.resumo.legendas, 2);
  assert.equal(a.resumo.comentarios, 2);
  assert.equal(a.resumo.aparelhos, 2);
});

test("auditoria da campanha pega horário igual e mídia sem variação", () => {
  const mapa = new Map([
    ["int/c1", [{ legenda: "a", quando: "2026-12-10T09:00", tipo: "reel" }]],
    ["int/c2", [{ legenda: "b", quando: "2026-12-10T09:00", tipo: "reel" }]],
  ]);
  const a = auditarCampanha(mapa, ["int/c1", "int/c2"], { aparelho: "iphone", variacao: "nenhuma" });
  assert.ok(a.problemas.some((p) => p.tipo === "horario"));
  assert.ok(a.problemas.some((p) => p.tipo === "midia" && p.nivel === "erro"));
});

test("legenda igual em outra conta ganha enfeite próprio, sem tocar no original", () => {
  const mapa = new Map([
    ["int/a", [{ id: "p1", legenda: "meu link na bio" }]],
    ["int/b", [{ id: "p1", legenda: "meu link na bio" }]],
  ]);
  const r = separarLegendas(mapa, ["int/a", "int/b"]);
  assert.equal(r.get("int/a")[0].legenda, "meu link na bio");
  const b = r.get("int/b")[0].legenda;
  assert.notEqual(b, "meu link na bio");
  assert.ok(b.startsWith("meu link na bio"));
  assert.equal(mapa.get("int/b")[0].legenda, "meu link na bio", "o mapa de prévia não é alterado");
  assert.deepEqual(separarLegendas(mapa, ["int/a", "int/b"]).get("int/b")[0].legenda, b, "estável a cada envio");
});

test("o plano do maturador já sai com legendas diferentes entre contas", () => {
  const contas = [conta("1"), conta("2")];
  const perfis = [{ perfil: { usuario: "perfil" }, posts: [{ id: "p1", tipo: "foto", legenda: "mesma legenda", selecionado: true, midias: ["01.jpg"] }] }];
  const plano = montarPlano(perfis, contas, { 0: ["int/c1", "int/c2"] }, { modo: "rascunho", legendas: {}, aparelho: "iphone", comentarioAtivo: true, comentario: "PRESENTINHO NOS STORYS" });
  assert.equal(plano.length, 2);
  assert.notEqual(plano[0].p.legenda, plano[1].p.legenda);
  assert.equal(plano[0].primeiroComentario === plano[1].primeiroComentario, false);
  assert.notEqual(plano[0].metadados.aparelho, plano[1].metadados.aparelho);
});

test("legenda que já é diferente em cada conta fica intacta", () => {
  const mapa = new Map([
    ["int/a", [{ id: "p1", legenda: "texto da conta a" }]],
    ["int/b", [{ id: "p1", legenda: "texto da conta b" }]],
  ]);
  const r = separarLegendas(mapa, ["int/a", "int/b"]);
  assert.equal(r.get("int/a")[0].legenda, "texto da conta a");
  assert.equal(r.get("int/b")[0].legenda, "texto da conta b");
});

test("uma conta só não gera alarme", () => {
  const a = auditarPlano([{ conta: conta("1"), p: { legenda: "x" }, variacao: "media" }], { aparelho: "iphone" });
  assert.equal(a.ok, true);
  assert.equal(a.problemas.length, 0);
});
