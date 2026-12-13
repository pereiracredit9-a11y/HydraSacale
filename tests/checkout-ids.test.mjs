// O checkout é montado no servidor e animado por bio-checkout-public.mjs.
// Todo id "bioCheckout*" usado pelo script precisa existir no HTML gerado —
// um id removido do desenho quebrava o clique no plano (TypeError em null).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {vCheckoutInternacional} from '../public/js/bio-checkout-view.mjs';

const pix = {id: 'pix1', ativo: true, tipo: 'pix', titulo: 'Acesso 30 dias', subtitulo: 'Vídeos e grupo', centavos: 1990, pagamento: {provedor: 'nxgate', gateway: 'nxgate', ambiente: 'producao'}};
const pagina = {nome: 'Ana', botoes: [pix], pagamento: {provedor: 'nxgate', gateway: 'nxgate', ambiente: 'producao'}};

test('todo id bioCheckout* citado no script existe no HTML do checkout', () => {
  const html = vCheckoutInternacional(pagina);
  const script = readFileSync(new URL('../public/js/bio-checkout-public.mjs', import.meta.url), 'utf8');
  const ids = new Set();
  for (const m of script.matchAll(/(?:by|el|exibir|texto)\(\s*['"](bioCheckout[A-Za-z0-9_]+)['"]/g)) ids.add(m[1]);
  assert.ok(ids.size > 10, 'o script deveria usar os ids do checkout');
  const faltando = [...ids].filter((id) => !html.includes('id="' + id + '"'));
  assert.deepEqual(faltando, [], 'ids usados pelo script e ausentes no HTML: ' + faltando.join(', '));
});

test('checkout é só Pix: sem cartão, sem bandeiras e sem nome de gateway', () => {
  const html = vCheckoutInternacional(pagina);
  assert.match(html, /Pagamento via Pix/);
  assert.match(html, /bio-pix-logo/);
  assert.match(html, /SSL 256 bits/);
  assert.doesNotMatch(html, /\bVISA\b|AMEX|Mastercard/);
  assert.doesNotMatch(html, /NxGate|SavagePay/);
});
