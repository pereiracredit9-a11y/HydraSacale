import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.window = { addEventListener() {}, postMessage() {}, removeEventListener() {} };
const m = await import('../public/js/prospeccao.mjs');

test('mensagem personalizada com nome e variações', () => {
  const t = m.montarMensagem('[Oi|Olá] {nome}, vi {usuario}', { nome: 'maria silva', username: 'mari' }, () => 0);
  assert.equal(t, 'Oi Maria, vi @mari');
  assert.equal(m.montarMensagem('Oi {nome}!', { nome: '', username: 'joao_123' }), 'Oi Joao!');
});
test('limites por hora/dia e janela', () => {
  const agora = new Date(2026, 0, 5, 12, 0).getTime();
  const base = { ...m.PADRAO, fila: [{ pk: '1', username: 'a', estado: 'pendente' }], enviados: {}, blacklist: [] };
  assert.equal(m.decidir(base, agora).acao, 'enviar');
  assert.equal(m.decidir({ ...base, janelaIni: 13, janelaFim: 20 }, agora).acao, 'esperar');
  const cheio = { ...base, porHora: 2, enviados: { x: agora - 1000, y: agora - 2000 } };
  assert.match(m.decidir(cheio, agora).motivo, /hora/);
});
test('dedupe e blacklist ao juntar alvos', () => {
  const cfg = { fila: [{ pk: '1' }], enviados: { 2: 1 }, blacklist: ['ruim'] };
  const n = m.juntarAlvos(cfg, [{ pk: '1', username: 'a', origens: [] }, { pk: '2', username: 'b', origens: [] }, { pk: '3', username: 'ruim', origens: [] }, { pk: '4', username: 'ok', origens: [] }]);
  assert.equal(n, 1);
  assert.equal(cfg.fila.at(-1).pk, '4');
});
test('atraso respeita mínimo', () => {
  assert.ok(m.atraso({ atrasoMin: 90, atrasoMax: 240, pausaACada: 8 }, () => 0, 1) >= 90000);
});