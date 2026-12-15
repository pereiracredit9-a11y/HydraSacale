// Ferramentas: biblioteca de prompts da área privada (854 prompts, 17 categorias com item).
// Cada cartão mostra a prévia, o prompt e o botão de copiar; a tela pagina de 24 em 24.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {vFerramentas, filtrarPrompts, fotoDoPrompt, BASE_FOTOS, POR_PAGINA} from '../public/js/ferramentas-view.mjs';

const ler = (f) => readFile(new URL('../' + f, import.meta.url), 'utf8');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const catalogo = JSON.parse(await ler('public/dados/biblioteca-prompts.json'));
const BIB = { itens: catalogo.itens, cats: catalogo.cats };
const contar = (html, re) => (html.match(re) || []).length;

test('o catálogo da biblioteca é consistente', () => {
  assert.equal(catalogo.total, 854);
  assert.equal(catalogo.itens.length, 854);
  assert.equal(catalogo.cats.length, 17, '17 categorias com pelo menos um prompt');
  const ids = catalogo.itens.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, 'cada prompt tem id próprio');
  const cats = new Map(catalogo.cats.map((c) => [c.id, c]));
  const contagem = {};
  for (const p of catalogo.itens) {
    assert.match(p.id, /^[0-9a-f-]{36}$/, p.id + ': id seguro para URL');
    assert.ok(cats.has(p.cat), p.id + ': categoria existe no filtro');
    assert.ok(typeof p.texto === 'string' && p.texto.length >= 100, p.id + ': prompt preenchido');
    contagem[p.cat] = (contagem[p.cat] || 0) + 1;
  }
  for (const c of catalogo.cats) {
    assert.equal(c.n, contagem[c.id], c.id + ': contagem bate com os itens');
    assert.equal(c.nome, c.id);
  }
  assert.equal(catalogo.cats.reduce((a, c) => a + c.n, 0), 854);
});

test('a capa de cada prompt aponta para o bucket público biblioteca-prompts', () => {
  assert.match(BASE_FOTOS, /^https:\/\/[a-z]+\.supabase\.co\/storage\/v1\/object\/public\/biblioteca-prompts\/$/);
  const id = catalogo.itens[0].id;
  assert.equal(fotoDoPrompt(id), BASE_FOTOS + id + '.webp');
});

test('a tela mostra carregando, erro e vazio sem quebrar', () => {
  const carregando = vFerramentas({ ftCat: 'todas' }, esc);
  assert.match(carregando, /Carregando a biblioteca/);
  assert.match(carregando, /854 prompts/);
  const erro = vFerramentas({ ftCat: 'todas', ftBib: { erro: 'Biblioteca fora do ar.' } }, esc);
  assert.match(erro, /Biblioteca fora do ar\./);
  assert.match(erro, /data-acao="ftRecarregar"/);
  const vazio = vFerramentas({ ftCat: 'todas', ftBib: BIB, ftBusca: 'zzzznadaaqui' }, esc);
  assert.match(vazio, /Nenhum prompt encontrado/);
  assert.equal(contar(vazio, /class="ft-card"/g), 0);
  assert.match(vazio, /data-acao="ftLimparBusca"/);
});

test('cada cartão traz a foto, o prompt e o botão de copiar (primeira página de 24)', () => {
  const html = vFerramentas({ ftCat: 'todas', ftBib: BIB }, esc);
  assert.equal(contar(html, /class="ft-card"/g), POR_PAGINA);
  assert.equal(contar(html, /data-acao="copiarPrompt"/g), POR_PAGINA);
  for (const p of catalogo.itens.slice(0, POR_PAGINA)) {
    assert.ok(html.includes(esc(p.texto)), p.id + ': prompt no HTML');
    assert.ok(html.includes(`src="${fotoDoPrompt(p.id)}"`), p.id + ': foto no cartão');
    assert.ok(html.includes(`data-id="${p.id}"`), p.id + ': id no cartão');
  }
  assert.equal(contar(html, /loading="lazy"/g), POR_PAGINA, 'foto não trava o primeiro desenho');
  assert.match(html, /Resultado/);
  assert.match(html, /class="ft-foto"/);
  for (const c of catalogo.cats) assert.ok(html.includes(`data-cat="${esc(c.id)}"`), c.id + ': filtro no topo');
  assert.match(html, /data-acao="ftCategoria" data-cat="todas" aria-pressed="true"/);
  assert.match(html, /Mostrando 24 de 854 prompts/);
  assert.match(html, /Carregar mais/);
  assert.match(html, /data-acao="ftMais"/);
  const view = ler('public/js/ferramentas-view.mjs');
  assert.match(await view, /ft-sem-foto/, 'sem arquivo, o cartão revela o bonequinho');
});

test('o filtro por categoria e a busca mostram só os prompts certos', () => {
  const cat = catalogo.cats[0];
  const daCat = catalogo.itens.filter((p) => p.cat === cat.id);
  const html = vFerramentas({ ftCat: cat.id, ftBib: BIB }, esc);
  assert.equal(contar(html, /class="ft-card"/g), Math.min(POR_PAGINA, daCat.length));
  assert.match(html, new RegExp(`aria-pressed="true">${cat.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  assert.match(html, new RegExp(`Mostrando ${Math.min(POR_PAGINA, daCat.length)} de ${cat.n} prompts`));

  const q = 'photorealistic';
  const esperado = filtrarPrompts(catalogo.itens, 'todas', q);
  assert.ok(esperado.length > 0 && esperado.length < 854);
  assert.ok(esperado.every((p) => p.texto.toLowerCase().includes(q)));
  const buscado = vFerramentas({ ftCat: 'todas', ftBib: BIB, ftBusca: q }, esc);
  assert.match(buscado, new RegExp(`de ${esperado.length} prompts para “${q}”`));
  assert.match(buscado, /data-acao="ftLimparBusca"/);
  assert.equal(contar(buscado, /class="ft-card"/g), Math.min(POR_PAGINA, esperado.length));
});

test('carregar mais amplia a grade e some quando tudo já está visível', () => {
  const pagina2 = vFerramentas({ ftCat: 'todas', ftBib: BIB, ftLimite: 48 }, esc);
  assert.equal(contar(pagina2, /class="ft-card"/g), 48);
  assert.match(pagina2, /Mostrando 48 de 854 prompts/);
  const tudo = vFerramentas({ ftCat: 'todas', ftBib: BIB, ftLimite: 2000 }, esc);
  assert.equal(contar(tudo, /class="ft-card"/g), 854);
  assert.doesNotMatch(tudo, /data-acao="ftMais"/);
});

test('o app carrega o catálogo local e responde aos botões da biblioteca', async () => {
  const app = await ler('public/js/app.mjs');
  assert.match(app, /fetch\("\/dados\/biblioteca-prompts\.json"\)/);
  assert.match(app, /if\(S\.aba==="ferramentas" && S\.ftBib===null\)carregarFerramentas\(\)/);
  for (const acao of ['ftCategoria', 'ftMais', 'ftBuscar', 'ftLimparBusca', 'ftRecarregar']) {
    assert.ok(app.includes(`a === "${acao}"`), acao + ': ação ligada');
  }
  assert.match(app, /ev\.target\.id === "ftBusca"/, 'Enter busca no campo de busca');
  assert.match(app, /ferramentas:\(\)=>vFerramentas\(S,esc\)/);
});

test('a área privada tem a aba Ferramentas e a Integrações nos dois endereços', async () => {
  const html = await ler('public/index.html');
  assert.match(html, /data-aba="ferramentas" data-so-privado hidden/);
  assert.match(html, /data-aba="integracoes"/);
  assert.doesNotMatch(html, /data-aba="integracoes"[^>]*data-so-privado/);
  assert.match(html, /\/css\/ferramentas\.css\?v=5/);
  const app = await ler('public/js/app.mjs');
  assert.match(app, /const ABAS_PRIVADAS = \[[^\]]*"ferramentas"[^\]]*"integracoes"[^\]]*\]/);
  assert.equal(contar(app, /ferramentas:\(\)=>vFerramentas\(S,esc\)/g), 1);
});
