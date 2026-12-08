import test from "node:test";
import assert from "node:assert/strict";
import { vStoryDiario } from "../public/js/story-diario-view.mjs";
import { vPostarTodoDia, estadoTodoDia } from "../public/js/story-todo-dia.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const contas = [
  { integracao: "i1", conta: "a", usuario: "conta_a", fuso: "America/Sao_Paulo" },
  { integracao: "i1", conta: "c", usuario: "conta_c", fuso: "America/Sao_Paulo" },
];
const campanhas = [{ id: "samuca", nome: "SAMUCA", destinos: ["i1/a", "i1/c"] }];
const rascunho = { owner: "o", id: "r1", titulo: "Story oficial", tipoMidia: "video", link: "https://exemplo.com/x", miniatura: "" };

test("cartão do rascunho abre com a campanha da Biblioteca, o horário e as contas", () => {
  const html = vStoryDiario({ rascunhos: [rascunho], campanhas: [], campanhasBiblioteca: campanhas, contas, ui: { aberto: "o|r1", contas: new Set(["i1/a", "i1/c"]), hora: "16:00", campanha: "samuca" } }, esc);
  assert.match(html, /data-sd-campanha/);
  assert.match(html, /SAMUCA · 2 conta\(s\)/);
  assert.match(html, /data-sd-hora value="16:00"/);
  assert.match(html, /Horário do Story, todo dia/);
  assert.match(html, /data-sd-conta="i1\/a" checked/);
  assert.match(html, /Criar campanha diária/);
});

test("cartão fechado oferece Postar todo dia; campanha escolhida aparece no rótulo das contas", () => {
  const fechado = vStoryDiario({ rascunhos: [rascunho], campanhas: [], campanhasBiblioteca: campanhas, contas, ui: { aberto: "", contas: new Set(), hora: "16:00", campanha: "" } }, esc);
  assert.match(fechado, /data-sd="abrir"/);
  assert.doesNotMatch(fechado, /data-sd-campanha/);
  const aberto = vStoryDiario({ rascunhos: [rascunho], campanhas: [], campanhasBiblioteca: campanhas, contas, ui: { aberto: "o|r1", contas: new Set(), hora: "16:00", campanha: "samuca" } }, esc);
  assert.match(aberto, /Em quais contas · SAMUCA/);
});

test("Postar todo dia começa no horário escolhido e publica sozinho por padrão", () => {
  const d = {};
  const t = estadoTodoDia(d);
  assert.equal(t.agora, false);
  assert.equal(t.confirmar, false);
  assert.match(vPostarTodoDia({ link: "https://exemplo.com/x", arquivo: {}, contasStory: contas, campanhasStory: campanhas }, esc, { login: "u", storage: { getItem: () => "[]" } }), /roda uma vez a cada 24 horas/);
});
