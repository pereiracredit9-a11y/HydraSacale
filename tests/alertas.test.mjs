import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createECDH, randomBytes, createHmac } from "node:crypto";
import { avaliarAlertas, validarPreferencias, relogio, marcoViews } from "../lib/alertas.mjs";
import { Notificacoes, assinaturaWebhookValida, metricasDoPost } from "../lib/notificacoes.mjs";
import { vAlertas } from "../public/js/alertas-view.mjs";
import { Zernio } from "../lib/zernio.mjs";

const hora = s => Date.parse(`2026-11-${s}-03:00`);
const dados = (extra = {}) => ({ agora: hora("12T09:00:00"), fuso: "America/Sao_Paulo", itens: [], usuario: "ana", ...extra });
const iniciar = extra => avaliarAlertas(dados(extra)).estado;
test("fuso brasileiro e preferências rejeitam Sharkbot antes da integração", () => {
  assert.equal(relogio(Date.parse("2026-11-13T01:00:00Z")).dia, "2026-11-12");
  assert.deepEqual(validarPreferencias({ venda: true }), { venda: true });
  assert.throws(() => validarPreferencias({ viral: "sim" }));
  assert.throws(() => validarPreferencias({ desconhecido: true }));
  assert.deepEqual(validarPreferencias({ viral: false }), { viral: false });
});
test("marcos de views a cada 5 mil a partir de 5 mil, por vídeo e no total do dia", () => {
  let estado = iniciar({ videos: [{ id: "v", views: 3000 }] });
  const passo = (views) => { const r = avaliarAlertas(dados({ videos: [{ id: "v", views }] }), estado); estado = r.estado; return r.eventos.filter(e => e.tipo === "viral").map(e => e.title.replace(/^.*?: /, "")); };
  assert.deepEqual(passo(4999), []);
  assert.deepEqual(passo(5200), ["vídeo bateu 5.000 views"]);
  assert.deepEqual(passo(9999), []);
  assert.deepEqual(passo(40100), ["vídeo bateu 40.000 views"]);
  assert.deepEqual(passo(45000), ["vídeo bateu 45.000 views"]);
  assert.deepEqual(passo(49000), []);
  assert.deepEqual(passo(50001), ["vídeo bateu 50.000 views"]);
  assert.equal(marcoViews(4999), 0); assert.equal(marcoViews(44999), 40000); assert.equal(marcoViews(1_234_567), 1_230_000);
});

test("viral não avisa histórico, agrupa saltos, não repete ou perde contador após correção", () => {
  const estado = iniciar({ videos: [{ id: "v", views: 9000 }] });
  let r = avaliarAlertas(dados({ videos: [{ id: "v", views: 110000 }] }), estado);
  assert.equal(r.eventos.length, 1); assert.match(r.eventos[0].tag, /-110000$/);
  assert.equal(avaliarAlertas(dados({ videos: [{ id: "v", views: 110000 }] }), r.estado).eventos.length, 0);
  r = avaliarAlertas(dados({ videos: [{ id: "v", views: 500 }] }), r.estado);
  assert.equal(avaliarAlertas(dados({ videos: [{ id: "v", views: 110000 }] }), r.estado).eventos.length, 0);
  assert.equal(avaliarAlertas(dados({ videos: [{ id: "novo-antigo", views: 500000 }] }), estado).eventos.length, 0);
});
test("desligar alerta atualiza o marco sem despejar histórico quando religar", () => {
  const inicio = iniciar({ videos: [{ id: "v", views: 9000 }] });
  const r = avaliarAlertas(dados({ videos: [{ id: "v", views: 10000 }] }), inicio, { viral: false });
  assert.equal(r.eventos.length, 0);
  assert.equal(avaliarAlertas(dados({ videos: [{ id: "v", views: 10000 }] }), r.estado).eventos.length, 0);
});
test("falha de conta é notificada uma vez e recuperação permite novo incidente", () => {
  const ruim = { id: "ig", ok: false, reconectar: true };
  let r = avaliarAlertas(dados({ saude: ruim })); assert.equal(r.eventos[0].tipo, "conta");
  assert.equal(avaliarAlertas(dados({ saude: ruim }), r.estado).eventos.length, 0);
  r = avaliarAlertas(dados({ saude: { id: "ig", ok: true } }), r.estado); assert.match(r.eventos[0].title, /recuperada/);
  assert.equal(avaliarAlertas(dados({ saude: ruim }), r.estado).eventos.length, 1);
});
test("fila vazia ou futura não alerta; atraso exige 30 minutos sem saída e avisa recuperação", () => {
  const item = { id: "post", status: "agendado", quando: "2026-11-12T08:00", zernio: { postId: "p" } };
  let r = avaliarAlertas(dados({ itens: [item] })); assert.equal(r.eventos.length, 0);
  r = avaliarAlertas(dados({ agora: hora("12T09:31:00"), itens: [item] }), r.estado); assert.equal(r.eventos[0].tipo, "fila");
  const novamente = avaliarAlertas(dados({ agora: hora("12T09:35:00"), itens: [item] }), r.estado); assert.equal(novamente.eventos.length, 0);
  r = avaliarAlertas(dados({ agora: hora("12T09:36:00"), itens: [] }), r.estado); assert.match(r.eventos[0].title, /normalizada/);
  assert.equal(avaliarAlertas(dados({ itens: [{ ...item, quando: "2026-11-13T08:00" }] })).eventos.length, 0);
});
test("lote só termina quando não há publicação pendente e inclui falhas e cancelamentos", () => {
  const lotes = [{ id: "l", ids: ["a", "b", "apagado"], falhas: 1 }];
  const inicio = iniciar();
  assert.equal(avaliarAlertas(dados({ lotes, itens: [{ id: "a", status: "agendado" }, { id: "b", status: "erro" }] }), inicio).eventos.length, 0);
  const r = avaliarAlertas(dados({ lotes, itens: [{ id: "a", status: "publicado" }, { id: "b", status: "erro" }] }), inicio);
  assert.match(r.eventos.find(e => e.tipo === "disparo").body, /1 publicada\(s\), 2 com falha\(s\), 1 cancelada/);
  assert.equal(avaliarAlertas(dados({ lotes, itens: [{ id: "a", status: "publicado" }, { id: "b", status: "erro" }] }), r.estado).eventos.length, 0);
});
test("post confirmado informa próximo horário e resumo diário é único", () => {
  const post = { id: "p1", status: "agendado", quando: "2026-11-12T09:00", titulo: "Primeiro" };
  const futuro = { id: "p2", status: "agendado", quando: "2026-11-13T10:00" };
  let r = avaliarAlertas(dados({ itens: [post, futuro] }));
  r = avaliarAlertas(dados({ agora: hora("12T09:05:00"), itens: [{ ...post, status: "publicado" }, futuro] }), r.estado);
  assert.match(r.eventos.find(e => e.tipo === "disparo").body, /Próximo horário: 13\/11 às 10:00/);
  r = avaliarAlertas(dados({ agora: hora("12T22:05:00"), itens: [{ ...post, status: "publicado" }, futuro] }), r.estado);
  const resumo = r.eventos.find(e => e.tipo === "resumo");
  assert.match(resumo.body, /1 publicação\(ões\) confirmada\(s\)/);
  assert.match(resumo.body, /Próximo horário: 13\/11 às 10:00/);
  assert.equal(avaliarAlertas(dados({ agora: hora("12T22:10:00"), itens: [{ ...post, status: "publicado" }, futuro] }), r.estado).eventos.filter(e => e.tipo === "resumo").length, 0);
});
test("resumo de ontem sai na consulta matinal se a noturna não ocorreu", () => {
  const primeiro = iniciar({ itens: [{ id: "p", status: "agendado", quando: "2026-11-12T09:00" }] });
  const publicado = avaliarAlertas(dados({ agora: hora("12T10:00:00"), itens: [{ id: "p", status: "publicado", quando: "2026-11-12T09:00" }] }), primeiro);
  const r = avaliarAlertas(dados({ agora: hora("13T09:00:00"), itens: [] }), publicado.estado);
  assert.match(r.eventos.find(e => e.tipo === "resumo").title, /resumo de ontem/);
  assert.equal(avaliarAlertas(dados({ agora: hora("13T09:10:00"), itens: [] }), r.estado).eventos.filter(e => e.tipo === "resumo").length, 0);
});
test("base diária não soma views vitalícias; interrupção e primeira coleta deixam dia parcial", () => {
  let r = avaliarAlertas(dados({ metricasCompletas: true, metricas: [{ id: "antigo", views: 1000000 }] }));
  assert.equal(r.estado.resumo.views, 0); assert.equal(r.estado.resumo.parcial, true);
  r = avaliarAlertas(dados({ agora: hora("12T09:05:00"), metricasCompletas: true, metricas: [{ id: "antigo", views: 1000100 }] }), r.estado);
  assert.equal(r.estado.resumo.views, 100);
  assert.ok(!r.eventos.some(e => ["meta", "recorde", "comparativo", "projecao"].includes(e.tipo)));
  r = avaliarAlertas(dados({ agora: hora("12T10:00:00"), metricasCompletas: true, metricas: [{ id: "antigo", views: 1000500 }] }), r.estado);
  assert.match(r.eventos.find(e => e.tipo === "parciais").body, /parcial/);
});
test("virada do dia reinicia contagem no fuso; views ausentes não alteram a base", () => {
  let r = avaliarAlertas(dados({ agora: hora("12T23:55:00"), metricasCompletas: true, metricas: [{ id: "p", views: 1000 }] }));
  r = avaliarAlertas(dados({ agora: hora("13T00:01:00"), metricasCompletas: true, metricas: [{ id: "p", views: 1020 }] }), r.estado);
  assert.equal(r.estado.resumo.views, 20); assert.equal(r.estado.resumo.parcial, false);
  const falha = avaliarAlertas(dados({ agora: hora("13T00:05:00"), metricasCompletas: false, metricas: [] }), r.estado);
  assert.equal(falha.estado.resumo.views, 20);
});
test("meta e recorde só usam dias completos; comparativo trata ontem zerado sem dividir por zero", () => {
  const estado = iniciar(); estado.ultimaColeta = hora("12T09:55:00"); estado.baseViews = { p: 0 };
  estado.dias = { "2026-11-11": { views: 90000, parcial: false, pontos: [{ minuto: 600, views: 10000 }, { minuto: 1435, views: 90000 }] } };
  let r = avaliarAlertas(dados({ agora: hora("12T10:00:00"), metricasCompletas: true, metricas: [{ id: "p", views: 100000 }] }), estado);
  for (const tipo of ["meta", "recorde", "comparativo", "parciais"]) assert.ok(r.eventos.some(e => e.tipo === tipo), tipo);
  const tipos = avaliarAlertas(dados({ agora: hora("12T10:01:00"), metricasCompletas: true, metricas: [{ id: "p", views: 100000 }] }), r.estado).eventos;
  assert.equal(tipos.length, 0);
  estado.dias["2026-11-11"].pontos[0].views = 0;
  r = avaliarAlertas(dados({ agora: hora("12T10:00:00"), metricasCompletas: true, metricas: [{ id: "p", views: 100000 }] }), estado);
  assert.ok(!r.eventos.some(e => e.tipo === "comparativo"));
});
test("projeção exige sete dias completos e parciais não disparam fora da janela", () => {
  const estado = iniciar(); estado.ultimaColeta = hora("12T14:55:00"); estado.baseViews = { p: 0 };
  estado.dias = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`2026-11-${String(i + 1).padStart(2, "0")}`, { views: 100000, parcial: false, pontos: [{ minuto: 900, views: 50000 }, { minuto: 1435, views: 100000 }] }]));
  const d = dados({ agora: hora("12T15:00:00"), metricasCompletas: true, metricas: [{ id: "p", views: 60000 }] });
  assert.match(avaliarAlertas(d, estado).eventos.find(e => e.tipo === "projecao").body, /120.000/);
  delete estado.dias["2026-11-01"];
  assert.ok(!avaliarAlertas(d, estado).eventos.some(e => e.tipo === "projecao"));
  assert.ok(!avaliarAlertas({ ...d, agora: hora("12T16:00:00") }, estado).eventos.some(e => e.tipo === "parciais"));
});
test("métrica de outra conta ou indisponível não vira zero", () => {
  assert.equal(metricasDoPost({ id: "p", platformAnalytics: [{ accountId: "outra", analytics: { views: 5 } }] }, "a"), null);
  assert.equal(metricasDoPost({ id: "p", syncStatus: "pending", analytics: { views: 0 } }, "a"), null);
  assert.equal(metricasDoPost({ id: "p", analytics: {} }, "a"), null);
  assert.equal(metricasDoPost({ id: "p", analytics: { views: 0 } }, "a").views, 0);
});

async function servico(t, enviar) {
  const raiz = await fs.mkdtemp(path.join(os.tmpdir(), "alertas-estudio-"));
  t.after(() => fs.rm(raiz, { recursive: true, force: true }));
  const manager = { env: {}, cloud: false, base: { dados: raiz }, segredo: async () => "segredo-fixture-para-os-alertas" };
  const estudio = { p: { dados: raiz }, config: async () => ({ fuso: "America/Sao_Paulo", contas: [], linha: "zernio" }), itens: { listar: async () => [{ id: "post-local" }] }, scopeContext: { integracao: "integracao", accountId: "account-a" } };
  const n = new Notificacoes(estudio, manager, { enviar });
  const ec = createECDH("prime256v1"); ec.generateKeys();
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/fixture", keys: { p256dh: ec.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") } };
  return { n, sub, estudio };
}
test("fila persiste antes do envio; sucesso não repete; erro transitório preserva tentativa", async t => {
  let chamadas = 0;
  const { n, sub } = await servico(t, async () => { chamadas++; if (chamadas === 1) throw Object.assign(Error("falhou"), { status: 503 }); });
  await n.assinar(sub); await n.testar(); assert.equal(chamadas, 0);
  await n.entregar(); assert.equal(chamadas, 1); assert.equal((await n.config()).entregas[0].tentativas, 1);
  await n.entregar(); assert.equal(chamadas, 1);
  const cfg = await n.config(); cfg.entregas[0].proxima = 0;
  await fs.writeFile(n.file, JSON.stringify(cfg));
  await n.entregar(); assert.equal(chamadas, 2); assert.equal((await n.config()).entregas.length, 0);
  await n.entregar(); assert.equal(chamadas, 2);
});
test("assinatura expirada é removida e não bloqueia outro dispositivo", async t => {
  let chamadas = 0;
  const { n, sub } = await servico(t, async s => { chamadas++; if (s.endpoint.endsWith("fixture")) throw Object.assign(Error("expirada"), { status: 410 }); });
  await n.assinar(sub); await n.assinar({ ...sub, endpoint: sub.endpoint + "2" }); await n.testar(); await n.entregar();
  assert.equal(chamadas, 2); assert.equal((await n.config()).subscriptions.length, 1); assert.equal((await n.config()).entregas.length, 0);
});
test("desativar dispositivo cancela entregas pendentes; outro serviço compartilha o arquivo", async t => {
  let chamadas = 0; const { n, sub } = await servico(t, async () => chamadas++);
  await n.assinar(sub); await n.testar(); await n.assinar(sub, true); await n.entregar(); assert.equal(chamadas, 0);
  assert.equal((await n.config()).historico[0].entrega, "cancelada");
});
test("webhook verifica assinatura, isola conta, deduplica e persiste mesmo sem push", async t => {
  const { n } = await servico(t, async () => {}); await n.preferencias({ lead: true });
  const secret = await n.segredoWebhook();
  const evento = { id: "evt-1", event: "conversation.started", timestamp: new Date().toISOString(), account: { accountId: "account-a" }, conversation: { id: "c" } };
  const raw = Buffer.from(JSON.stringify(evento)), assinatura = createHmac("sha256", secret).update(raw).digest("hex");
  assert.equal(assinaturaWebhookValida(raw, assinatura, secret), true);
  assert.equal(assinaturaWebhookValida(Buffer.from("alterado"), assinatura, secret), false);
  await assert.rejects(n.receber(raw, "invalid"), e => e.status === 401);
  await n.receber(raw, assinatura); assert.equal((await n.config()).historico.length, 1);
  assert.equal((await n.receber(raw, assinatura)).duplicado, true);
  const outro = Buffer.from(JSON.stringify({ ...evento, id: "evt-2", account: { accountId: "account-b" } }));
  assert.equal((await n.receber(outro, createHmac("sha256", secret).update(outro).digest("hex"))).ignorado, true);
  assert.equal((await n.config()).historico.length, 1);
  const analytics=Buffer.from(JSON.stringify({...evento,id:'evt-analytics',event:'analytics.synced'}));
  const sigAnalytics=createHmac('sha256',secret).update(analytics).digest('hex');
  assert.equal((await n.receber(analytics,sigAnalytics)).conferir,true);
  assert.equal((await n.receber(analytics,sigAnalytics)).duplicado,true);
});
test("lote rejeita IDs de outra conta e registro repetido é idempotente", async t => {
  const { n } = await servico(t); await assert.rejects(n.registrarLote({ ids: ["post-outro"] }));
  const a = await n.registrarLote({ ids: ["post-local"] }), b = await n.registrarLote({ ids: ["post-local"] });
  assert.equal(a.id, b.id); assert.equal((await n.config()).lotes.length, 1);
});
test("cliente Zernio atualiza webhook no endpoint documentado com webhookId", async () => {
  const z = new Zernio("fixture"), chamadas = [];
  z.req = async (...args) => { chamadas.push(args); return { dados: { webhooks: [] } }; };
  await z.atualizarWebhook("w", { events: ["analytics.synced"] });
  assert.deepEqual(chamadas[0], ["PUT", "/v1/webhooks/settings", { events: ["analytics.synced"], webhookId: "w" }]);
});
test("tela escapa dados e mantém os alertas da rede separados da configuração de vendas", () => {
  const esc = v => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const html = vAlertas({ alertas: { tipos: [{ id: "conta", nome: "Conta", descricao: "Estado da rede" }], preferencias: {}, historico: [{ title: "<script>", body: "texto", em: new Date().toISOString(), entrega: "pendente" }] } }, esc);
  assert.match(html, /role="switch"/); assert.doesNotMatch(html, /data-alerta="venda"|Sharkbot/); assert.doesNotMatch(html, /<script>/); assert.match(html, /&lt;script>/);
});

test("perfil pronto: enfileira push só com aparelho assinado e preferência ligada, normaliza o texto e limita a rajada", async (t) => {
  const { n } = await servico(t, async () => {});
  assert.deepEqual(await n.perfilPronto({ titulo: "Perfil pronto: @ana" }), { ok: true, entregue: false, motivo: "sem-assinatura" });
  await assert.rejects(() => n.perfilPronto({ titulo: "   " }), /título/i);
  const ec = createECDH("prime256v1"); ec.generateKeys();
  await n.assinar({ endpoint: "https://fcm.googleapis.com/fcm/send/perfil", keys: { p256dh: ec.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") } });
  const r = await n.perfilPronto({ titulo: "  Perfil   pronto:  @ana  ", corpo: "Foto,   bio e nome aplicados." });
  assert.equal(r.entregue, true);
  const h = (await n.config()).historico.at(-1);
  assert.equal(h.tipo, "perfil");assert.equal(h.title, "Perfil pronto: @ana");assert.equal(h.body, "Foto, bio e nome aplicados.");assert.match(h.url, /^\/painel\?integracao=.*#clonador$/);            // o toque abre o Clonador na mesma conta
  await n.preferencias({ perfil: false });
  assert.deepEqual(await n.perfilPronto({ titulo: "Outro" }), { ok: true, entregue: false, motivo: "desligado" });
  await n.preferencias({ perfil: true });
  for (let i = 0; i < 40; i++) await n.perfilPronto({ titulo: "Perfil " + i });
  assert.equal((await n.config()).historico.filter(x => x.tipo === "perfil").length, 30);          // no máximo 30 a cada 10 minutos
});

test("venda paga: um push por aparelho, nunca repete a mesma venda e respeita a preferência", async (t) => {
  const { n } = await servico(t, async () => {});
  const tag = "venda:11111111-2222-4333-8444-555555555555"; await n.preferencias({venda:true});
  assert.deepEqual(await n.vendaPaga({ tag, titulo: "Venda aprovada · R$ 19,90", corpo: "1 mês" }), { ok: true, entregue: false, motivo: "sem-assinatura" });
  await assert.rejects(() => n.vendaPaga({ tag: "qualquer", titulo: "x" }), /inválida/i);          // a tag precisa ser de venda
  const ec = createECDH("prime256v1"); ec.generateKeys();
  await n.assinar({ endpoint: "https://fcm.googleapis.com/fcm/send/venda", keys: { p256dh: ec.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") } });
  const ja = new Set();
  assert.equal((await n.vendaPaga({ tag, titulo: "  Venda aprovada ·  R$ 19,90 ", corpo: "1 mês · pago agora pela NxGate.", jaAvisados: ja })).entregue, true);
  const h = (await n.config()).historico.at(-1);
  assert.equal(h.tipo, "venda");assert.equal(h.title, "Venda aprovada · R$ 19,90");assert.equal(h.tag, tag);
  assert.ok(ja.has("https://fcm.googleapis.com/fcm/send/venda"));                                    // aparelho marcado para não receber de outra conta
  assert.deepEqual(await n.vendaPaga({ tag, titulo: "Venda aprovada · R$ 19,90" }), { ok: true, entregue: false, motivo: "repetida" });
  await n.preferencias({ venda: false });
  assert.deepEqual(await n.vendaPaga({ tag: "venda:99999999-2222-4333-8444-555555555555", titulo: "Outra" }), { ok: true, entregue: false, motivo: "desligado" });
});
test("venda paga: o mesmo aparelho assinado em duas contas recebe um aviso só", async (t) => {
  const a = (await servico(t, async () => {})).n, b = (await servico(t, async () => {})).n;
  const ec = createECDH("prime256v1"); ec.generateKeys();
  const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/mesmo", keys: { p256dh: ec.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") } };
  await a.assinar(sub); await b.assinar(sub);
  await a.preferencias({venda:true}); await b.preferencias({venda:true}); const ja = new Set(), tag = "venda:aaaaaaaa-2222-4333-8444-555555555555";
  await a.vendaPaga({ tag, titulo: "Venda aprovada · R$ 10,00", jaAvisados: ja });
  await b.vendaPaga({ tag, titulo: "Venda aprovada · R$ 10,00", jaAvisados: ja });
  assert.equal((await a.config()).entregas.length, 1);
  assert.equal((await b.config()).entregas.length, 0);                                               // a 2ª conta pulou o aparelho já avisado
});
test("resumo consolidado entra uma vez na fila push e respeita a preferência", async t => {
  const { n, sub } = await servico(t, async () => {});
  await n.assinar(sub);
  const evento = { dia: "2026-12-04", publicacoes: 10, contas: 10, proximo: "2026-12-05T10:00" };
  assert.equal((await n.avisarCampanhas(evento)).aviso, true);
  assert.equal((await n.avisarCampanhas(evento)).aviso, false);
  let cfg = await n.config();
  assert.equal(cfg.entregas.length, 1);
  assert.match(cfg.historico.at(-1).title, /10 publicações em 10 contas/);
  assert.match(cfg.historico.at(-1).body, /05\/12 às 10:00/);
  await n.preferencias({ disparo: false });
  assert.equal((await n.avisarCampanhas({ ...evento, dia: "2026-12-05" })).aviso, false);
  cfg = await n.config(); assert.equal(cfg.entregas.length, 1);
});
