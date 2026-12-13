// Conversão da página pública: portão de pagamento, urgência real, cadeia de downsell,
// personalização e teste A/B determinístico. Nada aqui depende de navegador real.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {
  VARIANTES, varianteDe, varianteConversao, resumoVariantes,
  janelaDeOferta, janelaOferta, formatarTempo, formatarRestante,
  planejarCadeia, passoDaTentativa, liberaSaida, registrarTentativa, tentativasDaSessao,
  valorComDesconto, descontoValido, planoDownsell,
  contextoDeVisita, textoDaOferta, escapar,
  criarPortaoDePagamento,
  iniciarConversaoBio,
} from '../public/js/bio-conversao.mjs';
import {cadeiaDeOfertas} from '../lib/bio-bumps.mjs';

const arq = url => fileURLToPath(new URL(url, import.meta.url));

function memoria(inicial = {}) {
  const mapa = new Map(Object.entries(inicial));
  return {
    getItem: k => (mapa.has(k) ? mapa.get(k) : null),
    setItem: (k, v) => mapa.set(k, String(v)),
    removeItem: k => mapa.delete(k),
    mapa,
  };
}

const config = () => ({
  slug: 'ana',
  saida: {ativa: true, desconto: 40, botaoId: 'mensal', minutos: 10, gatilho: 'saida'},
  downsell: {ativa: true, desconto: 30, botaoId: 'mensal'},
  botoes: [
    {id: 'mensal', titulo: '1 mês', centavos: 1990, ativo: true},
    {id: 'semestral', titulo: '6 meses', centavos: 8990, ativo: true},
  ],
});

test('portão não libera nada sem o servidor confirmar o pagamento', async () => {
  const sessao = memoria();
  const portao = criarPortaoDePagamento({
    slug: 'ana', sessao,
    confirmar: async ({pedido}) => ({pago: pedido === 'pago-1'}),
  });
  assert.equal(portao.liberado(), false, 'começa trancado');
  assert.deepEqual(await portao.confirmarPedido({pedido: ''}), {liberado: false, motivo: 'sem-pedido'});
  assert.deepEqual(await portao.confirmarPedido({pedido: 'em-aberto', acesso: 'a'}), {liberado: false, motivo: 'nao-confirmado'});
  assert.equal(portao.liberado(), false);
  assert.equal(portao.pedido(), null);
  // Falha de rede/tempo também não libera.
  const offline = criarPortaoDePagamento({slug: 'ana', sessao: memoria(), confirmar: async () => { throw Error('rede'); }});
  assert.deepEqual(await offline.confirmarPedido({pedido: 'pago-1'}), {liberado: false, motivo: 'falha'});
  assert.equal(offline.liberado(), false);
  // Sem função de confirmação (nunca confia no navegador) continua trancado.
  const semConfirmacao = criarPortaoDePagamento({slug: 'ana', sessao: memoria()});
  assert.equal((await semConfirmacao.confirmarPedido({pedido: 'pago-1'})).liberado, false);
  assert.equal(semConfirmacao.liberado(), false);
});

test('portão abre só com pedido pago confirmado e revalida ao recarregar', async () => {
  const sessao = memoria();
  let pago = true;
  const confirmar = async ({pedido}) => ({pago: pago && pedido === 'abc-1'});
  const portao = criarPortaoDePagamento({slug: 'ana', sessao, confirmar});
  assert.deepEqual(await portao.confirmarPedido({pedido: 'abc-1', acesso: 'tok'}), {liberado: true});
  assert.equal(portao.liberado(), true);
  assert.deepEqual(portao.pedido(), {pedido: 'abc-1', acesso: 'tok'});

  // Recarregou a página: o estado salvo é revalidado contra o servidor.
  const recarregado = criarPortaoDePagamento({slug: 'ana', sessao, confirmar});
  assert.equal(recarregado.liberado(), true, 'estado salvo é lido');
  assert.equal(await recarregado.revisar(), true);
  pago = false;
  const outro = criarPortaoDePagamento({slug: 'ana', sessao, confirmar: async () => ({pago: false})});
  assert.equal(await outro.revisar(), false);
  assert.equal(outro.liberado(), false, 'estorno/cancelamento volta a trancar');
});

test('urgência começa uma vez por sessão e não reinicia a cada render', () => {
  const sessao = memoria();
  let agora = 1_000_000;
  const j1 = janelaDeOferta({slug: 'ana', minutos: 10, sessao, agora: () => agora});
  assert.equal(j1.restante(), 600000);
  assert.equal(j1.fracao(), 0);
  agora += 60_000;
  const j2 = janelaDeOferta({slug: 'ana', minutos: 10, sessao, agora: () => agora});
  assert.equal(j2.inicio, j1.inicio);
  assert.equal(j2.fim, j1.fim);
  assert.equal(j2.restante(), 540000);
  assert.equal(j2.texto(), '09:00');
  assert.equal(Math.round(j2.fracao() * 100), 10);
  agora += 540_000;
  assert.equal(j2.expirada(), true);
  // Expirada continua expirada: re-render não ressuscita a janela.
  const j3 = janelaDeOferta({slug: 'ana', minutos: 10, sessao, agora: () => agora + 1});
  assert.equal(j3.expirada(), true);
  assert.equal(j3.restante(), 0);
  // Chave separada da página antiga e relógio compatível.
  const legado = janelaOferta('ana', 10, {win: {sessionStorage: sessao}, agora: () => agora});
  assert.equal(legado.fim, j1.fim);
  assert.equal(legado.expirou(), true);
  assert.equal(formatarTempo(65_000), '01:05');
  assert.equal(formatarRestante(600_000), '10:00');
});

test('cadeia de downsell para no terceiro passo e libera a saída', () => {
  const passos = planejarCadeia(config(), {gateway: true});
  assert.deepEqual(passos.map(p => p.tipo), ['oferta-menor', 'cupom-final', 'liberar']);
  assert.equal(passos[0].acao, 'downsell');
  assert.equal(passos[0].desconto, 30);
  assert.equal(passos[0].centavos, 1393);           // 19,90 com 30% (mesma conta do servidor)
  assert.equal(passos[1].acao, 'oferta');
  assert.equal(passos[1].desconto, 40);
  assert.equal(passos[1].centavos, 1194);           // 19,90 com 40%
  assert.equal(passos[2].tipo, 'liberar');

  const sessao = memoria();
  const vistos = [];
  for (let i = 0; i < 5; i++) {
    const passo = passoDaTentativa(passos, registrarTentativa(sessao, 'ana'));
    vistos.push(passo.tipo);
    assert.equal(liberaSaida(passo), i >= 2);
  }
  assert.deepEqual(vistos, ['oferta-menor', 'cupom-final', 'liberar', 'liberar', 'liberar']);
  assert.equal(tentativasDaSessao(sessao, 'ana'), 3, 'não passa do terceiro passo');
  // Página estática não tem downsell com cobrança automática: só o cupom da oferta de saída.
  assert.deepEqual(planejarCadeia(config(), {gateway: false}).map(p => p.tipo), ['cupom-final', 'liberar']);
  // Sem oferta configurada a saída é liberada de primeira: nada de popup.
  assert.deepEqual(planejarCadeia({botoes: []}, {gateway: true}), [{tipo: 'liberar'}]);
  assert.equal(liberaSaida(passoDaTentativa([{tipo: 'liberar'}], 1)), true);
  // A mesma regra precisa valer no servidor (lib/bio-bumps.mjs).
  assert.deepEqual(cadeiaDeOfertas(config(), {gateway: true}), passos);
  assert.deepEqual(cadeiaDeOfertas(config(), {gateway: false}), planejarCadeia(config(), {gateway: false}));
});

test('desconto do passo exibido é exatamente o cobrado', () => {
  assert.equal(descontoValido(0), 0);
  assert.equal(descontoValido(150), 90);
  assert.equal(descontoValido('30'), 30);
  assert.equal(valorComDesconto(1990, 30), 1393);
  assert.equal(valorComDesconto(1990, 0), 1990);
  assert.equal(valorComDesconto(1, 90), 1);
});

test('variante é estável por visitante e o painel recebe a lista', () => {
  const a = varianteDe('11111111-1111-4111-8111-111111111111');
  const b = varianteDe('11111111-1111-4111-8111-111111111111');
  assert.equal(a.id, b.id);
  assert.ok(VARIANTES.some(v => v.id === a.id));
  const ids = new Set(Array.from({length: 24}, (_, i) => varianteDe('visita-' + i).id));
  assert.ok(ids.size >= 2, 'visitantes diferentes caem em mais de uma variante');
  const indice = varianteConversao('11111111-1111-4111-8111-111111111111', 'pagina');
  assert.equal(indice, varianteConversao('11111111-1111-4111-8111-111111111111', 'pagina'));
  assert.ok(indice >= 0 && indice < VARIANTES.length);
  const lista = resumoVariantes();
  assert.deepEqual(lista.map(v => v.id), VARIANTES.map(v => v.id));
  assert.ok(lista.every(v => v.rotulo && v.cta));
});

test('personalização só usa dado real e não inventa nome, cidade ou origem', () => {
  const vazio = contextoDeVisita({dados: {slug: 'ana'}, win: {innerWidth: 1200, navigator: {userAgent: 'Mozilla/5.0'}, location: {search: ''}}});
  assert.deepEqual([vazio.nome, vazio.cidade, vazio.regiao, vazio.dispositivo], ['', '', '', 'computador']);
  const texto = textoDaOferta({variante: 'a', contexto: vazio, restanteMs: 60_000});
  assert.doesNotMatch(texto.titulo + texto.texto + texto.detalhe.join(' '), /undefined|null|NaN/);
  assert.deepEqual(texto.detalhe, ['Sessão no computador']);
  assert.equal(texto.cta, VARIANTES[0].cta);

  const campoNome = {getElementById: () => ({value: 'Ana Clara'})};
  const celular = contextoDeVisita({dados: {slug: 'ana'}, doc: campoNome, win: {innerWidth: 360, location: {search: '?utm_source=instagram&utm_campaign=lancamento'}}});
  assert.equal(celular.nome, 'Ana Clara');
  assert.equal(celular.dispositivo, 'celular');
  assert.equal(celular.utm.source, 'instagram');
  const personalizado = textoDaOferta({variante: 'b', contexto: celular, restanteMs: 90_000, desconto: 40});
  assert.match(personalizado.titulo, /^Ana Clara, faltam 01:30$/);
  assert.ok(personalizado.detalhe.includes('Sessão no celular'));
  assert.ok(personalizado.detalhe.includes('Você chegou por instagram'));
  assert.ok(personalizado.detalhe.includes('Campanha lancamento'));
  assert.match(personalizado.cta, /aqui$/);

  // Cidade só entra quando o servidor/contexto realmente informar.
  const comCidade = contextoDeVisita({dados: {slug: 'ana', regiao: {cidade: 'Curitiba', regiao: 'PR'}}, win: {innerWidth: 800, location: {search: ''}}});
  assert.equal(comCidade.cidade, 'Curitiba');
  assert.ok(textoDaOferta({variante: 'a', contexto: comCidade, restanteMs: 60_000}).detalhe.includes('Curitiba · PR'));
  // Texto pequeno de conquista não promete desconto quando não existe configuração.
  const semDesconto = textoDaOferta({variante: 'c', contexto: vazio, restanteMs: 60_000, desconto: 0});
  assert.doesNotMatch(semDesconto.texto, /desconto de/i);
});

test('texto do visitante é escapado quando entra em HTML', () => {
  assert.equal(escapar('<b>"Ana" & Cia</b>'), '&lt;b&gt;&quot;Ana&quot; &amp; Cia&lt;/b&gt;');
  assert.equal(escapar(undefined), '');
});

test('nenhum beforeunload, alerta ou loop de saída: a terceira tentativa libera o navegador', async () => {
  const fontes = await Promise.all([
    readFile(arq('../public/js/bio-conversao.mjs'), 'utf8'),
    readFile(arq('../public/js/bio-exit-offer.mjs'), 'utf8'),
    readFile(arq('../public/js/bio-ofertas-pos-public.mjs'), 'utf8'),
  ]);
  for (const fonte of fontes) {
    assert.doesNotMatch(fonte, /beforeunload|onbeforeunload/i, 'não sequestra a aba');
    assert.doesNotMatch(fonte, /\balert\s*\(/, 'não repete alerta');
  }
  // O tracker é opcional: a chamada existe, mas protegida.
  assert.match(fontes[0], /typeof win\.bioEvento === "function"/);
  assert.match(fontes[0], /"checkout", "oferta-saida"/);
  // Depois de liberar a saída, o portão continua trancado (sair não abre conteúdo).
  const sessao = memoria();
  const portao = criarPortaoDePagamento({slug: 'ana', sessao, confirmar: async () => ({pago: false})});
  const passos = planejarCadeia(config(), {gateway: true});
  for (let i = 0; i < 3; i++) passoDaTentativa(passos, registrarTentativa(sessao, 'ana'));
  assert.equal(portao.liberado(), false);
  assert.equal(tentativasDaSessao(sessao, 'ana'), 3);
});

test('a oferta menor usa o plano realmente configurado e nunca um preço menor que o real', () => {  const passos = planejarCadeia({botoes: [{id: 'a', centavos: 5000, ativo: true}], saida: {ativa: true, desconto: 50, botaoId: 'a'}, downsell: {ativa: true, desconto: 20, botaoId: 'a'}}, {gateway: true});
  assert.deepEqual(passos.map(p => [p.tipo, p.centavos]), [['oferta-menor', 4000], ['cupom-final', 2500], ['liberar', undefined]]);
  // Desconto repetido no mesmo plano é descartado em vez de prometer duas ofertas iguais.
  const repetido = planejarCadeia({botoes: [{id: 'a', centavos: 5000, ativo: true}], saida: {ativa: true, desconto: 20, botaoId: 'a'}, downsell: {ativa: true, desconto: 20, botaoId: 'a'}}, {gateway: true});
  assert.deepEqual(repetido.map(p => p.tipo), ['oferta-menor', 'liberar']);
  // Plano inativo ou inexistente não vira oferta.
  assert.deepEqual(planejarCadeia({botoes: [{id: 'a', centavos: 5000, ativo: false}], saida: {ativa: true, desconto: 20, botaoId: 'a'}, downsell: {ativa: true, desconto: 20, botaoId: 'x'}}, {gateway: true}), [{tipo: 'liberar'}]);
  assert.equal(planoDownsell([{id: 'x', centavos: 100}], 500).id, 'x');
});

// DOM mínimo para exercitar o orquestrador (portão + cadeia) sem navegador.
function noFalso(tag = 'div') {
  const ouvintes = new Map();
  return {
    tagName: tag.toUpperCase(), open: false, hidden: false, disabled: false,
    value: '', textContent: '', children: [], attrs: {}, style: {}, dataset: {},
    _mapa: new Map(), _html: '', removido: false,
    classList: {add() {}, remove() {}, contains() { return false; }},
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    removeAttribute(k) { delete this.attrs[k]; },
    addEventListener(tipo, fn) { if (!ouvintes.has(tipo)) ouvintes.set(tipo, []); ouvintes.get(tipo).push(fn); },
    removeEventListener(tipo, fn) { ouvintes.set(tipo, (ouvintes.get(tipo) || []).filter(f => f !== fn)); },
    disparar(tipo, ev = {}) { for (const fn of ouvintes.get(tipo) || []) fn({type: tipo, target: this, preventDefault() {}, ...ev}); },
    append(...filhos) { for (const f of filhos) { f.parentNode = this; this.children.push(f); } },
    insertBefore(novo) { this.append(novo); },
    remove() { this.removido = true; },
    querySelector(sel) { return this._mapa.get(sel) || null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    focus() {}, click() { this.disparar('click'); }, select() {}, scrollIntoView() {},
    showModal() { this.open = true; },
    close() { this.open = false; this.disparar('close'); },
    get innerHTML() { return this._html; },
    // Só os nós marcados com data-bio-* são consultados pelo módulo.
    set innerHTML(html) {
      this._html = String(html);
      for (const marca of new Set(String(html).match(/data-bio-[a-z-]+/g) || [])) this._mapa.set('[' + marca + ']', noFalso());
    },
  };
}

function domFalso() {
  const doc = noFalso('document');
  doc.eventos = [];
  doc.body = noFalso('body');
  doc.pago = noFalso('div');
  doc.pago.parentNode = noFalso('section');
  doc.pago.children = [noFalso('figure')];
  doc.createElement = tag => noFalso(tag);
  doc.getElementById = () => null;
  doc.querySelector = sel => (sel === '[data-bio-conteudo-pago]' ? doc.pago : null);
  doc.querySelectorAll = () => [];
  doc.dispatchEvent = ev => { doc.eventos.push(ev); return true; };
  return doc;
}

function janelaFalsa() {
  let seq = 0;
  return {
    innerWidth: 1200, innerHeight: 800, scrollY: 0,
    location: {search: ''}, navigator: {userAgent: 'Mozilla/5.0'},
    crypto: {randomUUID: () => '11111111-1111-4111-8111-111111111111'},
    setTimeout: () => ++seq, clearTimeout() {}, setInterval: () => ++seq, clearInterval() {},
    addEventListener() {}, removeEventListener() {},
  };
}

test('fluxo completo: duas ofertas, depois a saída liberada, e o conteúdo continua trancado', () => {
  const win = janelaFalsa(), doc = domFalso(), sessao = memoria();
  const dados = {...config(), pagamento: {provedor: 'nxgate', gateway: 'producao', ambiente: 'producao', ativa: true}};
  const ctrl = iniciarConversaoBio(dados, {win, doc, sessao, agora: () => 1_000_000});
  assert.ok(ctrl, 'inicia na página publicada');
  assert.deepEqual(ctrl.passos.map(p => p.tipo), ['oferta-menor', 'cupom-final', 'liberar']);
  assert.ok(ctrl.estado.variante.id);
  assert.equal(ctrl.estado.liberadaSaida, false);
  // O portão travou o conteúdo e nada foi liberado por conta própria.
  assert.equal(doc.pago.getAttribute('aria-hidden'), 'true');
  assert.equal(doc.pago.getAttribute('inert'), '');
  assert.equal(ctrl.portao.liberado(), false);

  const dialog = doc.body.children.find(n => n.tagName === 'DIALOG');
  assert.equal(dialog, undefined, 'o diálogo nasce só na primeira saída');

  ctrl.abrirOferta();
  const dlg = doc.body.children.find(n => n.tagName === 'DIALOG');
  assert.ok(dlg, 'a oferta usa um diálogo acessível');
  assert.equal(ctrl.estado.tentativas, 1);
  assert.equal(dlg.open, true, 'primeira saída mostra a oferta menor');
  assert.match(dlg.querySelector('[data-bio-conv-rotulo]').textContent, /^OFERTA DESTA SESSÃO$/);
  assert.match(dlg.querySelector('[data-bio-conv-preco]').textContent, /13,93/);
  dlg.querySelector('[data-bio-conv-sair]').click();
  assert.equal(dlg.open, false, '"agora não" fecha sem cobrar nada');

  ctrl.abrirOferta();
  assert.equal(ctrl.estado.tentativas, 2);
  assert.equal(dlg.open, true, 'segunda saída mostra o cupom final');
  assert.match(dlg.querySelector('[data-bio-conv-rotulo]').textContent, /^ÚLTIMA CONDIÇÃO DESTA SESSÃO$/);
  assert.match(dlg.querySelector('[data-bio-conv-preco]').textContent, /11,94/);
  dlg.querySelector('[data-bio-conv-fechar]').click();

  ctrl.abrirOferta();
  assert.equal(ctrl.estado.tentativas, 3);
  assert.equal(dlg.open, false, 'terceira saída libera o navegador, sem nova oferta');
  assert.equal(ctrl.estado.liberadaSaida, true);
  // Sair três vezes não abriu o conteúdo: quem abre é o pagamento.
  assert.equal(ctrl.portao.liberado(), false);
  assert.equal(doc.pago.getAttribute('aria-hidden'), 'true');
  ctrl.destruir();
});

test('página sem gateway não trava o conteúdo nem arma oferta de saída', () => {
  const win = janelaFalsa(), doc = domFalso();
  const ctrl = iniciarConversaoBio({...config(), saida: {ativa: false}, pagamento: {provedor: 'estatico'}}, {win, doc, sessao: memoria(), agora: () => 1_000_000});
  assert.ok(ctrl);
  assert.deepEqual(ctrl.passos, [{tipo: 'liberar'}]);
  assert.equal(doc.pago.getAttribute('aria-hidden'), null, 'conteúdo continua acessível');
  assert.equal(doc.pago.attrs.inert, undefined);
  assert.deepEqual(doc.body.children.filter(n => n.tagName === 'DIALOG'), []);
  ctrl.destruir();
});

test('prévia e modo teste nunca montam a camada', () => {
  const win = janelaFalsa(), doc = domFalso();
  assert.equal(iniciarConversaoBio({...config(), preview: true}, {win, doc, sessao: memoria()}), null);
  assert.equal(iniciarConversaoBio({...config(), teste: true}, {win, doc, sessao: memoria()}), null);
});
