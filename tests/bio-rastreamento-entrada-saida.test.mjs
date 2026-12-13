// Entrada e saída: a origem da visita e a seção onde a pessoa parou, sem inventar número.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resumoEntradaSaida, agregarEventos, lerAlvoSecao} from '../lib/bio-painel-agregado.mjs';

const ev = (visitante, tipo, alvo, extra = {}) => ({
  id: visitante + tipo + alvo,
  pagina_id: 'p1',
  visitante,
  tipo,
  alvo,
  tela: 'mobile',
  x: 0, y: 0, x2: 0, y2: 0,
  profundidade: 0,
  criado_em: new Date(Date.now() - 60000).toISOString(),
  ...extra
});

test('a entrada guarda a origem e a saída guarda a seção e o último alvo', () => {
  assert.deepEqual(lerAlvoSecao('secao-ofertas-origem-utm-instagram'), {secao: 'ofertas', origem: 'utm-instagram', ultimo: null});
  assert.deepEqual(lerAlvoSecao('secao-planos-ultimo-botao-plano-mensal'), {secao: 'planos', origem: null, ultimo: 'botao-plano-mensal'});
  assert.equal(lerAlvoSecao('pagina'), null);
});

test('resumo por pessoa: origem, seção, tempo, profundidade e taxa', () => {
  const eventos = [
    ev('a', 'entrada', 'secao-topo-origem-utm-instagram', {profundidade: 0}),
    ev('a', 'saida', 'secao-planos-ultimo-botao-mensal', {x2: 1.5, profundidade: 70}),
    ev('a', 'saida', 'secao-planos-ultimo-botao-anual', {x2: 2.5, profundidade: 90}),
    ev('b', 'entrada', 'secao-topo-origem-direto'),
    ev('b', 'saida', 'secao-ofertas-ultimo-oferta-saida', {x2: 0.5, profundidade: 40}),
    ev('c', 'entrada', 'secao-topo-origem-utm-instagram')
  ];
  const r = resumoEntradaSaida(eventos);
  assert.deepEqual(r.entradasPorOrigem, {'utm-instagram': 2, direto: 1});
  assert.deepEqual(r.saidasPorSecao, {planos: 1, ofertas: 1});
  assert.equal(r.tempoMedio, 90, '2,5 min (150 s) e 0,5 min (30 s) dão média de 90 s');
  assert.equal(r.profundidadeSaidaMedia, 65);
  assert.equal(r.taxaDeSaida, 0.667, 'duas saídas para três entradas');
  assert.equal(r.ultimoAlvoPorPessoa.a, 'botao-anual');
  assert.equal(r.ultimoAlvoPorPessoa.b, 'oferta-saida');
});

test('sem entrada nem saída o resumo fica vazio, não estimado', () => {
  const r = resumoEntradaSaida([ev('x', 'clique', 'botao-plano')]);
  assert.deepEqual(r.entradasPorOrigem, {});
  assert.deepEqual(r.saidasPorSecao, {});
  assert.equal(r.tempoMedio, 0);
  assert.equal(r.taxaDeSaida, null);
});

test('o agregador do painel entrega o bloco de entrada e saída junto dos números antigos', () => {
  const eventos = [
    ev('a', 'entrada', 'secao-topo-origem-utm-instagram'),
    ev('a', 'saida', 'secao-planos-ultimo-botao-mensal', {x2: 2, profundidade: 80}),
    ev('a', 'checkout', 'botao-mensal')
  ];
  const a = agregarEventos(eventos);
  assert.equal(a.visitantes, 1);
  assert.equal(a.planos, 1);
  assert.deepEqual(a.entradasPorOrigem, {'utm-instagram': 1});
  assert.deepEqual(a.saidasPorSecao, {planos: 1});
  assert.equal(a.tempoMedio, 120);
  assert.equal(a.profundidadeSaidaMedia, 80);
  assert.equal(a.taxaDeSaida, 1);
});
