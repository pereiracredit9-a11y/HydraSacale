import test from "node:test";
import assert from "node:assert/strict";
import { situacaoCompanion } from "../public/js/companion-status.mjs";

const V = "9.9.9";
test("status do Companion: cada situação pede a ação certa", () => {
  const s = (o) => situacaoCompanion({ versaoEsperada: V, ...o });
  assert.equal(s({ erro: "sem resposta" }).tom, "ruim");
  assert.equal(s({}).titulo, "Companion não encontrado");
  assert.equal(s({ versaoInstalada: "1.0.0", diag: { ok: true, abas: [] } }).titulo, "Atualize o Companion");
  assert.equal(s({ versaoInstalada: V, diag: { ok: true, versao: V, abas: [] } }).titulo, "Abra o Instagram");
  assert.equal(s({ versaoInstalada: V, diag: { ok: true, versao: V, abas: [{ id: 1, sessionLooksActive: true }] } }).tom, "atencao");
  const ok = s({ versaoInstalada: V, diag: { ok: true, versao: V, selecionada: 7, abas: [{ id: 7, username: "mae", sessionLooksActive: true }] } });
  assert.equal(ok.tom, "ok"); assert.equal(ok.conta, "mae");
});