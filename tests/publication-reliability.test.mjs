import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Zernio } from '../lib/zernio.mjs';
import { retrySeconds, cachedRead } from '../lib/zernio-cache.mjs';
import { enquadramentoFeed } from '../public/js/media-upload.mjs';
import { vProgresso } from '../public/js/publication-progress.mjs';

test('429 preserves the provider delay without retrying and consuming more quota', async t => {
  let calls = 0;
  const server = http.createServer((req, res) => {
    calls++;
    res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '37' });
    res.end(JSON.stringify({ error: 'Rate limit exceeded', details: { retryAfterSeconds: 37 } }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const z = new Zernio('fixture', `http://127.0.0.1:${server.address().port}`);
  await assert.rejects(z.contas(), e => e.status === 429 && e.retryAfter === 37 && /37/.test(e.message));
  assert.equal(calls, 1);
  assert.equal(retrySeconds(new Headers(), { details: { retryAfterSeconds: 92 } }), 92);
});

test('parallel serverless clients share successful reads without mixing tokens or caching errors', async () => {
  let calls = 0;
  const load = async () => { calls++; return { posts: [{ id: 'live' }] }; };
  const [a, b] = await Promise.all([cachedRead('key-a', '/fixture', 1000, load), cachedRead('key-a', '/fixture', 1000, load)]);
  a.posts.length = 0;
  assert.equal(b.posts.length, 1);
  assert.equal(calls, 1);
  await cachedRead('key-b', '/fixture', 1000, load);
  assert.equal(calls, 2);
  await assert.rejects(cachedRead('key-a', '/failure', 1000, async () => { throw Error('offline'); }));
  assert.deepEqual(await cachedRead('key-a', '/failure', 1000, async () => ['recovered']), ['recovered']);
});

test('a 9:16 phone photo fits a 4:5 feed frame without cropping or upscaling', () => {
  const result = enquadramentoFeed(1080, 1920);
  assert.equal(result.largura / result.altura, .8);
  assert.ok(result.w <= result.largura && result.h <= result.altura);
  assert.ok(Math.abs(result.w / result.h - 1080 / 1920) < .001);
  assert.equal(enquadramentoFeed(1080, 1350), null);
  const wide = enquadramentoFeed(2000, 500);
  assert.ok(wide.w <= wide.largura && wide.h <= wide.altura);
});

test('batch progress counts successful posts rather than treating failed files as sent', () => {
  const html = vProgresso({ publicando: true, itens: [{ enviado: true }, {}, { erro: 'failed' }], progresso: 'Arquivo 2/3: 52%' }, String);
  assert.match(html, /1 de 3 enviados/);
  assert.match(html, /aria-valuenow="1"/);
  assert.match(html, /Arquivo 2\/3: 52%/);
  assert.match(html, /np-spinner/);
});
