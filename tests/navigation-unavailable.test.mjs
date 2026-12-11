import * as ritmo from "../public/js/ritmo.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { somaDias, diaDaSemana } from "../public/js/agenda.mjs";
import {carregarPagamentos,vPainelPagamentos} from '../public/js/payments-view.mjs';
import {vCampanhas,vRanking,vPerfilRanking} from '../public/js/growth-tools.mjs';

// Executa o controlador real com DOM e transporte mínimos, sem servidor ou credenciais.
async function appIndisponivel(usuario = null) {
  const boasVindas = [];
  const tela = { innerHTML: "" };
  const elementos = Object.fromEntries(["#marcaNome", "#marcaSub", "#marcaLogo", "#chipDemo", "#contProntos", "#contPauta"].map(id => [id, {}]));
  const eventos = {};
  const abas = ["semana", "pauta", "posts", "biblioteca", "direct", "resultados", "ajustes", "storylink"].map(aba => ({
    dataset: { aba }, atributos: {}, setAttribute(k, v) { this.atributos[k] = v; },
  }));
  const requisicoes = [];
  const pagamentosPendentes=[];
  let disponivel = false;
  const contexto = vm.createContext({...ritmo,
    document: {
      querySelector: seletor => seletor === "#tela" ? tela : elementos[seletor] || null,
      querySelectorAll: seletor => seletor === ".aba" ? abas : [],
      addEventListener: () => {},
      body: { classList: { remove() {}, toggle() {} } },
      documentElement: { style: { setProperty() {}, removeProperty() {} }, setAttribute() {} },
    },
    window: { addEventListener: (nome, fn) => { eventos[nome] = fn; } },
    localStorage: { getItem: () => null },
    location: { hash: "#posts", search: "" },
    URLSearchParams,
    somaDias, diaDaSemana,
    setTimeout() {}, setInterval() {},
    ResizeObserver: class { observe() {} },
    iniciarPainelVendasPush() {}, instalarLixeiraToque() {}, iniciarPwa() {}, instalarMaturador() {},
    instalarIdioma() {}, definirIdioma: (v) => v, idioma: () => "pt", traduzir() {},
    instalarImportadorPerfil(){},vMachine(){return "";},instalarMachine(){},carregarMachine(){},instalarEditorBio(){},instalarRedirecionador(){return {garantir(){},sair(){}};},vRedirecionador(){return "";},instalarPainelPagamentos(){},instalarEditorStory() {}, capturarPublicacao(){return null;}, restaurarPublicacao(){},
    instalarSincronizacaoFotos(){},instalarBibliotecaConteudo(){},instalarPostarTodoDia(){},instalarRankingGeral(){},vBibliotecaConteudo: () => "<h1>Biblioteca de conteúdo</h1>",
    mostrarBoasVindas(u) { boasVindas.push(u); }, secaoEdicaoLocal: () => "<section>Editor local</section>",
    lerEstadoLogin: async () => ({ supabase: !!usuario, logado: !!usuario, usuario }),
    vStoryLink: () => "<h1>Story com link</h1>",
    carregarChaveExt() {}, acaoChaveExt: async () => true, vAdmin: () => "", montarAdmin() {}, mostrarAvisos() {}, vBloqueio: () => "", vManutencao: () => "",
    vPainelPagamentos,vCampanhas,vRanking,vPerfilRanking,
    carregarPagamentos(S,api,render){const p=carregarPagamentos(S,api,render);pagamentosPendentes.push(p);return p;},
    fetch: async url => {
      requisicoes.push(url);
      const dados = disponivel
        ? url === "/api/pagamentos" ? {integracoes:[{id:'fixture-conexao',nome:'NxGate existente',provedor:'nxgate',ambiente:'producao'}]} : url === "/api/itens" ? { itens: [] } : { agora: "2026-11-07T12:00:00Z", marca: {}, contas: [] }
        : { erro: "Armazenamento indisponível <503>" };
      return { ok: disponivel, status: disponivel ? 200 : 503, json: async () => dados };
    },
  });
  const fonte = (await readFile(new URL("../public/js/app.mjs", import.meta.url), "utf8"))
    .replace(/^import .*;\r?\n/gm, "")
    .replace(/\biniciar\(\);\s*$/, "");
  vm.runInContext(fonte, contexto);
  return { contexto, tela, abas, eventos, requisicoes, boasVindas,pagamentosPendentes, recuperar() { disponivel = true; } };
}

test("usuário autenticado recebe boas-vindas mesmo se integrações falharem", async () => {
  const usuario = { id: "conta-teste", nome: "Lucas" };
  const app = await appIndisponivel(usuario);
  await vm.runInContext("iniciar()", app.contexto);
  assert.deepEqual(app.boasVindas, [usuario]);
});

test('abrir Integrações diretamente carrega as conexões mesmo quando a vista inicializa o estado',async()=>{
 const app=await appIndisponivel();app.recuperar();app.contexto.location.hash='#integracoes';await vm.runInContext('iniciar()',app.contexto);await Promise.all(app.pagamentosPendentes);
 assert.equal(app.requisicoes.filter(u=>u==='/api/pagamentos').length,1);
 assert.match(app.tela.innerHTML,/NxGate existente/);assert.match(app.tela.innerHTML,/data-id="fixture-conexao"/);
 vm.runInContext('render()',app.contexto);assert.equal(app.requisicoes.filter(u=>u==='/api/pagamentos').length,1);
});

test("503 na inicialização mantém cada aba navegável sem acessar estado nulo ou exibir a tela anterior", async () => {
  const app = await appIndisponivel();
  await vm.runInContext("iniciar()", app.contexto);
  const antes = app.requisicoes.length;
  for (const [hash, aba, titulo] of [
    ["#semana", "semana", "Dashboard"], ["#pauta", "semana", "Dashboard"],
    ["#posts", "posts", "Posts"], ["#mensagens", "semana", "Dashboard"],
    ["#resultados", "semana", "Dashboard"], ["#ajustes", "ajustes", "Ajustes"],
    ["#storylink", "storylink", "Story com link"],
  ]) {
    app.contexto.location.hash = hash;
    assert.doesNotThrow(() => app.eventos.hashchange());
    assert.ok(app.tela.innerHTML.includes(`<h1>${titulo}</h1>`),titulo+": "+app.tela.innerHTML);
    assert.match(app.tela.innerHTML, /Armazenamento indisponível &lt;503&gt;/);
    assert.match(app.tela.innerHTML, /data-acao="recarregarEstudio"/);
    assert.equal(app.abas.find(b => b.dataset.aba === aba).atributos["aria-selected"], "true");
  }
  assert.equal(app.requisicoes.length, antes, "não inicia consultas de seções sem carregar o estado");
});

test("carregamento bem-sucedido após 503 remove a falha e volta a renderizar a seção", async () => {
  const app = await appIndisponivel();
  await vm.runInContext("iniciar()", app.contexto);
  app.recuperar();
  await vm.runInContext("carregar()", app.contexto);
  app.contexto.location.hash = "#storylink";
  app.eventos.hashchange();
  assert.equal(vm.runInContext("S.erroCarregamento", app.contexto), null);
  assert.match(app.tela.innerHTML, /<h1>Story com link<\/h1>/);
  assert.doesNotMatch(app.tela.innerHTML, /role="alert"/);
});

test("biblioteca tem rota própria visível no menu e abre sem integração social",async()=>{const app=await appIndisponivel();await vm.runInContext("iniciar()",app.contexto);app.recuperar();await vm.runInContext("carregar()",app.contexto);app.contexto.location.hash="#biblioteca";app.eventos.hashchange();assert.match(app.tela.innerHTML,/<h1>Biblioteca de conteúdo<\/h1>/);assert.equal(vm.runInContext("S.aba",app.contexto),"biblioteca");const html=await readFile(new URL("../public/index.html",import.meta.url),"utf8");assert.match(html,/data-aba="biblioteca"/);});
