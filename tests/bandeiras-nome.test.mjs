import test from 'node:test';
import assert from 'node:assert/strict';
import { etiquetasDoNome, nomeComBandeiras } from '../public/js/bandeiras-nome.mjs';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

test('etiquetas de país no nome viram bandeira; o resto do nome fica', () => {
  assert.deepEqual(etiquetasDoNome('SAMUCA [EUA]'), { nome: 'SAMUCA', etiquetas: [{ iso: 'US', resto: '', texto: 'EUA' }] });
  assert.equal(etiquetasDoNome('Teste [BRL]').etiquetas[0].iso, 'BR');
  assert.equal(etiquetasDoNome('X [usa]').etiquetas[0].iso, 'US');
  assert.deepEqual(etiquetasDoNome('SAMUCA [OPEUA]').etiquetas[0], { iso: 'US', resto: 'OP', texto: 'OPEUA' });
  assert.deepEqual(etiquetasDoNome('Duas [PT] [ES]').etiquetas.map(e => e.iso), ['PT', 'ES']);
  assert.deepEqual(etiquetasDoNome('Campanha [VIP]'), { nome: 'Campanha [VIP]', etiquetas: [] });   // não é país: fica como está
});
test('HTML: bandeira em SVG com nome do país e texto escapado', () => {
  const h = nomeComBandeiras('<b>oi</b> [BR]', esc);
  assert.match(h, /&lt;b&gt;oi&lt;\/b&gt;/); assert.match(h, /<svg class="hy-bandeira"[^>]*aria-label="Brasil"/);
  assert.match(nomeComBandeiras('A [OPEUA]', esc), /Estados Unidos[\s\S]*<em>OP<\/em>/);
});
