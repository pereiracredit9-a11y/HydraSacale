import {prepararMetadadosVideo} from "../public/js/video-metadata-options.mjs";
// Cliente do Zernio (https://docs.zernio.com). Só o que o estúdio usa, com erros em português.
import { promises as fs } from "node:fs";
import { cachedRead, retrySeconds, invalidarLeituras } from "./zernio-cache.mjs";

export class ErroZernio extends Error {
  constructor(mensagem, status = 0, detalhe = null) {
    super(mensagem);
    this.status = status;
    this.detalhe = detalhe;
  }
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export class Zernio {
  constructor(chave, base = process.env.ZERNIO_BASE || "https://zernio.com/api") {
    this.chave = chave;
    this.base = base.replace(/\/$/, "");
    this.inicios = []; // quando saíram os últimos pedidos de análise (o Zernio aceita 6 por segundo)
  }

  // Segura os pedidos de análise pra no máximo 5 por segundo, mesmo quando a tela pede tudo de uma vez.
  async vez() {
    for (;;) {
      const agora = Date.now();
      this.inicios = this.inicios.filter((t) => agora - t < 1000);
      if (this.inicios.length < 5) { this.inicios.push(agora); return; }
      await espera(1000 - (agora - this.inicios[0]) + 20);
    }
  }

  async req(metodo, caminho, corpo, extras = {}) {
    if (metodo === "GET" && extras.cacheMs > 0) return cachedRead(this.chave, this.base + caminho, extras.cacheMs, () => this.requisicao(metodo, caminho, corpo, extras));
    return this.requisicao(metodo, caminho, corpo, extras);
  }

  async requisicao(metodo, caminho, corpo, extras = {}) {
    const url = `${this.base}${caminho}`;
    for (let tentativa = 0; ; tentativa++) {
      if (caminho.startsWith("/v1/analytics")) await this.vez();
      let r;
      try {
        r = await fetch(url, {
          method: metodo,
          headers: {
            Authorization: `Bearer ${this.chave}`,
            ...(corpo ? { "Content-Type": "application/json" } : {}),
            ...(extras.cabecalhos || {}),
          },
          body: corpo ? JSON.stringify(corpo) : undefined,
          cache: "no-store",
          signal: AbortSignal.timeout(extras.tempo || 60_000),
        });
      } catch (e) {
        if (metodo === "GET" && tentativa < (extras.tentativas ?? 2)) { await espera(1500 * (tentativa + 1)); continue; }
        throw new ErroZernio("Sem conexão com o Zernio. Confira a internet e tente de novo.", 0, String(e?.message || e));
      }
      if (metodo === "GET" && r.status >= 500 && tentativa < (extras.tentativas ?? 2)) {
        const depois = Number(r.headers.get("retry-after")) || 2 * (tentativa + 1);
        await espera(Math.min(depois, 10) * 1000);
        continue;
      }
      const texto = await r.text();
      let dados = null;
      try { dados = texto ? JSON.parse(texto) : {}; } catch { dados = { bruto: texto.slice(0, 300) }; }
      if (r.ok) return { status: r.status, dados };
      const error = traduzir(r.status, dados);
      error.code = dados?.code || dados?.error?.code || null;
      if (r.status === 429) {
        error.retryAfter = retrySeconds(r.headers, dados);
        error.message = `O provedor limitou esta operação. Aguarde ${error.retryAfter} segundo(s) antes de tentar novamente.`;
        if (typeof dados?.error === "string" && dados.code) error.message += ` ${dados.error.slice(0, 220)}`;
      }
      throw error;
    }
  }

  async perfis() { return (await this.req("GET", "/v1/profiles")).dados.profiles || []; }
  async contas() { return (await this.req("GET", "/v1/accounts")).dados.accounts || []; }
  async desconectarConta(id) { return (await this.req("DELETE", `/v1/accounts/${encodeURIComponent(id)}`)).dados; }
  async listarWebhooks() { const d = (await this.req("GET", "/v1/webhooks/settings")).dados; return d.webhooks || []; }
  async criarWebhook(corpo) { return (await this.req("POST", "/v1/webhooks/settings", corpo)).dados; }
  async atualizarWebhook(id, corpo) { return (await this.req("PUT", "/v1/webhooks/settings", { ...corpo, webhookId: id })).dados; }

  async urlConectar(rede, profileId, voltarPara) {
    const q = new URLSearchParams({ profileId, ...(voltarPara ? { redirect_url: voltarPara } : {}) });
    const { dados } = await this.req("GET", `/v1/connect/${encodeURIComponent(rede)}?${q}`);
    if (!dados.authUrl) throw new ErroZernio("O Zernio não devolveu o link de conexão.", 502, dados);
    return dados.authUrl;
  }

  async criadorTikTok(accountId, tipo = "video") {
    const { dados } = await this.req("GET", `/v1/accounts/${accountId}/tiktok/creator-info?mediaType=${tipo}`);
    return dados;
  }

  // Sobe um arquivo do computador: pede o endereço, envia direto pro armazenamento e devolve o link público.
  async subirArquivo(caminho, nome, contentType, metadados) {
    let corpo = await fs.readFile(caminho);
    if(contentType.startsWith("video/"))corpo=Buffer.from(await(await prepararMetadadosVideo(new File([corpo],nome,{type:contentType}),metadados)).arrayBuffer());
    const { dados } = await this.req("POST", "/v1/media/presign", { filename: nome, contentType, size: corpo.length });
    if (!dados.uploadUrl || !dados.publicUrl) throw new ErroZernio("O Zernio não devolveu o endereço de envio.", 502, dados);
    let r;
    try {
      r = await fetch(dados.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": contentType },
        body: corpo,
        signal: AbortSignal.timeout(15 * 60_000),
      });
    } catch (e) {
      throw new ErroZernio("O envio do arquivo caiu no meio. Confira a internet e tente de novo.", 0, String(e?.message || e));
    }
    if (!r.ok) throw new ErroZernio(`O armazenamento recusou o arquivo ${nome} (HTTP ${r.status}).`, r.status);
    return dados.publicUrl;
  }

  async prepararUpload(filename, contentType, size) {
    const d = (await this.req("POST", "/v1/media/presign", { filename, contentType, size })).dados;
    if (!/^https:\/\//.test(d.uploadUrl || "") || !/^https:\/\//.test(d.publicUrl || "")) throw new ErroZernio("O provedor não devolveu o endereço de upload.", 502);
    return { uploadUrl: d.uploadUrl, publicUrl: d.publicUrl };
  }

  async criarPost(corpo, chaveUnica) {
    return (await this.req("POST", "/v1/posts", corpo, { cabecalhos: chaveUnica ? { "Idempotency-Key": chaveUnica } : {} })).dados;
  }
  async atualizarPost(id, corpo) { return (await this.req("PUT", `/v1/posts/${id}`, corpo)).dados; }
  async apagarPost(id) { return (await this.req("DELETE", `/v1/posts/${id}`)).dados; }
  async lerPost(id) { return (await this.req("GET", `/v1/posts/${id}`)).dados; }
  async verificarPublicacao(accountId, url) { return (await this.req("POST", "/v1/posts/sync-external", { accountId, url })).dados; }
  async sincronizarPublicacoes(accountId) { return (await this.req("POST", "/v1/posts/sync-external", { accountId })).dados; }

  async criarAutomacao(corpo) { return (await this.req("POST", "/v1/comment-automations", corpo)).dados; }
  async apagarAutomacao(id) { return (await this.req("DELETE", `/v1/comment-automations/${id}`)).dados; }
  async listarAutomacoes(profileId) {
    const q = profileId ? `?profileId=${encodeURIComponent(profileId)}` : "";
    const d = (await this.req("GET", `/v1/comment-automations${q}`)).dados;
    return d.automations || d.data || [];
  }
  async numeros({ plataforma = "instagram", desde, ate, limite = 100, pagina = 1, accountId, postId, rapido = false } = {}) {
    const q = new URLSearchParams({ platform: plataforma, limit: String(limite), page: String(pagina), sortBy: "date", order: "desc", ...(accountId ? { accountId } : {}), ...(postId ? { postId } : {}), ...(desde ? { fromDate: desde } : {}), ...(ate ? { toDate: ate } : {}) });
    return (await this.req("GET", `/v1/analytics?${q}`, undefined, rapido ? { tempo: 3000, tentativas: 0, cacheMs: 60_000 } : {})).dados;
  }
  async seguidores(accountId, desde) {
    const q = new URLSearchParams({ accountIds: accountId, ...(desde ? { fromDate: desde } : {}) });
    const d = (await this.req("GET", `/v1/accounts/follower-stats?${q}`)).dados;
    return (d.accounts || [])[0] || null;
  }
  async melhorHorario(plataforma = "instagram", accountId) {
    return ((await this.req("GET", `/v1/analytics/best-time?${new URLSearchParams({ platform: plataforma, ...(accountId ? { accountId } : {}) })}`)).dados.slots) || [];
  }
  // Painel do período: totais, seguidores, série dia a dia e (com comparar) o período anterior. Datas em dias UTC.
  async painel({ desde, ate, plataforma = "instagram", profileId, comparar = true, top = 0, recentes = 0 }) {
    const q = new URLSearchParams({ platform: plataforma, fromDate: desde, toDate: ate, topPosts: String(top), recentPosts: String(recentes), ...(comparar ? { compare: "previous_period" } : {}), ...(profileId ? { profileId } : {}) });
    return (await this.req("GET", `/v1/analytics/dashboard?${q}`)).dados;
  }
  // Posts e números somados por dia de publicação (usado pra contar posts no período anterior).
  async metricasDiarias({ desde, plataforma = "instagram", accountId }) {
    const q = new URLSearchParams({ platform: plataforma, fromDate: desde, ...(accountId ? { accountId } : {}) });
    return ((await this.req("GET", `/v1/analytics/daily-metrics?${q}`)).dados.dailyData) || [];
  }
  // Seguidores ganhos e perdidos por dia (no máximo 88 dias entre o começo e o fim).
  async historicoSeguidores(accountId, desde, ate) {
    const q = new URLSearchParams({ accountId, metricType: "time_series", metrics: "follower_count,followers_gained,followers_lost", fromDate: desde, ...(ate ? { toDate: ate } : {}) });
    return (await this.req("GET", `/v1/analytics/instagram/follower-history?${q}`)).dados;
  }
  // Seguidores online por hora, um dia por linha (só pra perfil com 100+ seguidores; atrasa até 48 h).
  async seguidoresOnline(accountId) {
    return ((await this.req("GET", `/v1/analytics/instagram/online-followers?${new URLSearchParams({ accountId })}`)).dados.days) || [];
  }
  // Idade, gênero, cidade e país de quem segue (só pra perfil com 100+ seguidores).
  async publico(accountId) {
    const q = new URLSearchParams({ accountId, metric: "follower_demographics", breakdown: "age,city,country,gender", timeframe: "this_month" });
    return ((await this.req("GET", `/v1/analytics/instagram/demographics?${q}`)).dados.demographics) || {};
  }
  // Quantos posts por semana x engajamento médio de cada post nessas semanas.
  async frequencia(accountId, plataforma = "instagram") {
    const q = new URLSearchParams({ platform: plataforma, ...(accountId ? { accountId } : {}) });
    return ((await this.req("GET", `/v1/analytics/posting-frequency?${q}`)).dados.frequency) || [];
  }
  // Quanto do engajamento o post já tinha juntado em cada janela depois de publicar.
  async vidaDosPosts(accountId, plataforma = "instagram") {
    const q = new URLSearchParams({ platform: plataforma, ...(accountId ? { accountId } : {}) });
    return ((await this.req("GET", `/v1/analytics/content-decay?${q}`)).dados.buckets) || [];
  }
  async editarAutomacao(id, corpo) { return (await this.req("PATCH", `/v1/comment-automations/${id}`, corpo)).dados; }
  async registroAutomacao(id, { limite = 50, pular = 0 } = {}) {
    const d = (await this.req("GET", `/v1/comment-automations/${id}/logs?limit=${limite}&skip=${pular}`)).dados;
    return { logs: d.logs || [], total: d.pagination?.total ?? (d.logs || []).length, temMais: !!d.pagination?.hasMore };
  }

  // ---------- comentários (caixa de entrada) ----------
  // Posts com comentário de uma conta. O Zernio guarda essa lista em cache por até 10 minutos.
  async postsComComentarios({ accountId, plataforma = "instagram", limite = 30, cursor } = {}) {
    const q = new URLSearchParams({ accountId, platform: plataforma, sortBy: "date", sortOrder: "desc", limit: String(limite), ...(cursor ? { cursor } : {}) });
    const d = (await this.req("GET", `/v1/inbox/comments?${q}`)).dados;
    return { posts: d.data || [], temMais: !!d.pagination?.hasMore, cursor: d.pagination?.nextCursor || null, falhas: d.meta?.failedAccounts || [] };
  }
  async comentarios(postId, accountId, { cursor, commentId } = {}) {
    const q = new URLSearchParams({ accountId, ...(cursor ? { cursor } : {}), ...(commentId ? { commentId } : {}) });
    const d = (await this.req("GET", `/v1/inbox/comments/${encodeURIComponent(postId)}?${q}`)).dados;
    return { comentarios: d.comments || d.data?.comments || (Array.isArray(d.data) ? d.data : []), temMais: !!d.pagination?.hasMore, cursor: d.pagination?.nextCursor || d.pagination?.cursor || null };
  }
  // Responder é público (aparece embaixo do comentário) e não conta no limite de directs.
  async responderComentario(postId, { accountId, mensagem, commentId }) {
    return (await this.req("POST", `/v1/inbox/comments/${encodeURIComponent(postId)}`, { accountId, message: mensagem, ...(commentId ? { commentId } : {}) })).dados;
  }
  async apagarComentario(postId, accountId, commentId) {
    const q = new URLSearchParams({ accountId, commentId });
    return (await this.req("DELETE", `/v1/inbox/comments/${encodeURIComponent(postId)}?${q}`)).dados;
  }
  async ocultarComentario(postId, commentId, accountId, ocultar = true) {
    const c = `/v1/inbox/comments/${encodeURIComponent(postId)}/${encodeURIComponent(commentId)}/hide`;
    return ocultar
      ? (await this.req("POST", c, { accountId })).dados
      : (await this.req("DELETE", `${c}?${new URLSearchParams({ accountId })}`)).dados;
  }

  // Saúde das contas: token vencido, permissão faltando, precisa reconectar.
  async saudeContas(profileId) {
    const q = profileId ? `?${new URLSearchParams({ profileId })}` : "";
    const d = (await this.req("GET", `/v1/accounts/health${q}`, undefined, { tempo: 6000, tentativas: 0, cacheMs: 60_000 })).dados;
    return { resumo: d.summary || {}, contas: d.accounts || [] };
  }

  // ---------- direct (inbox de DMs) ----------
  // Conversas agregadas das contas conectadas. A Meta só expõe DMs de quem já falou com a conta.
  async conversas({ plataforma = "instagram", accountId, limite = 50, cursor } = {}) {
    const q = new URLSearchParams({ platform: plataforma, limit: String(Math.min(limite, 100)), sortOrder: "desc" });
    if (accountId) q.set("accountId", accountId);
    if (cursor) q.set("cursor", cursor);
    const d = (await this.req("GET", `/v1/inbox/conversations?${q}`, undefined, { tempo: 12_000, tentativas: 0, cacheMs: 15_000 })).dados;
    return { conversas: d.conversations || d.data || [], temMais: !!d.pagination?.hasMore, cursor: d.pagination?.nextCursor || null };
  }

  // As mensagens de uma conversa. Path por conversa (id verbatim). O Zernio exige accountId.
  async detalheConversa(conversationId, accountId) {
    const d = (await this.req("GET", `/v1/inbox/conversations/${encodeURIComponent(conversationId)}?${new URLSearchParams({ accountId })}`, undefined, { tempo: 3_000, tentativas: 0, cacheMs: 600_000 })).dados;
    return d.conversation || d.data || d;
  }

  async mensagensDaConversa(conversationId, { accountId, limite = 50, cursor } = {}) {
    const q = new URLSearchParams({ limit: String(limite), sortOrder: "desc", ...(cursor ? { cursor } : {}), ...(accountId ? { accountId } : {}) });
    const d = (await this.req("GET", `/v1/inbox/conversations/${encodeURIComponent(conversationId)}/messages?${q}`, undefined, { tempo: 12_000, tentativas: 0 })).dados;
    return { mensagens: d.messages || d.data?.messages || (Array.isArray(d.data) ? d.data : []), participante: d.participant || d.data?.participant || null, cursor: d.pagination?.nextCursor || null };
  }

  async marcarConversaLida(conversationId, accountId) {
    const r = await this.req("POST", `/v1/inbox/conversations/${encodeURIComponent(conversationId)}/read`, { accountId }, { tempo: 12_000, tentativas: 0 });
    if (r.dados?.success === false) throw new ErroZernio("Não foi possível registrar a leitura da conversa.", 502);
    invalidarLeituras(this.chave);
    return r.dados;
  }

  // Mandar mensagem numa conversa que já existe (texto e/ou anexo por URL).
  async responderDirect(conversationId, accountId, mensagem, anexoUrl = null, { tipo = "image", chaveUnica } = {}) {
    const corpo = { accountId };
    if (mensagem) corpo.message = mensagem;
    if (anexoUrl) { corpo.attachmentUrl = anexoUrl; corpo.attachmentType = tipo; }
    return (await this.req("POST", `/v1/inbox/conversations/${encodeURIComponent(conversationId)}/messages`, corpo, { cabecalhos: chaveUnica ? { "Idempotency-Key": chaveUnica } : {} })).dados;
  }

  async reagirMensagem(conversa, mensagem, accountId, emoji, remover = false) {
    const caminho = `/v1/inbox/conversations/${encodeURIComponent(conversa)}/messages/${encodeURIComponent(mensagem)}/reactions`;
    return remover
      ? (await this.req("DELETE", `${caminho}?${new URLSearchParams({ accountId })}`)).dados
      : (await this.req("POST", caminho, { accountId, emoji })).dados;
  }

  async subirAudio(bytes) {
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: "audio/wav" }), "mensagem.wav");
    form.append("contentType", "audio/wav");
    let r;
    try { r = await fetch(`${this.base}/v1/media/upload-direct`, { method: "POST", headers: { Authorization: `Bearer ${this.chave}` }, body: form, signal: AbortSignal.timeout(90_000) }); }
    catch { throw new ErroZernio("Não foi possível enviar o áudio. Confira sua conexão e tente novamente."); }
    const dados = await r.json();
    if (!r.ok) throw traduzir(r.status, dados);
    if (!/^https:\/\//.test(dados.url || "")) throw new ErroZernio("O provedor não devolveu um endereço válido para o áudio.", 502);
    return dados.url;
  }

  async anexoMensagem(conversa, mensagem, indice, accountId) {
    const q = new URLSearchParams({ accountId, format: "json" });
    const d = (await this.req("GET", `/v1/inbox/conversations/${encodeURIComponent(conversa)}/messages/${encodeURIComponent(mensagem)}/attachments/${indice}?${q}`, undefined, { tempo: 12_000, tentativas: 0 })).dados;
    return d.url || null;
  }

  // ---------- posts publicados (o feed real da conta) ----------
  async postsPublicados({ plataforma = "instagram", accountId, limite = 50, pagina = 1, nova = false } = {}) {
    if (!accountId) throw new ErroZernio("Escolha a conta pra puxar o feed.", 400);
    const d = (await this.req("GET", `/v1/accounts/${encodeURIComponent(accountId)}/posts?limit=${limite}&page=${pagina}`, undefined, { tempo: 12_000, tentativas: 0, cacheMs: nova ? 0 : 10_000 })).dados;
    return { posts: d.posts || (Array.isArray(d.data) ? d.data : d.data?.posts) || [], temMais: !!d.pagination?.hasMore, cursor: d.pagination?.nextCursor || null };
  }

  // A mídia bruta de um post publicado (o vídeo/photo do Instagram) pro player da tela.
  async storiesPublicados(accountId) {
    const d=(await this.req("GET",`/v1/accounts/${encodeURIComponent(accountId)}/instagram/stories?includeExpired=true&limit=100`,undefined,{tempo:12000,tentativas:0,cacheMs:10000})).dados;
    return Array.isArray(d.data)?d.data:d.stories||[];
  }
  async midiaPublicada(postId, accountId, indice = 0) {
    const d = await this.postsPublicados({ accountId, nova: true });
    let p = (d.posts || []).find((x) => String(x.id) === String(postId));
    if (!p && indice===0) {try {p=(await this.storiesPublicados(accountId)).find(x=>String(x.id)===String(postId));}catch{}}
    const direta = p?.mediaItems?.[indice]?.url || p?.mediaItems?.[indice]?.media_url || (indice === 0 ? p?.mediaUrl || p?.videoUrl || p?.media_url : null);
    if (direta) return direta;
    const analise = await this.numeros({ accountId, postId });
    const post = analise.post || analise.posts?.find(p => String(p.platformPostId || p.id) === String(postId)) || analise;
    return post.mediaItems?.[indice]?.url || (indice === 0 ? post.mediaUrl || post.videoUrl : null) || null;
  }
}

function traduzir(status, dados) {
  const msg = dados?.message || dados?.error?.message || dados?.error || "";
  const cod = dados?.code || dados?.error?.code || "";
  const t = {
    401: "A chave do Zernio não vale mais. Gere uma chave nova no Zernio e cole em Ajustes.",
    403: "O Zernio não deixou fazer isso com essa chave.",
    404: "O Zernio não encontrou isso (post ou comentário). Pode ter sido apagado lá.",
    409: cod === "queue_slot_conflict"
      ? "Já tem outro post nesse mesmo horário."
      : "Esse mesmo texto já foi agendado nessa conta nas últimas 24 horas. Mude a legenda ou o horário.",
    413: "Arquivo grande demais pro Zernio.",
    429: "O Zernio pediu pra ir mais devagar. Espere 1 minuto e tente de novo.",
  }[status];
  const base = t || (status >= 500 ? "O Zernio está instável agora. Tente de novo em alguns minutos." : "O Zernio recusou o pedido.");
  const extra = msg && typeof msg === "string" && !t ? ` (${msg.slice(0, 200)})` : "";
  return new ErroZernio(base + extra, status, dados);
}
