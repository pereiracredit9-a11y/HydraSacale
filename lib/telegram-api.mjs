// Cliente mínimo da Bot API do Telegram (https://core.telegram.org/bots/api). Só o que o funil usa.
export class ErroTelegram extends Error {
  constructor(message, codigo = 502, status = 502) { super(message); this.codigo = codigo; this.status = status; }
}
const MENSAGENS = { 401: "O Telegram recusou este token. Gere um novo no @BotFather.", 403: "O usuário bloqueou o bot ou o bot não tem permissão no grupo.", 404: "O Telegram não encontrou o recurso (bot, chat ou arquivo).", 429: "Limite do Telegram atingido. Aguarde alguns segundos." };

const TIPOS_MIDIA = { foto: ["sendPhoto", "photo"], video: ["sendVideo", "video"], audio: ["sendAudio", "audio"], voz: ["sendVoice", "voice"], documento: ["sendDocument", "document"] };

export class Telegram {
  constructor(token, { fetcher = fetch } = {}) { this.token = token; this.fetcher = fetcher; }
  async chamar(metodo, corpo = {}, { form } = {}) {
    let r, j;
    try {
      r = await this.fetcher(`https://api.telegram.org/bot${this.token}/${metodo}`, form ? { method: "POST", body: form, signal: AbortSignal.timeout(30000), redirect: "error" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(10000), redirect: "error" });
      j = await r.json();
    } catch { throw new ErroTelegram("O Telegram não respondeu a tempo.", 503, 503); }
    if (!j?.ok) {
      const codigo = Number(j?.error_code) || r.status || 502;
      const erro = new ErroTelegram(MENSAGENS[codigo] || `O Telegram recusou o pedido: ${String(j?.description || "erro").slice(0, 160)}`, codigo, codigo === 429 ? 429 : 502);
      erro.descricao = String(j?.description || ""); erro.espera = Number(j?.parameters?.retry_after) || 0; throw erro;
    }
    return j.result;
  }
  getMe() { return this.chamar("getMe"); }
  // Miniatura da foto de perfil como data URL (null se não houver). A URL de download leva o token, por isso o arquivo passa pelo servidor.
  async fotoPerfil(usuarioId) {
    const r = await this.chamar("getUserProfilePhotos", { user_id: usuarioId, limit: 1 });
    const tamanhos = r?.photos?.[0] || [];
    const escolhida = tamanhos.find((t) => t.width >= 320) || tamanhos.at(-1);
    if (!escolhida) return null;
    const arquivo = await this.chamar("getFile", { file_id: escolhida.file_id });
    if (!arquivo?.file_path) return null;
    let bytes;
    try {
      const resposta = await this.fetcher(`https://api.telegram.org/file/bot${this.token}/${arquivo.file_path}`, { signal: AbortSignal.timeout(10000), redirect: "error" });
      if (!resposta.ok) return null;
      bytes = Buffer.from(await resposta.arrayBuffer());
    } catch { throw new ErroTelegram("O Telegram não respondeu a tempo.", 503, 503); }
    if (bytes.length > 400000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
    return `data:image/jpeg;base64,${bytes.toString("base64")}`;
  }
  setMyName(name){return this.chamar('setMyName',{name:String(name).slice(0,64)});}
  setMyProfilePhoto(bytes){const form=new FormData();form.set('photo',JSON.stringify({type:'static',photo:'attach://foto'}));form.set('foto',new Blob([bytes],{type:'image/jpeg'}),'perfil.jpg');return this.chamar('setMyProfilePhoto',{}, {form});}
  setWebhook(url, secret) { return this.chamar("setWebhook", { url, secret_token: secret, allowed_updates: ["message", "callback_query", "channel_post"], drop_pending_updates: true, max_connections: 20 }); }
  deleteWebhook() { return this.chamar("deleteWebhook", { drop_pending_updates: true }); }
  enviarTexto(chat, texto, extra = {}) { return this.chamar("sendMessage", { chat_id: chat, text: String(texto).slice(0, 4096), disable_web_page_preview: true, ...extra }); }
  // tipo: foto | video | audio | voz | documento. `midia` é o file_id do Telegram ou uma URL https pública. "voz" (OGG/Opus) aparece como mensagem de voz.
  enviarMidia(chat, tipo, midia, legenda = "",extra={}) {
    const [metodo, campo] = TIPOS_MIDIA[tipo] || TIPOS_MIDIA.documento;
    return this.chamar(metodo, { chat_id: chat, [campo]: midia, ...(legenda ? { caption: String(legenda).slice(0, 1024) } : {}), ...(tipo === "video" ? { supports_streaming: true } : {}),...(extra.reply_markup?{reply_markup:extra.reply_markup}:{}) });
  }
  // Álbum: 2 a 10 mídias numa mensagem só, lado a lado. Fotos e vídeos se misturam; áudios e arquivos só com o mesmo tipo.
  enviarAlbum(chat, itens) {
    const tipo = { foto: "photo", video: "video", audio: "audio", documento: "document" };
    return this.chamar("sendMediaGroup", { chat_id: chat, media: itens.slice(0, 10).map((i) => ({ type: tipo[i.tipo] || "document", media: i.midia, ...(i.legenda ? { caption: String(i.legenda).slice(0, 1024) } : {}), ...(i.tipo === "video" ? { supports_streaming: true } : {}) })) });
  }
  // Sobe o arquivo e devolve o file_id (reutilizável em qualquer chat deste bot).
  async subirMidia(chat, tipo, bytes, nome, mime) {
    const [metodo, campo] = TIPOS_MIDIA[tipo] || TIPOS_MIDIA.documento;
    const form = new FormData(); form.set("chat_id", String(chat)); form.set(campo, new Blob([bytes], { type: mime || "application/octet-stream" }), nome || "arquivo");
    const m = await this.chamar(metodo, {}, { form });
    const fileId = campo === "photo" ? m.photo?.at(-1)?.file_id : m[campo]?.file_id;
    if (!fileId) throw new ErroTelegram("O Telegram não devolveu o identificador do arquivo.", 502);
    return { fileId, messageId: m.message_id };
  }
  // "digitando…", "gravando áudio…" etc. (dura ~5 s ou até a próxima mensagem).
  acaoChat(chat, acao = "typing") { return this.chamar("sendChatAction", { chat_id: chat, action: ["typing", "record_voice", "upload_voice", "upload_video", "upload_photo", "upload_document"].includes(acao) ? acao : "typing" }); }
  // Copia mensagens (álbuns inclusos) de um chat para outro direto no Telegram, sem baixar. Respeita grupos com conteúdo protegido (o Telegram recusa).
  copiarMensagens(destino, origem, ids) { return this.chamar("copyMessages", { chat_id: destino, from_chat_id: origem, message_ids: ids, disable_notification: true }); }
  apagarMensagem(chat, id) { return this.chamar("deleteMessage", { chat_id: chat, message_id: id }); }
  responderClique(id, texto = "") { return this.chamar("answerCallbackQuery", { callback_query_id: id, ...(texto ? { text: texto.slice(0, 190) } : {}) }); }
  tirarBotoes(chat, mensagem) { return this.chamar("editMessageReplyMarkup", { chat_id: chat, message_id: mensagem, reply_markup: { inline_keyboard: [] } }); }
  // Convite de uso único (só 1 pessoa entra) com validade; o bot precisa ser administrador do grupo/canal.
  criarConvite(chat, { horas = 24, nome = "" } = {}) {
    return this.chamar("createChatInviteLink", { chat_id: chat, member_limit: 1, expire_date: Math.floor(Date.now() / 1000) + Math.max(1, horas) * 3600, ...(nome ? { name: String(nome).slice(0, 32) } : {}) });
  }
  revogarConvite(chat, link) { return this.chamar("revokeChatInviteLink", { chat_id: chat, invite_link: link }); }
  async removerMembro(chat, usuario) { await this.chamar("banChatMember", { chat_id: chat, user_id: usuario }); await this.chamar("unbanChatMember", { chat_id: chat, user_id: usuario, only_if_banned: true }); }
  buscarMembro(chat, usuario) { return this.chamar("getChatMember", { chat_id: chat, user_id: usuario }); }
}
