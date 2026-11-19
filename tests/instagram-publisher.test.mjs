import test from "node:test";
import assert from "node:assert/strict";
import { InstagramPublisher, corpoContainer, urlPublica } from "../lib/instagram-publisher.mjs";

const ok = (dados) => ({ ok: true, json: async () => dados });
function falso(rotas) {
  const chamadas = [];
  const request = async (url, o = {}) => { const u = new URL(url), c = { rota: u.pathname.replace("/v25.0/", ""), metodo: o.method, corpo: o.body ? Object.fromEntries(new URLSearchParams(o.body)) : null, query: Object.fromEntries(u.searchParams) }; chamadas.push(c); const r = rotas(c); return r instanceof Error ? Promise.reject(r) : r; };
  return { request, chamadas };
}
const pub = (rotas, extra = {}) => { const f = falso(rotas); return { p: new InstagramPublisher({ request: f.request, dormir: async () => {}, intervaloMs: 0, ...extra }), ...f }; };

test("Reel: cria o contêiner, espera processar e publica; devolve o link", async () => {
  let consultas = 0;
  const { p, chamadas } = pub((c) => {
    if (c.rota.endsWith("/content_publishing_limit")) return ok({ data: [{ quota_usage: 2, config: { quota_total: 100 } }] });
    if (c.rota === "123/media") return ok({ id: "C1" });
    if (c.rota === "C1") return ok({ status_code: ++consultas < 3 ? "IN_PROGRESS" : "FINISHED" });
    if (c.rota === "123/media_publish") return ok({ id: "M1" });
    if (c.rota === "M1") return ok({ permalink: "https://www.instagram.com/reel/abc/" });
  });
  const r = await p.publicar({ token: "t", igUserId: "123", tipo: "reel", urls: "https://cdn.exemplo.com/v.mp4", legenda: "Oi" });
  assert.deepEqual({ ok: r.ok, id: r.id, permalink: r.permalink }, { ok: true, id: "M1", permalink: "https://www.instagram.com/reel/abc/" });
  const criar = chamadas.find((c) => c.rota === "123/media");
  assert.equal(criar.corpo.media_type, "REELS"); assert.equal(criar.corpo.video_url, "https://cdn.exemplo.com/v.mp4"); assert.equal(criar.corpo.caption, "Oi");
  assert.ok(consultas >= 3);
});

test("carrossel: cria os itens, junta em um contêiner e publica", async () => {
  let n = 0;
  const { p, chamadas } = pub((c) => {
    if (c.rota.endsWith("/content_publishing_limit")) return ok({ data: [] });
    if (c.rota === "123/media") return ok({ id: c.corpo.media_type === "CAROUSEL" ? "CAR" : "F" + ++n });
    if (c.rota.startsWith("F") || c.rota === "CAR") return ok({ status_code: "FINISHED" });
    if (c.rota === "123/media_publish") return ok({ id: "M2" });
    return ok({});
  });
  const r = await p.publicar({ token: "t", igUserId: "123", tipo: "carrossel", urls: ["https://x.com/a.jpg", "https://x.com/b.mp4"], legenda: "L" });
  assert.equal(r.id, "M2");
  const pai = chamadas.find((c) => c.corpo?.media_type === "CAROUSEL");
  assert.equal(pai.corpo.children, "F1,F2"); assert.equal(pai.corpo.caption, "L");
  assert.equal(chamadas.filter((c) => c.corpo?.is_carousel_item === "true").length, 2);
});

test("erros do Instagram viram mensagens claras (processamento, token vencido, limite)", async () => {
  const proc = pub((c) => c.rota.endsWith("/content_publishing_limit") ? ok({ data: [] }) : c.rota === "123/media" ? ok({ id: "C" }) : ok({ status_code: "ERROR", status: "formato" }));
  await assert.rejects(proc.p.publicar({ token: "t", igUserId: "123", tipo: "reel", urls: "https://x.com/v.mp4" }), (e) => e.code === "processamento");
  const venc = pub(() => ({ ok: false, json: async () => ({ error: { code: 190, message: "expired" } }) }));
  await assert.rejects(venc.p.publicar({ token: "t", igUserId: "123", tipo: "foto", urls: "https://x.com/a.jpg" }), (e) => e.code === "reconexao" && e.status === 401);
  const lim = pub((c) => c.rota.endsWith("/content_publishing_limit") ? ok({ data: [{ quota_usage: 100, config: { quota_total: 100 } }] }) : ok({}));
  await assert.rejects(lim.p.publicar({ token: "t", igUserId: "123", tipo: "foto", urls: "https://x.com/a.jpg" }), (e) => e.code === "limite");
});

test("valida tipo e endereço antes de falar com o Instagram", () => {
  assert.throws(() => urlPublica("http://x.com/a.mp4"), /https/); assert.throws(() => urlPublica("https://localhost/a.mp4"), /público/); assert.throws(() => urlPublica("nada"), /endereço/);
  assert.throws(() => corpoContainer({ tipo: "reel", url: "https://x.com/foto.jpg" }), /vídeo/); assert.throws(() => corpoContainer({ tipo: "foto", url: "https://x.com/v.mp4" }), /imagem/);
  assert.equal(corpoContainer({ tipo: "story", url: "https://x.com/v.mp4" }).media_type, "STORIES");
});