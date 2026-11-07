import test from "node:test";
import assert from "node:assert/strict";
import { MetaGraph, MetaStoryError } from "../lib/meta.mjs";

function clienteFake(respostas = []) {
  const chamadas = [];
  const request = async (url, options) => {
    chamadas.push({ url, options });
    return respostas.shift() || { ok: true, json: async () => ({ id: "resultado" }) };
  };
  return { request, chamadas };
}

const base = {
  instagramId: "17841400000000000",
  pageAccessToken: "token-teste",
  imageUrl: "https://cdn.example.com/story.jpg",
  width: 1080,
  height: 1920,
};

test("cria container de Story de imagem e publica usando creation_id", async () => {
  const fake = clienteFake([
    { ok: true, json: async () => ({ id: "creation-123" }) },
    { ok: true, json: async () => ({ id: "story-456" }) },
  ]);
  const meta = new MetaGraph({ appId: "app", appSecret: "secret", request: fake.request });

  const resultado = await meta.publicarStory(base);

  assert.deepEqual(resultado, { creationId: "creation-123", mediaId: "story-456" });
  assert.equal(fake.chamadas.length, 2);
  assert.match(fake.chamadas[0].url, /graph\.facebook\.com\/v25\.0\/17841400000000000\/media$/);
  assert.equal(fake.chamadas[0].options.method, "POST");
  assert.match(fake.chamadas[0].options.body, /media_type=STORIES/);
  assert.match(fake.chamadas[0].options.body, /image_url=https%3A%2F%2Fcdn\.example\.com%2Fstory\.jpg/);
  assert.match(fake.chamadas[1].url, /\/17841400000000000\/media_publish$/);
  assert.match(fake.chamadas[1].options.body, /creation_id=creation-123/);
});

test("rejeita imagem que não é JPEG", async () => {
  const meta = new MetaGraph({ appId: "app", appSecret: "secret", request: async () => ({}) });
  await assert.rejects(() => meta.publicarStory({ ...base, imageUrl: "https://cdn.example.com/story.png" }), (error) => {
    assert.ok(error instanceof MetaStoryError);
    assert.equal(error.code, "INVALID_FORMAT");
    return true;
  });
});

test("rejeita mídia fora da proporção 9:16", async () => {
  const meta = new MetaGraph({ appId: "app", appSecret: "secret", request: async () => ({}) });
  await assert.rejects(() => meta.publicarStory({ ...base, width: 1080, height: 1080 }), /proporção 9:16/);
});

test("converte erro da Meta em mensagem de publicação do Story", async () => {
  const fake = clienteFake([{ ok: false, status: 400, json: async () => ({ error: { message: "Invalid image format" } }) }]);
  const meta = new MetaGraph({ appId: "app", appSecret: "secret", request: fake.request });
  await assert.rejects(() => meta.publicarStory(base), /Meta recusou a criação do Story/);
});
