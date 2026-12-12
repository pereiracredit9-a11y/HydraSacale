import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const source = name => readFile(new URL('../extensao-story/' + name, import.meta.url), 'utf8');

test('licença envia ativação ao domínio oficial e preserva recusa sem salvar chave', async () => {
  const requests = [], writes = [], listeners = [];
  const chrome = {
    runtime: {
      id: 'companion-test', getURL: p => 'chrome-extension://companion-test/' + p,
      getManifest: () => ({version: '4.191.0'}),
      onMessage: {addListener: f => listeners.push(f)},
    },
    storage: {local: {
      get: async k => k === 'estudio-device' ? {[k]: 'device-test-1234567890'} : {},
      set: async v => writes.push(v), remove: async () => {},
    }},
    alarms: {get: async () => ({}), onAlarm: {addListener() {}}},
  };
  vm.runInNewContext(await source('licenca.js'), {
    chrome, navigator: {platform: 'test'}, AbortSignal, Date, Promise, URL,
    fetch: async (url, options) => {
      requests.push({url, options});
      return {ok: false, status: 401, json: async () => ({erro: 'Chave recusada pelo servidor.'})};
    },
  });
  const result = await new Promise(resolve => listeners[0](
    {tipo: 'ESTUDIO_LICENCA_ATIVAR', chave: 'SEU-AAAA-AAAA-AAAA-AAAA'},
    {id: chrome.runtime.id, url: chrome.runtime.getURL('popup.html')}, resolve,
  ));
  assert.equal(requests[0].url, 'https://hydra-sacale.vercel.app/api/extensao-licenca/ativar');
  assert.equal(requests[0].options.method, 'POST');
  assert.equal(requests[0].options.credentials, 'omit');
  assert.equal(requests[0].options.redirect, 'error');
  assert.equal(JSON.parse(requests[0].options.body).versao, '4.191.0');
  assert.equal(result.ok, false);
  assert.equal(result.liberado, undefined);
  assert.equal(result.erro, 'Chave recusada pelo servidor.');
  assert.equal(writes.length, 0);
});

test('a ponte aceita o domínio oficial e recusa domínio antigo ou semelhante', async () => {
  const code = await source('content-bridge.js');
  for (const [origin, expected] of [
    ['https://hydrascale.vercel.app', true],
    ['https://hydra-sacale.vercel.app', true],
    ['https://hydrascale.com.br', true],
    ['https://www.hydrascale.com.br', true],
    ['https://hydrascale.com.br.evil.example', false],
    ['https://hydra-sacale.vercel.app.evil.example', false],
    ['https://seuestudio.vercel.app', false],
    ['https://hydrascale.vercel.app.evil.example', false],
  ]) {
    const responses = [], handlers = {};
    const window = {dispatchEvent() {}, postMessage: m => responses.push(m), addEventListener: (t, f) => handlers[t] = f};
    vm.runInNewContext(code, {
      window, location: {origin, protocol: 'https:', hostname: new URL(origin).hostname},
      document: {documentElement: {dataset: {}}}, CustomEvent: class {}, chrome: {runtime: {id: 'test'}},
    });
    handlers.message?.({source: window, origin, data: {tipo: 'ESTUDIO_COMPANION_PING'}});
    assert.equal(responses.length, expected ? 1 : 0, origin);
  }
});
