import test from 'node:test';
import assert from 'node:assert/strict';
import { escreverZip } from '../public/js/zip-escrever.mjs';
import { lerZip } from '../public/js/zip-leitor.mjs';
import { paraExportar } from '../lib/telegram-bots.mjs';

test('o ZIP compartilhado volta igual pelo leitor, com acentos', async () => {
  const itens = await lerZip(escreverZip({ 'fluxo.json': '{"nome":"Ação 😈"}', 'LEIA-ME.txt': 'Instruções' }));
  assert.deepEqual([...itens.keys()], ['fluxo.json', 'LEIA-ME.txt']);
  assert.equal(new TextDecoder().decode(await itens.get('fluxo.json').ler()), '{"nome":"Ação 😈"}');
});

test('compartilhar não leva gateway, entrega privada, suporte nem file_id', () => {
  const o = paraExportar({
    suporte: '@dono', entregavel: { modo: 'link', texto: 'Oi', botao: 'Entrar', link: 'https://t.me/+segredo', site: 'https://x.test', usuario: '@dono' },
    grafo: { nos: [{ tipo: 'pix', integracaoId: 'abc', centavos: 100 }, { tipo: 'midia', midia: { tipo: 'foto', url: '', origem: 'https://a.test/f.jpg', fileId: 'F1', nome: 'f' } }] },
  });
  assert.doesNotMatch(JSON.stringify(o), /segredo|@dono|abc|F1|x\.test/);
  assert.equal(o.entregavel.texto, 'Oi');
  assert.equal(o.grafo.nos[0].centavos, 100);
  assert.equal(o.grafo.nos[1].midia.url, 'https://a.test/f.jpg');
});
