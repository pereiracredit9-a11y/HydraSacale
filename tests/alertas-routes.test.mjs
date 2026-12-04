import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

test("rotas de alertas persistem preferências, protegem mutações e recusam webhook sem assinatura", async t => {
  const raiz = await fs.mkdtemp(path.join(os.tmpdir(), "alertas-rotas-"));
  process.env.ESTUDIO_PASTA = raiz; process.env.ESTUDIO_SEM_SUPABASE = "1";
  const { iniciar } = await import("../server.mjs");
  const { srv, porta } = await iniciar(0);
  t.after(async () => { srv.closeAllConnections(); await new Promise(r => srv.close(r)); await fs.rm(raiz, { recursive: true, force: true }); delete process.env.ESTUDIO_PASTA; delete process.env.ESTUDIO_SEM_SUPABASE; });
  const base = `http://127.0.0.1:${porta}`;
  const api = (rota, metodo = "GET", corpo) => fetch(base + "/api/" + rota, { method: metodo, headers: { "x-estudio": "1", "content-type": "application/json" }, body: corpo ? JSON.stringify(corpo) : undefined });
  let r = await api("notificacoes"); assert.equal(r.status, 200); let d = await r.json();
  assert.equal(d.preferencias.venda, false); assert.equal(d.preferencias.viral, true); assert.ok(d.publicKey); assert.ok(d.tipos.some(t => t.id === "resumo"));
  r = await api("notificacoes", "PATCH", { preferencias: { viral: false, lead: true } }); assert.equal(r.status, 200);
  d = await (await api("notificacoes")).json(); assert.equal(d.preferencias.viral, false); assert.equal(d.preferencias.lead, true);
  r = await api("notificacoes", "PATCH", { preferencias: { venda: true } }); assert.equal(r.status, 200);
  r = await fetch(base + "/api/notificacoes", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ preferencias: { viral: true } }) }); assert.equal(r.status, 403);
  r = await api("notificacoes/teste", "POST"); assert.equal(r.status, 409);
  r = await api("notificacoes/eventos", "POST"); assert.equal(r.status, 409);
  r = await api("notificacoes/conferir", "POST"); assert.equal(r.status, 200); const conferencia=await r.json(); assert.equal(conferencia.demo, true); assert.equal(conferencia.avisoEntrega, undefined);
  r = await api("notificacoes/desconhecida", "POST"); assert.equal(r.status, 404);
  // O endpoint de eventos ignora cookies e exige HMAC, mesmo sem o cabeçalho x-estudio.
  r = await fetch(base + "/api/zernio-webhook/00000000-0000-0000-0000-000000000000/account-a", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }); assert.equal(r.status, 401);
  r = await api("zernio-webhook/00000000-0000-0000-0000-000000000000/account-a"); assert.equal(r.status, 405);
  const html = await (await fetch(base + "/painel")).text(); assert.match(html, /css\/alertas.css/);
  assert.equal((await fetch(base + "/js/alertas-view.mjs")).status, 200);
});
