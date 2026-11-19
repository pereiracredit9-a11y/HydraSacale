import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
const ctx = vm.createContext({}); ctx.globalThis = ctx; vm.runInContext(readFileSync(new URL("../extensao-story/telegram-legenda.js", import.meta.url), "utf8"), ctx);
const L = ctx.EstudioLegenda, TUDO = { mencoes: true, links: true, telefones: true, emails: true, valores: true };
const ORIGINAL = "🔥 Vídeo exclusivo da Ana\n📲 Chama no WhatsApp: (11) 99999-8888\n💰 Valor: R$ 30,00\nInsta: @ana.gata\nContato: ana@exemplo.com\nhttps://t.me/+abcd123";

test("limpeza completa deixa só o título e some com as linhas de contato e preço inteiras", () => {
  assert.equal(L.limpar(ORIGINAL, [], TUDO), "🔥 Vídeo exclusivo da Ana");
});
test("cada opção age sozinha e o resto do texto fica intacto", () => {
  assert.equal(L.limpar(ORIGINAL, [], { mencoes: true }).includes("@ana"), false);
  assert.equal(L.limpar(ORIGINAL, [], { mencoes: true }).includes("(11) 99999-8888"), true);
  const semValor = L.limpar(ORIGINAL, [], { valores: true }); assert.equal(semValor.includes("R$"), false); assert.equal(semValor.includes("@ana.gata"), true);
  const semTel = L.limpar("Pack com 120 fotos e 30 vídeos. Fale: +55 (11) 98888-7777", [], { telefones: true }); assert.equal(semTel.includes("98888"), false); assert.ok(semTel.includes("120 fotos e 30 vídeos"));
  assert.equal(L.limpar("fotos em ana@exemplo.com e @ana", [], { emails: true }), "fotos em  e @ana".replace("  ", " "));
  assert.equal(L.limpar("Pack novo www.site.com/x e https://t.me/canal", [], { links: true }), "Pack novo");
  assert.equal(L.limpar("Veja www.site.com/x", [], { links: true }), ""); // linha só de chamada para o link some inteira
});
test("manter só o título usa a primeira linha que sobrar", () => {
  assert.equal(L.limpar("\nTítulo A\nlinha dois\nlinha três", [], { soTitulo: true }), "Título A");
  assert.equal(L.limpar("💰 R$ 50\nTítulo B\nmais", [], { valores: true, soTitulo: true }), "Título B");
});
test("números do texto que não são telefone nem preço não são tocados", () => {
  assert.equal(L.limpar("Lançamento 2025 com 10 vídeos de 4K", [], TUDO), "Lançamento 2025 com 10 vídeos de 4K");
});
test("entidades do Telegram: menção por nome e link escondido atrás de palavra são removidos", () => {
  const t = "Título\nFale com Ana\nClique aqui";
  const r = L.limpar(t, [{ _: "messageEntityMentionName", offset: 16, length: 3 }, { _: "messageEntityTextUrl", offset: 27, length: 4, url: "https://wa.me/1" }], { mencoes: true, links: true });
  assert.equal(r, "Título");
});
test("montar junta o texto fixo ao fim e respeita 1024 caracteres sem estourar", () => {
  assert.equal(L.montar("Título", [], TUDO, "Siga o canal"), "Título\n\nSiga o canal");
  const longo = ("palavra ".repeat(200)).trim(), m = L.montar(longo, [], {}, "Texto final");
  assert.ok(m.length <= 1024); assert.ok(m.endsWith("Texto final"));
  assert.equal(L.montar("Só isto", [], {}, ""), "Só isto"); assert.equal(L.montar("", [], TUDO, ""), "");
  assert.deepEqual({ ...L.normalizarOpcoes({ links: true, lixo: 1 }) }, { mencoes: false, links: true, telefones: false, emails: false, valores: false, soTitulo: false });
  assert.deepEqual({ ...L.normalizarOpcoes() }, { mencoes: false, links: false, telefones: false, emails: false, valores: false, soTitulo: false });
});
