import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { createECDH, randomBytes } from "node:crypto";
import { Notificacoes } from "../lib/notificacoes.mjs";

// Simula apenas o contrato PostgREST. A exclusão mútua real usa FOR UPDATE SKIP LOCKED na migração.
function banco() {
  const tables = { estudio_push_identity: [], estudio_alerta_entregas: [] };
  return { tables, rpc(name, { p_escopo }) {
    assert.equal(name, "estudio_reservar_alertas");
    const rows = tables.estudio_alerta_entregas.filter(r => r.escopo === p_escopo && r.estado === "pendente" && Date.parse(r.proxima_em) <= Date.now()).slice(0, 20);
    for (const r of rows) Object.assign(r, { estado: "enviando", reserva: randomBytes(16).toString("hex") });
    return Promise.resolve({ data: structuredClone(rows), error: null });
  }, from(name) {
    let op = "read", values, one = false; const filtros = [];
    const q = { select() { return q; }, eq(k, v) { filtros.push([k, v]); return q; }, maybeSingle() { one = true; return q; }, single() { one = true; return q; }, insert(v) { op = "insert"; values = v; return q; }, upsert(v, opts) { assert.equal(opts.ignoreDuplicates, true); op = "upsert"; values = v; return q; }, update(v) { op = "update"; values = v; return q; }, then(resolve, reject) {
      try {
        let rows = tables[name].filter(r => filtros.every(([k, v]) => r[k] === v));
        if (op === "insert") { rows = [structuredClone(values)]; tables[name].push(...rows); }
        if (op === "upsert") for (const v of values) if (!tables[name].some(r => r.id === v.id)) tables[name].push({ estado: "pendente", proxima_em: new Date().toISOString(), tentativas: 0, ...structuredClone(v) });
        if (op === "update") rows.forEach(r => Object.assign(r, structuredClone(values)));
        return Promise.resolve({ data: one ? structuredClone(rows[0] || null) : structuredClone(rows), error: null }).then(resolve, reject);
      } catch(e) { return Promise.reject(e).then(resolve, reject); }
    } }; return q;
  } };
}
test("fila cloud cifra payload, reserva envio e não repete uma entrega após restauração antiga", async t => {
  const raiz = await fs.mkdtemp(path.join(os.tmpdir(), "alertas-cloud-")); t.after(() => fs.rm(raiz, { recursive: true, force: true }));
  const db = banco(), segredo = "fixture-segredo-de-cifragem-para-alertas";
  const manager = { cloud: true, env: {}, db, segredo: async () => segredo, banco: async q => { const r = await q; if (r.error) throw r.error; return r.data; } };
  const estudio = { p: { dados: raiz }, scopeContext: { integracao: "00000000-0000-0000-0000-000000000000", accountId: "acct" } };
  let enviadas = 0;
  const n = new Notificacoes(estudio, manager, { enviar: async () => { enviadas++; } });
  const ec = createECDH("prime256v1"); ec.generateKeys();
  await n.assinar({ endpoint: "https://fcm.googleapis.com/fcm/send/privado", keys: { p256dh: ec.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") } });
  await n.testar(); const antes = await fs.readFile(n.file);
  await n.entregar(); assert.equal(enviadas, 1);
  assert.equal(db.tables.estudio_alerta_entregas[0].estado, "concluida");
  assert.ok(!JSON.stringify(db.tables).includes("https://fcm.googleapis.com"));
  // Um snapshot anterior ao commit final ainda contém a entrega. O ledger precisa deduplicar.
  await fs.writeFile(n.file, antes);
  const restaurado = new Notificacoes(estudio, manager, { enviar: async () => { enviadas++; } });
  await restaurado.entregar(); assert.equal(enviadas, 1); assert.equal(db.tables.estudio_alerta_entregas.length, 1);
});
