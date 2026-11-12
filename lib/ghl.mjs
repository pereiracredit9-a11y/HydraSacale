import {limparMetadadosVideo} from "../public/js/video-metadata.mjs";
// Cliente do GoHighLevel (Social Planner). Tem a mesma cara do cliente do Zernio pro estúdio:
// recebe o post no formato do Zernio e traduz pra um post do GHL por rede (um por conta).
// Base: https://services.leadconnectorhq.com, com token de integração privada da subconta ("pit-...").
import { promises as fs } from "node:fs";
import { agoraNoFuso } from "../public/js/agenda.mjs";

// Escopos que a integração privada precisa (nomes da documentação do GHL).
export const ESCOPOS = [
  ["socialplanner/post.readonly", "ver os posts do Social Planner"],
  ["socialplanner/post.write", "criar, mudar e apagar posts"],
  ["socialplanner/account.readonly", "ver as contas conectadas"],
  ["medias.readonly", "ver a biblioteca de mídia"],
  ["medias.write", "subir vídeo e imagem"],
  ["users.readonly", "descobrir o seu usuário"],
  ["locations.readonly", "ler o nome da subconta"],
];
const LISTA_ESCOPOS = ESCOPOS.map(([e]) => e).join(", ");

export class ErroGHL extends Error {
  constructor(mensagem, status = 0, detalhe = null) {
    super(mensagem);
    this.status = status;
    this.detalhe = detalhe;
  }
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// "2026-10-20T19:00" no fuso da pessoa → "2026-10-20T22:00:00.000Z". Sem biblioteca: acerta o
// deslocamento do fuso naquele instante (conta duas vezes por causa do horário de verão).
export function paraUTC(quando, fuso) {
  const alvo = Date.parse(`${String(quando).slice(0, 16)}:00Z`);
  if (isNaN(alvo)) throw new ErroGHL("Horário inválido.", 400);
  let t = alvo;
  for (let i = 0; i < 3; i++) {
    const dif = Date.parse(`${agoraNoFuso(fuso, new Date(t))}:00Z`) - alvo;
    if (!dif) break;
    t -= dif;
  }
  return new Date(t).toISOString();
}

// Um post do estúdio vira um post do GHL por rede. O id que o estúdio guarda junta todos:
// "ghl:instagram=ID,tiktok=ID". Se o GHL não devolveu o id (publicar agora), guarda "?conta@ms" pra achar depois.
export const juntarId = (mapa) => `ghl:${Object.entries(mapa).map(([r, v]) => `${r}=${v}`).join(",")}`;
export function separarId(id) {
  const s = String(id || "");
  if (!s.startsWith("ghl:")) throw new ErroGHL("Esse post não foi agendado pelo GoHighLevel.", 404);
  const mapa = {};
  for (const par of s.slice(4).split(",")) {
    const i = par.indexOf("=");
    if (i > 0) mapa[par.slice(0, i)] = par.slice(i + 1);
  }
  if (!Object.keys(mapa).length) throw new ErroGHL("Esse post não foi agendado pelo GoHighLevel.", 404);
  return mapa;
}

const mimeDaUrl = (url) => (/\.png(\?|#|$)/i.test(url) ? "image/png" : /\.webp(\?|#|$)/i.test(url) ? "image/webp" : "image/jpeg");
const primeiraLinha = (t) => String(t || "").split("\n").map((x) => x.trim()).find(Boolean) || "";

// Status de uma rede no formato do Zernio (que o estúdio já entende).
function statusRede(p) {
  const s = p.status;
  if (s === "published") return "published";
  if (s === "failed") return "failed";
  if (s === "in_progress") return "publishing";
  if (s === "draft") return "draft";
  // agendado que já passou da hora: está saindo (o GHL ainda não criou a cópia publicada)
  const hora = Date.parse(p.scheduleDate || "");
  if (hora && hora < Date.now() - 2 * 60e3) return "publishing";
  return "scheduled";
}
function statusGeral(plataformas) {
  const st = plataformas.map((p) => p.status);
  if (!st.length) return "scheduled";
  if (st.every((s) => s === "failed")) return "failed";
  if (st.some((s) => s === "failed")) return "partial";
  if (st.every((s) => s === "published")) return "published";
  if (st.some((s) => s === "published" || s === "publishing")) return "publishing";
  if (st.every((s) => s === "draft")) return "draft";
  return "scheduled";
}

export class GHL {
  constructor({ token, locationId, userId = null }, base = process.env.GHL_BASE || "https://services.leadconnectorhq.com", fuso = "America/Sao_Paulo") {
    this.token = token;
    this.loc = locationId;
    this.userId = userId;
    this.base = base.replace(/\/$/, "");
    this.fuso = fuso;
  }

  async req(metodo, caminho, corpo, extras = {}) {
    const url = `${this.base}${caminho}`;
    const form = corpo instanceof FormData;
    for (let tentativa = 0; ; tentativa++) {
      let r;
      try {
        r = await fetch(url, {
          method: metodo,
          headers: {
            Authorization: `Bearer ${this.token}`, Version: "2021-07-28", Accept: "application/json",
            ...(corpo && !form ? { "Content-Type": "application/json" } : {}),
          },
          body: corpo ? (form ? corpo : JSON.stringify(corpo)) : undefined,
          signal: AbortSignal.timeout(extras.tempo || 60_000),
        });
      } catch (e) {
        // criar post não repete: se o pedido chegou lá, repetir duplicaria o post
        if (tentativa < 2 && !extras.semRepetir) { await espera(1500 * (tentativa + 1)); continue; }
        throw new ErroGHL("Sem conexão com o GoHighLevel. Confira a internet e tente de novo.", 0, String(e?.message || e));
      }
      if ((r.status === 429 || (r.status >= 500 && !extras.semRepetir)) && tentativa < 2) {
        const depois = Number(r.headers.get("retry-after")) || 2 * (tentativa + 1);
        await espera(Math.min(depois, 10) * 1000);
        continue;
      }
      const texto = await r.text();
      let dados = null;
      try { dados = texto ? JSON.parse(texto) : {}; } catch { dados = { bruto: texto.slice(0, 300) }; }
      if (r.ok) return { status: r.status, dados };
      throw traduzir(r.status, dados, caminho, metodo);
    }
  }
  sp(caminho) { return `/social-media-posting/${encodeURIComponent(this.loc)}${caminho}`; }

  // ---------- subconta e usuário ----------
  async subconta() {
    const l = (await this.req("GET", `/locations/${encodeURIComponent(this.loc)}`)).dados?.location || {};
    return { id: l.id || this.loc, nome: l.name || null, fuso: l.timezone || null };
  }
  async usuarios() {
    return ((await this.req("GET", `/users/?${new URLSearchParams({ locationId: this.loc })}`)).dados?.users || []).filter((u) => u && !u.deleted);
  }
  // O post no GHL precisa dizer quem criou. Pega o admin da subconta; se não tiver, o primeiro usuário.
  async descobrirUsuario() {
    const lista = await this.usuarios();
    const u = lista.find((x) => x.roles?.type === "account" && x.roles?.role === "admin") || lista[0];
    return u ? { id: u.id, nome: u.name || [u.firstName, u.lastName].filter(Boolean).join(" ") || null } : null;
  }

  // ---------- contas ----------
  async contas() {
    const lista = (await this.req("GET", this.sp("/accounts"))).dados?.results?.accounts || [];
    return lista.filter((a) => a && !a.deleted).map((a) => ({
      _id: a.id, platform: a.platform, username: a.meta?.username || a.name || "", nome: a.name || "",
      isActive: a.active !== false, profileId: a.profileId || null, tipo: a.type || null,
      expirada: !!a.isExpired, expiraEm: a.expire || null,
      faltaEscopo: Array.isArray(a.meta?.missingScopes) ? a.meta.missingScopes.map(String) : [],
    }));
  }
  async perfis() { return [{ _id: this.loc, isDefault: true }]; }
  async criadorTikTok() { return {privacyLevels:["PUBLIC_TO_EVERYONE"]}; } // o GHL não tem essa consulta: o estúdio usa PUBLIC_TO_EVERYONE

  // Saúde no mesmo formato do Zernio: conexão vencida = reconectar no Social Planner do GHL.
  async saudeContas() {
    const contas = (await this.contas()).map((a) => ({
      accountId: a._id, platform: a.platform, username: a.username,
      status: a.expirada ? "error" : "healthy", canPost: !a.expirada && a.isActive, tokenValid: !a.expirada, needsReconnect: a.expirada,
      issues: [
        ...(a.expirada ? ["a conexão venceu: reconecte no Social Planner do GHL"] : []),
        ...(!a.isActive ? ["a conta está desligada no Social Planner do GHL"] : []),
        ...(a.faltaEscopo.length ? [`falta permissão na rede: ${a.faltaEscopo.join(", ")}`] : []),
      ],
      tokenExpiresAt: a.expiraEm,
    }));
    return { resumo: { total: contas.length, precisamReconectar: contas.filter((c) => c.needsReconnect).length }, contas };
  }
  saude() { return this.saudeContas(); }

  // ---------- mídia ----------
  async subirArquivo(caminho, nome, contentType) {
    let corpo = await fs.readFile(caminho);
    if(contentType.startsWith("video/"))corpo=Buffer.from(await(await limparMetadadosVideo(new File([corpo],nome,{type:contentType}))).arrayBuffer());
    const fd = new FormData();
    fd.append("file", new Blob([corpo], { type: contentType }), nome);
    fd.append("hosted", "false");
    const { dados } = await this.req("POST", "/medias/upload-file", fd, { tempo: 15 * 60_000 });
    if (!dados?.url) throw new ErroGHL(`O GoHighLevel não devolveu o endereço do arquivo ${nome}.`, 502, dados);
    return dados.url;
  }

  // ---------- posts ----------
  // Corpo do Zernio → um corpo do GHL por rede.
  traduzir(corpo) {
    if (!this.userId) throw new ErroGHL("Falta o usuário do GoHighLevel. Cole o token de novo em Ajustes (o estúdio descobre sozinho) ou informe o ID do usuário.", 400);
    const quando = !corpo.publishNow && corpo.scheduledFor ? paraUTC(corpo.scheduledFor, corpo.timezone || this.fuso) : null;
    const media = (corpo.mediaItems || []).map((m) => ({ url: m.url, type: m.mime || (m.type === "video" ? "video/mp4" : mimeDaUrl(m.url)) }));
    const reel = media.length === 1 && media[0].type.startsWith("video/");
    return (corpo.platforms || []).map((p) => {
      if (p.platformSpecificData?.contentType === "story") throw new ErroGHL("Story não está disponível na linha GoHighLevel. Publique como post ou Reels.", 400);
      const summary = p.customContent || corpo.content || "";
      const c = { type: "post", userId: this.userId, accountIds: [p.accountId], summary, media, ...(quando ? { status: "scheduled", scheduleDate: quando } : {}) };
      if (p.platform === "instagram" && reel) c.instagramPostDetails = { type: "reel", showOnFeed: true };
      if (p.platform === "tiktok") c.tiktokPostDetails = { privacyLevel: corpo.tiktokSettings?.privacy_level || "PUBLIC_TO_EVERYONE" };
      if (p.platform === "youtube") c.youtubePostDetails = { privacyLevel: "public", title: primeiraLinha(summary).slice(0, 100) || "Vídeo", type: "video" };
      if (p.platform === "linkedin") c.linkedinPostDetails = {};
      return { rede: p.platform, conta: p.accountId, corpo: c };
    });
  }

  async criarUm(c) {
    const ms = Date.now();
    const { dados } = await this.req("POST", this.sp("/posts"), c.corpo, { semRepetir: true });
    const p = dados?.results?.post || dados?.post || {};
    let id = p._id || p.id || null;
    // "publicar agora" pode voltar sem o id (o GHL processa por trás): acha pela conta + horário
    if (!id) id = (await this.acharPost(c.conta, ms).catch(() => null))?._id || null;
    return id || `?${c.conta}@${ms}`;
  }

  // Agendado = tudo ou nada: se uma rede falha, apaga as que já foram e devolve o erro.
  // Publicar agora não dá pra desfazer: o que saiu fica e a rede que falhou aparece com erro.
  async criarPost(corpo) {
    const corpos = this.traduzir(corpo);
    const agendado = !!corpos[0]?.corpo.scheduleDate;
    const mapa = {}, plataformas = [];
    for (const c of corpos) {
      try {
        mapa[c.rede] = await this.criarUm(c);
        plataformas.push({ platform: c.rede, status: agendado ? "scheduled" : "publishing" });
      } catch (e) {
        if (agendado || !Object.keys(mapa).length) {
          for (const id of Object.values(mapa)) if (!id.startsWith("?")) await this.req("DELETE", this.sp(`/posts/${id}`)).catch(() => {});
          throw e;
        }
        plataformas.push({ platform: c.rede, status: "failed", errorMessage: e.message });
      }
    }
    return { post: { _id: juntarId(mapa), status: statusGeral(plataformas), platforms: plataformas } };
  }

  // Reagendar: muda o post de cada rede; rede nova cria, rede tirada apaga.
  async atualizarPost(id, corpo) {
    const mapa = separarId(id);
    const corpos = this.traduzir(corpo);
    const novo = {};
    for (const c of corpos) {
      const atual = mapa[c.rede];
      if (atual && !atual.startsWith("?")) {
        await this.req("PUT", this.sp(`/posts/${atual}`), c.corpo);
        novo[c.rede] = atual;
      } else novo[c.rede] = await this.criarUm(c);
    }
    for (const [rede, v] of Object.entries(mapa)) {
      if (novo[rede] || v.startsWith("?")) continue;
      await this.req("DELETE", this.sp(`/posts/${v}`)).catch((e) => { if (e.status !== 404) throw e; });
    }
    const st = corpos[0]?.corpo.scheduleDate ? "scheduled" : "publishing";
    return { post: { _id: juntarId(novo), status: st, platforms: corpos.map((c) => ({ platform: c.rede, status: st })) } };
  }

  async post(id) {
    const p = (await this.req("GET", this.sp(`/posts/${encodeURIComponent(id)}`))).dados?.results?.post;
    if (!p || p.status === "deleted") throw new ErroGHL("O GoHighLevel não encontrou esse post. Pode ter sido apagado lá.", 404);
    return p;
  }
  async listar({ desde, ate, tipo = "all", limite = 100 } = {}) {
    const corpo = { type: tipo, limit: String(limite), skip: "0", includeUsers: "false", fromDate: new Date(desde).toISOString(), toDate: new Date(ate).toISOString() };
    return (await this.req("POST", this.sp("/posts/list"), corpo)).dados?.results?.posts || [];
  }
  // Post daquela conta criado perto de `ms` (±3 min).
  async acharPost(conta, ms) {
    const lista = await this.listar({ desde: ms - 2 * 864e5, ate: ms + 60 * 864e5, limite: 50 });
    return lista.filter((p) => (p.accountIds || [p.accountId]).includes(conta) && Math.abs(Date.parse(p.createdAt) - ms) < 3 * 60e3)
      .sort((a, b) => Math.abs(Date.parse(a.createdAt) - ms) - Math.abs(Date.parse(b.createdAt) - ms))[0] || null;
  }
  // No GHL o post agendado vira uma CÓPIA na hora de sair (outro id, parentPostId = original)
  // e o original fica "scheduled" pra sempre. A cópia é que diz se publicou.
  async acharCopia(paiId, quando) {
    const t = Date.parse(quando || "") || Date.now();
    const lista = await this.listar({ desde: t - 864e5, ate: t + 864e5 });
    return lista.find((p) => p.parentPostId === paiId && p._id !== paiId) || null;
  }

  async lerPost(id) {
    const mapa = separarId(id);
    const novo = {}, plataformas = [];
    let apagados = 0;
    for (const [rede, v] of Object.entries(mapa)) {
      let pid = v;
      if (v.startsWith("?")) {
        const [conta, ms] = v.slice(1).split("@");
        const achado = await this.acharPost(conta, Number(ms));
        if (!achado) { novo[rede] = v; plataformas.push({ platform: rede, status: "publishing" }); continue; }
        pid = achado._id;
      }
      novo[rede] = pid;
      let p;
      try { p = await this.post(pid); }
      catch (e) {
        if (e.status !== 404) throw e;
        apagados++;
        plataformas.push({ platform: rede, status: "failed", errorMessage: "Esse post foi apagado no GoHighLevel." });
        continue;
      }
      if (!["published", "failed"].includes(p.status)) {
        const hora = Date.parse(p.scheduleDate || p.createdAt || "");
        if (!hora || hora < Date.now() - 60e3) { const c = await this.acharCopia(pid, p.scheduleDate || p.createdAt); if (c) p = c; }
      }
      plataformas.push({ platform: rede, status: statusRede(p), platformPostUrl: p.previewLink || null, errorMessage: p.error || null });
    }
    if (apagados && apagados === Object.keys(mapa).length) throw new ErroGHL("O GoHighLevel não encontrou esse post. Pode ter sido apagado lá.", 404);
    return { post: { _id: juntarId(novo), status: statusGeral(plataformas), platforms: plataformas } };
  }

  // Cancela: apaga o post de cada rede e a cópia que o GHL já tenha feito. Se alguma já saiu, avisa (400).
  async apagarPost(id) {
    const mapa = separarId(id);
    for (const v of Object.values(mapa)) {
      let pid = v;
      if (v.startsWith("?")) {
        const [conta, ms] = v.slice(1).split("@");
        pid = (await this.acharPost(conta, Number(ms)))?._id;
        if (!pid) continue;
      }
      let p;
      try { p = await this.post(pid); } catch (e) { if (e.status === 404) continue; throw e; }
      if (p.status === "published") throw new ErroGHL("Esse post já foi publicado no GoHighLevel.", 400);
      const copia = await this.acharCopia(pid, p.scheduleDate || p.createdAt);
      if (copia?.status === "published") throw new ErroGHL("Esse post já foi publicado no GoHighLevel.", 400);
      await this.req("DELETE", this.sp(`/posts/${pid}`)).catch((e) => { if (e.status !== 404) throw e; });
      if (copia) await this.req("DELETE", this.sp(`/posts/${copia._id}`)).catch((e) => { if (e.status !== 404) throw e; });
    }
    return {};
  }

  // ---------- números ----------
  // Estatísticas do Social Planner: sempre os últimos 7 dias, com a mudança em % contra os 7 dias antes.
  async estatisticas(profileIds, plataformas) {
    const q = new URLSearchParams({ locationId: this.loc });
    return (await this.req("POST", `/social-media-posting/statistics?${q}`, { profileIds, ...(plataformas ? { platforms: plataformas } : {}) })).dados?.results || {};
  }
  postsPublicados({ desde, ate }) { return this.listar({ desde, ate, tipo: "published" }); }
}

// Qual escopo faltou, pelo caminho que o GHL recusou.
function escopoDe(caminho, metodo) {
  if (caminho.startsWith("/medias")) return metodo === "GET" ? "medias.readonly" : "medias.write";
  if (caminho.startsWith("/users")) return "users.readonly";
  if (caminho.startsWith("/locations")) return "locations.readonly";
  if (caminho.includes("/statistics")) return "as estatísticas do Social Planner";
  if (caminho.includes("/accounts")) return "socialplanner/account.readonly";
  if (caminho.includes("/posts/list") || metodo === "GET") return "socialplanner/post.readonly";
  return "socialplanner/post.write";
}

function traduzir(status, dados, caminho = "", metodo = "GET") {
  let msg = dados?.message ?? dados?.error ?? "";
  if (Array.isArray(msg)) msg = msg.join("; ");
  msg = typeof msg === "string" ? msg : JSON.stringify(msg);
  let t;
  if (status === 401) t = "O token do GoHighLevel não vale (copiado errado, apagado ou de outra conta). Crie um novo na subconta em Configurações → Integrações privadas e cole em Ajustes.";
  else if (status === 403 && /location|sub-?account/i.test(msg)) t = "Esse token não tem acesso a essa subconta. Confira se o ID da subconta é o da mesma subconta onde você criou a integração privada.";
  else if (status === 403) t = `O GoHighLevel não deixou: falta o escopo ${escopoDe(caminho, metodo)} na integração privada. Na subconta, vá em Configurações → Integrações privadas, edite a integração e marque: ${LISTA_ESCOPOS}. Se o GHL gerar um token novo, cole de novo em Ajustes.`;
  else if (status === 404) t = "O GoHighLevel não encontrou isso (post ou subconta). Confira o ID da subconta ou se o post foi apagado lá.";
  else if (status === 413) t = "Arquivo grande demais pro GoHighLevel.";
  else if (status === 429) t = "O GoHighLevel pediu pra ir mais devagar. Espere 1 minuto e tente de novo.";
  else if (status >= 500) t = "O GoHighLevel está instável agora. Tente de novo em alguns minutos.";
  else t = `O GoHighLevel recusou o pedido${msg ? `: ${msg.slice(0, 250)}` : "."}`;
  return new ErroGHL(t, status, dados);
}
