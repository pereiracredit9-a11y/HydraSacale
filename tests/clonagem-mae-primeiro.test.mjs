import test from "node:test";
import assert from "node:assert/strict";
import { ordenarMaeAntes } from "../public/js/profile-import-view.mjs";

test("clonagem de perfil: a conta mãe abre a fila e as filhas mantêm a ordem", () => {
  const c = (conta) => ({ conta: { integracao: "i", conta } });
  const plano = [c("f1"), c("f2"), c("mae"), c("f1"), c("mae")];
  assert.deepEqual(ordenarMaeAntes(plano, "i/mae").map((x) => x.conta.conta), ["mae", "mae", "f1", "f2", "f1"]);
  assert.equal(ordenarMaeAntes(plano, ""), plano);
});