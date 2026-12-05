// Conta do Instagram desconectada: o aviso diz o @ e o que fazer, sem falar em Zernio.
import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import { mensagemSemContaAtiva, painelContas } from "../lib/dashboard.mjs";

const oficial = { id: "i1", provider: "instagram", contas: [{ id: "178", usuario: "valdir_pty", rede: "instagram", ativa: false }] };

test("API oficial desconectada: diz qual conta reconectar e não cita Zernio", () => {
  const m = mensagemSemContaAtiva(oficial, "178");
  assert.match(m, /@valdir_pty/);
  assert.match(m, /Reconecte/);
  assert.doesNotMatch(m, /Zernio/);
});

test("integração Zernio sem conta ativa continua falando em Zernio, com o @; sem integração a mensagem é neutra", () => {
  assert.match(mensagemSemContaAtiva({ id: "z", contas: [{ id: "a", usuario: "ana", ativa: false }] }, "a"), /@ana[\s\S]*Zernio/);
  assert.doesNotMatch(mensagemSemContaAtiva(undefined, ""), /Zernio|@/);
});

test("o painel recebe o @ também das contas desconectadas, sem colocá-las na lista de contas", async () => {
  const manager = { listar: async () => [{ id: "i1", nome: "Instagram", contas: [{ id: "1", usuario: "ativa", rede: "instagram", ativa: true }, { id: "178", usuario: "valdir_pty", rede: "instagram", ativa: false }] }] };
  const r = await painelContas(manager, "dono");
  assert.deepEqual(r.contas.map((c) => c.usuario), ["ativa"]);
  assert.deepEqual(r.inativas, [{ integracao: "i1", conta: "178", usuario: "valdir_pty" }]);
});

test("ligado na rota, no servidor e na tela", async () => {
  const ler = (p) => fs.readFile(new URL(p, import.meta.url), "utf8");
  const s = await ler("../server.mjs");
  assert.match(s, /mensagemSemContaAtiva\(atual/);
  assert.match(s, /painelContas\(integracoes/);
  const d = await ler("../public/js/dashboard.mjs");
  assert.match(d, /estado\.inativas/);
  assert.match(d, /vLimitesDiarios\(c,estado\.limitesDiarios\?\.\[c\.id\],todasContas\(\)/);
});
