import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { ARQUIVOS_EXTENSAO } from '../lib/story-extension.mjs';
const ler = (n) => fs.readFileSync(new URL('../extensao-story/' + n, import.meta.url), 'utf8');

test('todas as telas carregam o tema e o pacote leva os arquivos', () => {
  for (const n of ['tema.js', 'mono-paginas.css', 'mono-icone.png']) assert.ok(ARQUIVOS_EXTENSAO.includes(n), n);
  for (const n of ['popup.html', 'importar.html', 'email-access.html', 'email-codes.html']) assert.match(ler(n), /<script src="tema\.js"><\/script><title>/, n);
});

async function abrir(guardado) {
  const img = { src: 'logo.png', getAttribute: () => img.src, setAttribute: (_, v) => { img.src = v; } };
  const folha = { disabled: false }; let ouvir;
  const ctx = {
    document: { readyState: 'complete', documentElement: { dataset: {} }, head: { append() {} }, body: { append() {} },
      createElement: () => ({}), addEventListener() {}, querySelector: (s) => (s === '.mb-palco' ? {} : null), querySelectorAll: (s) => (s.startsWith('img') ? [img] : [folha]) },
    localStorage: { getItem: () => null, setItem() {} },
    chrome: { storage: { local: { get: async () => ({ temaPlataforma: guardado }) }, onChanged: { addListener: (f) => { ouvir = f; } } } },
  };
  vm.createContext(ctx); vm.runInContext(ler('tema.js'), ctx); await new Promise((r) => setImmediate(r));
  return { ctx, img, folha, ouvir };
}

test('monobots veste logo e estilos; outro tema volta ao original e troca na hora', async () => {
  const mono = await abrir(undefined);
  assert.equal(mono.ctx.document.documentElement.dataset.tema, 'monobots');
  assert.equal(mono.img.src, 'mono-marca.svg'); assert.equal(mono.folha.disabled, false);
  mono.ouvir({ temaPlataforma: { newValue: 'dark' } }, 'local');
  assert.equal(mono.ctx.document.documentElement.dataset.tema, 'outro');
  assert.equal(mono.img.src, 'logo.png'); assert.equal(mono.folha.disabled, true);
});

test('a ponte grava o tema do painel e o ícone acompanha', () => {
  assert.match(ler('content-bridge.js'), /temaPlataforma: tema/);
  assert.match(ler('background.js'), /setIcon/);
});

test('só o painel muda o tema da extensão', () => {
  assert.ok(ler('content-bridge.js').includes('["/painel", "/painel/", "/index.html"].includes(location.pathname)'));
});
