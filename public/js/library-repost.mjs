// Repostar o que está dando bom: liga as publicações do acervo às que já saíram (pela primeira linha da legenda)
// e escolhe as melhores pelas views.
export const chaveLegenda = (t) => String(t || '').split('\n')[0].slice(0, 90).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function casarDesempenho(itens, publicados) {
  const soma = new Map();
  for (const p of publicados) {
    const k = chaveLegenda(p.titulo);
    if (k.length < 8 || typeof p.views !== 'number') continue; // legenda curta demais casaria com qualquer coisa
    const x = soma.get(k) || { views: 0, vezes: 0 }; x.views += p.views; x.vezes++; soma.set(k, x);
  }
  const usadas = new Set(), out = [];
  for (const item of itens) {
    const chaves = [...new Set([item.legenda, ...(item.variacoes || [])].map(chaveLegenda))].filter((k) => soma.has(k) && !usadas.has(k));
    if (!chaves.length) continue;
    let views = 0, vezes = 0;
    for (const k of chaves) { usadas.add(k); views += soma.get(k).views; vezes += soma.get(k).vezes; }
    out.push({ id: item.id, views, vezes, media: Math.round(views / vezes) });
  }
  return out.sort((a, b) => b.media - a.media);
}

export function escolherMelhores(lista, criterio, numero) {
  const ordenada = [...lista].sort((a, b) => b.media - a.media);
  if (criterio === 'media') { const m = ordenada.reduce((s, x) => s + x.media, 0) / (ordenada.length || 1); return ordenada.filter((x) => x.media > m); }
  if (criterio === 'minimo') return ordenada.filter((x) => x.media >= Math.max(0, Number(numero) || 0));
  return ordenada.slice(0, Math.max(1, Math.floor(Number(numero) || 10)));
}

// As melhores sobem para o começo, na ordem das views, e só elas ficam marcadas.
export function aplicarMelhores(posts, melhores) {
  const mapa = new Map(posts.map((p) => [p.id, p])), topo = melhores.map((m) => mapa.get(m.id)).filter(Boolean), ids = new Set(topo.map((p) => p.id));
  return [...topo.map((p) => ({ ...p, selecionado: true })), ...posts.filter((p) => !ids.has(p.id)).map((p) => ({ ...p, selecionado: false }))];
}
