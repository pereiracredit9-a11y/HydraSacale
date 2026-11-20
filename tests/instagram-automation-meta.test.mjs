import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, connection } from './helpers/instagram-provider-fixture.mjs';

const acct = connection.instagram_user_id;
const comment = (id, text, sender = 'customer-1') => ({ id: acct, changes: [{ field: 'comments', value: { id, media: { id: 'media-1' }, from: { id: sender }, text } }] });
const dm = (mid, sender, extra) => ({ id: acct, messaging: [{ sender: { id: sender }, recipient: { id: acct }, ...extra(mid) }] });
const sentMessages = f => f.requests.filter(r => r.url.pathname.endsWith('/messages') && r.method === 'POST').map(r => r.body);

test('typoTolerance aceita erro de digitação só em palavras longas e só quando ligada', async t => {
  const f = await fixture(t);
  await f.adapter.criarAutomacao({ accountId: acct, trigger: 'comment', keywords: ['desconto'], matchMode: 'word', typoTolerance: true, dmMessage: 'Oi' });
  await f.adapter.criarAutomacao({ accountId: acct, trigger: 'comment', keywords: ['sale'], matchMode: 'word', typoTolerance: true, dmMessage: 'Oi' });
  await f.adapter.receberWebhook(comment('c1', 'quero o descomto'));
  await f.adapter.receberWebhook(comment('c2', 'sala', 'customer-2'));
  assert.equal(sentMessages(f).length, 1);
  const off = await fixture(t);
  await off.adapter.criarAutomacao({ accountId: acct, trigger: 'comment', keywords: ['desconto'], matchMode: 'word', dmMessage: 'Oi' });
  await off.adapter.receberWebhook(comment('c1', 'descomto'));
  assert.equal(sentMessages(off).length, 0);
});

test('botão de link vira template web_url e o texto não repete o link', async t => {
  const f = await fixture(t);
  await f.adapter.criarAutomacao({ accountId: acct, trigger: 'comment', keywords: ['link'], matchMode: 'word', dmMessage: 'Aqui\n\nhttps://site.test/x', buttons: [{ type: 'url', title: 'Abrir meu link de hoje agora', url: 'https://site.test/x' }] });
  await f.adapter.receberWebhook(comment('c1', 'link'));
  const [body] = sentMessages(f), payload = body.message.attachment.payload;
  assert.equal(payload.template_type, 'button'); assert.equal(payload.text, 'Aqui');
  assert.deepEqual(payload.buttons.map(b => b.type), ['web_url']); assert.ok(payload.buttons[0].title.length <= 20);
});

test('formato recusado pelo Instagram reenvia texto; falha de rede não reenvia', async t => {
  let calls = 0;
  const f = await fixture(t, { respond: (url, init, body) => { if (url.pathname.endsWith('/messages') && body?.message?.attachment) { calls++; return Response.json({ error: { code: 100, message: 'x' } }, { status: 400 }); } } });
  await f.adapter.criarAutomacao({ accountId: acct, trigger: 'comment', keywords: ['link'], matchMode: 'word', dmMessage: 'Aqui\n\nhttps://site.test/x', buttons: [{ type: 'url', title: 'Abrir', url: 'https://site.test/x' }] });
  await f.adapter.receberWebhook(comment('c1', 'link'));
  const sent = sentMessages(f); assert.equal(calls, 1); assert.equal(sent.at(-1).message.text, 'Aqui\n\nhttps://site.test/x');
  const lost = await fixture(t, { respond: (url, init, body) => { if (url.pathname.endsWith('/messages')) throw Error('lost'); } });
  await lost.adapter.criarAutomacao({ accountId: acct, trigger: 'comment', keywords: ['link'], matchMode: 'word', dmMessage: 'Aqui', buttons: [{ type: 'url', title: 'Abrir', url: 'https://site.test/x' }] });
  await lost.adapter.receberWebhook(comment('c1', 'link'));
  assert.equal(sentMessages(lost).length, 1);
});

test('portão de seguir usa botão postback, recusa quem não segue e libera depois', async t => {
  let follows = false;
  const f = await fixture(t, { respond: url => url.searchParams.get('fields') === 'is_user_follow_business' ? { is_user_follow_business: follows } : undefined });
  const { automation } = await f.adapter.criarAutomacao({ accountId: acct, trigger: 'comment', keywords: ['link'], matchMode: 'word', dmMessage: 'Conteúdo\n\nhttps://site.test/x', buttons: [{ type: 'url', title: 'Abrir', url: 'https://site.test/x' }], audience: { followerStatus: 'follower' }, followGate: { message: 'Siga primeiro', buttonLabel: 'Já sigo', notFollowingMessage: 'Ainda não' } });
  await f.adapter.receberWebhook(comment('c1', 'link'));
  const first = sentMessages(f)[0].message.attachment.payload; assert.equal(first.text, 'Siga primeiro');
  assert.deepEqual(first.buttons[0], { type: 'postback', title: 'Já sigo', payload: `follow:${automation.id}` });
  const tap = mid => dm(mid, 'customer-1', m => ({ postback: { mid: m, title: 'Já sigo', payload: `follow:${automation.id}` } }));
  await f.adapter.receberWebhook(tap('m1'));
  assert.equal(sentMessages(f)[1].message.attachment.payload.text, 'Ainda não');
  follows = true; await f.adapter.receberWebhook(tap('m2'));
  const last = sentMessages(f)[2].message.attachment.payload; assert.equal(last.text, 'Conteúdo'); assert.equal(last.buttons[0].type, 'web_url');
  const stats = (await f.adapter.listarAutomacoes())[0].stats; assert.equal(stats.followGateSent, 1); assert.equal(stats.followGatePassed, 1);
});

test('leitura real incrementa dmsRead uma vez; sem evento fica indisponível', async t => {
  const f = await fixture(t);
  await f.adapter.criarAutomacao({ accountId: acct, trigger: 'comment', keywords: ['link'], matchMode: 'word', dmMessage: 'Oi' });
  await f.adapter.receberWebhook(comment('c1', 'link'));
  const seen = () => dm('r', 'customer-1', () => ({ read: { mid: 'message-1' } }));
  await f.adapter.receberWebhook(seen()); await f.adapter.receberWebhook(seen());
  assert.equal((await f.adapter.listarAutomacoes())[0].stats.dmsRead, 1);
});

test('curva de vida só existe com observações reais e a coleta roda no máximo uma vez por hora', async t => {
  const f = await fixture(t);
  await assert.rejects(f.adapter.vidaDosPosts(acct), e => e.code === 'metric_unavailable');
  assert.ok((await f.adapter.observar()).observed >= 0); assert.equal((await f.adapter.observar()).skipped, true);
  const state = await f.adapter.state(), H = 3600_000;
  state.snapshots = Object.fromEntries(['a', 'b', 'c'].map(k => [k, { born: 0, points: [{ age: 6 * H, value: 40 }, { age: 72 * H, value: 100 }] }]));
  await f.adapter.save(state);
  const [bucket] = await f.adapter.vidaDosPosts(acct);
  assert.equal(bucket.bucket_order, 0); assert.equal(bucket.post_count, 3); assert.equal(Math.round(bucket.avg_pct_of_final), 40);
});
