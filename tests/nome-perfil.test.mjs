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

import { organizarBios, variacoesPorConta } from "../public/js/nome-perfil.mjs";

test("listas prontas têm pelo menos 50 nomes de cada sexo, sem repetidos", () => {
  for (const l of [MASCULINOS, FEMININOS]) { assert.ok(l.length >= 50); assert.equal(new Set(l.map((x) => x.toLowerCase())).size, l.length); }
  for (const n of ["Jorge", "Felipe", "Mateus", "Marcos", "Fernando", "Jonas"]) assert.ok(MASCULINOS.includes(n));
});

test("Jorge Silva vira outros nomes com o mesmo sobrenome", () => {
  const usados = new Set();
  for (let i = 0; i < 10; i++) { const n = nomeDiferente("Jorge Silva", "c" + i, usados); assert.match(n, /^\S+ Silva$/); assert.ok(!n.startsWith("Jorge")); }
});

test("organiza bios separadas por linha em branco (bio de várias linhas fica junta)", () => {
  const t = "Bio um\nsegunda linha\n\n\nBio dois\n\nBio três";
  assert.deepEqual(organizarBios(t), ["Bio um\nsegunda linha", "Bio dois", "Bio três"]);
});

test("organiza bios separadas por --- e tira numeração", () => {
  assert.deepEqual(organizarBios("1. Primeira\n---\n2) Segunda\n===\nBio 3: Terceira"), ["Primeira", "Segunda", "Terceira"]);
});

test("organiza bios numeradas sem linha em branco", () => {
  assert.deepEqual(organizarBios("1. Primeira\ncontinua\n2. Segunda\n3. Terceira"), ["Primeira\ncontinua", "Segunda", "Terceira"]);
});

test("uma bio por linha, sem repetidas nem vazias, com CRLF e aspas", () => {
  assert.deepEqual(organizarBios("\"Ana\"\r\nBeto\r\nana\r\nCarla\r\n"), ["Ana", "Beto", "Carla"]);
  assert.deepEqual(organizarBios(""), []);
});

test("variacoesPorConta distribui nome e bio na ordem e nunca repete a bio", () => {
  const v = variacoesPorConta(["a", "b", "c"], { nome: "Jorge Silva", bio: "orig", variarNome: true, variarBio: true, bios: ["x", "y"] });
  assert.equal(v[0].bio, "x");
  assert.equal(v[1].bio, "y");
  assert.ok(v[2].bio.includes("x") && v[2].bio !== "x", "a bio repetida ganha um enfeite próprio");
  assert.equal(v[2].bioRepetida, true);
  assert.equal(v[2].bioUnica, true);
  assert.deepEqual(v.map((x) => x.bioNumero), [1, 2, 1]);
  assert.equal(new Set(v.map((x) => x.bio)).size, 3);
  assert.equal(new Set(v.map((x) => x.nome)).size, 3);
  assert.deepEqual(variacoesPorConta(["a", "b", "c"], { nome: "Jorge Silva", bio: "orig", variarNome: true, variarBio: true, bios: ["x", "y"] }), v);
  const sem = variacoesPorConta(["a"], { nome: "Jorge Silva", bio: "orig" });
  assert.deepEqual(sem[0], { conta: "a", nome: "Jorge Silva", bio: "orig", bioNumero: 0, bioRepetida: false, bioUnica: true });
});
