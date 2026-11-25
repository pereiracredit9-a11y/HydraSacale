import test from "node:test";
import assert from "node:assert/strict";
import { vSeloConfianca, iniciarSeloConfianca } from "../public/js/bio-selo-confianca.mjs";
import { renderBio } from "../public/js/bio-template.mjs";

const base = { nome: "Ana", slug: "ana", botoes: [{ id: "m", titulo: "1 mês", tipo: "pix", centavos: 1990, ativo: true }] };

test("o cartão identifica a revisão da equipe e informa pagamento, entrega e suporte", () => {
  const html = vSeloConfianca();
  for (const t of ["Perfil aprovado pela equipe", "Planos e preços", "Pagamento e entrega", "Entrega do conteúdo", "Suporte"]) assert.match(html, new RegExp(t));
  assert.doesNotMatch(html,/aprovado pel[ao] Privacy|fiscalizado|Seu Estúdio|Entrega garantida|Acesso imediato/);
  assert.match(html, /<dialog[^>]*id="bioConfModal"/);
});

test("o ícone do topo vira botão que abre o selo, nas duas marcas, e a palavra segue como link", () => {
  for (const marca of ["privacy", "hydra"]) {
    const html = renderBio({ ...base, marca });
    assert.match(html, /<button type="button" class="bio-marca-btn" data-bio-conf aria-haspopup="dialog"/);
    assert.match(html, /<a class="bio-marca-link" href="#perfil"/);
    assert.match(html, /id="bioConfModal"/);
  }
});

test("tocar no ícone abre o selo e tocar em Entendi ou fora fecha", () => {
  let aberto = false, ouvinte;
  const modal = { open: false, closest: () => null, showModal() { this.open = true; aberto = true; }, close() { this.open = false; } };
  const doc = { addEventListener: (_, f) => { ouvinte = f; }, getElementById: () => modal };
  iniciarSeloConfianca(doc);
  const alvo = (sel) => ({ target: { closest: (s) => (s === sel ? {} : null) }, preventDefault() {} });
  ouvinte(alvo("[data-bio-conf]")); assert.ok(aberto && modal.open);
  ouvinte(alvo("[data-bio-conf-fechar]")); assert.equal(modal.open, false);
  modal.open = true; ouvinte({ target: modal, preventDefault() {} }); assert.equal(modal.open, false);
});
