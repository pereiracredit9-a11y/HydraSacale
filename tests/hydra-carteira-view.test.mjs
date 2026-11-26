import test from "node:test";
import assert from "node:assert/strict";
import { vCarteira } from "../public/js/hydra-carteira-view.mjs";
const esc = (s) => String(s ?? "").replace(/</g, "&lt;");
test("mostra saldo, atalhos e mínimo de 1,50", () => {
  const h = vCarteira({ saldo: 350 }, esc);
  assert.match(h, /R\$\s3,50/); for (const v of [500, 1000, 2000]) assert.ok(h.includes(`data-centavos="${v}"`)); assert.match(h, /min="1\.50"/); assert.doesNotMatch(h, /hsRecebedor/);
});
test("recarga pendente mostra o QR e o copia e cola", () => {
  const h = vCarteira({ saldo: 0, recarga: { centavos: 500, codigo: "000201<x>", qr: "data:image/gif;base64,AA" } }, esc);
  assert.ok(h.includes('src="data:image/gif;base64,AA"')); assert.ok(h.includes('data-valor="000201&lt;x>"')); assert.match(h, /Aguardando o pagamento/);
});
test("só o administrador escolhe a NxGate que recebe", () => {
  const integracoes = [{ id: "i1", nome: "Minha NxGate", ambiente: "producao", ativa: true }, { id: "i2", nome: "Teste", ambiente: "sandbox", ativa: true }, { id: "i3", nome: "Savage", provedor: "savagepay", ambiente: "producao", ativa: true }];
  const h = vCarteira({ admin: true, saldo: 0, integracoes, recebedor: "i1" }, esc);
  assert.match(h, /hsRecebedor/); assert.match(h, /<option value="i1" selected>Minha NxGate/); assert.doesNotMatch(h, /value="i2"|value="i3"/);
});
