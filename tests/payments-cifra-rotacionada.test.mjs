// A chave de cifra do servidor pode mudar (env trocada, backup restaurado). As conexões
// salvas antes continuam abrindo porque a abertura tenta as chaves conhecidas, em vez
// de obrigar cada criador a colar a chave NxGate de novo.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Payments} from '../lib/payments.mjs';
import {cifrarSessaoMeta} from '../lib/meta-session.mjs';

const ANTIGA = 'chave-antiga-do-servidor-com-32-caracteres-ok';
const NOVA = 'chave-nova-do-servidor-com-32-caracteres-okx';

function pag(segredoAtual) {
  return new Payments({cloud: true, segredo: async () => segredoAtual}, {store: {}, makeClient: () => ({})});
}

const linha = (segredo) => ({
  id: 'integ-1',
  usuario_id: 'dono-1',
  token_ciphertext: cifrarSessaoMeta({owner: 'dono-1', id: 'integ-1', chave: 'nx_live_x', webhook: 'seg'}, segredo),
});

test('conexão gravada com a chave antiga continua abrindo depois da troca da env', async () => {
  process.env.INSTAGRAM_TOKEN_ENCRYPTION_KEY = ANTIGA;
  const p = pag(NOVA);
  const d = await p.abrir(linha('pagamentos-v1/' + ANTIGA));
  assert.equal(d?.owner, 'dono-1');
  assert.equal(d?.chave, 'nx_live_x');
});

test('linha de outra conta não é aceita mesmo com a chave certa', async () => {
  process.env.INSTAGRAM_TOKEN_ENCRYPTION_KEY = ANTIGA;
  const p = pag(NOVA);
  const roubada = {...linha('pagamentos-v1/' + ANTIGA), usuario_id: 'outro'};
  assert.equal(await p.abrir(roubada), null);
});

test('sem nenhuma chave compatível, a conexão é marcada como ilegível (não derruba a lista)', async () => {
  process.env.INSTAGRAM_TOKEN_ENCRYPTION_KEY = 'outra-chave-qualquer-com-32-caracteres-aqui';
  const p = pag(NOVA);
  assert.equal(await p.abrir(linha('pagamentos-v1/' + ANTIGA)), null);
});
