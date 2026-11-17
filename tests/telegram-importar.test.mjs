import test from "node:test";
import assert from "node:assert/strict";
import { codificar, lerEntrada, converter, centavosDe, diasDe } from "../public/js/telegram-importar.mjs";
import { normalizarConfig, compilar, problemas } from "../lib/telegram-motor.mjs";

const T0 = Date.parse("2026-11-17T12:00:00Z"), s = (n) => T0 + n * 1000;
const captura = () => ({ v: 1, bot: "Loja", itens: [
  { d: "marca", t: s(0), sec: "boas" },
  { d: "out", t: s(1), texto: "/start" },
  { d: "in", t: s(2), texto: "Olá! Bem-vindo à loja." },
  { d: "in", t: s(3), texto: "Veja uma amostra", midia: "video" },
  { d: "in", t: s(120), texto: "Gostou? Escolha seu plano" },
  { d: "marca", t: s(125), sec: "planos" },
  { d: "in", t: s(126), texto: "Escolha o seu acesso:", botoes: [{ texto: "VIP Mensal - R$ 49,90" }, { texto: "VIP Vitalício – R$ 149,90" }, { texto: "Pack Verão R$ 19,90" }] },
  { d: "click", t: s(130), texto: "VIP Mensal - R$ 49,90" },
  { d: "in", t: s(131), texto: "Quer levar o Pack Bônus por R$ 10,00?", botoes: [{ texto: "Sim" }, { texto: "Não" }] },
  { d: "in", t: s(140), texto: "Pague o Pix abaixo:\n000201010212265800BR.GOV.BCB.PIX0136abcdef1234567890abcdef12345678905204000053039865802BR" },
  { d: "marca", t: s(141), sec: "entrega" },
  { d: "in", t: s(142), texto: "Pagamento confirmado! Entre: https://t.me/+AbCdEf123" },
  { d: "marca", t: s(143), sec: "upsell" },
  { d: "in", t: s(144), texto: "Quer o pacote extra por R$ 29,90?", botoes: [{ texto: "Quero o Pacote Extra" }, { texto: "Agora não" }] },
  { d: "marca", t: s(145), sec: "entrega" },
  { d: "in", t: s(146), texto: "Extra liberado!" },
  { d: "marca", t: s(147), sec: "downsell" },
  { d: "in", t: s(148), texto: "Última chance: pacote lite por apenas R$ 14,90", botoes: [{ texto: "Quero o lite" }, { texto: "Não" }] },
] });

test("leitura de preços e duração", () => {
  assert.equal(centavosDe("Plano R$ 1.299,90"), 129990); assert.equal(centavosDe("R$ 49"), 4900); assert.equal(centavosDe("sem preço"), 0);
  assert.deepEqual(["Plano 7 dias", "Vitalício", "Mensal", "Anual", "qualquer"].map(diasDe), [7, 0, 30, 365, 30]);
});

test("captura da extensão vira configuração de fluxo (planos, packs, bump, upsell, downsell, entrega)", () => {
  const { config: c, avisos, resumo } = converter(captura());
  assert.deepEqual(c.boasVindas.map((x) => x.tipo), ["mensagem", "midia", "espera", "mensagem"]); // 2 minutos sem mensagens = pausa
  assert.equal(c.boasVindas[2].segundos, 117);
  assert.deepEqual(c.oferta.planos.map((p) => [p.nome, p.centavos, p.dias]), [["VIP Mensal", 4990, 30], ["VIP Vitalício", 14990, 0]]);
  assert.deepEqual(c.oferta.packs.map((p) => [p.nome, p.centavos]), [["Pack Verão", 1990]]);
  assert.equal(c.oferta.texto, "Escolha o seu acesso:"); assert.equal(c.oferta.aoPagar, "Pagamento confirmado! Entre: {link}");
  assert.equal(c.oferta.textoPix, "Pague o Pix abaixo:");
  assert.equal(c.upsell.ativo, true); assert.equal(c.upsell.centavos, 2990); assert.equal(c.upsell.botaoNao, "Agora não"); assert.equal(c.upsell.entrega, "Extra liberado!");
  assert.equal(c.downsell.ativo, true); assert.equal(c.downsell.centavos, 1490);
  assert.equal(resumo.midiasSemArquivo, 1); assert.ok(avisos.some((a) => /mídia/.test(a)));
  const final = normalizarConfig({ versao: 2, ...c }); // o servidor aceita o resultado
  assert.equal(final.oferta.planos.length, 2); assert.equal(final.upsell.nome, "Pacote Extra");
  assert.ok(problemas(compilar(final), { vip_chat_id: "-1" }).some((p) => /Prévia|Boas|envie o arquivo/.test(p)), "a mídia sem arquivo é apontada");
});

test("código de transporte: ida e volta, com acentos", () => {
  const cod = codificar(captura()); assert.match(cod, /^STG1\./);
  assert.equal(lerEntrada(cod).itens[8].texto, "Quer levar o Pack Bônus por R$ 10,00?");
  assert.throws(() => lerEntrada("STG1.@@@"), /Não consegui ler/); assert.throws(() => lerEntrada(""), /Cole o código/); assert.throws(() => lerEntrada("{\"a\":1}"), /Formato não reconhecido/);
});

test("exportação do Telegram Desktop: sem marcadores aproveita boas-vindas e menu de planos", () => {
  const exp = { name: "Loja Bot", type: "bot_chat", messages: [
    { type: "message", date: "2026-11-17T12:00:00", from: "Cleidson", text: "/start" },
    { type: "message", date: "2026-11-17T12:00:01", from: "Loja Bot", text: [{ type: "bold", text: "Oi" }, " tudo bem?"] },
    { type: "message", date: "2026-11-17T12:00:02", from: "Loja Bot", photo: "(File not included)", text: "Olha só" },
    { type: "message", date: "2026-11-17T12:00:03", from: "Loja Bot", text: "Escolha:", inline_bot_buttons: [[{ type: "callback", text: "Semanal R$ 19,90", data: "x" }], [{ type: "callback", text: "Mensal R$ 49,90", data: "y" }]] },
  ] };
  const lido = lerEntrada(JSON.stringify(exp)), { config: c, avisos } = converter(lido);
  assert.equal(lido.itens[0].d, "out"); assert.equal(lido.itens[1].texto, "Oi tudo bem?");
  assert.deepEqual(c.boasVindas.map((x) => x.tipo), ["mensagem", "midia"]);
  assert.deepEqual(c.oferta.planos.map((p) => [p.nome, p.dias]), [["Semanal", 7], ["Mensal", 30]]);
  assert.ok(avisos.some((a) => /Sem marcadores/.test(a)));
});

test("menu com preços no texto e botões sem preço", () => {
  const { config: c } = converter({ itens: [{ d: "in", t: 0, texto: "Planos:\nMensal R$ 30,00\nAnual R$ 250,00", botoes: [{ texto: "Mensal" }, { texto: "Anual" }] }] });
  assert.deepEqual(c.oferta.planos.map((p) => [p.nome, p.centavos, p.dias]), []); // sem marcador nem preço no botão: ainda é boas-vindas
  const r = converter({ itens: [{ d: "marca", sec: "planos" }, { d: "in", t: 0, texto: "Planos:\nMensal R$ 30,00\nAnual R$ 250,00", botoes: [{ texto: "Mensal" }, { texto: "Anual" }] }] });
  assert.deepEqual(r.config.oferta.planos.map((p) => [p.nome, p.centavos, p.dias]), [["Mensal", 3000, 30], ["Anual", 25000, 365]]);
});

test("menu com preços reconhecido mesmo sem marcador de seção", () => {
  const { config: c } = converter({ itens: [{ d: "in", t: 0, texto: "Oi" }, { d: "in", t: 1000, texto: "Planos:", botoes: [{ texto: "Mensal - R$ 49,90" }] }, { d: "marca", sec: "planos" }] });
  assert.deepEqual(c.boasVindas.map((p) => p.texto), ["Oi"]); assert.equal(c.oferta.planos[0].centavos, 4990);
});
