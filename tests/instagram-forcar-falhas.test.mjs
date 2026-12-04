// "Forçar postagem nos perfis que falharam" (API oficial): com a chave ligada, uma publicação que falhou
// ANTES do envio final volta para a fila (+10 min, até 3 tentativas). Falha no envio final nunca é repetida (não duplica).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture, connection, postBody } from './helpers/instagram-provider-fixture.mjs';
import { TENTATIVAS_MAX } from '../lib/instagram-provider.mjs';
import { embaralharPorConta } from '../public/js/library-plans.mjs';

const ligar = async (f, v = true) => f.ctx.estudio.gravarConfig({ ...await f.ctx.estudio.config(), forcarFalhas: v });
const vencer = async (f, id) => { const st = await f.adapter.state(); st.posts[id].body.scheduledFor = '2020-01-01T00:00:00'; await f.adapter.save(st); };
const contar = (f, fim) => f.requests.filter(r => r.url.pathname.endsWith(fim) && r.method === 'POST').length;
const falhaNoProcessamento = (vezes) => { let n = 0; return (u) => u.searchParams.get('fields') === 'status_code,status' && n++ < vezes ? { status_code: 'ERROR' } : undefined; };

test('chave desligada: a falha fica como erro e nada é repetido', async t => {
  const f = await fixture(t, { respond: falhaNoProcessamento(99) });
  const { post } = await f.adapter.criarPost(postBody(connection.instagram_user_id), 'p1');
  assert.equal(post.status, 'failed'); assert.equal(contar(f, '/media_publish'), 0);
});

test('chave ligada: falha antes do envio volta para a fila em 10 min e depois publica uma única vez', async t => {
  const f = await fixture(t, { respond: falhaNoProcessamento(1) }); await ligar(f);
  const { post } = await f.adapter.criarPost(postBody(connection.instagram_user_id), 'p2');
  assert.equal(post.status, 'scheduled'); assert.match(post.platforms[0].errorMessage, /Tentativa 1 falhou.*Nova tentativa automática às \d\d:\d\d/);
  const st = await f.adapter.state(), salvo = st.posts[post._id];
  assert.equal(salvo.tentativas, 1); assert.equal(salvo.containerId, undefined); assert.equal(salvo.body.publishNow, false);
  await vencer(f, post._id);
  assert.equal((await f.adapter.processarPendentes()).post.status, 'published');
  assert.equal(contar(f, '/media'), 2); assert.equal(contar(f, '/media_publish'), 1);   // contêiner novo, um único envio
});

test('falha no envio final nunca é repetida, mesmo com a chave ligada (poderia duplicar o post)', async t => {
  const f = await fixture(t, { respond: (u) => u.pathname.endsWith('/media_publish') ? new Response(JSON.stringify({ error: { message: 'timeout' } }), { status: 500 }) : undefined });
  await ligar(f);
  const { post } = await f.adapter.criarPost(postBody(connection.instagram_user_id), 'p3');
  assert.equal(post.status, 'failed'); assert.equal(contar(f, '/media_publish'), 1);
  await assert.rejects(f.adapter.atualizarPost(post._id, { ...postBody(connection.instagram_user_id), publishNow: true }), /pode ter chegado/);
});

test('para depois de TENTATIVAS_MAX e avisa quantas foram', async t => {
  const f = await fixture(t, { respond: falhaNoProcessamento(99) }); await ligar(f);
  let { post } = await f.adapter.criarPost(postBody(connection.instagram_user_id), 'p4');
  for (let i = 1; i < TENTATIVAS_MAX; i++) { assert.equal(post.status, 'scheduled'); await vencer(f, post._id); post = (await f.adapter.processarPendentes()).post; }
  assert.equal(post.status, 'failed'); assert.match(post.platforms[0].errorMessage, new RegExp('depois de ' + TENTATIVAS_MAX + ' tentativas'));
  assert.equal(contar(f, '/media_publish'), 0);
});

test('post que já tinha falhado antes da chave ganha a nova tentativa ao ser conferido; Publicar agora manual também funciona', async t => {
  const f = await fixture(t, { respond: falhaNoProcessamento(1) });
  const { post } = await f.adapter.criarPost(postBody(connection.instagram_user_id), 'p5');
  assert.equal(post.status, 'failed');
  await ligar(f);
  assert.equal((await f.adapter.lerPost(post._id)).post.status, 'scheduled');
  const r = await f.adapter.atualizarPost(post._id, { ...postBody(connection.instagram_user_id), publishNow: true });
  assert.equal(r.post.status, 'published'); assert.equal(contar(f, '/media_publish'), 1);
});

test('embaralhado por conta: cada conta tem uma ordem própria e estável', () => {
  const posts = Array.from({ length: 12 }, (_, i) => ({ id: 'p' + i }));
  const a = embaralharPorConta(posts, 'int/c1|x').map(p => p.id), b = embaralharPorConta(posts, 'int/c2|x').map(p => p.id);
  assert.deepEqual(a, embaralharPorConta(posts, 'int/c1|x').map(p => p.id));   // mesma semente, mesma ordem
  assert.notDeepEqual(a, b); assert.deepEqual([...a].sort(), posts.map(p => p.id).sort());
});

test('forçar a campanha numa conta: liga a chave e publica de novo só os posts da campanha com erro', async () => {
  const { forcarFonteImportada } = await import('../lib/profile-import.mjs');
  let cfg = {}; const agendados = [];
  const e = { config: async () => cfg, gravarConfig: async (c) => { cfg = c; },
    itens: { listar: async () => [
      { id: 'a', status: 'erro', importacao: { fonte: 'campanha_x' } },
      { id: 'b', status: 'publicado', importacao: { fonte: 'campanha_x' } },
      { id: 'c', status: 'erro', importacao: { fonte: 'outra' } },
      { id: 'd', status: 'erro', importacao: { fonte: 'campanha_x' } }] },
    agendar: async (id, o) => { if (id === 'd') throw Object.assign(Error('Esta publicação pode ter chegado ao Instagram.'), { status: 409 }); agendados.push([id, o.agora]); } };
  const r = await forcarFonteImportada(e, { fonte: 'campanha_x', ligar: true, agora: true });
  assert.equal(cfg.forcarFalhas, true); assert.deepEqual(agendados, [['a', true]]);
  assert.equal(r.forcados, 1); assert.equal(r.erros.length, 1); assert.match(r.erros[0].erro, /pode ter chegado/);
});

test('vídeo preso no processamento da Meta por mais de 30 min vira nova tentativa (sem envio final, sem duplicar)', async t => {
  const f = await fixture(t, { processing: true }); await ligar(f);
  let agora = Date.now(); f.adapter.now = () => agora;
  const body = postBody(connection.instagram_user_id); body.mediaItems[0] = { type: 'video', url: 'https://cdn.test/reel.mp4' };
  const { post } = await f.adapter.criarPost(body, 'p6'); assert.equal(post.status, 'publishing');
  agora += 31 * 60000; const r = await f.adapter.lerPost(post._id);
  assert.equal(r.post.status, 'scheduled'); assert.match(r.post.platforms[0].errorMessage, /30 minutos/);
  assert.equal(contar(f, '/media_publish'), 0);
});

test('post que sumiu da fila: se o Instagram já mostra um post depois do horário, marca publicado e não duplica', async t => {
  const pad = n => String(n).padStart(2, '0'), local = ms => { const d = new Date(ms - 3 * 3600000); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); };
  const quandoMs = Date.now() - 30 * 60000, publicadoEm = new Date(quandoMs + 3 * 60000).toISOString();
  const f = await fixture(t, { respond: (u, init) => u.pathname.endsWith('/media') && (init.method || 'GET') === 'GET' ? { data: [{ id: 'm1', media_type: 'VIDEO', media_product_type: 'REELS', timestamp: publicadoEm, owner: { id: connection.instagram_user_id } }] } : undefined });
  await f.ctx.estudio.gravarConfig({ ...await f.ctx.estudio.config(), forcarFalhas: true, fuso: 'America/Sao_Paulo' });
  await f.ctx.estudio.itens.salvar({ id: 'item-sumiu', status: 'agendado', quando: local(quandoMs), midias: [], redes: { instagram: true }, legenda: {}, importacao: { chave: 'a'.repeat(64), fonte: 'campanha_x', origemId: 'o1' }, zernio: { postId: 'ig-nao-existe', linha: 'instagram' } });
  await f.ctx.estudio.sincronizar();
  assert.equal((await f.ctx.estudio.itens.ler('item-sumiu')).status, 'publicado');
  assert.equal(contar(f, '/media_publish'), 0);
});

test('post de campanha que ficou "apagado" (pronto com aviso) é recuperado pelo forçar, sem repetir o que já saiu', async () => {
  const { forcarFonteImportada } = await import('../lib/profile-import.mjs');
  const pad = n => String(n).padStart(2, '0'), local = ms => { const d = new Date(ms - 3 * 3600000); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); };
  const quando = local(Date.now() - 60 * 60000), feitos = [];
  const e = { config: async () => ({ fuso: 'America/Sao_Paulo' }), gravarConfig: async () => {},
    itens: { listar: async () => [
      { id: 'a', status: 'pronto', quando, erro: 'Esse post foi apagado no Instagram. Agende de novo se quiser.', importacao: { fonte: 'campanha_x' } },
      { id: 'b', status: 'pronto', quando, erro: null, importacao: { fonte: 'campanha_x' } },   // cancelado de propósito: não volta
      { id: 'c', status: 'pronto', quando, erro: 'Esse post foi apagado no Instagram.', importacao: { fonte: 'campanha_x' } }] },
    republicarPerdido: async (id) => { feitos.push(id); return { jaSaiu: id === 'c' }; }, agendar: async () => { throw Error('não deveria'); } };
  const r = await forcarFonteImportada(e, { fonte: 'campanha_x', agora: true });
  assert.deepEqual(feitos, ['a', 'c']); assert.equal(r.perdidos, 2); assert.equal(r.forcados, 1); assert.equal(r.jaSaiu, 1); assert.equal(r.atrasados, 0);
});

test('com a chave ligada, a sincronização do cron recupera sozinha o post de campanha que ficou "apagado"', async t => {
  const pad = n => String(n).padStart(2, '0'), local = ms => { const d = new Date(ms - 3 * 3600000); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); };
  const f = await fixture(t, {});
  await f.ctx.estudio.gravarConfig({ ...await f.ctx.estudio.config(), forcarFalhas: true, fuso: 'America/Sao_Paulo' });
  await f.ctx.estudio.itens.salvar({ id: 'item-perdido', status: 'pronto', quando: local(Date.now() - 40 * 60000), erro: 'Esse post foi apagado no Instagram. Agende de novo se quiser.', midias: [{ url: 'https://cdn.test/a.jpg', tipo: 'imagem' }], redes: { instagram: true }, legenda: { instagram: 'oi' }, importacao: { chave: 'b'.repeat(64), fonte: 'campanha_x', origemId: 'o2' }, zernio: null });
  await f.ctx.estudio.sincronizar();
  assert.notEqual((await f.ctx.estudio.itens.ler('item-perdido')).status, 'pronto');
});

test('índice da agenda: post de campanha perdido faz o cron abrir a conta 11 min depois do horário (sem esperar o próximo post)', async () => {
  const { linhaAgenda } = await import('../lib/contexto-agenda.mjs');
  const pad = n => String(n).padStart(2, '0'), local = ms => { const d = new Date(ms - 3 * 3600000); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); };
  const quandoMs = Math.floor((Date.now() - 60 * 60000) / 60000) * 60000;
  const estado = (ligado) => ({ config: { forcarFalhas: ligado, fuso: 'America/Sao_Paulo', officialState: { posts: { p: { status: 'scheduled', body: { scheduledFor: local(Date.now() + 12 * 3600000), timezone: 'America/Sao_Paulo' } } } } },
    itens: [{ id: 'a', status: 'pronto', quando: local(quandoMs), erro: 'Esse post foi apagado no Instagram.', importacao: { fonte: 'campanha_x' } }] });
  assert.equal(linhaAgenda({ officialConnectionId: 'c' }, estado(true)).proximo_oficial, new Date(quandoMs + 11 * 60000).toISOString());
  assert.ok(Date.parse(linhaAgenda({ officialConnectionId: 'c' }, estado(false)).proximo_oficial) > Date.now());   // chave desligada: nada muda
});
