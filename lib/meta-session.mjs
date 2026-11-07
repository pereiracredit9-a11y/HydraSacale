import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { Buffer } from 'node:buffer';

const chave = (segredo) => createHash("sha256").update(`estudio-meta-session:${segredo}`).digest();

export function cifrarSessaoMeta(sessao, segredo) {
  if (!segredo) throw new Error("META_APP_SECRET é obrigatório para proteger a sessão Meta.");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", chave(segredo), iv);
  const corpo = Buffer.concat([cipher.update(JSON.stringify(sessao), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), corpo].map((b) => b.toString("base64url")).join(".");
}

export function decifrarSessaoMeta(valor, segredo) {
  try {
    if (!valor || !segredo) return null;
    const [iv, tag, corpo] = valor.split(".").map((parte) => Buffer.from(parte, "base64url"));
    if (iv.length !== 12 || tag.length !== 16 || !corpo.length) return null;
    const decipher = createDecipheriv("aes-256-gcm", chave(segredo), iv);
    decipher.setAuthTag(tag);
    return JSON.parse(Buffer.concat([decipher.update(corpo), decipher.final()]).toString("utf8"));
  } catch {
    return null;
  }
}
