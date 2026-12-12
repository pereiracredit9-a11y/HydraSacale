// Cofre de contas: a sessão do cadastro vai para o cofre assim que a conta nasce,
// e acompanha o @ quando ele muda na Central de Contas.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';

async function cofreDe({cookies = [], username = 'ana'} = {}) {
  const local = {};
  const chrome = {
    runtime: {id: 'extension-test'},
    storage: {
      local: {
        get: async (k) => (k === null ? {...local} : {[k]: local[k]}),
        set: async (v) => Object.assign(local, structuredClone(v)),
        remove: async (k) => { delete local[k]; },
      },
    },
    cookies: {
      getAllCookieStores: async () => [{id: '0', tabIds: [7]}],
      getAll: async (q = {}) => cookies.filter((c) => {
        const dono = String(c.domain || '').replace(/^\./, '');
        return !q.domain || dono === q.domain || dono.endsWith('.' + q.domain);
      }),
      get: async ({name}) => cookies.find((c) => c.name === name),
      remove: async () => null,
    },
    declarativeNetRequest: {updateSessionRules: async () => {}},
  };
  const fetch = async () => ({ok: true, status: 200, json: async () => ({user: {pk: '1234567890', username, full_name: 'Ana', is_professional: true}})});
  const ctx = {chrome, fetch, crypto: webcrypto, URL, URLSearchParams, AbortSignal, Blob, btoa, console};
  vm.runInNewContext(await readFile(new URL('../extensao-story/account-vault.js', import.meta.url), 'utf8'), ctx);
  return {cofre: ctx.EstudioContaCofre, local};
}

const vivos = [
  {name: 'sessionid', value: '1234567890%3Ateste', domain: '.instagram.com', path: '/'},
  {name: 'ds_user_id', value: '1234567890', domain: '.instagram.com', path: '/'},
  {name: 'csrftoken', value: 'csrf-1', domain: '.instagram.com', path: '/'},
  {name: 'sessionid', value: 'de-outro-site', domain: '.exemplo.com', path: '/'},
];

test('sessão viva da aba entra no cofre com o id da conta', async () => {
  const {cofre} = await cofreDe({cookies: vivos});
  const conta = await cofre.importarDaAba(7);
  assert.equal(conta.username, 'ana');
  assert.equal(conta.uid, '1234567890');
  const guardada = await cofre.obter('ana');
  assert.equal(guardada.sessionid, '1234567890%3Ateste');
  assert.equal(guardada.uid, '1234567890');
  assert.equal(guardada.temLink, true);
  assert.equal(await cofre.selecionada(), 'ana', 'primeira conta vira a selecionada');
});

test('aba sem sessionid do Instagram não inventa conta', async () => {
  const {cofre} = await cofreDe({cookies: []});
  await assert.rejects(() => cofre.importarDaAba(7), /não tem uma sessão/);
  assert.equal((await cofre.listar()).length, 0);
});

test('troca de @ move a sessão no cofre e mantém a seleção', async () => {
  const {cofre} = await cofreDe({cookies: vivos});
  await cofre.importarDaAba(7);
  assert.equal((await cofre.renomear('ana', '@ana.nova')).username, 'ana.nova');
  assert.equal(await cofre.obter('ana'), null);
  assert.equal((await cofre.obter('ana.nova')).sessionid, '1234567890%3Ateste');
  assert.equal(await cofre.selecionada(), 'ana.nova');
  assert.equal(await cofre.renomear('nao.existe', 'outra'), null);
  assert.equal(await cofre.renomear('ana.nova', 'ana.nova'), null);
});
