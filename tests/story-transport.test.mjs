import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import { webcrypto } from "node:crypto";

async function fixture({ username = "ana", failPublish = false, linkFromFeed = false } = {}) {
  const values = {}, calls = [], rules = [];
  const storage = { get: async key => key===null?{...values}:({ [key]: values[key] }), set: async data => Object.assign(values, data), remove:async key=>{delete values[key];} };
  const chrome = { runtime: { id: "extension-test" }, cookies: { get: async ({ name }) => ({ value: { sessionid: "123:test-only", ds_user_id: "123", csrftoken: "test-only" }[name] }) }, storage: { local: storage, session: storage }, declarativeNetRequest: { updateSessionRules: async data => rules.push(data) } };
  const json = data => ({ ok: true, status: 200, json: async () => data });
  async function fetcher(url, options) {
    if (url.startsWith("data:")) return { blob: async () => new Blob(["test-jpeg"], { type: "image/jpeg" }) };
    calls.push({ url, options });
    if (url.includes("current_user")) return json({ status: "ok", user: { pk: "123", username } });
    if (url.includes("validate_reel_url")) return json({ status: "ok", is_valid: true });
    if (url.includes("rupload_igphoto")) return json({ status: "ok", upload_id: JSON.parse(options.headers["X-Instagram-Rupload-Params"]).upload_id });
    if (url.includes("configure_to_story")) {
      if (failPublish) throw Error("connection lost after request");
      return json({ status: "ok", media: { id: "987_123", tap_models: linkFromFeed?[]:[{ type: "story_link", url: "https://example.com/offer" }] } });
    }
    if (url.includes("/info/")) return json({ status: "ok", items: [{ id: "987_123", story_link_stickers: linkFromFeed?[]:[{ story_link: { url: "https://example.com/offer" } }] }] });
    if (url.includes("/story/")) return json({status:"ok",reel:{items:[{id:"other_123",story_link_stickers:[{story_link:{url:"https://wrong.example"}}]},{id:"987_123",story_link_stickers:[{story_link:{url:"https://example.com/offer"}}]}]}});
    throw Error("Unexpected network request");
  }
  const ctx = { chrome, fetch: fetcher, crypto: webcrypto, URL, URLSearchParams, AbortSignal, Blob, btoa, console };
  vm.runInNewContext(await readFile(new URL("../extensao-story/story-transport.js", import.meta.url), "utf8"), ctx);
  return { transport: ctx.EstudioStoryTransport, values, calls, rules };
}
const draft = () => ({ draftId: "draft-1", expectedUsername: "ana", draft: { imageDataUrl: "data:image/jpeg;base64,dGVzdA==", link: "https://example.com/offer", buttonText: "Ver oferta", geometry: { x: .5, y: .7, width: .3, height: .07 } } });

test("preparação autentica conta, valida link e carrega imagem sem publicar", async () => {
  const f = await fixture(), result = await f.transport.prepare(11, draft());
  assert.equal(result.prepared, true); assert.equal(result.published, false);
  assert.equal(f.calls.length, 3); assert.ok(!f.calls.some(c => c.url.includes("configure_to_story")));
  assert.ok(f.calls.every(c => new URL(c.url).hostname === "i.instagram.com"));
  assert.ok(!JSON.stringify(f.values).includes("test-only"));
  assert.deepEqual(Array.from(f.rules[0].addRules[0].condition.initiatorDomains), ["extension-test"]);
});
test("mudança de conta bloqueia antes de carregar imagem", async () => {
  const f = await fixture({ username: "outra" }); await assert.rejects(f.transport.prepare(11, draft()), /conta conectada mudou/);
  assert.equal(f.calls.length, 1);
});
test("área clicável inválida ou link com credenciais não geram requests", async () => {
  const f = await fixture(); const d = draft(); d.draft.geometry.x = 0;
  await assert.rejects(f.transport.prepare(11, d), /inteiro dentro/);
  d.draft.geometry.x = .5; d.draft.link = "https://user:secret@example.com";
  await assert.rejects(f.transport.prepare(11, d), /HTTPS válido/); assert.equal(f.calls.length, 0);
});
test("publicação envia metadata clicável, confere leitura e impede repetição", async () => {
  const f = await fixture(); await f.transport.prepare(11, draft());
  const result = await f.transport.publish(11, draft()); assert.equal(result.published, true); assert.equal(result.linkVerified, true);
  const request = f.calls.find(c => c.url.includes("configure_to_story"));
  const data = JSON.parse(request.options.body.get("signed_body").slice("SIGNATURE.".length));
  const sticker = JSON.parse(data.tap_models)[0];
  assert.equal(sticker.type, "story_link"); assert.equal(sticker.url, draft().draft.link); assert.equal(sticker.link_title, "Ver oferta");
  await assert.rejects(f.transport.publish(11, draft()), /Prepare e confira/);
  assert.equal(f.calls.filter(c => c.url.includes("configure_to_story")).length, 1);
});
test("queda de conexão após envio fica incerta e não repete publicação", async () => {
  const f = await fixture({ failPublish: true }); await f.transport.prepare(11, draft());
  assert.equal((await f.transport.publish(11, draft())).uncertain, true);
  await assert.rejects(f.transport.publish(11, draft()), /Prepare e confira/);
  assert.equal(f.calls.filter(c => c.url.includes("configure_to_story")).length, 1);
});
test("duas solicitações simultâneas não duplicam o envio", async () => {
  const f = await fixture(); await f.transport.prepare(11, draft());
  const result = await Promise.allSettled([f.transport.publish(11, draft()), f.transport.publish(11, draft())]);
  assert.equal(result.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(f.calls.filter(c => c.url.includes("configure_to_story")).length, 1);
});
test("confere o link na lista de Stories pelo identificador exato da mídia",async()=>{
  const f=await fixture({linkFromFeed:true});await f.transport.prepare(11,draft());
  const result=await f.transport.publish(11,draft());assert.equal(result.linkVerified,true);
  assert.equal(f.calls.filter(c=>c.url.includes("/story/")).length,1);
});
test("imagem de agendamento é local, só sai de rascunho preparado e é removida ao consumir",async()=>{
  const f=await fixture();await f.transport.prepare(11,draft());
  const saved=await f.transport.getPrepared(11,"draft-1");assert.equal(saved.draft.imageDataUrl,draft().draft.imageDataUrl);
  await f.transport.markScheduled(11,"draft-1");await assert.rejects(f.transport.getPrepared(11,"draft-1"),/Prepare e confira/);
  assert.ok(!JSON.stringify(f.values).includes("data:image/jpeg"));
});
