import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHmac } from 'node:crypto';
import { IntegrationManager } from '../lib/integration-manager.mjs';
import { pastas } from '../lib/util.mjs';
import { INSTAGRAM_SCOPES } from '../lib/instagram-oauth-service.mjs';
import { validInstagramSignature, instagramChallenge, receiveInstagramWebhook } from '../lib/instagram-webhook.mjs';
import { vContaAtiva } from '../public/js/account-switcher.mjs';

import { fixture, connection, postBody } from './helpers/instagram-provider-fixture.mjs';
import { instagramJpeg } from '../lib/instagram-media.mjs';

test('conta OAuth aparece no seletor, sai do modo demo e não expõe tokens', async t => {
  const f = await fixture(t), list = await f.manager.listar('owner-a');
  assert.equal(list.length, 1); assert.equal(list[0].provider, 'instagram'); assert.equal(list[0].contas[0].ativa, true);
  const state = await f.ctx.estudio.estado(); assert.equal(state.demo, false); assert.equal(state.linha, 'instagram'); assert.equal(state.uploadDireto, true);
  assert.equal(JSON.stringify([state, list]).includes('secret-never-render'), false);
  const html = vContaAtiva({ integracoes: list, integracaoId: list[0].id, contaId: list[0].contas[0].id, estado: state }, x => String(x));
  assert.match(html, /@perfil/); assert.match(html, /API oficial/); assert.doesNotMatch(html, /Conta desconectada/);
});
test('registro oficial é idempotente, inclusive com listagens simultâneas, e isolado por dono', async t => {
  const f = await fixture(t);
  await Promise.all([f.manager.listar('owner-a'), f.manager.listar('owner-a')]);
  assert.equal((await f.manager.registros('owner-a')).length, 1);
  assert.deepEqual(await f.manager.listar('owner-b'), []);
  await assert.rejects(f.manager.contexto('owner-b', f.integration.id, connection.instagram_user_id), /pertence/);
});
test('OAuth tem prioridade sobre Zernio sem trocar o contexto e os rascunhos existentes', async t => {
  const f = await fixture(t);
  await f.manager.remover('owner-a', f.integration.id); f.rows[0].status = 'connected';
  const old = await f.manager.salvarRegistro('owner-a', 'Antiga', 'zernio-credential', [{ _id: 'legacy-account', platform: 'instagram', username: 'perfil' }], 'legacy-profile');
  const list = await f.manager.listar('owner-a'); assert.equal(list.length, 1); assert.equal(list[0].id, old.id); assert.equal(list[0].contas[0].provider, 'instagram');
  const ctx = await f.manager.contexto('owner-a', old.id, 'legacy-account');
  assert.equal((await ctx.estudio.config()).linha, 'instagram'); assert.ok(ctx.estudio.officialClient);
});
test('publicar agora usa somente Graph e persiste o ID publicado; repetição não publica de novo', async t => {
  const f = await fixture(t), body = postBody(connection.instagram_user_id);
  const created = await f.adapter.criarPost(body, 'item-stable-id');
  assert.equal(created.post.status, 'published'); assert.equal(created.post.platforms[0].platformPostId, 'published-1');
  await f.adapter.criarPost(body, 'item-stable-id'); await f.adapter.lerPost(created.post._id);
  assert.equal(f.requests.filter(r => r.url.pathname.endsWith('/media_publish')).length, 1);
  assert.ok(f.requests.every(r => r.headers.Authorization === 'Bearer secret-never-render'));
});
test('agendamento fica salvo, aceita cancelamento e não publica antes do horário', async t => {
  const f = await fixture(t), body = { ...postBody(connection.instagram_user_id), publishNow: false, scheduledFor: '2090-01-01T12:00:00', timezone: 'America/Sao_Paulo' };
  const { post } = await f.adapter.criarPost(body, 'future');
  assert.equal((await f.adapter.lerPost(post._id)).post.status, 'scheduled'); assert.equal(f.requests.length, 0);
  await f.adapter.apagarPost(post._id); assert.equal((await f.adapter.lerPost(post._id)).post.status, 'cancelled');
});
test('processamento de vídeo continua em outra execução sem criar outro contêiner', async t => {
  const f = await fixture(t, { processing: true }), body = postBody(connection.instagram_user_id); body.mediaItems[0] = { type: 'video', url: 'https://cdn.test/reel.mp4' };
  const { post } = await f.adapter.criarPost(body, 'video'); assert.equal(post.status, 'publishing');
  await f.adapter.lerPost(post._id);
  assert.equal(f.requests.filter(r => r.url.pathname.endsWith('/media') && r.method === 'POST').length, 1);
  assert.equal(f.requests.filter(r => r.url.pathname.endsWith('/media_publish')).length, 0);
});
test('revogação bloqueia operações mesmo com adaptador em memória e não cai para Zernio', async t => {
  const f = await fixture(t); f.rows[0].status = 'disconnected';
  await assert.rejects(f.adapter.postsPublicados({ accountId: connection.instagram_user_id }), /Reconecte/);
  assert.equal(f.requests.length, 0);
});
test('comentário assinado dispara uma única resposta privada e preserva isolamento', async t => {
  const f = await fixture(t);
  await f.adapter.criarAutomacao({ accountId: connection.instagram_user_id, trigger: 'comment', keywords: ['link'], matchMode: 'word', dmMessage: 'Aqui está: https://site.test', commentReply: 'Enviei!' });
  const body = { object: 'instagram', entry: [{ id: connection.instagram_user_id, changes: [{ field: 'comments', value: { id: 'comment-1', media: { id: 'media-1' }, from: { id: 'customer-1' }, text: 'Quero o LINK' } }] }] };
  const raw = Buffer.from(JSON.stringify(body)), signature = 'sha256=' + createHmac('sha256', f.manager.env.IG_APP_SECRET).update(raw).digest('hex');
  await receiveInstagramWebhook(f.manager, raw, signature); await receiveInstagramWebhook(f.manager, raw, signature);
  const sent = f.requests.filter(r => r.url.pathname.endsWith('/messages') && r.method === 'POST'); assert.equal(sent.length, 1); assert.deepEqual(sent[0].body.recipient, { comment_id: 'comment-1' });
  const logs = await f.adapter.registroAutomacao((await f.adapter.listarAutomacoes())[0].id); assert.equal(logs.total, 1);
  await assert.rejects(receiveInstagramWebhook(f.manager, raw, 'sha256='+'0'.repeat(64)), e => e.status === 401);
});
test('webhook recusa assinatura ausente e só responde à verificação com token correto', () => {
  assert.equal(validInstagramSignature(Buffer.from('{}'), null, 'secret'), false);
  assert.equal(instagramChallenge(new URLSearchParams('hub.mode=subscribe&hub.verify_token=secret&hub.challenge=123'), 'secret'), '123');
  assert.equal(instagramChallenge(new URLSearchParams('hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=123'), 'secret'), null);
});
test('resposta manual identifica o destinatário pela conversa autorizada', async t => {
  const f = await fixture(t);
  await f.adapter.responderDirect('conversation-1', connection.instagram_user_id, 'Olá', null, { chaveUnica: 'request-1' });
  const sent = f.requests.find(r => r.method === 'POST' && r.url.pathname.endsWith('/messages'));
  assert.deepEqual(sent.body.recipient, { id: 'customer-1' });
  await assert.rejects(f.adapter.responderDirect('conversation-1', connection.instagram_user_id, 'Olá', null, { chaveUnica: 'request-1' }), e => e.status === 409);
});

test('carrossel retoma filhos e contêiner sem duplicar a publicação', async t => {
  let sequence = 0;
  const f = await fixture(t, { respond: (url, init) => url.pathname.endsWith('/media') && init.method === 'POST' ? { id: 'container-' + ++sequence } : undefined });
  const body = postBody(connection.instagram_user_id); body.mediaItems.push({ type: 'video', url: 'https://cdn.test/video.mp4' });
  const { post } = await f.adapter.criarPost(body, 'carousel');
  for (let i = 0; i < 5; i++) await f.adapter.lerPost(post._id);
  assert.equal((await f.adapter.lerPost(post._id)).post.status, 'published');
  assert.equal(sequence, 3);
  const children = f.requests.filter(r => r.body?.is_carousel_item);
  assert.equal(children.length, 2); assert.equal(children[1].body.media_type, 'VIDEO');
  assert.equal(f.requests.filter(r => r.url.pathname.endsWith('/media_publish')).length, 1);
});

test('resposta perdida de media_publish não provoca um segundo envio', async t => {
  const f = await fixture(t, { respond: url => { if (url.pathname.endsWith('/media_publish')) throw Error('lost response'); } });
  const { post } = await f.adapter.criarPost(postBody(connection.instagram_user_id), 'uncertain');
  assert.equal(post.status, 'failed');
  await f.adapter.processarPendentes(); await f.adapter.criarPost(postBody(connection.instagram_user_id), 'uncertain');
  assert.equal(f.requests.filter(r => r.url.pathname.endsWith('/media_publish')).length, 1);
});

test('fila vencida sobrevive à reabertura do contexto e publica uma vez', async t => {
  const f = await fixture(t), body = { ...postBody(connection.instagram_user_id), publishNow: false, scheduledFor: '2000-01-01T12:00', timezone: 'America/Sao_Paulo' };
  const { post } = await f.adapter.criarPost(body, 'due');
  f.manager.instancias.clear();
  const reopened = await f.manager.contexto('owner-a', f.integration.id, connection.instagram_user_id);
  await reopened.estudio.officialClient.processarPendentes();
  assert.equal((await reopened.estudio.officialClient.lerPost(post._id)).post.status, 'published');
  assert.equal(f.requests.filter(r => r.url.pathname.endsWith('/media_publish')).length, 1);
});

test('mídia aceita namespace confirmado por me e rejeita outro proprietário', async t => {
  let foreign = false;
  const f = await fixture(t, { respond: url => {
    if (url.searchParams.get('fields')?.endsWith(',owner')) return { id: 'media-x', owner: { id: foreign ? 'other-account' : 'scoped-id' } };
    if (url.pathname.endsWith('/me')) return { id: 'scoped-id', user_id: connection.instagram_user_id };
  } });
  await f.adapter.ownedMedia('media-x'); foreign = true; f.adapter.readCache.clear();
  await assert.rejects(f.adapter.ownedMedia('media-x'), e => e.status === 404);
});

test('histórico de seguidores contém apenas observações reais', async t => {
  const f = await fixture(t, { respond: url => url.searchParams.get('fields') === 'followers_count' ? { followers_count: 432 } : undefined });
  const followers = await f.adapter.seguidores(connection.instagram_user_id);
  assert.equal(followers.currentFollowers, 432); assert.equal(followers.growth, null); assert.equal(followers.history.length, 1);
  assert.equal((await f.adapter.historicoSeguidores(connection.instagram_user_id)).metrics.follower_count.values.length, 1);
});

test('conversão local aceita somente JPEG válido e encerra falhas antes do upload', async () => {
  let invocation;
  const bytes = await instagramJpeg('photo.png', async (...args) => { invocation = args; return { stdout: Buffer.from([255, 216, 255, 217]) }; });
  assert.equal(bytes[0], 255); assert.equal(invocation[2].windowsHide, true); assert.equal(invocation[2].timeout, 20000);
  await assert.rejects(instagramJpeg('photo.png', async () => ({ stdout: Buffer.from('not jpeg') })), e => e.status === 422);
});
