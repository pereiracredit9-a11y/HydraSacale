import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { promises as fs } from "node:fs";

test("publicação aceita legenda longa, mantém arquivo e diferencia agora de agendamento", async (t) => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), "estudio-novo-post-"));
  process.env.ESTUDIO_PASTA = base;
  process.env.ESTUDIO_SEM_SUPABASE = "1";
  const { iniciar, estudio } = await import("../server.mjs");
  const chamadas = [];
  const original = estudio.agendar;
  estudio.agendar = async (id, opcoes) => { chamadas.push({ item: await estudio.itens.ler(id), opcoes }); return { ok: true }; };
  const { srv, porta } = await iniciar(0);
  t.after(async () => {
    estudio.agendar = original;
    srv.closeAllConnections(); await new Promise((resolve) => srv.close(resolve));
    delete process.env.ESTUDIO_PASTA;
    delete process.env.ESTUDIO_SEM_SUPABASE;
    if (!path.resolve(base).startsWith(path.resolve(os.tmpdir()) + path.sep)) throw Error("Pasta de teste inválida");
    await fs.rm(base, { recursive: true, force: true });
  });
  const arquivo = await fs.readFile(new URL("../demo/exemplo-foto-dica/01.png", import.meta.url));
  const legenda = "🎉".repeat(1000);
  const enviar = (extras) => fetch(`http://127.0.0.1:${porta}/api/novo-post`, {
    method: "POST", headers: { "x-estudio": "1", "content-type": "image/png", "x-np-nome": "foto.png", "x-np-legenda": encodeURIComponent(legenda), "x-np-redes": '{"instagram":true,"tiktok":false}', ...extras }, body: arquivo,
  });
  const agora = await enviar({ "x-np-agora": "1" });
  assert.equal(agora.status, 201);
  assert.equal(chamadas[0].opcoes.agora, true);
  assert.equal(chamadas[0].item.midias.length, 1);
  assert.equal(chamadas[0].item.legenda.instagram, legenda);
  const agendado = await enviar({ "x-np-agora": "0", "x-np-quando": new Date(Date.now() + 3600_000).toISOString() });
  assert.equal(agendado.status, 201);
  assert.equal(chamadas[1].opcoes.agora, false);
  assert.match(chamadas[1].opcoes.quando, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  const invalido = await enviar({ "x-np-quando": new Date(Date.now() - 60_000).toISOString() });
  assert.equal(invalido.status, 400);
  assert.equal(chamadas.length, 2);
});
