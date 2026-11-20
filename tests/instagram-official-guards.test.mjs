import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './helpers/instagram-provider-fixture.mjs';

// Serviço oficial indisponível + referência oficial persistida: nunca cair para Zernio nem apagar a referência.
test('sem serviço oficial, conectar e remover recusam com 503 e preservam a referência', async t => {
  const f = await fixture(t, { owner: 'local' });
  f.manager.official = null;
  await assert.rejects(f.manager.conectar('local', f.integration.id, 'instagram'), e => e.status === 503);
  await assert.rejects(f.manager.remover('local', f.integration.id), e => e.status === 503);
  assert.ok((await f.manager.registros('local')).some(r => r.id === f.integration.id));
});
