import test from "node:test";
import assert from "node:assert/strict";
import { Motor, normalizarEtapas, normalizarFluxo, problemas } from "../lib/telegram-motor.mjs";

function falsos() {
  const envios = []; let relogio = Date.parse("2026-11-17T12:00:00Z");
  const api = {
    enviarTexto: async (chat, texto, extra) => { envios.push({ t: "texto", chat, texto, extra }); },
    enviarMidia: async (chat, tipo, m, leg) => { envios.push({ t: "midia", chat, tipo, m, leg }); },
    criarConvite: async () => ({ invite_link: "https://t.me/+abc" }),
    removerMembro: async (c, u) => { envios.push({ t: "remover", c, u }); },
  };
  const pix = { criar: async ({ centavos, etapa }) => ({ pedidoId: "ped-1", codigo: "000201PIXCODE", centavos, etapa }) };
  const mover = (min) => { relogio += min * 60000; };
  const motor = (etapas, extra = {}) => new Motor({ bot: { vip_chat_id: "-100", fluxo: normalizarFluxo({ etapas, ...extra }) }, api, pix, agora: () => new Date(relogio) });
  return { envios, motor, mover };
}
const lead = () => ({ id: "l1", chat_id: "55", nome: "Maria Silva", estado: {} });
const FUNIL = [
  { tipo: "mensagem", texto: "Oi {nome}!" },
  { tipo: "midia", texto: "Olha isso", midia: { tipo: "video", url: "https://exemplo.com/a.mp4" } },
  { tipo: "botoes", texto: "Quer entrar?", botoes: [{ texto: "Quero" }], followups: [{ minutos: 10, texto: "Ainda aí?" }] },
  { tipo: "pix", titulo: "VIP", centavos: 4990, texto: "Pague:", followups: [{ minutos: 30, texto: "Seu Pix vai expirar" }] },
  { tipo: "vip", texto: "Acesso: {link}" },
];

test("funil completo: mensagem, mídia, botão, Pix, pagamento e link VIP", async () => {
  const { envios, motor } = falsos(), m = motor(FUNIL), l = lead();
  await m.iniciar(l);
  assert.equal(envios[0].texto, "Oi Maria!");
  assert.equal(envios[1].t, "midia");
  assert.equal(l.estado.status, "clique");
  assert.equal(envios.length, 3);
  await m.clicar(l, 2);
  assert.equal(l.estado.status, "pix");
  assert.match(envios.at(-1).texto, /000201PIXCODE/);
  assert.match(envios.at(-1).texto, /R\$\s?49,90/);
  await m.pago(l, { id: "ped-1", etapa: 3 });
  assert.equal(l.estado.status, "fim");
  assert.match(envios.at(-1).texto, /https:\/\/t\.me\/\+abc/);
  const antes = envios.length;
  await m.pago(l, { id: "ped-1", etapa: 3 }); // webhook repetido não libera de novo
  assert.equal(envios.length, antes);
});

test("clique repetido ou de botão antigo é ignorado", async () => {
  const { envios, motor } = falsos(), m = motor(FUNIL), l = lead();
  await m.iniciar(l); await m.clicar(l, 2);
  const n = envios.length; await m.clicar(l, 2); await m.clicar(l, 0);
  assert.equal(envios.length, n);
});

test("follow-up sai no tempo certo, uma vez, e reenvia o Pix", async () => {
  const { envios, motor, mover } = falsos(), m = motor(FUNIL), l = lead();
  await m.iniciar(l);
  assert.ok(l.proximo_em);
  mover(5); await m.tempo(l); assert.equal(envios.filter((e) => e.texto === "Ainda aí?").length, 0);
  mover(6); await m.tempo(l); assert.equal(envios.filter((e) => e.texto === "Ainda aí?").length, 1);
  await m.tempo(l); assert.equal(envios.filter((e) => e.texto === "Ainda aí?").length, 1);
  assert.equal(l.proximo_em, null);
  await m.clicar(l, 2); mover(31); await m.tempo(l);
  assert.equal(envios.filter((e) => e.texto === "Seu Pix vai expirar").length, 1);
  assert.match(envios.at(-1).texto, /000201PIXCODE/);
});

test("espera pausa o funil e o relógio retoma", async () => {
  const { envios, motor, mover } = falsos(), m = motor([{ tipo: "mensagem", texto: "A" }, { tipo: "espera", minutos: 15 }, { tipo: "mensagem", texto: "B" }]), l = lead();
  await m.iniciar(l); assert.equal(l.estado.status, "espera"); assert.equal(envios.length, 1);
  mover(16); await m.tempo(l); assert.equal(envios.at(-1).texto, "B"); assert.equal(l.estado.status, "fim");
});

test("acesso VIP expira e remove a pessoa do grupo", async () => {
  const { envios, motor, mover } = falsos(), m = motor([{ tipo: "vip", texto: "{link}" }], { vipDias: 30 }), l = lead();
  await m.iniciar(l); assert.ok(l.estado.vipExpiraEm); assert.equal(l.proximo_em, l.estado.vipExpiraEm);
  mover(60 * 24 * 31); await m.tempo(l);
  assert.ok(envios.some((e) => e.t === "remover" && e.u === 55));
  assert.equal(l.proximo_em, null);
});

test("bloqueio pelo usuário (403) encerra sem erro; falha temporária tenta de novo", async () => {
  const { motor } = falsos(), m = motor([{ tipo: "mensagem", texto: "A" }]);
  m.api.enviarTexto = async () => { throw Object.assign(new Error("x"), { codigo: 403 }); };
  const l = lead(); await m.iniciar(l); assert.equal(l.estado.status, "bloqueado"); assert.equal(l.proximo_em, null);
  m.api.enviarTexto = async () => { throw Object.assign(new Error("rede"), { codigo: 503 }); };
  const l2 = lead(); await m.iniciar(l2); assert.equal(l2.estado.status, "rodando"); assert.ok(l2.proximo_em);
});

test("normalização e validação do funil", () => {
  const e = normalizarEtapas([{ tipo: "xyz" }, { tipo: "pix", centavos: 5 }, { tipo: "botoes", texto: "x", botoes: [{ texto: "" }, { texto: "Ok", url: "http://inseguro" }] }, { tipo: "midia", midia: { tipo: "foto", url: "http://x.com/a.jpg" } }]);
  assert.equal(e.length, 3);
  assert.equal(e[0].centavos, 100);
  assert.equal(e[1].botoes.length, 1); assert.equal(e[1].botoes[0].url, "");
  const p = problemas({ etapas: [...e, { tipo: "vip", texto: "" }] }, {});
  assert.ok(p.some((x) => /envie o arquivo/.test(x)) && p.some((x) => /vincule o grupo/.test(x)));
  assert.deepEqual(problemas({ etapas: [] }, {}), ["Adicione ao menos uma mensagem de boas-vindas ou um plano."]);
});
