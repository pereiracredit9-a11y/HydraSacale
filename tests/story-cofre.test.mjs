import test from "node:test";
import assert from "node:assert/strict";
import { vStoryLink, contaNoCofre, usuarioDoStory } from "../public/js/story-link.mjs";

test("encontra a conta no cofre sem diferenciar @ e maiúsculas", () => {
  const d = { cofre: [{ usuario: "Conta.Cofre", temLink: true }] };
  assert.equal(contaNoCofre(d, "@conta.cofre")?.usuario, "Conta.Cofre");
  assert.equal(contaNoCofre(d, "outra"), null);
  assert.equal(contaNoCofre({}, "conta.cofre"), null);
  assert.equal(contaNoCofre(d, ""), null);
});

test("a conta escolhida para o Story vence a aba e a conta do painel", () => {
  const d = { contaAlvo: "do.cofre", instagramTabId: 7, diagnostico: { abas: [{ id: 7, username: "aba" }] } };
  assert.equal(usuarioDoStory(d, "painel"), "do.cofre");
});

test("tela mostra a conta do cofre como pronta, sem exigir aba do Instagram", () => {
  const d = {
    extensaoInstalada: true,
    arquivo: { name: "story.jpg" },
    link: "https://example.com",
    textoBotao: "Ver mais",
    corBotao: "#ffffff",
    tipoMidia: "image",
    contaAlvo: "conta.cofre",
    cofre: [{ usuario: "conta.cofre", temLink: true, selecionada: true }],
  };
  const html = vStoryLink({ storyLink: d, estado: {} }, (v) => String(v ?? ""), {});
  assert.match(html, /Cofre · sem aba/);
  assert.match(html, /publica sem aba do Instagram aberta/);
  assert.match(html, /@conta\.cofre · cofre/);
  assert.match(html, /data-acao="storyPreparar"(?![^>]*disabled)/);
});

test("conta fora do cofre continua pedindo a verificação da aba", () => {
  const d = {
    extensaoInstalada: true,
    arquivo: { name: "story.jpg" },
    link: "https://example.com",
    textoBotao: "Ver mais",
    corBotao: "#ffffff",
    tipoMidia: "image",
    contaAlvo: "sem.cofre",
    cofre: [{ usuario: "outra.conta" }],
  };
  const html = vStoryLink({ storyLink: d, estado: {} }, (v) => String(v ?? ""), {});
  assert.doesNotMatch(html, /Cofre · sem aba/);
  assert.match(html, /Verificar conta/);
});
