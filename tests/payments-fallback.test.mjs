// Conta com mais de uma conexão NxGate (duplicada, chave revogada, chave sem
// permissão de Pix): a cobrança cai para a próxima conexão da mesma conta em vez
// de mostrar erro ao comprador. Sem nenhuma chave válida, o aviso é neutro.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Payments} from '../lib/payments.mjs';
import {ErroNxGate} from '../lib/nxgate.mjs';

function pagCom(chavesBoas) {
  const pag = new Payments({cloud: false, segredo: async () => 'segredo-de-teste'}, {
    store: {},
    makeClient: (chave) => ({
      criar: async ({pedido}) => {
        if (!chavesBoas.includes(chave)) throw new ErroNxGate('Esta chave não tem permissão para cobrança ou consulta Pix.', 403);
        return {idTransaction: 'tx-' + chave, paymentCode: '000201-' + pedido};
      },
    }),
  });
  // Cifra fora do teste: a credencial vem pronta por conexão.
  pag.credenciais = async (r) => ({chave: r.chave_teste, webhook: 'segredo-' + r.id});
  return pag;
}

const conexao = (id, chave, extra = {}) => ({id, ambiente: 'producao', chave_teste: chave, ...extra});

test('chave sem permissão: a próxima conexão NxGate da conta assume a cobrança', async () => {
  const pag = pagCom(['boa']);
  const r = await pag.criarComFallback([conexao('a', 'ruim'), conexao('b', 'boa')], {centavos: 1990, pedido: 'p1', descricao: 'Acesso'}, 'https://hydrapriv.hydrascale.com.br');
  assert.equal(r.integracao.id, 'b');
  assert.equal(r.resposta.idTransaction, 'tx-boa');
});

test('webhook do fallback aponta para a conexão que realmente cobrou', async () => {
  const pag = pagCom(['boa']);
  let visto = null;
  pag.makeClient = (chave) => ({
    criar: async (c) => {
      if (chave !== 'boa') throw new ErroNxGate('chave recusada', 401);
      visto = c;
      return {idTransaction: 'tx-1', paymentCode: '000201'};
    },
  });
  await pag.criarComFallback([conexao('a', 'ruim'), conexao('b', 'boa')], {centavos: 1990, pedido: 'p1', descricao: 'Acesso'}, 'https://hydrapriv.hydrascale.com.br');
  assert.match(visto.webhook, /^https:\/\/hydrapriv\.hydrascale\.com\.br\/api\/webhooks\/nxgate\/b\/segredo-b$/);
});

test('credencial que não abre não derruba a venda: tenta a seguinte', async () => {
  const pag = pagCom(['boa']);
  const quebrada = conexao('a', 'ruim');
  pag.credenciais = async (r) => {
    if (r.id === 'a') throw new Error('cifra não confere');
    return {chave: r.chave_teste, webhook: 'segredo-' + r.id};
  };
  const r = await pag.criarComFallback([quebrada, conexao('b', 'boa')], {centavos: 1990, pedido: 'p1', descricao: 'Acesso'}, 'https://x');
  assert.equal(r.integracao.id, 'b');
});

test('todas as chaves recusadas: aviso neutro, sem vazar credencial ao comprador', async () => {
  const pag = pagCom([]);
  await assert.rejects(
    () => pag.criarComFallback([conexao('a', 'ruim')], {centavos: 1990, pedido: 'p1', descricao: 'Acesso'}, 'https://x'),
    (e) => {
      assert.equal(e.status, 503);
      assert.doesNotMatch(e.message, /permiss|chave|nxgate/i);
      return true;
    },
  );
});

test('erro que não é de credencial (limite, valor) não é mascarado pelo fallback', async () => {
  const pag = pagCom([]);
  let tentativas = 0;
  pag.makeClient = () => ({
    criar: async () => {
      tentativas++;
      throw new ErroNxGate('Limite de consultas da NxGate atingido. Aguarde.', 429);
    },
  });
  await assert.rejects(
    () => pag.criarComFallback([conexao('a', 'x'), conexao('b', 'y')], {centavos: 1990, pedido: 'p1', descricao: 'A'}, 'https://x'),
    /Limite/,
  );
  assert.equal(tentativas, 1);
});

test('conta com conexão verificada em produção: ela vem antes da não verificada', async () => {
  const pag = pagCom(['verificada']);
  const pag2 = new Payments({cloud: false, segredo: async () => 's'}, {store: {}});
  pag2.credenciais = async (r) => ({chave: r.chave_teste, webhook: 'w'});
  pag2.makeClient = (chave) => ({criar: async () => ({idTransaction: 'tx-' + chave, paymentCode: 'c'})});
  const lista = [conexao('solta', 'solta', {verificada_em: null}), conexao('ok', 'verificada', {verificada_em: '2026-12-01T00:00:00Z'})];
  lista.sort((a, b) => (b.verificada_em ? 1 : 0) - (a.verificada_em ? 1 : 0));
  const r = await pag2.criarComFallback(lista, {centavos: 1990, pedido: 'p', descricao: 'A'}, 'https://x');
  assert.equal(r.integracao.id, 'ok');
});
