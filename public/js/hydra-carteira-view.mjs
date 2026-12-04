// Cartão do saldo do Hydra SMS: recarga por Pix e, para o administrador, a NxGate que recebe.
const brl = (c) => (Number(c || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function vCarteira({ saldo, recarga, admin, integracoes = [], recebedor = "" }, esc) {
  if (admin) {
    const ops = integracoes.filter((i) => (i.provedor || "nxgate") === "nxgate" && i.ambiente === "producao" && i.ativa);
    return `<section class="cartao secao hs-carteira"><h2>Receber recargas</h2><p class="ajuda">As recargas das outras pessoas caem na NxGate escolhida aqui. Você, como administrador, compra o Gmail sem cobrança do saldo.</p>${ops.length
      ? `<div class="hs-campos"><label class="hs-campo">NxGate que recebe<select id="hsRecebedor">${recebedor ? "" : `<option value="">Escolha…</option>`}${ops.map((i) => `<option value="${esc(i.id)}"${i.id === recebedor ? " selected" : ""}>${esc(i.nome || i.id)}</option>`).join("")}</select></label><div class="hs-campo hs-btn"><button type="button" class="btn prim" data-hs="recebedor">Salvar</button></div></div>`
      : `<p class="hs-erro">Conecte uma conta NxGate em produção nas integrações de pagamento.</p>`}</section>`;
  }
  return `<section class="cartao secao hs-carteira"><h2>Seu saldo <strong>${saldo == null ? "…" : brl(saldo)}</strong></h2>${recarga
    ? `<p class="hs-espera"><i></i>Aguardando o pagamento de ${brl(recarga.centavos)}. O saldo entra sozinho.</p>${recarga.qr ? `<img class="hs-qr" alt="QR Code do Pix" src="${esc(recarga.qr)}">` : ""}<div class="hs-linha"><code>${esc(recarga.codigo)}</code><button type="button" class="btn sm prim" data-hs="copiar" data-valor="${esc(recarga.codigo)}">Copiar Pix</button></div><button type="button" class="btn sm" data-hs="recarga-fechar">Fazer outro valor</button>`
    : `<p class="ajuda">Recarregue por Pix. O saldo serve para as compras aqui na plataforma.</p><div class="hs-chips">${[500, 1000, 2000].map((v) => `<button type="button" class="hs-chip" data-hs="recarregar" data-centavos="${v}">${brl(v)}</button>`).join("")}</div><div class="hs-campos"><label class="hs-campo">Outro valor (R$)<input id="hsValor" type="number" min="1.50" max="1000" step="0.01" placeholder="1,50"></label><div class="hs-campo hs-btn"><button type="button" class="btn prim" data-hs="recarregar">Gerar Pix</button></div></div>`}</section>`;
}
