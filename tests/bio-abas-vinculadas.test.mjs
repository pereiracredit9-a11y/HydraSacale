import test from "node:test";
import assert from "node:assert/strict";
import { renderBio } from "../public/js/bio-template.mjs";
import { normalizarCrescimento } from "../public/js/bio-growth-config.mjs";
const base = { nome: "Ana", slug: "ana", botoes: [{ id: "m", titulo: "1 mês", tipo: "pix", centavos: 1990, ativo: true }], previas: [{ id: "p-1", url: "https://exemplo.com/a.jpg", tipo: "imagem", ofuscacao: 30, processada: true }] };
const abas = (html) => (html.match(/<nav class="bio-abas"[\s\S]*?<\/nav>/) || [""])[0];
test("as abas usam os números digitados pela pessoa", () => {
  const a = abas(renderBio({ ...base, abas: { ativo: true, postagens: 120, midias: 45 } }));
  assert.match(a, /120 Postagens/); assert.match(a, /45 Mídias/);
});
test("vinculado: Mídias = fotos + vídeos e Postagens = fotos + vídeos + bloqueados", () => {
  const a = abas(renderBio({ ...base, abas: { ativo: true, vinculado: true, postagens: 1, midias: 1 }, midias: { ativo: true, fotos: 10, videos: 5, bloqueados: 7, curtidas: "1K" } }));
  assert.match(a, /22 Postagens/); assert.match(a, /15 Mídias/);
});
test("o campo vinculado é guardado na configuração", () => {
  assert.equal(normalizarCrescimento({ abas: { vinculado: true } }).abas.vinculado, true);
  assert.equal(normalizarCrescimento({}).abas.vinculado, false);
});
