import test from 'node:test';
import assert from 'node:assert/strict';
import { intervalo, dashboardConta } from '../lib/dashboard.mjs';
import { somarDashboard } from '../public/js/dashboard.mjs';

const agora = new Date('2026-12-01T15:00:00Z'); // 12:00 em São Paulo
const FUSO = 'America/Sao_Paulo';

test('períodos prontos e datas escolhidas, no fuso do perfil', () => {
  assert.deepEqual(intervalo({ periodo: '24h' }, FUSO, agora), { de: '2026-11-30', ate: '2026-12-01', desdeMs: agora.getTime() - 86400000 });
  assert.deepEqual(intervalo({ periodo: 'ontem' }, FUSO, agora), { de: '2026-11-30', ate: '2026-11-30' });
  assert.deepEqual(intervalo({ periodo: '7d' }, FUSO, agora), { de: '2026-11-25', ate: '2026-12-01' });
  assert.deepEqual(intervalo({ periodo: 'datas', de: '2026-11-01', ate: '2026-11-10' }, FUSO, agora), { de: '2026-11-01', ate: '2026-11-10' });
  for (const ruim of [{ de: '2026-11-10', ate: '2026-11-01' }, { de: '2026-12-02', ate: '2026-12-03' }, { de: '2026-01-01', ate: '2026-11-30' }, { de: 'x', ate: 'y' }]) assert.throws(() => intervalo({ periodo: 'datas', ...ruim }, FUSO, agora), /data|período/i);
});

const post = (id, quando, views) => ({ _id: id, content: 'Post ' + id, publishedAt: quando, status: 'published', analytics: { views, likes: 2, comments: 1 } });
const manager = (cli) => ({
  listar: async () => [{ id: 'i1', nome: 'Z', contas: [{ id: 'c1', rede: 'instagram', usuario: 'carol', ativa: true }] }],
  contexto: async () => ({ estudio: { config: async () => ({ fuso: FUSO, chave: 'k' }), cliente: () => cli } }),
});

test('conta só o que foi publicado no intervalo e recusa conta de outra pessoa', async () => {
  const cli = { numeros: async () => ({ posts: [post('hoje', '2026-12-01T13:00:00Z', 100), post('ontem', '2026-12-01T01:00:00Z', 40), post('velho', '2026-11-20T12:00:00Z', 999)] }), seguidores: async () => ({ currentFollowers: 321 }) };
  const r = await dashboardConta(manager(cli), 'u', null, { integracao: 'i1', conta: 'c1', periodo: 'ontem' }, agora);
  assert.deepEqual(r.posts.map((p) => p.id), ['ontem']); // 01:00Z ainda é dia 30 em São Paulo
  assert.equal(r.totais.views, 40); assert.equal(r.seguidores, 321); assert.equal(r.erro, null);
  await assert.rejects(dashboardConta(manager(cli), 'u', null, { integracao: 'i1', conta: 'outra', periodo: '7d' }, agora), /não pertence/);
});

test('falha do provedor vira aviso na conta, sem derrubar a tela', async () => {
  const cli = { numeros: async () => { throw Error('sem acesso'); }, seguidores: async () => null };
  const r = await dashboardConta(manager(cli), 'u', null, { integracao: 'i1', conta: 'c1', periodo: '7d' }, agora);
  assert.equal(r.erro, 'sem acesso'); assert.equal(r.totais.views, null);
});

test('a tela soma as contas sem contar como zero o que falhou', () => {
  const s = somarDashboard([{ totais: { posts: 2, views: 50, curtidas: 3, comentarios: 1 }, seguidores: 10, posts: [{ dia: '2026-11-30', views: 50 }] }, { erro: 'x', totais: { posts: null, views: null, curtidas: null, comentarios: null }, seguidores: null, posts: [] }]);
  assert.equal(s.views, 50); assert.equal(s.posts, 2); assert.equal(s.seguidores, 10); assert.equal(s.comErro, 1); assert.deepEqual(s.dias, [['2026-11-30', 50]]);
});
