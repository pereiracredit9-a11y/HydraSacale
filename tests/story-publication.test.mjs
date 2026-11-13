import test from "node:test";
import assert from "node:assert/strict";
import { vStoryLink } from "../public/js/story-link.mjs";

function tela({ aguardandoPublicacao = false, publicacaoIndefinida = false, publicado = false } = {}) {
  return vStoryLink({
    storyLink: {
      extensaoInstalada: true,
      arquivo: { name: "story.jpg" },
      link: "https://example.com/oferta",
      textoBotao: "Ver mais",
      corBotao: "#ffffff",
      tamanhoBotao: 100,
      midiaPreview: "data:image/jpeg;base64,AA==",
      tipoMidia: "image",
      aguardandoPublicacao,
      publicacaoIndefinida,
      publicado,
    },
    estado: {},
  }, (value) => String(value ?? ""), {});
}

test("não oferece publicar antes de preparar o rascunho no Instagram", () => {
  const html = tela();
  assert.doesNotMatch(html, /data-acao="storyPublicar"/);
});

test("exige um segundo clique explícito para publicar o rascunho", () => {
  const html = tela({ aguardandoPublicacao: true });
  assert.match(html, /data-acao="storyPublicar"[^>]*>Publicar agora/);
  assert.match(html, /id="stModoAgendar"/);
  assert.match(html, /Você confirma a publicação/);
});

test("bloqueia nova tentativa se o Instagram não confirmou o envio", () => {
  const html = tela({ publicacaoIndefinida: true });
  assert.match(html, /confira seu perfil antes de tentar novamente/i);
  assert.doesNotMatch(html, /data-acao="storyPublicar"/);
  assert.doesNotMatch(html, /data-acao="storyPreparar"/);
});

test("mostra confirmação de publicação apenas no estado confirmado", () => {
  const html = tela({ publicado: true });
  assert.match(html, /Publicado no Instagram/);
  assert.doesNotMatch(html, /data-acao="storyPublicar"/);
  assert.doesNotMatch(html, /data-acao="storyPreparar"/);
});
