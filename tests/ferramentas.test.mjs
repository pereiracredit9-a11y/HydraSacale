// Ferramentas: biblioteca de prompts da área privada. Cada cartão copia o prompt completo.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PROMPTS, CATEGORIAS} from '../public/js/ferramentas-dados.mjs';
import {vFerramentas} from '../public/js/ferramentas-view.mjs';

const ler = (f) => readFile(new URL('../' + f, import.meta.url), 'utf8');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

test('a biblioteca de prompts é consistente', () => {
  const ids = PROMPTS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, 'cada prompt tem id próprio');
  const cats = new Set(CATEGORIAS.map((c) => c[0]));
  for (const p of PROMPTS) {
    assert.ok(cats.has(p.cat), p.id + ': categoria existe no filtro');
    assert.ok(p.texto.length > 120, p.id + ': prompt completo');
    assert.ok(p.titulo && p.resumo && p.modelo, p.id + ': cartão preenchido');
    assert.ok(/^[a-z0-9-]+$/.test(p.id), p.id + ': id seguro para URL');
  }
  assert.ok(PROMPTS.filter((p) => p.usaFoto).length >= 4, 'há cartões que usam foto de referência');
});

test('cada cartão mostra o prompt, o modelo e o botão de copiar', () => {
  const html = vFerramentas({ ftCat: 'todas' }, esc);
  assert.equal((html.match(/data-acao="copiarPrompt"/g) || []).length, PROMPTS.length);
  assert.equal((html.match(/class="ft-card"/g) || []).length, PROMPTS.length);
  for (const p of PROMPTS) assert.ok(html.includes(esc(p.texto)), p.id + ': prompt no HTML');
  assert.match(html, /data-acao="ftCategoria" data-cat="retrato"/);
  assert.match(html, /Gemini · ChatGPT · Nano Banana · Flux/);
});

test('cada case tem a foto do resultado acima do prompt', () => {
  const html = vFerramentas({ ftCat: 'todas' }, esc);
  for (const p of PROMPTS) {
    assert.ok(
      html.includes(`<img class="ft-foto" src="/img/biblioteca/${p.id}.jpg"`),
      p.id + ': foto do case no cartão'
    );
  }
  assert.equal((html.match(/loading="lazy"/g) || []).length, PROMPTS.length, 'foto não trava o primeiro desenho');
  assert.match(html, /Resultado de exemplo do prompt/);
});

test('a foto que existe é JPG de verdade e o cartão cai no bonequinho sem arquivo', async () => {
  const {readFile, readdir} = await import('node:fs/promises');
  const pasta = new URL('../public/img/biblioteca/', import.meta.url);
  const arquivos = await readdir(pasta).catch(() => []);
  for (const nome of arquivos.filter((n) => n.endsWith('.jpg'))) {
    const buf = await readFile(new URL(nome, pasta));
    assert.ok(buf.length > 8000, nome + ': imagem com tamanho de foto');
    assert.deepEqual([...buf.subarray(0, 3)], [0xff, 0xd8, 0xff], nome + ': JPEG válido');
  }
  assert.match(vFerramentas({}, esc), /class="ft-foto"/);
  const view = await readFile(new URL('../public/js/ferramentas-view.mjs', import.meta.url), 'utf8');
  assert.match(view, /ft-sem-foto/, 'sem arquivo, o cartão revela o bonequinho');
});

test('o filtro por categoria mostra só os cartões daquela categoria', () => {
  const html = vFerramentas({ ftCat: 'produto' }, esc);
  const cards = PROMPTS.filter((p) => p.cat === 'produto');
  assert.equal((html.match(/class="ft-card"/g) || []).length, cards.length);
  for (const p of PROMPTS.filter((x) => x.cat !== 'produto')) assert.ok(!html.includes(esc(p.texto)), p.id);
});

test('a área privada tem a aba Ferramentas e a Integrações nos dois endereços', async () => {
  const html = await ler('public/index.html');
  assert.match(html, /data-aba="ferramentas" data-so-privado hidden/);
  assert.match(html, /data-aba="integracoes"/);
  assert.doesNotMatch(html, /data-aba="integracoes"[^>]*data-so-privado/);
  const app = await ler('public/js/app.mjs');
  assert.match(app, /const ABAS_PRIVADAS = \[[^\]]*"ferramentas"[^\]]*"integracoes"[^\]]*\]/);
  assert.match(app, /ferramentas:\(\)=>vFerramentas\(S,esc\)/);
});
