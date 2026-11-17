import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { Itens } from "../lib/itens.mjs";
import { lerCanvas, salvarFluxo, removerFluxo, rodarNo } from "../lib/canvas-fluxo.mjs";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const no = (id, tipo, dados = {}) => ({ id, tipo, x: 0, y: 0, dados });

async function conta(nome) {
  const raiz = await fs.mkdtemp(path.join(os.tmpdir(), `canvas-${nome}-`));
  const dados = path.join(raiz, "dados"), conteudo = path.join(raiz, "conteudo");
  await fs.mkdir(dados, { recursive: true });
  const chamadas = [];
  const estudio = { p: { dados, conteudo }, itens: new Itens(conteudo), agendar: async (id, o) => { chamadas.push({ id, ...o }); const it = await estudio.itens.ler(id); return { ...it, status: "agendado", quando: o.quando }; } };
  return { estudio, chamadas };
}
async function post(c, titulo) {
  let it = await c.estudio.itens.criar({ titulo });
  await c.estudio.itens.guardarArquivo(it.id, "01.png", PNG);
  it = await c.estudio.itens.ler(it.id);
  it.legenda = { instagram: "Legenda", tiktok: "Legenda", youtube: "Legenda" }; it.redes = { instagram: true, tiktok: false };
  await c.estudio.itens.salvar(it);
  return it.id;
}
const funil = (id, extra = {}) => ({ id, nome: "Funil", nos: [no("i", "inicio", { quando: "2026-11-20T10:00" }), no("a", "post", { itemId: extra.item }), no("s", "storylink", { link: "https://x.com/oferta" }), ...(extra.contas ? [no("c", "contas", extra.contas)] : [])], ligacoes: [{ de: "i", para: "a" }, { de: "a", para: "s" }] });
const gerente = (contas, commits = []) => ({ commits, async contexto(owner, integracao, c) { return { estudio: contas[integracao + "/" + c].estudio, owner, integracao, accountId: c, cloud: false }; }, async commit(ctx) { commits.push(ctx.integracao + "/" + ctx.accountId); } });

test("salvar cria e atualiza o funil e a tela não consegue forjar o resultado da execução", async () => {
  const c = await conta("a");
  const itemId = await post(c, "P");
  await salvarFluxo(c.estudio, funil("f1", { item: itemId }));
  const r = await rodarNo({ estudio: c.estudio, fluxoId: "f1", noId: "a", agoraLocal: "2026-11-19T09:00" });
  assert.equal(r.ok, true);
  await salvarFluxo(c.estudio, { ...funil("f1", { item: itemId }), nome: "Renomeado", execucao: { a: { ok: false, erro: "forjado" } } });
  const { fluxos } = await lerCanvas(c.estudio);
  assert.equal(fluxos.length, 1);
  assert.equal(fluxos[0].nome, "Renomeado");
  assert.equal(fluxos[0].execucao.a.ok, true, "o histórico verdadeiro foi mantido");
  assert.equal((await removerFluxo(c.estudio, "f1")).ok, true);
  await assert.rejects(removerFluxo(c.estudio, "f1"), /não encontrado/);
});

test("rodar um bloco agenda na conta, copia nas contas do Rodar em e não agenda duas vezes", async () => {
  const o = await conta("o"), d1 = await conta("d1");
  const itemId = await post(o, "Post do funil");
  const commits = [];
  const g = gerente({ "i1/o": o, "i1/d1": d1 }, commits);
  await salvarFluxo(o.estudio, funil("f1", { item: itemId, contas: { destinos: [{ integracao: "i1", conta: "d1" }], atrasoMin: 4 } }));
  const base = { estudio: o.estudio, integracoes: g, owner: "u1", origem: { estudio: o.estudio, integracao: "i1", conta: "o" }, fluxoId: "f1", noId: "a", agoraLocal: "2026-11-19T09:00" };
  const r = await rodarNo(base);
  assert.equal(r.ok, true);
  assert.equal(o.chamadas[0].quando, "2026-11-20T10:00");
  assert.equal(d1.chamadas[0].quando, "2026-11-20T10:04", "clone com o intervalo configurado no bloco");
  assert.deepEqual(r.clones.map((x) => [x.conta, x.ok]), [["d1", true]]);
  assert.deepEqual(commits, ["i1/d1"]);
  const de_novo = await rodarNo(base);
  assert.equal(de_novo.ja, true);
  assert.equal(o.chamadas.length, 1, "não agendou o mesmo bloco duas vezes");
  const forcado = await rodarNo({ ...base, reagendar: true });
  assert.equal(forcado.ok, true);
  assert.equal(o.chamadas.length, 2);
  const origem = await o.estudio.itens.ler(itemId);
  assert.equal(origem.clones.length, 1, "o post de origem guarda para onde foi copiado");
  assert.equal((await d1.estudio.itens.listar()).length, 1, "reagendar reaproveita a cópia");
});

test("Story com link é pulado (roda pela extensão) e bloco sem conteúdo explica o problema", async () => {
  const c = await conta("a");
  await salvarFluxo(c.estudio, funil("f1", { item: "" }));
  const s = await rodarNo({ estudio: c.estudio, fluxoId: "f1", noId: "s", agoraLocal: "2026-11-19T09:00" });
  assert.equal(s.pulado, true);
  assert.match(s.erro, /extensão/);
  const a = await rodarNo({ estudio: c.estudio, fluxoId: "f1", noId: "a", agoraLocal: "2026-11-19T09:00" });
  assert.equal(a.ok, false);
  assert.match(a.erro, /sem conteúdo/i);
  assert.equal(c.chamadas.length, 0, "nada foi agendado");
});

test("erro ao agendar é registrado no bloco em vez de derrubar a execução", async () => {
  const c = await conta("a");
  const itemId = await post(c, "P");
  c.estudio.agendar = async () => { throw new Error("Conecte o Instagram antes de agendar."); };
  await salvarFluxo(c.estudio, funil("f1", { item: itemId }));
  const r = await rodarNo({ estudio: c.estudio, fluxoId: "f1", noId: "a", agoraLocal: "2026-11-19T09:00" });
  assert.equal(r.ok, false);
  assert.match(r.erro, /Conecte o Instagram/);
  const salvo = (await lerCanvas(c.estudio)).fluxos[0].execucao.a;
  assert.equal(salvo.ok, false);
  const retry = await rodarNo({ estudio: c.estudio, fluxoId: "f1", noId: "a", agoraLocal: "2026-11-19T09:00" });
  assert.equal(retry.ja, undefined, "bloco que falhou pode ser tentado de novo");
});

test("funil com erro de desenho ou bloco fora do caminho é recusado com status claro", async () => {
  const c = await conta("a");
  await salvarFluxo(c.estudio, { id: "f2", nome: "Sem início", nos: [no("a", "post", { itemId: "x" })], ligacoes: [] });
  await assert.rejects(rodarNo({ estudio: c.estudio, fluxoId: "f2", noId: "a", agoraLocal: "2026-11-19T09:00" }), (e) => e.status === 422 && /Início/.test(e.message));
  await salvarFluxo(c.estudio, { id: "f3", nome: "Solto", nos: [no("i", "inicio", { quando: "2026-11-20T10:00" }), no("a", "post", { itemId: "x" })], ligacoes: [] });
  await assert.rejects(rodarNo({ estudio: c.estudio, fluxoId: "f3", noId: "a", agoraLocal: "2026-11-19T09:00" }), (e) => e.status === 404);
  await assert.rejects(rodarNo({ estudio: c.estudio, fluxoId: "nao-existe", noId: "a", agoraLocal: "2026-11-19T09:00" }), (e) => e.status === 404);
});
