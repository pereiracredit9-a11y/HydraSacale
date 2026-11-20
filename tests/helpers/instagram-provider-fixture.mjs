import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { IntegrationManager } from '../../lib/integration-manager.mjs';
import { pastas } from '../../lib/util.mjs';
import { INSTAGRAM_SCOPES } from '../../lib/instagram-oauth-service.mjs';
export const connection = { id: '00000000-0000-4000-8000-000000000001', usuario_id: 'owner-a', instagram_user_id: '17840000000000001', username: 'perfil', account_type: 'MEDIA_CREATOR', expires_at: '2099-01-01', status: 'connected', permissions: INSTAGRAM_SCOPES };
export async function fixture(t, overrides = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'official-provider-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const owner = overrides.owner || 'owner-a';
  const rows = [{ ...connection, usuario_id: owner }], requests = [];
  const service = {
    settings: { appId: '1485550329561610', dataUrl: 'https://data.test' },
    token: row => { assert.equal(row.usuario_id, owner); return 'secret-never-render'; },
    store: { list: async owner => rows.filter(r => r.usuario_id === owner && r.status !== 'disconnected'), get: async (owner, id) => rows.find(r => r.usuario_id === owner && r.id === id), owners: async () => rows.map(r => r.usuario_id), destinations: async id => rows.filter(r => r.instagram_user_id === id && r.status === 'connected') },
    disconnect: async (owner, id) => { const r = rows.find(r => r.usuario_id === owner && r.id === id); r.status = 'disconnected'; },
  };
  const request = async (url, init = {}) => {
    const u = new URL(url), body = init.body && typeof init.body === 'string' ? (init.headers?.['Content-Type'] === 'application/json' ? JSON.parse(init.body) : Object.fromEntries(new URLSearchParams(init.body))) : null;
    requests.push({ url: u, method: init.method || 'GET', body, headers: init.headers });
    assert.equal(u.hostname, 'graph.instagram.com');
    if (overrides.respond) { const value = await overrides.respond(u, init, body); if (value instanceof Response) return value; if (value !== undefined) return Response.json(value); }
    if (u.pathname.endsWith('/content_publishing_limit')) return Response.json({ data: [{ quota_usage: 0, config: { quota_total: 100 } }] });
    if (u.pathname.endsWith('/media_publish')) return Response.json({ id: 'published-1' });
    if (u.pathname.endsWith('/media') && init.method === 'POST') return Response.json({ id: 'container-1' });
    if (u.searchParams.get('fields') === 'status_code,status') return Response.json({ status_code: overrides.processing ? 'IN_PROGRESS' : 'FINISHED' });
    if (u.searchParams.get('fields') === 'permalink') return Response.json({ permalink: 'https://www.instagram.com/p/published-1/' });
    if (u.pathname.endsWith('/subscribed_apps')) return Response.json(init.method === 'POST' ? { success: true } : { data: [] });
    if (u.pathname.endsWith('/messages') && init.method === 'POST') return Response.json({ message_id: 'message-1', recipient_id: body.recipient?.id });
    if (u.pathname.endsWith('/replies')) return Response.json({ id: 'reply-1' });
    if (u.pathname.endsWith('/media')) return Response.json({ data: [{ id: 'media-1', caption: 'Real', media_type: 'IMAGE', media_product_type: 'FEED', media_url: 'https://cdn.test/photo.jpg', timestamp: '2026-11-19T10:00:00Z', owner: { id: connection.instagram_user_id }, like_count: 5, comments_count: 2 }] });
    if (u.searchParams.get('fields')?.includes('participants')) return Response.json({ id: 'conversation-1', participants: { data: [{ id: connection.instagram_user_id, username: 'perfil' }, { id: 'customer-1', username: 'cliente' }] } });
    return Response.json({ data: [] });
  };
  const manager = new IntegrationManager(pastas(root), { env: { IG_APP_SECRET: 'signature-secret' }, officialService: service, officialRequest: request, makeClient: () => { throw Error('Zernio must not be used for an official account'); } });
  const integration = (await manager.listar(owner))[0];
  const ctx = await manager.contexto(owner, integration.id, integration.contas[0].id);
  return { manager, service, rows, requests, integration, ctx, adapter: ctx.estudio.officialClient };
}
export const postBody = accountId => ({ content: 'Legenda', publishNow: true, mediaItems: [{ type: 'image', url: 'https://cdn.test/photo.jpg' }], platforms: [{ platform: 'instagram', accountId, platformSpecificData: {} }] });

