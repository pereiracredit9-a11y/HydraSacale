// Conexão NxGate cuja cifra não abre mais (chave de cifra do servidor trocada,
// backup restaurado etc.): a lista do painel continua de pé, a tela explica o que
// fazer e o dono reconecta colando a chave de novo — sem perder a linha.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {Payments} from '../lib/payments.mjs';
import {PaymentStore} from '../lib/payment-store.mjs';

const CHAVE1 = 'nx_live_chave_de_teste_1234567890';
const CHAVE2 = 'nx_live_chave_nova_de_teste_0987654321';

async function cenario() {
  const raiz = await mkdtemp(path.join(os.tmpdir(), 'estudio-nxgate-chave-'));
  const manager = {base: {dados: raiz}, cloud: false, segredo: async () => 'segredo-de-teste-para-cifra-123456'};
  const store = new PaymentStore(manager);
  const criadas = [];
  const pag = new Payments(manager, {
    store,
    makeClient: (chave) => ({
      testar: async () => ({ok: true, chave}),
      criar: async () => { criadas.push(chave); return {idTransaction: 'tx-teste', paymentCode: '00020126'}; },
    }),
  });
  return {raiz, pag, criadas};
}

test('chave que não abre mais: lista continua, a tela avisa e colar a chave de novo reconecta', async (t) => {
  const {raiz, pag} = await cenario();
  t.after(() => rm(raiz, {recursive: true, force: true}));
  const owner = 'user-teste', origin = 'https://www.hydrascale.com.br';
  const {integracao: antes} = await pag.salvar(owner, {ambiente: 'producao', chave: CHAVE1, nome: 'Principal'}, origin);
  assert.equal(antes.chaveIlegivel, false);
  assert.match(antes.webhook, /\/api\/webhooks\/nxgate\//);

  // Simula a chave de cifra do servidor mudando: a linha fica ilegível.
  const arquivo = path.join(raiz, 'pagamentos-nxgate.json');
  const dados = JSON.parse(await readFile(arquivo, 'utf8'));
  dados.integracoes[0].token_ciphertext = 'nao-e-mais-uma-cifra-valida';
  await writeFile(arquivo, JSON.stringify(dados));

  const lista = await pag.listar(owner, origin);
  assert.equal(lista.integracoes.length, 1, 'uma linha ilegível não derruba as outras');
  assert.equal(lista.integracoes[0].chaveIlegivel, true);
  assert.equal(lista.integracoes[0].webhook, '');

  await assert.rejects(() => pag.testar(owner, antes.id), /não abre mais neste servidor/);
  await assert.rejects(() => pag.salvar(owner, {ambiente: 'producao', nome: 'Principal'}, origin), /Informe uma chave NxGate/, 'sem a chave não há como reconectar');
});

test('reconectar mantém a mesma conexão e volta a cobrar', async (t) => {
  const {raiz, pag} = await cenario();
  t.after(() => rm(raiz, {recursive: true, force: true}));
  const owner = 'user-teste', origin = 'https://www.hydrascale.com.br';
  const {integracao: antes} = await pag.salvar(owner, {ambiente: 'producao', chave: CHAVE1, nome: 'Principal'}, origin);
  const arquivo = path.join(raiz, 'pagamentos-nxgate.json');
  const dados = JSON.parse(await readFile(arquivo, 'utf8'));
  dados.integracoes[0].token_ciphertext = 'nao-e-mais-uma-cifra-valida';
  await writeFile(arquivo, JSON.stringify(dados));

  const {integracao: depois} = await pag.salvar(owner, {ambiente: 'producao', chave: CHAVE2, nome: 'Principal'}, origin);
  assert.equal(depois.id, antes.id, 'reconectar corrige a linha, não cria outra');
  assert.equal(depois.chaveIlegivel, false);
  assert.match(depois.webhook, /\/api\/webhooks\/nxgate\//);
  assert.equal((await pag.testar(owner, depois.id)).ok, true);

  const lista = await pag.listar(owner, origin);
  assert.equal(lista.integracoes.length, 1);
  assert.equal(lista.integracoes[0].chaveIlegivel, false);
});
