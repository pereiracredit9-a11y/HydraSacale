import test from "node:test";
import assert from "node:assert/strict";
import { SalePush } from "../lib/sale-push.mjs";
test("entregar esvazia a fila em vários lotes em vez de parar no primeiro", async () => {
  let fila = 25, lotes = 0;
  const sp = Object.create(SalePush.prototype);
  sp.entregarLote = async () => { lotes++; const n = Math.min(10, fila); fila -= n; return { enviadas: n, falhas: 0 }; };
  const r = await sp.entregar("dono");
  assert.equal(r.enviadas, 25); assert.equal(fila, 0); assert.equal(lotes, 4);
});
