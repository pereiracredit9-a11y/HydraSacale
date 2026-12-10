import test from 'node:test';
import assert from 'node:assert/strict';
import {criarRascunhoImportado} from '../lib/profile-import.mjs';
import {
  novoLote,
  loteDe,
  contasInstagram,
  contasDoLote,
  trialDaConta,
  quantosTeste,
  legendaDoLote,
  quandoDoLote,
  vReelsMassa,
} from '../public/js/reels-massa.mjs';

const contas = [
  {id: 'i1', nome: 'Principal', contas: [{id: 'c1', rede: 'instagram', usuario: 'ana', ativa: true}, {id: 'c2', rede: 'tiktok', usuario: 'ana.tt', ativa: true}]},
  {id: 'i2', nome: 'Secundária', contas: [{id: 'c3', rede: 'instagram', usuario: 'bia', ativa: true}, {id: 'c4', rede: 'instagram', usuario: 'caio', ativa: false}]},
];
const estado = (extra = {}) => ({loginUsuario: {id: 'u1'}, integracoes: contas, ...extra});

test('o postador lista só contas de Instagram ativas e mantém a chave de contexto', () => {
  const lista = contasInstagram(estado());
  assert.deepEqual(lista.map((c) => `${c.integracao}/${c.conta}`), ['i1/c1', 'i2/c3']);
  const l = {...novoLote(), selecionadas: ['i1/c1', 'i2/c3', 'i2/c4']};
  assert.deepEqual(contasDoLote(l, estado()).map((c) => c.usuario), ['ana', 'bia']);
});

test('normal, teste e alternar distribuem Reels de teste pelas contas', () => {
  assert.deepEqual([0, 1, 2, 3].map((i) => trialDaConta('normal', i)), [false, false, false, false]);
  assert.deepEqual([0, 1, 2, 3].map((i) => trialDaConta('teste', i)), [true, true, true, true]);
  assert.deepEqual([0, 1, 2, 3].map((i) => trialDaConta('alternar', i)), [true, false, true, false]);
  assert.equal(quantosTeste('alternar', 5), 3);
  assert.equal(quantosTeste('alternar', 0), 0);
});

test('a legenda do lote junta hashtags e não repete o mesmo texto entre contas', () => {
  const l = {...novoLote(), legenda: 'Olha esse vídeo {hoje|agora}', hashtags: '#viral', variar: true};
  const a = legendaDoLote(l, 0, 'ana');
  const b = legendaDoLote(l, 1, 'bia');
  assert.match(a, /#viral/);
  assert.match(a, /Olha esse vídeo (hoje|agora)/);
  assert.notEqual(a, b);
  assert.match(a, /#viral$/);
  const fixo = legendaDoLote({...l, variar: false}, 3, 'caio');
  assert.equal(fixo, 'Olha esse vídeo {hoje|agora}\n\n#viral');
});

test('agendar o lote soma o intervalo de cada conta ao primeiro horário', () => {
  assert.equal(quandoDoLote('2030-05-01T10:00', 0, 120), '2030-05-01T10:00');
  assert.equal(quandoDoLote('2030-05-01T10:00', 1, 120), '2030-05-01T10:02');
  assert.equal(quandoDoLote('2030-05-01T23:59', 2, 60), '2030-05-02T00:01');
  assert.equal(quandoDoLote('', 1, 60), '');
});

test('a tela traz mídia, formato, teste/normal, contas e resumo do lote', () => {
  const S = estado({reelsMassa: {chave: 'u1', ...novoLote(), selecionadas: ['i1/c1']}});
  const html = vReelsMassa(S);
  for (const marca of ['data-reels-massa', 'data-rem="publicar"', 'data-rem="formato"', 'data-rem="teste"', 'data-rem="intervalo"', 'data-rem-conta', 'rem-lateral', 'Reels em massa']) {
    assert.ok(html.includes(marca), marca);
  }
  assert.match(html, /@ana/);
  assert.match(html, /@bia/);
  assert.doesNotMatch(html, /@caio/);
  assert.match(html, /120s · recomendado/);
  assert.match(html, /Reels de teste<\/dt><dd>0</);
});

test('no formato Story + link a tela aponta para a figurinha personalizada', () => {
  const S = estado({reelsMassa: {chave: 'u1', ...novoLote(), formato: 'story', selecionadas: []}});
  const html = vReelsMassa(S);
  assert.match(html, /figurinha de verdade/);
  assert.match(html, /href="#storylink"/);
  assert.match(html, /Abrir Story com link/);
});

test('o rascunho importado guarda o Reel de teste e recusa configuração inválida', async () => {
  const itens = [];
  const e = {itens: {listar: async () => itens, criar: async ({titulo}) => ({id: 'i' + (itens.length + 1), titulo, midias: []}), salvar: async (it) => {const k = itens.findIndex((x) => x.id === it.id); if (k < 0) itens.push(it); else itens[k] = it; return it;}}};
  const base = {fonte: 'reels-massa', origemId: 'video-1', tipo: 'reels', legenda: 'L', quantidade: 1};
  await criarRascunhoImportado(e, {...base, instagram: {trial: true, graduationStrategy: 'SS_PERFORMANCE'}});
  assert.deepEqual(itens[0].instagram, {trial: true, graduationStrategy: 'SS_PERFORMANCE'});
  await criarRascunhoImportado(e, {...base, origemId: 'video-2', instagram: {trial: false, graduationStrategy: 'MANUAL'}});
  assert.equal(itens[1].instagram, undefined);
  await assert.rejects(() => criarRascunhoImportado(e, {...base, origemId: 'video-3', tipo: 'story', instagram: {trial: true}}), /fora dos Stories/);
  await assert.rejects(() => criarRascunhoImportado(e, {...base, origemId: 'video-4', tipo: 'foto', instagram: {trial: true}}), /somente um vídeo/);
});

test('o estado do postador nasce limpo e por usuário', () => {
  const S = {};
  const l = loteDe(S);
  assert.equal(l.formato, 'reels');
  assert.equal(l.teste, 'normal');
  assert.equal(l.intervalo, 120);
  l.legenda = 'rascunho';
  assert.equal(loteDe(S).legenda, 'rascunho');
  const outro = loteDe({loginUsuario: {id: 'u2'}});
  assert.equal(outro.legenda, '');
});
