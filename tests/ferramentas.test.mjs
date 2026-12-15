// Ferramentas: biblioteca de prompts da área privada (551 prompts: Influencer de I A e +18; 2 categorias).
// Cada cartão mostra a prévia, o prompt e o botão de copiar; a tela pagina de 24 em 24.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {vFerramentas, filtrarPrompts, fotoDoPrompt, BASE_FOTOS, POR_PAGINA} from '../public/js/ferramentas-view.mjs';

const ler = (f) => readFile(new URL('../' + f, import.meta.url), 'utf8');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const catalogo = JSON.parse(await ler('public/biblioteca-prompts.json'));
const workflows = JSON.parse(await ler('public/workflows.json'));
const BIB = { itens: catalogo.itens, cats: catalogo.cats };
const contar = (html, re) => (html.match(re) || []).length;

test('o catálogo da biblioteca é consistente', () => {
  assert.equal(catalogo.total, 551);
  assert.equal(catalogo.itens.length, 551);
  assert.equal(catalogo.cats.length, 2, 'só as duas categorias pedidas');
  assert.deepEqual(catalogo.cats.map((c) => c.id), ['Influencer de I A', '+18']);
  assert.ok(catalogo.itens.every((p) => p.cat === 'Influencer de I A' || p.cat === '+18'));
  const ids = catalogo.itens.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, 'cada prompt tem id próprio');
  const cats = new Map(catalogo.cats.map((c) => [c.id, c]));
  const contagem = {};
  for (const p of catalogo.itens) {
    assert.match(p.id, /^[0-9a-f-]{36}$/, p.id + ': id seguro para URL');
    assert.ok(cats.has(p.cat), p.id + ': categoria existe no filtro');
    assert.ok(typeof p.texto === 'string' && p.texto.length >= 40, p.id + ': prompt preenchido');
    contagem[p.cat] = (contagem[p.cat] || 0) + 1;
  }
  for (const c of catalogo.cats) {
    assert.equal(c.n, contagem[c.id], c.id + ': contagem bate com os itens');
    assert.equal(c.nome, c.id);
  }
  assert.equal(catalogo.cats.reduce((a, c) => a + c.n, 0), 551);
});

test('os prompts antes truncados estão completos e os JSON de prompt fecham', () => {
  // Os 551 prompts desta seleção estão completos; os 14 curtos da origem eram de Macro Zoom/Realismo.
  assert.equal(catalogo.itens.filter((p) => p.texto.length >= 220).length, 551);
  assert.equal(catalogo.itens.filter((p) => p.texto.length < 220).length, 0);
  const tamanhos = catalogo.itens.map((p) => p.texto.length).sort((a, b) => a - b);
  assert.ok(tamanhos[0] >= 600, 'prompts completados têm tamanho de prompt inteiro');
  assert.equal(new Set(catalogo.itens.map((p) => p.texto.trim())).size, 551, 'nenhum prompt repetido');
  const json = catalogo.itens.filter((p) => p.texto.trimStart().startsWith('{'));
  assert.equal(json.length, 41);
  const quebrados = [];
  for (const p of json) {
    try { JSON.parse(p.texto); } catch { quebrados.push(p.id); }
  }
  // Este já veio com JSON malformado dentro dos 220 chars de origem (quebra de linha em string etc.);
  // a continuação fecha as chaves, mas JSON.parse não tem como consertar o começo sem alterar o seed.
  const seedsInvalidos = [
    '8d038d79-6c4d-43b5-8726-3d6d80d9ecdc',
  ];
  assert.deepEqual(quebrados.sort(), seedsInvalidos);
  for (const p of catalogo.itens) {
    assert.ok(!p.texto.includes('```') && !p.texto.includes('__END__'), p.id + ': sem lixo de rascunho');
  }
});

test('a capa de cada prompt aponta para o bucket público biblioteca-prompts', () => {
  assert.match(BASE_FOTOS, /^https:\/\/[a-z]+\.supabase\.co\/storage\/v1\/object\/public\/biblioteca-prompts\/$/);
  const id = catalogo.itens[0].id;
  assert.equal(fotoDoPrompt(id), BASE_FOTOS + id + '.webp');
});

test('a tela mostra carregando, erro e vazio sem quebrar', () => {
  const carregando = vFerramentas({ ftAba: 'prompts', ftCat: 'todas' }, esc);
  assert.match(carregando, /Carregando a biblioteca/);
  assert.match(carregando, /551 prompts/);
  const erro = vFerramentas({ ftAba: 'prompts', ftCat: 'todas', ftBib: { erro: 'Biblioteca fora do ar.' } }, esc);
  assert.match(erro, /Biblioteca fora do ar\./);
  assert.match(erro, /data-acao="ftRecarregar"/);
  const vazio = vFerramentas({ ftAba: 'prompts', ftCat: 'todas', ftBib: BIB, ftBusca: 'zzzznadaaqui' }, esc);
  assert.match(vazio, /Nenhum prompt encontrado/);
  assert.equal(contar(vazio, /class="ft-card"/g), 0);
  assert.match(vazio, /data-acao="ftLimparBusca"/);
});

test('cada cartão traz a foto, o prompt e o botão de copiar (primeira página de 24)', async () => {
  const html = vFerramentas({ ftAba: 'prompts', ftCat: 'todas', ftBib: BIB }, esc);
  assert.equal(contar(html, /class="ft-card"/g), POR_PAGINA);
  assert.equal(contar(html, /data-acao="copiarPrompt"/g), POR_PAGINA);
  for (const p of catalogo.itens.slice(0, POR_PAGINA)) {
    assert.ok(html.includes(esc(p.texto)), p.id + ': prompt no HTML');
    assert.ok(html.includes(`src="${fotoDoPrompt(p.id)}"`), p.id + ': foto no cartão');
    assert.ok(html.includes(`data-id="${p.id}"`), p.id + ': id no cartão');
  }
  assert.equal(contar(html, /loading="lazy"/g), POR_PAGINA, 'foto não trava o primeiro desenho');
  assert.match(html, /Prévia do prompt/);
  assert.match(html, /class="ft-foto"/);
  for (const c of catalogo.cats) assert.ok(html.includes(`data-cat="${esc(c.id)}"`), c.id + ': filtro no topo');
  assert.match(html, /data-acao="ftCategoria" data-cat="todas" aria-pressed="true"/);
  assert.match(html, /Mostrando 24 de 551 prompts/);
  assert.match(html, /Carregar mais/);
  assert.match(html, /data-acao="ftMais"/);
  assert.match(await ler('public/js/ferramentas-view.mjs'), /ft-sem-foto/, 'sem arquivo, o cartão revela o bonequinho');
});

test('o filtro por categoria e a busca mostram só os prompts certos', () => {
  const cat = catalogo.cats[0];
  const daCat = catalogo.itens.filter((p) => p.cat === cat.id);
  const html = vFerramentas({ ftAba: 'prompts', ftCat: cat.id, ftBib: BIB }, esc);
  assert.equal(contar(html, /class="ft-card"/g), Math.min(POR_PAGINA, daCat.length));
  assert.match(html, new RegExp(`aria-pressed="true">${cat.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  assert.match(html, new RegExp(`Mostrando ${Math.min(POR_PAGINA, daCat.length)} de ${cat.n} prompts`));

  const q = 'photorealistic';
  const esperado = filtrarPrompts(catalogo.itens, 'todas', q);
  assert.ok(esperado.length > 0 && esperado.length < 551);
  assert.ok(esperado.every((p) => p.texto.toLowerCase().includes(q)));
  const buscado = vFerramentas({ ftAba: 'prompts', ftCat: 'todas', ftBib: BIB, ftBusca: q }, esc);
  assert.match(buscado, new RegExp(`de ${esperado.length} prompts para “${q}”`));
  assert.match(buscado, /data-acao="ftLimparBusca"/);
  assert.equal(contar(buscado, /class="ft-card"/g), Math.min(POR_PAGINA, esperado.length));
});

test('carregar mais amplia a grade e some quando tudo já está visível', () => {
  const pagina2 = vFerramentas({ ftAba: 'prompts', ftCat: 'todas', ftBib: BIB, ftLimite: 48 }, esc);
  assert.equal(contar(pagina2, /class="ft-card"/g), 48);
  assert.match(pagina2, /Mostrando 48 de 551 prompts/);
  const tudo = vFerramentas({ ftAba: 'prompts', ftCat: 'todas', ftBib: BIB, ftLimite: 2000 }, esc);
  assert.equal(contar(tudo, /class="ft-card"/g), 551);
  assert.doesNotMatch(tudo, /data-acao="ftMais"/);
});

test('o app carrega o catálogo local e responde aos botões da biblioteca', async () => {
  const app = await ler('public/js/app.mjs');
  assert.match(app, /fetch\("\/biblioteca-prompts\.json"\)/);
  assert.match(app, /fetch\("\/workflows\.json"\)/);
  assert.match(app, /ftAba:"inicio"/, 'Ferramentas abre sem nenhuma opção acessada');
  assert.match(app, /if\(S\.aba==="ferramentas" && S\.ftAba==="prompts" && S\.ftBib===null\)carregarFerramentas\(\)/);
  assert.match(app, /if\(S\.aba==="ferramentas" && S\.ftAba==="workflows" && S\.ftWf===null\)carregarWorkflows\(\)/);
  assert.match(app, /if \(S\.aba === "ferramentas" && abaAnterior !== "ferramentas"\) S\.ftAba = "inicio"/, 'ao abrir pelo menu, volta para a escolha');
  for (const acao of ['ftCategoria', 'ftMais', 'ftBuscar', 'ftLimparBusca', 'ftRecarregar', 'ftAba', 'wfRecarregar', 'copiarWorkflow']) {
    assert.ok(app.includes(`a === "${acao}"`), acao + ': ação ligada');
  }
  assert.match(app, /ev\.target\.id === "ftBusca"/, 'Enter busca no campo de busca');
  assert.match(app, /ferramentas:\(\)=>vFerramentas\(S,esc\)/);
});

test('os workflows são JSONs de ComfyUI válidos e cada cartão aponta para o arquivo certo', async () => {
  assert.equal(workflows.total, 8);
  assert.equal(workflows.itens.length, 8);
  assert.equal(new Set(workflows.itens.map((w) => w.id)).size, 8, 'cada workflow tem id próprio');
  const cats = new Set();
  for (const w of workflows.itens) {
    assert.match(w.id, /^[a-z0-9.-]+$/);
    assert.match(w.arquivo, /^workflows\/[a-z0-9.-]+\.json$/);
    assert.ok(w.nome && w.descricao && w.cat, w.id + ': cartão preenchido');
    const txt = await ler('public/' + w.arquivo);
    const j = JSON.parse(txt);
    assert.ok(Array.isArray(j.nodes) && j.nodes.length > 0, w.id + ': grafo do ComfyUI');
    assert.equal(w.nodes, j.nodes.length, w.id + ': contagem de nós bate');
    assert.equal(w.bytes, Buffer.byteLength(txt), w.id + ': tamanho do arquivo bate');
    cats.add(w.cat);
  }
  assert.ok(cats.has('+18'));
});

test('ao abrir Ferramentas aparece a escolha, com Prompt de IA +18 e Workflows fechados', () => {
  for (const estado of [{}, { ftAba: 'inicio' }]) {
    const html = vFerramentas(estado, esc);
    assert.equal(contar(html, /class="ft-card"/g), 0, 'nenhum prompt aberto');
    assert.equal(contar(html, /class="wf-card"/g), 0, 'nenhum workflow aberto');
    assert.doesNotMatch(html, /Carregando/, 'nada é carregado antes de escolher');
    assert.match(html, /class="ft-opcoes"/);
    assert.equal(contar(html, /data-acao="ftAba"/g), 2, 'só as duas opções');
    assert.match(html, /data-acao="ftAba" data-ft-aba="prompts"/);
    assert.match(html, /data-acao="ftAba" data-ft-aba="workflows"/);
    assert.match(html, /<h2>Prompt de IA \+18<\/h2>/);
    assert.match(html, /<h2>Workflows<\/h2>/);
    assert.match(html, /551 prompts/);
    assert.match(html, /8 workflows/);
    assert.doesNotMatch(html, /aria-pressed/, 'nenhuma opção vem marcada como acessada');
  }
});

test('abertas as opções, cada uma tem sua aba e o botão de voltar para a escolha', () => {
  const prompts = vFerramentas({ ftAba: 'prompts', ftCat: 'todas', ftBib: BIB }, esc);
  assert.match(prompts, /class="ft-voltar" data-acao="ftAba" data-ft-aba="inicio"/);
  assert.equal(contar(prompts, /class="ft-card"/g), POR_PAGINA);
  assert.equal(contar(prompts, /class="wf-card"/g), 0);
  assert.match(prompts, /data-acao="ftAba" data-ft-aba="prompts" aria-pressed="true"/);
  assert.match(prompts, /data-acao="ftAba" data-ft-aba="workflows" aria-pressed="false"/);
  assert.match(prompts, /Prompt de IA \+18/);
  assert.match(prompts, /Workflows/);
  const carregando = vFerramentas({ ftAba: 'workflows', ftWf: { carregando: true } }, esc);
  assert.match(carregando, /Carregando os workflows/);
  assert.match(carregando, /data-acao="ftAba" data-ft-aba="workflows" aria-pressed="true"/);
  assert.match(carregando, /data-acao="ftAba" data-ft-aba="prompts" aria-pressed="false"/);
  const erro = vFerramentas({ ftAba: 'workflows', ftWf: { erro: 'Fora do ar.' } }, esc);
  assert.match(erro, /Fora do ar\./);
  assert.match(erro, /data-acao="wfRecarregar"/);
});

test('a aba Workflows lista os 8 cartões com copiar e baixar JSON', () => {
  const html = vFerramentas({ ftAba: 'workflows', ftWf: { itens: workflows.itens } }, esc);
  assert.equal(contar(html, /class="wf-card"/g), workflows.itens.length);
  assert.equal(contar(html, /data-acao="copiarWorkflow"/g), workflows.itens.length);
  assert.equal(contar(html, /class="btn wf-baixar"/g), workflows.itens.length);
  assert.equal(contar(html, /class="ft-card"/g), 0, 'a grade de prompts não aparece na aba de workflows');
  assert.match(html, /Mostrando 8 de 8 workflows/);
  for (const w of workflows.itens) {
    assert.ok(html.includes(`data-arquivo="${esc(w.arquivo)}"`), w.id + ': arquivo no botão de copiar');
    assert.ok(html.includes(`href="/${esc(w.arquivo)}"`), w.id + ': link para baixar');
    assert.ok(html.includes(esc(w.nome)) && html.includes(esc(w.descricao)), w.id + ': nome e descrição no cartão');
  }
});

test('a área privada tem a aba Ferramentas e a Integrações nos dois endereços', async () => {
  const html = await ler('public/index.html');
  assert.match(html, /data-aba="ferramentas" data-so-privado hidden/);
  assert.match(html, /data-aba="integracoes"/);
  assert.doesNotMatch(html, /data-aba="integracoes"[^>]*data-so-privado/);
  assert.match(html, /\/css\/ferramentas\.css\?v=7/);
  assert.match(html, /\/js\/app\.mjs\?v=1\.1\.21-cases/);
  const app = await ler('public/js/app.mjs');
  assert.match(app, /const ABAS_PRIVADAS = \[[^\]]*"ferramentas"[^\]]*"integracoes"[^\]]*\]/);
  assert.equal(contar(app, /ferramentas:\(\)=>vFerramentas\(S,esc\)/g), 1);
});
