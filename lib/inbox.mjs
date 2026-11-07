// Adapta as respostas do provedor sem confundir o nome público com o ID da conta.
export function participanteDe(c = {}) {
  const p = c.participant || {};
  return {
    nome: c.participantName || p.name || c.participantUsername || p.username || "Pessoa",
    usuario: c.participantUsername || p.username || null,
    foto: c.participantPicture || c.participantProfilePicture || c.participantProfilePictureUrl || c.participantAvatar || c.participantAvatarUrl || p.profilePicture || p.profilePictureUrl || p.picture || p.avatarUrl || c.instagramProfile?.profilePictureUrl || c.instagramProfile?.profilePic || null,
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
    statusEntrega: m.readAt || m.seenAt || m.isRead === true ? "read" : m.deliveredAt ? "delivered" : ({ seen: "read", read: "read", delivered: "delivered", sent: "sent" }[m.deliveryStatus || m.status] || null),
    anexos: (m.attachments || []).map((a) => ({ tipo: a.type || (a.mimeType?.startsWith("audio/") ? "audio" : "file"), url: a.url || a.mediaUrl || a.payload?.url || null, renovavel: !!a.refreshUrl, titulo: a.payload?.title || null })),
  };
}

export function previaConversa(c = {}) {
  const m = typeof c.lastMessage === "object" && c.lastMessage ? c.lastMessage : {};
  const minha = mensagemDe(m).meu || c.lastMessageFromMe === true || c.isLastMessageFromMe === true || String(c.lastMessageDirection || c.direction || "").toLowerCase() === "outgoing";
  const n = minha ? 0 : Math.max(0, Number(c.unreadCount ?? c.unreadMessagesCount ?? c.unread) || 0);
  return { ultima: typeof c.lastMessage === "string" ? c.lastMessage : m.text || m.message || (m.attachments?.some(a => a.type === "audio") ? "Mensagem de áudio" : m.attachments?.length ? "Anexo" : ""), ultimaMinha: minha, naoLida: n > 0, nNaoLidas: n, statusEntrega: minha ? mensagemDe(m).statusEntrega : null };
}

export function numeroDisponivel(...valores) {
  const valor = valores.find((x) => x !== undefined && x !== null && x !== "");
  return valor !== undefined && Number.isFinite(Number(valor)) ? Number(valor) : null;
}
