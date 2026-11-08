import test from 'node:test';
import assert from 'node:assert/strict';
import { Estudio } from '../lib/estudio.mjs';
import { Zernio } from '../lib/zernio.mjs';

function motor(cli) {
  const e = new Estudio({ dados: 'unused', conteudo: 'unused' });
  e.config = async () => ({ chave: 'fixture', linha: 'zernio', contas: [{ _id: 'account', platform: 'instagram', isActive: true }] });
  e.itens.listar = async () => [];
  e.cliente = () => cli;
  return e;
}

test('opening 50 conversations requires no extra message requests', async () => {
  let extras = 0;
  const e = motor({
    conversas: async () => ({ conversas: Array.from({ length: 50 }, (_, i) => ({ id: String(i), lastMessage: 'Preview' })) }),
    mensagensDaConversa: async () => { extras++; throw new Error('slow provider'); },
  });
  const result = await e.directConversas();
  assert.equal(result.conversas.length, 50);
  assert.equal(result.conversas[0].ultima, 'Preview');
  assert.equal(extras, 0);
});

test('messages and optional profile load in parallel; profile failure preserves messages', async () => {
  let release;
  let messagesStarted = false;
  let profileStarted = false;
  const e = motor({
    mensagensDaConversa: async () => { messagesStarted = true; await new Promise(resolve => { release = resolve; }); return { mensagens: [{ id: '1', message: 'Hello' }] }; },
    detalheConversa: async () => { profileStarted = true; assert.equal(messagesStarted, true); release(); throw new Error('profile unavailable'); },
  });
  const result = await e.directMensagens('conversation', 'account', 'instagram');
  assert.equal(profileStarted, true);
  assert.equal(result.mensagens[0].texto, 'Hello');
});

test('inbox reads use bounded deadlines and no automatic retry loop', async () => {
  const z = new Zernio('fixture');
  z.req = async (method, path, body, options) => {
    assert.equal(options.tentativas, 0);
    assert.ok(options.tempo <= 12_000);
    return { dados: {} };
  };
  await z.conversas({ accountId: 'account' });
  await z.mensagensDaConversa('conversation', { accountId: 'account' });
  await z.detalheConversa('conversation', 'account');
});
