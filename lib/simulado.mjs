// Modo demonstração: imita o Zernio sem internet e sem publicar nada de verdade.
// Serve pra pessoa ver o estúdio funcionando antes de colar a chave, e pros testes.
import path from "node:path";
import crypto from "node:crypto";
import { lerJSON, gravarJSON } from "./util.mjs";
import { agoraNoFuso, somaDias } from "../public/js/agenda.mjs";

export class ZernioSimulado {
  constructor(pastaDados, fuso = "America/Sao_Paulo") {
    this.arquivo = path.join(pastaDados, "simulado.json");
    this.fuso = fuso;
    this.simulado = true;
  }
  async estado() { return (await lerJSON(this.arquivo, null)) || { conectadas: {}, posts: {}, automacoes: {} }; }
  async gravar(e) { return gravarJSON(this.arquivo, e); }

  async perfis() { return [{ _id: "demo-perfil", name: "Default", isDefault: true }]; }
  async contas() {
    const e = await this.estado();
    return Object.keys(e.conectadas).map((rede) => ({
      _id: `demo-${rede}`, platform: rede, username: e.conectadas[rede], isActive: true,
    }));
  }
  async urlConectar(rede, _perfil, voltarPara) {
    const e = await this.estado();
    const marca = await lerJSON(path.join(path.dirname(this.arquivo), "marca.json"), {});
    e.conectadas[rede] = String(marca?.usuario || "").replace(/^@/, "") || "sua.marca";
    await this.gravar(e);
    const u = new URL(voltarPara || "http://127.0.0.1/");
    u.searchParams.set("connected", rede);
    return u.toString();
  }
  async criadorTikTok() {
    return { privacyLevels: ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "SELF_ONLY"] };
  }
  async subirArquivo(_caminho, nome) {
    return `https://demo.local/midia/${crypto.randomBytes(4).toString("hex")}-${encodeURIComponent(nome)}`;
  }
  async criarPost(corpo) {
    const e = await this.estado();
    const id = crypto.randomBytes(12).toString("hex");
    const status = corpo.publishNow ? "published" : corpo.scheduledFor ? "scheduled" : "draft";
    e.posts[id] = { _id: id, status, scheduledFor: corpo.scheduledFor || null, timezone: corpo.timezone || this.fuso, platforms: corpo.platforms.map((p) => p.platform) };
    await this.gravar(e);
    return { post: this.formatar(e.posts[id]) };
  }
  async atualizarPost(id, corpo) {
    const e = await this.estado();
    const p = e.posts[id];
    if (!p) throw Object.assign(new Error("O Zernio não encontrou esse post."), { status: 404 });
    if (corpo.scheduledFor) { p.scheduledFor = corpo.scheduledFor; p.status = "scheduled"; }
    await this.gravar(e);
    return { post: this.formatar(p) };
  }
  async apagarPost(id) {
    const e = await this.estado();
    delete e.posts[id];
    await this.gravar(e);
    return {};
  }
  async lerPost(id) {
    const e = await this.estado();
    const p = e.posts[id];
    if (!p) throw Object.assign(new Error("O Zernio não encontrou esse post."), { status: 404 });
    if (p.status === "scheduled" && p.scheduledFor && p.scheduledFor.slice(0, 16) <= agoraNoFuso(p.timezone)) {
      p.status = "published";
      await this.gravar(e);
    }
    return { post: this.formatar(p) };
  }
  formatar(p) {
    return {
      _id: p._id, status: p.status, scheduledFor: p.scheduledFor,
      platforms: p.platforms.map((platform) => ({
        platform, status: p.status,
        platformPostUrl: p.status === "published" ? (platform === "tiktok" ? "https://www.tiktok.com/" : "https://www.instagram.com/") : undefined,
      })),
    };
  }
  async criarAutomacao(corpo) {
    const e = await this.estado();
    const id = crypto.randomBytes(12).toString("hex");
    e.automacoes[id] = { ...corpo, id, isActive: true, createdAt: new Date().toISOString(), stats: { triggered: 0, dmsSent: 0, delivered: 0, dmsFailed: 0, linkClicks: 0, uniqueContacts: 0 } };
    await this.gravar(e);
    return { success: true, automation: { id } };
  }
  async listarAutomacoes() { return Object.entries((await this.estado()).automacoes || {}).map(([id, a]) => ({ ...a, id: a.id || id })); } // registros antigos sem id dentro
  async editarAutomacao(id, corpo) {
    const e = await this.estado();
    if (!e.automacoes[id]) throw Object.assign(new Error("Automação não encontrada."), { status: 404 });
    Object.assign(e.automacoes[id], corpo);
    await this.gravar(e);
    return { success: true, automation: e.automacoes[id] };
  }
  async registroAutomacao() { return { logs: [], total: 0, temMais: false }; }
  // números de EXEMPLO (a tela avisa que é demonstração). Todos saem do mesmo gerador, então batem entre si:
  // os seguidores ganhos do topo são a soma do gráfico, os posts do período são os da tabela etc.
  async numeros({ desde } = {}) {
    const posts = TODOS_DEMO.map(([ha, t, tipo, prod, views, reach, likes, comments, saves, shares], i) => ({
      _id: `demo-post-${i}`, content: t, publishedAt: new Date(Date.now() - ha * 86400e3).toISOString(), mediaType: tipo, mediaProductType: prod,
      platformPostUrl: "https://www.instagram.com/", thumbnailUrl: null, isExternal: false,
      analytics: { views, reach, likes, comments, saves, shares, engagementRate: +(((likes + comments + saves + shares) / reach) * 100).toFixed(2) },
    })).filter((p) => !desde || p.publishedAt.slice(0, 10) >= desde);
    return { posts, pagination: { total: posts.length }, overview: { lastSync: new Date().toISOString() } };
  }
  async seguidores(_conta, desde) {
    const ha = desde ? Math.max(0, Math.round((Date.parse(diaUTC(0)) - Date.parse(desde)) / 86400e3)) : 29;
    const ganho = diasDemo(ha, 0).reduce((s, d) => s + d.ganhos - d.perdidos, 0);
    return { currentFollowers: SEGUIDORES_DEMO, growth: ganho, growthPercentage: +((ganho / (SEGUIDORES_DEMO - ganho)) * 100).toFixed(1) };
  }
  async melhorHorario() {
    return [{ day_of_week: 2, hour: 22, avg_engagement: 120, post_count: 3 }, { day_of_week: 4, hour: 15, avg_engagement: 96, post_count: 2 }, { day_of_week: 0, hour: 23, avg_engagement: 80, post_count: 2 }];
  }
  async painel({ desde, ate }) {
    const n = Math.round((Date.parse(ate) - Date.parse(desde)) / 86400e3) + 1;
    const agora = diasDemo(n - 1, 0), antes = diasDemo(2 * n - 1, n);
    const tot = (lista) => {
      const t = { impressions: 0, reach: 0, likes: 0, comments: 0, shares: 0, saves: 0, clicks: 0, views: 0 };
      for (const d of lista) { t.views += d.views; t.impressions += d.views; t.reach += d.alcance; t.likes += d.curtidas; t.comments += d.comentarios; t.saves += d.salvos; t.shares += d.envios; }
      t.engagementRate = +(((t.likes + t.comments + t.saves + t.shares) / t.impressions) * 100).toFixed(2);
      return t;
    };
    const ganho = (lista) => lista.reduce((s, d) => s + d.ganhos - d.perdidos, 0);
    return {
      dateRange: { fromDate: desde, toDate: ate }, totals: tot(agora), previousTotals: tot(antes),
      followers: { current: SEGUIDORES_DEMO, gained: ganho(agora) }, previousFollowers: { current: SEGUIDORES_DEMO - ganho(agora), gained: ganho(antes) },
      daily: agora.map((d) => ({ date: d.data, impressions: d.views, reach: d.alcance, views: d.views, engagement: d.curtidas + d.comentarios + d.salvos + d.envios, followersGained: d.ganhos - d.perdidos })),
      topPosts: [], recentPosts: [], dataAsOf: new Date().toISOString(),
    };
  }
  // posts por dia de publicação (os mesmos da tabela)
  async metricasDiarias({ desde }) {
    const n = Math.round((Date.parse(diaUTC(0)) - Date.parse(desde)) / 86400e3);
    const porDia = new Map();
    for (const p of TODOS_DEMO) if (p[0] <= n) porDia.set(diaUTC(p[0]), (porDia.get(diaUTC(p[0])) || 0) + 1);
    return [...porDia].map(([date, qtd]) => ({ date, postCount: qtd, platforms: { instagram: qtd } })).sort((a, b) => a.date.localeCompare(b.date));
  }
  async historicoSeguidores(_conta, desde, ate) {
    const n = Math.round((Date.parse(ate) - Date.parse(desde)) / 86400e3);
    const dias = diasDemo(n, 0);
    const serie = (k) => ({ total: dias.reduce((s, d) => s + d[k], 0), values: dias.map((d) => ({ date: d.data, value: d[k] })) });
    return { success: true, platform: "instagram", metricType: "time_series", metrics: { followers_gained: serie("ganhos"), followers_lost: serie("perdidos") } };
  }
  // Mesmo formato do Meta: um dia por linha, terminando às 07:00 UTC (meia-noite no Pacífico), horas "0" a "23".
  async seguidoresOnline() {
    const dias = [];
    for (let ha = 29; ha >= 2; ha--) {
      const fim = Date.parse(`${diaUTC(ha - 1)}T07:00:00Z`);
      const hours = {};
      for (let k = 0; k < 24; k++) {
        const t = new Date(fim - 24 * 3600e3 + k * 3600e3);
        const local = (t.getUTCHours() + 21) % 24; // horário de Brasília (UTC−3)
        const curva = 0.12 + 0.55 * Math.exp(-((local - 12.5) ** 2) / 6) + 0.85 * Math.exp(-((local - 20) ** 2) / 5) + (local >= 7 && local <= 22 ? 0.18 : 0);
        const diaSem = new Date(t.getTime() - 3 * 3600e3).getUTCDay();
        const fator = diaSem === 0 || diaSem === 6 ? 0.86 : diaSem === 3 || diaSem === 4 ? 1.06 : 1;
        hours[String(k)] = Math.round(SEGUIDORES_DEMO * 0.34 * curva * fator * (0.96 + 0.08 * ruido(ha * 24 + k)));
      }
      dias.push({ endTime: new Date(fim).toISOString().replace(".000Z", "+0000"), hours });
    }
    return dias;
  }
  async publico() {
    const de = (lista) => lista.map(([dimension, pct]) => ({ dimension, value: Math.round((SEGUIDORES_DEMO * pct) / 100) }));
    return {
      age: de([["18-24", 14], ["25-34", 38], ["35-44", 27], ["45-54", 13], ["55-64", 6], ["65+", 2]]),
      gender: de([["F", 61], ["M", 37], ["U", 2]]),
      city: de([["São Paulo, São Paulo (state)", 22], ["Campinas, São Paulo (state)", 8], ["Rio de Janeiro, Rio de Janeiro (state)", 6], ["Belo Horizonte, Minas Gerais", 4], ["Curitiba, Paraná", 3]]),
      country: de([["BR", 96], ["PT", 2], ["US", 1]]),
    };
  }
  async frequencia() {
    return [[1, 6.1, 210, 3], [2, 5.6, 190, 5], [3, 5.2, 176, 6], [4, 4.6, 150, 3], [6, 3.1, 92, 1]]
      .map(([posts_per_week, avg_engagement_rate, avg_engagement, weeks_count]) => ({ platform: "instagram", posts_per_week, avg_engagement_rate, avg_engagement, weeks_count }));
  }
  async vidaDosPosts() {
    return [["0-6h", 62], ["6-12h", 74], ["12-24h", 83], ["1-2d", 91], ["2-7d", 97], ["7-30d", 99], ["30d+", 100]]
      .map(([bucket_label, avg_pct_of_final], bucket_order) => ({ bucket_order, bucket_label, avg_pct_of_final, post_count: 18 }));
  }
  async apagarAutomacao(id) {
    const e = await this.estado();
    delete e.automacoes[id];
    await this.gravar(e);
    return {};
  }

  // ---------- comentários de EXEMPLO (a tela avisa que é demonstração) ----------
  // Ficam em dados/simulado.json: responder, ocultar e apagar mudam de verdade o estado de mentira.
  // as contas pedem os comentários ao mesmo tempo: cria o exemplo uma vez só
  comentariosDemo() {
    if (!this._criandoDemo) this._criandoDemo = this._comentariosDemo().finally(() => { this._criandoDemo = null; });
    return this._criandoDemo;
  }
  async _comentariosDemo() {
    const e = await this.estado();
    if (e.comentarios) return e;
    const h = (horas) => new Date(Date.now() - horas * 3600e3).toISOString();
    const de = (n) => ({ id: `demo-u${n}`, name: `Cliente Exemplo ${n}`, username: `cliente.exemplo${n}`, picture: null, isOwner: false });
    const eu = (rede) => ({ id: `demo-voce-${rede}`, name: "Sua marca", username: e.conectadas[rede] || "sua.marca", picture: null, isOwner: true });
    const c = (id, quem, texto, horas, extra = {}) => ({ id, message: texto, createdTime: h(horas), from: quem, likeCount: 0, replyCount: 0, url: null, replies: [], canReply: true, canDelete: true, canHide: true, isHidden: false, ...extra });
    e.comentarios = {
      "demo-ig-post-1": {
        post: { id: "demo-ig-post-1", platform: "instagram", accountId: "demo-instagram", content: "3 erros que fazem o cliente sumir (exemplo)\nArrasta pro lado.", picture: null, permalink: null, createdTime: h(30), likeCount: 182 },
        comentarios: [
          c("demo-c1", de(1), "QUERO o modelo! (exemplo)", 5, { likeCount: 2, replies: [c("demo-c1r", eu("instagram"), "Te mandei no direct! (exemplo)", 4.9)] }),
          c("demo-c2", de(2), "Isso acontece direto comigo, qual é o terceiro erro? (exemplo)", 3, { likeCount: 1 }),
          c("demo-c3", de(3), "Muito bom, salvei aqui (exemplo)", 1),
        ],
      },
      "demo-ig-post-2": {
        post: { id: "demo-ig-post-2", platform: "instagram", accountId: "demo-instagram", content: "Responda em até 5 minutos (exemplo)", picture: null, permalink: null, createdTime: h(80), likeCount: 410 },
        comentarios: [c("demo-c4", de(4), "Quanto custa a consultoria? (exemplo)", 20)],
      },
      "demo-tt-post-1": {
        post: { id: "demo-tt-post-1", platform: "tiktok", accountId: "demo-tiktok", content: "Responda em até 5 minutos (exemplo)", picture: null, permalink: null, createdTime: h(60), likeCount: 95 },
        comentarios: [c("demo-c5", de(5), "Fiz isso e funcionou! (exemplo)", 12, { canDelete: false, canHide: false })],
      },
    };
    for (const p of Object.values(e.comentarios)) p.comentarios.forEach((x) => { x.replyCount = x.replies.length; });
    await this.gravar(e);
    return e;
  }
  async postsComComentarios({ accountId }) {
    const e = await this.comentariosDemo();
    const posts = Object.values(e.comentarios).filter((p) => p.post.accountId === accountId).map((p) => ({
      ...p.post, accountUsername: e.conectadas[p.post.platform] || "sua.marca",
      commentCount: p.comentarios.reduce((s, x) => s + 1 + x.replies.length, 0),
    }));
    return { posts, temMais: false, cursor: null, falhas: [] };
  }
  async comentarios(postId, accountId, { commentId } = {}) {
    const p = (await this.comentariosDemo()).comentarios[postId];
    if (!p || p.post.accountId !== accountId) throw Object.assign(new Error("O Zernio não encontrou esse post."), { status: 404 });
    const lista = commentId ? p.comentarios.find((x) => x.id === commentId)?.replies || [] : p.comentarios;
    return { comentarios: structuredClone(lista), temMais: false, cursor: null };
  }
  async responderComentario(postId, { accountId, mensagem, commentId }) {
    const e = await this.comentariosDemo();
    const p = e.comentarios[postId];
    if (!p || p.post.accountId !== accountId) throw Object.assign(new Error("O Zernio não encontrou esse post."), { status: 404 });
    const rede = p.post.platform;
    const novo = { id: `demo-r${crypto.randomBytes(4).toString("hex")}`, message: mensagem, createdTime: new Date().toISOString(),
      from: { id: `demo-voce-${rede}`, name: "Sua marca", username: e.conectadas[rede] || "sua.marca", picture: null, isOwner: true },
      likeCount: 0, replyCount: 0, url: null, replies: [], canReply: true, canDelete: true, canHide: rede === "instagram", isHidden: false };
    if (commentId) {
      const pai = p.comentarios.find((x) => x.id === commentId);
      if (!pai) throw Object.assign(new Error("O Zernio não encontrou esse comentário."), { status: 404 });
      pai.replies.push(novo);
      pai.replyCount = pai.replies.length;
    } else p.comentarios.push(novo);
    await this.gravar(e);
    return { success: true, data: { commentId: novo.id, isReply: !!commentId } };
  }
  async apagarComentario(postId, accountId, commentId) {
    const e = await this.comentariosDemo();
    const p = e.comentarios[postId];
    if (!p || p.post.accountId !== accountId) throw Object.assign(new Error("O Zernio não encontrou esse post."), { status: 404 });
    const antes = JSON.stringify(p.comentarios);
    p.comentarios = p.comentarios.filter((x) => x.id !== commentId);
    for (const x of p.comentarios) { x.replies = x.replies.filter((r) => r.id !== commentId); x.replyCount = x.replies.length; }
    if (JSON.stringify(p.comentarios) === antes) throw Object.assign(new Error("O Zernio não encontrou esse comentário."), { status: 404 });
    await this.gravar(e);
    return { success: true };
  }
  async ocultarComentario(postId, commentId, accountId, ocultar = true) {
    const e = await this.comentariosDemo();
    const p = e.comentarios[postId];
    if (!p || p.post.accountId !== accountId) throw Object.assign(new Error("O Zernio não encontrou esse post."), { status: 404 });
    const c = p.comentarios.flatMap((x) => [x, ...x.replies]).find((x) => x.id === commentId);
    if (!c) throw Object.assign(new Error("O Zernio não encontrou esse comentário."), { status: 404 });
    c.isHidden = !!ocultar;
    await this.gravar(e);
    return { hidden: !!ocultar };
  }
  // na demonstração as contas conectadas estão sempre saudáveis
  async saudeContas() {
    const contas = (await this.contas()).map((a) => ({ accountId: a._id, platform: a.platform, username: a.username, status: "healthy", canPost: true, tokenValid: true, needsReconnect: false, issues: [] }));
    return { resumo: { total: contas.length, healthy: contas.length, warning: 0, error: 0, needsReconnect: 0 }, contas };
  }

  // ---------- linha GoHighLevel (demonstração): mesmo formato das estatísticas do Social Planner ----------
  async estatisticas() {
    const agora = diasDemo(6, 0), antes = diasDemo(13, 7);
    const soma = (l, k) => l.reduce((s, d) => s + d[k], 0);
    const mud = (a, b) => (b ? (((a - b) / b) * 100).toFixed(2) : 0);
    const dias = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const posts = POSTS_DEMO.filter((p) => p[0] <= 6).length;
    const eng = (l) => soma(l, "curtidas") + soma(l, "comentarios") + soma(l, "envios");
    return {
      dayRange: agora.map((d) => dias[new Date(`${d.data}T12:00:00Z`).getUTCDay()]),
      totals: { posts, likes: soma(agora, "curtidas"), followers: soma(agora, "ganhos"), impressions: soma(agora, "views"), comments: soma(agora, "comentarios") },
      postPerformance: { impressions: agora.map((d) => d.views), likes: agora.map((d) => d.curtidas), comments: agora.map((d) => d.comentarios) },
      breakdowns: {
        posts: { total: posts, platforms: { instagram: { value: posts, change: mud(posts, 3) } } },
        impressions: { total: soma(agora, "views"), platforms: { instagram: { value: soma(agora, "views"), change: mud(soma(agora, "views"), soma(antes, "views")) } } },
        reach: { total: soma(agora, "alcance"), platforms: { instagram: { value: soma(agora, "alcance"), change: mud(soma(agora, "alcance"), soma(antes, "alcance")) } } },
        engagement: { instagram: { likes: soma(agora, "curtidas"), comments: soma(agora, "comentarios"), shares: soma(agora, "envios"), change: mud(eng(agora), eng(antes)) } },
      },
      platformTotals: { followers: { instagram: { total: soma(agora, "ganhos"), series: agora.map((d) => d.ganhos) } } },
    };
  }
  async postsPublicados() {
    return POSTS_DEMO.filter((p) => p[0] <= 6).map(([ha, t, tipo, , , , likes, comments, , shares], i) => ({
      _id: `demo-ghl-${i}`, accountId: "demo-instagram", accountIds: ["demo-instagram"], platform: "instagram", status: "published",
      type: tipo === "VIDEO" ? "reel" : "post", summary: t, media: tipo === "CAROUSEL_ALBUM" ? [{}, {}, {}] : [{}],
      publishedAt: new Date(Date.now() - ha * 86400e3).toISOString(), previewLink: "https://www.instagram.com/", insights: { like: likes, comment: comments, share: shares },
    }));
  }
}

// ---------- gerador dos números de exemplo ----------
const SEGUIDORES_DEMO = 1280;
// [dias atrás, legenda, tipo, produto, visualizações, alcance, curtidas, comentários, salvos, envios]
const POSTS_DEMO = [
  [1, "Responda em até 5 minutos (exemplo)", "VIDEO", "REELS", 12890, 9800, 410, 38, 120, 64],
  [2, "3 erros que fazem o cliente sumir (exemplo)", "CAROUSEL_ALBUM", "FEED", 4210, 3120, 182, 14, 96, 21],
  [4, "Bastidor de um atendimento (exemplo)", "VIDEO", "REELS", 8420, 6900, 260, 22, 70, 41],
  [6, "Dica rápida (exemplo)", "IMAGE", "FEED", 1630, 1210, 61, 4, 12, 3],
  [9, "Como montar um orçamento que fecha (exemplo)", "CAROUSEL_ALBUM", "FEED", 3580, 2700, 140, 11, 88, 17],
  [11, "Antes e depois de um cliente (exemplo)", "VIDEO", "REELS", 9750, 7600, 330, 29, 85, 52],
  [15, "Frase da semana (exemplo)", "IMAGE", "FEED", 1240, 980, 48, 2, 6, 1],
  [20, "5 perguntas que todo cliente faz (exemplo)", "CAROUSEL_ALBUM", "FEED", 2950, 2210, 118, 9, 61, 12],
];
const diaUTC = (ha) => somaDias(agoraNoFuso("America/Sao_Paulo").slice(0, 10), -ha); // dia do calendário local, como o estúdio pede
const ruido = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); }; // 0..1, sempre igual pro mesmo n
// Antes dos 20 dias: uns 2 posts por semana, com números um pouco menores (a conta vem crescendo).
const ANTIGOS = ["Pergunta da semana", "Bastidor da equipe", "Erro comum", "Depoimento de cliente", "Passo a passo rápido", "Mito ou verdade"];
const TODOS_DEMO = [...POSTS_DEMO];
for (let ha = 22, i = 0; ha <= 190; ha += i % 2 ? 4 : 3, i++) {
  const tipo = i % 3, fase = 1 - ha / 300, r = 0.8 + 0.4 * ruido(ha);
  const v = Math.round([6800, 2900, 1150][tipo] * fase * r), al = Math.round(v * 0.76), eng = Math.round(v * [0.052, 0.07, 0.048][tipo]);
  TODOS_DEMO.push([ha, `${ANTIGOS[i % ANTIGOS.length]} (exemplo)`, ["VIDEO", "CAROUSEL_ALBUM", "IMAGE"][tipo], tipo ? "FEED" : "REELS", v, al,
    Math.round(eng * 0.66), Math.round(eng * 0.05), Math.round(eng * 0.19), eng - Math.round(eng * 0.66) - Math.round(eng * 0.05) - Math.round(eng * 0.19)]);
}
// Um dia de exemplo (ha = quantos dias atrás): base pequena + o que os posts recentes trouxeram naquele dia.
function diaDemo(ha) {
  const data = diaUTC(ha);
  const n = Math.floor(Date.parse(data) / 86400e3);
  const fase = 1 - Math.min(ha, 120) / 300; // o passado rende um pouco menos: a conta vem crescendo
  let views = Math.round((260 + 140 * ruido(n)) * fase), alcance = Math.round(views * 0.72), eng = Math.round(views * 0.035);
  for (const [pa, , , , v, al, li, co, sa, en] of TODOS_DEMO) {
    const parte = [0.52, 0.24, 0.12, 0.07, 0.05][pa - ha]; // o post rende quase tudo nos primeiros dias
    if (parte) { views += Math.round(v * parte); alcance += Math.round(al * parte * 0.8); eng += Math.round((li + co + sa + en) * parte); }
  }
  const curtidas = Math.round(eng * 0.62), comentarios = Math.round(eng * 0.06), salvos = Math.round(eng * 0.2), envios = eng - curtidas - comentarios - salvos;
  const ganhos = Math.round(1 + 2.4 * ruido(n + 7) * fase + views / 2600), perdidos = ruido(n + 3) > 0.55 ? Math.round(1 + ruido(n + 5) * 1.4) : 0;
  return { data, views, alcance, curtidas, comentarios, salvos, envios, ganhos, perdidos };
}
// do mais antigo (de dias atrás) até o mais novo (ate dias atrás)
const diasDemo = (de, ate) => Array.from({ length: de - ate + 1 }, (_, i) => diaDemo(de - i));
