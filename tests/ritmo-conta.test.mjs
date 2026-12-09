import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliarRitmo, diaNaZona, limiteDeAquecimento, proximaMeiaNoite, DIA, INTERVALO_MIN } from '../lib/ritmo-conta.mjs';
import { fixture, connection, postBody } from './helpers/instagram-provider-fixture.mjs';

const AGORA = Date.parse('2026-12-08T18:00:00-03:00');

test('curva de aquecimento sobe até o sétimo dia e depois solta', () => {
  assert.equal(limiteDeAquecimento(0), 1);
  assert.equal(limiteDeAquecimento(0.9), 1);
  assert.equal(limiteDeAquecimento(1.5), 2);
  assert.equal(limiteDeAquecimento(2.9), 2);
  assert.equal(limiteDeAquecimento(3.5), 3);
  assert.equal(limiteDeAquecimento(4.9), 3);
  assert.equal(limiteDeAquecimento(6.5), 4);
  assert.equal(limiteDeAquecimento(7), null);
  assert.equal(limiteDeAquecimento(30), null);
});

test('conta de um dia publica uma vez e para até a meia-noite local', () => {
  const r = avaliarRitmo({ idadeMs: DIA * 0.5, publicadosHoje: 1, agora: AGORA, fuso: 'America/Sao_Paulo' });
  assert.equal(r.pode, false);
  assert.match(r.motivo, /aquecimento: 1 de 1/);
  assert.ok(r.adiarAte > AGORA, 'precisa esperar');
  assert.ok(r.adiarAte <= AGORA + DIA + 2 * 3600000, 'volta no dia seguinte');
});

test('conta de dois dias aceita duas publicações por dia', () => {
  assert.equal(avaliarRitmo({ idadeMs: DIA * 2, publicadosHoje: 1, agora: AGORA, fuso: 'America/Sao_Paulo' }).pode, true);
  assert.equal(avaliarRitmo({ idadeMs: DIA * 2, publicadosHoje: 2, agora: AGORA, fuso: 'America/Sao_Paulo' }).pode, false);
});

test('conta veterana não tem teto de aquecimento', () => {
  assert.equal(avaliarRitmo({ idadeMs: DIA * 40, publicadosHoje: 9, agora: AGORA, fuso: 'America/Sao_Paulo' }).pode, true);
});

test('duas publicações seguidas esperam o intervalo mínimo', () => {
  const r = avaliarRitmo({ idadeMs: DIA * 2, publicadosHoje: 1, ultimoEm: AGORA - 30 * 60000, agora: AGORA, fuso: 'America/Sao_Paulo' });
  assert.equal(r.pode, false);
  assert.match(r.motivo, /intervalo/);
  assert.equal(r.adiarAte, AGORA - 30 * 60000 + INTERVALO_MIN);
  assert.equal(avaliarRitmo({ idadeMs: DIA * 40, publicadosHoje: 5, ultimoEm: AGORA - 30 * 60000, agora: AGORA, fuso: 'America/Sao_Paulo' }).pode, true);
});

test('liberação manual troca o teto do dia sem furar a pausa por restrição', () => {
  const r = avaliarRitmo({ idadeMs: 0, publicadosHoje: 4, agora: AGORA, fuso: 'America/Sao_Paulo', limiteForcado: 5 });
  assert.equal(r.pode, true);
  assert.equal(r.limite, 5);
  assert.equal(avaliarRitmo({ idadeMs: 0, publicadosHoje: 5, agora: AGORA, fuso: 'America/Sao_Paulo', limiteForcado: 5 }).pode, false);
  const restrita = avaliarRitmo({ idadeMs: 0, publicadosHoje: 0, restritaEm: AGORA - 3600000, agora: AGORA, fuso: 'America/Sao_Paulo', limiteForcado: 5 });
  assert.equal(restrita.pode, false);
});

test('ordem datada do dono ignora recusa anterior e volta a travar em recusa nova', () => {
  const pedido = AGORA - 60000;
  const antes = avaliarRitmo({ idadeMs: 0, publicadosHoje: 0, restritaEm: AGORA - 20 * 60000, agora: AGORA, fuso: 'America/Sao_Paulo', limiteForcado: 5, ignorarRestricaoAte: pedido });
  assert.equal(antes.pode, true);
  assert.equal(antes.limite, 5);
  const depois = avaliarRitmo({ idadeMs: 0, publicadosHoje: 0, restritaEm: AGORA + 60000, agora: AGORA + 120000, fuso: 'America/Sao_Paulo', limiteForcado: 5, ignorarRestricaoAte: pedido });
  assert.equal(depois.pode, false);
  assert.match(depois.motivo, /recusa da Meta/);
});

test('recusa por restrição trava a conta por 12 horas, qualquer idade', () => {
  const r = avaliarRitmo({ idadeMs: DIA * 90, publicadosHoje: 0, restritaEm: AGORA - 2 * 3600000, agora: AGORA, fuso: 'America/Sao_Paulo' });
  assert.equal(r.pode, false);
  assert.match(r.motivo, /recusa da Meta/);
  assert.equal(r.adiarAte, AGORA - 2 * 3600000 + 12 * 3600000);
  assert.equal(avaliarRitmo({ idadeMs: DIA * 90, publicadosHoje: 0, restritaEm: AGORA - 13 * 3600000, agora: AGORA, fuso: 'America/Sao_Paulo' }).pode, true);
});

test('dia e meia-noite seguem o fuso da conta', () => {
  const ms = Date.parse('2026-12-09T02:00:00Z'); // 23h de 08/12 em São Paulo
  assert.equal(diaNaZona(ms, 'America/Sao_Paulo'), '2026-12-08');
  assert.equal(diaNaZona(ms, 'UTC'), '2026-12-09');
  const meiaNoite = proximaMeiaNoite(ms, 'America/Sao_Paulo');
  assert.ok(meiaNoite > ms);
  assert.ok(meiaNoite - ms < 2 * 3600000);
  assert.equal(diaNaZona(meiaNoite + 60000, 'America/Sao_Paulo'), '2026-12-09');
});

const corpo = (n, extra = {}) => ({ ...postBody(connection.instagram_user_id), publishNow: false, scheduledFor: '2020-01-01T00:00:00', content: 'Legenda ' + n, ...extra });

test('provedor: conta nova publica a primeira e adia a segunda em vez de insistir', async t => {
  const f = await fixture(t);
  await f.adapter.criarPost(corpo(1), 'ritmo-1');
  await f.adapter.criarPost(corpo(2), 'ritmo-2');
  const primeira = await f.adapter.processarPendentes();
  assert.equal(primeira.post.status, 'published');
  const segunda = await f.adapter.processarPendentes();
  assert.equal(segunda.idle, true);
  assert.match(segunda.ritmo, /aquecimento/);
  assert.equal(f.requests.filter(r => r.url.pathname.endsWith('/media') && r.method === 'POST').length, 1);
  const guardado = (await f.adapter.state()).posts;
  const adiado = Object.values(guardado).find(p => p.status === 'scheduled');
  assert.ok(adiado.lockUntil > Date.now(), 'o adiado volta sozinho depois');
});

test('provedor: recusa por restrição pausa a conta e o próximo post não é tentado', async t => {
  const f = await fixture(t, {
    respond: (u) => u.pathname.endsWith('/media') && !u.searchParams.has('fields')
      ? new Response(JSON.stringify({ error: { message: 'spam', error_user_msg: 'The Instagram account is restricted.', code: 10 } }), { status: 400 })
      : undefined,
  });
  await f.adapter.criarPost(corpo(1), 'restrita-1');
  const falhou = await f.adapter.processarPendentes();
  assert.equal(falhou.post.status, 'failed');
  assert.match(falhou.post.platforms[0].errorMessage, /restringiu esta conta/);
  await f.adapter.criarPost(corpo(2, { content: 'Outra legenda' }), 'restrita-2');
  const depois = await f.adapter.processarPendentes();
  assert.equal(depois.idle, true);
  assert.match(depois.ritmo, /recusa da Meta/);
});
