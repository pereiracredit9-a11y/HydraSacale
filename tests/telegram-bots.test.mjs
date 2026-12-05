import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { mkdtempSync } from "node:fs";
import { TelegramBots } from "../lib/telegram-bots.mjs";
import { ErroTelegram } from "../lib/telegram-api.mjs";
import { resumoStarts, elegivel } from "../lib/telegram-starts.mjs";

const OWNER = "11111111-1111-4111-8111-111111111111", INTEG = "22222222-2222-4222-8222-222222222222";
const TOKEN = "123456789:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

function montar() {
  const envios = [], chamadas = [], bloqueados = new Set(); let pago = false, agora = Date.parse("2026-11-17T12:00:00Z"), messageId = 10;
  const api = new Proxy({}, { get: (_, nome) => nome === "then" ? undefined : async (...a) => {
    chamadas.push([nome, ...a]);
    if (nome === "getMe") return { username: "meubot_bot", first_name: "Meu Bot" };
    if (nome === "criarConvite") return { invite_link: "https://t.me/+unico" };
    if (nome === "enviarTexto") { if (bloqueados.has(a[0])) throw Object.assign(new ErroTelegram("bloqueou", 403), { descricao: "Forbidden: bot was blocked by the user" }); envios.push({ chat: a[0], texto: a[1], extra: a[2] }); return {message_id:++messageId}; }
    return {};
  } });
  const manager = { base: { dados: mkdtempSync(path.join(os.tmpdir(), "tg-")) }, cloud: false, db: null, segredo: async () => "s".repeat(40) };
  const integ = { id: INTEG, usuario_id: OWNER, provedor: "nxgate", ativa: true, ambiente: "sandbox" };
  const pg = {
    store: { integracoes: async () => [integ], integracao: async () => integ },
    credenciais: async () => ({ chave: "nxg_test_chave" }),
    makeClient: () => ({
      criar: async ({ centavos, pedido, webhook }) => { chamadas.push(["nx.criar", centavos, pedido, webhook]); return { idTransaction: "TX1", paymentCode: "PIXCOPIA123" }; },
      consultar: async () => ({ transaction_id: "TX1", currency: "BRL", amount: 19.9, status: pago ? "paid" : "waiting" }),
    }),
  };
  const svc = new TelegramBots(manager, pg, { makeApi: () => api, agora: () => new Date(agora) });
  return { svc, envios, chamadas, bloqueados, pagar: () => { pago = true; }, andar: (min) => { agora += min * 60000; } };
}
const FLUXO = { etapas: [
  { tipo: "mensagem", texto: "Oi {nome}" },
  { tipo: "botoes", texto: "Vamos?", botoes: [{ texto: "Sim" }], followups: [{ minutos: 5, texto: "Lembrete" }] },
  { tipo: "pix", titulo: "VIP", centavos: 1990, followups: [{ minutos: 20, texto: "Falta pagar" }] },
  { tipo: "vip", texto: "Entre: {link}" },
], vipDias: 0 };
const upd = (texto, chat = 900, tipo = "private") => ({ message: { text: texto, chat: { id: chat, type: tipo }, from: { first_name: "Ana", username: "ana" } } });

test("ciclo completo pelo serviço: cadastro, vínculo, /start, clique, Pix, webhook e VIP", async () => {
  const { svc, envios, chamadas, pagar, andar } = montar(), O = "https://seuestudio.vercel.app";
  const { bot } = await svc.criar(OWNER, { token: TOKEN, nome: "Teste" }, O);
  assert.equal(bot.username, "meubot_bot");
  const setWebhook = chamadas.find((c) => c[0] === "setWebhook");
  const [, id, segredo] = /telegram\/([^/]+)\/([^/]+)$/.exec(setWebhook[1]);
  assert.equal(id, bot.id);

  await assert.rejects(svc.salvar(OWNER, id, { fluxo: FLUXO, ativo: true }, O), /vincule o grupo/);
  await svc.webhook(id, segredo, segredo, upd(`/vincular ${bot.codigoAdmin}`, -1009, "supergroup"), O);
  assert.equal((await svc.listar(OWNER)).bots[0].vipVinculado, true);
  await svc.salvar(OWNER, id, { fluxo: FLUXO, ativo: true }, O);

  await assert.rejects(svc.webhook(id, segredo, "errado", upd("/start"), O), /não autorizado/i);
  await svc.webhook(id, segredo, segredo, upd("/start"), O);
  assert.ok(envios.some((e) => e.texto === "Oi Ana"));
  await svc.webhook(id, segredo, segredo, { callback_query: { id: "cb", data: "c:1", message: { chat: { id: 900 }, message_id: 7 } } }, O);
  const pix = chamadas.find((c) => c[0] === "nx.criar");
  assert.equal(pix[1], 1990);
  assert.match(pix[3], new RegExp(`/api/webhooks/telegram/pix/${id}/${segredo}$`));
  assert.match(envios.at(-1).texto, /PIXCOPIA123/);

  andar(21); await svc.processarPendentes(O);
  assert.ok(envios.some((e) => e.texto === "Falta pagar"));

  // aviso de pagamento ainda sem confirmação na NxGate: nada liberado
  const corpo = { type: "QR_CODE_COPY_AND_PASTE_PAID", data: { tx_id: "TX1" } };
  await svc.webhookPix(id, segredo, corpo, O);
  assert.ok(!envios.some((e) => /t\.me\/\+unico/.test(e.texto)));
  const vendas = []; svc.aoPagar = async (v) => { vendas.push(v); };
  pagar();
  await svc.webhookPix(id, segredo, corpo, O);
  assert.match(envios.at(-1).texto, /https:\/\/t\.me\/\+unico/);
  const n = envios.length; await svc.webhookPix(id, segredo, corpo, O); // duplicado
  assert.equal(envios.length, n);
  assert.equal(vendas.length, 1);                                                                      // venda avisada uma vez, mesmo com o aviso duplicado
  assert.equal(vendas[0].usuario_id, OWNER);assert.equal(vendas[0].centavos, 1990);assert.match(vendas[0].titulo, /meubot_bot/);

  const r = await svc.leads(OWNER, id);
  assert.equal(r.resumo.pagos, 1); assert.equal(r.resumo.receitaCentavos, 1990);
  await assert.rejects(svc.leads("99999999-9999-4999-8999-999999999999", id), /não encontrado/i);
});

test("botão 'Já paguei' consulta a NxGate e só libera se estiver pago", async () => {
  const { svc, envios, pagar } = montar(), O = "https://x.vercel.app";
  const { bot } = await svc.criar(OWNER, { token: TOKEN }, O);
  const row = await svc.store.bot(bot.id);
  row.vip_chat_id = "-1"; row.ativo = true; row.fluxo = { etapas: [{ tipo: "pix", centavos: 1990 }, { tipo: "vip", texto: "{link}" }] }; await svc.store.salvarBot(row);
  await svc.webhook(row.id, row.segredo, row.segredo, upd("/start"), O);
  const clique = { callback_query: { id: "p", data: "p:0", message: { chat: { id: 900 }, message_id: 1 } } };
  await svc.webhook(row.id, row.segredo, row.segredo, clique, O);
  assert.match(envios.at(-1).texto, /Ainda não identificamos/);
  pagar(); await svc.webhook(row.id, row.segredo, row.segredo, clique, O);
  assert.match(envios.at(-1).texto, /t\.me\/\+unico/);
});

test("token inválido e limite de bots", async () => {
  const { svc } = montar();
  await assert.rejects(svc.criar(OWNER, { token: "abc" }, "https://x.app"), /token parece inválido/);
});

test("rastreia /start e faz follow-up em massa só uma vez por pessoa, com botão de volta ao funil", async () => {
  const { svc, envios, bloqueados } = montar(), O = "https://x.vercel.app";
  const { bot } = await svc.criar(OWNER, { token: TOKEN }, O);
  const { fluxo } = await svc.criarFluxo(OWNER, { nome: "F", config: { versao: 1, etapas: [{ tipo: "mensagem", texto: "Oi" }] } });
  const row = await svc.store.bot(bot.id);
  row.fluxo_id = fluxo.id; row.ativo = true; row.vip_chat_id = "-1"; await svc.store.salvarBot(row);
  const start = (chat, arg = "") => svc.webhook(row.id, row.segredo, row.segredo, { message: { text: "/start " + arg, chat: { id: chat, type: "private" }, from: { first_name: "Ana Maria", username: "u" + chat } } }, O);
  await start(901, "anuncio1"); await start(902, "anuncio1"); await start(903); await start(901, "anuncio1"); // 901 reiniciou
  let a = await svc.analise(OWNER, fluxo.id);
  assert.equal(a.starts.total, 3); assert.equal(a.starts.hoje, 3); assert.equal(a.starts.reinicios, 1);
  assert.deepEqual(a.starts.origens.map((o) => [o.origem, o.starts]), [["anuncio1", 2], ["(direto)", 1]]);
  assert.equal(a.followup.audiencias.semCompra, 3);

  bloqueados.add("903");
  const corpo = { filtro: "semCompra", campanha: "camp-1", texto: "Volta, {nome}!", botao: "Ver oferta", lote: 2 };
  const r1 = await svc.enviarFollowup(OWNER, fluxo.id, corpo);
  assert.equal(r1.enviados + r1.bloqueados, 2); assert.equal(r1.restantes, 1); assert.equal(r1.concluido, false);
  const r2 = await svc.enviarFollowup(OWNER, fluxo.id, corpo);
  assert.equal(r2.concluido, true);
  const msgs = envios.filter((e) => e.texto === "Volta, Ana!");
  assert.equal(msgs.length, 2);
  assert.deepEqual(msgs[0].extra.reply_markup.inline_keyboard[0][0], { text: "Ver oferta", callback_data: "s:r" });
  const r3 = await svc.enviarFollowup(OWNER, fluxo.id, corpo); // mesma campanha: ninguém recebe de novo
  assert.equal(r3.enviados, 0); assert.equal(r3.restantes, 0);
  assert.equal((await svc.store.lead(row.id, 903)).estado.status, "bloqueado");

  await svc.webhook(row.id, row.segredo, row.segredo, { callback_query: { id: "c", data: "s:r", message: { chat: { id: 901 }, message_id: 5 } } }, O);
  a = await svc.analise(OWNER, fluxo.id);
  assert.equal(a.followup.voltaram, 1); assert.equal(a.followup.campanhas[0].id, "camp-1");
  assert.equal((await svc.store.lead(row.id, 901)).estado.rmk["camp-1"] !== undefined, true); // a marca da campanha sobrevive ao reinício
  await assert.rejects(svc.enviarFollowup(OWNER, fluxo.id, { ...corpo, texto: "" }), /Escreva a mensagem/);
  await assert.rejects(svc.enviarFollowup(OWNER, fluxo.id, { ...corpo, filtro: "x" }), /Escolha para quem/);
});

test("público do follow-up: compradores e quem ainda está conversando ficam de fora", () => {
  const agora = Date.parse("2026-11-19T15:00:00Z"), iso = (h) => new Date(agora - h * 3600_000).toISOString();
  const L = (id, h, estado = {}) => ({ id, criado_em: iso(h), atualizado_em: iso(h), estado });
  const ctx = { pagantes: new Set(["p"]), comPix: new Set(["x", "p"]), minHoras: 2, campanha: "c", agora };
  assert.equal(elegivel(L("p", 5), "semCompra", ctx), false);
  assert.equal(elegivel(L("a", 1), "semCompra", ctx), false); // mexeu há 1h
  assert.equal(elegivel(L("a", 5), "semCompra", ctx), true);
  assert.equal(elegivel(L("x", 5), "semPix", ctx), false); assert.equal(elegivel(L("x", 5), "pixPendente", ctx), true);
  assert.equal(elegivel(L("b", 5, { status: "bloqueado" }), "todos", ctx), false);
  assert.equal(elegivel(L("d", 5, { rmk: { c: iso(1) } }), "todos", ctx), false);
  const r = resumoStarts([L("a", 1), L("b", 30, { origem: "x" }), L("c", 24 * 20)], new Set(["b"]), agora);
  assert.equal(r.total, 3); assert.equal(r.d7, 2); assert.equal(r.d30, 3); assert.equal(r.origens.find((o) => o.origem === "x").conversao, 100);
  assert.equal(r.porHora.reduce((s, n) => s + n, 0), r.hoje);
});
test("/vincular em grupo cheio: o dono vincula sem digitar o código, estranho é ignorado e código à vista é apagado", async () => {
  const { svc, chamadas } = montar(), O = "https://seuestudio.vercel.app";
  const { bot } = await svc.criar(OWNER, { token: TOKEN, nome: "Teste" }, O);
  const [, id, segredo] = /telegram\/([^/]+)\/([^/]+)$/.exec(chamadas.find((c) => c[0] === "setWebhook")[1]);
  const grupo = (texto, de, mid = 5) => ({ message: { message_id: mid, text: texto, chat: { id: -1009, type: "supergroup" }, from: { id: de, first_name: "X" } } });
  const vinculado = async () => (await svc.listar(OWNER)).bots[0].vipVinculado;
  await svc.webhook(id, segredo, segredo, { message: { text: `/admin ${bot.codigoAdmin}`, chat: { id: 900, type: "private" }, from: { id: 900, first_name: "Dono" } } }, O);
  await svc.webhook(id, segredo, segredo, grupo("/vincular", 777), O);
  assert.equal(await vinculado(), false, "um estranho sem código não vincula nada");
  await svc.webhook(id, segredo, segredo, grupo("/vincular", 900), O);
  assert.equal(await vinculado(), true, "o dono (mesmo id do /admin) vincula sem código");
  assert.equal(chamadas.filter((c) => c[0] === "apagarMensagem").length, 0, "sem código à vista não há o que apagar");
  const t = montar(), r = await t.svc.criar(OWNER, { token: TOKEN, nome: "Outro" }, O);
  const [, id2, seg2] = /telegram\/([^/]+)\/([^/]+)$/.exec(t.chamadas.find((c) => c[0] === "setWebhook")[1]);
  await t.svc.webhook(id2, seg2, seg2, grupo(`/vincular ${r.bot.codigoAdmin}`, 555, 9), O);
  assert.equal((await t.svc.listar(OWNER)).bots[0].vipVinculado, true, "o código continua valendo");
  assert.deepEqual(t.chamadas.find((c) => c[0] === "apagarMensagem").slice(1), [-1009, 9], "o código digitado no grupo é apagado");
});

test('cron concorrente reserva o contato uma vez; bot pausado não envia follow-up',async()=>{
 const {svc,envios,andar}=montar(),O='https://example.com',{bot}=await svc.criar(OWNER,{token:TOKEN},O),row=await svc.store.bot(bot.id);row.ativo=true;row.fluxo={etapas:[{tipo:'pix',centavos:1990,followups:[{minutos:5,texto:'Pagamento pendente'}]}]};await svc.store.salvarBot(row);await svc.webhook(row.id,row.segredo,row.segredo,upd('/start'),O);andar(6);
 const outro=new TelegramBots(svc.m,svc.pg,{store:svc.store,makeApi:svc.makeApi,agora:svc.agora});await Promise.all([svc.processarPendentes(O),outro.processarPendentes(O)]);assert.equal(envios.filter(e=>e.texto==='Pagamento pendente').length,1);
 row.ativo=false;await svc.store.salvarBot(row);const lead=await svc.store.lead(row.id,900);lead.estado.feitos=0;lead.proximo_em=new Date(+svc.agora()-1000).toISOString();await svc.store.salvarLead(lead);await svc.processarPendentes(O);assert.equal(envios.filter(e=>e.texto==='Pagamento pendente').length,1);
});

test('conversa registra mensagens, permite resposta manual e executa as duas perguntas pós-compra',async()=>{
  const {svc,envios,pagar,andar}=montar(),O='https://example.com',{bot}=await svc.criar(OWNER,{token:TOKEN},O),row=await svc.store.bot(bot.id);
  row.ativo=true;row.fluxo={etapas:[{tipo:'pix',centavos:1990},{tipo:'mensagem',texto:'Compra recebida'}],fetiche:{ativo:true,atrasoMin:2,pergunta:'Qual desejo você tem?',perguntaValor:'Quanto pagaria?'}};await svc.store.salvarBot(row);
  const mensagem=(texto,id)=>({message:{message_id:id,date:Math.floor(+svc.agora()/1000),text:texto,chat:{id:900,type:'private'},from:{first_name:'Ana',username:'ana'}}});
  await svc.webhook(row.id,row.segredo,row.segredo,mensagem('/start',1),O);
  pagar();await svc.webhookPix(row.id,row.segredo,{type:'QR_CODE_COPY_AND_PASTE_PAID',data:{tx_id:'TX1'}},O);
  let lead=await svc.store.lead(row.id,900);assert.equal(lead.estado.fetiche.etapa,'agendado');
  andar(1);await svc.processarPendentes(O);assert.equal(envios.filter(x=>x.texto==='Qual desejo você tem?').length,0);
  andar(1);await svc.processarPendentes(O);assert.equal(envios.filter(x=>x.texto==='Qual desejo você tem?').length,1);
  await svc.webhook(row.id,row.segredo,row.segredo,mensagem('Uma fantasia personalizada',2),O);
  await svc.webhook(row.id,row.segredo,row.segredo,mensagem('Uma fantasia personalizada',2),O);
  await svc.webhook(row.id,row.segredo,row.segredo,mensagem('R$ 250',3),O);
  lead=await svc.store.lead(row.id,900);assert.equal(lead.estado.fetiche.resposta,'Uma fantasia personalizada');assert.equal(lead.estado.fetiche.valor,'R$ 250');
  const conversa=await svc.conversa(OWNER,row.id,lead.id);assert.ok(conversa.mensagens.some(x=>x.texto==='Uma fantasia personalizada'));assert.ok(conversa.mensagens.some(x=>x.texto==='Qual desejo você tem?'));
  await svc.enviarConversa(OWNER,row.id,lead.id,'Obrigado pela resposta');assert.ok((await svc.conversa(OWNER,row.id,lead.id)).mensagens.some(x=>x.texto==='Obrigado pela resposta'));
  await assert.rejects(svc.conversa('99999999-9999-4999-8999-999999999999',row.id,lead.id),/não encontrado/i);
});
