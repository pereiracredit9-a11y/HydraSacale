// O endereço reserva dos webhooks de pagamento (Pix, Telegram, Revolut, NXGate, login Meta)
// precisa ser o domínio oficial. O antigo seuestudio.vercel.app não deve mais ser usado.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

test("origemPagamentos usa hydrascale.vercel.app como reserva", async () => {
  const src = await fs.readFile(new URL("../server.mjs", import.meta.url), "utf8");
  const linha = src.split("\n").find((l) => l.startsWith("function origemPagamentos("));
  assert.ok(linha, "função origemPagamentos não encontrada");
  assert.match(linha, /'hydrascale\.vercel\.app'/);
  assert.doesNotMatch(src, /seuestudio\.vercel\.app/);
});
