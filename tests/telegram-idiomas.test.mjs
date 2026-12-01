import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizarConfig, normalizarFluxo, Motor } from '../lib/telegram-motor.mjs';
import { MotorGrafo } from '../lib/telegram-grafo.mjs';
import { localeDe, dinheiro, frase } from '../public/js/telegram-idiomas.mjs';
import { textosDoFluxo, precosDoFluxo, montarTraduzido, traduzirTextos } from '../lib/telegram-traducao.mjs';

const grafo = () => ({ versao: 3, grafo: { inicio: 'a', nos: [
  { id: 'a', tipo: 'inicio' }, { id: 'm', tipo: 'mensagem', texto: 'Oi {nome}, o VIP sai por R$ 19,90' },
  { id: 'b', tipo: 'botoes', texto: 'Quer entrar?', botoes: [{ id: 'b1', texto: 'Quero' }] },
  { id: 'p', tipo: 'pix', nome: 'VIP mensal', centavos: 1990, integracaoId: '11111111-1111-4111-8111-111111111111' },
], arestas: [{ de: 'a', para: 'm', porta: '' }, { de: 'm', para: 'p', porta: '' }] }, identidade: { nome: 'Luana' } });

test('idioma e moeda ficam no fluxo; português continua em reais', () => {
  assert.equal(localeDe({}).moeda, 'BRL');
  assert.equal(localeDe({ idioma: 'en' }).moeda, 'USD');
  assert.equal(localeDe({ idioma: 'es' }).moeda, 'EUR');
  assert.equal(localeDe({ idioma: 'es', moeda: 'USD' }).moeda, 'USD');
  assert.match(dinheiro({ idioma: 'en' }, 990), /\$9\.90/);
  assert.equal(frase({}, 'jaPaguei'), 'Já paguei');
  const c = normalizarConfig({ ...grafo(), idioma: 'en', moeda: 'GBP' });
  assert.equal(c.idioma, 'en'); assert.equal(c.moeda, 'GBP');
  assert.equal(normalizarFluxo(c).moeda, 'GBP');
  assert.equal(normalizarConfig(grafo()).idioma, undefined);
  assert.equal(normalizarFluxo(normalizarConfig({ versao: 2, idioma: 'fr' })).moeda, 'EUR');
});

const gravador = () => { const msgs = []; return { msgs, api: { enviarTexto: async (chat, texto, op) => msgs.push({ texto, op }), enviarMidia: async () => {} } }; };

test('bloco de pagamento em outra moeda manda link, valor na moeda e botões no idioma', async () => {
  const { msgs, api } = gravador();
  const fluxo = normalizarFluxo(normalizarConfig({ ...grafo(), idioma: 'en', moeda: 'USD' }));
  const motor = new MotorGrafo({ bot: { fluxo }, api, pix: { criar: async () => ({ pedidoId: 'x', codigo: 'https://checkout.revolut.com/pay/abc' }) } });
  await motor.iniciar({ id: 'l', chat_id: 1, nome: 'Ana', estado: {} });
  const m = msgs.at(-1);
  assert.match(m.texto, /Amount:<\/b> \$19\.90/);
  assert.doesNotMatch(m.texto, /Pix|<code>/);
  assert.equal(m.op.reply_markup.inline_keyboard[0][0].url, 'https://checkout.revolut.com/pay/abc');
  assert.equal(m.op.reply_markup.inline_keyboard[1][0].text, "I've paid");
});

test('menu de planos no motor por seções usa a moeda e o idioma', async () => {
  const { msgs, api } = gravador();
  const fluxo = normalizarFluxo(normalizarConfig({ versao: 2, idioma: 'es', oferta: { planos: [{ id: 'p1', nome: 'VIP', centavos: 990, dias: 30 }] } }));
  await new Motor({ bot: { fluxo }, api, pix: {} }).iniciar({ id: 'l', chat_id: 1, nome: 'Ana', estado: {} });
  assert.match(msgs.at(-1).texto, /Elige una opción/);
  assert.match(msgs.at(-1).op.reply_markup.inline_keyboard[0][0].text, /9,90\s€ \(30 días\)/);
});

test('tradução troca textos e preços, preserva identidade e tira o gateway de reais', () => {
  const base = normalizarConfig(grafo()), textos = textosDoFluxo(base);
  assert.ok(textos.includes('Quero') && textos.includes('VIP mensal'));
  assert.ok(!textos.includes('Luana'));
  assert.deepEqual(precosDoFluxo(base).map((p) => [p.chave, p.centavos]), [['no:p', 1990]]);
  const novo = montarTraduzido(base, { idioma: 'en', moeda: 'USD', precos: { 'no:p': 499 }, traducoes: new Map(textos.map((t) => [t, 'EN ' + t])), integracaoId: '22222222-2222-4222-8222-222222222222' });
  const pix = novo.grafo.nos.find((n) => n.tipo === 'pix');
  assert.equal(pix.centavos, 499); assert.equal(pix.integracaoId, undefined);
  assert.equal(novo.grafo.nos.find((n) => n.id === 'b').botoes[0].texto, 'EN Quero');
  assert.equal(novo.identidade.nome, 'Luana');
  assert.equal(novo.pagamento.integracaoId, '22222222-2222-4222-8222-222222222222');
  assert.equal(base.grafo.nos.find((n) => n.tipo === 'pix').centavos, 1990, 'o fluxo original não muda');
  assert.throws(() => montarTraduzido(base, { idioma: 'en', moeda: 'USD', precos: {}, traducoes: new Map() }), /preço/);
});

test('chamada de tradução usa o Claude e confere quantidade, variáveis e recusa', async () => {
  const pedidos = [];
  const claude = (responder) => ({ beta: { messages: { stream: (p) => { pedidos.push(p); return { finalMessage: async () => responder(JSON.parse(p.messages[0].content)) }; } } } });
  const texto = (traducoes) => ({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify({ traducoes }) }] });
  const r = await traduzirTextos(['Oi {nome}', 'Tchau'], 'en', { cliente: claude((l) => texto(l.map((s) => 'x ' + s))) });
  assert.equal(r.get('Oi {nome}'), 'x Oi {nome}');
  assert.equal(pedidos[0].model, 'claude-opus-5-5');
  assert.equal(pedidos[0].output_config.format.type, 'json_schema');
  assert.equal(pedidos[0].fallbacks, 'default');
  const perde = claude(() => texto(['Hi']));
  await assert.rejects(traduzirTextos(['Oi {nome}'], 'en', { cliente: perde }), /\{nome\}/);
  await assert.rejects(traduzirTextos(['a', 'b'], 'en', { cliente: perde }), /incompleta/);
  await assert.rejects(traduzirTextos(['a'], 'en', { cliente: claude(() => ({ stop_reason: 'refusal', content: [] })) }), /recusou/);
  await assert.rejects(traduzirTextos(['a'], 'en', { key: '' }), /ANTHROPIC_API_KEY/);
});

test('serviço: traduz uma cópia, cobra pela Revolut na moeda e só libera com o pedido concluído', async () => {
  const { TelegramBots } = await import('../lib/telegram-bots.mjs');
  const { mkdtempSync } = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const OWNER = '11111111-1111-4111-8111-111111111111', ORDEM = '33333333-3333-4333-8333-333333333333';
  const manager = { base: { dados: mkdtempSync(path.join(os.tmpdir(), 'tgi-')) }, cloud: false, db: null, segredo: async () => 's'.repeat(40) };
  const revolut = { id: '22222222-2222-4222-8222-222222222222', usuario_id: OWNER, provedor: 'revolut', ativa: true, ambiente: 'sandbox' };
  let estado = 'pending';
  const pg = { store: { integracoes: async () => [revolut], integracao: async () => revolut }, credenciais: async () => ({ chave: 'k' }),
    client: async () => ({ criar: async ({ centavos, moeda }) => ({ id: ORDEM, amount: centavos, currency: moeda, checkout_url: 'https://sandbox-checkout.revolut.com/payment-link/abc' }), consultar: async () => ({ id: ORDEM, amount: 499, currency: 'USD', state: estado }) }) };
  const svc = new TelegramBots(manager, pg, { makeApi: () => ({}), traduzir: async (textos) => new Map(textos.map((t) => [t, 'EN ' + t])), cotar: async () => 0.18 });
  const original = (await svc.criarFluxo(OWNER, { nome: 'Luana', config: grafo().grafo ? { versao: 3, grafo: { ...grafo().grafo, nos: grafo().grafo.nos.map(({ integracaoId, ...n }) => n) } } : null })).fluxo;
  const sugestao = await svc.precosParaTraduzir(OWNER, original.id, 'USD');
  assert.equal(sugestao.precos[0].sugestao, 360); assert.equal(sugestao.revolut, true);
  const { fluxo } = await svc.traduzirFluxo(OWNER, original.id, { idioma: 'en', moeda: 'USD', precos: { 'no:p': 499 } });
  assert.equal(fluxo.nome, 'Luana (EN)'); assert.equal(fluxo.config.moeda, 'USD');
  await assert.rejects(svc.traduzirFluxo(OWNER, fluxo.id, { idioma: 'es', moeda: 'EUR', precos: { 'no:p': 499 } }), /original/);
  const salvos = []; svc.salvarLead = async () => {}; svc.store.salvarPedido = async (p) => salvos.push(p); svc.store.pedido = async (id) => salvos.find((p) => p.id === id) || null;
  const row = { id: '44444444-4444-4444-8444-444444444444', usuario_id: OWNER, fluxo: fluxo.config };
  const cobranca = await svc.pixDe(row, 'https://x.test', fluxo.config).criar({ lead: { id: 'l', estado: {} }, centavos: 499, etapa: 1, descricao: 'VIP' });
  assert.match(cobranca.codigo, /^https:\/\/sandbox-checkout\.revolut\.com\//);
  assert.equal(salvos[0].transaction_id, 'rvl:USD:' + ORDEM);
  assert.equal(await svc.confirmar(row, salvos[0], 'https://x.test'), false);
  estado = 'completed'; let avisos = 0; svc.aoPagar = async () => avisos++; svc.store.confirmarPedido = async () => true; svc.store.leadId = async () => null;
  assert.equal(await svc.confirmar(row, salvos[0], 'https://x.test'), true);
  assert.equal(avisos, 0, 'o aviso de venda só entende reais');
});
