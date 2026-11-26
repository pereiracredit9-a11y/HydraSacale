import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { HydraStore } from "../lib/hydra-store.mjs";
const novo = async () => new HydraStore({ cloud: false, base: { dados: await mkdtemp(path.join(os.tmpdir(), "hydra-")) } });

test("saldo começa em zero e crédito da mesma origem conta uma vez", async () => {
  const s = await novo();
  assert.equal(await s.saldo("u1"), 0);
  assert.equal(await s.creditar("u1", 500, "recarga:1"), true);
  assert.equal(await s.creditar("u1", 500, "recarga:1"), false);
  assert.equal(await s.saldo("u1"), 500);
  assert.equal(await s.saldo("u2"), 0);
});
test("débito sem saldo é recusado com 402 e dois cliques gastam uma vez", async () => {
  const s = await novo();
  await assert.rejects(s.debitar("u1", 150, "compra:0"), (e) => e.status === 402 && e.message === "Saldo insuficiente.");
  await s.creditar("u1", 150, "recarga:1");
  const r = await Promise.allSettled([s.debitar("u1", 150, "compra:a"), s.debitar("u1", 150, "compra:b")]);
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(await s.saldo("u1"), 0);
});
test("recargas, pedidos e configuração são guardados e filtrados por dono", async () => {
  const s = await novo();
  await s.salvarRecarga({ id: "r1", usuario_id: "u1", status: "aguardando" });
  await s.salvarRecarga({ id: "r2", usuario_id: "u1", status: "paga" });
  await s.salvarRecarga({ id: "r1", usuario_id: "u1", status: "aguardando", codigo: "pix" });
  assert.equal((await s.recarga("r1")).codigo, "pix");
  assert.deepEqual((await s.recargasPendentes("u1")).map((r) => r.id), ["r1"]);
  await s.salvarPedido({ id: "p1", usuario_id: "u1", fornecedor_id: "f1", criado_em: "2026-01-01" });
  await s.salvarPedido({ id: "p2", usuario_id: "u2", fornecedor_id: "f2", criado_em: "2026-01-02" });
  assert.equal((await s.pedidoFornecedor("f2")).id, "p2");
  assert.deepEqual((await s.pedidos("u1")).map((p) => p.id), ["p1"]);
  assert.equal(await s.config(), null);
  await s.salvarConfig({ usuario_id: "adm", integracao_id: "i1" });
  assert.equal((await s.config()).integracao_id, "i1");
});
