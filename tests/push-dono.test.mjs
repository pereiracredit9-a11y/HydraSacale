// Push no celular: marcos de views sem cron (pelo painel) e um aviso por rodada de campanha.
import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createECDH, randomBytes } from "node:crypto";
import { avaliarAlertas } from "../lib/alertas.mjs";
import { Notificacoes } from "../lib/notificacoes.mjs";
import { PushDono, avaliarRodadas, INTERVALO_MARCOS } from "../lib/push-dono.mjs";
import { precisaConferirMarcos } from "../public/js/push-marcos.mjs";

const hora = (s) => Date.parse(`2026-12-${s}-03:00`);
const base = (extra = {}) => ({ agora: hora("05T09:00:00"), fuso: "America/Sao_Paulo", itens: [], usuario: "ana", ...extra });

test("título do vídeo leva a conta e o marco", () => {
  const estado = avaliarAlertas(base({ videos: [{ id: "v", views: 41000 }] })).estado;
  const r = avaliarAlertas(base({ videos: [{ id: "v", views: 45300 }] }), estado);
  assert.equal(r.eventos[0].title, "🔥 @ana: vídeo bateu 45.000 views");
});

test("conferência só de views não gera aviso de post nem estraga a primeira conferência completa", () => {
  const item = { id: "p1", status: "publicado", quando: "2026-12-05T08:00", clones: [{ ok: true }] };
  const r = avaliarAlertas(base({ somenteViews: true, itens: [item], videos: [{ id: "v", views: 1000 }] }));
  assert.equal(r.eventos.length, 0);
  assert.equal(r.estado.inicializado, undefined);
  const s = avaliarAlertas(base({ somenteViews: true, itens: [item], videos: [{ id: "v", views: 6000 }] }), r.estado);
  assert.deepEqual(s.eventos.map((e) => e.tipo), ["viral"]);
  const completa = avaliarAlertas(base({ itens: [item], videos: [{ id: "v", views: 6000 }] }), s.estado);
  assert.equal(completa.eventos.length, 0);
});

test("intervalo que atravessa a meia-noite não joga as views de ontem em hoje", () => {
  const r = avaliarAlertas(base({ agora: hora("04T20:00:00"), metricasCompletas: true, metricas: [{ id: "p", views: 1000 }] }));
  const s = avaliarAlertas(base({ metricasCompletas: true, metricas: [{ id: "p", views: 90000 }, { id: "n", views: 700, publicadoEm: "2026-12-05T11:00:00Z" }] }), r.estado);
  assert.equal(s.estado.resumo.views, 700);
});

test("com total por dono, a conta não manda meta própria nem push por post de campanha", () => {
  const item = (id, fonte, status) => ({ id, status, quando: "2026-12-05T08:00", importacao: fonte ? { fonte } : undefined });
  const lista = (status) => [item("c", "campanha_x", status), item("m", null, status)];
  const antes = avaliarAlertas(base({ porDono: true, itens: lista("agendado"), metricasCompletas: true, metricas: [{ id: "p", views: 0 }] }));
  const estado = { ...antes.estado, dias: { "2026-12-05": { views: 0, parcial: false, pontos: [] } } };
  const r = avaliarAlertas(base({ porDono: true, agora: hora("05T09:05:00"), itens: lista("publicado"), metricasCompletas: true, metricas: [{ id: "p", views: 60000 }] }), estado);
  assert.ok(!r.eventos.some((e) => e.tipo === "meta"));
  assert.deepEqual(r.eventos.filter((e) => e.tipo === "disparo").map((e) => e.tag), ["post-m--publicado"]);
});

// ---------- rodada de campanha ----------
const CONTAS = Array.from({ length: 14 }, (_, i) => `integ/c${String(i).padStart(2, "0")}`);
const campanha = { id: "samuca", nome: "SAMUCA", status: "agendada", destinos: CONTAS, agenda: Object.fromEntries(CONTAS.map((k) => [k, ["2026-12-05T15:00", "2026-12-05T16:00"]])) };
const entradas = (status, vistoEm) => Object.fromEntries(CONTAS.map((k, i) => [k, { fuso: "America/Sao_Paulo", vistoEm, itens: [{ id: "i" + i, fonte: "campanha_samuca", quando: "2026-12-05T15:00", status: status(i), texto: "Olha esse corte do podcast #fyp\nsegunda linha" }] }]));

test("push da rodada diz campanha, conteúdo, contas, próximo horário e atrasadas", () => {
  const agora = hora("05T15:12:00");
  const [e, ...resto] = avaliarRodadas([campanha], entradas((i) => (i < 11 ? "publicado" : "agendado"), agora), agora);
  assert.equal(resto.length, 0);
  assert.equal(e.title, "✅ SAMUCA · ‘Olha esse corte do podcast’ postado em 11 de 14 contas");
  assert.equal(e.body, "Próximo horário: hoje 16:00 · 3 atrasadas");
  assert.equal(e.tipo, "disparo");
  assert.equal(e.tag, "rodada-campanha_samuca-2026-12-05T15");
});

test("rodada espera 10 minutos enquanto falta conta; completa avisa na hora; erro aparece no corpo", () => {
  const cedo = hora("05T15:04:00");
  assert.equal(avaliarRodadas([campanha], entradas((i) => (i < 11 ? "publicado" : "agendado"), cedo), cedo).length, 0);
  const [todas] = avaliarRodadas([campanha], entradas(() => "publicado", cedo), cedo);
  assert.match(todas.title, /postado em 14 de 14 contas/);
  assert.equal(todas.body, "Próximo horário: hoje 16:00");
  const depois = hora("05T15:15:00");
  const [comErro] = avaliarRodadas([campanha], entradas((i) => (i < 11 ? "publicado" : i === 11 ? "erro" : "agendado"), depois), depois);
  assert.equal(comErro.body, "Próximo horário: hoje 16:00 · 1 com erro · 2 atrasadas");
  const [nada] = avaliarRodadas([campanha], entradas(() => "erro", depois), depois);
  assert.equal(nada.title, "⚠️ SAMUCA · ‘Olha esse corte do podcast’ não saiu em nenhuma das 14 contas");
});

test("conta ainda não conferida segura a rodada por até 70 minutos; rodada antiga não é despejada", () => {
  const visto = hora("05T15:12:00"), parcial = entradas(() => "publicado", visto);
  delete parcial[CONTAS[13]];
  assert.equal(avaliarRodadas([campanha], parcial, visto).length, 0);
  const tarde = hora("05T16:11:00");
  assert.match(avaliarRodadas([campanha], parcial, tarde)[0].title, /13 de 14/);
  assert.equal(avaliarRodadas([campanha], entradas(() => "publicado", visto), hora("05T20:00:00")).length, 0);
  assert.equal(avaliarRodadas([{ ...campanha, status: "parada" }], entradas(() => "publicado", visto), visto).length, 0);
});

// ---------- painel sem cron ----------
async function ambiente(t, contas) {
  const raiz = await fs.mkdtemp(path.join(os.tmpdir(), "push-dono-"));
  t.after(() => fs.rm(raiz, { recursive: true, force: true }));
  const relogio = { agora: hora("05T12:00:00") }, enviados = [], coletas = [], memoria = new Map();
  const workspace = { ler: async (tipo, owner, padrao) => structuredClone(memoria.get(tipo + "/" + owner) ?? padrao), salvar: async (tipo, owner, dados) => { memoria.set(tipo + "/" + owner, structuredClone(dados)); return dados; } };
  const estudios = {};
  for (const c of contas) {
    const dir = path.join(raiz, c.id); await fs.mkdir(dir, { recursive: true });
    estudios[c.id] = {
      p: { dados: dir }, scopeContext: { integracao: "integ", accountId: c.id },
      config: async () => ({ fuso: "America/Sao_Paulo", linha: "zernio", chave: "x", contas: [{ _id: c.id, username: c.usuario, platform: "instagram" }] }),
      itens: { listar: async () => c.itens || [] },
      saude: async () => { throw Error("a conferência de views não consulta a saúde"); },
      directConversas: async () => { throw Error("a conferência de views não lê o direct"); },
      cliente: () => ({ numeros: async () => { coletas.push(c.id); return { posts: [{ platformPostId: "v-" + c.id, mediaType: "VIDEO", content: "Corte", analytics: { views: c.views } }], pagination: { hasMore: false } }; } }),
    };
  }
  const manager = { env: {}, cloud: false, base: { dados: raiz }, segredo: async () => "segredo-fixture-para-os-alertas",
    listar: async () => [{ id: "integ", nome: "I", contas: contas.map((c) => ({ id: c.id, ativa: true, rede: "instagram", usuario: c.usuario })) }],
    contexto: async (owner, integracao, id) => ({ estudio: estudios[id], owner, integracao, accountId: id, cloud: false }), commit: async () => false };
  const servico = (estudio) => new Notificacoes(estudio, manager, { enviar: async (sub, payload) => enviados.push(payload) });
  const push = new PushDono({ manager, workspace, notificacoes: servico, agora: () => relogio.agora });
  const ec = createECDH("prime256v1"); ec.generateKeys();
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/celular", keys: { p256dh: ec.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") } };
  await servico(estudios[contas[0].id]).assinar(sub);
  return { push, relogio, enviados, coletas, estudios, workspace, servico };
}

test("painel dispara os marcos sem cron, no máximo 1 vez a cada 5 min e sem repetir", async (t) => {
  const contas = [{ id: "a", usuario: "ana", views: 1000 }, { id: "b", usuario: "bia", views: 2000 }];
  const a = await ambiente(t, contas);
  await a.push.marcos("dono");
  assert.equal(a.enviados.length, 0);
  assert.equal(a.coletas.length, 2);
  contas[0].views = 31000; contas[1].views = 24000;
  a.relogio.agora += INTERVALO_MARCOS - 1000;
  assert.equal((await a.push.marcos("dono")).pulado, true);
  assert.equal(a.coletas.length, 2);
  a.relogio.agora += 2000;
  await a.push.marcos("dono");
  const titulos = a.enviados.map((p) => p.title).sort();
  // a conta "bia" não tem aparelho assinado: o aviso dela sai pela conta que tem.
  assert.deepEqual(titulos, ["📈 Hoje: 50.000 views nas suas contas", "🔥 @ana: vídeo bateu 30.000 views", "🔥 @bia: vídeo bateu 20.000 views"]);
  assert.match(a.enviados.find((p) => p.tipo === "meta").body, /52\.000 views registradas hoje em 2 contas/);
  a.relogio.agora += INTERVALO_MARCOS + 1000;
  await a.push.marcos("dono");
  assert.equal(a.enviados.length, 3);
});

test("pedidos simultâneos do painel fazem uma conferência só", async (t) => {
  const a = await ambiente(t, [{ id: "a", usuario: "ana", views: 10 }]);
  await Promise.all([a.push.marcos("dono"), a.push.marcos("dono"), a.push.marcos("dono")]);
  assert.equal(a.coletas.length, 1);
});

test("cron por conta junta a rodada e manda um push só", async (t) => {
  const item = () => [{ id: "i", status: "publicado", quando: "2026-12-05T11:55", titulo: "corte.mp4", legenda: "Legenda do post", importacao: { fonte: "campanha_k" } }];
  const a = await ambiente(t, [{ id: "a", usuario: "ana", itens: item() }, { id: "b", usuario: "bia", itens: item() }]);
  await a.workspace.salvar("biblioteca-campanhas", "dono", [{ id: "k", nome: "SAMUCA", status: "agendada", destinos: ["integ/a", "integ/b"], agenda: { "integ/a": ["2026-12-05T11:55"], "integ/b": ["2026-12-05T11:55"] } }]);
  await a.push.conta("dono", a.estudios.a);
  assert.equal(a.enviados.length, 0);
  await a.push.conta("dono", a.estudios.b);
  await a.push.conta("dono", a.estudios.a);
  await a.push.conta("dono", a.estudios.b);
  assert.deepEqual(a.enviados.map((p) => p.title), ["✅ SAMUCA · ‘Legenda do post’ postado em 2 de 2 contas"]);
  // rodada já avisada: o cron por minuto não relê a lista de campanhas (consumo do Storage).
  const ler = a.workspace.ler, lidos = [];
  a.workspace.ler = (tipo, ...resto) => { lidos.push(tipo); return ler(tipo, ...resto); };
  await a.push.conta("dono", a.estudios.b);
  assert.ok(!lidos.includes("biblioteca-campanhas"));
});

test("relógio de 30 em 30 min confere sem painel aberto, e dono sem aparelho fica de fora", async (t) => {
  const contas = [{ id: "a", usuario: "ana", views: 1000 }];
  const a = await ambiente(t, contas);
  a.push.manager.donos = async () => ["dono"];
  assert.equal((await a.push.cron()).donos, 1);
  contas[0].views = 12000; a.relogio.agora += 30 * 60_000;
  await a.push.cron();
  assert.deepEqual(a.enviados.map((p) => p.title).sort(), ["📈 Hoje: 10.000 views nas suas contas", "🔥 @ana: vídeo bateu 10.000 views"]);
  // sem aparelho assinado: depois da primeira olhada, não gasta banco por 24 h.
  await a.workspace.salvar("push-marcos", "dono", { ultimo: a.relogio.agora });
  const antes = a.coletas.length; a.relogio.agora += 30 * 60_000;
  assert.equal((await a.push.cron()).donos, 0);
  assert.equal(a.coletas.length, antes);
});

test("sem novidade a conta não é regravada no banco; subida pequena continua contando no total", async (t) => {
  const contas = [{ id: "a", usuario: "ana", views: 1000 }];
  const a = await ambiente(t, contas);
  let gravacoes = 0; a.push.manager.commit = async () => { gravacoes++; return true; };
  await a.push.marcos("dono");
  assert.ok(gravacoes > 0);
  gravacoes = 0; contas[0].views = 1800; a.relogio.agora += 30 * 60_000;
  await a.push.marcos("dono");
  assert.equal(gravacoes, 0);
  contas[0].views = 6100; a.relogio.agora += 30 * 60_000;
  await a.push.marcos("dono");
  assert.ok(gravacoes > 0);
  assert.match(a.enviados.find((p) => p.tipo === "meta").body, /5.100 views/);
});

test("conta com post saindo agora é pulada, para não disputar a gravação com a publicação", async (t) => {
  const a = await ambiente(t, [{ id: "a", usuario: "ana", views: 10, itens: [{ id: "i", status: "publicando", quando: "2026-12-05T11:58" }] }, { id: "b", usuario: "bia", views: 10, itens: [{ id: "j", status: "agendado", quando: "2026-12-05T09:00" }] }]);
  const r = await a.push.marcos("dono");
  assert.deepEqual(a.coletas, ["b"]);
  assert.equal(r.adiadas, 1);
});

test("rota e agendamento de 30 em 30 minutos usam a mesma autorização dos outros relógios", async () => {
  const s = await fs.readFile(new URL("../server.mjs", import.meta.url), "utf8");
  assert.match(s, /caminho === "\/api\/cron\/views"\)[\s\S]{0,200}cronAutorizado\(req\)[\s\S]{0,200}\.cron\(\)/);
  const sql = await fs.readFile(new URL("../supabase/migracao-028-views-push-cron.sql", import.meta.url), "utf8");
  assert.match(sql, /'15,45 \* \* \* \*'/);
  assert.match(sql, /\/api\/cron\/views/);
  assert.match(sql, /vault\.decrypted_secrets where name = 'estudio_cron_secret'/);
  assert.doesNotMatch(sql, /create table|Bearer [A-Za-z0-9]{12}/i);
});

test("o painel só pede a conferência de novo depois de 5 minutos e com a tela visível", () => {
  assert.equal(precisaConferirMarcos(0, 1000, "visible"), true);
  assert.equal(precisaConferirMarcos(1000, 1000 + 299000, "visible"), false);
  assert.equal(precisaConferirMarcos(1000, 1000 + 300000, "visible"), true);
  assert.equal(precisaConferirMarcos(0, 1000, "hidden"), false);
});

test("rotas ligam painel, sincronização e crons ao aviso", async () => {
  const s = await fs.readFile(new URL("../server.mjs", import.meta.url), "utf8");
  assert.match(s, /seg\[1\]===['"]marcos['"]/);
  assert.ok(s.match(/avisarConta\(/g).length >= 5, "função e chamadas: sincronizar, webhook, cron da Meta e cron geral");
  assert.match(s, /pushDono\.total\(/);
  const d = await fs.readFile(new URL("../public/js/dashboard.mjs", import.meta.url), "utf8");
  assert.match(d, /push-marcos\.mjs/);
});
