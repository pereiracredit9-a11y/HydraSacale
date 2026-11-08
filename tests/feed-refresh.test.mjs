import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { Estudio } from '../lib/estudio.mjs';

test('live feed removes deleted posts even when sync history and analytics retain them', async () => {
  const account = { _id: 'account', platform: 'instagram', isActive: true };
  const history = [{ id: 'video' }, { id: 'deleted-photo' }, { id: 'deleted-carousel' }];
  let live = history;
  let syncCalls = 0;
  const e = new Estudio({ dados: 'unused', conteudo: 'unused' });
  e.config = async () => ({ chave: 'fixture', linha: 'zernio', contas: [account] });
  e.itens.listar = async () => [];
  e.cliente = () => ({
    postsPublicados: async () => ({ posts: live }),
    sincronizarPublicacoes: async () => { syncCalls++; return { posts: history }; },
    numeros: async () => ({ posts: history }),
  });
  assert.equal((await e.feedPublicado()).posts.length, 3);
  live = [{ id: 'video' }];
  assert.deepEqual((await e.feedPublicado({ nova: true })).posts.map(p => p.id), ['video']);
  live = [];
  assert.deepEqual((await e.feedPublicado()).posts, []);
  assert.equal(syncCalls, 0);
});

function browser(api) {
  const source = fs.readFileSync(new URL('../public/js/app.mjs', import.meta.url), 'latin1');
  const start = source.indexOf('async function carregarFeedPublicado(');
  const end = source.indexOf('// ---------- NOVA PUBLICA', start);
  const S = { estado: {}, aba: 'posts', feedPub: { posts: [{ id: 'old' }], atualizadoEm: 0 } };
  const context = vm.createContext({ S, api, render() {}, Date, setInterval() {}, document: { hidden: false, addEventListener() {} }, window: { addEventListener() {} } });
  vm.runInContext(source.slice(start, end), context);
  return { S, context };
}

test('background refresh replaces the feed and preserves it on a network error', async () => {
  let fail = false;
  const { S, context } = browser(async () => { if (fail) throw new Error('offline'); return { posts: [{ id: 'live' }] }; });
  await context.atualizarFeedVisivel();
  assert.equal(S.feedPub.posts[0].id, 'live');
  fail = true;
  S.feedPub.atualizadoEm = 0;
  await context.atualizarFeedVisivel();
  assert.equal(S.feedPub.posts[0].id, 'live');
  assert.equal(S.feedPub.carregando, false);
});

test('background refresh avoids hidden pages, open media and duplicate requests', async () => {
  let calls = 0;
  let finish;
  const { S, context } = browser(() => { calls++; return new Promise(resolve => { finish = resolve; }); });
  context.document.hidden = true;
  await context.atualizarFeedVisivel();
  context.document.hidden = false;
  S.postAberto = { id: 'old' };
  await context.atualizarFeedVisivel();
  assert.equal(calls, 0);
  S.postAberto = null;
  const pending = context.atualizarFeedVisivel();
  await context.atualizarFeedVisivel();
  assert.equal(calls, 1);
  finish({ posts: [] });
  await pending;
  assert.equal(S.feedPub.posts.length, 0);
});

test('an old response cannot replace the feed after switching accounts', async () => {
  let finish;
  const { S, context } = browser(() => new Promise(resolve => { finish = resolve; }));
  const pending = context.carregarFeedPublicado(true);
  S.feedPub = null;
  finish({ posts: [{ id: 'previous-account' }] });
  await pending;
  assert.equal(S.feedPub, null);
});
