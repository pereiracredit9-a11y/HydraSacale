import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, connection } from './helpers/instagram-provider-fixture.mjs';

// Exercise the real HTTP router with an isolated account and mocked Graph only.
for (const key of ['VERCEL', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY']) process.env[key] = '';
process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN = 'test-verify';
const { iniciar } = await import('../server.mjs');

test('as telas existentes usam a conta oficial pelo mesmo contexto HTTP', async t => {
  const f = await fixture(t, { owner: 'local' });
  const { srv, porta } = await iniciar(0, 0, { integracoes: f.manager, estudio: f.ctx.estudio });
  t.after(() => { srv.closeAllConnections(); srv.close(); });
  const base = `http://127.0.0.1:${porta}`, headers = { 'x-estudio': '1', 'x-estudio-integracao': f.integration.id, 'x-estudio-conta': connection.instagram_user_id };
  const list = await (await fetch(base + '/api/integracoes')).json();
  assert.equal(list.integracoes[0].contas[0].provider, 'instagram');
  const state = await (await fetch(base + '/api/estado', { headers })).json();
  assert.equal(state.linha, 'instagram'); assert.equal(state.demo, false);
  const post = await fetch(base + '/api/novo-post-remoto', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: 'foto.jpg', agora: true, legenda: 'Publicação pela tela existente', redes: { instagram: true, tiktok: false, youtube: false }, midia: { tipo: 'image', url: 'https://cdn.test/photo.jpg', bytes: 1000, w: 1080, h: 1350 } }) });
  const result = await post.json(); assert.equal(post.status, 201, JSON.stringify(result));
  const items = (await (await fetch(base + '/api/itens', { headers })).json()).itens;
  assert.equal(items.find(i => i.id === result.id).zernio.linha, 'instagram');
  assert.equal(items.find(i => i.id === result.id).status, 'publicado');
  const feed = await fetch(base + '/api/feed-publicado', { headers }); assert.equal(feed.status, 200);
  assert.ok((await feed.json()).posts.some(p => p.id === 'media-1'));
  for (const endpoint of ['direct-conversas', 'automacoes', 'automacoes/uso', 'resultados?dias=7', 'saude']) {
    const response = await fetch(base + '/api/' + endpoint, { headers }); assert.equal(response.status, 200, endpoint + ': ' + await response.clone().text());
  }
});

test('webhook público chega antes do login e exige assinatura; cron exige segredo próprio', async t => {
  const f = await fixture(t, { owner: 'local' }), { srv, porta } = await iniciar(0, 0, { integracoes: f.manager, estudio: f.ctx.estudio });
  t.after(() => { srv.closeAllConnections(); srv.close(); }); const base = `http://127.0.0.1:${porta}`;
  const verification = await fetch(base + '/api/instagram/webhook?hub.mode=subscribe&hub.verify_token=test-verify&hub.challenge=123');
  assert.equal(verification.status, 200); assert.equal(await verification.text(), '123');
  const unsigned = await fetch(base + '/api/instagram/webhook', { method: 'POST', body: '{}' }); assert.equal(unsigned.status, 401);
  const cron = await fetch(base + '/api/instagram/cron', { method: 'POST', body: '{}' }); assert.equal(cron.status, 401);
  assert.equal(f.requests.length, 0);
});
