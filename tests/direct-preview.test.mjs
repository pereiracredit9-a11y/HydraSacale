import test from "node:test";
import assert from "node:assert/strict";
import { montarVariacoes, textoPreview, passosPreviewDirect } from "../public/js/direct-preview.mjs";

test("gera três variações da mensagem base sem incluir link", () => {
  const r = montarVariacoes({ palavra: "QUERO", mensagem: "Aqui está o material", link: "https://exemplo.com" });
  assert.equal(r.length, 3);
  assert.ok(r.every((x) => x.mensagem.includes("material")));
  assert.ok(r.every((x) => !x.mensagem.includes("https://exemplo.com")));
});

test("prévia mantém URL fora do balão quando há botão", () => {
  const r = textoPreview({ mensagem: "Aqui está", link: "https://exemplo.com", textoBotao: "Abrir" });
  assert.equal(r, "Aqui está");
  assert.ok(!r.includes("https://"));
});

test("gate usa mensagem e botão configurados separadamente da entrega", () => {
  const passos = passosPreviewDirect({ exigirSeguir: true, mensagemSeguir: "Siga o perfil para liberar o material.", textoBotaoSeguir: "Seguir perfil", mensagem: "Valeu por seguir! Aqui está o material.", textoBotao: "Abrir", link: "https://exemplo.com" });
  assert.deepEqual(passos.map((p) => p.tipo), ["mensagem-seguir", "confirmacao-seguir", "resposta-final"]);
  assert.equal(passos[0].mensagem, "Siga o perfil para liberar o material.");
  assert.equal(passos[0].botao.texto, "Seguir perfil");
  assert.equal(passos[2].mensagem, "Valeu por seguir! Aqui está o material.");
  assert.equal(passos[2].botao.texto, "Abrir");
  assert.equal(passos[2].botao.url, "https://exemplo.com");
});

test("sem gate, Direct mostra só a resposta final", () => {
  const passos = passosPreviewDirect({ exigirSeguir: false, mensagem: "Olá" });
  assert.deepEqual(passos.map((p) => p.tipo), ["resposta-final"]);
});
