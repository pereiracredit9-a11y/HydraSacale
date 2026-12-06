// SAMUCA 05/12: horário sem post tem de entrar na fila e tentar de novo em 10 min, em ordem, sem rajada;
// conta restrita pela Meta não fica sendo martelada.
import test from "node:test";
import assert from "node:assert/strict";
import { reporPerdido, reporConta } from "../lib/campaign-repor.mjs";
import { linhaAgenda } from "../lib/contexto-agenda.mjs";
import { fixture, connection, postBody } from "./helpers/instagram-provider-fixture.mjs";

const FONTE = "campanha_k";
const T = (h) => Date.parse(`2026-12-05T${h}:00-03:00`);
const item = (id, hora, status, extra = {}, imp = {}) => ({ id, quando: hora.includes("T") ? hora : "2026-12-05T" + hora, status, legenda: { instagram: "Legenda " + id }, zernio: { postId: "p-" + id }, importacao: { fonte: FONTE, ...imp }, ...extra });
const fila = () => ["x", "y", "z"].map((id, n) => item(id, `2026-12-12T0${n + 7}:00`, "agendado"));
const post = (h, caption = "outra") => ({ createdTime: new Date(T(h)).toISOString(), caption });

function conta(itens, noPerfil = [post("14:00")], extra = {}) {
  let cfg = { fuso: "America/Sao_Paulo", compensarPerdidos: true, ...extra };
  const agendados = [];
  const e = {
    config: async () => structuredClone(cfg), gravarConfig: async (c) => { cfg = structuredClone(c); },
    itens: { listar: async () => structuredClone(itens), salvar: async (i) => { itens[itens.findIndex((x) => x.id === i.id)] = structuredClone(i); } },
    cliente: () => ({ postsPublicados: async () => ({ posts: noPerfil }), apagarPost: async () => {} }),
    agendar: async (id, o) => { agendados.push(id); const i = itens.find((x) => x.id === id); i.quando = o.quando; i.status = "agendado"; i.zernio = { postId: "n-" + id }; },
  };
  return { e, itens, noPerfil, agendados, cfg: () => cfg, por: (id) => itens.find((x) => x.id === id) };
}
const repor = (c, h) => reporPerdido(c.e, FONTE, { agora: () => T(h) });

test("campanha de 1/h: na hora do próximo post espera, marca a volta para +10 min e então repõe", async () => {
  const c = conta([item("a", "14:00", "publicado"), item("b", "15:00", "erro"), item("c", "16:00", "agendado"), ...fila()]);
  assert.equal(await reporConta(c.e, { agora: () => T("16:00") }), 0);
  assert.equal(c.cfg().reporProximo, T("16:10"));
  c.por("c").status = "erro";
  assert.equal(await reporConta(c.e, { agora: () => T("16:10") }), 1);
  assert.deepEqual(c.agendados, ["z"]);
  assert.equal(c.por("z").importacao.compensa, "b", "o horário mais antigo primeiro");
});

test("vários horários perdidos entram na fila em ordem, um por vez, 10 min entre eles", async () => {
  const c = conta([item("a", "14:00", "publicado"), item("b", "15:00", "erro"), item("c", "16:00", "erro"), ...fila()]);
  assert.equal((await repor(c, "16:20")).resultado, "reposto");
  assert.equal((await repor(c, "16:25")).resultado, "aguardar");
  c.noPerfil.push(post("16:28", "Legenda z")); c.por("z").status = "publicado";
  assert.equal((await repor(c, "16:40")).resultado, "reposto");
  assert.deepEqual(c.agendados, ["z", "y"]);
  c.noPerfil.push(post("16:48", "Legenda y")); c.por("y").status = "publicado";
  assert.equal((await repor(c, "16:59")).resultado, "coberto");
});

test("substituto que falhou é tentado de novo 10 min depois; na 2ª falha entra outro conteúdo; teto de 3 no dia", async () => {
  const c = conta([item("a", "14:00", "publicado"), item("b", "15:00", "erro"), ...fila()]);
  const falhar = (id) => { c.por(id).status = "erro"; c.por(id).erro = "O Instagram não respondeu."; };
  await repor(c, "15:10"); falhar("z");
  assert.equal((await repor(c, "15:19")).resultado, "aguardar");
  assert.equal((await repor(c, "15:28")).resultado, "reposto"); falhar("z");
  assert.equal((await repor(c, "15:46")).resultado, "reposto"); falhar("y");
  assert.equal((await repor(c, "16:05")).resultado, "limite");
  assert.deepEqual(c.agendados, ["z", "z", "y"]);
  assert.equal(c.por("z").status, "pronto");
});

test("provedor diz publicado mas o perfil não mostra: o automático repõe", async () => {
  const c = conta([item("a", "14:00", "publicado"), item("b", "15:00", "publicado"), ...fila()]);
  assert.equal(await reporConta(c.e, { agora: () => T("15:10") }), 1);
  assert.equal(c.por("b").status, "publicado");
  assert.deepEqual(c.agendados, ["z"]);
});

test("tudo no perfil: não publica nada e só volta 10 min depois do próximo horário", async () => {
  const c = conta([item("a", "14:00", "publicado"), item("c", "16:00", "agendado"), ...fila()]);
  assert.equal(await reporConta(c.e, { agora: () => T("14:10") }), 0);
  assert.equal(c.cfg().reporProximo, T("16:10"));
});

test("post preso em 'publicando' só segura a fila por 20 min", async () => {
  const base = () => [item("a", "14:00", "publicado"), item("b", "15:00", "publicando"), ...fila()];
  assert.equal((await repor(conta(base()), "15:15")).resultado, "aguardar");
  assert.equal((await repor(conta(base()), "15:25")).resultado, "reposto");
});

test("teto diário de tentativas", async () => {
  const c = conta([item("a", "14:00", "publicado"), item("b", "15:00", "erro"), ...fila()], undefined, { reporTentativas: Array.from({ length: 12 }, (_, n) => ({ id: "q" + n, em: T("10:00") + n })) });
  assert.equal((await repor(c, "15:30")).resultado, "limite");
  assert.equal(c.agendados.length, 0);
});

test("conta restrita pela Meta: não gasta a fila; volta a repor quando um post sair", async () => {
  const restrito = { erro: "A Meta restringiu esta conta (The Instagram account is restricted.)." };
  const c = conta([item("a", "14:00", "publicado"), item("b", "15:00", "erro", restrito), item("c", "16:00", "agendado"), ...fila()]);
  const r = await repor(c, "15:30");
  assert.equal(r.resultado, "restrita"); assert.match(r.erro, /Meta restringiu/);
  assert.equal(c.agendados.length, 0);
  c.por("c").status = "publicado"; c.noPerfil.push(post("16:01", "Legenda c"));
  assert.equal((await repor(c, "16:15")).resultado, "reposto");
});

test("o índice do pg_cron acorda a conta na hora da conferência", () => {
  const ctx = { officialConnectionId: "x" }, config = { compensarPerdidos: true, reporProximo: T("16:10"), officialState: { posts: { p: { status: "scheduled", body: { scheduledFor: "2026-12-05T17:00:00" } } } } };
  assert.equal(linhaAgenda(ctx, { config, itens: [] }).proximo_oficial, new Date(T("16:10")).toISOString());
  assert.equal(linhaAgenda(ctx, { config: { ...config, compensarPerdidos: false }, itens: [] }).proximo_oficial, new Date(T("17:00")).toISOString());
});

test("restrição da Meta não dispara nova tentativa automática", async (t) => {
  const f = await fixture(t, { respond: (u, init) => (init.method === "POST" && u.pathname.endsWith("/media") ? new Response('{"error":{"message":"The Instagram account is restricted."}}', { status: 400 }) : undefined) });
  await f.adapter.estudio.gravarConfig({ ...(await f.adapter.estudio.config()), forcarFalhas: true });
  const { post: p } = await f.adapter.criarPost(postBody(connection.instagram_user_id), "r");
  await f.adapter.lerPost(p._id);
  const salvo = (await f.adapter.state()).posts[p._id];
  assert.equal(salvo.status, "failed");
  assert.match(salvo.error, /A Meta restringiu esta conta/);
  assert.ok(!salvo.tentativas);
});
