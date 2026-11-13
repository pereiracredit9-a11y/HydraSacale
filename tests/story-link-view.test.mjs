import test from "node:test";
import assert from "node:assert/strict";
import { vStoryLink, podePrepararStory } from "../public/js/story-link.mjs";

function tela({ extensaoInstalada = false, arquivo = null, link = "" } = {}) {
  return vStoryLink({
    storyLink: {
      extensaoInstalada,
      arquivo,
      link,
      textoBotao: "Ver mais",
      corBotao: "#ffffff",
      tamanhoBotao: 100,
      midiaPreview: "",
      tipoMidia: "image",
    },
    estado: {},
  }, (value) => String(value ?? ""), {});
}

test("não promete agendamento enquanto a fila real não existe", () => {
  const html = tela();
  assert.match(html, /Preparar no Instagram/);
  assert.match(html, /href="https:\/\/www\.instagram\.com\/"[^>]*>Abrir Instagram/);
  assert.doesNotMatch(html, /Agende um story|Na hora marcada|Agendados por aqui/);
});

test("só habilita a preparação quando extensão, mídia e link estão disponíveis", () => {
  const html = tela({ extensaoInstalada: true, arquivo: { name: "story.jpg" }, link: "https://example.com" });
  assert.match(html, /data-acao="storyPreparar"(?![^>]*disabled)/);
});

test("mantém a preparação desabilitada sem extensão ou campos obrigatórios", () => {
  const semExtensao = tela({ arquivo: { name: "story.jpg" }, link: "https://example.com" });
  const semArquivo = tela({ extensaoInstalada: true, link: "https://example.com" });
  const semLink = tela({ extensaoInstalada: true, arquivo: { name: "story.jpg" } });
  assert.match(semExtensao, /data-acao="storyPreparar"[^>]*disabled/);
  assert.match(semArquivo, /data-acao="storyPreparar"[^>]*disabled/);
  assert.match(semLink, /data-acao="storyPreparar"[^>]*disabled/);
});

test("estado legado exige atualizar Companion e mantém exportação sem fingir publicação",()=>{
 const d={extensaoInstalada:true,arquivo:{name:"foto.jpg"},link:"https://example.com",textoBotao:"Ver mais",editorIndisponivel:true};
 assert.equal(podePrepararStory(d),false);
 const html=vStoryLink({storyLink:d,estado:{}},String,{});
 assert.match(html,/storyBaixarOriginal/);assert.match(html,/storyCopiarLink/);assert.match(html,/Atualize o Companion/);
 assert.doesNotMatch(html,/Concluir Story no aplicativo|No celular:/);
 assert.doesNotMatch(html,/data-acao="storyPublicar"/);
});
