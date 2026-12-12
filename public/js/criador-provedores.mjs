// Provedor do código no Criador: preço e estoque reais de cada fornecedor, compra
// do número no SMS Bear e entrega do código que chega por SMS para o auxiliar local.
// O token do fornecedor nunca passa por aqui: o painel só usa as rotas do servidor.
import { numeroSms } from "./maturador-lote.mjs";

export const reais = (centavos) =>
  Number.isInteger(centavos) && centavos >= 0 ? `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}` : "—";

// Os três jeitos de receber o código do cadastro.
export const PROVEDORES = [
  {
    id: "gmail",
    nome: "Meu Gmail / Outlook",
    resumo: "Você cola os e-mails e senhas",
    detalhe: "A caixa precisa estar conectada neste Chrome (ou a senha de app informada).",
    servico: false,
  },
  {
    id: "smsbear",
    nome: "SMS Bear · número",
    resumo: "Número de telefone para o Instagram & Threads",
    detalhe: "O número entra na lista e o código do Instagram chega pela API, sem caixa de entrada.",
    servico: true,
  },
  {
    id: "sms",
    nome: "Hydra · e-mail comprado",
    resumo: "E-mail pronto, código pela API",
    detalhe: "Compra um e-mail novo por conta; o código chega pela API do Hydra SMS.",
    servico: true,
  },
];

export const NOME_PROVEDOR = Object.fromEntries(PROVEDORES.map((p) => [p.id, p.nome]));
export const SERVICO_INSTAGRAM = "instagram";
export const PAIS_INSTAGRAM = "brazil";

const centavos = (v) => (Number.isInteger(v) && v >= 0 ? v : null);

// Consulta os três fornecedores sem deixar um erro derrubar a tela.
export async function lerProvedores(api) {
  const [estado, saldo, sms, email] = await Promise.allSettled([
    api("hydrasms/estado"),
    api("hydrasms/saldo"),
    api(`hydrasms/sms/precos?service=${SERVICO_INSTAGRAM}&country=${PAIS_INSTAGRAM}`),
    api("hydrasms/email/precos?uso=cadastro&domain=mail.com"),
  ]);
  const e = estado.status === "fulfilled" ? estado.value || {} : {};
  const oferta = (sms.status === "fulfilled" ? sms.value?.precos || [] : []).find(
    (p) => p.service === SERVICO_INSTAGRAM && p.country === PAIS_INSTAGRAM
  );
  const mail = email.status === "fulfilled" ? email.value || {} : {};
  return {
    em: Date.now(),
    smsbear: {
      configurado: e.configurado === true,
      saldo: saldo.status === "fulfilled" ? centavos(saldo.value?.centavos) : null,
      centavos: centavos(oferta?.centavos),
      estoque: Number.isInteger(oferta?.estoque) ? oferta.estoque : null,
      servico: SERVICO_INSTAGRAM,
      pais: PAIS_INSTAGRAM,
    },
    hydraEmail: {
      configurado: e.configurado === true,
      centavos: centavos(mail.centavos),
      disponivel: mail.disponivel === true,
    },
  };
}

// Preço unitário do provedor escolhido (null = ainda consultando / indisponível).
export function precoDo(provedor, dados) {
  if (provedor === "smsbear") return dados?.smsbear?.centavos ?? null;
  if (provedor === "sms") return dados?.hydraEmail?.centavos ?? null;
  return 0;
}

export function totalDo(provedor, dados, quantidade) {
  const preco = precoDo(provedor, dados);
  const n = Math.max(0, Number(quantidade) || 0);
  return preco === null ? null : preco * n;
}

// Números comprados no SMS Bear. Cada compra tem chave própria: repetir o clique
// não cobra de novo e o pedido existente é devolvido.
export async function comprarNumero({ api, chave }) {
  const r = await api("hydrasms/sms/comprar", {
    metodo: "POST",
    corpo: { uso: "cadastro", tipo: "sms", service: SERVICO_INSTAGRAM, country: PAIS_INSTAGRAM, chave },
  });
  const numero = numeroSms(r?.numero);
  if (numero) return { ...r, numero };
  // Sem número ainda: o pedido foi aberto e o fornecedor devolve o número em instantes.
  const limite = Date.now() + 60000;
  let pedido = r;
  while (!numeroSms(pedido?.numero) && pedido?.id && Date.now() < limite && !["recusado", "refund", "canceled", "failed"].includes(String(pedido.status))) {
    await new Promise((ok) => setTimeout(ok, 2500));
    pedido = await api(`hydrasms/sms/pedido/${encodeURIComponent(pedido.id)}`).catch(() => null);
    if (!pedido) break;
    const achado = numeroSms(pedido.numero);
    if (achado) return { ...pedido, numero: achado };
    if (["recusado", "refund", "canceled", "failed"].includes(String(pedido.status))) break;
  }
  throw Error(pedido?.mensagem || "O SMS Bear não devolveu o número desta compra. Confira o pedido na aba Hydra SMS.");
}

const SEM_CODIGO = new Set(["recusado", "refund", "canceled", "failed", "expired", "cancelado"]);

// Código do Instagram que chegou por SMS no número desta conta.
export async function codigoDoNumero({ api, numero }) {
  const alvo = numeroSms(numero);
  if (!alvo) throw Error("Número inválido para consultar o SMS.");
  const { pedidos } = await api("hydrasms/pedidos");
  const pedido = (pedidos || [])
    .filter((p) => numeroSms(p.numero) === alvo && p.tipo === "sms")
    .sort((a, b) => String(b.criadoEm || "").localeCompare(String(a.criadoEm || "")))[0];
  if (!pedido) throw Error(`Não achei a compra do número ${alvo} no Hydra SMS. Confira a aba Hydra SMS.`);
  if (SEM_CODIGO.has(String(pedido.status))) {
    return { encerrado: true, nota: `O pedido do número ${alvo} foi encerrado (${pedido.status}). Compre outro número para esta conta.` };
  }
  const detalhe = await api(`hydrasms/sms/pedido/${encodeURIComponent(pedido.id)}`);
  const lista = Array.isArray(detalhe.codigos) ? detalhe.codigos : [];
  // O mesmo número pode receber SMS de outros serviços: prefere a mensagem do Instagram.
  const doInstagram = lista.filter((c) => /instagram|threads/i.test(String(c?.texto || "")));
  const codigo = String((doInstagram.length ? doInstagram : lista).at(-1)?.codigo || detalhe.codigo || "").trim();
  if (/^\d{4,8}$/.test(codigo)) return { codigo, pedido: detalhe.id, numero: alvo };
  return { esperando: true, pedido: detalhe.id, numero: alvo, nota: `Aguardando o SMS do Instagram para o número ${alvo}…` };
}

// Aviso do auxiliar local: este número ainda não recebeu o código.
export async function prepararNumero({ api, numero }) {
  const alvo = numeroSms(numero);
  if (!alvo) throw Error("Número inválido para o cadastro.");
  const { pedidos } = await api("hydrasms/pedidos");
  const pedido = (pedidos || []).find((p) => numeroSms(p.numero) === alvo && p.tipo === "sms" && !SEM_CODIGO.has(String(p.status)));
  if (!pedido) throw Error(`Não achei a compra do número ${alvo} no Hydra SMS.`);
  return { pronto: true, nota: `Número ${alvo} aguardando o SMS do Instagram.` };
}
