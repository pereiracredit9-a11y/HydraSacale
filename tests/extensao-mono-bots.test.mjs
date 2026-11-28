// Bonequinhos Mono Bots da janela da extensão: só decoração, falas ligadas ao estado real.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { ARQUIVOS_EXTENSAO } from '../lib/story-extension.mjs';

const ler = (n) => fs.readFileSync(new URL('../extensao-story/' + n, import.meta.url), 'utf8');
const NOVOS = ['mono-carregar.js', 'mono-desenho.js', 'mono-bots.js', 'mono-bots.css'];
const carregar = () => { const ctx = {}; vm.createContext(ctx); vm.runInContext(ler('mono-desenho.js'), ctx); vm.runInContext(ler('mono-bots.js'), ctx); return ctx; };

test('os arquivos novos vão no pacote e o popup os carrega sem atrasar a abertura', () => {
  const html = ler('popup.html');
  for (const n of [...NOVOS, 'mono-marca.svg']) assert.ok(ARQUIVOS_EXTENSAO.includes(n), n);
  assert.match(html, /<link rel="stylesheet" href="popup-glass\.css"><link rel="stylesheet" href="mono-bots\.css">/);
  assert.match(html, /<script defer src="mono-carregar\.js"><\/script><\/body>/);
  assert.doesNotMatch(html, /src="mono-(desenho|bots)\.js"/, 'o desenho não participa da abertura');
  assert.ok(html.indexOf('src="popup.js"') < html.indexOf('src="mono-carregar.js"'), 'funções carregam antes da decoração');
  assert.match(html, /<div class="mb-palco"[^>]*aria-hidden="true"/, 'lugar reservado no HTML, sem salto de layout');
});

test('o desenho traz as formas próprias e não depende de módulo', () => {
  const d = carregar().EstudioMonoDesenho;
  assert.equal(Object.keys(d.FORMAS).length, 12);
  for (const f of ['criarBot', 'seguir', 'soltar']) assert.equal(typeof d[f], 'function', f);
  assert.doesNotMatch(ler('mono-desenho.js'), /^\s*(import|export)\s/m);
});

test('a fala da sessão segue o estado real da tela', () => {
  const { sessao } = carregar().EstudioMonoFalas;
  assert.equal(sessao({ perfil: 'Verificando sua conta…', texto: 'Verificando…', cor: 'rgb(246, 185, 75)' }).estado, 'espera');
  const ok = sessao({ perfil: '@loja', texto: 'Conta ok', cor: 'rgb(54, 206, 145)' });
  assert.equal(ok.estado, 'pronto'); assert.match(ok.fala, /@loja/);
  const vazio = sessao({ perfil: 'Instagram não encontrado', texto: 'Abra Instagram', cor: 'rgb(246, 185, 75)' });
  assert.equal(vazio.estado, 'atencao'); assert.match(vazio.fala, /Abr[ae]/);
  assert.equal(sessao({ perfil: '@loja', texto: 'Entre', cor: 'rgb(246, 185, 75)' }).estado, 'atencao', 'amarelo nunca é pronto');
  assert.equal(sessao({ perfil: 'Sem resposta da extensão', texto: 'x', cor: 'rgb(255, 112, 112)' }).estado, 'erro');
  assert.equal(sessao({ perfil: 'Extensão bloqueada', texto: 'x', cor: 'rgb(255, 112, 112)' }).estado, 'travado');
  assert.equal(sessao({ perfil: 'Vamos conferir sua conta', texto: 'Teste a conexão', cor: '' }).estado, 'convite');
});

test('avisos: erro, espera, concluído e recusa não se confundem', () => {
  const { aviso } = carregar().EstudioMonoFalas;
  assert.equal(aviso('', false), null);
  assert.equal(aviso('Não consegui concluir.', true).estado, 'erro');
  assert.equal(aviso('Preparando o ZIP…', false).estado, 'espera');
  assert.equal(aviso('ZIP pronto: “a.zip” (2 MB).', false).estado, 'concluido');
  assert.equal(aviso('Código copiado: 3 blocos.', false).estado, 'concluido');
  assert.equal(aviso('Permissão não concedida. Você pode colar o código.', false).estado, 'atencao');
  assert.equal(aviso('Origem selecionada: Grupo.', false).estado, 'info');
});

test('é só decoração: sem APIs do Chrome, rede, cliques simulados ou maturador', () => {
  for (const n of NOVOS) {
    const f = ler(n);
    assert.doesNotMatch(f, /chrome\.|\bfetch\(|XMLHttpRequest|WebSocket|\beval\(|new Function/, n);
    assert.doesNotMatch(f, /preventDefault|stopPropagation|\.click\(\)|location\.|window\.close/, n);
    assert.doesNotMatch(f, /https?:\/\/(?!www\.w3\.org)|@import/, n);
    assert.doesNotMatch(f, /maturador/i, n);
  }
});

test('respeita menos movimento e mantém foco visível e contraste', () => {
  const css = ler('mono-bots.css'), js = ler('mono-bots.js');
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(js, /prefers-reduced-motion/);
  assert.match(css, /:focus-visible[^{]*\{[^}]*outline:\s*2px solid/);
  const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
  const token = (n) => css.match(new RegExp('--' + n + ':\\s*(#[0-9a-f]{6})', 'i'))[1];
  const razao = (a, b) => { const [x, y] = [lum(token(a)), lum(token(b))].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  for (const texto of ['mb-texto', 'mb-texto2', 'mb-texto3']) for (const fundo of ['mb-fundo', 'mb-sup1', 'mb-sup2']) assert.ok(razao(texto, fundo) >= 4.5, texto + ' em ' + fundo);
  for (const fundo of ['mb-fundo', 'mb-sup1', 'mb-sup2']) assert.ok(razao('mb-borda', fundo) >= 3, 'borda em ' + fundo);
});

test('a decoração só é carregada depois da primeira pintura, em tempo ocioso', () => {
  const ordem = [], scripts = [];
  const fila = { load: null, quadro: [], ocioso: [] };
  const ctx = { addEventListener: (t, f) => { fila[t] = f; }, requestAnimationFrame: (f) => fila.quadro.push(f), requestIdleCallback: (f) => fila.ocioso.push(f),
    document: { createElement: () => ({}), body: { append: (e) => { scripts.push(e.src); ordem.push(e.async); } } } };
  vm.runInNewContext(ler('mono-carregar.js'), ctx);
  assert.equal(scripts.length, 0); fila.load(); assert.equal(scripts.length, 0, 'não carrega no load');
  fila.quadro.shift()(); assert.equal(scripts.length, 0); fila.quadro.shift()(); assert.equal(scripts.length, 0, 'espera ficar ocioso');
  fila.ocioso.shift()(); assert.deepEqual(scripts, ['mono-desenho.js', 'mono-bots.js']); assert.deepEqual(ordem, [false, false], 'em ordem');
});

test('o topo mostra um bonequinho próprio, sem trocar o logo.png dos outros lugares', () => {
  const html = ler('popup.html'), manifest = ler('manifest.json');
  assert.match(html, /<header><img src="mono-marca\.svg" alt="Hydra Scale"/);
  assert.doesNotMatch(html, /logo\.png/);
  assert.match(manifest, /logo\.png/);
  assert.doesNotMatch(ler('mono-marca.svg'), /<script|href=/);
});

test('elenco e falas são os do painel', async () => {
  const equipe = await import('../public/js/mono-bots-equipe.mjs');
  const { AREAS } = await import('../public/js/mono-bots.mjs');
  const { ELENCO, VISTAS } = carregar().EstudioMonoFalas;
  assert.deepEqual(Object.keys(VISTAS).sort(), ['criador', 'funil', 'instagram', 'menu', 'midias', 'shark', 'trava']);
  for (const area of Object.values(VISTAS)) assert.deepEqual([...ELENCO[area]], [...AREAS[area], equipe.OBJETOS[area]], area);
  const js = ler('mono-bots.js');
  for (const fala of [equipe.FALAS['importar-perfil'][1], equipe.FALAS.telegram[0], equipe.FALAS.biblioteca[1], equipe.FALAS.cofre[1], equipe.CARGA.cofre[1]]) assert.ok(js.includes(fala), fala);
});

test('o balão cabe na janela estreita: até três linhas inteiras, com reticências no que passar', () => {
  const css = ler('mono-bots.css');
  const fala = css.match(/^\.mb-fala\{([^}]*)\}/m)[1];
  const px = (n) => Number(fala.split(';').find((d) => d.startsWith(n + ':')).slice(n.length + 1).replace('px', ''));
  assert.doesNotMatch(fala, /max-height/);
  assert.match(fala, /-webkit-line-clamp:3/);
  const alto = 3 * px('line-height') + 2 * Number(fala.match(/padding:(\d+)px/)[1]) + 2;
  assert.ok(alto <= 60, 'três linhas cabem no palco de ativação (60 px): ' + alto);
  assert.match(css, /\.mb-trava \.mb-objeto\{display:none\}/);
});

test('em tela de toque os botões da janela têm pelo menos 44 px', () => {
  assert.match(ler('mono-bots.css'), /@media\s*\(pointer:\s*coarse\)\{[^@]*min-height:44px!important/);
});
