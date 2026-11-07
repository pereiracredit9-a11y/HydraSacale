// Cliente direto da Meta Graph API para Instagram Business / Content Publishing e Direct
export class MetaStoryError extends Error {
  constructor(message, code = "META_STORY_ERROR", status = 0, details = null) {
    super(message);
    this.name = "MetaStoryError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class MetaGraph {
  constructor({ appId, appSecret, redirectUri, version = "v25.0", request = fetch }) {
    this.appId = appId;
    this.appSecret = appSecret;
    this.redirectUri = redirectUri;
    this.version = version;
    this.base = `https://graph.facebook.com/${version}`;
    this.request = request;
  }

  // Gera o link de login onde o usuário autoriza a Meta
  obterUrlAuth(state = "estudio") {
    const escopos = [
      "instagram_basic",
      "instagram_content_publish",
      "instagram_manage_comments",
      "instagram_manage_messages",
      "pages_show_list",
      "pages_read_engagement",
    ].join(",");

    const q = new URLSearchParams({
      client_id: this.appId,
      redirect_uri: this.redirectUri,
      scope: escopos,
      response_type: "code",
      state,
    });

    return `https://www.facebook.com/${this.version}/dialog/oauth?${q.toString()}`;
  }

  // Troca o código recebido no callback por um User Token de curta duração
  async trocarCodigoPorToken(codigo) {
    const q = new URLSearchParams({
      client_id: this.appId,
      client_secret: this.appSecret,
      redirect_uri: this.redirectUri,
      code: codigo,
    });

    const res = await this.request(`${this.base}/oauth/access_token?${q.toString()}`);
    const dados = await res.json();
    if (!res.ok) throw new Error(dados.error?.message || "Erro ao trocar código por token na Meta.");
    return dados.access_token;
  }

  // Troca o token de curta duração por um Long-Lived Token (60 dias)
  async obterTokenLongaDuracao(userTokenCurto) {
    const q = new URLSearchParams({
      grant_type: "fb_exchange_token",
      client_id: this.appId,
      client_secret: this.appSecret,
      fb_exchange_token: userTokenCurto,
    });

    const res = await this.request(`${this.base}/oauth/access_token?${q.toString()}`);
    const dados = await res.json();
    if (!res.ok) throw new Error(dados.error?.message || "Erro ao gerar token de longa duração na Meta.");
    return dados.access_token;
  }

  // Lista as páginas e as contas de Instagram Business vinculadas ao usuário
  async listarContasInstagram(userTokenLongo) {
    const query = new URLSearchParams({ fields: "id,name,access_token,instagram_business_account{id,username,name,profile_picture_url}", access_token: userTokenLongo });
    const res = await this.request(`${this.base}/me/accounts?${query.toString()}`);
    const dados = await res.json();
    if (!res.ok) throw new Error(dados.error?.message || "Erro ao listar páginas/contas da Meta.");

    const contas = [];
    for (const pag of dados.data || []) {
      if (pag.instagram_business_account) {
        contas.push({
          pageId: pag.id,
          pageName: pag.name,
          pageAccessToken: pag.access_token,
          instagramId: pag.instagram_business_account.id,
          username: pag.instagram_business_account.username,
          nome: pag.instagram_business_account.name,
          foto: pag.instagram_business_account.profile_picture_url,
        });
      }
    }
    return contas;
  }

  async publicarStory({ instagramId, pageAccessToken, imageUrl, videoUrl, width, height }) {
    if (!instagramId || !pageAccessToken) throw new MetaStoryError("Selecione uma conta Instagram autorizada.", "MISSING_ACCOUNT");
    const isVideo = !!videoUrl;
    const mediaUrl = isVideo ? videoUrl : imageUrl;
    if (!mediaUrl) throw new MetaStoryError("Informe a URL pública do arquivo do Story.", "MISSING_MEDIA");
    let parsed;
    try { parsed = new URL(mediaUrl); } catch { throw new MetaStoryError("A URL da mídia não é válida.", "INVALID_URL"); }
    if (parsed.protocol !== "https:") throw new MetaStoryError("A mídia precisa estar disponível em uma URL pública HTTPS.", "INVALID_URL");

    const extensao = parsed.pathname.split(".").pop()?.toLowerCase();
    if (!isVideo && !["jpg", "jpeg"].includes(extensao)) {
      throw new MetaStoryError("O Instagram Stories aceita imagem JPEG. Converta PNG/WebP para JPEG antes de publicar.", "INVALID_FORMAT");
    }
    if (isVideo && extensao !== "mp4") {
      throw new MetaStoryError("Para vídeo de Story, use um arquivo MP4 compatível.", "INVALID_FORMAT");
    }
    if (!Number.isFinite(Number(width)) || !Number.isFinite(Number(height)) || Number(width) <= 0 || Number(height) <= 0) {
      throw new MetaStoryError("Não consegui confirmar as dimensões da mídia. Envie uma mídia vertical 9:16.", "INVALID_DIMENSIONS");
    }
    const ratio = Number(width) / Number(height);
    if (Math.abs(ratio - (9 / 16)) > 0.01) {
      throw new MetaStoryError("A mídia precisa estar na proporção 9:16 vertical (por exemplo, 1080 × 1920).", "INVALID_ASPECT_RATIO");
    }

    const criar = new URLSearchParams({
      media_type: "STORIES",
      [isVideo ? "video_url" : "image_url"]: mediaUrl,
      access_token: pageAccessToken,
    });
    let respostaCriacao;
    try {
      const r = await this.request(`${this.base}/${encodeURIComponent(instagramId)}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: criar.toString(),
      });
      const d = await r.json();
      if (!r.ok || !d.id) throw new MetaStoryError(`Meta recusou a criação do Story: ${d.error?.message || "container não criado"}`, "CREATE_REJECTED", r.status, d);
      respostaCriacao = d;
    } catch (e) {
      if (e instanceof MetaStoryError) throw e;
      throw new MetaStoryError(`Falha ao criar o container do Story: ${e.message}`, "CREATE_FAILED", 0, e);
    }

    const publicar = new URLSearchParams({ creation_id: respostaCriacao.id, access_token: pageAccessToken });
    try {
      const r = await this.request(`${this.base}/${encodeURIComponent(instagramId)}/media_publish`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: publicar.toString(),
      });
      const d = await r.json();
      if (!r.ok || !d.id) throw new MetaStoryError(`Container criado, mas a Meta recusou a publicação do Story: ${d.error?.message || "Story não publicado"}`, "PUBLISH_REJECTED", r.status, { creationId: respostaCriacao.id, response: d });
      return { creationId: respostaCriacao.id, mediaId: d.id };
    } catch (e) {
      if (e instanceof MetaStoryError) throw e;
      throw new MetaStoryError(`Container criado, mas houve falha ao publicar: ${e.message}`, "PUBLISH_FAILED", 0, { creationId: respostaCriacao.id, cause: e });
    }
  }
}
