import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { MotorGrafo, normalizarGrafoConfig, compilarGrafo, problemasGrafo } from "../lib/telegram-grafo.mjs";
import { normalizarConfig, normalizarFluxo, problemas } from "../lib/telegram-motor.mjs";
import { organizar, LARG_NO, alturaEstimada } from "../public/js/grafo-layout.mjs";
import { converterShark, ehFluxoShark, codificarShark, decodificarShark, ehCodigoInterno } from "../public/js/shark-importar.mjs";
import { baixarPublico, ipPrivado } from "../lib/baixar-publico.mjs";

const T0 = Date.parse("2026-11-17T12:00:00Z");
function falsos(config, { orcamentoMs } = {}) {
  const envios = [], dormidos = []; let relogio = T0, convites = 0;
  const api = {
    enviarTexto: async (chat, texto, extra) => { envios.push({ t: "texto", texto, extra }); },
    enviarMidia: async (chat, tipo, m, leg) => { envios.push({ t: "midia", tipo, m, leg }); },
    acaoChat: async (chat, acao) => { envios.push({ t: "acao", acao }); },
    criarConvite: async () => ({ invite_link: "https://t.me/+g" + (++convites) }),
    removerMembro: async (c, u) => { envios.push({ t: "remover", u }); },
  };
  const pedidos = [], pix = { criar: async ({ centavos, etapa, descricao }) => { const p = { pedidoId: "ped-" + (pedidos.length + 1), codigo: "PIX" + (pedidos.length + 1), centavos, etapa, descricao }; pedidos.push(p); return p; } };
  const motor = () => new MotorGrafo({ bot: { vip_chat_id: "-100", fluxo: normalizarFluxo(config) }, api, pix, agora: () => new Date(relogio), dormir: async (ms) => { dormidos.push(ms); }, ...(orcamentoMs !== undefined ? { orcamentoMs } : {}) });
  return { envios, pedidos, dormidos, motor, andar: (seg) => { relogio += seg * 1000; }, textos: () => envios.filter((e) => e.t === "texto").map((e) => e.texto) };
}
const lead = () => ({ id: "l1", chat_id: "55", nome: "Maria Silva", estado: {} });
const g = (nos, arestas, extra = {}) => ({ versao: 3, ...extra, grafo: { inicio: nos[0].id, nos, arestas } });
const A = (de, para, porta = "") => ({ de, para, porta });

test("normalização do grafo: ids, portas únicas, ligações órfãs e limites", () => {
  const c = normalizarGrafoConfig(g([{ id: "a", tipo: "inicio" }, { id: "b", tipo: "mensagem", texto: "oi" }, { id: "b", tipo: "mensagem", texto: "repetido" }, { id: "x y", tipo: "mensagem" }, { id: "p", tipo: "pix", centavos: 5, dias: 99999 }],
    [A("a", "b"), A("a", "p"), A("b", "nao-existe"), A("a", "b", "ok")]));
  assert.deepEqual(c.grafo.nos.map((n) => n.id), ["a", "b", "p"]);
  assert.deepEqual(c.grafo.arestas, [{ de: "a", para: "b", porta: "" }, { de: "a", para: "b", porta: "ok" }]); // a mesma porta não liga a dois destinos
  assert.equal(c.grafo.nos[2].centavos, 100); assert.equal(c.grafo.nos[2].dias, 0); // mínimo do Pix e 99999 = vitalício
  assert.equal(normalizarConfig(g([{ id: "a", tipo: "inicio" }], [])).versao, 3);
});

test("espera por resposta: responder segue por 'ok'; sem resposta o relógio segue por 'tempo'", async () => {
  const cfg = g([{ id: "s", tipo: "inicio" }, { id: "q", tipo: "resposta", texto: "Tudo bem?", timeoutSeg: 60 }, { id: "ok", tipo: "mensagem", texto: "Que bom, {nome}!" }, { id: "no", tipo: "mensagem", texto: "Sumiu?" }, { id: "fim", tipo: "mensagem", texto: "Tchau" }],
    [A("s", "q"), A("q", "ok", "ok"), A("q", "no", "tempo"), A("ok", "fim"), A("no", "fim")]);
  const a = falsos(cfg), m = a.motor(), l = lead();
  await m.iniciar(l);
  assert.deepEqual(a.textos(), ["Tudo bem?"]); assert.equal(l.estado.status, "resposta"); assert.equal(l.proximo_em, new Date(T0 + 60000).toISOString());
  assert.equal(await m.responder(l, "sim!"), true); assert.deepEqual(a.textos(), ["Tudo bem?", "Que bom, Maria!", "Tchau"]); assert.equal(l.estado.status, "fim"); assert.equal(l.estado.respondeu, true);
  assert.equal(await m.responder(l, "de novo"), false); // fora da espera, é ignorado

  const b = falsos(cfg), mb = b.motor(), lb = lead();
  await mb.iniciar(lb); b.andar(30); await mb.tempo(lb); assert.equal(lb.estado.status, "resposta"); // ainda dentro do prazo
  b.andar(31); await mb.tempo(lb); assert.deepEqual(b.textos(), ["Tudo bem?", "Sumiu?", "Tchau"]); assert.equal(lb.estado.status, "fim");
});

test("pausas e 'digitando': curtas dormem na hora; as que passam do orçamento são agendadas e retomadas", async () => {
  const cfg = g([{ id: "s", tipo: "inicio" }, { id: "d", tipo: "digitando", segundos: 4, acao: "record_voice" }, { id: "m1", tipo: "mensagem", texto: "um" }, { id: "p", tipo: "pausa", segundos: 40 }, { id: "m2", tipo: "mensagem", texto: "dois" }],
    [A("s", "d"), A("d", "m1"), A("m1", "p"), A("p", "m2")]);
  const a = falsos(cfg), m = a.motor(), l = lead();
  await m.iniciar(l);
  assert.deepEqual(a.dormidos, [4000]); assert.deepEqual(a.envios.filter((e) => e.t === "acao"), [{ t: "acao", acao: "record_voice" }]);
  assert.deepEqual(a.textos(), ["um"]); assert.equal(l.estado.status, "espera"); assert.equal(l.estado.retomarEm, new Date(T0 + 40000).toISOString());
  a.andar(41); await a.motor().tempo(l); assert.deepEqual(a.textos(), ["um", "dois"]); assert.equal(l.estado.status, "fim"); // retoma do bloco seguinte, sem repetir "um"
});

test("botões ramificam; clique repetido ou de outro bloco é ignorado", async () => {
  const cfg = g([{ id: "s", tipo: "inicio" }, { id: "b", tipo: "botoes", texto: "Qual plano?", botoes: [{ id: "x1", texto: "Simples" }, { id: "x2", texto: "VIP" }, { id: "x3", texto: "Site", url: "https://exemplo.com" }] }, { id: "ms", tipo: "mensagem", texto: "Escolheu simples" }, { id: "mv", tipo: "mensagem", texto: "Escolheu VIP" }],
    [A("s", "b"), A("b", "ms", "x1"), A("b", "mv", "x2")]);
  const a = falsos(cfg), m = a.motor(), l = lead();
  await m.iniciar(l);
  const teclado = a.envios[0].extra.reply_markup.inline_keyboard.flat(); assert.deepEqual(teclado.map((b) => b.callback_data || b.url), ["n:1:0", "n:1:1", "https://exemplo.com"]);
  assert.equal(l.estado.status, "clique"); assert.equal(await m.clicarNo(l, 1, 2), false); // botão de link não segue o fluxo
  assert.equal(await m.clicarNo(l, 1, 1), true); assert.deepEqual(a.textos().slice(1), ["Escolheu VIP"]);
  assert.equal(await m.clicarNo(l, 1, 0), false); assert.equal(l.estado.cliq["b:VIP"], 1);
});

test("Pix: pago segue por 'pago' e entrega o grupo com validade; 'não pagou' segue por 'naopago' sem perder o Pix", async () => {
  const cfg = g([{ id: "s", tipo: "inicio" }, { id: "px", tipo: "pix", nome: "VIP mensal", centavos: 900, dias: 30, textoAntes: "Pague:", naoPagoSeg: 600 }, { id: "ent", tipo: "entrega", texto: "", botao: "Acessar grupo" }, { id: "fim", tipo: "mensagem", texto: "Obrigada!" }, { id: "dn", tipo: "mensagem", texto: "Ainda quer?" }],
    [A("s", "px"), A("px", "ent", "pago"), A("ent", "fim"), A("px", "dn", "naopago")]);
  const a = falsos(cfg), m = a.motor(), l = lead();
  await m.iniciar(l);
  assert.equal(a.pedidos[0].centavos, 900); assert.equal(a.pedidos[0].etapa, 1); assert.equal(l.estado.status, "pix"); assert.match(a.textos()[0], /R\$\s?9,00[\s\S]*PIX1/);
  assert.equal(a.envios[0].extra.reply_markup.inline_keyboard[0][0].callback_data, "p:1");
  a.andar(601); await a.motor().tempo(l); assert.deepEqual(a.textos().slice(1), ["Ainda quer?"]);
  await a.motor().pago(l, { id: "ped-1", etapa: 1 }); // pagou depois de já ter caído no 'não pagou'
  const entrega = a.envios.at(-2); assert.equal(entrega.extra.reply_markup.inline_keyboard[0][0].url, "https://t.me/+g1"); assert.equal(entrega.extra.reply_markup.inline_keyboard[0][0].text, "Acessar grupo");
  assert.equal(a.textos().at(-1), "Obrigada!"); assert.equal(l.estado.status, "fim"); assert.equal(l.estado.vipExpiraEm, new Date(T0 + 601000 + 30 * 86400000).toISOString());
  const n = a.envios.length; await a.motor().pago(l, { id: "ped-1", etapa: 1 }); assert.equal(a.envios.length, n); // aviso repetido não entrega de novo
  a.andar(31 * 86400); await a.motor().tempo(l); assert.ok(a.envios.some((e) => e.t === "remover")); // expira e remove do grupo
});

test("laço de cobrança sem espera é cortado em vez de repetir sem fim", async () => {
  const cfg = g([{ id: "s", tipo: "inicio" }, { id: "m", tipo: "mensagem", texto: "oi" }], [A("s", "m"), A("m", "s")]);
  const a = falsos(cfg), l = lead(); await a.motor().iniciar(l);
  assert.equal(l.estado.status, "fim"); assert.match(l.estado.erro, /laço/); assert.ok(a.textos().length <= 301);
});

test("problemas do grafo: sem Pix, mídia sem arquivo, entrega sem grupo", () => {
  const f = compilarGrafo(g([{ id: "s", tipo: "inicio" }, { id: "m", tipo: "midia", midia: { tipo: "video" } }, { id: "e", tipo: "entrega" }], [A("s", "m"), A("m", "e")]));
  const p = problemas(f, {}); assert.ok(p.some((x) => /mídia/.test(x)) && p.some((x) => /Pix/.test(x)) && p.some((x) => /grupo VIP/.test(x)));
  assert.equal(problemasGrafo(compilarGrafo(g([{ id: "s", tipo: "inicio" }], [])), {})[0], "O fluxo não tem nenhum bloco de Pix: ninguém conseguiria pagar.");
});

test("cópia de mídia: só https público, bloqueia rede privada, redirecionamento e tamanho", async () => {
  assert.ok(ipPrivado("10.1.2.3") && ipPrivado("127.0.0.1") && ipPrivado("192.168.0.5") && ipPrivado("172.20.0.1") && ipPrivado("::1") && ipPrivado("fd00::1") && !ipPrivado("8.8.8.8"));
  const ok = { resolver: async () => ["93.184.216.34"] };
  await assert.rejects(baixarPublico("http://exemplo.com/a.mp4", ok), /https/);
  await assert.rejects(baixarPublico("https://localhost/a.mp4", ok), /não permitido/);
  await assert.rejects(baixarPublico("https://127.0.0.1/a.mp4", ok), /não permitido/);
  await assert.rejects(baixarPublico("https://interno.exemplo.com/a.mp4", { resolver: async () => ["10.0.0.7"] }), /não permitido/);
  const resposta = (corpo, h = {}, status = 200) => ({ status, ok: status < 400, headers: { get: (k) => h[k.toLowerCase()] ?? null }, body: (async function* () { yield corpo; })() });
  const r = await baixarPublico("https://exemplo.com/a.mp4", { ...ok, fetcher: async () => resposta(Buffer.from("abc"), { "content-type": "video/mp4; x=y" }) }); assert.equal(r.bytes.toString(), "abc"); assert.equal(r.mime, "video/mp4");
  let n = 0; const pulando = async (u) => ++n === 1 ? resposta(Buffer.alloc(0), { location: "https://127.0.0.1/x" }, 302) : resposta(Buffer.from("z"));
  await assert.rejects(baixarPublico("https://exemplo.com/a", { ...ok, fetcher: pulando, resolver: async (h) => h === "exemplo.com" ? ["93.184.216.34"] : ["127.0.0.1"] }), /não permitido/); // redirecionamento para rede privada
  await assert.rejects(baixarPublico("https://exemplo.com/a", { ...ok, limite: 2, fetcher: async () => resposta(Buffer.from("abcdef")) }), /limite/);
});

// ---------- o fluxo real exportado do Shark Bot ----------
const REAL = path.join(os.homedir(), "Downloads", "caroline-n8n-sharkbot.json");
test("fluxo real do Shark Bot: importa bloco por bloco e roda do /start até a entrega do grupo", { skip: !fs.existsSync(REAL) }, async () => {
  const bruto = JSON.parse(fs.readFileSync(REAL, "utf8")); assert.ok(ehFluxoShark(bruto));
  const { config, resumo } = converterShark(bruto), cfg = normalizarConfig(config);
  assert.deepEqual([resumo.original, resumo.blocos, resumo.ignorados], [135, 134, 1]);
  assert.deepEqual(problemas(normalizarFluxo(cfg), { vip_chat_id: "-1" }), ["1 mídia(s) sem arquivo ou link."]); // o espaço da mídia que o original deixou vazio
  const a = falsos(cfg), l = lead(); let m = a.motor();
  await m.iniciar(l);
  // responde a cada pergunta até aparecer o menu de planos
  for (let i = 0; i < 40 && l.estado.status !== "clique" && l.estado.status !== "fim"; i++) {
    if (l.estado.status === "resposta") { m = a.motor(); await m.responder(l, "sim"); }
    else if (l.estado.status === "espera") { a.andar(120); m = a.motor(); await m.tempo(l); }
    else break;
  }
  assert.equal(l.estado.status, "clique", "chegou ao menu de planos: " + JSON.stringify(l.estado));
  const menu = a.envios.filter((e) => e.t === "texto").at(-1); assert.match(menu.texto, /escolhe um amor/); assert.equal(menu.extra.reply_markup.inline_keyboard.length, 2);
  m = a.motor(); await m.clicarNo(l, menu.extra.reply_markup.inline_keyboard[0][0].callback_data.split(":")[1] * 1, 0);
  assert.equal(l.estado.status, "pix"); assert.equal(a.pedidos[0].centavos, 900); assert.match(a.pedidos[0].descricao, /VIP SIMPLES/);
  await a.motor().pago(l, { id: a.pedidos[0].pedidoId, etapa: a.pedidos[0].etapa });
  assert.ok(a.envios.some((e) => e.extra?.reply_markup?.inline_keyboard?.[0]?.[0]?.url?.startsWith("https://t.me/+g")), "entregou o link do grupo");
  assert.match(a.textos().at(-1), /Obrigadinha/); assert.equal(l.estado.status, "fim");
  assert.ok(a.envios.some((e) => e.t === "midia" && e.tipo === "voz"), "áudios .ogg saem como mensagem de voz"); assert.ok(a.envios.some((e) => e.t === "midia" && e.tipo === "video"));
});

test("fluxo real: quem não responde cai nos lembretes, e quem não paga recebe as ofertas com desconto", { skip: !fs.existsSync(REAL) }, async () => {
  const cfg = normalizarConfig(converterShark(JSON.parse(fs.readFileSync(REAL, "utf8"))).config), a = falsos(cfg), l = lead();
  await a.motor().iniciar(l);
  for (let i = 0; i < 12; i++) { a.andar(1000); await a.motor().tempo(l); }
  const t = a.textos(); assert.ok(t.includes("Oiiee amore") && t.includes("ta ai meu bem?") && t.includes("vai me deixar falando sozinha meu bem?"), "lembretes de quem não responde: " + t.join(" | "));
  // caminho de compra com Pix não pago: 10 min depois cai em "o que foi meu bem?" e nas ofertas de 8 e 6 reais
  const b = falsos(cfg), lb = lead(); await b.motor().iniciar(lb);
  for (let i = 0; i < 60 && lb.estado.status !== "clique"; i++) { if (lb.estado.status === "resposta") await b.motor().responder(lb, "oi"); else { b.andar(120); await b.motor().tempo(lb); } }
  await b.motor().clicarNo(lb, b.envios.filter((e) => e.t === "texto").at(-1).extra.reply_markup.inline_keyboard[1][0].callback_data.split(":")[1] * 1, 1);
  assert.equal(b.pedidos[0].centavos, 1200); assert.match(b.pedidos[0].descricao, /VITALICIO/);
  b.andar(601); await b.motor().tempo(lb); assert.ok(b.textos().includes("o que foi meu bem? deu algum problema ?"), "caiu no caminho de 'não pagou'");
});

test("modelo Hydra Scale embutido: o servidor cria o fluxo em grafo pronto para usar, sem precisar do arquivo", async () => {
  const { TelegramBots } = await import("../lib/telegram-bots.mjs");
  const manager = { base: { dados: fs.mkdtempSync(path.join(os.tmpdir(), "fx-")) }, cloud: false, db: null, segredo: async () => "s".repeat(40) };
  const svc = new TelegramBots(manager, { store: {}, credenciais: async () => ({}), makeClient: () => ({}) }, { makeApi: () => ({}) });
  const dono = "11111111-1111-4111-8111-111111111111", { fluxo } = await svc.criarFluxo(dono, { nome: "Hydra Scale", modelo: "foxpriv" });
  assert.equal(fluxo.config.versao, 3); assert.equal(fluxo.config.grafo.nos.length, 134); assert.equal(fluxo.config.grafo.arestas.length, 179);
  assert.deepEqual(problemas(normalizarFluxo(fluxo.config), { vip_chat_id: "-1" }), ["1 mídia(s) sem arquivo ou link."]);
  assert.ok(!JSON.stringify(fluxo.config).includes("1003132890706"), "o ID do grupo original não vai junto");
});
test("código SHK1 da extensão: ida e volta comprimida; código interno SHK-/RVN- é explicado, não aceito", async () => {
  const mini = { name: "Mini", nodes: [{ id: "start", type: "start", position: { x: 0, y: 0 }, data: {} }, { id: "m1", type: "message", position: { x: 0, y: 100 }, data: { mediaType: "none", message: "Olá, ação!" } }], edges: [{ id: "e", source: "start", target: "m1" }] };
  const cod = await codificarShark(mini); assert.match(cod, /^SHK1\./);
  const volta = await decodificarShark(cod); assert.equal(volta.nodes[1].data.message, "Olá, ação!");
  assert.equal(converterShark(volta).resumo.blocos, 2);
  assert.ok(ehCodigoInterno("SHK-tuEaYxTC") && ehCodigoInterno(" RVN-AB12CD34 ") && !ehCodigoInterno("SHK1.abc"));
  await assert.rejects(decodificarShark("SHK-tuEaYxTC"), /código interno[\s\S]*extensão/);
  await assert.rejects(decodificarShark("SHK1.@@@"), /Não consegui ler/);
});

test("fluxo real em SHK1: o código comprimido cabe em ~20 KB e reproduz os 134 blocos", { skip: !fs.existsSync(REAL) }, async () => {
  const f = JSON.parse(fs.readFileSync(REAL, "utf8")).data?.flow ?? JSON.parse(fs.readFileSync(REAL, "utf8")).flow ?? JSON.parse(fs.readFileSync(REAL, "utf8"));
  const cod = await codificarShark(f); assert.ok(cod.length < 30000, "tamanho do código: " + cod.length);
  assert.equal(converterShark(await decodificarShark(cod)).resumo.blocos, 134);
});
// ---------- exportar por código (FOX-) e biblioteca da plataforma ----------
async function servicoLocal() {
  const { TelegramBots } = await import("../lib/telegram-bots.mjs");
  const manager = { base: { dados: fs.mkdtempSync(path.join(os.tmpdir(), "bib-")) }, cloud: false, db: null, segredo: async () => "s".repeat(40) };
  return new TelegramBots(manager, { store: {}, credenciais: async () => ({}), makeClient: () => ({}) }, { makeApi: () => ({}) });
}
const UA = "11111111-1111-4111-8111-111111111111", UB = "22222222-2222-4222-8222-222222222222";

test("exportar fluxo: o código leva o funil inteiro; outra conta importa só com o código; file_id vira link de origem", async () => {
  const svc = await servicoLocal();
  const { fluxo } = await svc.criarFluxo(UA, { nome: "Hydra Scale", modelo: "foxpriv" });
  const f = await svc.store.fluxo(fluxo.id), m = f.config.grafo.nos.find((n) => n.tipo === "midia");
  m.midia.origem = "https://origem.exemplo.com/video.mp4"; m.midia.url = ""; m.midia.fileId = "AgADabc123"; await svc.store.salvarFluxo(f); // já copiada para o Telegram do bot A
  const ex = await svc.exportarFluxo(UA, fluxo.id);
  assert.match(ex.codigo, /^HYDRA-[A-HJ-NP-Z2-9]{10}$/); assert.equal(ex.config.grafo.nos.length, 134); assert.equal(ex.config.grafo.arestas.length, 179);
  const noEx = ex.config.grafo.nos.find((n) => n.id === m.id); assert.equal(noEx.midia.fileId, ""); assert.equal(noEx.midia.url, "https://origem.exemplo.com/video.mp4");
  await assert.rejects(svc.exportarFluxo(UB, fluxo.id), /não encontrado/i); // só o dono exporta
  const r = await svc.importarCodigo(UB, " " + ex.codigo.toLowerCase() + " ", "");
  assert.equal(r.fluxo.nome, "Hydra Scale"); assert.equal(r.fluxo.config.grafo.nos.length, 134);
  assert.equal((await svc.store.fluxos(UB)).length, 1); assert.equal((await svc.store.fluxos(UA)).length, 1);
  assert.equal((await svc.store.codigo(ex.codigo)).usos, 1);
  await assert.rejects(svc.importarCodigo(UB, "FOX-AAAAAAAAAA"), /não encontrado/i); await assert.rejects(svc.importarCodigo(UB, "hydra-aaaaaaaaaa"), /não encontrado/i); await assert.rejects(svc.importarCodigo(UB, "ABC"), /inválido/i);
  assert.ok(!JSON.stringify(ex.config).includes("AgADabc123"), "o file_id do bot de origem não vai no código");
});

test("biblioteca da plataforma: só administrador publica; qualquer conta usa; remover não afeta quem já usou", async () => {
  process.env.ESTUDIO_ADMIN_EMAILS = "dono@exemplo.com, outro@exemplo.com";
  try {
    const svc = await servicoLocal(), { fluxo } = await svc.criarFluxo(UA, { nome: "Meu funil", modelo: "foxpriv" });
    assert.ok(svc.ehAdmin("DONO@exemplo.com") && !svc.ehAdmin("curioso@exemplo.com") && !svc.ehAdmin(""));
    await assert.rejects(svc.publicar(UA, "curioso@exemplo.com", { fluxoId: fluxo.id }), /administradores/);
    const p = await svc.publicar(UA, "dono@exemplo.com", { fluxoId: fluxo.id, nome: "Funil Hydra Scale", descricao: "Roteiro completo com Pix" });
    const lista = await svc.biblioteca(); assert.equal(lista.length, 1); assert.deepEqual([lista[0].nome, lista[0].roteiro, lista[0].blocos, lista[0].usos], ["Funil Hydra Scale", true, 134, 0]);
    const usado = await svc.usarBiblioteca(UB, p.id, ""); assert.equal(usado.fluxo.nome, "Funil Hydra Scale"); assert.equal(usado.fluxo.config.grafo.nos.length, 134); assert.equal((await svc.biblioteca())[0].usos, 1);
    await assert.rejects(svc.despublicar("curioso@exemplo.com", p.id), /administradores/);
    await svc.despublicar("outro@exemplo.com", p.id); assert.equal((await svc.biblioteca()).length, 0);
    assert.equal((await svc.store.fluxos(UB)).length, 1, "quem já usou continua com a cópia"); await assert.rejects(svc.usarBiblioteca(UB, p.id), /não está mais/);
  } finally { delete process.env.ESTUDIO_ADMIN_EMAILS; }
});
// ---------- organização automática do canvas ----------
function sobrepoe(nos) { let n = 0; for (let i = 0; i < nos.length; i++) for (let j = i + 1; j < nos.length; j++) { const a = nos[i], b = nos[j]; if (a.x < b.x + LARG_NO && b.x < a.x + LARG_NO && a.y < b.y + alturaEstimada(b) && b.y < a.y + alturaEstimada(a)) n++; } return n; }

test("organizar: cada bloco fica abaixo de quem leva até ele, nada se sobrepõe e laços de volta não quebram", () => {
  const nos = [{ id: "s", tipo: "inicio" }, { id: "q1", tipo: "resposta" }, { id: "q2", tipo: "resposta" }, { id: "ok", tipo: "mensagem", texto: "ok" }, { id: "b", tipo: "botoes", botoes: [] }, { id: "px", tipo: "pix" }].map((n) => ({ x: 0, y: 0, ...n }));
  const g = { inicio: "s", nos, arestas: [A("s", "q1"), A("q1", "ok", "ok"), A("q1", "q2", "tempo"), A("q2", "q1", "tempo"), A("q2", "ok", "ok"), A("ok", "b"), A("b", "px", "x1")] }; // q2 -> q1 é um laço de lembrete
  const r = organizar(g), por = new Map(nos.map((n) => [n.id, n]));
  assert.equal(r.voltas, 1); assert.equal(sobrepoe(nos), 0);
  for (const a of g.arestas) if (!(a.de === "q2" && a.para === "q1")) assert.ok(por.get(a.para).y > por.get(a.de).y, `${a.de} → ${a.para} desce`);
  assert.ok(nos.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y) && n.x >= 0));
  assert.equal(organizar({ inicio: "", nos: [], arestas: [] }).camadas, 0);
});

test("fluxo real: ao importar, os 134 blocos saem alinhados, sem sobreposição e todos acima das suas saídas", { skip: !fs.existsSync(REAL) }, () => {
  const { config } = converterShark(JSON.parse(fs.readFileSync(REAL, "utf8"))), g = normalizarConfig(config).grafo, por = new Map(g.nos.map((n) => [n.id, n]));
  assert.equal(sobrepoe(g.nos), 0);
  const descem = g.arestas.filter((a) => por.get(a.para).y > por.get(a.de).y).length; assert.ok(descem >= g.arestas.length - 25, `ligações que descem: ${descem} de ${g.arestas.length}`); // o resto são laços de lembrete
  const xs = g.nos.map((n) => n.x); assert.ok(Math.max(...xs) - Math.min(...xs) < 20 * LARG_NO, "largura razoável");
});
test("mídias seguidas, sem pausa entre elas, saem juntas num álbum (lado a lado)", async () => {
  const M = (id, tipo, url, texto = "") => ({ id, tipo: "midia", texto, midia: { tipo, url, fileId: "" } });
  const cfg = g([{ id: "s", tipo: "inicio" }, M("f1", "foto", "https://a.test/1.jpg", "Oi {nome}"), M("f2", "video", "https://a.test/2.mp4"), { id: "p", tipo: "pausa", segundos: 5 }, M("f3", "foto", "https://a.test/3.jpg"), M("v", "voz", "https://a.test/v.ogg"), { id: "fim", tipo: "mensagem", texto: "Tchau" }],
    [A("s", "f1"), A("f1", "f2"), A("f2", "p"), A("p", "f3"), A("f3", "v"), A("v", "fim")]);
  const f = falsos(cfg), albuns = [];
  const m = f.motor(); m.api.enviarAlbum = async (chat, itens) => { albuns.push(itens); };
  const l = lead(); await m.iniciar(l);
  assert.equal(albuns.length, 1, "só as duas primeiras viram álbum: a pausa separa, e voz sai sozinha");
  assert.deepEqual(albuns[0].map((i) => i.midia), ["https://a.test/1.jpg", "https://a.test/2.mp4"]);
  assert.equal(albuns[0][0].legenda, "Oi Maria");
  assert.deepEqual(f.envios.filter((e) => e.t === "midia").map((e) => e.m), ["https://a.test/3.jpg", "https://a.test/v.ogg"]);
  assert.deepEqual(f.textos(), ["Tchau"]);
});

test("se o Telegram recusar o álbum, as mídias saem uma por uma", async () => {
  const M = (id, url) => ({ id, tipo: "midia", texto: "", midia: { tipo: "foto", url, fileId: "" } });
  const cfg = g([{ id: "s", tipo: "inicio" }, M("a", "https://a.test/a.jpg"), M("b", "https://a.test/b.jpg")], [A("s", "a"), A("a", "b")]);
  const f = falsos(cfg), m = f.motor(); m.api.enviarAlbum = async () => { throw Object.assign(new Error("recusado"), { codigo: 400 }); };
  await m.iniciar(lead());
  assert.deepEqual(f.envios.filter((e) => e.t === "midia").map((e) => e.m), ["https://a.test/a.jpg", "https://a.test/b.jpg"]);
});

test("follow-up automático do Pix: 5/10/15/30/60 min, depois dobrando; 1 dia sem pagar = downsell de 50%", async () => {
  const cfg = g([{ id: "s", tipo: "inicio" }, { id: "px", tipo: "pix", nome: "VIP mensal", centavos: 2990, dias: 30, textoAntes: "Pague:" }, { id: "ent", tipo: "entrega", texto: "", botao: "Acessar" }],
    [A("s", "px"), A("px", "ent", "pago")]);
  const a = falsos(cfg), l = lead();
  await a.motor().iniciar(l);
  const tick = async (seg) => { a.andar(seg); await a.motor().tempo(l); };
  const minutos = []; let t = 0;
  for (let i = 0; i < 1500; i++) { const antes = a.textos().length; await tick(60); t += 1; if (a.textos().length > antes) minutos.push(t); }
  assert.deepEqual(minutos.slice(0, 10), [5, 10, 15, 30, 60, 120, 240, 480, 960, 1440]);
  assert.match(a.textos()[1], /^Maria, seu Pix já está gerado[\s\S]*PIX1/);
  assert.equal(a.pedidos.length, 2); assert.equal(a.pedidos[1].centavos, 1495); assert.match(a.pedidos[1].descricao, /50% OFF/);
  assert.match(a.textos()[10], /50% de desconto[\s\S]*PIX2/);
  assert.ok(l.proximo_em, "segue agendado para os lembretes do desconto");
  for (let i = 0; i < 400; i++) await tick(60);
  assert.equal(a.textos().length, 13, "2 lembretes depois do desconto e para");
  await a.motor().pago(l, { id: "ped-2", etapa: 1 });
  assert.equal(a.envios.at(-1).extra.reply_markup.inline_keyboard[0][0].text, "Acessar", "pagar o desconto entrega pelo caminho normal");
});

test("follow-up automático: atrasado manda só um lembrete; funil com 'não pagou' ou desligado não recebe; Pix antigo não", async () => {
  const base = [{ id: "s", tipo: "inicio" }, { id: "px", tipo: "pix", nome: "VIP", centavos: 1000, dias: 0 }];
  const a = falsos(g(base, [A("s", "px")])), l = lead(); await a.motor().iniciar(l);
  a.andar(5.5 * 3600); await a.motor().tempo(l); a.andar(60); await a.motor().tempo(l);
  assert.equal(a.textos().length, 2, "relógio parado 5 h: um lembrete só, não seis seguidos");
  const b = falsos(g([...base, { id: "dn", tipo: "mensagem", texto: "Ainda quer?" }], [A("s", "px"), A("px", "dn", "naopago")])), lb = lead(); await b.motor().iniciar(lb);
  for (let i = 0; i < 70; i++) { b.andar(60); await b.motor().tempo(lb); } assert.equal(b.textos().length, 1, "o funil já cuida do 'não pagou'");
  const c = falsos(g(base, [A("s", "px")], { followupAuto: false })), lc = lead(); await c.motor().iniciar(lc);
  for (let i = 0; i < 70; i++) { c.andar(60); await c.motor().tempo(lc); }
  assert.equal(c.textos().length, 1, "desligado no funil: sem follow-up automático");
  const d = falsos(g(base, [A("s", "px")])), ld = lead(); await d.motor().iniciar(ld); d.andar(4 * 86400); await d.motor().tempo(ld); d.andar(60); await d.motor().tempo(ld);
  assert.equal(d.textos().length, 1, "Pix de 4 dias atrás: não incomoda"); assert.equal(d.pedidos.length, 1);
  const e = falsos(g(base, [A("s", "px")])), le = lead(); await e.motor().iniciar(le); e.andar(30 * 3600); await e.motor().tempo(le);
  assert.equal(e.pedidos.length, 2, "passou de 1 dia: vai direto ao desconto"); assert.equal(e.textos().length, 2);
});

test("lembretes usam a prévia e o áudio do próprio funil; comprovante de pagamento não entra", async () => {
  const cfg = g([{ id: "s", tipo: "inicio" }, { id: "v", tipo: "midia", midia: { tipo: "video", url: "https://cdn.x/previa.mp4" }, texto: "olha" }, { id: "a", tipo: "midia", midia: { tipo: "voz", url: "https://cdn.x/oi.ogg" } },
    { id: "px", tipo: "pix", nome: "VIP", centavos: 2000, dias: 30 }], [A("s", "v"), A("v", "a"), A("a", "px")]);
  const a = falsos(cfg), l = lead(); await a.motor().iniciar(l);
  const midias = () => a.envios.filter((e) => e.t === "midia");
  assert.equal(midias().length, 2);
  for (let i = 0; i < 10; i++) { a.andar(60); await a.motor().tempo(l); }
  assert.equal(midias().length, 3, "2º lembrete (10 min) leva a prévia em vídeo");
  assert.equal(midias()[2].tipo, "video"); assert.match(midias()[2].leg, /^Ainda está aí, Maria/);
  for (let i = 0; i < 20; i++) { a.andar(60); await a.motor().tempo(l); }
  assert.equal(midias().at(-1).tipo, "voz", "4º lembrete (30 min) leva o áudio");
  assert.ok(a.envios.some((e) => e.t === "acao" && e.acao === "record_voice"), "mostra 'gravando áudio'");
});

test("upsell automático: 15 min depois da compra oferece vitalício; pagar tira a expiração sem repetir o funil", async () => {
  const cfg = g([{ id: "s", tipo: "inicio" }, { id: "px", tipo: "pix", nome: "VIP mensal", centavos: 2990, dias: 30 }, { id: "ent", tipo: "entrega", texto: "", botao: "Entrar" }, { id: "ob", tipo: "mensagem", texto: "Obrigada!" }],
    [A("s", "px"), A("px", "ent", "pago"), A("ent", "ob")]);
  const a = falsos(cfg), l = lead(); await a.motor().iniciar(l);
  await a.motor().pago(l, { id: "ped-1" });
  assert.equal(l.estado.status, "fim"); assert.ok(l.estado.vipExpiraEm); assert.ok(l.proximo_em, "upsell agendado");
  const n = a.textos().length;
  for (let i = 0; i < 9; i++) { a.andar(60); await a.motor().tempo(l); } assert.equal(a.textos().length, n, "antes dos 10 min o bot não incomoda");
  a.andar(60); await a.motor().tempo(l);
  assert.equal(a.pedidos.length, 2); assert.equal(a.pedidos[1].centavos, 2990); assert.match(a.pedidos[1].descricao, /Vitalício/);
  assert.match(a.textos().at(-1), /VITALÍCIO[\s\S]*PIX2/); assert.equal(l.estado.status, "fim", "não vira cobrança pendente do funil");
  a.andar(10 * 60); await a.motor().tempo(l); assert.match(a.textos().at(-1), /ainda está aberta[\s\S]*PIX2/, "lembrete aos 20 min, sem gerar outro Pix");
  assert.equal(a.pedidos.length, 2, "lembrete aproveita o mesmo Pix");
  a.andar(600 * 60); await a.motor().tempo(l); const tot = a.textos().length;
  await a.motor().pago(l, { id: "ped-2" });
  assert.equal(l.estado.vipExpiraEm, null); assert.equal(l.estado.dias, 0); assert.match(a.textos().at(-1), /vitalício/);
  assert.equal(a.textos().length, tot + 1, "não reenvia o caminho do funil (Obrigada!)");
  a.andar(40 * 86400); await a.motor().tempo(l); assert.ok(!a.envios.some((e) => e.t === "remover"), "vitalício não expira");
});

test("upsell automático não aparece: funil com Pix próprio depois do pago, plano vitalício ou desligado", async () => {
  const com = g([{ id: "s", tipo: "inicio" }, { id: "px", tipo: "pix", nome: "VIP", centavos: 1000, dias: 30 }, { id: "ent", tipo: "entrega", texto: "", botao: "Entrar" }, { id: "up", tipo: "pix", nome: "Premium", centavos: 5000, dias: 0 }],
    [A("s", "px"), A("px", "ent", "pago"), A("ent", "up")]);
  const a = falsos(com), l = lead(); await a.motor().iniciar(l); await a.motor().pago(l, { id: "ped-1" });
  assert.equal(l.estado.upAuto, undefined);
  const vit = g([{ id: "s", tipo: "inicio" }, { id: "px", tipo: "pix", nome: "VIP", centavos: 1000, dias: 0 }, { id: "ent", tipo: "entrega", texto: "", botao: "Entrar" }], [A("s", "px"), A("px", "ent", "pago")]);
  const b = falsos(vit), lb = lead(); await b.motor().iniciar(lb); await b.motor().pago(lb, { id: "ped-1" }); assert.equal(lb.estado.upAuto, undefined);
  const off = g([{ id: "s", tipo: "inicio" }, { id: "px", tipo: "pix", nome: "VIP", centavos: 1000, dias: 30 }, { id: "ent", tipo: "entrega", texto: "", botao: "Entrar" }], [A("s", "px"), A("px", "ent", "pago")], { upsellAuto: false });
  const c = falsos(off), lc = lead(); await c.motor().iniciar(lc); await c.motor().pago(lc, { id: "ped-1" }); assert.equal(lc.estado.upAuto, undefined);
});
