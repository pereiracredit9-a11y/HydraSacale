import test from 'node:test';
import assert from 'node:assert/strict';

import {
  resolverSpintax,
  sementeDaConta,
  normalizarLegenda,
  corrigirHashtags,
  diversificarLegenda,
  LEGENDA_MAX,
  HASHTAGS_MAX,
} from '../lib/spintax.mjs';

test('constantes da legenda', () => {
  assert.equal(LEGENDA_MAX, 2200);
  assert.equal(HASHTAGS_MAX, 30);
});

test('spintax com semente fixa devolve sempre o mesmo valor', () => {
  const entrada = '{um|dois|tres|quatro|cinco|seis}';
  const primeira = resolverSpintax(entrada, { seed: 42 });
  for (let i = 0; i < 20; i++) {
    assert.equal(resolverSpintax(entrada, { seed: 42 }), primeira);
  }
  assert.match(primeira, /^(um|dois|tres|quatro|cinco|seis)$/);

  // sementes diferentes devem conseguir produzir resultados diferentes
  const porSemente = new Set(Array.from({ length: 60 }, (_, i) => resolverSpintax(entrada, { seed: i })));
  assert.ok(porSemente.size > 1, 'sementes diferentes precisam variar a escolha');
});

test('spintax sem semente usa aleatório e pode variar', () => {
  const vistos = new Set(Array.from({ length: 200 }, () => resolverSpintax('{a|b|c|d|e|f}')));
  assert.ok(vistos.size > 1, 'sem seed a saída precisa poder variar');
  for (const valor of vistos) assert.match(valor, /^[a-f]$/);
});

test('placeholder {link} não é tratado como spintax', () => {
  const saida = resolverSpintax('{link} chama no direct {a|b}', { seed: 3 });
  assert.ok(saida.startsWith('{link} chama no direct '));
  assert.match(saida.slice('{link} chama no direct '.length), /^(a|b)$/);
});

test('marcadores de bloco --- e === permanecem', () => {
  const saida = resolverSpintax('---\n{a|b}\n===\n', { seed: 8 });
  assert.ok(saida.includes('---'));
  assert.ok(saida.includes('==='));
  assert.match(saida, /^---\n[ab]\n===\n$/);
});

test('aninhamento simples {a|{b|c}} resolve por completo', () => {
  for (let seed = 0; seed < 50; seed++) {
    const saida = resolverSpintax('{a|{b|c}}', { seed });
    assert.ok(['a', 'b', 'c'].includes(saida), `saída inesperada: ${saida}`);
    assert.ok(!saida.includes('{') && !saida.includes('}'));
  }
});

test('entrada patológica não entra em loop infinito', () => {
  const fundo = '{a|'.repeat(60) + 'x' + '}'.repeat(60);
  const primeira = resolverSpintax(fundo, { seed: 7 });
  assert.equal(typeof primeira, 'string');
  assert.ok(primeira.length > 0);
  assert.equal(resolverSpintax(fundo, { seed: 7 }), primeira);

  const soAbre = '{a|'.repeat(60) + 'fim';
  const semChaves = resolverSpintax(soAbre, { seed: 7 });
  assert.ok(!semChaves.includes('{') && !semChaves.includes('}'));
});

test('chaves órfãs são removidas e pares válidos ficam', () => {
  assert.equal(resolverSpintax('oi {a|b', { seed: 1 }), 'oi a|b');
  assert.equal(resolverSpintax('fim }', { seed: 1 }), 'fim ');
  assert.equal(resolverSpintax('{link} solto }', { seed: 1 }), '{link} solto ');
});

test('normalização de espaços preserva parágrafos', () => {
  assert.equal(
    normalizarLegenda('  olá   mundo \n\n\n  outra   linha  '),
    'olá mundo\n\noutra linha',
  );
  assert.equal(normalizarLegenda('a\t\tb\r\nc'), 'a b\nc');
});

test('truncamento em 2200 não corta palavra quando dá', () => {
  const longa = 'palavra '.repeat(500);
  const saida = normalizarLegenda(longa);
  assert.ok(saida.length <= LEGENDA_MAX, `tamanho ${saida.length}`);
  assert.ok(saida.endsWith('palavra'), 'não deve cortar no meio da palavra');
  assert.ok(saida.split(' ').every((p) => p === 'palavra'));

  const token = normalizarLegenda('x'.repeat(3000));
  assert.equal(token.length, LEGENDA_MAX);
});

test('correções de hashtag', () => {
  assert.equal(corrigirHashtags('##tag'), '#tag');
  assert.equal(corrigirHashtags('# tag'), '#tag');
  assert.equal(corrigirHashtags('#a#b'), '#a #b');
  assert.equal(corrigirHashtags('#a#b#c'), '#a #b #c');
  assert.equal(corrigirHashtags('#Tag'), '#Tag', 'caixa é preservada');
  assert.equal(corrigirHashtags('texto ##TAG e # outra'), 'texto #TAG e #outra');
  assert.equal(corrigirHashtags('veja https://x.com/a#b'), 'veja https://x.com/a#b');
});

test('limite de 30 hashtags remove as excedentes do fim', () => {
  const muitas = Array.from({ length: 35 }, (_, i) => `#t${i}`).join(' ');
  const saida = corrigirHashtags(muitas);
  const tags = saida.match(/#[\p{L}\p{N}_]+/gu) ?? [];
  assert.equal(tags.length, HASHTAGS_MAX);
  assert.ok(saida.includes('#t29'));
  assert.ok(!saida.includes('#t30'));
  assert.ok(!saida.includes('#t34'));
});

test('sementeDaConta segue a fórmula', () => {
  assert.equal(sementeDaConta(7), 7 * 131);
  assert.equal(sementeDaConta(7, 2), 7 * 131 + 2 * 37);
  assert.equal(sementeDaConta(1, 1), 168);
  assert.equal(sementeDaConta('7', 2), 991);
  assert.ok(Number.isInteger(sementeDaConta(3, 4)));
});

test('diversificarLegenda é determinística por conta', () => {
  const base = '{Adoro|Amo|Curto} essa {rotina|vida}\n#foco #disciplina #rotina #metas';
  const a = diversificarLegenda(base, { accountId: 12 });
  const b = diversificarLegenda(base, { accountId: 12 });
  assert.deepEqual(a, b);
  assert.equal(a.semente, sementeDaConta(12));
  assert.equal(a.semente, 12 * 131);
  assert.ok(a.texto.length <= LEGENDA_MAX);
  assert.ok(a.hashtags.length >= 3 && a.hashtags.length <= HASHTAGS_MAX);
  for (const tag of ['#foco', '#disciplina', '#rotina', '#metas']) {
    assert.ok(a.hashtags.includes(tag), `perdeu ${tag}`);
  }
});

test('diversificarLegenda fecha com emoji só quando permitido', () => {
  const base = '{Adoro|Amo} essa rotina #foco #disciplina #rotina';
  const comEmoji = diversificarLegenda(base, { seed: 5 });
  assert.match(comEmoji.texto, /[✨🔥🚀💫⚡🌿💎🎯]/u);

  const semEmoji = diversificarLegenda(base, { seed: 5, emoji: false });
  assert.doesNotMatch(semEmoji.texto, /[✨🔥🚀💫⚡🌿💎🎯]/u);
});

test('diversificarLegenda varia por conta e respeita seed explícita', () => {
  const base = '{Adoro|Amo|Curto} essa rotina #foco #disciplina #rotina #metas';
  const textos = new Set(
    [0, 1, 2, 3, 4].map((variant) => diversificarLegenda(base, { accountId: 9, variant }).texto),
  );
  assert.ok(textos.size > 1, 'variantes precisam gerar textos diferentes');
  assert.equal(diversificarLegenda(base, { seed: 99 }).semente, 99);
});
