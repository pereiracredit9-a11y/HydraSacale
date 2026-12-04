import test from 'node:test';
import assert from 'node:assert/strict';
import { resumoCampanhas } from '../lib/campaign-push.mjs';

const horario = s => Date.parse(s + '-03:00');
test('consolida só posts confirmados da campanha e contas distintas', () => {
  const relatorios = [
    { conta: 'i/a', itens: [{ id: '1', status: 'publicado', quando: '2026-12-04T15:00', fonte: 'campanha_x' }, { id: '2', status: 'agendado', quando: '2026-12-05T10:00', fonte: 'campanha_x' }] },
    { conta: 'i/b', itens: [{ id: '3', status: 'publicado', quando: '2026-12-04T15:00', fonte: 'campanha_x' }, { id: '4', status: 'erro', quando: '2026-12-04T16:00', fonte: 'campanha_x' }] },
  ];
  assert.deepEqual(resumoCampanhas(relatorios, horario('2026-12-04T22:23:00')), { dia: '2026-12-04', publicacoes: 2, contas: 2, proximo: '2026-12-05T10:00' });
  assert.equal(resumoCampanhas(relatorios, horario('2026-12-04T15:00:00')), null);
  assert.equal(resumoCampanhas(relatorios, horario('2026-12-05T09:00:00')).publicacoes, 2);
});
