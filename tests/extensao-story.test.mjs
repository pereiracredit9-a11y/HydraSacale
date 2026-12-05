import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const contexto = vm.createContext({ URL });
vm.runInContext(
  fs.readFileSync(new URL("../extensao-story/story-draft.js", import.meta.url), "utf8"),
  contexto,
);
const validar = contexto.EstudioStoryDraft.validar;

const valido = {
  mimeType: "image/jpeg",
  size: 2_000_000,
  width: 1080,
  height: 1920,
  link: "https://example.com/oferta",
  buttonText: "Ver oferta",
};

test("aceita rascunho JPEG 9:16 com destino HTTPS e texto curto", () => {
  const resultado = validar(valido);
  assert.equal(resultado.ok, true);
  assert.deepEqual(Array.from(resultado.errors), []);
});

test("rejeita destino que não usa HTTPS", () => {
  const resultado = validar({ ...valido, link: "http://example.com/oferta" });
  assert.equal(resultado.ok, false);
  assert.ok(Array.from(resultado.errors).includes("O link do sticker precisa começar com https://."));
});

test("rejeita mídia que não é JPEG ou passa de 10 MB", () => {
  const tipoInvalido = validar({ ...valido, mimeType: "image/png" });
  const tamanhoInvalido = validar({ ...valido, size: 10 * 1024 * 1024 + 1 });
  assert.equal(tipoInvalido.ok, false);
  assert.ok(Array.from(tipoInvalido.errors).includes("Selecione uma imagem JPEG ou vídeo MP4."));
  assert.equal(tamanhoInvalido.ok, false);
  assert.ok(Array.from(tamanhoInvalido.errors).includes("A imagem deve ter no máximo 10 MB."));
});

test("rejeita proporção diferente de 9:16", () => {
  const resultado = validar({ ...valido, width: 1080, height: 1080 });
  assert.equal(resultado.ok, false);
  assert.ok(Array.from(resultado.errors).includes("A mídia precisa estar na proporção 9:16."));
});

test("aceita vídeo MP4 vertical curto e limita tamanho e duração",()=>{
  const video={...valido,mimeType:'video/mp4',size:20*1024*1024,duration:30};
  assert.equal(validar(video).ok,true);
  assert.ok(Array.from(validar({...video,size:31*1024*1024}).errors).some(x=>x.includes('30 MB')));
  assert.ok(Array.from(validar({...video,duration:61}).errors).some(x=>x.includes('60 segundos')));
});

test("rejeita sticker sem texto ou com texto acima de 30 caracteres", () => {
  const vazio = validar({ ...valido, buttonText: "   " });
  const longo = validar({ ...valido, buttonText: "x".repeat(31) });
  assert.equal(vazio.ok, false);
  assert.ok(Array.from(vazio.errors).includes("Informe o texto do sticker."));
  assert.equal(longo.ok, false);
  assert.ok(Array.from(longo.errors).includes("O texto do sticker deve ter até 30 caracteres."));
});
