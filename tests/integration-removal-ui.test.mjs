import * as ritmo from "../public/js/ritmo.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { somaDias, diaDaSemana } from "../public/js/agenda.mjs";
import { escolherContextoConta } from "../public/js/account-switcher.mjs";

async function interfaceComIntegracoes(ids, { falhar = false } = {}) {
  const eventos = {}, memoria = new Map(), chamadas = [], avisos = [];
  const elementos = Object.fromEntries(["#marcaNome", "#marcaSub", "#marcaLogo", "#chipDemo", "#contProntos"].map(id => [id, {}]));
  let removido = false;
  const integracoes = ids.map(id => ({ id, nome: id, contas: [{ id: "conta-" + id, ativa: true }] }));
  const contexto = vm.createContext({...ritmo, escolherContextoConta,
    document: {
      querySelector: s => s === "#tela" ? {} : s === "#toasts" ? { append: t => avisos.push(t.textContent) } : elementos[s] || null,
      querySelectorAll: () => [], addEventListener: (nome, fn) => { eventos[nome] = fn; },
      createElement: () => ({ remove() {} }),
      body: { classList: { remove() {}, toggle() {} } },
      documentElement: { style: { setProperty() {} }, setAttribute() {} },
    },
    window: { addEventListener() {} },
    localStorage: { getItem: k => memoria.get(k) || null, setItem: (k, v) => memoria.set(k, v) },
    location: { hash: "#ajustes" }, somaDias, diaDaSemana,
    clearTimeout() {}, setTimeout() {}, setInterval() {},
    ResizeObserver: class { observe() {} }, instalarLixeiraToque() {}, instalarIdioma() {},
    instalarSincronizacaoFotos(){},instalarBibliotecaConteudo(){},instalarPostarTodoDia(){},instalarImportadorPerfil(){},vMachine(){return "";},instalarMachine(){},carregarMachine(){},instalarEditorBio(){},instalarRedirecionador(){return {garantir(){},sair(){}};},vRedirecionador(){return "";},instalarPainelPagamentos(){},instalarEditorStory(){},instalarMaturador(){},capturarPublicacao(){return null;},restaurarPublicacao(){},
    fetch: async (url, opts) => {
      chamadas.push({ url, method: opts.method });
      let data, status = 200;
      if (opts.method === "DELETE") {
        if (falhar) { status = 503; data = { erro: "Falha de banco simulada" }; }
        else { integracoes.splice(integracoes.findIndex(i => i.id === JSON.parse(opts.body).id), 1); data = { ok: true }; }
      } else if (url === "/api/integracoes") data = { integracoes };
      else if (url === "/api/itens") data = { itens: [] };
      else data = { marca: {}, contas: [], agora: "2026-11-08T12:00:00Z" };
      return { ok: status === 200, status, json: async () => data };
    },
  });
  const fonte = (await readFile(new URL("../public/js/app.mjs", import.meta.url), "utf8"))
    .replace(/^import .+;\r?\n/gm, "").replace(/\biniciar\(\);\s*$/, "");
  vm.runInContext(fonte, contexto);
  contexto.fixtureIntegracoes = integracoes;
  vm.runInContext(`S.integracoes=fixtureIntegracoes; S.integracaoId='a'; S.contaId='conta-a'; S.estado={marca:{},contas:[]}; S.ed={id:'rascunho-a'}; S.dmTexto='texto-a'; S.loginUsuario={id:'dono'}; render=()=>{}; irPara=()=>{}; rascunhosPorConta.set('a/conta-a',{dmTexto:'rascunho-a'}); rascunhosPorConta.set('b/conta-b',{dmTexto:'rascunho-b'});`, contexto);
  async function clicar(acao, id) {
    const el = { dataset: { acao, integracao: id }, classList: { add() {}, remove() {}, contains: () => false }, closest: () => ({ remove() { removido = true; } }) };
    await eventos.click({ target: { closest: s => s === ".aba" ? null : el } });
  }
  return { contexto, memoria, chamadas, avisos, clicar, removido: () => removido, estado: () => vm.runInContext("S", contexto) };
}

test("remover integração ativa seleciona outra, elimina o rascunho antigo e restaura o da conta restante", async () => {
  const ui = await interfaceComIntegracoes(["a", "b"]);
  await ui.clicar("confirmarRemocaoIntegracao", "a");
  const s = ui.estado();
  assert.equal(s.integracaoId, "b"); assert.equal(s.contaId, "conta-b");
  assert.equal(s.ed, null); assert.equal(s.dmTexto, "rascunho-b");
  assert.equal(vm.runInContext("rascunhosPorConta.has('a/conta-a')", ui.contexto), false);
  assert.equal(ui.memoria.get("estudio-contexto-dono"), "b/conta-b");
  assert.equal(ui.removido(), true); assert.equal(s.removendoIntegracao, false);
});

test("remover última integração limpa a seleção salva e permite carregar o estado sem conta", async () => {
  const ui = await interfaceComIntegracoes(["a"]);
  await ui.clicar("confirmarRemocaoIntegracao", "a");
  assert.equal(ui.estado().integracaoId, null); assert.equal(ui.estado().contaId, null);
  assert.equal(ui.estado().dmTexto, ""); assert.equal(ui.estado().ed, null);
  assert.equal(ui.memoria.get("estudio-contexto-dono"), "");
  assert.ok(ui.estado().estado); assert.equal(ui.removido(), true);
});

test("remover uma integração inativa preserva o editor e a conta em uso", async () => {
  const ui = await interfaceComIntegracoes(["a", "b"]);
  const editor = ui.estado().ed;
  await ui.clicar("confirmarRemocaoIntegracao", "b");
  assert.equal(ui.estado().integracaoId, "a"); assert.equal(ui.estado().ed, editor);
  assert.equal(ui.estado().dmTexto, "texto-a");
  assert.ok(!ui.chamadas.some(c => c.url === "/api/estado"));
});

test("falha na exclusão mantém seleção e confirmação; cancelar não faz requisição", async () => {
  const ui = await interfaceComIntegracoes(["a"], { falhar: true });
  await ui.clicar("confirmarRemocaoIntegracao", "a");
  assert.equal(ui.estado().integracaoId, "a"); assert.equal(ui.removido(), false);
  assert.match(ui.avisos[0], /Falha de banco/);
  assert.equal(ui.estado().removendoIntegracao, false);
  const antes = ui.chamadas.length;
  await ui.clicar("cancelarRemocaoIntegracao", "a");
  assert.equal(ui.chamadas.length, antes); assert.equal(ui.removido(), true);
});

test("mensagem pendente impede a exclusão da integração", async () => {
  const ui = await interfaceComIntegracoes(["a"]);
  vm.runInContext("S.dmPendentes=[{id:'em-envio'}]", ui.contexto);
  await ui.clicar("confirmarRemocaoIntegracao", "a");
  assert.equal(ui.chamadas.length, 0); assert.equal(ui.removido(), false);
  assert.match(ui.avisos[0], /Conclua os envios/);
});
