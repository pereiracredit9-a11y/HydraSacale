import { createHmac, timingSafeEqual } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { parseMetaJson } from './instagram-login.mjs';
import { Notificacoes } from './notificacoes.mjs';

export function validInstagramSignature(raw, signature, secret) {
  if (!secret || !/^sha256=[a-f0-9]{64}$/.test(signature || '')) return false;
  return timingSafeEqual(createHmac('sha256', secret).update(raw).digest(), Buffer.from(signature.slice(7), 'hex'));
}
export function instagramChallenge(params, expected) {
  const token = params.get('hub.verify_token') || '';
  if (!expected || params.get('hub.mode') !== 'subscribe' || Buffer.byteLength(token) !== Buffer.byteLength(expected) || !timingSafeEqual(Buffer.from(token), Buffer.from(expected))) return null;
  return params.get('hub.challenge');
}
export async function receiveInstagramWebhook(manager, raw, signature) {
  if (!validInstagramSignature(raw, signature, manager.env.INSTAGRAM_WEBHOOK_APP_SECRET || manager.env.IG_APP_SECRET)) throw Object.assign(Error('Assinatura inválida.'), { status: 401 });
  let body; try { body = parseMetaJson(raw.toString('utf8')); } catch { throw Object.assign(Error('Evento inválido.'), { status: 400 }); }
  if (body?.object !== 'instagram' || !Array.isArray(body.entry)) throw Object.assign(Error('Evento inválido.'), { status: 400 });
  if (!manager.official?.store.destinations) throw Object.assign(Error('Recebimento de eventos indisponível.'), { status: 503 });
  let handled = 0;
  for (const entry of body.entry) for (const row of await manager.official.store.destinations(String(entry.id))) {
    const integrations = await manager.listar(row.usuario_id);
    const integration = integrations.find(i => i.contas.some(a => a.connectionId === row.id && a.ativa));
    const account = integration?.contas.find(a => a.connectionId === row.id && a.ativa);
    if (!account) continue;
    const ctx = await manager.contexto(row.usuario_id, integration.id, account.id);
    try {
      handled += (await ctx.estudio.officialClient.receberWebhook(entry)).handled;
      const alerts = new Notificacoes(ctx.estudio, manager);
      await alerts.receberInstagram(entry); await manager.commit(ctx);
      await alerts.entregar(); await manager.commit(ctx);
    }
    finally { if (ctx.cloud) await fs.rm(ctx.raiz, { recursive: true, force: true }); }
  }
  return { received: true, handled };
}
