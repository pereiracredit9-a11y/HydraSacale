import test from "node:test";
import assert from "node:assert/strict";
import { criarRascunhoImportado } from "../lib/profile-import.mjs";

function falsoEstudio() {
  const itens = [];
  return { itens: { listar: async () => itens, criar: async ({ titulo }) => ({ id: "i" + (itens.length + 1), titulo, midias: [] }), salvar: async (it) => { const k = itens.findIndex((x) => x.id === it.id); if (k < 0) itens.push(it); else itens[k] = it; return it; } }, itens_: itens };
}
const corpo = (extra = {}) => ({ fonte: "origem", origemId: "p1", tipo: "post", legenda: "L", quantidade: 1, ...extra });

test("importar o mesmo post: reaproveita por padrão e cria nova cópia com repetir", async () => {
  const e = falsoEstudio();
  const a = await criarRascunhoImportado(e, corpo()); e.itens_[0].importacao.completo = true;
  const b = await criarRascunhoImportado(e, corpo());
  assert.equal(b.duplicado, true); assert.equal(b.id, a.id);
  const c = await criarRascunhoImportado(e, corpo({ repetir: true }));
  assert.equal(c.duplicado, false); assert.notEqual(c.id, a.id); assert.equal(e.itens_.length, 2);
  const d = await criarRascunhoImportado(e, corpo({ repetir: true })); // rascunho incompleto é reaproveitado (retomada)
  assert.equal(d.duplicado, false);
});