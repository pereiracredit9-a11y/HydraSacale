// Web Push aes128gcm (RFC 8291) e autenticação VAPID (RFC 8292), usando apenas node:crypto.
import { createECDH, createHmac, randomBytes, createCipheriv, createPrivateKey, sign } from "node:crypto";
const b64 = (b) => Buffer.from(b).toString("base64url");
const hmac = (key, data) => createHmac("sha256", key).update(data).digest();
const expand = (key, info, size) => hmac(key, Buffer.concat([Buffer.from(info), Buffer.from([1])])).subarray(0, size);
export function criarChavesPush() {
  const e = createECDH("prime256v1"); e.generateKeys();
  return { publicKey: b64(e.getPublicKey()), privateKey: b64(e.getPrivateKey()) };
}
export function assinaturaVapid(endpoint, keys, subject) {
  const pub = Buffer.from(keys.publicKey, "base64url"), d = keys.privateKey;
  const key = createPrivateKey({ key: { kty: "EC", crv: "P-256", x: b64(pub.subarray(1, 33)), y: b64(pub.subarray(33, 65)), d }, format: "jwk" });
  const inicio = b64(JSON.stringify({ typ: "JWT", alg: "ES256" })) + "." + b64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject }));
  return inicio + "." + b64(sign("sha256", Buffer.from(inicio), { key, dsaEncoding: "ieee-p1363" }));
}
export function cifrarPush(subscription, payload) {
  const usuario = Buffer.from(subscription.keys.p256dh, "base64url"), auth = Buffer.from(subscription.keys.auth, "base64url");
  const e = createECDH("prime256v1"); e.generateKeys(); const servidor = e.getPublicKey(), salt = randomBytes(16);
  const shared = e.computeSecret(usuario), prkKey = hmac(auth, shared);
  const ikm = expand(prkKey, Buffer.concat([Buffer.from("WebPush: info\0"), usuario, servidor]), 32);
  const prk = hmac(salt, ikm), cek = expand(prk, "Content-Encoding: aes128gcm\0", 16), nonce = expand(prk, "Content-Encoding: nonce\0", 12);
  const texto = Buffer.from(JSON.stringify(payload)); if (texto.length > 3000) throw Error("Notificação grande demais.");
  const cipher = createCipheriv("aes-128-gcm", cek, nonce);
  const cifrado = Buffer.concat([cipher.update(Buffer.concat([texto, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([servidor.length]), servidor, cifrado]);
}
export function validarSubscription(sub) {
  try {
    const u = new URL(sub.endpoint);
    const permitido = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "push.services.mozilla.com", "web.push.apple.com"].includes(u.hostname) || u.hostname.endsWith(".notify.windows.com");
    return permitido && u.protocol === "https:" && !u.username && !u.password && (!u.port || u.port === "443") && Buffer.from(sub.keys.p256dh, "base64url").length === 65 && Buffer.from(sub.keys.auth, "base64url").length === 16;
  } catch { return false; }
}
export async function enviarPush(sub, payload, keys, subject) {
  if (!validarSubscription(sub)) throw Error("Assinatura de notificações inválida.");
  const r = await fetch(sub.endpoint, { method: "POST", headers: { Authorization: `vapid t=${assinaturaVapid(sub.endpoint, keys, subject)}, k=${keys.publicKey}`, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "3600", Urgency: "normal" }, body: cifrarPush(sub, payload), signal: AbortSignal.timeout(15_000), redirect: "error" });
  if (!r.ok) throw Object.assign(new Error("O serviço de notificações recusou o envio."), { status: r.status });
}
