import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { timingSafeEqual } from 'node:crypto';
import vm from 'node:vm';

const source = (await readFile(new URL('../supabase/functions/instagram-official-tick/index.ts', import.meta.url), 'utf8')).replace(/^import .* from .*;\r?\n/gm, '');
function worker(extra = {}) {
  const env = { INSTAGRAM_REFRESH_SECRET: 'tick-private', CRON_SECRET: 'server-private', SITE_URL: 'https://studio.example.test', ESTUDIO_SUPABASE_SERVICE_ROLE_KEY: 'admin-private', ESTUDIO_SUPABASE_URL: 'https://data.test', ...extra }, calls = [];
  let handler, dbCalls = 0;
  const c = { id: 'connection', usuario_id: 'owner', instagram_user_id: '1784', username: 'perfil' };
  const context = vm.createContext({ Deno: { env: { toObject: () => env }, serve: fn => { handler = fn; } }, TextEncoder, URL, Response, AbortSignal, timingSafeEqual,
    createClient: () => { dbCalls++; return { from: table => { const data = table === 'instagram_connections' ? [c] : [{ id: 'integration', usuario_id: 'owner', contas: [{ _id: '1784', platform: 'instagram', username: 'perfil', officialConnectionId: 'connection' }] }]; const query = { select: () => query, eq: () => query, then: (resolve, reject) => Promise.resolve({ data, error: null }).then(resolve, reject) }; return query; } }; },
    fetch: async (url, options) => { calls.push({ url: String(url), options }); return Response.json({ ok: true }); },
  });
  new vm.Script(source).runInContext(context);
  return { handler, calls, dbCalls: () => dbCalls };
}
test('agendador Edge autentica antes de ler contas ou acessar o servidor', async () => {
  const w = worker();
  for (const req of [new Request('https://edge.test'), new Request('https://edge.test', { method: 'POST', headers: { Authorization: 'Bearer wrong' } })]) assert.equal((await w.handler(req)).status, 401);
  assert.equal(w.dbCalls(), 0); assert.equal(w.calls.length, 0);
});
test('agendador encaminha somente o contexto oficial ao endpoint autenticado da plataforma', async () => {
  const w = worker(), r = await w.handler(new Request('https://edge.test', { method: 'POST', headers: { Authorization: 'Bearer tick-private' } }));
  assert.deepEqual(await r.json(), { completed: 1, failed: 0 }); assert.equal(w.calls.length, 1);
  assert.equal(w.calls[0].url, 'https://studio.example.test/api/instagram/cron');
  assert.equal(w.calls[0].options.headers.Authorization, 'Bearer server-private');
  assert.deepEqual(JSON.parse(w.calls[0].options.body), { owner: 'owner', integration: 'integration', account: '1784' });
  assert.equal(w.calls[0].options.redirect, 'error');
});
test('agendador recusa destino sem HTTPS e SQL usa Vault sem credencial literal', async () => {
  const w = worker({ SITE_URL: 'http://studio.example.test' });
  assert.equal((await w.handler(new Request('https://edge.test', { method: 'POST', headers: { Authorization: 'Bearer tick-private' } }))).status, 503);
  assert.equal(w.calls.length, 0);
  const sql = await readFile(new URL('../supabase/migracao-010-instagram-official-cron.sql', import.meta.url), 'utf8');
  assert.match(sql, /\* \* \* \* \*/); assert.match(sql, /vault\.decrypted_secrets/); assert.doesNotMatch(sql, /server-private|tick-private|admin-private/);
});
