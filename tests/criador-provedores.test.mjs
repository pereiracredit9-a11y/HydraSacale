// Provedor do código no Criador: preço/estoque reais, compra do número e código do
// SMS. A tela nunca fala com o fornecedor — só com as rotas do painel.
import test from 'node:test';
import assert from 'node:assert/strict';
import {reais, PROVEDORES, lerProvedores, precoDo, totalDo, comprarNumero, codigoDoNumero, prepararNumero} from '../public/js/criador-provedores.mjs';

const NUMERO = '5516988350139';

function apiFalsa({falharPrecos = false, estado = true} = {}) {
  const chamadas = [];
  const api = async (rota, o = {}) => {
    chamadas.push({rota, metodo: o.metodo || 'GET', corpo: o.corpo || null});
    if (rota === 'hydrasms/estado') return {configurado: estado};
    if (rota === 'hydrasms/saldo') return {centavos: 620};
    if (rota.startsWith('hydrasms/sms/precos')) {
      if (falharPrecos) throw Error('fornecedor fora do ar');
      return {precos: [{service: 'instagram', country: 'brazil', centavos: 20, estoque: 16700}]};
    }
    if (rota.startsWith('hydrasms/email/precos')) return {centavos: 150, disponivel: true, domain: 'mail.com'};
    if (rota === 'hydrasms/sms/comprar') return {id: 'ped-1', numero: NUMERO, status: 'aguardando'};
    if (rota === 'hydrasms/sms/pedido/ped-1') return {id: 'ped-1', numero: NUMERO, status: 'aguardando', codigos: [{codigo: '482915'}]};
    if (rota === 'hydrasms/pedidos') return {pedidos: [{id: 'ped-1', numero: NUMERO, tipo: 'sms', status: 'aguardando', criadoEm: '2026-12-11T10:00:00.000Z'}]};
    throw Error('rota inesperada: ' + rota);
  };
  return {api, chamadas};
}

test('formata centavos como o painel mostra', () => {
  assert.equal(reais(20), 'R$ 0,20');
  assert.equal(reais(620), 'R$ 6,20');
  assert.equal(reais(0), 'R$ 0,00');
  assert.equal(reais(null), '—');
  assert.equal(reais(-1), '—');
  assert.equal(reais(undefined), '—');
});

test('o catálogo tem os três fornecedores com o mesmo id usado na receita', () => {
  assert.deepEqual(PROVEDORES.map((p) => p.id).sort(), ['gmail', 'sms', 'smsbear']);
  assert.ok(PROVEDORES.find((p) => p.id === 'smsbear').servico);
  assert.ok(!PROVEDORES.find((p) => p.id === 'gmail').servico, 'gmail não compra nada');
});

test('preço, estoque e saldo vêm do fornecedor; falha de um não derruba os outros', async () => {
  const {api} = apiFalsa();
  const dados = await lerProvedores(api);
  assert.equal(dados.smsbear.configurado, true);
  assert.equal(dados.smsbear.centavos, 20);
  assert.equal(dados.smsbear.estoque, 16700);
  assert.equal(dados.smsbear.saldo, 620);
  assert.equal(dados.hydraEmail.centavos, 150);
  assert.equal(dados.hydraEmail.disponivel, true);

  assert.equal(precoDo('smsbear', dados), 20);
  assert.equal(precoDo('sms', dados), 150);
  assert.equal(precoDo('gmail', dados), 0);
  assert.equal(precoDo('smsbear', null), null);
  assert.equal(totalDo('smsbear', dados, 3), 60);
  assert.equal(totalDo('smsbear', dados, 0), 0);
  assert.equal(totalDo('smsbear', null, 3), null);

  const quebrado = await lerProvedores(apiFalsa({falharPrecos: true}).api);
  assert.equal(quebrado.smsbear.centavos, null, 'preço indisponível não inventa valor');
  assert.equal(quebrado.smsbear.configurado, true);
  assert.equal(quebrado.hydraEmail.centavos, 150, 'o outro fornecedor continua');
});

test('compra do número usa a rota do painel com chave de idempotência', async () => {
  const {api, chamadas} = apiFalsa();
  const r = await comprarNumero({api, chave: 'chave-abc'});
  assert.equal(r.numero, NUMERO);
  const compra = chamadas.find((c) => c.rota === 'hydrasms/sms/comprar');
  assert.equal(compra.metodo, 'POST');
  assert.deepEqual(compra.corpo, {uso: 'cadastro', tipo: 'sms', service: 'instagram', country: 'brazil', chave: 'chave-abc'});
  assert.equal(chamadas.filter((c) => c.rota === 'hydrasms/sms/comprar').length, 1, 'uma compra por número');
});

test('código do número sai do pedido do SMS Bear e pedido encerrado pede número novo', async () => {
  const {api, chamadas} = apiFalsa();
  const codigo = await codigoDoNumero({api, numero: NUMERO});
  assert.equal(codigo.codigo, '482915');
  assert.equal(codigo.numero, NUMERO);
  assert.ok(chamadas.some((c) => c.rota === 'hydrasms/sms/pedido/ped-1'), 'lê o pedido do fornecedor, não o resumo');

  const encerrado = await codigoDoNumero({
    api: async (rota) =>
      rota === 'hydrasms/pedidos'
        ? {pedidos: [{id: 'ped-1', numero: NUMERO, tipo: 'sms', status: 'refund', criadoEm: '2026-12-11T10:00:00.000Z'}]}
        : (() => { throw Error('não deveria consultar o pedido encerrado'); })(),
    numero: NUMERO,
  });
  assert.equal(encerrado.encerrado, true);
  assert.match(encerrado.nota, /encerrado|refund/);

  const esperando = await codigoDoNumero({
    api: async (rota) =>
      rota === 'hydrasms/pedidos'
        ? {pedidos: [{id: 'ped-1', numero: NUMERO, tipo: 'sms', status: 'aguardando', criadoEm: '2026-12-11T10:00:00.000Z'}]}
        : {id: 'ped-1', codigos: []},
    numero: NUMERO,
  });
  assert.equal(esperando.esperando, true);
  assert.match(esperando.nota, new RegExp(NUMERO));

  // Outro serviço mandou SMS para o mesmo número depois do Instagram: o código é o do Instagram.
  const misturado = await codigoDoNumero({
    api: async (rota) =>
      rota === 'hydrasms/pedidos'
        ? {pedidos: [{id: 'ped-1', numero: NUMERO, tipo: 'sms', status: 'aguardando', criadoEm: '2026-12-11T10:00:00.000Z'}]}
        : {id: 'ped-1', codigos: [
            {codigo: '482915', texto: 'Seu código do Instagram é 482915.'},
            {codigo: '771204', texto: 'Seu código do Uber é 771204.'},
          ]},
    numero: NUMERO,
  });
  assert.equal(misturado.codigo, '482915', 'ignora o SMS de outro serviço');
});

test('número precisa estar no formato 55 + DDD e ter compra registrada', async () => {
  const {api} = apiFalsa();
  await assert.rejects(() => codigoDoNumero({api, numero: '1234'}), /Número inválido/);
  await assert.rejects(() => prepararNumero({api, numero: ''}), /Número inválido/);
  const pronto = await prepararNumero({api, numero: NUMERO});
  assert.equal(pronto.pronto, true);

  const semCompra = async (rota) => (rota === 'hydrasms/pedidos' ? {pedidos: []} : {});
  await assert.rejects(() => codigoDoNumero({api: semCompra, numero: NUMERO}), /Não achei a compra/);
  await assert.rejects(() => prepararNumero({api: semCompra, numero: NUMERO}), /Não achei a compra/);
});
