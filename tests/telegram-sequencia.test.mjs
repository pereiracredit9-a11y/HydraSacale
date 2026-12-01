import test from 'node:test';
import assert from 'node:assert/strict';
import { montarSequencia, funilDoFluxo, PADRAO } from '../public/js/telegram-sequencia.mjs';
import { normalizarGrafoConfig } from '../lib/telegram-grafo.mjs';

const no = (id, tipo, extra = {}) => ({ id, tipo, x: 0, y: 0, ...extra });
const base = () => ({ versao: 3, grafo: { inicio: 'inicio', nos: [
  no('inicio', 'inicio'),
  no('foto', 'midia', { texto: 'oi', midia: { tipo: 'foto', url: 'https://a.test/1.jpg', fileId: '', nome: 'capa' } }),
  no('pix', 'pix', { nome: 'VIP', centavos: 2000, dias: 30, naoPagoSeg: 0 }),
  no('fim', 'entrega', { texto: '', botao: 'Entrar' }),
], arestas: [{ de: 'inicio', para: 'foto', porta: '' }, { de: 'foto', para: 'pix', porta: '' }, { de: 'pix', para: 'fim', porta: 'pago' }] } });
const alvo = (c, de, porta) => { const a = c.grafo.arestas.find((a) => a.de === de && a.porta === porta); return a && c.grafo.nos.find((n) => n.id === a.para); };
// Anda pelo caminho "não pagou" somando as esperas até cada oferta.
function ofertas(c, de) {
  const lista = []; let n = c.grafo.nos.find((x) => x.id === de), horas = 0;
  while (n) {
    if (n.tipo === 'pix') { horas += n.naoPagoSeg / 3600; n = alvo(c, n.id, 'naopago'); if (!n) break; while (n && n.tipo !== 'pix') n = alvo(c, n.id, ''); if (n) lista.push({ horas, n }); }
  }
  return lista;
}

test('recuperação: ofertas em 1, 5, 10 e 24 h, com desconto, reaproveitando a mídia e entregando o mesmo acesso', () => {
  const original = base(), c = montarSequencia(original, { tipo: 'recuperacao', passos: PADRAO.recuperacao });
  const l = ofertas(c, 'pix');
  assert.deepEqual(l.map((o) => o.horas), [1, 5, 10, 24]);
  assert.deepEqual(l.map((o) => o.n.centavos), [2000, 1800, 1700, 1500]);
  for (const o of l) { assert.equal(alvo(c, o.n.id, 'pago').id, 'fim'); assert.equal(o.n.dias, 30); }
  const midias = c.grafo.nos.filter((n) => n.tipo === 'midia' && n.id !== 'foto');
  assert.equal(midias.length, 4);
  assert.ok(midias.every((m) => m.midia.url === 'https://a.test/1.jpg' && m.texto && m.texto !== 'oi'));
  assert.equal(original.grafo.nos.length, 4, 'não altera o fluxo recebido');
  assert.equal(normalizarGrafoConfig(c).grafo.nos.length, c.grafo.nos.length);
});

test('upsell: começa depois da entrega, preserva o plano e segue tanto se pagar quanto se não pagar', () => {
  const c = montarSequencia(base(), { tipo: 'upsell', passos: [{ horas: 1, centavos: 900, texto: 'a' }, { horas: 5, centavos: 700, texto: 'b' }] });
  const pausa = alvo(c, 'fim', '');
  assert.equal(pausa.tipo, 'pausa'); assert.equal(pausa.segundos, 3600);
  const [um, dois] = c.grafo.nos.filter((n) => n.tipo === 'pix' && n.preservarPlano);
  assert.equal(um.centavos, 900); assert.equal(um.naoPagoSeg, 4 * 3600);
  assert.equal(alvo(c, um.id, 'naopago').tipo, 'midia');
  const obrigado = alvo(c, um.id, 'pago'); assert.equal(obrigado.tipo, 'mensagem');
  const espera = alvo(c, obrigado.id, ''); assert.equal(espera.segundos, 4 * 3600);
  assert.equal(alvo(c, espera.id, '').id, alvo(c, um.id, 'naopago').id);
  assert.equal(alvo(c, dois.id, 'naopago'), undefined);
});

test('sem mídia usa mensagem; recusa fluxo sem Pix, horários fora de ordem e sequência repetida', () => {
  const sem = base(); sem.grafo.nos[1] = no('foto', 'mensagem', { texto: 'oi' });
  const c = montarSequencia(sem, { tipo: 'recuperacao', passos: [{ horas: 2, desconto: 0, texto: 'volta' }] });
  assert.ok(c.grafo.nos.some((n) => n.tipo === 'mensagem' && n.texto === 'volta'));
  assert.throws(() => montarSequencia(c, { tipo: 'recuperacao', passos: PADRAO.recuperacao }), /já tem/);
  assert.throws(() => montarSequencia(base(), { tipo: 'recuperacao', passos: [{ horas: 5, texto: 'a' }, { horas: 1, texto: 'b' }] }), /ordem/);
  assert.throws(() => montarSequencia({ versao: 3, grafo: { inicio: 'inicio', nos: [no('inicio', 'inicio')], arestas: [] } }, { tipo: 'recuperacao', passos: PADRAO.recuperacao }), /Pix/);
});

test('funil conta quem chegou e quem parou em cada bloco', () => {
  const lead = (id, comprou = false) => ({ etapaDetalhe: { id }, comprou });
  const f = funilDoFluxo(base(), [lead('inicio'), lead('foto'), lead('pix'), lead('pix'), lead('fim', true)]);
  assert.deepEqual(f.map((e) => [e.id, e.chegaram, e.parados]), [['inicio', 5, 1], ['foto', 4, 1], ['pix', 3, 2], ['fim', 1, 0]]);
  assert.equal(f[2].percentual, 60);
});

test('o caminho antigo de quem não pagou continua depois da última oferta', () => {
  const f = base(); f.grafo.nos.push(no('antigo', 'mensagem', { texto: 'ajuda?' })); f.grafo.arestas.push({ de: 'pix', para: 'antigo', porta: 'naopago' });
  const c = montarSequencia(f, { tipo: 'recuperacao', passos: [{ horas: 1, texto: 'a' }] });
  const ultima = c.grafo.nos.find((n) => n.id === 'rec_p0');
  assert.equal(alvo(c, 'rec_p0', 'naopago').id, 'antigo'); assert.equal(ultima.naoPagoSeg, 86400);
});
