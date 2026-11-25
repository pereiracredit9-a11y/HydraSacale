// Selo de confiança: ao tocar no ícone do topo da página, abre um cartão com credibilidade, entrega e pagamento.
// Só afirma o que o checkout realmente faz (Pix confirmado automaticamente, entrega após a confirmação).
const ITENS = [
  ["Credibilidade", "Página oficial do criador, com os planos e preços exibidos de forma clara antes de qualquer pagamento."],
  ["Pagamento seguro", "O pagamento é feito por Pix e confirmado automaticamente. Você confere o valor antes de pagar."],
  ["Entrega garantida", "Depois da confirmação do Pix, o acesso ao conteúdo é liberado conforme o plano escolhido."],
  ["Acesso imediato", "Sem espera: a liberação acontece assim que o pagamento é aprovado."],
  ["Suporte", "Teve qualquer problema com a compra? Fale com o criador pelos canais da página."],
];
const SELO = '<svg class="bio-conf-confianca-icone" viewBox="0 0 1200 1200" aria-hidden="true"><defs><linearGradient id="bscg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b9bff"/><stop offset="1" stop-color="#1f5fe0"/></linearGradient></defs><polygon fill="url(#bscg)" points="669,79 774,180 920,183 961,323 1085,399 1051,541 1121,669 1020,774 1017,920 877,961 801,1085 659,1051 531,1121 426,1020 280,1017 239,877 115,801 149,659 79,531 180,426 183,280 323,239 399,115 541,149"/><polygon fill="#fff" points="372,618 427,566 535,675 775,444 827,497 535,780"/></svg>';

export const vSeloConfianca = () => `<dialog class="bio-conf-modal" id="bioConfModal" aria-labelledby="bioConfTitulo"><div class="bio-conf-card">
  <button type="button" class="bio-conf-fechar" data-bio-conf-fechar aria-label="Fechar">×</button>
  ${SELO}<h2 id="bioConfTitulo">Compra segura e verificada</h2><p class="bio-conf-sub">Veja como a sua compra é protegida nesta página.</p>
  <ul class="bio-conf-lista">${ITENS.map(([t, d]) => `<li><i aria-hidden="true">✓</i><div><b>${t}</b><span>${d}</span></div></li>`).join("")}</ul>
  <button type="button" class="bio-conf-ok" data-bio-conf-fechar>Entendi</button></div></dialog>`;

export function iniciarSeloConfianca(doc = document) {
  doc.addEventListener("click", (ev) => {
    const modal = doc.getElementById("bioConfModal");
    if (!modal) return;
    if (ev.target.closest("[data-bio-conf]")) { ev.preventDefault(); if (typeof modal.showModal === "function" && !modal.open) modal.showModal(); return; }
    if (ev.target.closest("[data-bio-conf-fechar]") || ev.target === modal) modal.close();   // clicar fora do cartão também fecha
  });
}
