// Lote de contas com Gmail Sirius: 1 Gmail comprado rende 5 contas Instagram.
// Antes de iniciar: quantos Gmails comprar (descontando os salvos com usos sobrando), preço e total, numa autorização só.
// Durante o lote: a conta da vez reaproveita o último Gmail enquanto ele tiver uso; acabou, compra o próximo,
// sem passar do teto autorizado nem do preço visto. Faltou estoque, saldo ou o preço mudou: pausa sem comprar.
export const USOS_POR_GMAIL = 5;
// 30/40/50 só aparecem quando a extensão nova libera (limiteContas = 50).
export const OPCOES_CONTAS = [5, 10, 15, 20, 25, 30, 40, 50];
export const opcoesContas = (limite = limiteContas()) => OPCOES_CONTAS.filter((n) => n <= 25 || n <= limite);
// Lotes acima de 20 dependem da extensão nova (Funil). Até ela sair, o painel segura em 20.
export const VERSAO_LOTE_50 = "1.1.0"; // o Companion 1.1 já aceita listas de até 50 contas
const partes = (v) => String(v || "").split(".").map((n) => parseInt(n, 10) || 0);
export function versaoAtende(versao, minima) {
  if (!minima || !versao) return false;
  const a = partes(versao), b = partes(minima);
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  return true;
}
// A numeração recomeçou em 1.0 no rebrand: as antigas 4.x são anteriores e ficam em 20.
export const limiteContas = (versao = globalThis.document?.documentElement?.dataset?.estudioCompanion) => (versaoAtende(versao, VERSAO_LOTE_50) && partes(versao)[0] < 4 ? 50 : 20);
export const quantidadeSirius = (n, limite = limiteContas()) => Math.min(limite, Math.max(1, Math.trunc(Number(n)) || 1));

const mesmo = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const provisorio = (email) => /^comprar-\d+@mail\.com$/i.test(String(email || ""));

// salvos: lista de emailsSiriusSalvos (com uso.restantes e expirado). Os com usos sobrando entram primeiro.
export function planoGmails(n, salvos = []) {
  let falta = Math.max(0, Math.trunc(Number(n)) || 0);
  const aproveitar = [];
  for (const p of salvos || []) {
    if (falta <= 0) break;
    const restantes = Math.max(0, Math.min(USOS_POR_GMAIL, Number(p?.uso?.restantes) || 0));
    if (!p?.email || p.expirado || !restantes) continue;
    const usar = Math.min(restantes, falta);
    aproveitar.push({ email: p.email, usar, criadas: USOS_POR_GMAIL - restantes });
    falta -= usar;
  }
  return { contas: Math.max(0, Math.trunc(Number(n)) || 0), aproveitar, comprar: Math.ceil(falta / USOS_POR_GMAIL) };
}
// Gmails Sirius que já estão na lista do painel (comprados pelo Hydra) contam como salvos, mesmo antes de a lista de pedidos carregar.
export function comListados(salvos = [], contas = []) {
  const lista = [...(salvos || [])];
  for (const c of contas || []) if (c?.email && /@gmail\.com$/i.test(c.email) && !lista.some((p) => mesmo(p.email, c.email))) lista.push({ email: c.email, uso: { restantes: USOS_POR_GMAIL } });
  return lista;
}
// Tempo médio do lote: cadastro + foto/bio (~5 min) + navegação configurada, uma conta depois da outra.
export const MINUTOS_FIXOS_CONTA = 5;
export function tempoLote(n, minutosNavegacao) {
  const porConta = MINUTOS_FIXOS_CONTA + Math.max(0, Number(minutosNavegacao) || 0), total = Math.round(Math.max(0, Math.trunc(Number(n)) || 0) * porConta);
  return { porConta, total, texto: total < 60 ? total + " min" : Math.floor(total / 60) + "h" + (total % 60 ? String(total % 60).padStart(2, "0") : "") };
}
export const totalPlano = (plano, centavos) => (Number.isInteger(centavos) && centavos >= 0 ? plano.comprar * centavos : null);

// Contas do lote: primeiro os Gmails salvos (cada um até o que sobra), depois os endereços provisórios a comprar.
export function contasDoPlano(plano, provisorias) {
  const contas = [];
  for (const a of plano.aproveitar) for (let i = 0; i < a.usar; i++) contas.push({ email: a.email, hydra: true, pulaLogin: true, usoAntes: a.criadas });
  return [...contas, ...provisorias.slice(0, Math.max(0, plano.contas - contas.length))];
}

// Conta "indice" do lote: reaproveita o último Gmail Sirius usado antes dela enquanto ele tiver uso; senão compra.
// autorizacao: {max, centavos}; compradas: quantos Gmails este lote já comprou; jaPedido: esta conta já tem compra em andamento (mesma chave).
// fechados: Gmails cujo pedido a Sirius encerrou/cancelou; nunca são reaproveitados (a conta compra outro).
export function decisaoGmail(contas, indice, { autorizacao, compradas = 0, jaPedido = false, usoAntes = {}, fechados = new Set() } = {}) {
  const antes = (contas || []).slice(0, indice).filter((c) => c?.email && !provisorio(c.email) && c.hydra);
  const ultimo = antes.at(-1);
  if (ultimo && !fechados.has(String(ultimo.email).trim().toLowerCase())) {
    const k = String(ultimo.email).trim().toLowerCase();
    const usados = antes.filter((c) => mesmo(c.email, ultimo.email)).length + (Number(usoAntes[k] ?? antes.find((c) => mesmo(c.email, ultimo.email))?.usoAntes) || 0);
    if (usados < USOS_POR_GMAIL) return { acao: "reutilizar", email: ultimo.email };
  }
  if (jaPedido) return { acao: "comprar", centavos: autorizacao?.centavos };
  if (!autorizacao || !Number.isInteger(autorizacao.max)) return { acao: "pausar", motivo: "Autorize a compra dos Gmails antes de continuar. Nada foi comprado." };
  if (compradas >= autorizacao.max) return { acao: "pausar", motivo: "Chegou ao limite autorizado de " + autorizacao.max + " Gmail(s). Nada mais foi comprado." };
  return { acao: "comprar", centavos: autorizacao.centavos };
}

// Autorização e compras do lote ficam no navegador, presas ao id do lote (retomar respeita o que já foi comprado).
export function guardaLote(storage, jobId) {
  const kA = "sirius-autorizacao-" + jobId, kC = "sirius-compradas-" + jobId, kU = "sirius-uso-antes-" + jobId;
  const ler = (k, padrao) => { try { const v = JSON.parse(storage?.getItem(k) || "null"); return v ?? padrao; } catch { return padrao; } };
  return {
    autorizacao: () => ler(kA, null),
    autorizar: (a, aproveitar = []) => { storage?.setItem(kA, JSON.stringify({ max: a.max, centavos: a.centavos })); storage?.setItem(kU, JSON.stringify(Object.fromEntries(aproveitar.map((x) => [String(x.email).trim().toLowerCase(), x.criadas])))); },
    usoAntes: () => ler(kU, {}) || {},
    compradas: () => (ler(kC, []) || []).length,
    comprou: (indice) => { const l = new Set(ler(kC, [])); l.add(indice); storage?.setItem(kC, JSON.stringify([...l])); },
    // Pedido estornado pela Sirius não conta no limite autorizado do lote.
    estornou: (indice) => { const l = new Set(ler(kC, [])); if (l.delete(indice)) storage?.setItem(kC, JSON.stringify([...l])); },
    cancelar: () => { storage?.removeItem(kA); },
  };
}
// Falhas em que o lote para sem comprar (e espera a pessoa).
export const motivoPausa = (msg) => /sem disponibilidade|out_of_stock|estoque|pre[çc]o .*mudou|price_changed|saldo insuficiente/i.test(String(msg || ""));

export const textoAutorizacao = (plano, centavos, reais) => {
  const total = totalPlano(plano, centavos);
  if (!plano.comprar) return "Autorizar e iniciar: usar os Gmails salvos (nenhuma compra)";
  return "Autorizar e iniciar: comprar até " + plano.comprar + " Gmail" + (plano.comprar === 1 ? "" : "s") + (total === null ? "" : ", total " + reais(total));
};
