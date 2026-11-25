import test from "node:test";
import assert from "node:assert/strict";
import { renderBio } from "../public/js/bio-template.mjs";
const base = { nome: "Ana", slug: "ana", botoes: [{ id: "m", titulo: "1 mês", tipo: "pix", centavos: 1990, ativo: true }] };
const previa = (curtidas) => ({ id: "p-1", url: "https://exemplo.com/a.jpg", tipo: "imagem", ofuscacao: 30, processada: true, curtidas });
test("a curtida escrita pela pessoa aparece na prévia, do jeito que ela digitou", () => {
  const html = renderBio({ ...base, previas: [previa("1233")] });
  assert.match(html, /<footer class="bio-post-curtidas">[\s\S]*<span>1233<\/span>/);
});
test("sem curtida preenchida a prévia não mostra o contador e o texto é escapado", () => {
  assert.doesNotMatch(renderBio({ ...base, previas: [previa("")] }), /bio-post-curtidas">/);
  assert.match(renderBio({ ...base, previas: [previa("<b>")] }), /<span>&lt;b&gt;<\/span>/);
});
