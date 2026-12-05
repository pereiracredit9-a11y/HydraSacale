// Chave "repor horário perdido": quando um post da campanha não sai, outro da fila entra no lugar, sem duplicar.
import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import { reporPerdido, reporConta } from "../lib/campaign-repor.mjs";
import { forcarFonteImportada } from "../lib/profile-import.mjs";
import { normalizar } from "../lib/itens.mjs";

const FONTE = "campanha_k";
const agora = () => Date.parse("2026-12-05T15:40:00-03:00");
const item = (id, quando, status, extra = {}) => ({ id, quando, status, legenda: { instagram: "Legenda " + id }, zernio: { postId: "p-" + id }, importacao: { fonte: FONTE }, ...extra });
const base = () => [item("a", "2026-12-05T14:00", "publicado"), item("b", "2026-12-05T15:00", "erro"), item("c", "2026-12-12T09:00", "agendado"), item("z", "2026-12-12T10:00", "agendado")];

function conta(itens, { ligado = true, noPerfil = [{ createdTime: "2026-12-05T17:00:30.000Z", caption: "Legenda a" }], semConferencia = false, falhaAgendar = null } = {}) {
  const agendados = [], cancelados = [];
  const e = {
    config: async () => ({ fuso: "America/Sao_Paulo", compensarPerdidos: ligado }),
    itens: { listar: async () => structuredClone(itens), salvar: async (i) => { itens[itens.findIndex((x) => x.id === i.id)] = structuredClone(i); } },
    cliente: () => ({ ...(semConferencia ? {} : { postsPublicados: async () => ({ posts: noPerfil }) }), apagarPost: async (id) => { cancelados.push(id); } }),
    agendar: async (id, opcoes) => { if (falhaAgendar) throw Error(falhaAgendar); agendados.push([id, opcoes]); itens.find((x) => x.id === id).quando = opcoes.quando; },
  };
  return { e, itens, agendados, cancelados, por: (id) => itens.find((x) => x.id === id) };
}

test("horário que falhou é reposto com o último post da fila, uns minutos à frente", async () => {
  const c = conta(base());
  const r = await reporPerdido(c.e, FONTE, { agora });
  assert.equal(r.resultado, "reposto");
  assert.deepEqual(c.agendados, [["z", { quando: "2026-12-05T15:47", agora: false }]]);
  assert.equal(c.por("b").status, "pronto");
  assert.equal(c.por("b").zernio, null);
  assert.equal(c.por("b").importacao.compensado.por, "z");
  assert.equal(c.por("z").importacao.compensa, "b");
  assert.deepEqual(c.cancelados, ["p-b"]);
  assert.equal((await reporPerdido(c.e, FONTE, { agora })).resultado, "nada");
  assert.equal(c.agendados.length, 1);
});

test("não repõe se o post que falhou aparece no perfil: marca como publicado", async () => {
  const c = conta(base(), { noPerfil: [{ createdTime: "2026-12-05T18:01:00.000Z", caption: "Legenda b" }] });
  assert.equal((await reporPerdido(c.e, FONTE, { agora })).resultado, "jaSaiu");
  assert.equal(c.por("b").status, "publicado");
  assert.equal(c.agendados.length, 0);
});

test("sem conseguir olhar o perfil, ou com um post sem explicação no horário, não publica", async () => {
  const semOlhar = conta(base(), { semConferencia: true });
  assert.equal((await reporPerdido(semOlhar.e, FONTE, { agora })).resultado, "semConferencia");
  const estranho = conta(base(), { noPerfil: [{ createdTime: "2026-12-05T18:02:00.000Z", caption: "outra legenda" }] });
  assert.equal((await reporPerdido(estranho.e, FONTE, { agora })).resultado, "duvida");
  assert.equal(semOlhar.agendados.length + estranho.agendados.length, 0);
});

test("chave desligada, erro recente, post saindo ou horário logo à frente: espera", async () => {
  assert.equal((await reporPerdido(conta(base(), { ligado: false }).e, FONTE, { agora })).resultado, "desligado");
  const recente = base(); recente[1].quando = "2026-12-05T15:30";
  assert.equal((await reporPerdido(conta(recente).e, FONTE, { agora })).resultado, "nada");
  const saindo = base(); saindo[2].status = "publicando";
  assert.equal((await reporPerdido(conta(saindo).e, FONTE, { agora })).resultado, "aguardar");
  const perto = base(); perto[2].quando = "2026-12-05T15:55";
  assert.equal((await reporPerdido(conta(perto).e, FONTE, { agora })).resultado, "aguardar");
});

test("conta quebrada não gasta a fila: reposição que falhou trava as próximas", async () => {
  const c = conta([...base(), item("s", "2026-12-05T13:10", "erro", { importacao: { fonte: FONTE, compensa: "x" } })]);
  assert.equal((await reporPerdido(c.e, FONTE, { agora })).resultado, "parado");
  assert.equal(c.agendados.length, 0);
});

test("se agendar o substituto falhar, as marcas são desfeitas", async () => {
  const c = conta(base(), { falhaAgendar: "limite do Instagram" });
  assert.equal((await reporPerdido(c.e, FONTE, { agora })).resultado, "falhou");
  assert.equal(c.por("b").status, "erro");
  assert.equal(c.por("b").importacao.compensado, undefined);
  assert.equal(c.por("z").importacao.compensa, undefined);
});

test("forçar com a chave ligada repõe o que não foi; as marcas sobrevivem à gravação do item", async () => {
  const c = conta(base());
  const agendarReal = c.e.agendar;
  c.e.agendar = async (id, o) => { if (o.agora) throw Error("Esta publicação pode ter chegado ao Instagram. Confira o perfil antes de tentar de novo."); return agendarReal(id, o); };
  const r = await forcarFonteImportada(c.e, { fonte: FONTE, agora: true }, { agora });
  assert.equal(r.repostos, 1);
  assert.equal(r.erros.length, 0);
  const salvo = normalizar({ id: "2026-12-05-b-abc123", midias: [], importacao: { chave: "a".repeat(64), fonte: FONTE, compensado: { por: "z", em: 5 }, compensa: "y" } }, "2026-12-05-b-abc123");
  assert.deepEqual([salvo.importacao.compensado, salvo.importacao.compensa], [{ por: "z", em: 5 }, "y"]);
});

test("automático por conta: repõe um por vez", async () => {
  assert.equal(await reporConta(conta(base()).e, { agora }), 1);
  assert.equal(await reporConta(conta(base(), { ligado: false }).e, { agora }), 0);
});

test("painel tem a chave de reposição e o botão de forçar só a conta; rotas repõem sozinhas", async () => {
  const d = await fs.readFile(new URL("../public/js/dashboard.mjs", import.meta.url), "utf8");
  assert.match(d, /data-dash-repor=/);
  assert.match(d, /Repor horário perdido com outro post/);
  assert.match(d, /data-dash-forcar-conta=/);
  assert.match(d, /Forçar só esta conta/);
  const s = await fs.readFile(new URL("../server.mjs", import.meta.url), "utf8");
  assert.ok(s.match(/reporSemDerrubar\(/g).length >= 4);
});
