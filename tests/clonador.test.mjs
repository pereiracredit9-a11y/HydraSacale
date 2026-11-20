import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { Itens } from "../lib/itens.mjs";
import { clonarPost, normalizarClonador, somarMinutos } from "../lib/clonador.mjs";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

async function conta(nome) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), `clonador-${nome}-`));
  const chamadas = [];
  return { dir, chamadas, estudio: { itens: new Itens(dir), agendar: async (id, o) => { chamadas.push({ id, ...o }); return { id, status: "agendado" }; } } };
}
async function postDeOrigem(origem) {
  let it = await origem.estudio.itens.criar({ titulo: "Post de teste" });
  await origem.estudio.itens.guardarArquivo(it.id, "01.png", PNG);
  it = await origem.estudio.itens.ler(it.id);
  it.legenda = { instagram: "Legenda original", tiktok: "Legenda original", youtube: "Legenda original" };
  it.redes = { instagram: true, tiktok: false };
  it.automacao = { ativa: true, palavra: "QUERO", mensagem: "oi", link: "", textoBotao: "", exigirSeguir: false, automacaoId: "x", existenteId: null, pendenteCriacao: false };
  it.zernio = { postId: "post-origem", status: "scheduled", plataformas: {}, em: new Date().toISOString(), linha: "zernio" };
  it.quando = "2026-11-18T14:30";
  await origem.estudio.itens.salvar(it);
  return origem.estudio.itens.ler(it.id);
}
function gerente(contas, { falhar = new Set(), commits = [] } = {}) {
  return {
    commits,
    async contexto(owner, integracao, c) {
      const k = integracao + "/" + c;
      if (falhar.has(k)) { const e = new Error("Não foi possível abrir o token desta integração."); e.status = 503; throw e; }
      return { estudio: contas[k].estudio, owner, integracao, accountId: c, cloud: false };
    },
    async commit(ctx) { commits.push(ctx.integracao + "/" + ctx.accountId); },
  };
}

test("normalizarClonador remove duplicados, ids inválidos e limita atraso e quantidade", () => {
  const r = normalizarClonador({ ligado: 1, atrasoMin: 9999, destinos: [{ integracao: "a", conta: "1" }, { integracao: "a", conta: "1" }, { integracao: "../x", conta: "2" }, { integracao: "b", conta: "" }, { integracao: "b", conta: "2" }] });
  assert.equal(r.ligado, false, "só true literal liga");
  assert.equal(r.atrasoMin, 120);
  assert.deepEqual(r.destinos, [{ integracao: "a", conta: "1" }, { integracao: "b", conta: "2" }]);
  assert.equal(normalizarClonador(null).ligado, false);
  assert.equal(normalizarClonador({ destinos: Array.from({ length: 30 }, (_, i) => ({ integracao: "i", conta: "c" + i })) }).destinos.length, 10);
  assert.equal(normalizarClonador({ atrasoMin: -5 }).atrasoMin, 0);
});

test("somarMinutos atravessa hora e dia sem usar o fuso do servidor", () => {
  assert.equal(somarMinutos("2026-11-18T23:58", 5), "2026-11-19T00:03");
  assert.equal(somarMinutos("2026-12-31T23:59", 1), "2027-01-01T00:00");
  assert.equal(somarMinutos("lixo", 3), "lixo");
});

test("clona para as contas destino com cópia dos arquivos, horário escalonado e sem dados da publicação original", async () => {
  const o = await conta("o"), d1 = await conta("d1"), d2 = await conta("d2");
  const item = await postDeOrigem(o);
  const commits = [];
  const g = gerente({ "i1/o": o, "i1/d1": d1, "i2/d2": d2 }, { commits });
  const r = await clonarPost({
    integracoes: g, owner: "u1", origem: { estudio: o.estudio, integracao: "i1", conta: "o" }, item, quando: item.quando, agora: false,
    config: { ligado: true, atrasoMin: 3, destinos: [{ integracao: "i1", conta: "o" }, { integracao: "i1", conta: "d1" }, { integracao: "i2", conta: "d2" }] },
  });
  assert.equal(r.length, 2, "a própria conta de origem não recebe clone");
  assert.ok(r.every((x) => x.ok && x.itemId));
  assert.equal(d1.chamadas[0].quando, "2026-11-18T14:33");
  assert.equal(d2.chamadas[0].quando, "2026-11-18T14:36");
  assert.deepEqual(commits, ["i1/d1", "i2/d2"]);
  const copia = await d1.estudio.itens.ler(r[0].itemId);
  assert.equal(copia.legenda.instagram, "Legenda original");
  assert.equal(copia.midias.length, 1);
  assert.equal((await fs.readFile(d1.estudio.itens.caminho(copia.id, "01.png"))).equals(PNG), true, "arquivo copiado");
  assert.equal(copia.zernio, null, "não herda o post agendado da origem");
  assert.equal(copia.automacao.ativa, false, "não herda a automação de DM da origem");
  assert.deepEqual(copia.cloneDe, { integracao: "i1", conta: "o", itemId: item.id });
  assert.equal(copia.origem, "clone");
});

test("normalizarClonador aceita o modo aleatório com faixa mínimo/máximo coerente", () => {
  const r = normalizarClonador({ modo: "aleatorio", atrasoMin: 5, atrasoMaxMin: 2 });
  assert.equal(r.modo, "aleatorio");
  assert.equal(r.atrasoMaxMin, 5, "o máximo nunca fica abaixo do mínimo");
  assert.equal(normalizarClonador({ modo: "qualquer" }).modo, "fixo");
  assert.equal(normalizarClonador({ modo: "aleatorio", atrasoMin: 3, atrasoMaxMin: 9999 }).atrasoMaxMin, 240);
});

test("tempo aleatório sorteia o intervalo de cada conta dentro da faixa e acumula", async () => {
  const o = await conta("o"), d1 = await conta("d1"), d2 = await conta("d2");
  const item = await postDeOrigem(o);
  const sorteios = [0, 0.999];
  const r = await clonarPost({
    integracoes: gerente({ "i1/o": o, "i1/d1": d1, "i2/d2": d2 }), owner: "u1", origem: { estudio: o.estudio, integracao: "i1", conta: "o" }, item, quando: item.quando, agora: false,
    sorteio: () => sorteios.shift(),
    config: { ligado: true, modo: "aleatorio", atrasoMin: 2, atrasoMaxMin: 12, destinos: [{ integracao: "i1", conta: "d1" }, { integracao: "i2", conta: "d2" }] },
  });
  assert.ok(r.every((x) => x.ok));
  assert.equal(d1.chamadas[0].quando, "2026-11-18T14:32", "sorteio mínimo = 2 min");
  assert.equal(d2.chamadas[0].quando, "2026-11-18T14:44", "acumula + 12 min (sorteio máximo)");
});

test("publicar agora clona sem horário e sem escalonar", async () => {
  const o = await conta("o"), d1 = await conta("d1");
  const item = await postDeOrigem(o);
  const r = await clonarPost({ integracoes: gerente({ "i1/o": o, "i1/d1": d1 }), owner: "u1", origem: { estudio: o.estudio, integracao: "i1", conta: "o" }, item, quando: item.quando, agora: true, config: { ligado: true, destinos: [{ integracao: "i1", conta: "d1" }] } });
  assert.equal(r[0].ok, true);
  assert.equal(d1.chamadas[0].agora, true);
  assert.equal(d1.chamadas[0].quando, null);
});

test("falha numa conta destino não impede as outras nem lança", async () => {
  const o = await conta("o"), d1 = await conta("d1"), d2 = await conta("d2");
  const item = await postDeOrigem(o);
  const g = gerente({ "i1/o": o, "i1/d1": d1, "i1/d2": d2 }, { falhar: new Set(["i1/d1"]) });
  const r = await clonarPost({ integracoes: g, owner: "u1", origem: { estudio: o.estudio, integracao: "i1", conta: "o" }, item, quando: item.quando, config: { ligado: true, atrasoMin: 3, destinos: [{ integracao: "i1", conta: "d1" }, { integracao: "i1", conta: "d2" }] } });
  assert.equal(r[0].ok, false);
  assert.match(r[0].erro, /token/);
  assert.equal(r[1].ok, true);
  assert.equal(d2.chamadas[0].quando, "2026-11-18T14:36", "o escalonamento segue a posição na lista");
});

test("erro ao agendar na conta destino é registrado e o rascunho da cópia fica lá para tentar de novo", async () => {
  const o = await conta("o"), d1 = await conta("d1");
  d1.estudio.agendar = async () => { throw new Error("Esse horário já passou."); };
  const item = await postDeOrigem(o);
  const r = await clonarPost({ integracoes: gerente({ "i1/o": o, "i1/d1": d1 }), owner: "u1", origem: { estudio: o.estudio, integracao: "i1", conta: "o" }, item, quando: item.quando, config: { ligado: true, destinos: [{ integracao: "i1", conta: "d1" }] } });
  assert.equal(r[0].ok, false);
  assert.match(r[0].erro, /horário/);
  assert.ok(r[0].itemId, "guarda o id da cópia para reaproveitar");
  assert.ok(await d1.estudio.itens.ler(r[0].itemId));
});

test("clone de clone não se propaga (sem loop)", async () => {
  const o = await conta("o"), d1 = await conta("d1");
  const item = { ...(await postDeOrigem(o)), cloneDe: { integracao: "i1", conta: "x", itemId: "y" } };
  const r = await clonarPost({ integracoes: gerente({ "i1/o": o, "i1/d1": d1 }), owner: "u1", origem: { estudio: o.estudio, integracao: "i1", conta: "o" }, item, quando: item.quando, config: { ligado: true, destinos: [{ integracao: "i1", conta: "d1" }] } });
  assert.deepEqual(r, []);
  assert.equal(d1.chamadas.length, 0);
});

test("reagendar o post de origem reaproveita a cópia existente em vez de duplicar", async () => {
  const o = await conta("o"), d1 = await conta("d1");
  const item = await postDeOrigem(o);
  const g = gerente({ "i1/o": o, "i1/d1": d1 });
  const base = { integracoes: g, owner: "u1", origem: { estudio: o.estudio, integracao: "i1", conta: "o" }, config: { ligado: true, atrasoMin: 3, destinos: [{ integracao: "i1", conta: "d1" }] } };
  const r1 = await clonarPost({ ...base, item, quando: "2026-11-18T14:30" });
  const comClones = { ...item, clones: r1 };
  const r2 = await clonarPost({ ...base, item: comClones, quando: "2026-11-18T16:00" });
  assert.equal(r2[0].itemId, r1[0].itemId, "mesma cópia");
  assert.equal((await d1.estudio.itens.listar()).length, 1, "nenhum post duplicado na conta destino");
  assert.equal(d1.chamadas[1].quando, "2026-11-18T16:03");
});
