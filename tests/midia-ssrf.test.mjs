// /midia/<id>/<arquivo> com mídia remota: o servidor busca a URL guardada no post e devolve o corpo.
// Essa URL vem do usuário (novo-post-remoto aceita qualquer https), então o proxy não pode alcançar
// rede interna, nem direto nem por redirecionamento, e não pode servir HTML no domínio do Estúdio.
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { transmitirMidia } from "../lib/stream-midia.mjs";

const fetchReal = globalThis.fetch;
const PUBLICO = async () => ["93.184.216.34"];
const respostaFalsa = () => ({ writeHead() {}, write() { return true; }, end() {}, on() {}, once() {}, emit() {} });
function comFetchFalso(t, impl) {
  const chamadas = [];
  globalThis.fetch = async (url, init) => { chamadas.push({ url: String(url), init }); return impl(String(url), init); };
  t.after(() => { globalThis.fetch = fetchReal; });
  return chamadas;
}

test("mídia remota apontando para rede interna é recusada sem nenhuma busca", async (t) => {
  const chamadas = comFetchFalso(t, () => new Response("segredo-interno", { status: 200, headers: { "content-type": "text/plain" } }));
  const resolver = async (h) => (h === "interno.exemplo.com" ? ["10.0.0.5"] : ["93.184.216.34"]);
  for (const url of ["https://127.0.0.1/x.jpg", "https://localhost/x.jpg", "https://[::1]/x.jpg", "https://169.254.169.254/latest/meta-data/", "https://interno.exemplo.com/x.jpg", "http://cdn.exemplo.com/x.jpg", "https://usuario:senha@cdn.exemplo.com/x.jpg"]) {
    await assert.rejects(transmitirMidia({ headers: {} }, respostaFalsa(), url, { resolver }), (e) => e.status === 400, url);
  }
  assert.equal(chamadas.length, 0);
});

test("redirecionamento para endereço interno é barrado e nunca é seguido automaticamente", async (t) => {
  const chamadas = comFetchFalso(t, (url) => url.startsWith("https://cdn.exemplo.com/")
    ? new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest/meta-data/" } })
    : new Response("segredo-interno", { status: 200 }));
  await assert.rejects(transmitirMidia({ headers: {} }, respostaFalsa(), "https://cdn.exemplo.com/foto.jpg", { resolver: PUBLICO }), (e) => e.status === 400);
  assert.equal(chamadas.length, 1);
  assert.equal(chamadas[0].init.redirect, "manual");
});

test("redirecionamento público é seguido e conteúdo que não é mídia sai como download com nosniff", async (t) => {
  comFetchFalso(t, (url) => url === "https://cdn.exemplo.com/a.jpg"
    ? new Response(null, { status: 302, headers: { location: "https://cdn2.exemplo.com/b.jpg" } })
    : new Response("<script>alert(1)</script>", { status: 200, headers: { "content-type": "text/html" } }));
  const srv = http.createServer((req, res) => transmitirMidia(req, res, "https://cdn.exemplo.com/a.jpg", { resolver: PUBLICO }).catch(() => { res.writeHead(500); res.end(); }));
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  t.after(() => srv.close());
  const r = await fetchReal(`http://127.0.0.1:${srv.address().port}/`);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-type"), "application/octet-stream");
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.equal(r.headers.get("cache-control"), "private, no-store");
});

test("áudio de direct (mpeg, mp4, aac, ogg, wav, webm, x-m4a) mantém o tipo; HTML, SVG e JSON continuam bloqueados", async (t) => {
  const casos = { "audio/mpeg": "audio/mpeg", "audio/mp4": "audio/mp4", "audio/aac": "audio/aac", "audio/ogg; codecs=opus": "audio/ogg; codecs=opus", "audio/wav": "audio/wav", "audio/webm": "audio/webm", "audio/x-m4a": "audio/x-m4a",
    "text/html": "application/octet-stream", "image/svg+xml": "application/octet-stream", "application/json": "application/octet-stream", "audio/x-evil+xml": "application/octet-stream", "text/html; audio/mpeg": "application/octet-stream" };
  let tipoAtual;
  comFetchFalso(t, () => new Response("x", { status: 200, headers: { "content-type": tipoAtual } }));
  const srv = http.createServer((req, res) => transmitirMidia(req, res, "https://cdn.exemplo.com/a", { resolver: PUBLICO }).catch(() => { res.writeHead(500); res.end(); }));
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  t.after(() => srv.close());
  for (const [entrada, esperado] of Object.entries(casos)) {
    tipoAtual = entrada;
    const r = await fetchReal(`http://127.0.0.1:${srv.address().port}/`); await r.arrayBuffer();
    assert.equal(r.headers.get("content-type"), esperado, entrada);
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  }
});
