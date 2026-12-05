// Contas ocultas na lista de cartões do painel. Só esconde o cartão: a conta continua conectada e publicando.
// Guardado por dono (login) no navegador, no mesmo padrão das preferências de aparência do workspace.
const chave = dono => 'hydra-dash-ocultas:' + String(dono || 'local');
const loja = () => { try { return globalThis.localStorage || null; } catch { return null; } };

export function lerOcultas(dono, storage = loja()) {
  try { const v = JSON.parse(storage?.getItem(chave(dono)) || '[]'); return new Set(Array.isArray(v) ? v.filter(x => typeof x === 'string') : []); }
  catch { return new Set(); }
}
export function salvarOcultas(dono, ocultas, storage = loja()) {
  try { if (!ocultas.size) storage?.removeItem(chave(dono)); else storage?.setItem(chave(dono), JSON.stringify([...ocultas])); } catch {}
}
export function textoOcultar(usuario) {
  return { titulo: 'Ocultar @' + usuario + ' desta lista?', texto: 'A conta continua conectada e publicando; você pode mostrar de novo depois.', ok: 'Ocultar', cancelar: 'Cancelar' };
}
// Pede confirmação; só oculta se a pessoa confirmar. Devolve true quando ocultou.
export async function ocultarConta(conta, key, { dono, ocultas, confirmar, storage = loja() }) {
  if (!conta || !key || ocultas.has(key)) return false;
  if (!await confirmar(textoOcultar(conta.usuario))) return false;
  ocultas.add(key); salvarOcultas(dono, ocultas, storage);
  return true;
}
export function mostrarOcultas(dono, ocultas, storage = loja()) {
  ocultas.clear(); salvarOcultas(dono, ocultas, storage);
}
// Separa as contas conectadas em visíveis e ocultas (ocultas que já não existem não contam).
export function separarOcultas(contas = [], ocultas = new Set(), keyDe = c => c.integracao + '/' + c.conta) {
  const visiveis = [], escondidas = [];
  for (const c of contas) (ocultas.has(keyDe(c)) ? escondidas : visiveis).push(c);
  return { visiveis, escondidas };
}
