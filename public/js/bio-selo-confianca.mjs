import {normalizarAvaliacoes} from './bio-reviews.mjs';
// Revisão declarada pelo responsável: não representa certificação da empresa Privacy.
const SELO = '<svg class="bio-conf-confianca-icone" viewBox="0 0 1200 1200" aria-hidden="true"><defs><linearGradient id="bscg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b9bff"/><stop offset="1" stop-color="#1f5fe0"/></linearGradient></defs><polygon fill="url(#bscg)" points="669,79 774,180 920,183 961,323 1085,399 1051,541 1121,669 1020,774 1017,920 877,961 801,1085 659,1051 531,1121 426,1020 280,1017 239,877 115,801 149,659 79,531 180,426 183,280 323,239 399,115 541,149"/><polygon fill="#fff" points="372,618 427,566 535,675 775,444 827,497 535,780"/></svg>';

export const vSeloConfianca = (c={}) => {
 const a=normalizarAvaliacoes(c.avaliacoes),itens=[
  ["Planos e preços","Os planos e valores aparecem antes de continuar para o pagamento."],
  ["Pagamento e entrega","Confira o valor e o recebedor no aplicativo do banco antes de pagar."],
  ["Entrega do conteúdo",c.pagamento?.provedor==='nxgate'&&c.entregavel?.tipo&&c.entregavel.tipo!=='nenhum'?"O conteúdo é entregue após a confirmação do pagamento, conforme o plano escolhido.":"Consulte o responsável pelo perfil para confirmar o prazo e a forma de entrega."],
  ["Suporte","Fale com o responsável pelo perfil pelos canais disponíveis na página."],
 ];
 return `<dialog class="bio-conf-modal" id="bioConfModal" aria-labelledby="bioConfTitulo"><div class="bio-conf-card">
  <button type="button" class="bio-conf-fechar" data-bio-conf-fechar aria-label="Fechar">×</button>
  <div class="bio-conf-marca">${c.marca==='privacy'?'privacy':'hydra'}<i>.</i></div>${SELO}<h2 id="bioConfTitulo">Perfil aprovado pela equipe</h2><p class="bio-conf-sub">A equipe responsável por esta página confirmou a revisão do perfil.</p>
  ${a.ativo&&a.confirmo&&a.nota>0&&a.total>0?`<div class="bio-conf-avaliacao"><span aria-hidden="true">★★★★★</span><b>${a.nota.toLocaleString('pt-BR',{minimumFractionDigits:1})}/5</b><small>${a.total.toLocaleString('pt-BR')} avaliações</small></div>`:''}
  <ul class="bio-conf-lista">${itens.map(([t, d]) => `<li><i aria-hidden="true">✓</i><div><b>${t}</b><span>${d}</span></div></li>`).join("")}</ul>
  <p class="bio-conf-responsavel">A aprovação é da equipe responsável por esta página.</p><button type="button" class="bio-conf-ok" data-bio-conf-fechar>Entendi</button></div></dialog>`;
};

export function iniciarSeloConfianca(doc = document) {
  doc.addEventListener("click", (ev) => {
    const modal = doc.getElementById("bioConfModal");
    if (!modal) return;
    if (ev.target.closest("[data-bio-conf]")) { ev.preventDefault(); if (typeof modal.showModal === "function" && !modal.open) modal.showModal(); return; }
    if (ev.target.closest("[data-bio-conf-fechar]") || ev.target === modal) modal.close();   // clicar fora do cartão também fecha
  });
}
