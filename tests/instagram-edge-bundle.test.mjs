import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createHmac, randomBytes, timingSafeEqual, createCipheriv, createDecipheriv, createHash } from 'node:crypto';
import { INSTAGRAM_SCOPES } from '../lib/instagram-oauth-service.mjs';
import { Buffer } from 'node:buffer';

// Executar o artefato entregue ao editor, com um adaptador Deno e banco controlados.
await import('../ferramentas/empacotar-instagram-edge.mjs');
const bundle = (await readFile(new URL('../supabase/build/instagram-refresh/index.ts', import.meta.url), 'utf8')).replace(/^import .* from .*;\r?\n/gm, '');

test('arquivo entregue do callback executa OAuth completo com IDs exatos e armazenamento privado', async () => {
  const source = (await readFile(new URL('../supabase/build/meta-oauth-callback/index.ts', import.meta.url), 'utf8'))
    .replace(/^import .* from .*;\r?\n/gm, '').replace('req: Request', 'req').replace(': Promise<Response | null>', '');
  let handler, saved, consumed = false;
  const state = 'eh1.' + 'a'.repeat(43), calls = [];
  const env = { IG_APP_SECRET: 'app-secret', INSTAGRAM_TOKEN_ENCRYPTION_KEY: 'k'.repeat(32), ESTUDIO_SUPABASE_SERVICE_ROLE_KEY: 'admin', ESTUDIO_SUPABASE_URL: 'https://data.test', INSTAGRAM_CALLBACK_VERIFIED: 'true', SITE_URL: 'https://studio.example.test' };
  const client = {
    rpc: async (name, { p_hash }) => {
      assert.equal(name, 'consume_instagram_oauth_state');
      assert.equal(p_hash, createHash('sha256').update(state).digest('hex'));
      const rows = consumed ? [] : [{ usuario_id: 'owner', return_url: 'https://studio.example.test/#ajustes' }];
      consumed = true; return { data: rows, error: null };
    },
    from: table => {
      assert.equal(table, 'instagram_connections');
      const query = {
        upsert: row => { saved = row; return query; }, select: () => query,
        single: async () => ({ data: { id: 'connection' }, error: null }),
        update: () => query, eq: () => query,
        then: (resolve, reject) => Promise.resolve({ data: null, error: null }).then(resolve, reject),
      }; return query;
    },
  };
  const context = vm.createContext({
    Deno: { env: { toObject: () => env }, serve: fn => { handler = fn; } }, createClient: () => client,
    createHmac, randomBytes, timingSafeEqual, createCipheriv, createDecipheriv, createHash, Buffer,
    TextEncoder, Request, Response, AbortSignal, URL, URLSearchParams,
    fetch: async (input, init = {}) => {
      const url = new URL(input); calls.push(url.pathname);
      if (url.pathname === '/oauth/access_token') {
        assert.equal(new URLSearchParams(init.body).get('code'), 'new-code');
        return new Response('{"data":[{"access_token":"short-private","user_id":17841400000000001,"permissions":' + JSON.stringify(INSTAGRAM_SCOPES.join(',')) + '}]}');
      }
      if (url.pathname === '/access_token') return Response.json({ access_token: 'long-private', expires_in: 5184000 });
      if (url.pathname.endsWith('/me')) return new Response('{"data":[{"id":17841400000000001,"user_id":17840000000000003,"username":"tester","account_type":"BUSINESS"}]}');
      if (url.pathname.endsWith('/subscribed_apps')) return Response.json(init.method === 'POST' ? { success: true } : { data: [] });
      throw new Error('Unexpected request');
    },
  });
  new vm.Script(source).runInContext(context);
  const request = new Request('https://edge.test?state=' + state + '&code=new-code');
  const response = await handler(request);
  assert.equal(response.status, 303);
  assert.equal(response.headers.get('location'), 'https://studio.example.test/?instagram=connected#ajustes');
  assert.equal(saved.instagram_user_id, '17840000000000003');
  assert.equal(saved.usuario_id, 'owner');
  assert.ok(saved.token_ciphertext && !saved.token_ciphertext.includes('private'));
  const count = calls.length;
  assert.equal((await handler(request)).status, 400);
  assert.equal(calls.length, count);
});

test('callback publicado bloqueia configuração pendente e recusa state inválido sem consultar o banco', async () => {
  const source = (await readFile(new URL('../supabase/build/meta-oauth-callback/index.ts', import.meta.url), 'utf8'))
    .replace(/^import .* from .*;\r?\n/gm, '')
    .replace('req: Request', 'req').replace(': Promise<Response | null>', '');
  let handler, queries = 0;
  const env = { IG_APP_SECRET: 'secret', INSTAGRAM_TOKEN_ENCRYPTION_KEY: 'k'.repeat(32), ESTUDIO_SUPABASE_SERVICE_ROLE_KEY: 'admin', ESTUDIO_SUPABASE_URL: 'https://data.test' };
  const context = vm.createContext({
    Deno: { env: { toObject: () => env }, serve: fn => { handler = fn; } },
    createClient: () => ({ from: () => { queries++; throw new Error('Unexpected database access'); } }),
    createHmac, randomBytes, timingSafeEqual, createCipheriv, createDecipheriv, createHash, Buffer,
    TextEncoder, Request, Response, AbortSignal, URL, URLSearchParams, fetch,
  });
  new vm.Script(source).runInContext(context);
  assert.equal((await handler(new Request('https://edge.test'))).status, 400);
  assert.equal((await handler(new Request('https://edge.test?state=eh1.invalid'))).status, 503);
  env.INSTAGRAM_CALLBACK_VERIFIED = 'true';
  assert.equal((await handler(new Request('https://edge.test?state=eh1.invalid'))).status, 400);
  assert.equal(queries, 0);
});

test('pacote Edge recusa pedidos sem autorização antes de criar cliente administrativo', async () => {
  let handler, clients = 0;
  const context = vm.createContext({
    Deno: { env: { toObject: () => ({ INSTAGRAM_REFRESH_SECRET: 'cron-secret' }) }, serve: fn => { handler = fn; } },
    createClient: () => { clients++; throw new Error('Não deve acessar o banco'); },
    createHmac, randomBytes, timingSafeEqual, createCipheriv, createDecipheriv, createHash, Buffer,
    TextEncoder, Request, Response, AbortSignal, URL, URLSearchParams, fetch,
  });
  new vm.Script(bundle).runInContext(context);
  for (const request of [new Request('https://edge.test'), new Request('https://edge.test', { method: 'POST', headers: { Authorization: 'Bearer wrong' } })]) {
    assert.equal((await handler(request)).status, 401);
  }
  assert.equal(clients, 0);
});

test('pacote Edge autenticado executa renovação sem depender de liberar novas conexões OAuth', async () => {
  let handler, clients = 0;
  const env = { INSTAGRAM_REFRESH_SECRET: 'cron-secret', IG_APP_SECRET: 'app-secret', INSTAGRAM_TOKEN_ENCRYPTION_KEY: 'k'.repeat(32), ESTUDIO_SUPABASE_URL: 'https://studio.example.test', ESTUDIO_SUPABASE_SERVICE_ROLE_KEY: 'admin-private' };
  const context = vm.createContext({
    Deno: { env: { toObject: () => env }, serve: fn => { handler = fn; } },
    createClient: (url, key) => {
      clients++; assert.equal(url, env.ESTUDIO_SUPABASE_URL); assert.equal(key, env.ESTUDIO_SUPABASE_SERVICE_ROLE_KEY);
      return { from: table => { assert.equal(table, 'instagram_connections'); return { select: () => ({ eq: () => ({ lt: async () => ({ data: [], error: null }) }) }) }; } };
    },
    createHmac, randomBytes, timingSafeEqual, createCipheriv, createDecipheriv, createHash, Buffer,
    TextEncoder, Request, Response, AbortSignal, URL, URLSearchParams, fetch,
  });
  new vm.Script(bundle).runInContext(context);
  const response = await handler(new Request('https://edge.test', { method: 'POST', headers: { Authorization: 'Bearer cron-secret' } }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { refreshed: 0, failed: 0 });
  assert.equal(clients, 1);
});
