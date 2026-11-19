// Clonagem de perfil que sobrevive ao recarregamento: o ZIP e as escolhas ficam no IndexedDB deste navegador,
// e cada post concluído é marcado. Ao reabrir o site, a fila retoma de onde parou (posts feitos não repetem).
const DB = "estudio-clone-job", ST = "jobs";
export const chaveJob = (usuario) => "clone/" + (usuario || "local");
export const chaveItem = (x) => x.conta.integracao + "/" + x.conta.conta + "/" + x.d.perfil.usuario + "/" + x.p.tipo + "/" + x.p.id;
export const chaveIdentidade = (conta) => "id/" + conta.integracao + "/" + conta.conta;

export function armazemIndexedDB() {
  const abrir = () => new Promise((ok, erro) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
  const op = async (modo, fn) => { const db = await abrir(); return new Promise((ok, erro) => { const tx = db.transaction(ST, modo); const r = fn(tx.objectStore(ST)); tx.oncomplete = () => { db.close(); ok(r?.result); }; tx.onerror = tx.onabort = () => { db.close(); erro(tx.error); }; }); };
  return { get: (k) => op("readonly", (s) => s.get(k)), set: (k, v) => op("readwrite", (s) => s.put(v, k)), del: (k) => op("readwrite", (s) => s.delete(k)) };
}
export function armazemMemoria() { const m = new Map(); return { get: async (k) => m.get(k), set: async (k, v) => { m.set(k, v); }, del: async (k) => { m.delete(k); } }; }
export const armazemPadrao = () => { try { if (typeof indexedDB !== "undefined") return armazemIndexedDB(); } catch { /* sem IndexedDB */ } return armazemMemoria(); };

// Foto das escolhas que não dá para refazer sem a pessoa: origem, posts marcados, legendas editadas e destinos.
export function instantaneo({ arquivos, perfis, indice = 0, lote, plano = [] }) {
  return {
    versao: 1, criadoEm: Date.now(), arquivos: Array.from(arquivos || []), indice, feitos: {},
    programacao: Object.fromEntries(plano.map(x => [chaveItem(x), { agora: x.agora === true, quando: x.quando }])),
    perfis: perfis.map((d) => ({ usuario: d.perfil.usuario, posts: d.posts.filter((p) => p.selecionado).map((p) => ({ id: p.id, tipo: p.tipo, legenda: p.legenda })) })),
    lote: { mapa: lote.mapa || {}, modo: lote.modo, inicio: lote.inicio || "", intervalo: lote.intervalo || 240, limpar: lote.limpar, aparelho: lote.aparelho, legendas: lote.legendas, identidades: !!lote.identidades, usernames: lote.usernames || {}, repetir: lote.repetir === true },
  };
}
// Reaplica a foto salva sobre os perfis relidos do ZIP.
export function reaplicar(perfis, job) {
  perfis.forEach((d, i) => {
    const salvo = job.perfis?.[i]; if (!salvo) return;
    d.perfil.usuario = salvo.usuario || d.perfil.usuario;
    const mapa = new Map(salvo.posts.map((p) => [p.tipo + "/" + p.id, p]));
    for (const p of d.posts) { const s = mapa.get(p.tipo + "/" + p.id); p.selecionado = !!s; if (s) p.legenda = s.legenda; }
  });
  return perfis;
}

export async function salvarJob(arm, usuario, job) { await arm.set(chaveJob(usuario), job); }
export async function lerJob(arm, usuario) { try { const j = await arm.get(chaveJob(usuario)); return j?.versao === 1 && j.arquivos?.length ? j : null; } catch { return null; } }
export async function apagarJob(arm, usuario) { try { await arm.del(chaveJob(usuario)); } catch { /* nada a apagar */ } }
export async function marcarFeito(arm, usuario, chave) {
  try { const j = await arm.get(chaveJob(usuario)); if (!j) return; j.feitos = { ...(j.feitos || {}), [chave]: 1 }; await arm.set(chaveJob(usuario), j); } catch { /* a fila segue mesmo sem gravar */ }
}
