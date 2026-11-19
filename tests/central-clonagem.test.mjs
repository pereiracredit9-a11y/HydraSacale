import test from "node:test";
import assert from "node:assert/strict";
import { novoProgressoClonagem, atualizarProgressoClonagem, iniciarContas, vProgressoClonagem, estimativa } from "../public/js/profile-clone-progress.mjs";

const conta = (c) => ({ conta: { integracao: "i", conta: c, usuario: c } });
test("central da clonagem: etapa 1 (foto e bio) por conta, depois etapa 2 (posts)", () => {
  const p = novoProgressoClonagem(4); p.inicio = 0;
  iniciarContas(p, [conta("mae"), conta("mae"), conta("f1"), conta("f1")], true);
  assert.equal(p.fase, "identidade"); assert.equal(p.contas["i/mae"].identidade, "pendente"); assert.equal(p.contas["i/mae"].total, 2);
  atualizarProgressoClonagem(p, { destino: "i/mae", conta: "mae", identidade: "ativa", etapa: "Trocando de conta" });
  atualizarProgressoClonagem(p, { destino: "i/mae", conta: "mae", identidade: "ok", mensagem: "Foto e bio aplicadas." });
  atualizarProgressoClonagem(p, { destino: "i/f1", conta: "f1", identidade: "erro", mensagem: "conta não aparece" });
  assert.equal(p.contas["i/mae"].identidade, "ok"); assert.equal(p.contas["i/f1"].identidade, "erro");
  atualizarProgressoClonagem(p, { fase: "posts", etapa: "Etapa 2" });
  for (const [c, id] of [["mae", "a"], ["mae", "b"], ["f1", "a"]]) atualizarProgressoClonagem(p, { destino: "i/" + c, conta: c, chave: "i/" + c + "/o/post", postId: id, resultado: "enviado" });
  atualizarProgressoClonagem(p, { destino: "i/f1", conta: "f1", chave: "i/f1/o/post", postId: "b", resultado: "erro", mensagem: "falhou" });
  atualizarProgressoClonagem(p, { destino: "i/f1", conta: "f1", chave: "i/f1/o/post", postId: "b", resultado: "erro" }); // repetido não conta duas vezes
  assert.equal(p.enviados, 3); assert.equal(p.falhas, 1); assert.equal(p.concluidos, 4);
  assert.equal(p.contas["i/mae"].fim, true); assert.equal(p.contas["i/f1"].falhas, 1);
  const html = vProgressoClonagem(p, 120_000);
  assert.match(html, /CENTRAL DA CLONAGEM/); assert.match(html, /@mae/); assert.match(html, /Aplicadas/); assert.match(html, /Falhou/); assert.match(html, /2\/2 posts/); assert.match(html, /Etapa 2 de 2/);
});

test("estimativa só aparece depois de alguns posts e com a etapa de posts em andamento", () => {
  const p = novoProgressoClonagem(10); p.inicio = 0; p.fase = "posts";
  assert.equal(estimativa(p, 60_000).restante, null);
  p.concluidos = 5; assert.equal(Math.round(estimativa(p, 50_000).restante), 50);
  p.fase = "identidade"; assert.equal(estimativa(p, 50_000).restante, null);
});