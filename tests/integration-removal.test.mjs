import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { IntegrationManager } from "../lib/integration-manager.mjs";
import { Estudio } from "../lib/estudio.mjs";
import { pastas } from "../lib/util.mjs";
import { vIntegracoes, vConfirmarRemocaoIntegracao } from "../public/js/integrations-view.mjs";

const esc = s => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
async function local(t) {
  const raiz = await fs.mkdtemp(path.join(os.tmpdir(), "estudio-remocao-"));
  t.after(() => fs.rm(raiz, { recursive: true, force: true }));
  const manager = new IntegrationManager(pastas(raiz), { env: {}, makeClient: () => ({
    contas: async () => [{ _id: "conta", platform: "instagram", username: "fixture" }], perfis: async () => [],
  }) });
  return { manager, principal: new Estudio(pastas(raiz)) };
}

test("remover integração local apaga chave e pasta privada, preserva outras contas e impede novo acesso", async t => {
  const { manager } = await local(t);
  const a = await manager.criar("dono-a", { nome: "Apagar", token: "fixture-chave-privada-111111" });
  const b = await manager.criar("dono-a", { nome: "Preservar", token: "fixture-chave-privada-222222" });
  const ctxA = await manager.contexto("dono-a", a.id, "conta");
  const ctxB = await manager.contexto("dono-a", b.id, "conta");
  await assert.rejects(manager.remover("outro-dono", a.id), e => e.status === 404);
  await assert.rejects(manager.remover("dono-a", "../fora"), e => e.status === 400);
  assert.deepEqual(await manager.remover("dono-a", a.id), { ok: true, id: a.id });
  assert.deepEqual((await manager.listar("dono-a")).map(i => i.id), [b.id]);
  await assert.rejects(fs.access(ctxA.raiz), e => e.code === "ENOENT");
  await fs.access(ctxB.raiz);
  assert.ok(![...manager.instancias.keys()].some(k => k.includes(a.id)));
  await assert.rejects(manager.contexto("dono-a", a.id, "conta"), e => e.status === 404);
  await assert.rejects(manager.remover("dono-a", a.id), e => e.status === 404);
});

test("apagar a última integração legada não a recria ao listar ou reiniciar", async t => {
  const { manager, principal } = await local(t);
  const token = "fixture-chave-legada-111111";
  await principal.gravarConfig({ chave: token, contas: [{ _id: "conta", platform: "instagram", username: "fixture" }] });
  const [integracao] = await manager.listar("dono", principal);
  await manager.contexto("dono", integracao.id, "conta", principal);
  await manager.remover("dono", integracao.id, principal);
  assert.ok(!(await principal.config()).chave);
  assert.deepEqual(await manager.listar("dono", principal), []);
  const reiniciado = new IntegrationManager(principal.p, { env: {} });
  assert.deepEqual(await reiniciado.listar("dono", principal), []);
});

test("remoção na nuvem filtra por dono e ID e elimina apenas os contextos vinculados", async () => {
  const a = randomUUID(), b = randomUUID();
  const rows = [{ id: a, usuario_id: "dono-a" }, { id: b, usuario_id: "dono-b" }];
  let contextos = [{ integracao_id: a }, { integracao_id: b }];
  const exclusoes = [];
  const db = { from(tabela) {
    assert.equal(tabela, "estudio_integracoes");
    const filtros = []; let excluir = false;
    const q = { select() { return q; }, order() { return q; }, delete() { excluir = true; return q; },
      eq(k, v) { filtros.push([k, v]); return q; },
      then(resolve, reject) {
        const encontrados = rows.filter(r => filtros.every(([k, v]) => r[k] === v));
        if (excluir) {
          exclusoes.push(filtros);
          for (const r of encontrados) rows.splice(rows.indexOf(r), 1);
          contextos = contextos.filter(c => !encontrados.some(r => r.id === c.integracao_id));
        }
        return Promise.resolve({ data: encontrados, error: null }).then(resolve, reject);
      },
    }; return q;
  } };
  const manager = new IntegrationManager({ dados: "." }, { env: { VERCEL: "1" }, client: db });
  await assert.rejects(manager.remover("dono-b", a), e => e.status === 404);
  assert.equal(exclusoes.length, 0);
  await manager.remover("dono-a", a);
  assert.deepEqual(exclusoes[0], [["id", a], ["usuario_id", "dono-a"]]);
  assert.deepEqual(rows, [{ id: b, usuario_id: "dono-b" }]);
  assert.deepEqual(contextos, [{ integracao_id: b }]);
});

test("cartão oferece remoção por integração e confirmação mostra escopo sem expor token", () => {
  const integracao = { id: randomUUID(), nome: '<Cliente "A">', chave: "sk_abc…1234", contas: [] };
  const html = vIntegracoes({ integracoes: [integracao] }, esc);
  assert.match(html, /data-acao="removerIntegracao"/);
  assert.ok(html.includes(`data-integracao="${integracao.id}"`));
  const confirmacao = vConfirmarRemocaoIntegracao(integracao, esc);
  assert.match(confirmacao, /Cancelar/);
  assert.match(confirmacao, /Remover integração e chave/);
  assert.match(confirmacao, /Publicações e mensagens no Instagram permanecem/);
  assert.ok(confirmacao.includes("&lt;Cliente &quot;A&quot;>"));
  assert.doesNotMatch(confirmacao, /<Cliente/);
});

test("DELETE HTTP remove a integração salva e exige origem válida", async t => {
  const { manager, principal } = await local(t);
  process.env.ESTUDIO_PASTA = principal.p.base;
  process.env.ESTUDIO_SEM_SUPABASE = "1";
  process.env.VERCEL = "0";
  const { iniciar } = await import("../server.mjs");
  const { srv, porta } = await iniciar(0);
  t.after(() => new Promise(resolve => srv.close(resolve)));
  const integracao = await manager.criar("local", { nome: "HTTP fixture", token: "fixture-chave-http-111111" });
  const url = `http://127.0.0.1:${porta}/api/integracoes`;
  const corpo = JSON.stringify({ id: integracao.id });
  const bloqueado = await fetch(url, { method: "DELETE", headers: { "Content-Type": "application/json", Origin: "https://outro.example" }, body: corpo });
  assert.equal(bloqueado.status, 403);
  process.env.VERCEL = "1";
  try {
    const semSessao = await fetch(url, { method: "DELETE", headers: { "x-estudio": "1", "Content-Type": "application/json" }, body: corpo });
    assert.equal(semSessao.status, 401);
  } finally { process.env.VERCEL = "0"; }
  const r = await fetch(url, { method: "DELETE", headers: { "x-estudio": "1", "Content-Type": "application/json" }, body: corpo });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).ok, true);
  assert.deepEqual(await manager.listar("local"), []);
});
