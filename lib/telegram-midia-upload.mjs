// Upload direto (URL assinada) das mídias de um fluxo clonado: o navegador envia o arquivo para o Storage e o fluxo
// guarda o endereço público. Passa por cima do limite de tamanho do servidor e funciona para vídeos de até 50 MB.
import { randomUUID } from "node:crypto";
const tipos = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/webm": "webm", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/aac": "aac" };
export const TIPOS_MIDIA_FLUXO = Object.keys(tipos);
const falha = (m, s = 400) => Object.assign(Error(m), { status: s });
export async function uploadMidiaFluxo(manager, owner, b = {}) {
  if (!tipos[b.tipo] || !Number.isSafeInteger(b.bytes) || b.bytes < 1 || b.bytes > 50 * 1024 * 1024) throw falha("Envie foto (JPG, PNG, WebP), vídeo (MP4, WebM) ou áudio (OGG, MP3, M4A) de até 50 MB.");
  if (!manager.cloud) throw falha("Subir mídias do fluxo funciona na versão publicada (nuvem). Em modo local, envie as mídias depois pelo editor.", 501);
  const db = manager.db; if (!db) throw falha("Armazenamento indisponível.", 503);
  const bucket = "telegram-fluxos", { error: existe } = await db.storage.getBucket(bucket);
  if (existe) { const { error } = await db.storage.createBucket(bucket, { public: true, fileSizeLimit: 50 * 1024 * 1024, allowedMimeTypes: Object.keys(tipos) }); if (error && !/already exists|duplicate/i.test(error.message)) throw falha("Não foi possível preparar o armazenamento das mídias.", 503); }
  const nome = owner + "/" + randomUUID() + "." + tipos[b.tipo], storage = db.storage.from(bucket);
  const { data, error } = await storage.createSignedUploadUrl(nome); if (error) throw falha("Não foi possível iniciar o upload.", 503);
  return { uploadUrl: data.signedUrl, publicUrl: storage.getPublicUrl(nome).data.publicUrl };
}