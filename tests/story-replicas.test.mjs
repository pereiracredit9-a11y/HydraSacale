import test from "node:test";
import assert from "node:assert/strict";
import { criarReplicas, proximaDevida, publicarReplica, publicarPreparado, vReplicasStory, mencaoValida, pendente } from "../public/js/story-replicas.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const AGORA = 1_700_000_000_000, arquivo = { name: "story.jpg" };
const novas = (extra = {}) => criarReplicas({ maeUsuario: "@CleidsonCosta00", filhas: [{ integracao: "i1", conta: "c1", usuario: "costacleidson002" }, { integracao: "i1", conta: "c2", usuario: "Filha_Dois" }], atrasoMin: 2, agora: AGORA, arquivo, link: "https://exemplo.com/x", textoBotao: "Presentinho", estilo: { x: 50, y: 70, scale: 100, cor: "#ffffff" }, estiloMencao: { x: 50, y: 45 }, ...extra });
// Companion falso: responde em ordem e guarda o que recebeu
function companion(respostas) { const chamadas = []; return { chamadas, pedir: async (tipo, resTipo, payload) => { chamadas.push({ tipo, resTipo, payload }); const r = respostas[tipo]; if (r instanceof Error) throw r; return typeof r === "function" ? r(payload) : r; } }; }
const diagComAba = (usuario) => ({ ok: true, selecionada: 7, abas: [{ id: 7, username: usuario }, { id: 8, username: "outra" }] });

test("fila: cada filha sai com o intervalo do Clonador e a menção padrão é a conta mãe (conta reversa)", () => {
  const R = novas();
  assert.deepEqual(R.itens.map((j) => [j.filha.usuario, j.quando - AGORA, j.mencao]), [["costacleidson002", 120000, "cleidsondcosta00".replace("cleidsondcosta00", "cleidsoncosta00")], ["filha_dois", 240000, "cleidsoncosta00"]]);
  assert.equal(R.maeUsuario, "cleidsoncosta00"); assert.equal(proximaDevida(R, AGORA + 1000), null); assert.equal(proximaDevida(R, AGORA + 121000).id, "i1/c1"); assert.equal(proximaDevida(R, AGORA + 999999).id, "i1/c1");
});
test("publica na filha quando a aba do Instagram dela existe: usa a menção escolhida e o mesmo link, estilo e imagem", async () => {
  const R = novas(), j = R.itens[0]; j.mencao = "contareversa";
  const c = companion({ ESTUDIO_STORY_DIAGNOSTICAR: diagComAba("costacleidson002"), ESTUDIO_STORY_PREPARAR: { ok: true, draftId: "d1", tabId: 7 }, ESTUDIO_STORY_PUBLICAR: { published: true, note: "ok" } });
  await publicarReplica(R, j, { pedir: c.pedir, agora: AGORA });
  assert.equal(j.estado, "feito");
  const prep = c.chamadas.find((x) => x.tipo === "ESTUDIO_STORY_PREPARAR").payload;
  assert.equal(prep.tabId, 7); assert.equal(prep.expectedUsername, "costacleidson002"); assert.equal(prep.draft.file, arquivo); assert.equal(prep.draft.link, "https://exemplo.com/x"); assert.equal(prep.draft.buttonText, "Presentinho");
  assert.deepEqual(prep.draft.mention, { username: "contareversa", x: 50, y: 45 }); assert.deepEqual(prep.draft.style, { x: 50, y: 70, scale: 100, cor: "#ffffff" });
  assert.equal(c.chamadas.find((x) => x.tipo === "ESTUDIO_STORY_PUBLICAR").payload.draftId, "d1");
});
test("menção vazia = Story sem menção; menção inválida não chama o Companion", async () => {
  const R = novas(), j = R.itens[0]; j.mencao = "";
  const c = companion({ ESTUDIO_STORY_DIAGNOSTICAR: diagComAba("costacleidson002"), ESTUDIO_STORY_PREPARAR: { ok: true, draftId: "d1", tabId: 7 }, ESTUDIO_STORY_PUBLICAR: { published: true } });
  await publicarReplica(R, j, { pedir: c.pedir }); assert.equal(c.chamadas.find((x) => x.tipo === "ESTUDIO_STORY_PREPARAR").payload.draft.mention, null);
  const k = R.itens[1]; k.mencao = "inválida!"; const c2 = companion({}); await publicarReplica(R, k, { pedir: c2.pedir }); assert.equal(k.estado, "erro"); assert.equal(c2.chamadas.length, 0);
  assert.equal(mencaoValida("@Conta.Certa_1"), true); assert.equal(mencaoValida(""), true); assert.equal(mencaoValida("a b"), false); assert.equal(mencaoValida("x".repeat(31)), false);
});
test("sem a aba da filha (ou aba de outra conta): espera na fila, sem erro, e só tenta de novo depois de 30 s", async () => {
  for (const diag of [{ ok: true, selecionada: null, abas: [{ id: 8, username: "outra" }] }, { ok: true, selecionada: 8, abas: [{ id: 8, username: "outra" }] }, { ok: true, selecionada: null, abas: [] }]) {
    const R = novas(), j = R.itens[0], c = companion({ ESTUDIO_STORY_DIAGNOSTICAR: diag });
    await publicarReplica(R, j, { pedir: c.pedir, agora: AGORA }); assert.equal(j.estado, "sem-conta"); assert.match(j.nota, /@costacleidson002/); assert.equal(c.chamadas.filter((x) => x.tipo === "ESTUDIO_STORY_DIAGNOSTICAR").length, 1);
    assert.equal(pendente(j), true); assert.equal(j.proximaChecagem, AGORA + 30000);
    const T = AGORA + 125000; await publicarReplica(R, j, { pedir: c.pedir, agora: T }); // 2ª tentativa, já na hora da filha
    assert.equal(j.proximaChecagem, T + 30000); assert.equal(proximaDevida(R, T + 1000), null); assert.equal(proximaDevida(R, T + 31000).id, 'i1/c1');
  }
});
test("conta no cofre publica sem aba do Instagram e sem diagnóstico de aba", async () => {
  const R = novas(), j = R.itens[0]; j.mencao = "cleidsoncosta00";
  const c = companion({ ESTUDIO_STORY_COFRE_LISTAR: { ok: true, contas: [{ usuario: "Costacleidson002", temLink: true }] }, ESTUDIO_STORY_PREPARAR: { ok: true, draftId: "cofre-1", tabId: 3 }, ESTUDIO_STORY_PUBLICAR: { published: true, note: "Publicado em @costacleidson002." } });
  await publicarReplica(R, j, { pedir: c.pedir, agora: AGORA });
  assert.equal(j.estado, "feito");
  assert.ok(!c.chamadas.some((x) => x.tipo === "ESTUDIO_STORY_DIAGNOSTICAR"), "conta do cofre não precisa diagnosticar aba");
  const prep = c.chamadas.find((x) => x.tipo === "ESTUDIO_STORY_PREPARAR").payload;
  assert.equal(prep.tabId, null);
  assert.equal(prep.expectedUsername, "costacleidson002");
  assert.equal(prep.draft.link, "https://exemplo.com/x");
});

test("conta fora do cofre continua esperando a aba logada", async () => {
  const R = novas(), j = R.itens[0];
  const c = companion({ ESTUDIO_STORY_COFRE_LISTAR: { ok: true, contas: [{ usuario: "outra.conta" }] }, ESTUDIO_STORY_DIAGNOSTICAR: { ok: true, selecionada: null, abas: [] } });
  await publicarReplica(R, j, { pedir: c.pedir, agora: AGORA });
  assert.equal(j.estado, "sem-conta");
  assert.ok(c.chamadas.some((x) => x.tipo === "ESTUDIO_STORY_DIAGNOSTICAR"));
});

test("ajustes manuais pedem conferência no Instagram antes de publicar; depois publica", async () => {
  const R = novas(), j = R.itens[0];
  const c = companion({ ESTUDIO_STORY_DIAGNOSTICAR: diagComAba("costacleidson002"), ESTUDIO_STORY_PREPARAR: { ok: true, draftId: "d9", tabId: 7, ajustesManuais: true }, ESTUDIO_STORY_PUBLICAR: { published: true } });
  await publicarReplica(R, j, { pedir: c.pedir }); assert.equal(j.estado, "conferir"); assert.ok(!c.chamadas.some((x) => x.tipo === "ESTUDIO_STORY_PUBLICAR"));
  await publicarPreparado(R, j, { pedir: c.pedir }); assert.equal(j.estado, "feito"); assert.equal(c.chamadas.at(-1).payload.draftId, "d9");
});
test("resultados incertos ou com erro não viram 'publicado' e a fila segue", async () => {
  const tentar = async (publicar, prep = { ok: true, draftId: "d", tabId: 7 }) => { const R = novas(), j = R.itens[0]; await publicarReplica(R, j, { pedir: companion({ ESTUDIO_STORY_DIAGNOSTICAR: diagComAba("costacleidson002"), ESTUDIO_STORY_PREPARAR: prep, ESTUDIO_STORY_PUBLICAR: publicar }).pedir }); return j; };
  assert.equal((await tentar({ uncertain: true })).estado, "incerto"); assert.equal((await tentar(new Error("sem resposta"))).estado, "incerto");
  assert.equal((await tentar({ ok: false, note: "Instagram recusou" })).estado, "erro"); assert.equal((await tentar({}, { ok: false, note: "Não achei o botão Criar" })).estado, "erro");
  assert.equal(pendente({ estado: "feito" }), false); assert.equal(pendente({ estado: "erro" }), false);
});
test("a tela mostra cada filha, o estado, a menção editável e escapa o que vem de fora", () => {
  const R = novas(); R.itens[0].estado = "feito"; R.itens[1].usuario = "x"; R.itens[1].filha.usuario = '<img src=x onerror=1>';
  const html = vReplicasStory(R, esc, AGORA);
  assert.match(html, /1 de 2 publicado/); assert.match(html, /Publicado ✓/); assert.match(html, /Na fila/); assert.match(html, /data-replica-mencao="i1\/c1"[^>]*disabled/); assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /data-acao="storyReplicasTodas"/); assert.match(html, /conta mãe @cleidsoncosta00/); assert.equal(vReplicasStory(null, esc), ""); assert.equal(vReplicasStory({ itens: [] }, esc), "");
});
import { resumoReplica } from "../public/js/story-replicas.mjs";
test("resumo para a tela do Clonador: cada estado vira classe, rótulo e detalhe claros", () => {
  const R = novas(), j = R.itens[0];
  assert.deepEqual(resumoReplica(j).slice(0, 2), ["agenda", "Story na fila"]); assert.match(resumoReplica(j)[2], /menção @cleidsoncosta00/);
  j.estado = "sem-conta"; j.nota = "Abra o Instagram logado em @x"; assert.deepEqual(resumoReplica(j), ["espera", "Esperando a conta", "Abra o Instagram logado em @x"]);
  j.estado = "feito"; assert.equal(resumoReplica(j)[0], "ok"); j.estado = "erro"; assert.equal(resumoReplica(j)[0], "erro"); j.estado = "pulado"; assert.equal(resumoReplica(j), null);
});
