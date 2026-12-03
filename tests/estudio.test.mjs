const consentimentoTikTok = () => ({privacy_level:"PUBLIC_TO_EVERYONE",allow_comment:true,allow_duet:true,allow_stitch:true,content_preview_confirmed:true,express_consent_given:true});
const autorizarFixtureTikTok = it => { if(it.redes?.tiktok)it.tiktok=consentimentoTikTok();return it;};
﻿// Testes do estúdio: agenda, conferência, medidas de arquivo, motor com um Zernio de mentira e o servidor HTTP.
// Rodar: node --test tests/
import test from "node:test";
process.env.ESTUDIO_SEM_SUPABASE = "1";
import assert from "node:assert/strict";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEMO = path.join(RAIZ, "demo");

const { proximosLivres, agoraNoFuso, somaMinutos, quandoValido, somaDias, diaDaSemana } = await import("../public/js/agenda.mjs");
const { conferir, temErro } = await import("../public/js/conferencia.mjs");
const { medir } = await import("../lib/midia.mjs");

// ---------- Zernio de mentira ----------
function zernioFalso() {
  const chamadas = [];
  const posts = {};
  const autos = {};
  let n = 0, nAuto = 0;
  const srv = http.createServer(async (req, res) => {
    const partes = [];
    for await (const p of req) partes.push(p);
    const bruto = Buffer.concat(partes);
    let corpo = null;
    try { corpo = bruto.length && req.headers["content-type"]?.includes("json") ? JSON.parse(bruto) : null; } catch {}
    const u = new URL(req.url, "http://x");
    chamadas.push({ metodo: req.method, caminho: u.pathname, busca: u.search, corpo, bytes: bruto.length, auth: req.headers.authorization, idem: req.headers["idempotency-key"] });
    const json = (s, d) => { res.writeHead(s, { "Content-Type": "application/json" }); res.end(JSON.stringify(d)); };
    const porta = srv.address().port;
    if (req.headers.authorization === "Bearer sk_chaveRuimRuimRuimRuimRuim000") return json(401, { error: "Unauthorized" });
    if (req.method === "PUT" && u.pathname.startsWith("/upload/")) { res.writeHead(200); return res.end(); }
    if (u.pathname === "/v1/profiles") return json(200, { profiles: [{ _id: "perfil1", name: "Default", isDefault: true }] });
    if (u.pathname === "/v1/accounts") return json(200, { accounts: [{ _id: "ig1", platform: "instagram", username: "minhamarca", isActive: true }, { _id: "tt1", platform: "tiktok", username: "minhamarca.tt", isActive: true }] });
    if (u.pathname.startsWith("/v1/connect/")) return json(200, { authUrl: `https://www.instagram.com/oauth/authorize?x=1&${u.searchParams}` });
    if (u.pathname.endsWith("/tiktok/creator-info")) return json(200, { privacyLevels: ["PUBLIC_TO_EVERYONE", "SELF_ONLY"] });
    if (u.pathname === "/v1/media/presign") {
      const k = `temp/${++n}_${corpo.filename}`;
      return json(200, { uploadUrl: `http://127.0.0.1:${porta}/upload/${k}`, publicUrl: `https://media.zernio.com/${k}`, key: k, expiresIn: 3600 });
    }
    if (req.method === "POST" && u.pathname === "/v1/posts") {
      const id = `post${String(++n).padStart(20, "0")}`;
      posts[id] = { _id: id, status: corpo.publishNow ? "published" : "scheduled", corpo };
      return json(201, { post: { _id: id, status: posts[id].status, mediaItems: corpo.mediaItems.map((m, i) => ({ ...m, url: `https://media.zernio.com/perm/${id}-${i}` })), platforms: corpo.platforms.map((p) => ({ platform: p.platform, status: posts[id].status })) } });
    }
    const m = u.pathname.match(/^\/v1\/posts\/(\w+)$/);
    if (m) {
      const p = posts[m[1]];
      if (!p) return json(404, { error: "Post not found" });
      if (req.method === "PUT") { p.corpo = { ...p.corpo, ...corpo }; return json(200, { post: { _id: p._id, status: "scheduled", platforms: [] } }); }
      if (req.method === "DELETE") { delete posts[m[1]]; return json(200, { ok: true }); }
      return json(200, { post: { _id: p._id, status: p.status, platforms: p.corpo.platforms.map((x) => ({ platform: x.platform, status: p.status, platformPostUrl: p.status === "published" ? `https://www.instagram.com/p/${p._id}/` : undefined })) } });
    }
    if (u.pathname === "/v1/comment-automations" && req.method === "POST") {
      const aid = `auto${++nAuto}`;
      autos[aid] = { id: aid, ...corpo, isActive: true, createdAt: new Date().toISOString(), stats: { triggered: 3, dmsSent: 3, delivered: 3, read: 2, dmsFailed: 0, linkClicks: 1, uniqueContacts: 3 } };
      return json(201, { success: true, automation: { id: aid } });
    }
    if (u.pathname === "/v1/analytics") return json(200, { overview: { lastSync: "2026-10-12T10:00:00Z" }, pagination: { total: 2 }, posts: [
      { _id: "ext1", content: "Post antigo\nsegunda linha", publishedAt: "2026-10-01T12:00:00Z", status: "published", mediaType: "VIDEO", platformPostUrl: "https://www.instagram.com/reel/x/", thumbnailUrl: "https://cdn/x.jpg", isExternal: true, analytics: { views: 900, reach: 700, likes: 40, comments: 5, saves: 9, shares: 3, engagementRate: 8.1 } },
      { _id: "ext2", content: "Carrossel", publishedAt: "2026-10-05T12:00:00Z", status: "published", mediaType: "CAROUSEL_ALBUM", isExternal: true, analytics: { impressions: 300, reach: 250, likes: 10, comments: 1, saves: 2, shares: 0, engagementRate: 5.2 } },
    ] });
    if (u.pathname === "/v1/accounts/follower-stats") return json(200, { accounts: [{ _id: u.searchParams.get("accountIds"), currentFollowers: 2412, growth: 12, growthPercentage: 0.5 }] });
    if (u.pathname === "/v1/analytics/best-time") return json(200, { slots: [
      { day_of_week: 0, hour: 2, avg_engagement: 300, post_count: 4 },   // segunda 02h UTC = domingo 23h em SP
      { day_of_week: 6, hour: 22, avg_engagement: 200, post_count: 3 },  // domingo 22h UTC = domingo 19h
      { day_of_week: 2, hour: 15, avg_engagement: 100, post_count: 2 },  // quarta 15h UTC = quarta 12h
      { day_of_week: 3, hour: 15, avg_engagement: 999, post_count: 0 },  // sem post: fica de fora
    ] });
    if (u.pathname === "/v1/comment-automations" && req.method === "GET") return json(200, { success: true, automations: Object.values(autos) });
    const ma = u.pathname.match(/^\/v1\/comment-automations\/(\w+)(\/logs)?$/);
    if (ma) {
      const a = autos[ma[1]];
      if (!a) return json(404, { error: "Automation not found" });
      if (ma[2]) return json(200, { success: true, logs: [{ commenterUsername: "cliente1", commentText: "QUERO", status: "sent", createdAt: new Date().toISOString() }, { commenterUsername: "cliente2", commentText: "quero!", status: "failed", error: "Usuário bloqueou mensagens", createdAt: "2020-01-01T00:00:00Z" }], pagination: { total: 2, hasMore: false } });
      if (req.method === "PATCH") { Object.assign(a, corpo); return json(200, { success: true, automation: a }); }
      if (req.method === "DELETE") { delete autos[ma[1]]; return json(200, { success: true }); }
      return json(200, { success: true, automation: a });
    }
    // caixa de comentários
    if (u.pathname === "/v1/inbox/comments" && req.method === "GET") {
      const conta = u.searchParams.get("accountId");
      if (conta === "ig1" && !u.searchParams.get("cursor")) return json(200, { data: [
        { id: "17890001", platform: "instagram", accountId: "ig1", accountUsername: "minhamarca", content: "Post com comentários\nsegunda linha", picture: "https://cdn/p1.jpg", permalink: "https://www.instagram.com/p/AAA/", createdTime: "2026-10-10T12:00:00Z", commentCount: 3, likeCount: 10 },
        { id: "17890002", platform: "instagram", accountId: "ig1", accountUsername: "minhamarca", content: "Sem comentário", createdTime: "2026-10-09T12:00:00Z", commentCount: 0 },
      ], pagination: { hasMore: true, nextCursor: "pag2" } });
      if (conta === "ig1") return json(200, { data: [{ id: "17890003", platform: "instagram", accountId: "ig1", content: "Post antigo", createdTime: "2026-09-01T12:00:00Z", commentCount: 1 }], pagination: { hasMore: false, nextCursor: null } });
      if (conta === "tt1") return json(200, { data: [{ id: "7300000000000000001", platform: "tiktok", accountId: "tt1", accountUsername: "minhamarca.tt", content: "Vídeo do TikTok", createdTime: "2026-10-11T12:00:00Z", commentCount: 2 }], pagination: { hasMore: false, nextCursor: null } });
      return json(200, { data: [], pagination: { hasMore: false } });
    }
    const mc = u.pathname.match(/^\/v1\/inbox\/comments\/([^/]+)(?:\/([^/]+)\/hide)?$/);
    if (mc) {
      if (mc[2]) return json(200, { status: "success", commentId: decodeURIComponent(mc[2]), hidden: req.method === "POST", platform: "instagram" });
      if (req.method === "GET") return json(200, { status: "success", comments: [
        { id: "c1", message: "Quero!", createdTime: "2026-10-10T13:00:00Z", from: { id: "u1", name: "Ana", username: "ana.cliente", isOwner: false }, likeCount: 2, replyCount: 1, url: "https://www.instagram.com/p/AAA/c/c1/", canReply: true, canDelete: true, canHide: true, isHidden: false,
          replies: [{ id: "c1r", message: "Te mandei!", createdTime: "2026-10-10T13:05:00Z", from: { id: "eu", name: "Minha Marca", username: "minhamarca", isOwner: true }, likeCount: 0, canDelete: true }] },
        { id: "c2", message: "Quanto custa?", createdTime: "2026-10-10T14:00:00Z", from: { id: "u2", name: "Bia", username: "bia", isOwner: false }, likeCount: 0, replyCount: 0, canReply: true, canDelete: true, canHide: true, isHidden: true, replies: [] },
      ], pagination: { hasMore: false, cursor: null } });
      if (req.method === "POST") return json(200, { success: true, data: { commentId: "novo1", isReply: !!corpo.commentId } });
      if (req.method === "DELETE") return json(200, { success: true, data: { message: "Comment deleted" } });
    }
    // análises novas da aba Resultados
    if (u.pathname === "/v1/analytics/dashboard") {
      const de = u.searchParams.get("fromDate"), ate = u.searchParams.get("toDate");
      const daily = [];
      for (let t = Date.parse(de); t <= Date.parse(ate); t += 86400e3) daily.push({ date: new Date(t).toISOString().slice(0, 10), impressions: 100, reach: 70, engagement: 5, views: 100, followersGained: 1 });
      return json(200, { dateRange: { fromDate: de, toDate: ate }, totals: { views: 3000, impressions: 3000, reach: 2100, likes: 90, comments: 10, shares: 20, saves: 30, engagementRate: 5 },
        previousTotals: { views: 2000, impressions: 2000, reach: 2100, likes: 50, comments: 5, shares: 10, saves: 10, engagementRate: 3.75 },
        followers: { current: 2412, gained: 30 }, previousFollowers: { current: 2382, gained: 10 }, daily, topPosts: [], recentPosts: [], dataAsOf: "2026-10-12T10:00:00Z" });
    }
    if (u.pathname === "/v1/analytics/daily-metrics") return json(200, { dailyData: [
      { date: "2000-01-01", postCount: 9, platforms: { instagram: 9 } }, // antes da janela pedida: não conta
      { date: new Date(Date.now() - 40 * 86400e3).toISOString().slice(0, 10), postCount: 3, platforms: { instagram: 3 } },
      { date: new Date(Date.now() - 50 * 86400e3).toISOString().slice(0, 10), postCount: 2, platforms: { instagram: 1, tiktok: 1 } },
    ] });
    if (u.pathname === "/v1/analytics/instagram/follower-history") return json(200, { success: true, metricType: "time_series", metrics: {
      follower_count: { total: 2412, values: [] },
      followers_gained: { total: 7, values: [{ date: "2026-10-10", value: 4 }, { date: "2026-10-11", value: 3 }] },
      followers_lost: { total: 2, values: [{ date: "2026-10-11", value: 2 }] } } });
    if (u.pathname === "/v1/analytics/instagram/online-followers") return json(200, { success: true, days: [
      // 01/10 07:00 UTC = fim do dia 30/09 no Pacífico. Hora "17" = 01/10 00:00 UTC = quarta 30/09 21h em São Paulo
      { endTime: "2026-10-01T07:00:00+0000", hours: { 0: 10, 17: 900, 20: 50 } },
    ] });
    if (u.pathname === "/v1/analytics/instagram/demographics") return json(403, { error: "Analytics add-on required" }); // um bloco falha: o resto continua
    if (u.pathname === "/v1/analytics/posting-frequency") return json(200, { frequency: [
      { platform: "instagram", posts_per_week: 1, avg_engagement_rate: 6, avg_engagement: 40, weeks_count: 4 },
      { platform: "instagram", posts_per_week: 3, avg_engagement_rate: 4, avg_engagement: 30, weeks_count: 3 },
      { platform: "instagram", posts_per_week: 9, avg_engagement_rate: 3, avg_engagement: 50, weeks_count: 1 }, // só 1 semana: não vale como ideal
    ] });
    if (u.pathname === "/v1/analytics/content-decay") return json(200, { buckets: [{ bucket_order: 0, bucket_label: "0-6h", avg_pct_of_final: 71.4, post_count: 6 }] });
    if (u.pathname === "/v1/accounts/health") return json(200, { summary: { total: 3, healthy: 2, warning: 0, error: 1, needsReconnect: 1 }, accounts: [
      { accountId: "ig1", platform: "instagram", username: "minhamarca", status: "healthy", canPost: true, tokenValid: true, needsReconnect: false, issues: [] },
      { accountId: "tt1", platform: "tiktok", username: "minhamarca.tt", status: "error", canPost: false, tokenValid: false, needsReconnect: true, issues: ["Token expirado"] },
      { accountId: "li1", platform: "linkedin", username: "outra", status: "healthy", canPost: true, needsReconnect: false, issues: [] },
    ] });
    return json(404, { error: "rota falsa não existe" });
  });
  return new Promise((r) => srv.listen(0, "127.0.0.1", () => r({ srv, chamadas, posts, base: `http://127.0.0.1:${srv.address().port}` })));
}

async function pastaTemp() {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "estudio-teste-"));
  await fs.mkdir(path.join(base, "dados"), { recursive: true });
  await fs.mkdir(path.join(base, "conteudo"), { recursive: true });
  return base;
}
const pastasDe = (base) => ({ base, dados: path.join(base, "dados"), conteudo: path.join(base, "conteudo"), publico: path.join(RAIZ, "public"), demo: DEMO });

// ---------- agenda ----------
test("agenda: próximo horário livre pula ocupado, passado e respeita a folga", () => {
  const grade = [{ dia: 1, hora: "09:00" }, { dia: 1, hora: "19:00" }, { dia: 3, hora: "12:00" }];
  const segunda = "2026-10-12"; // segunda-feira
  assert.equal(diaDaSemana(segunda), 1);
  const livres = proximosLivres(grade, new Set(["2026-10-12T19:00"]), "2026-10-12T08:50", 3);
  assert.deepEqual(livres, ["2026-10-14T12:00", "2026-10-19T09:00", "2026-10-19T19:00"]);
  const comFolga = proximosLivres(grade, new Set(), "2026-10-12T08:30", 1);
  assert.deepEqual(comFolga, ["2026-10-12T09:00"]);
  assert.deepEqual(proximosLivres([], new Set(), "2026-10-12T08:30", 1), []);
});
test("agenda: datas e fuso", () => {
  assert.equal(somaDias("2026-12-31", 1), "2027-01-01");
  assert.equal(somaMinutos("2026-10-12T23:50", 20), "2026-10-13T00:10");
  assert.ok(quandoValido("2026-10-12T09:00"));
  assert.ok(!quandoValido("2026-10-12 09:00"));
  assert.equal(agoraNoFuso("America/Sao_Paulo", new Date("2026-10-12T15:00:00Z")), "2026-10-12T12:00");
  assert.equal(agoraNoFuso("America/Manaus", new Date("2026-10-12T15:00:00Z")), "2026-10-12T11:00");
});

// ---------- conferência ----------
test("conferência: pega os erros que o Instagram e o TikTok recusariam", () => {
  const base = { redes: { instagram: true, tiktok: false }, legenda: { instagram: "Oi" }, midias: [{ arquivo: "01.png", tipo: "image", w: 1080, h: 1350, bytes: 1 }] };
  assert.ok(!temErro(conferir(base)));
  assert.ok(temErro(conferir({ ...base, midias: [{ arquivo: "retrato.png", tipo: "image", w: 1080, h: 1920, bytes: 1 }] })), "foto 9:16 deve ser recusada no feed");
  assert.ok(temErro(conferir({ ...base, midias: [] })));
  assert.ok(temErro(conferir({ ...base, redes: { instagram: false, tiktok: false } })));
  const hashtags = Array.from({ length: 31 }, (_, i) => `#tag${i}`).join(" ");
  assert.ok(temErro(conferir({ ...base, legenda: { instagram: hashtags } })));
  assert.ok(temErro(conferir({ ...base, midias: Array.from({ length: 11 }, (_, i) => ({ arquivo: `${i}.png`, tipo: "image", w: 1080, h: 1350 })) })));
  assert.ok(temErro(conferir({ ...base, midias: [{ arquivo: "v.mp4", tipo: "video", w: 1080, h: 1920, dur: 120, bytes: 1 }] })), "reels acima de 90 s");
  assert.ok(temErro(conferir({ ...base, midias: [{ arquivo: "x.png", tipo: "image", w: 3000, h: 1000 }] })), "proporção 3:1");
  assert.ok(temErro(conferir({ ...base, redes: { instagram: false, tiktok: true }, midias: [{ arquivo: "v.mp4", tipo: "video", dur: 2 }] })), "tiktok < 3 s");
  const auto = conferir({ ...base, automacao: { ativa: true, palavra: "", mensagem: "" } });
  assert.ok(temErro(auto));
  const semPedir = conferir({ ...base, automacao: { ativa: true, palavra: "QUERO", mensagem: "oi" } });
  assert.ok(!temErro(semPedir) && semPedir.some((c) => c.nivel === "aviso"));
  const longa = conferir({ ...base, legenda: { instagram: "x".repeat(130) } });
  assert.ok(longa.some((c) => c.nivel === "aviso" && c.texto.includes("125")));
});

// ---------- medidas ----------
test("medir: PNG e MP4 dos exemplos", async () => {
  const png = await medir(path.join(DEMO, "exemplo-carrossel-3-erros", "01.png"));
  assert.equal(png.tipo, "image");
  assert.equal(png.w, 1080); assert.equal(png.h, 1350);
  const mp4 = await medir(path.join(DEMO, "exemplo-reels-5-minutos", "video.mp4"));
  assert.equal(mp4.tipo, "video");
  assert.equal(mp4.w, 1080); assert.equal(mp4.h, 1920);
  assert.ok(Math.abs(mp4.dur - 8) < 0.3, `duração ${mp4.dur}`);
});

// ---------- motor com Zernio de mentira ----------
test("motor: chave, agendar, reagendar, resposta no direct, sincronizar, cancelar e encaixar", async (t) => {
  const z = await zernioFalso();
  t.after(() => z.srv.close());
  process.env.ZERNIO_BASE = z.base;
  const { Estudio } = await import("../lib/estudio.mjs");
  const base = await pastaTemp();
  const e = new Estudio(pastasDe(base));
  assert.equal(await e.primeiraVez(), true);
  assert.equal(await e.primeiraVez(), false, "só copia exemplos uma vez");

  await assert.rejects(e.salvarChave("abc"), /sk_/);
  await assert.rejects(e.salvarChave("sk_chaveRuimRuimRuimRuimRuim000"), /chave/i);
  const est = await e.salvarChave("sk_chaveBoaBoaBoaBoaBoaBoa1234");
  assert.equal(est.demo, false);
  assert.equal(est.contas.length, 2);
  assert.ok(!JSON.stringify(est).includes("sk_chaveBoaBoaBoaBoaBoaBoa1234"), "a chave inteira nunca volta pra tela");

  const link = await e.linkConectar("instagram", "http://127.0.0.1:4747/?voltou=1");
  assert.ok(link.startsWith("https://www.instagram.com/oauth"));
  assert.ok(z.chamadas.some((c) => c.caminho === "/v1/connect/instagram" && c.busca.includes("redirect_url=")));

  // carrossel com resposta no direct + primeiro comentário + TikTok com legenda própria
  const id = "exemplo-carrossel-3-erros";
  const it = await e.itens.ler(id);
  assert.equal(it.tipo, "carrossel");
  assert.equal(it.midias.length, 4);
  it.redes = { instagram: true, tiktok: true };
  it.legenda.tiktok = "Legenda curta pro TikTok";
  it.primeiroComentario = "Link na bio";
  it.origem = "claude"; // post feito pelo Claude (os exemplos do kit não podem ir pra rede de verdade)
  await e.itens.salvar(autorizarFixtureTikTok(it));

  const agora = agoraNoFuso("America/Sao_Paulo");
  const quando = somaMinutos(agora, 60 * 24).slice(0, 14) + "00";
  const ag = await e.agendar(id, { quando });
  assert.equal(ag.status, "agendado");
  assert.equal(ag.quando, quando);
  const criar = z.chamadas.find((c) => c.metodo === "POST" && c.caminho === "/v1/posts");
  assert.equal(criar.corpo.scheduledFor, `${quando}:00`);
  assert.equal(criar.corpo.timezone, "America/Sao_Paulo", JSON.stringify(criar.corpo));
  assert.equal(criar.corpo.mediaItems.length, 4);
  assert.ok(criar.corpo.mediaItems.every((m) => m.type === "image" && m.url.startsWith("https://media.zernio.com/temp/")));
  assert.deepEqual(criar.corpo.platforms.map((p) => p.platform), ["instagram", "tiktok"]);
  assert.equal(criar.corpo.platforms[0].platformSpecificData.firstComment, "Link na bio");
  assert.equal(criar.corpo.platforms[1].customContent, "Legenda curta pro TikTok");
  assert.equal(criar.corpo.tiktokSettings.privacy_level, "PUBLIC_TO_EVERYONE");
  assert.equal(criar.corpo.tiktokSettings.content_preview_confirmed, true);
  assert.equal(criar.corpo.tiktokSettings.allow_duet, undefined, "foto não leva dueto");
  assert.ok(criar.idem, "manda chave contra post duplicado");
  assert.equal(z.chamadas.filter((c) => c.metodo === "PUT" && c.caminho.startsWith("/upload/")).length, 4, "sobe os 4 arquivos");
  const auto = z.chamadas.find((c) => c.caminho === "/v1/comment-automations");
  assert.equal(auto.corpo.postId, ag.zernio.postId);
  assert.deepEqual(auto.corpo.keywords, ["QUERO"]);
  assert.equal(auto.corpo.accountId, "ig1");
  assert.equal(ag.automacao.automacaoId, "auto1");
  assert.ok(ag.midias.every((m) => m.url.includes("/perm/")), "guarda o link permanente");

  // aba Direct: listar, números, registro, editar com link, pausar e excluir
  const lista = await e.automacoes();
  assert.equal(lista.length, 1);
  assert.equal(lista[0].post.id, id, "liga a automação ao post do estúdio");
  assert.deepEqual(lista[0].palavras, ["QUERO"]);
  assert.equal(lista[0].numeros.enviados, 3);
  const reg = await e.registroAutomacao("auto1");
  assert.equal(reg.linhas.length, 2);
  assert.equal(reg.linhas[1].erro, "Usuário bloqueou mensagens");
  const uso = await e.usoDoMes();
  assert.equal(uso.enviados, 1, "conta só os directs enviados neste mês");
  await assert.rejects(e.editarAutomacao("auto1", { link: "site.com" }), /https/);
  await assert.rejects(e.editarAutomacao("auto1", { palavra: "duas palavras" }), /palavra só/);
  await assert.rejects(e.editarAutomacao("auto1", { mensagem: "x".repeat(700), link: "https://site.com" }), /640/);
  const ed = await e.editarAutomacao("auto1", { link: "https://metrik.com/material", textoBotao: "Pegar material" });
  const patch = z.chamadas.filter((c) => c.metodo === "PATCH" && c.caminho === "/v1/comment-automations/auto1").at(-1);
  assert.deepEqual(patch.corpo.buttons, [{ type: "url", title: "Pegar material", url: "https://metrik.com/material" }]);
  assert.ok(patch.corpo.dmMessage.endsWith("\n\nhttps://metrik.com/material"), "link também no texto pra quem não segue");
  assert.equal(ed.botoes[0].link, "https://metrik.com/material");
  const ed2 = await e.editarAutomacao("auto1", { link: "" });
  assert.equal(ed2.botoes.length, 0);
  assert.ok(!ed2.mensagem.includes("metrik.com"), "tirar o link limpa a mensagem");
  assert.equal((await e.editarAutomacao("auto1", { ativa: false })).ativa, false);
  assert.equal((await e.itens.ler(id)).automacao.link, "", "post local acompanha a edição");

  // reagendar: mesmo post, sem subir arquivo de novo
  const antes = z.chamadas.length;
  const quando2 = somaMinutos(quando, 120);
  const re = await e.agendar(id, { quando: quando2 });
  assert.equal(re.quando, quando2);
  const novas = z.chamadas.slice(antes);
  assert.ok(novas.some((c) => c.metodo === "PUT" && c.caminho === `/v1/posts/${ag.zernio.postId}`));
  assert.ok(!novas.some((c) => c.caminho.startsWith("/upload/") || c.caminho === "/v1/media/presign"), "não sobe de novo");
  assert.equal(novas.filter((c) => c.caminho === "/v1/comment-automations").length, 0, "não duplica a resposta no direct");

  // excluir a automação: some do Zernio e o post fica sem resposta automática
  await e.excluirAutomacao("auto1");
  assert.equal((await e.automacoes()).length, 0);
  assert.equal((await e.itens.ler(id)).automacao.automacaoId, null);

  // horário passado é recusado
  await assert.rejects(e.agendar(id, { quando: somaMinutos(agora, -60) }), /passou/);

  // sincronizar: quando o Zernio publica, o estúdio marca publicado com o link
  z.posts[ag.zernio.postId].status = "published";
  const item2 = await e.itens.ler(id);
  item2.quando = somaMinutos(agora, -1);
  await e.itens.salvar(autorizarFixtureTikTok(item2));
  const s = await e.sincronizar();
  assert.equal(s.mudou, 1);
  const pub = await e.itens.ler(id);
  assert.equal(pub.status, "publicado");
  assert.ok(pub.zernio.plataformas.instagram.url.includes("instagram.com/p/"));
  await assert.rejects(e.cancelar(id), /já saiu/);
  await assert.rejects(e.agendar(id, {}), /já foi publicado/);

  // reels: publicar agora vai com publishNow e dueto liberado no TikTok
  const r = await e.itens.ler("exemplo-reels-5-minutos");
  assert.equal(r.tipo, "reels");
  r.origem = "claude";
  await e.itens.salvar(autorizarFixtureTikTok(r));
  const agoraR = await e.agendar(r.id, { agora: true });
  assert.equal(agoraR.status, "publicado");
  const criarR = z.chamadas.filter((c) => c.metodo === "POST" && c.caminho === "/v1/posts").at(-1);
  assert.equal(criarR.corpo.publishNow, true);
  assert.equal(criarR.corpo.scheduledFor, undefined);
  assert.equal(criarR.corpo.tiktokSettings.allow_duet, true);
  assert.equal(criarR.corpo.mediaItems[0].type, "video");

  // cancelar um agendado volta pra pronto e apaga no Zernio
  const foto = await e.itens.ler("exemplo-foto-dica");
  assert.equal(foto.status, "rascunho", "sem legenda é rascunho");
  foto.legenda.instagram = "Responda em até 5 minutos.";
  foto.origem = "claude";
  await e.itens.salvar(autorizarFixtureTikTok(foto));
  assert.equal((await e.itens.ler(foto.id)).status, "pronto");
  const fAg = await e.agendar(foto.id, { quando: somaMinutos(agora, 600) });
  const c = await e.cancelar(foto.id);
  assert.equal(c.status, "pronto");
  assert.ok(z.chamadas.some((x) => x.metodo === "DELETE" && x.caminho === `/v1/posts/${fAg.zernio.postId}`));

  // conferência bloqueia no servidor também
  const ruim = await e.itens.ler(foto.id);
  ruim.legenda.instagram = Array.from({ length: 31 }, (_, i) => `#t${i}`).join(" ");
  await e.itens.salvar(autorizarFixtureTikTok(ruim));
  await assert.rejects(e.agendar(foto.id, {}), (err) => err.status === 422 && Array.isArray(err.conferencia));
  ruim.legenda.instagram = "ok de novo";
  await e.itens.salvar(autorizarFixtureTikTok(ruim));

  // post de exemplo do kit nunca vai pro Instagram de verdade nem entra no encaixe
  ruim.origem = "exemplo";
  await e.itens.salvar(autorizarFixtureTikTok(ruim));
  await assert.rejects(e.agendar(foto.id, {}), /exemplo do kit/);
  const vazio = await e.encaixar();
  assert.equal(vazio.ok.length, 0, "encaixe ignora os exemplos");
  ruim.origem = "claude";
  await e.itens.salvar(autorizarFixtureTikTok(ruim));

  // encaixar: posts prontos vão pros próximos horários livres da grade
  await e.ajustes({ grade: [0, 1, 2, 3, 4, 5, 6].map((dia) => ({ dia, hora: "23:59" })) });
  const enc = await e.encaixar();
  assert.equal(enc.falhas.length, 0, JSON.stringify(enc.falhas));
  assert.equal(enc.ok.length, 1);
  assert.ok(enc.ok[0].quando.endsWith("T23:59"));

  // post sumiu no Zernio: volta pra pronto com aviso
  const enc1 = await e.itens.ler(enc.ok[0].id);
  delete z.posts[enc1.zernio.postId];
  enc1.quando = somaMinutos(agora, -2);
  await e.itens.salvar(autorizarFixtureTikTok(enc1));
  await e.sincronizar();
  const sumiu = await e.itens.ler(enc1.id);
  assert.equal(sumiu.status, "pronto");
  assert.match(sumiu.erro, /apagado no Zernio/);

  await fs.rm(base, { recursive: true, force: true });
});

test("motor: sem chave roda o modo demonstração de ponta a ponta", async () => {
  delete process.env.ZERNIO_BASE;
  const { Estudio } = await import("../lib/estudio.mjs");
  const base = await pastaTemp();
  const e = new Estudio(pastasDe(base));
  await e.primeiraVez();
  await e.itens.salvar(autorizarFixtureTikTok(await e.itens.ler("exemplo-reels-5-minutos")));
  await assert.rejects(e.agendar("exemplo-reels-5-minutos", {}), /Conecte o Instagram/);
  const url = await e.linkConectar("instagram", "http://127.0.0.1:4747/?voltou=1");
  assert.match(url, /connected=instagram/);
  assert.deepEqual((await e.estado()).contas.map((c) => c.rede), ["instagram"], "modo demonstração mostra a conta de mentira");
  await e.linkConectar("tiktok", "http://127.0.0.1:4747/?voltou=1");
  const ag = await e.agendar("exemplo-reels-5-minutos", {});
  assert.equal(ag.status, "agendado");
  assert.ok(ag.quando);
  await fs.rm(base, { recursive: true, force: true });
});

// ---------- servidor HTTP ----------
test("servidor: tela, API, proteção e envio de arquivo", async (t) => {
  const base = await pastaTemp();
  process.env.ESTUDIO_PASTA = base;
  delete process.env.ZERNIO_BASE;
  const mod = await import(`../server.mjs?teste=${Date.now()}`);
  await mod.estudio.primeiraVez();
  const { srv, porta } = await mod.iniciar(0);
  t.after(() => { srv.close(); delete process.env.ESTUDIO_PASTA; });
  const B = `http://127.0.0.1:${porta}`;
  const H = { "x-estudio": "1", "Content-Type": "application/json" };

  const home = await fetch(`${B}/`);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Hydra Scale/);
  for (const arq of ["/js/app.mjs", "/js/conferencia.mjs", "/js/agenda.mjs", "/css/app.css", "/img/icone.svg"]) {
    assert.equal((await fetch(B + arq)).status, 200, arq);
  }

  const est = await (await fetch(`${B}/api/estado`)).json();
  assert.equal(est.demo, true);

  const { itens } = await (await fetch(`${B}/api/itens`)).json();
  assert.equal(itens.length, 3);
  assert.ok(itens.every((i) => Array.isArray(i.conferencia)));

  // bloqueios
  assert.equal((await fetch(`${B}/api/marca`, { method: "POST", body: "{}" })).status, 403, "sem cabeçalho do estúdio");
  assert.equal((await fetch(`${B}/api/marca`, { method: "POST", headers: { ...H, Origin: "https://site-malicioso.com" }, body: "{}" })).status, 403, "outro site");
  assert.notEqual((await fetch(`${B}/..%2f..%2fpackage.json`)).status, 200, "não sai da pasta public");
  assert.notEqual((await fetch(`${B}/midia/exemplo-foto-dica/..%2f..%2fdados%2fconfig.json`)).status, 200);

  // vídeo com Range (pro player pular)
  const parte = await fetch(`${B}/midia/exemplo-reels-5-minutos/video.mp4`, { headers: { Range: "bytes=0-99" } });
  assert.equal(parte.status, 206);
  assert.equal((await parte.arrayBuffer()).byteLength, 100);

  // marca
  const m = await (await fetch(`${B}/api/marca`, { method: "POST", headers: H, body: JSON.stringify({ nome: "Clínica Sorriso", usuario: "@clinicasorriso", cor: "#ff0000" }) })).json();
  assert.equal(m.marca.usuario, "clinicasorriso");
  assert.equal(m.marca.cor, "#ff0000");
  const m2 = await (await fetch(`${B}/api/marca`, { method: "POST", headers: H, body: JSON.stringify({ cor: "vermelho" }) })).json();
  assert.equal(m2.marca.cor, "#2952E3", "cor inválida volta pra padrão");

  // novo post pela tela + envio de arquivo
  const novo = await (await fetch(`${B}/api/itens`, { method: "POST", headers: H, body: JSON.stringify({ titulo: "Teste de envio" }) })).json();
  const id = novo.item.id;
  const png = await fs.readFile(path.join(DEMO, "exemplo-foto-dica", "01.png"));
  const env = await fetch(`${B}/api/itens/${id}/arquivos?nome=capa.png`, { method: "POST", headers: { "x-estudio": "1", "Content-Type": "image/png" }, body: png });
  const envJ = await env.json();
  assert.equal(env.status, 200, JSON.stringify(envJ));
  assert.equal(envJ.item.midias[0].w, 1080);
  const exe = await fetch(`${B}/api/itens/${id}/arquivos?nome=virus.exe`, { method: "POST", headers: { "x-estudio": "1" }, body: Buffer.from("MZ") });
  assert.equal(exe.status, 400);

  const pat = await (await fetch(`${B}/api/itens/${id}`, { method: "PATCH", headers: H, body: JSON.stringify({ legenda: { instagram: "Legenda nova" } }) })).json();
  assert.equal(pat.item.status, "pronto");

  // agendar sem conta conectada dá erro claro; conecta (demo) e agenda
  const semConta = await fetch(`${B}/api/itens/${id}/agendar`, { method: "POST", headers: H, body: "{}" });
  assert.equal(semConta.status, 400);
  assert.match((await semConta.json()).erro, /Conecte o Instagram/);
  const con = await (await fetch(`${B}/api/conectar?rede=instagram`)).json();
  assert.match(con.url, /voltou=1/);
  const ag = await fetch(`${B}/api/itens/${id}/agendar`, { method: "POST", headers: H, body: "{}" });
  const agJ = await ag.json();
  assert.equal(ag.status, 200, JSON.stringify(agJ));
  assert.equal(agJ.item.status, "agendado");

  // JSON quebrado não derruba
  assert.equal((await fetch(`${B}/api/marca`, { method: "POST", headers: H, body: "{quebrado" })).status, 400);
  // id inválido
  assert.ok([400, 404].includes((await fetch(`${B}/api/itens/..%2fdados`)).status));

  const del = await fetch(`${B}/api/itens/${id}`, { method: "DELETE", headers: H });
  assert.equal(del.status, 200);
  assert.equal((await fetch(`${B}/api/itens/${id}`)).status, 404);
  await fs.rm(base, { recursive: true, force: true });
});

test("agenda: fuso vazio ou estranho não passa", async () => {
  const { fusoValido } = await import("../public/js/agenda.mjs");
  assert.equal(fusoValido(undefined), false);
  assert.equal(fusoValido(""), false);
  assert.equal(fusoValido("Lua/Base"), false);
  assert.equal(fusoValido("America/Sao_Paulo"), true);
});

test("config: salvar ajustes não apaga as chaves de vídeo (groq/openai)", async () => {
  const { Estudio } = await import("../lib/estudio.mjs");
  const base = await pastaTemp();
  const e = new Estudio(pastasDe(base));
  await fs.writeFile(path.join(base, "dados", "config.json"), JSON.stringify({ groq: "gsk_teste", openai: "sk-teste" }));
  await e.ajustes({ grade: [{ dia: 1, hora: "10:00" }] });
  await e.gravarMarca({ nome: "X" });
  const cfg = JSON.parse(await fs.readFile(path.join(base, "dados", "config.json"), "utf8"));
  assert.equal(cfg.groq, "gsk_teste");
  assert.equal(cfg.openai, "sk-teste");
  const est = await e.estado();
  assert.ok(!JSON.stringify(est).includes("gsk_teste"), "chave extra não vai pra tela");
  await fs.rm(base, { recursive: true, force: true });
});

test("publicação com automação por modelo cria gatilho vinculado ao post publicado", async (t) => {
  const z=await zernioFalso(); t.after(()=>z.srv.close()); process.env.ZERNIO_BASE=z.base;
  const {Estudio}=await import("../lib/estudio.mjs"); const base=await pastaTemp(); t.after(()=>fs.rm(base,{recursive:true,force:true}));
  const e=new Estudio(pastasDe(base)); await e.salvarChave("sk_chaveBoaBoaBoaBoaBoaBoa1234"); await e.gravarConfig({...await e.config(),linha:"zernio"});
  const it=await e.itens.criar({titulo:"Vídeo demonstração"});
  await fs.copyFile(path.join(DEMO,"exemplo-carrossel-3-erros","01.png"),path.join(base,"conteudo",it.id,"foto.png"));
  const salvo=await e.itens.ler(it.id); salvo.midias[0].url="https://media.zernio.com/foto.png";salvo.midias[0].urlEm=new Date().toISOString();salvo.midias[0].urlDe="zernio";salvo.legenda.instagram="Comente QUERO para receber";salvo.redes={instagram:true,tiktok:false};salvo.automacao={ativa:true,palavra:"QUERO",mensagem:"Aqui está o material",link:"",textoBotao:"Abrir",pendenteCriacao:true};await e.itens.salvar(autorizarFixtureTikTok(salvo));
  const out=await e.agendar(it.id,{agora:true}); const call=z.chamadas.find(x=>x.caminho==="/v1/comment-automations"&&x.metodo==="POST");
  assert.ok(call,"criou automação no provedor fake");assert.equal(call.corpo.postId, out.zernio.postId);assert.deepEqual(call.corpo.keywords,["QUERO"]);assert.ok(call.corpo.postId,"vinculou ao post recém-criado");assert.ok(out.automacao.automacaoId);assert.equal(out.automacao.pendenteCriacao,false);
});
test("motor v2: Story, qualquer post, menção, exigir seguir, resultados e capa do Reels", async (t) => {
  const z = await zernioFalso();
  t.after(() => z.srv.close());
  process.env.ZERNIO_BASE = z.base;
  const { Estudio, corpoDirect } = await import("../lib/estudio.mjs");
  const base = await pastaTemp();
  const e = new Estudio(pastasDe(base));
  await e.salvarChave("sk_chaveBoaBoaBoaBoaBoaBoa1234");
  const ultimaAuto = () => z.chamadas.filter((x) => x.metodo === "POST" && x.caminho === "/v1/comment-automations").at(-1).corpo;

  // exigir seguir vira audience + followGate em português
  const c = corpoDirect({ mensagem: "Oi", link: "https://x.com/a", textoBotao: "Pegar", exigirSeguir: true });
  assert.deepEqual(c.audience, { followerStatus: "follower", whenUnknown: "verify" });
  assert.equal(c.followGate.buttonLabel, "Já sigo");
  assert.ok(c.followGate.message.length <= 640 && c.followGate.notFollowingMessage.length <= 1000);
  assert.equal(corpoDirect({ mensagem: "Oi" }).audience.followerStatus, "any");

  // Story sem palavra = qualquer resposta, vale pra conta toda
  const st = await e.criarAutomacao({ tipo: "story", mensagem: "Valeu por responder!" });
  const cSt = ultimaAuto();
  assert.equal(cSt.trigger, "story_reply");
  assert.deepEqual(cSt.keywords, []);
  assert.ok(!("platformPostId" in cSt) && !("postId" in cSt), "sem post: vale pra qualquer Story");
  assert.equal(cSt.accountId, "ig1");
  assert.equal(st.tipo, "story");

  await assert.rejects(e.criarAutomacao({ tipo: "conta", mensagem: "oi" }), /palavra/);
  await assert.rejects(e.criarAutomacao({ tipo: "conta", palavra: "duas palavras", mensagem: "oi" }), /sem espaço/);
  await assert.rejects(e.criarAutomacao({ tipo: "post", palavra: "X", mensagem: "oi" }), /Story/);
  await assert.rejects(e.criarAutomacao({ tipo: "story", palavra: "X", mensagem: "oi", link: "ftp://x" }), /https/);
  await assert.rejects(e.criarAutomacao({ tipo: "story", mensagem: "x".repeat(700), link: "https://a.com" }), /640/);

  const ct = await e.criarAutomacao({ tipo: "conta", palavra: "QUERO", mensagem: "Aqui está", link: "https://metrik.com/m", textoBotao: "Abrir", exigirSeguir: true });
  const cCt = ultimaAuto();
  assert.equal(cCt.trigger, "comment");
  assert.deepEqual(cCt.keywords, ["QUERO"]);
  assert.equal(cCt.commentReply, "Te mandei no direct!");
  assert.equal(cCt.audience.followerStatus, "follower");
  assert.equal(ct.tipo, "conta");
  assert.equal(ct.exigirSeguir, true);

  const mc = await e.criarAutomacao({ tipo: "mencao", palavra: "ignorada", mensagem: "Obrigado por marcar!" });
  const cMc = ultimaAuto();
  assert.equal(cMc.trigger, "story_mention");
  assert.deepEqual(cMc.keywords, []);
  assert.equal(mc.tipo, "mencao");

  // editar: Story pode ficar sem palavra; qualquer post não
  assert.deepEqual((await e.editarAutomacao(st.id, { palavra: "LINK" })).palavras, ["LINK"]);
  assert.deepEqual((await e.editarAutomacao(st.id, { palavra: "" })).palavras, []);
  await assert.rejects(e.editarAutomacao(ct.id, { palavra: "" }), /palavra/);
  const semSeguir = await e.editarAutomacao(ct.id, { exigirSeguir: false });
  assert.equal(semSeguir.exigirSeguir, false);
  assert.equal(z.chamadas.filter((x) => x.metodo === "PATCH").at(-1).corpo.audience.followerStatus, "any");

  // resultados: totais, melhores e horários convertidos (Zernio: 0 = segunda, UTC)
  const r = await e.resultados(30);
  assert.equal(r.demo, false);
  assert.equal(r.seguidores.total, 2412);
  assert.equal(r.totais.posts, 2);
  assert.equal(r.totais.views, 1200, "usa impressions quando não tem views");
  assert.equal(r.melhores[0].id, "ext1");
  assert.equal(r.melhores[0].tipo, "reels");
  assert.equal(r.posts[1].tipo, "carrossel");
  assert.equal(r.posts[0].titulo, "Post antigo");
  assert.deepEqual(r.horarios.map((h) => [h.dia, h.hora]), [[0, "23:00"], [0, "19:00"], [3, "12:00"]]);
  assert.ok(z.chamadas.some((x) => x.caminho === "/v1/accounts/follower-stats" && x.busca.includes("accountIds=ig1")));
  const est = await e.usarMelhoresHorarios();
  assert.deepEqual(est.grade, [{ dia: 0, hora: "23:00" }, { dia: 0, hora: "19:00" }, { dia: 3, hora: "12:00" }]);

  // capa do Reels: capa.png ao lado do vídeo vira instagramThumbnail; não entra como mídia
  const pasta = path.join(base, "conteudo", "reels-com-capa");
  await fs.mkdir(pasta, { recursive: true });
  await fs.copyFile(path.join(DEMO, "exemplo-reels-5-minutos", "video.mp4"), path.join(pasta, "video.mp4"));
  await fs.copyFile(path.join(DEMO, "exemplo-carrossel-3-erros", "01.png"), path.join(pasta, "capa.png"));
  await fs.writeFile(path.join(pasta, "legenda.txt"), "Reels com capa");
  const rc = await e.itens.ler("reels-com-capa");
  await e.itens.salvar(autorizarFixtureTikTok(rc));
  assert.equal(rc.capa, "capa.png");
  assert.equal(rc.midias.length, 1);
  assert.equal(rc.tipo, "reels");
  const quando = somaMinutos(agoraNoFuso("America/Sao_Paulo"), 60 * 30).slice(0, 14) + "00";
  await e.agendar("reels-com-capa", { quando });
  const post = z.chamadas.filter((x) => x.metodo === "POST" && x.caminho === "/v1/posts").at(-1).corpo;
  assert.equal(post.mediaItems.length, 1);
  assert.match(post.mediaItems[0].instagramThumbnail, /^https:\/\/media\.zernio\.com\/temp\/\d+_capa\.png$/);

  // num carrossel, "capa.png" é slide normal
  const pc = path.join(base, "conteudo", "carrossel-capa");
  await fs.mkdir(pc, { recursive: true });
  await fs.copyFile(path.join(DEMO, "exemplo-carrossel-3-erros", "01.png"), path.join(pc, "capa.png"));
  await fs.copyFile(path.join(DEMO, "exemplo-carrossel-3-erros", "02.png"), path.join(pc, "02.png"));
  const cc = await e.itens.ler("carrossel-capa");
  assert.equal(cc.capa, null);
  assert.equal(cc.midias.length, 2);
});

test("motor v2: resultados no modo demonstração avisam que são exemplo", async () => {
  const { Estudio } = await import("../lib/estudio.mjs");
  const e = new Estudio(pastasDe(await pastaTemp()));
  const r = await e.resultados(7);
  assert.equal(r.demo, true);
  assert.ok(r.posts.every((p) => /exemplo/.test(p.titulo)));
  assert.ok(r.horarios.length >= 3);
  // os números de exemplo batem entre si
  assert.equal(r.serie.length, 7);
  assert.equal(r.comparacao.views.agora, r.serie.reduce((s, x) => s + x.views, 0), "visualizações do topo = soma do gráfico");
  assert.equal(r.seguidores.ganho, r.ganhosPerdas.saldo, "ganho do topo = saldo dos ganhos e perdas");
  assert.equal(r.comparacao.posts.agora, r.posts.length);
  assert.ok(r.online && r.publico && r.frequencia.ideal, "demonstração mostra todos os blocos");
  assert.ok(r.recomendacoes.length >= 2 && r.recomendacoes.length <= 4);
  const r30 = await e.resultados(30);
  assert.equal(r30.formatos[0].tipo, "reels");
  assert.match(r30.recomendacoes[0].texto, /Reels têm .*× mais visualizações/);
});

test("resultados: contas puras (comparação, formatos, mapa de calor com fuso, público, ritmo, recomendações)", async () => {
  const R = await import("../lib/resultados.mjs");
  assert.deepEqual(R.comparar(150, 100), { agora: 150, antes: 100, dif: 50, pct: 50 });
  assert.equal(R.comparar(5, 0).pct, null, "antes zero: sem porcentagem");
  assert.equal(R.comparar(5, null).antes, null);

  // mapa de calor: hora "k" = endTime − 24 h + k h, convertida pro fuso do perfil (dia 0 = domingo)
  const dias = [{ endTime: "2026-10-01T07:00:00+0000", hours: { 0: 10, 17: 900, 20: 50 } }];
  const sp = R.mapaOnline(dias, "America/Sao_Paulo");
  assert.equal(sp.grade[3][4], 10, "hora 0 = 30/09 07:00 UTC = quarta 4h em SP");
  assert.equal(sp.grade[3][21], 900, "hora 17 = 01/10 00:00 UTC = quarta 21h em SP");
  assert.equal(sp.grade[4][0], 50, "hora 20 = 01/10 03:00 UTC = quinta 0h em SP");
  assert.deepEqual(sp.pico, { dia: 3, hora: 21, valor: 900 });
  const mn = R.mapaOnline(dias, "America/Manaus");
  assert.equal(mn.grade[3][20], 900, "Manaus é 1 h antes de SP");
  assert.equal(R.mapaOnline([], "America/Sao_Paulo"), null);
  assert.equal(R.mapaOnline([{ endTime: "lixo", hours: { 1: 3 } }], "America/Sao_Paulo"), null);

  // formatos: média por post e recomendação com a razão
  const post = (tipo, views, eng = 5) => ({ tipo, n: { views, alcance: views / 2, engajamento: eng } });
  const f = R.formatos([post("reels", 3000), post("reels", 3000), post("carrossel", 1000), post("carrossel", 1000), post("foto", 500)]);
  assert.deepEqual(f.lista.map((x) => [x.tipo, x.posts, x.views]), [["reels", 2, 3000], ["carrossel", 2, 1000], ["foto", 1, 500]]);
  assert.equal(f.recomendacao, "Seus Reels têm 3× mais visualizações que carrossel. Faça mais Reels.");
  assert.match(R.formatos([post("reels", 1000), post("reels", 1000), post("carrossel", 900), post("carrossel", 900)]).recomendacao, /parecido/);
  assert.match(R.formatos([post("reels", 1), post("reels", 1), post("reels", 1)]).recomendacao, /Todos.*Reels.*carrossel/);

  // público: porcentagem sobre o total, cidade sem o estado, país por extenso
  const pub = R.publico({ age: [{ dimension: "35-44", value: 25 }, { dimension: "25-34", value: 75 }], gender: [{ dimension: "M", value: 60 }, { dimension: "F", value: 40 }],
    city: [{ dimension: "Rio de Janeiro, Rio de Janeiro (state)", value: 5 }, { dimension: "São Paulo, São Paulo (state)", value: 20 }], country: [{ dimension: "BR", value: 98 }] });
  assert.deepEqual(pub.idade.map((x) => x.rotulo), ["25-34", "35-44"], "idade em ordem de faixa");
  assert.deepEqual(pub.cidades[0], { rotulo: "São Paulo", pct: 20 });
  assert.equal(pub.genero[0].rotulo, "Homens");
  assert.equal(pub.pais.rotulo, "Brasil");
  assert.equal(R.publico({}), null);

  // ritmo: ideal = mais interações na semana, só entre ritmos vistos 2+ semanas
  const fr = R.frequencia([{ posts_per_week: 1, avg_engagement: 40, avg_engagement_rate: 6, weeks_count: 4 }, { posts_per_week: 3, avg_engagement: 30, avg_engagement_rate: 4, weeks_count: 3 }, { posts_per_week: 9, avg_engagement: 50, avg_engagement_rate: 3, weeks_count: 1 }]);
  assert.equal(fr.ideal.porSemana, 3);
  assert.equal(fr.ideal.naSemana, 90);

  // ganhos e perdas: sem histórico, cai no saldo diário
  const gp = R.ganhosPerdas({ metrics: {} }, [{ data: "2026-10-01", seguidores: 3 }, { data: "2026-10-02", seguidores: -1 }]);
  assert.deepEqual([gp.fonte, gp.ganhos, gp.perdidos, gp.saldo], ["saldo", 3, 1, 2]);
  assert.equal(R.ganhosPerdas(null, [{ data: "x", seguidores: 0 }]), null);

  // recomendações: só com dado, no máximo 4
  const rec = R.recomendacoes({ dias: 30, totais: { posts: 5, views: 8500 }, formatos: f.lista, formatoDica: f.recomendacao, online: sp, frequencia: fr, vida: { primeiras6h: 80, posts: 5 },
    melhores: [{ titulo: "Campeão", link: "https://x", n: { views: 5000 } }], horarios: [] });
  assert.deepEqual(rec.map((x) => x.tipo), ["formato", "horario", "ritmo", "campeao"]);
  assert.match(rec[1].titulo, /21h/);
  assert.match(rec[3].texto, /2,9× a sua média/);
  assert.deepEqual(R.recomendacoes({ dias: 30, totais: { posts: 0, views: 0 }, formatos: [], melhores: [], horarios: [] }).map((x) => x.tipo), ["comeco"]);
  assert.match(R.motivo({ status: 403, message: "x", detalhe: { error: "Analytics add-on required" } }), /complemento de Análises/);
  assert.match(R.motivo({ status: 429 }), /devagar/);
});

test("resultados: comparação, série, mapa de calor, um bloco falhando e cache de 10 minutos", async (t) => {
  const z = await zernioFalso();
  t.after(() => z.srv.close());
  process.env.ZERNIO_BASE = z.base;
  const { Estudio } = await import("../lib/estudio.mjs");
  const e = new Estudio(pastasDe(await pastaTemp()));
  await e.salvarChave("sk_chaveBoaBoaBoaBoaBoaBoa1234");
  const antes = z.chamadas.length;
  const r = await e.resultados(30);
  const pedidos = z.chamadas.slice(antes);
  assert.ok(pedidos.every((x) => x.metodo === "GET"), "Resultados só lê");
  assert.deepEqual(r.comparacao.views, { agora: 3000, antes: 2000, dif: 1000, pct: 50 });
  assert.equal(r.comparacao.alcance.pct, 0);
  assert.equal(r.comparacao.engajamento.dif, 1.25);
  assert.deepEqual(r.comparacao.salvosEnvios, { agora: 50, antes: 20, dif: 30, pct: 150 });
  assert.deepEqual(r.comparacao.seguidores, { agora: 12, antes: 10, dif: 2, pct: 20 }, "ganho de agora vem do follower-stats, o de antes do painel");
  assert.deepEqual([r.comparacao.posts.agora, r.comparacao.posts.antes], [2, 4], "antes = só os posts do Instagram do período anterior");
  assert.equal(r.serie.length, 30);
  assert.equal(r.serie.at(-1).data, agoraNoFuso("America/Sao_Paulo").slice(0, 10), "último dia = hoje no fuso do perfil");
  const dash = pedidos.find((x) => x.caminho === "/v1/analytics/dashboard");
  assert.match(dash.busca, /compare=previous_period/);
  assert.match(dash.busca, /profileId=perfil1/);
  assert.match(pedidos.find((x) => x.caminho.endsWith("/follower-history")).busca, /accountId=ig1/);
  assert.deepEqual([r.ganhosPerdas.fonte, r.ganhosPerdas.ganhos, r.ganhosPerdas.perdidos, r.ganhosPerdas.saldo], ["historico", 7, 2, 5]);
  assert.deepEqual(r.online.pico, { dia: 3, hora: 21, valor: 900 });
  assert.equal(r.frequencia.ideal.porSemana, 3);
  assert.equal(r.vida.primeiras6h, 71);
  assert.deepEqual(r.formatos.map((x) => x.tipo), ["reels", "carrossel"]);
  // demografia falhou (403): só esse bloco some, com o motivo em português
  assert.equal(r.publico, null);
  assert.match(r.avisos.publico, /complemento de Análises/);
  assert.ok(r.falhas.publico && !r.falhas.painel && !r.falhas.online);
  assert.equal(r.avisos.online, null);
  assert.ok(r.recomendacoes.length >= 2 && r.recomendacoes.length <= 4, `${r.recomendacoes.length} recomendações`);
  assert.equal(r.horarios.length, 3, "melhores horários continuam");

  // cache: trocar de aba e voltar não pede de novo; "Atualizar" (novo) pede
  const n1 = z.chamadas.length;
  await e.resultados(30);
  assert.equal(z.chamadas.length, n1, "segunda vez vem da memória");
  await e.resultados(30, { novo: true });
  assert.ok(z.chamadas.length > n1, "Atualizar busca de novo");
  const n2 = z.chamadas.length;
  await e.resultados(7);
  assert.ok(z.chamadas.length > n2, "outro período busca o dele");
  // 90 dias: histórico de seguidores pede no máximo 88 dias
  await e.resultados(90);
  const h90 = new URLSearchParams(z.chamadas.filter((x) => x.caminho.endsWith("/follower-history")).at(-1).busca);
  assert.ok((Date.parse(h90.get("toDate")) - Date.parse(h90.get("fromDate"))) / 86400e3 <= 88);
});

test("resultados: sem conta do Instagram, os blocos da conta explicam o que fazer", async (t) => {
  const z = await zernioFalso();
  t.after(() => z.srv.close());
  process.env.ZERNIO_BASE = z.base;
  const { Estudio } = await import("../lib/estudio.mjs");
  const e = new Estudio(pastasDe(await pastaTemp()));
  await e.salvarChave("sk_chaveBoaBoaBoaBoaBoaBoa1234");
  const cfg = await e.config();
  await e.gravarConfig({ ...cfg, contas: cfg.contas.filter((a) => a.platform !== "instagram") });
  const r = await e.resultados(30);
  assert.equal(r.online, null);
  assert.match(r.avisos.online, /não disponibilizada para esta rede/);
  assert.ok(!Object.values(r.falhas).some(Boolean), "falta de conta não é falha");
  assert.ok(!z.chamadas.some((x) => x.caminho.includes("/instagram/")), "não pede dados de conta que não existe");
});

test("pauta: anotar, não duplicar, mover, ligar ao post e excluir", async () => {
  const { Pauta } = await import("../lib/pauta.mjs");
  const base = await pastaTemp();
  const p = new Pauta(pastasDe(base));
  assert.deepEqual(await p.listar(), []);
  const r = await p.adicionar([{ titulo: "3 erros no orçamento", gancho: "Seu cliente some?", formato: "carrossel" }, { titulo: "Bastidor da clínica", formato: "nada" }]);
  assert.equal(r.criadas.length, 2);
  assert.equal(r.criadas[1].formato, "", "formato desconhecido vira livre");
  assert.equal(r.criadas[0].origem, "claude");
  const rep = await p.adicionar({ titulo: "3 ERROS no orçamento!" }, "pessoa");
  assert.equal(rep.criadas.length, 0, "mesmo título (sem acento/caixa) não duplica");
  assert.equal(rep.repetidas.length, 1);
  await assert.rejects(p.adicionar({ titulo: "  " }), /título/);
  await assert.rejects(p.adicionar({ titulo: "x", fonte: "javascript:alert(1)" }), /https/);
  const id = r.criadas[0].id;
  await assert.rejects(p.editar(id, { status: "voando" }), /Status/);
  assert.equal((await p.editar(id, { status: "produzindo" })).status, "produzindo");
  const lig = await p.ligar(id, "2026-10-12-post-x");
  assert.equal(lig.status, "feito");
  assert.equal(lig.itemId, "2026-10-12-post-x");
  const lista = await p.listar();
  assert.equal(lista[0].status, "ideia", "ideias primeiro");
  await p.editar(r.criadas[1].id, { status: "descartada" });
  assert.equal((await p.adicionar({ titulo: "Bastidor da clínica" })).criadas.length, 1, "descartada não bloqueia anotar de novo");
  await assert.rejects(p.adicionar({ titulo: "Aniversário", prazo: "15/11" }), /AAAA-MM-DD/);
  const an = (await p.adicionar({ titulo: "5 anos de clínica", prazo: "2026-11-15" })).criadas[0];
  const cedo = (await p.adicionar({ titulo: "Dia do dentista", prazo: "2026-10-25" })).criadas[0];
  const ideiasAgora = (await p.listar()).filter((i) => i.status === "ideia");
  assert.deepEqual(ideiasAgora.slice(0, 2).map((i) => i.id), [cedo.id, an.id], "prazo mais perto primeiro");
  assert.equal((await p.editar(an.id, { status: "virou" })).status, "feito", "aceita 'virou' como sinônimo");
  await p.excluir(id);
  await assert.rejects(p.excluir(id), /não encontrada/);
});

test("servidor: rotas da pauta", async (t) => {
  const base = await pastaTemp();
  process.env.ESTUDIO_PASTA = base;
  const mod = await import(`../server.mjs?pauta=${Date.now()}`);
  const { srv, porta } = await mod.iniciar(0);
  t.after(() => { srv.close(); delete process.env.ESTUDIO_PASTA; });
  const B = `http://127.0.0.1:${porta}`;
  const H = { "x-estudio": "1", "Content-Type": "application/json" };
  const c = await (await fetch(`${B}/api/pauta`, { method: "POST", headers: H, body: JSON.stringify({ titulo: "Ideia da tela", formato: "reels" }) })).json();
  assert.equal(c.criadas[0].origem, "pessoa");
  const id = c.criadas[0].id;
  const l = await (await fetch(`${B}/api/pauta`, { headers: H })).json();
  assert.equal(l.ideias.length, 1);
  const e = await (await fetch(`${B}/api/pauta/${id}`, { method: "PATCH", headers: H, body: JSON.stringify({ status: "descartada" }) })).json();
  assert.equal(e.ideia.status, "descartada");
  assert.equal((await fetch(`${B}/api/pauta/../../x`, { method: "DELETE", headers: H })).status >= 400, true);
  assert.equal((await fetch(`${B}/api/pauta/${id}`, { method: "DELETE", headers: H })).status, 200);
  assert.equal((await fetch(`${B}/api/pauta`, { method: "POST", body: "{}" })).status, 403, "sem cabeçalho do estúdio");
});

// ---------- v1.3: comentários, Story e saúde das contas ----------
test("comentários: listar das duas contas, normalizar, responder, ocultar, apagar e validar", async (t) => {
  const z = await zernioFalso();
  t.after(() => z.srv.close());
  process.env.ZERNIO_BASE = z.base;
  const { Estudio } = await import("../lib/estudio.mjs");
  const base = await pastaTemp();
  const e = new Estudio(pastasDe(base));
  await e.salvarChave("sk_chaveBoaBoaBoaBoaBoaBoa1234");

  // lista: Instagram + TikTok juntos, mais novo primeiro, post sem comentário fica de fora
  const r = await e.comentariosPosts();
  assert.equal(r.semConta, false);
  assert.deepEqual(r.posts.map((p) => p.postId), ["7300000000000000001", "17890001"]);
  const ig = r.posts[1];
  assert.equal(ig.rede, "instagram");
  assert.equal(ig.texto, "Post com comentários", "só a 1ª linha");
  assert.equal(ig.capa, "https://cdn/p1.jpg");
  assert.equal(ig.nComentarios, 3);
  assert.equal(ig.accountId, "ig1");
  assert.equal(ig.link, "https://www.instagram.com/p/AAA/");
  assert.equal(r.posts[0].rede, "tiktok");
  const lista = z.chamadas.filter((c) => c.caminho === "/v1/inbox/comments");
  assert.equal(lista.length, 2, "uma chamada por conta");
  const qIg = new URLSearchParams(lista.find((c) => c.busca.includes("ig1")).busca);
  assert.equal(qIg.get("platform"), "instagram");
  assert.equal(qIg.get("sortBy"), "date");
  assert.equal(qIg.get("sortOrder"), "desc");
  assert.ok(+qIg.get("limit") >= 1 && +qIg.get("limit") <= 100);
  assert.equal(new URLSearchParams(lista.find((c) => c.busca.includes("tt1")).busca).get("platform"), "tiktok");
  assert.ok(r.cursor, "tem mais página no Instagram");
  const r2 = await e.comentariosPosts(r.cursor);
  assert.deepEqual(r2.posts.map((p) => p.postId), ["17890003"]);
  assert.equal(r2.cursor, null);
  const pag2 = z.chamadas.filter((c) => c.caminho === "/v1/inbox/comments").slice(2);
  assert.equal(pag2.length, 1, "a 2ª página só pede da conta que tinha mais");
  assert.equal(new URLSearchParams(pag2[0].busca).get("cursor"), "pag2");
  await assert.rejects(e.comentariosPosts("lixo!!"), /inválida/);

  // conversa: respondido (a conta respondeu), meu (comentário da própria conta), respostas aninhadas
  const conv = await e.comentariosDoPost("17890001", "ig1");
  const get = z.chamadas.at(-1);
  assert.equal(get.caminho, "/v1/inbox/comments/17890001");
  assert.equal(new URLSearchParams(get.busca).get("accountId"), "ig1");
  assert.equal(conv.rede, "instagram");
  assert.equal(conv.comentarios.length, 2);
  const [c1, c2] = conv.comentarios;
  assert.equal(c1.respondido, true);
  assert.equal(c1.meu, false);
  assert.equal(c1.respostas.length, 1);
  assert.equal(c1.respostas[0].meu, true);
  assert.equal(c1.autor.usuario, "ana.cliente");
  assert.equal(c1.curtidas, 2);
  assert.equal(c1.url, "https://www.instagram.com/p/AAA/c/c1/");
  assert.equal(c2.respondido, false);
  assert.equal(c2.oculto, true);

  // responder um comentário (commentId) e comentar direto no post
  const resp = await e.responderComentario("17890001", { accountId: "ig1", texto: "  Obrigado!  ", comentarioId: "c2" });
  const posts = () => z.chamadas.filter((c) => c.metodo === "POST" && c.caminho === "/v1/inbox/comments/17890001");
  assert.deepEqual(posts().at(-1).corpo, { accountId: "ig1", message: "Obrigado!", commentId: "c2" });
  assert.equal(resp.comentarioId, "novo1");
  assert.equal(resp.ehResposta, true);
  await e.responderComentario("17890001", { accountId: "ig1", texto: "Oi, pessoal" });
  assert.equal(posts().at(-1).corpo.commentId, undefined);

  // validação: nada disso chega no Zernio
  const n = posts().length;
  await assert.rejects(e.responderComentario("17890001", { accountId: "ig1", texto: "   ", comentarioId: "c2" }), /Escreva/);
  await assert.rejects(e.responderComentario("17890001", { accountId: "ig1", texto: "x".repeat(2201) }), /2200/);
  await assert.rejects(e.responderComentario("../x", { accountId: "ig1", texto: "oi" }), /inválido/);
  await assert.rejects(e.responderComentario("..", { accountId: "ig1", texto: "oi" }), /inválido/, "só pontos não passa");
  await assert.rejects(e.responderComentario("17890001", { accountId: "ig1", texto: "oi", comentarioId: "a/b" }), /inválido/);
  await assert.rejects(e.responderComentario("17890001", { accountId: "outra", texto: "oi" }), /não está conectada/);
  await assert.rejects(e.comentariosDoPost("17890001", "x".repeat(121)), /inválida/);
  assert.equal(posts().length, n);

  // ocultar e mostrar (só Instagram)
  const o = await e.ocultarComentario("17890001", "c2", "ig1", true);
  assert.equal(o.oculto, true);
  const hide = z.chamadas.at(-1);
  assert.equal(hide.metodo, "POST");
  assert.equal(hide.caminho, "/v1/inbox/comments/17890001/c2/hide");
  assert.deepEqual(hide.corpo, { accountId: "ig1" });
  const m = await e.ocultarComentario("17890001", "c2", "ig1", false);
  assert.equal(m.oculto, false);
  const unhide = z.chamadas.at(-1);
  assert.equal(unhide.metodo, "DELETE");
  assert.equal(unhide.caminho, "/v1/inbox/comments/17890001/c2/hide");
  assert.equal(new URLSearchParams(unhide.busca).get("accountId"), "ig1");
  await assert.rejects(e.ocultarComentario("7300000000000000001", "c9", "tt1", true), /Instagram/);

  // apagar
  assert.deepEqual(await e.apagarComentario("17890001", "ig1", "c2"), { ok: true });
  const del = z.chamadas.at(-1);
  assert.equal(del.metodo, "DELETE");
  assert.equal(del.caminho, "/v1/inbox/comments/17890001");
  const qd = new URLSearchParams(del.busca);
  assert.equal(qd.get("accountId"), "ig1");
  assert.equal(qd.get("commentId"), "c2");
  await assert.rejects(e.apagarComentario("17890001", "ig1", ""), /inválido/);

  // saúde: só Instagram e TikTok; quem precisa reconectar vem marcado
  const s = await e.saude();
  const h = z.chamadas.find((c) => c.caminho === "/v1/accounts/health");
  assert.equal(new URLSearchParams(h.busca).get("profileId"), "perfil1");
  assert.equal(s.demo, false);
  assert.deepEqual(s.contas.map((c) => c.rede), ["instagram", "tiktok"]);
  assert.deepEqual(s.contas[0], { id: "ig1", rede: "instagram", usuario: "minhamarca", status: "healthy", ok: true, reconectar: false, podePostar: true, problemas: [], venceEm: null });
  assert.equal(s.contas[1].ok, false);
  assert.equal(s.contas[1].reconectar, true);
  assert.equal(s.contas[1].podePostar, false);
  assert.deepEqual(s.contas[1].problemas, ["Token expirado"]);
  await fs.rm(base, { recursive: true, force: true });
});

test("Story: conferência própria (sem legenda, só Instagram, 1 mídia, até 60 s e 100 MB)", () => {
  const base = { story: true, redes: { instagram: true, tiktok: false }, legenda: { instagram: "" }, midias: [{ arquivo: "01.png", tipo: "image", w: 1080, h: 1920, bytes: 1 }], automacao: { ativa: false } };
  const ok = conferir(base);
  assert.ok(!temErro(ok), JSON.stringify(ok));
  assert.ok(!ok.some((c) => /Legenda/.test(c.texto)), "Story não pede legenda");
  const erroDe = (it) => conferir(it).filter((c) => c.nivel === "erro").map((c) => c.texto).join(" | ");
  assert.match(erroDe({ ...base, tiktok:consentimentoTikTok(), redes: { instagram: true, tiktok: true } }), /Story só sai no Instagram/);
  assert.match(erroDe({ ...base, midias: [base.midias[0], { ...base.midias[0], arquivo: "02.png" }] }), /uma imagem ou um vídeo por vez/);
  assert.match(erroDe({ ...base, midias: [{ arquivo: "v.mp4", tipo: "video", w: 1080, h: 1920, dur: 61, bytes: 1 }] }), /até 60 segundos/);
  assert.match(erroDe({ ...base, midias: [{ arquivo: "v.mp4", tipo: "video", w: 1080, h: 1920, dur: 30, bytes: 101 * 1024 * 1024 }] }), /100 MB/);
  assert.ok(!temErro(conferir({ ...base, midias: [{ arquivo: "v.mp4", tipo: "video", w: 1080, h: 1920, dur: 59, bytes: 50 * 1024 * 1024 }] })), "vídeo de 59 s passa");
  const deitada = conferir({ ...base, midias: [{ arquivo: "x.png", tipo: "image", w: 3000, h: 1000 }] });
  assert.ok(!temErro(deitada), "regra de proporção do feed não vale pro Story");
  assert.ok(deitada.some((c) => c.nivel === "aviso" && /9:16/.test(c.texto)));
  assert.match(erroDe({ ...base, automacao: { ativa: true, palavra: "QUERO", mensagem: "oi" } }), /Respostas automáticas/);
});

test("Story: post vai com contentType story, sem legenda e sem primeiro comentário; não ocupa a grade nem entra no encaixe", async (t) => {
  const z = await zernioFalso();
  t.after(() => z.srv.close());
  process.env.ZERNIO_BASE = z.base;
  const { Estudio } = await import("../lib/estudio.mjs");
  const base = await pastaTemp();
  const e = new Estudio(pastasDe(base));
  await e.salvarChave("sk_chaveBoaBoaBoaBoaBoaBoa1234");
  for (const nome of ["story-teste", "story-dois"]) {
    const d = path.join(base, "conteudo", nome);
    await fs.mkdir(d, { recursive: true });
    await fs.copyFile(path.join(DEMO, "exemplo-foto-dica", "01.png"), path.join(d, "01.png"));
    await fs.writeFile(path.join(d, "item.json"), JSON.stringify({ titulo: nome, story: true, primeiroComentario: "não vai no Story", origem: "claude" }));
  }
  const it = await e.itens.ler("story-teste");
  assert.equal(it.tipo, "story");
  assert.equal(it.story, true);
  assert.equal(it.status, "pronto", "Story fica pronto sem legenda");
  assert.deepEqual(it.redes, { instagram: true, tiktok: false });

  await e.ajustes({ grade: [0, 1, 2, 3, 4, 5, 6].map((dia) => ({ dia, hora: "23:59" })) });
  const q = await e.proximoLivre();
  const autos = z.chamadas.filter((c) => c.caminho === "/v1/comment-automations").length;
  const ag = await e.agendar("story-teste", { quando: q });
  assert.equal(ag.status, "agendado");
  const corpo = z.chamadas.filter((c) => c.metodo === "POST" && c.caminho === "/v1/posts").at(-1).corpo;
  assert.deepEqual(corpo.platforms, [{ platform: "instagram", accountId: "ig1", platformSpecificData: { contentType: "story" } }]);
  assert.ok(!("content" in corpo), "Story vai sem texto");
  assert.equal(corpo.tiktokSettings, undefined);
  assert.equal(corpo.mediaItems.length, 1);
  assert.equal(corpo.mediaItems[0].instagramThumbnail, undefined);
  assert.equal(z.chamadas.filter((c) => c.caminho === "/v1/comment-automations").length, autos, "Story não cria resposta no direct");

  assert.equal(await e.proximoLivre(), q, "Story agendado não ocupa o horário da grade");
  const enc = await e.encaixar();
  assert.equal(enc.ok.length, 0, "encaixe ignora Story");
  assert.equal(enc.falhas.length, 0);
  assert.equal((await e.itens.ler("story-dois")).status, "pronto");
  await fs.rm(base, { recursive: true, force: true });
});

test("carrossel formato story: 1080x1920 e um post por slide", async (t) => {
  const base = await pastaTemp();
  process.env.ESTUDIO_PASTA = base;
  t.after(async () => { delete process.env.ESTUDIO_PASTA; await fs.rm(base, { recursive: true, force: true }); });
  const mod = await import(`../ferramentas/carrossel.mjs?story=${Date.now()}`);
  if (!mod.acharNavegador()) { t.skip("sem Chrome nem Edge neste computador"); return; }
  const roteiro = path.join(base, "roteiro.json");
  await fs.writeFile(roteiro, JSON.stringify({
    formato: "story", titulo: "Bastidor", quando: "2030-01-07T10:00", legenda: { instagram: "não vai" },
    slides: [{ tipo: "capa", titulo: "Bastidor da *semana*" }, { tipo: "texto", titulo: "Parte dois", texto: "Um texto curto." }],
  }));
  const r = await mod.gerar(roteiro);
  assert.equal(r.ids.length, 2);
  const { Itens } = await import("../lib/itens.mjs");
  const itens = new Itens(path.join(base, "conteudo"));
  for (const [i, id] of r.ids.entries()) {
    const it = await itens.ler(id);
    assert.equal(it.story, true);
    assert.equal(it.tipo, "story");
    assert.equal(it.titulo, `Bastidor (${i + 1}/2)`);
    assert.deepEqual(it.redes, { instagram: true, tiktok: false });
    assert.equal(it.legenda.instagram, "");
    assert.equal(it.quando, `2030-01-07T10:0${i}`, "1 minuto entre um Story e o outro");
    assert.equal(it.midias.length, 1);
    assert.equal(it.midias[0].w, 1080);
    assert.equal(it.midias[0].h, 1920);
    assert.ok(!temErro(conferir(it)), JSON.stringify(conferir(it)));
  }
});

test("servidor v1.3: comentários, saúde, Story e proteção", async (t) => {
  const base = await pastaTemp();
  process.env.ESTUDIO_PASTA = base;
  delete process.env.ZERNIO_BASE;
  const mod = await import(`../server.mjs?v13=${Date.now()}`);
  await mod.estudio.primeiraVez();
  const { srv, porta } = await mod.iniciar(0);
  t.after(async () => { srv.close(); delete process.env.ESTUDIO_PASTA; await fs.rm(base, { recursive: true, force: true }); });
  const B = `http://127.0.0.1:${porta}`;
  const H = { "x-estudio": "1", "Content-Type": "application/json" };
  const j = async (r) => ({ status: r.status, d: await r.json() });

  // saúde na demonstração: sem conta, nada pra avisar
  assert.deepEqual((await j(await fetch(`${B}/api/saude`))).d.contas, []);

  // comentários de exemplo aparecem mesmo sem conectar (modo demonstração)
  const { d: lista } = await j(await fetch(`${B}/api/comentarios`));
  assert.equal(lista.posts.length, 3);
  assert.ok(lista.posts.every((p) => /exemplo/.test(p.texto)));
  assert.deepEqual([...new Set(lista.posts.map((p) => p.rede))].sort(), ["instagram", "tiktok"]);
  const url = `${B}/api/comentarios/demo-ig-post-1`;
  const ver = async () => (await j(await fetch(`${url}?conta=demo-instagram`))).d.comentarios;
  const c = await ver();
  assert.equal(c.find((x) => x.id === "demo-c1").respondido, true);
  assert.equal(c.find((x) => x.id === "demo-c2").respondido, false);

  // proteção: sem o cabeçalho do estúdio ou vindo de outro site, nada passa
  const corpo = JSON.stringify({ conta: "demo-instagram", texto: "Obrigado!", comentarioId: "demo-c2" });
  assert.equal((await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: corpo })).status, 403);
  assert.equal((await fetch(url, { method: "POST", headers: { ...H, Origin: "https://site-malicioso.com" }, body: corpo })).status, 403);
  assert.equal((await fetch(`${url}?conta=demo-instagram&comentario=demo-c3`, { method: "DELETE" })).status, 403);
  assert.equal((await fetch(`${url}/ocultar`, { method: "POST", body: JSON.stringify({ conta: "demo-instagram", comentarioId: "demo-c3", ocultar: true }) })).status, 403);

  // responder
  const resp = await j(await fetch(url, { method: "POST", headers: H, body: corpo }));
  assert.equal(resp.status, 201, JSON.stringify(resp.d));
  assert.ok(resp.d.comentarioId);
  const depois = (await ver()).find((x) => x.id === "demo-c2");
  assert.equal(depois.respondido, true);
  assert.equal(depois.respostas.at(-1).texto, "Obrigado!");
  assert.equal(depois.respostas.at(-1).meu, true);
  assert.equal((await fetch(url, { method: "POST", headers: H, body: JSON.stringify({ conta: "demo-instagram", texto: "  " }) })).status, 400);

  // ocultar, mostrar e apagar
  const oc = await j(await fetch(`${url}/ocultar`, { method: "POST", headers: H, body: JSON.stringify({ conta: "demo-instagram", comentarioId: "demo-c3", ocultar: true }) }));
  assert.equal(oc.d.oculto, true);
  assert.equal((await ver()).find((x) => x.id === "demo-c3").oculto, true);
  assert.equal((await fetch(`${url}/ocultar`, { method: "POST", headers: H, body: JSON.stringify({ conta: "demo-instagram", comentarioId: "demo-c3" }) })).status, 400, "ocultar precisa ser true/false");
  await fetch(`${url}/ocultar`, { method: "POST", headers: H, body: JSON.stringify({ conta: "demo-instagram", comentarioId: "demo-c3", ocultar: false }) });
  assert.equal((await ver()).find((x) => x.id === "demo-c3").oculto, false);
  assert.equal((await fetch(`${url}?conta=demo-instagram&comentario=demo-c3`, { method: "DELETE", headers: H })).status, 200);
  assert.ok(!(await ver()).some((x) => x.id === "demo-c3"));

  // ids estranhos e conta que não é do estúdio
  assert.equal((await fetch(`${B}/api/comentarios/x$y?conta=demo-instagram`)).status, 400);
  assert.equal((await fetch(`${url}?conta=outra-conta`)).status, 404);
  assert.equal((await fetch(`${url}?conta=a%2Fb`)).status, 400);

  // Story pela tela: liga no post de 1 imagem, fica pronto sem legenda
  const st = await j(await fetch(`${B}/api/itens/exemplo-foto-dica`, { method: "PATCH", headers: H, body: JSON.stringify({ story: true, redes: { instagram: true, tiktok: false } }) }));
  assert.equal(st.d.item.story, true);
  assert.equal(st.d.item.tipo, "story");
  assert.equal(st.d.item.status, "pronto");
  assert.ok(!temErro(st.d.item.conferencia));

  // depois de conectar (demo), a saúde mostra a conta funcionando
  await fetch(`${B}/api/conectar?rede=instagram`);
  const sd = (await j(await fetch(`${B}/api/saude`))).d;
  assert.equal(sd.contas.length, 1);
  assert.equal(sd.contas[0].ok, true);
});


test('reagendamento do limite diário nunca recria post se o provedor devolver 404',async(t)=>{
 const {Estudio}=await import('../lib/estudio.mjs');
 const base=await pastaTemp();t.after(async()=>{const alvo=path.resolve(base),temp=path.resolve(os.tmpdir());if(path.dirname(alvo)===temp&&path.basename(alvo).startsWith('estudio-teste-'))await fs.rm(alvo,{recursive:true,force:true});});
 const e=new Estudio(pastasDe(base));await e.primeiraVez();
 const it=await e.itens.ler('exemplo-carrossel-3-erros');it.origem='claude';it.status='agendado';it.redes={instagram:true,tiktok:false};it.zernio={postId:'postantigo',linha:'zernio'};
 for(const m of it.midias){m.url='https://media.zernio.com/perm/foto.png';m.urlDe='zernio';}
 await e.itens.salvar(it);let criados=0,atualizados=0;e.cliente=()=>({atualizarPost:async()=>{atualizados++;throw Object.assign(Error('Post não encontrado'),{status:404});},criarPost:async()=>{criados++;return {};}});e.contasAtuais=async()=>[{_id:'ig1',platform:'instagram',isActive:true}];
 const quando=somaMinutos(agoraNoFuso('America/Sao_Paulo'),60);
 await assert.rejects(e.agendar(it.id,{quando,somenteAtualizar:true}),/não encontrado/);assert.equal(criados,0);assert.equal(atualizados,1);assert.equal((await e.itens.ler(it.id)).zernio.postId,'postantigo');
});
