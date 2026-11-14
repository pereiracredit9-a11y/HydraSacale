// Adapta as respostas do provedor sem confundir o nome público com o ID da conta.
export function participanteDe(c = {}) {
  const p = c.participant || {};
  return {
    nome: c.participantName || p.name || c.participantUsername || p.username || "Pessoa",
    usuario: c.participantUsername || p.username || null,
    foto: c.participantPicture || c.participantProfilePicture || c.participantProfilePictureUrl || c.participantAvatar || c.participantAvatarUrl || p.profilePicture || p.profilePictureUrl || p.picture || p.avatarUrl || c.instagramProfile?.profilePictureUrl || c.instagramProfile?.profilePic || null,
  };
}

const soEmoji = (texto) => {
  const t = String(texto || "").trim();
  return !!t && /\p{Extended_Pictographic}/u.test(t) && !/[\p{L}\p{N}]/u.test(t);
};

// Respostas a Story, reações ao Story e menções chegam com marcas diferentes
// da Meta; normalizamos tudo num só contexto para a tela.
export function urlMidiaDireta(valor) {
  try {
    const u = new URL(valor);
    return u.protocol === 'https:' && !/(^|\.)(instagram\.com|facebook\.com|tiktok\.com|youtube\.com|youtu\.be)$/.test(u.hostname) ? u.href : null;
  } catch { return null; }
}

export function contextoStoryDe(m = {}) {
  const texto = typeof m.message === "string" ? m.message : m.text || "";
  const resposta = m.storyReply || m.metadata?.storyReply || null;
  const anexos = Array.isArray(m.attachments) ? m.attachments : [];
  const tipoAnexo = (a) => String(a.originalType || a.type || "");
  const mencao = m.isStoryMention === true || anexos.some((a) => /story_mention/i.test(tipoAnexo(a)));
  const reacao = !resposta && (
    m.metadata?.isStoryReaction === true ||
    m.metadata?.storyReaction === true ||
    anexos.some((a) => /story_reaction/i.test(tipoAnexo(a))) ||
    (!!m.metadata?.storyId && soEmoji(texto))
  );
  return {
    respostaStory: !!resposta,
    reacaoStory: !!reacao,
    mencaoStory: !!mencao,
    storyUrl: resposta?.storyUrl || m.metadata?.storyUrl || null,
    storyMidia: urlMidiaDireta(resposta?.storyUrl || m.metadata?.storyUrl),
    storyTipo: /video|\.mp4|\.mov/i.test(resposta?.mediaType || resposta?.storyUrl || m.metadata?.storyUrl || '') ? 'video' : 'image',
    storyCapa: urlMidiaDireta(resposta?.thumbnailUrl || resposta?.previewUrl),
    storyId: resposta?.storyId || m.metadata?.storyId || null,
  };
}

export function anexoDe(a) {
  const url = a.url || a.mediaUrl || a.payload?.url || null;
  const targets = [a.permalink, a.payload?.permalink, a.payload?.link, a.payload?.url, url];
  const link = targets.find(value => {
    try { const u = new URL(value); return u.protocol === "https:" && /(^|\.)instagram\.com$/.test(u.hostname) && /^\/(p|reels?|tv|stories)\//.test(u.pathname); }
    catch { return false; }
  }) || null;
  const tipo = a.type || (a.mimeType?.startsWith("audio/") ? "audio" : "file");
  const midiaUrl = [a.mediaUrl, a.payload?.mediaUrl, a.payload?.media_url, url].map(urlMidiaDireta).find(Boolean) || null;
  return {
    tipo: link || ["share", "template"].includes(tipo) ? "share" : tipo,
    originalType: a.originalType || null, url, link,
    capa: [a.previewUrl, a.thumbnailUrl, a.thumbnail_url, a.payload?.thumbnail_url, a.payload?.previewUrl, a.payload?.image_url, a.payload?.imageUrl].map(urlMidiaDireta).find(Boolean) || null,
    midiaUrl,
    tipoMidia: /video|reel|\.mp4|\.mov/i.test([a.originalType, a.type, a.mimeType, link, midiaUrl].join(' ')) ? 'video' : 'image',
    renovavel: !!a.refreshUrl, titulo: a.payload?.title || null,
  };
}

export function mensagemDe(m) {
  const direcao = String(m.direction || m.lastMessageDirection || "").toLowerCase();
  const minha = direcao === "outgoing" || m.fromMe === true || m.isFromMe === true || m.isOutgoing === true || m.sentBy?.isOwner === true || m.sender?.isOwner === true;
  return {
    id: String(m.id || m._id || m.platformMessageId || ""),
    platformId: String(m.platformMessageId || m.id || m._id || ""),
    texto: typeof m.message === "string" ? m.message : m.text || "",
    meu: minha,
    quando: m.createdAt || m.sentAt || m.timestamp || m.createdTime || null,
    autor: m.senderName || m.from?.name || null,
    indisponivel: !!m.noRenderableContent,
    reacoes: (m.reactions || []).filter((r) => r.emoji).map((r) => ({ emoji: r.emoji, minha: !!r.fromMe })),
    respostaId: m.metadata?.quotedMessageId || null,
    statusEntrega: m.readAt || m.seenAt || m.isRead === true ? "read" : m.deliveredAt ? "delivered" : ({ seen: "read", read: "read", delivered: "delivered", sent: "sent", played: "read" }[m.deliveryStatus || m.status] || null),
    anexos: (m.attachments || []).map(anexoDe),
    ...contextoStoryDe(m),
  };
}

export function previaConversa(c = {}) {
  const m = typeof c.lastMessage === "object" && c.lastMessage ? c.lastMessage : {};
  const minha = mensagemDe(m).meu || c.lastMessageFromMe === true || c.isLastMessageFromMe === true || String(c.lastMessageDirection || c.direction || "").toLowerCase() === "outgoing";
  const lida = m.isRead === true || !!m.readAt || !!m.seenAt;
  const n = minha || lida ? 0 : Math.max(0, Number(c.unreadCount ?? c.unreadMessagesCount ?? c.unread) || 0);
  const story = contextoStoryDe(m);
  const texto = typeof c.lastMessage === "string" ? c.lastMessage : m.text || m.message || (m.attachments?.some(a => a.type === "audio") ? "Mensagem de áudio" : m.attachments?.length ? "Anexo" : "");
  return {
    ultima: texto || (story.respostaStory ? "Respondeu seu story" : story.reacaoStory ? "Reagiu ao seu story" : story.mencaoStory ? "Mencionou você no story" : ""),
    ultimaMinha: minha, naoLida: n > 0, nNaoLidas: n, statusEntrega: minha ? mensagemDe(m).statusEntrega : null,
    respostaStory: !minha && story.respostaStory, reacaoStory: !minha && story.reacaoStory, mencaoStory: !minha && story.mencaoStory,
  };
}

export function numeroDisponivel(...valores) {
  const valor = valores.find((x) => x !== undefined && x !== null && x !== "");
  return valor !== undefined && Number.isFinite(Number(valor)) ? Number(valor) : null;
}
