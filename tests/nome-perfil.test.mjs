import test from "node:test";
import assert from "node:assert/strict";
import { nomeDiferente, separarNome, sexoDoNome, MASCULINOS, FEMININOS } from "../public/js/nome-perfil.mjs";

test("separa primeiro nome e sobrenome, com ou sem espaço", () => {
  assert.deepEqual(separarNome("Kauan Indio"), { primeiro: "Kauan", resto: "Indio" });
  assert.deepEqual(separarNome("KauanIndio"), { primeiro: "Kauan", resto: "Indio" });
  assert.deepEqual(separarNome("kauanindio"), { primeiro: "kauan", resto: "indio" });
  assert.deepEqual(separarNome(""), { primeiro: "", resto: "" });
});

test("reconhece o sexo do nome", () => {
  assert.equal(sexoDoNome("Kauan"), "m");
  assert.equal(sexoDoNome("Charlotte"), "f");
  assert.equal(sexoDoNome("Janice"), "f");
  assert.equal(sexoDoNome("Maria"), "f");
  assert.equal(sexoDoNome("Pedro"), "m");
});

test("cada conta recebe um nome diferente, do mesmo sexo e com o mesmo sobrenome", () => {
  const usados = new Set(), nomes = [];
  for (let i = 0; i < 12; i++) nomes.push(nomeDiferente("Kauan Indio", "int/conta" + i, usados));
  assert.equal(new Set(nomes).size, 12);
  for (const n of nomes) { assert.match(n, / Indio$/); assert.ok(MASCULINOS.includes(n.split(" ")[0])); assert.notEqual(n, "Kauan Indio"); }
  const f = nomeDiferente("Charlotte Silva", "x", new Set());
  assert.ok(FEMININOS.includes(f.split(" ")[0]) && f.endsWith(" Silva") && !f.startsWith("Charlotte"));
});

test("sem nome de origem devolve vazio e, com a lista esgotada, ainda não repete", () => {
  assert.equal(nomeDiferente("", "a"), "");
  const usados = new Set(), nomes = new Set();
  for (let i = 0; i < 60; i++) nomes.add(nomeDiferente("Kauan Indio", "c" + i, usados));
  assert.equal(nomes.size, 60);
});
