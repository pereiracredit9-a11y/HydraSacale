import test from 'node:test';
import assert from 'node:assert/strict';
import {promises as fs} from 'node:fs';

// Cuidado com o armazenamento da Vercel: pacotes históricos ficam no repositório, não no deploy.
const ler = (n) => fs.readFile(new URL('../' + n, import.meta.url), 'utf8');

test('pacotes versionados da extensão não sobem para a Vercel', async () => {
  const ignorados = (await ler('.vercelignore')).split(/\r?\n/);
  for (const regra of ['public/extensao-story*.zip', 'public/*-Story-Companion-*.zip']) assert.ok(ignorados.includes(regra), regra);
});

test('todo link de pacote que saiu do deploy é gerado pelo servidor', async () => {
  const rotas = JSON.parse(await ler('vercel.json')).routes;
  const zips = (await fs.readdir(new URL('../public/', import.meta.url))).filter(n => /^extensao-story.*\.zip$|-Story-Companion-.*\.zip$/.test(n));
  assert.ok(zips.length);
  for (const n of zips) assert.equal(rotas.find(r => !r.has && new RegExp('^' + r.src + '$').test('/' + n))?.dest, '/server.mjs', n);
});

test('a função leva de public só o que o servidor lê', async () => {
  const fn = JSON.parse(await ler('vercel.json')).builds.find(b => b.src === 'server.mjs').config;
  assert.ok(!fn.includeFiles.includes('public/**'));
  for (const g of ['public/js/**', 'public/*.html', 'public/maturador/kit/**']) assert.ok(fn.includeFiles.includes(g), g);
  assert.equal(fn.excludeFiles, 'public/{landing-v2,landing-mono,landing,machine-media,img,css}/**');
});

// Orçamento de tamanho: se estourar, enxugue antes de publicar em vez de só aumentar o número.
async function bytes(url, ignorar = () => false) {
  let total = 0;
  for (const e of await fs.readdir(url, {withFileTypes: true})) {
    if (ignorar(e.name)) continue;
    const alvo = new URL(encodeURIComponent(e.name) + (e.isDirectory() ? '/' : ''), url);
    total += e.isDirectory() ? await bytes(alvo, ignorar) : (await fs.stat(alvo)).size;
  }
  return total;
}
const MB = 1024 * 1024;
const publico = new URL('../public/', import.meta.url);

test('orçamento: arquivos públicos de cada publicação', async () => {
  const total = await bytes(publico, n => /^extensao-story.*\.zip$|-Story-Companion-.*\.zip$/.test(n));
  assert.ok(total < 120 * MB, `public publicado com ${(total / MB).toFixed(0)} MB (limite 120 MB)`);
});

test('orçamento: parte de public que vai dentro da função', async () => {
  let total = await bytes(new URL('js/', publico)) + await bytes(new URL('maturador/kit/', publico));
  for (const n of await fs.readdir(publico)) if (n.endsWith('.html')) total += (await fs.stat(new URL(n, publico))).size;
  assert.ok(total < 70 * MB, `função leva ${(total / MB).toFixed(0)} MB de public (limite 70 MB)`);
});
