import test from 'node:test';
import assert from 'node:assert/strict';
import { reciclarFluxo } from '../public/js/telegram-reciclar.mjs';
import { normalizarGrafoConfig } from '../lib/telegram-grafo.mjs';

const no = (id, tipo, extra = {}) => ({ id, tipo, x: 0, y: 0, ...extra });
const m = (tipo, nome, extra = {}) => ({ tipo, nome, url: `https://a.test/${nome}`, fileId: '', origem: '', ...extra });
const liga = (ids) => ids.slice(1).map((para, i) => ({ de: ids[i], para, porta: ids[i] === 'bt' ? 'b1' : ids[i] === 'pix' ? 'pago' : '' }));
const modelo = () => {
  const nos = [no('inicio', 'inicio'), no('f1', 'midia', { texto: 'Oi, sou a Luana', midia: m('foto', 'luana1.jpg') }), no('p', 'pausa', { segundos: 7 }),
    no('f2', 'midia', { texto: '', midia: m('foto', 'luana2.jpg') }), no('v', 'midia', { texto: '', midia: m('video', 'luana.mp4') }),
    no('a', 'midia', { texto: '', midia: m('voz', 'luana.ogg', { fileId: 'ID_BOT_LUANA' }) }),
    no('bt', 'botoes', { texto: 'LUANA te chama', botoes: [{ id: 'b1', texto: 'Quero', url: '' }, { id: 'b2', texto: 'Canal', url: 'https://t.me/canaldaluana' }] }),
    no('pix', 'pix', { nome: 'VIP da Luana', centavos: 3000, dias: 30, integracaoId: 'gw-luana' })];
  return { versao: 3, suporte: '@luana', identidade: { nome: 'Luana', foto: 'data:image/jpeg;base64,AA' }, entregavel: { modo: 'link', link: 'https://t.me/+luana' }, grafo: { inicio: 'inicio', nos, arestas: liga(nos.map((n) => n.id)) } };
};
const meu = () => ({ versao: 3, suporte: '@carol', identidade: { nome: 'Carol', foto: 'data:image/jpeg;base64,BB' }, entregavel: { modo: 'link', link: 'https://t.me/+carol' }, grafo: { inicio: 'inicio', nos: [
  no('inicio', 'inicio'), no('x', 'midia', { midia: m('foto', 'carol1.jpg', { fileId: 'ID_CAROL' }) }), no('y', 'midia', { midia: m('video', 'carol.mp4') }), no('z', 'pix', { centavos: 1500, dias: 7, nome: 'VIP Carol', integracaoId: 'gw-carol' }),
], arestas: liga(['inicio', 'x', 'y', 'z']) } });
const opcoes = { nomeModelo: 'Luana', meuNome: 'Carol' };
const por = (c, id) => c.grafo.nos.find((n) => n.id === id);

test('mantém o funcionamento do modelo e troca mídias por tipo, repetindo quando faltam', () => {
  const base = modelo(), { config, resumo } = reciclarFluxo(base, meu(), opcoes);
  assert.deepEqual(config.grafo.arestas, base.grafo.arestas);
  assert.equal(por(config, 'p').segundos, 7);
  assert.equal(por(config, 'f1').midia.fileId, 'ID_CAROL'); assert.equal(por(config, 'f2').midia.fileId, 'ID_CAROL');
  assert.equal(por(config, 'v').midia.url, 'https://a.test/carol.mp4');
  assert.deepEqual(resumo.foto, { espacos: 2, minhas: 1 });
  assert.equal(por(base, 'f1').midia.nome, 'luana1.jpg', 'não altera o modelo');
});

test('nome, foto, suporte, entrega e gateway passam a ser os meus; nada privado do modelo fica', () => {
  const { config, avisos } = reciclarFluxo(modelo(), meu(), opcoes);
  assert.equal(por(config, 'f1').texto, 'Oi, sou a Carol'); assert.equal(por(config, 'bt').texto, 'Carol te chama'); assert.equal(por(config, 'pix').nome, 'VIP da Carol');
  assert.equal(config.identidade.nome, 'Carol'); assert.equal(config.suporte, '@carol'); assert.equal(config.entregavel.link, 'https://t.me/+carol');
  assert.equal(por(config, 'pix').integracaoId, 'gw-carol'); assert.equal(por(config, 'pix').centavos, 3000);
  assert.equal(por(config, 'bt').botoes[1].url, '');
  assert.doesNotMatch(JSON.stringify(config), /canaldaluana|\+luana|gw-luana|ID_BOT_LUANA|@luana|luana\d?\.(jpg|mp4)/);
  assert.ok(avisos.some((a) => /link/i.test(a)));
  const ids = normalizarGrafoConfig(config).grafo.nos.map((n) => n.id);
  assert.ok(modelo().grafo.nos.every((n) => ids.includes(n.id)));
});

test('sem áudio meu mantém o áudio padrão (sem o file_id do outro bot) ou deixa vazio se eu pedir', () => {
  const a = por(reciclarFluxo(modelo(), meu(), opcoes).config, 'a').midia;
  assert.equal(a.url, 'https://a.test/luana.ogg'); assert.equal(a.fileId, '');
  const b = por(reciclarFluxo(modelo(), meu(), { ...opcoes, manterAudio: false }).config, 'a').midia;
  assert.equal(b.url, ''); assert.equal(b.tipo, 'voz');
});

test('usa meus preços quando pedido e recusa modelo sem canvas ou fluxo meu sem mídia', () => {
  const p = por(reciclarFluxo(modelo(), meu(), { ...opcoes, meusPrecos: true }).config, 'pix');
  assert.equal(p.centavos, 1500); assert.equal(p.dias, 7);
  assert.throws(() => reciclarFluxo({ versao: 2 }, meu(), opcoes), /canvas/);
  assert.throws(() => reciclarFluxo(modelo(), { versao: 3, grafo: { inicio: 'inicio', nos: [], arestas: [] } }, opcoes), /mídia/);
});
test('trocar só as mídias: usa as mídias do outro fluxo e mantém textos, links, entrega, pagamento e suporte do fluxo escolhido', () => {
  const base = modelo(), { config, avisos } = reciclarFluxo(base, meu(), { ...opcoes, soMidias: true });
  assert.equal(por(config, 'f1').midia.fileId, 'ID_CAROL');
  assert.equal(por(config, 'v').midia.url, 'https://a.test/carol.mp4');
  assert.equal(por(config, 'f1').texto, 'Oi, sou a Luana'); assert.equal(por(config, 'bt').texto, 'LUANA te chama');
  assert.equal(por(config, 'bt').botoes[1].url, 'https://t.me/canaldaluana');
  assert.equal(por(config, 'pix').integracaoId, 'gw-luana'); assert.equal(por(config, 'pix').centavos, 3000); assert.equal(por(config, 'pix').nome, 'VIP da Luana');
  assert.equal(config.identidade.nome, 'Luana'); assert.equal(config.suporte, '@luana'); assert.equal(config.entregavel.link, 'https://t.me/+luana');
  assert.doesNotMatch(JSON.stringify(config), /ID_BOT_LUANA|luana\d?\.(jpg|mp4)/, 'mídias do fluxo 1 não ficam');
  assert.ok(!avisos.some((a) => /link|Entregável/i.test(a)));
  assert.equal(por(base, 'f1').midia.nome, 'luana1.jpg', 'não altera o original');
});

test('repetir desligado num tipo: quando as mídias acabam, os espaços extras ficam vazios', () => {
  const { config, avisos } = reciclarFluxo(modelo(), meu(), { ...opcoes, soMidias: true, repetir: { foto: false } });
  assert.equal(por(config, 'f1').midia.fileId, 'ID_CAROL');
  assert.equal(por(config, 'f2').midia.url, ''); assert.equal(por(config, 'f2').midia.fileId, '');
  assert.equal(por(config, 'v').midia.url, 'https://a.test/carol.mp4', 'os outros tipos continuam normais');
  assert.ok(avisos.some((a) => /1 espaço\(s\) ficaram vazios \(repetir desligado\)/.test(a)));
});

test('arrobaSemelhante: sugere um @ parecido, válido para o Telegram e sempre igual para o mesmo @', async () => {
  const { arrobaSemelhante } = await import('../public/js/telegram-reciclar.mjs');
  const a = arrobaSemelhante('@CarolPaiva_bot');
  assert.match(a, /^carolpaiva_[a-z]+bot$/); assert.notEqual(a, 'carolpaiva_bot'); assert.equal(arrobaSemelhante('carolpaivabot'), a);
  assert.ok(arrobaSemelhante('x'.repeat(40) + 'bot').length <= 32);
  assert.match(arrobaSemelhante('123luana'), /^luana_/);
  assert.equal(arrobaSemelhante(''), '');
});
