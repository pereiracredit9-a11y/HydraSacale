import test from "node:test";
import assert from "node:assert/strict";
import { vVendas } from "../public/js/telegram-dados-view.mjs";

test("Minhas vendas mostra moedas separadas, estados filtráveis e escapa nomes", () => {
  const est = {
    fase: "ok", buscando: false, periodo: "30d", serie: "receitaCentavos",
    dados: {
      totais: { transacoes: 2, receitaCentavos: 1990 },
      financeiro: { ultimas: [
        { botNome: "Bot A", plano: "Mensal", comprador: "<script>ruim</script>", status: "pago", centavos: 1990, moeda: "BRL", data: "2026-12-04T12:00:00Z", acesso: true },
        { botNome: "Bot B", plano: "Premium", comprador: "Bia", status: "pendente", centavos: 2500, moeda: "USD", data: "2026-12-04T12:00:00Z", acesso: false },
      ] },
    },
  };
  const html = vVendas(est);
  assert.match(html, /data-venda-status="pago"/);
  assert.match(html, /data-venda-status="pendente"/);
  assert.match(html, /US\$\s*25,00/);
  assert.match(html, /R\$\s*19,90/);
  assert.doesNotMatch(html, /<script>ruim<\/script>/);
  assert.match(html, /&lt;script&gt;ruim&lt;\/script&gt;/);
});
