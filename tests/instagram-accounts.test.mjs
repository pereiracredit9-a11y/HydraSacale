import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { InstagramOAuthService, oauthSettings, INSTAGRAM_SCOPES, INSTAGRAM_REDIRECT_URI } from '../lib/instagram-oauth-service.mjs';
import { createInstagramAccountRoutes } from '../lib/instagram-account-routes.mjs';

const now = 1800000000000;
const settings = oauthSettings({ IG_APP_SECRET: 'test-secret', INSTAGRAM_TOKEN_ENCRYPTION_KEY: 'k'.repeat(32), ESTUDIO_SUPABASE_SERVICE_ROLE_KEY: 'test-admin', SUPABASE_URL: 'https://data.example.test', SITE_URL: 'http://127.0.0.1:4747', INSTAGRAM_CALLBACK_VERIFIED: 'true' });
test('callback próprio é explícito e rejeita destinos fora das funções Supabase', () => {
  const env = { IG_APP_SECRET: 'secret', INSTAGRAM_TOKEN_ENCRYPTION_KEY: 'k'.repeat(32), ESTUDIO_SUPABASE_SERVICE_ROLE_KEY: 'admin', SUPABASE_URL: 'https://data.example.test', INSTAGRAM_CALLBACK_VERIFIED: 'true' };
  const target = 'https://jholpqvnsobwghsbhwrt.supabase.co/functions/v1/meta-oauth-callback';
  assert.equal(oauthSettings({ ...env, INSTAGRAM_REDIRECT_URI: target }).redirectUri, target);
  assert.equal(oauthSettings({ ...env, INSTAGRAM_REDIRECT_URI: target }).configured, true);
  for (const uri of ['https://evil.test/callback', target + '?redirect=evil', target.replace('https:', 'http:')]) {
    assert.equal(oauthSettings({ ...env, INSTAGRAM_REDIRECT_URI: uri }).configured, false);
  }
});
class Store {
  states = new Map(); rows = []; serial = 0;
  async putState(row) { this.states.set(row.state_hash, { ...row }); }
  async consumeState(hash) {
    const row = this.states.get(hash);
    if (!row || row.consumed_at || Date.parse(row.expires_at) <= now) return null;
    row.consumed_at = new Date(now).toISOString(); return { ...row };
  }
  async save(row) {
    const old = this.rows.find(r => r.usuario_id === row.usuario_id && r.instagram_user_id === row.instagram_user_id);
    if (old) Object.assign(old, row); else this.rows.push({ ...row, id: `00000000-0000-4000-8000-${String(++this.serial).padStart(12, '0')}` });
    return old || this.rows.at(-1);
  }
  async list(owner) { return this.rows.filter(r => r.usuario_id === owner && r.status !== 'disconnected'); }
  async get(owner, id) { return this.rows.find(r => r.usuario_id === owner && r.id === id); }
  async update(owner, id, changes, expected) {
    const row = await this.get(owner, id);
    if (row && (expected === undefined || row.status === 'connected' && row.token_ciphertext === expected)) Object.assign(row, changes);
  }
  async due() { return this.rows.filter(r => r.status === 'connected'); }
}
function fixture(options = {}) {
  const store = new Store(), calls = [];
  let serial = 0;
  const service = new InstagramOAuthService({ settings, store, now: () => now,
    random: () => (++serial).toString().padStart(43, 'a'),
    request: async (input, init = {}) => {
      const url = new URL(input); calls.push({ url, init });
      let body;
      if (url.pathname === '/oauth/access_token') body = { data: [{ access_token: 'SHORT-PRIVATE', user_id: options.account || '1784', permissions: INSTAGRAM_SCOPES.slice(options.denied ? 1 : 0).join(',') }] };
      else if (url.pathname === '/access_token') body = { access_token: 'LONG-PRIVATE', expires_in: 5184000 };
      else if (url.pathname.endsWith('/me')) body = { ...(options.appScopedId ? { id: options.appScopedId } : {}), user_id: options.professionalId || options.account || '1784', username: 'tester', name: 'Test Name', account_type: options.personal ? 'PERSONAL' : 'BUSINESS', profile_picture_url: 'https://cdn.example.test/photo.jpg' };
      else if (url.pathname.endsWith('/permissions')) body = init.method === 'DELETE' ? { success: true } : { data: INSTAGRAM_SCOPES.slice(options.denied ? 1 : 0).map(permission => ({ permission, status: 'granted' })) };
      else if (url.pathname.endsWith('/subscribed_apps')) body = init.method === 'POST' ? { success: true } : { data: options.subscriptions || [] };
      else if (url.pathname === '/refresh_access_token') body = { access_token: 'REFRESHED-PRIVATE', expires_in: 5184000 };
      else throw new Error('Unexpected API call');
      if (options.rawIds) return new Response(JSON.stringify(body).replace(/("(?:id|user_id)":)"(\d+)"/g, '$1$2'));
      return { ok: true, status: 200, json: async () => body };
    }, ...options.overrides,
  });
  return { store, service, calls };
}
async function connect(f, owner = 'user-a') {
  const auth = new URL(await f.service.start({ id: owner }));
  return f.service.finish(new URLSearchParams({ state: auth.searchParams.get('state'), code: 'PRIVATE-CODE' }));
}

test('OAuth compara o ID do app e salva o ID profissional distinto', async () => {
  const f = fixture({ account: 'app-scoped-123', appScopedId: 'app-scoped-123', professionalId: '17840000000000001' });
  assert.match(await connect(f), /instagram=connected/);
  assert.equal(f.store.rows[0].instagram_user_id, '17840000000000001');
  assert.equal(f.service.token(f.store.rows[0]), 'LONG-PRIVATE');
  assert.ok(f.calls.some(c => c.url.pathname.endsWith('/17840000000000001/subscribed_apps')));
});

test('callback completo preserva IDs acima do limite numerico do JavaScript', async () => {
  const f = fixture({ account: '17841400000000001', appScopedId: '17841400000000001', professionalId: '17840000000000003', rawIds: true });
  assert.match(await connect(f), /instagram=connected/);
  assert.equal(f.store.rows[0].instagram_user_id, '17840000000000003');
  assert.equal(f.service.token(f.store.rows[0]), 'LONG-PRIVATE');
});

test('OAuth recusa outro ID do app mesmo quando user_id coincide com o OAuth', async () => {
  const f = fixture({ account: '1784', appScopedId: 'different-app-user', professionalId: '1784' });
  assert.match(await connect(f), /reason=authorization/);
  assert.equal(f.store.rows.length, 0);
});
test('OAuth mantém client Instagram, callback exato e scopes; state opaco não contém usuário', async () => {
  const f = fixture();
  const auth = new URL(await f.service.start({ id: 'user-a' }));
  assert.equal(auth.origin, 'https://www.instagram.com');
  assert.equal(auth.searchParams.get('client_id'), '1485550329561610');
  assert.equal(auth.searchParams.get('redirect_uri'), INSTAGRAM_REDIRECT_URI);
  assert.deepEqual(auth.searchParams.get('scope').split(','), INSTAGRAM_SCOPES);
  assert.match(auth.searchParams.get('state'), /^eh1\.[\w-]{43}$/);
  assert.equal(auth.toString().includes('user-a'), false);
  assert.equal([...f.store.states.values()][0].usuario_id, 'user-a');
  assert.equal(f.store.states.has(auth.searchParams.get('state')), false);
});
test('callback vincula dono, cifra token e retorna sem code/token; replay concorrente é recusado', async () => {
  const f = fixture();
  const auth = new URL(await f.service.start({ id: 'user-a' }));
  const params = new URLSearchParams({ state: auth.searchParams.get('state'), code: 'PRIVATE-CODE', usuario_id: 'attacker' });
  const results = await Promise.allSettled([f.service.finish(params), f.service.finish(params)]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(f.store.rows[0].usuario_id, 'user-a');
  assert.equal(f.store.rows[0].token_ciphertext.includes('LONG-PRIVATE'), false);
  assert.equal(f.service.token(f.store.rows[0]), 'LONG-PRIVATE');
  assert.equal(results.find(r => r.status === 'fulfilled').value, 'http://127.0.0.1:4747/?instagram=connected#ajustes');
  assert.equal(f.store.rows[0].webhook_status, 'subscribed');
  assert.deepEqual(await f.service.list('user-b'), []);
  const listed = JSON.stringify(await f.service.list('user-a'));
  assert.equal(/PRIVATE|ciphertext|usuario_id/.test(listed), false);
});
test('callback cancelado e state expirado não trocam código', async () => {
  const f = fixture();
  const auth = new URL(await f.service.start({ id: 'user-a' }));
  const params = new URLSearchParams({ state: auth.searchParams.get('state'), error: 'access_denied', error_description: 'sensitive' });
  assert.match(await f.service.finish(params), /reason=permission_denied/);
  assert.equal(f.calls.length, 0);
  await assert.rejects(f.service.finish(params), /state_invalid/);
  const auth2 = new URL(await f.service.start({ id: 'user-a' }));
  [...f.store.states.values()].at(-1).expires_at = new Date(now - 1).toISOString();
  await assert.rejects(f.service.finish(new URLSearchParams({ state: auth2.searchParams.get('state'), code: 'x' })), /state_invalid/);
});
test('conta pessoal ou permissões recusadas não criam conexão', async () => {
  for (const options of [{ personal: true }, { denied: true }]) {
    const f = fixture(options);
    assert.match(await connect(f), /instagram=error/);
    assert.equal(f.store.rows.length, 0);
  }
});
test('múltiplas contas não sobrescrevem; outro usuário não desconecta; desconectar apaga credencial', async () => {
  const f = fixture(); await connect(f);
  await f.store.save({ ...f.store.rows[0], instagram_user_id: '9999', username: 'second' });
  assert.equal((await f.service.list('user-a')).length, 2);
  const id = f.store.rows[0].id;
  await assert.rejects(f.service.disconnect('user-b', id), /not_found/);
  assert.equal((await f.service.disconnect('user-a', id)).ok, true);
  assert.equal(f.store.rows[0].token_ciphertext, null);
  assert.equal((await f.service.list('user-a')).length, 1);
});
test('renova token elegível; expirado exige reconexão; token recente não chama Meta', async () => {
  const f = fixture(); await connect(f);
  const row = f.store.rows[0];
  assert.equal((await f.service.refresh('user-a', row.id)).skipped, 'token_too_recent');
  row.token_issued_at = new Date(now - 2 * 86400000).toISOString();
  await f.service.refresh('user-a', row.id);
  assert.equal(f.service.token(row), 'REFRESHED-PRIVATE');
  row.expires_at = new Date(now - 1).toISOString();
  await assert.rejects(f.service.refresh('user-a', row.id), /reconnect_required/);
  assert.equal(row.token_ciphertext, null);
});
test('metadados de outra conta não conseguem decifrar credencial transplantada', async () => {
  const f = fixture(); await connect(f);
  assert.throws(() => f.service.token({ ...f.store.rows[0], usuario_id: 'attacker' }), /credentials/);
  assert.throws(() => f.service.token({ ...f.store.rows[0], instagram_user_id: 'different' }), /credentials/);
});
test('não aceita META_APP_SECRET de outro fluxo e exige auditoria do callback', () => {
  const config = oauthSettings({ META_APP_SECRET: 'facebook-secret' });
  assert.equal(config.configured, false);
  assert.ok(config.missing.includes('IG_APP_SECRET'));
  assert.ok(config.missing.includes('INSTAGRAM_CALLBACK_VERIFIED'));
});
test('rotas exigem sessão, ocultam credenciais e não confiam em owner do navegador', async t => {
  const f = fixture(); await connect(f);
  const handler = createInstagramAccountRoutes({ settings, service: f.service, authenticate: async req => req.headers.cookie === 'signed-session' ? { id: 'user-a' } : null });
  const server = http.createServer(async (req, res) => { await handler(req, res, new URL(req.url, 'http://localhost')); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api/instagram`;
  assert.equal((await fetch(`${base}/auth`, { redirect: 'manual' })).status, 401);
  const status = await (await fetch(`${base}/status`, { headers: { cookie: 'signed-session' } })).json();
  assert.equal(status.connected, true);
  assert.equal(status.connections.length, 1);
  assert.equal(JSON.stringify(status).includes('PRIVATE'), false);
  assert.equal((await fetch(`${base}/disconnect`, { method: 'POST', headers: { cookie: 'signed-session' } })).status, 400);
  assert.equal((await fetch(`${base}/disconnect?connection=${f.store.rows[0].id}`, { method: 'POST' })).status, 401);
  const auth = await (await fetch(`${base}/auth`, { method: 'POST', headers: { cookie: 'signed-session' } })).json();
  assert.equal(new URL(auth.url).origin, 'https://www.instagram.com');
});

test('renovação em voo não restaura credenciais de conta desconectada', async () => {
  const f = fixture(); await connect(f);
  const row = f.store.rows[0]; row.token_issued_at = new Date(now - 2 * 86400000).toISOString();
  const original = f.service.request;
  let release, entered;
  const started = new Promise(resolve => { entered = resolve; });
  f.service.request = async (url, init) => {
    if (new URL(url).pathname !== '/refresh_access_token') return original(url, init);
    entered(); return new Promise(resolve => { release = resolve; });
  };
  const refresh = f.service.refresh('user-a', row.id);
  await started;
  await f.service.disconnect('user-a', row.id);
  release({ ok: true, json: async () => ({ access_token: 'LATE-TOKEN', expires_in: 5184000 }) });
  await refresh;
  assert.equal(row.status, 'disconnected'); assert.equal(row.token_ciphertext, null);
});

test('revogação exige reconexão; indisponibilidade temporária preserva credencial válida', async () => {
  for (const revoked of [true, false]) {
    const f = fixture(); await connect(f);
    const row = f.store.rows[0]; row.token_issued_at = new Date(now - 2 * 86400000).toISOString();
    const originalToken = row.token_ciphertext;
    f.service.request = async () => ({ ok: false, json: async () => ({ error: { code: revoked ? 190 : 2 } }) });
    await assert.rejects(f.service.refresh('user-a', row.id), /refresh_failed/);
    assert.equal(row.status, revoked ? 'reconnect_required' : 'connected');
    assert.equal(row.token_ciphertext, revoked ? null : originalToken);
  }
});

test('webhooks preservam campos existentes e não refazem assinatura já completa', async () => {
  const f = fixture({ subscriptions: [{ id: '1601077384685536', subscribed_fields: ['live_comments', 'messages'] }] });
  await connect(f);
  const writes = f.calls.filter(c => c.url.pathname.endsWith('/subscribed_apps') && c.init.method === 'POST');
  assert.equal(writes.length, 1);
  assert.deepEqual(new URLSearchParams(writes[0].init.body).get('subscribed_fields').split(','), ['live_comments','messages','messaging_postbacks','comments']);
  const complete = fixture({ subscriptions: [{ id: '1485550329561610', subscribed_fields: ['messages','messaging_postbacks','comments','live_comments'] }] });
  await connect(complete);
  assert.equal(complete.calls.some(c => c.url.pathname.endsWith('/subscribed_apps') && c.init.method === 'POST'), false);
  assert.equal(complete.store.rows[0].webhook_status, 'subscribed');
});

test('sincronizar perfil: relê @ e foto da conexão depois de alterar no Instagram, sem expor token e sem tocar em outro usuário', async () => {
  const f = fixture(); await connect(f);
  const row = f.store.rows[0];
  row.username = 'antigo'; row.profile_picture_url = 'https://cdn.exemplo/velha.jpg';
  const r = await f.service.sync('user-a', row.id);
  assert.equal(r.ok, true);assert.equal(r.username, 'tester');assert.equal(r.changed, true);
  assert.equal(row.username, 'tester');assert.equal(row.name, 'Test Name');
  assert.doesNotMatch(JSON.stringify(r), /PRIVATE|token/i);                                       // a resposta nunca carrega segredo
  assert.equal((await f.service.sync('user-a', row.id)).changed, false);                         // sem mudança, sem alarme
  await assert.rejects(f.service.sync('user-b', row.id), /not_found/);                           // outro usuário não sincroniza esta conexão
  row.username = 'antigo2';
  const todas = await f.service.syncAll('user-a');
  assert.deepEqual({ ok: todas.ok, total: todas.total, atualizadas: todas.atualizadas, falhas: todas.falhas }, { ok: true, total: 1, atualizadas: 1, falhas: 0 });
  assert.equal(row.username, 'tester');
  assert.deepEqual(await f.service.syncAll('user-sem-conta'), { ok: true, total: 0, atualizadas: 0, falhas: 0 });
});
