import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {BioGrowth} from "../lib/bio-growth.mjs";

const agora = Date.now();
const iso = (ms) => new Date(agora - ms).toISOString();

async function base() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "trx-"));
  await fs.writeFile(path.join(dir, "bio-clientes.json"), JSON.stringify({leads: [], eventos: []}));
  await fs.writeFile(path.join(dir, "bio-paginas.json"), JSON.stringify([
    {id: "p1", usuario_id: "u1", slug: "minha-bio", ativa: true, config: {nome: "Minha bio"}},
    {id: "p9", usuario_id: "outro", slug: "alheia", ativa: true, config: {}},
  ]));
  return new BioGrowth({cloud: false, base: {dados: dir}});
}

test("transações: total, status, receita e nome da página", async () => {
  const g = await base();
  const pedidos = [
    {id: "a", usuario_id: "u1", pagina_id: "p1", status: "paid", centavos: 1990, moeda: "BRL", titulo: "1 mês", transaction_id: "NX-12345678", ambiente: "producao", criado_em: iso(7200000), pago_em: iso(7100000)},
    {id: "b", usuario_id: "u1", pagina_id: "p1", status: "waiting", centavos: 4990, titulo: "6 meses", ambiente: "producao", criado_em: iso(3600000)},
    {id: "c", usuario_id: "u1", pagina_id: "p1", status: "expired", centavos: 1990, titulo: "1 mês", ambiente: "producao", criado_em: iso(5000000)},
    {id: "d", usuario_id: "u1", pagina_id: "p1", status: "error", centavos: 1990, titulo: "1 mês", ambiente: "producao", criado_em: iso(4000000)},
    // fora: teste e página de outra conta
    {id: "e", usuario_id: "u1", pagina_id: "p1", status: "paid", centavos: 9990, titulo: "Teste", ambiente: "teste", criado_em: iso(1000), pago_em: iso(900)},
    {id: "f", usuario_id: "u1", pagina_id: "p9", status: "paid", centavos: 9990, titulo: "Alheia", ambiente: "producao", criado_em: iso(1000), pago_em: iso(900)},
  ];
  const d = await g.listarTransacoes("u1", {pedidos});
  assert.equal(d.resumo.total, 4);
  assert.equal(d.resumo.pagas, 1);
  assert.equal(d.resumo.aguardando, 1);
  assert.equal(d.resumo.expiradas, 1);
  assert.equal(d.resumo.falhas, 1);
  assert.equal(d.resumo.receitaCentavos, 1990);
  assert.equal(d.resumo.ticketMedioCentavos, 1990);
  assert.equal(d.resumo.aguardandoCentavos, 4990);
  assert.equal(d.resumo.taxaAprovacao, 25);
  assert.equal(d.transacoes[0].pagina, "Minha bio");
  assert.equal(d.transacoes[0].slug, "minha-bio");
  assert.equal(d.transacoes.find((t) => t.status === "waiting").categoria, "aguardando");
  assert.ok(!d.transacoes.some((t) => t.titulo === "Teste" || t.titulo === "Alheia"));
});

test("transações: cobrança avulsa do painel entra como painel", async () => {
  const g = await base();
  const d = await g.listarTransacoes("u1", {pedidos: [
    {id: "x", usuario_id: "u1", pagina_id: null, status: "paid", centavos: 5000, titulo: "Cobrança", ambiente: "producao", criado_em: iso(60000), pago_em: iso(50000)},
  ]});
  assert.equal(d.resumo.total, 1);
  assert.equal(d.transacoes[0].pagina, "Cobrança avulsa");
  assert.equal(d.transacoes[0].slug, "");
});

test("painel: último pagamento recebido com data, valor e página", async () => {
  const g = await base();
  const ultimoPagamento = {pago_em: iso(120000), centavos: 1790, moeda: "BRL", titulo: "1 mês", pagina_id: "p1"};
  const d = await g.dashboard("u1", 7, [], {ultimoPagamento});
  assert.equal(d.ultimoPagamento.centavos, 1790);
  assert.equal(d.ultimoPagamento.pagina, "Minha bio");
  assert.ok(Number.isFinite(Date.parse(d.ultimoPagamento.em)));
});

test("painel: sem pagamento ainda, o campo vem nulo", async () => {
  const g = await base();
  const d = await g.dashboard("u1", 7, []);
  assert.equal(d.ultimoPagamento, null);
});
