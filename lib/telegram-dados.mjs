// Painel de DADOS e FINANCEIRO dos bots de Telegram (GET /api/telegram/dados).
// Este arquivo só agrega: recebe bots, leads e pedidos já lidos (paginados no store) e devolve o contrato do painel.
// Função pura: testável sem banco e igual na nuvem e no modo local.
//
// Definições usadas (todas dentro da janela [desde, ate]):
// - starts: leads criados no período (uma pessoa = um lead por bot; reinícios com /start não somam de novo).
// - pixGerados: pedidos em BRL (Pix) criados no período. Pedidos em outra moeda (Revolut, "rvl:XXX:") não são Pix.
// - pixPagos: dos Pix gerados no período, quantos já estão pagos. conversaoPct = pixPagos / pixGerados.
// - vendas: pedidos pagos no período (data do pagamento, pago_em), em qualquer moeda; inclui renovações.
// - receitaCentavos: soma só das vendas em BRL. ticketMedioCentavos = receita / vendas em BRL.
// - abandono: leads que iniciaram no período e não pagaram nada. Isso é exatamente
//   (geraram Pix e não pagaram) + (iniciaram e não geraram Pix), sem contar ninguém duas vezes.
//   "Pagou" = tem pedido pago (em qualquer data posterior) ou estado.pago no lead. abandonoPct = abandono / starts.
// - followups: campanhas de remarketing enviadas (estado.rmk[campanha] = data do envio) + follow-ups automáticos
//   do fluxo (estado.fupDias, contados por dia desde a versão que passou a registrá-los; envios anteriores não têm registro).
// - pendentes: Pix (BRL) gerados no período, ainda "waiting" e com menos de PIX_VALIDADE_MS de vida.
//   O pedido não guarda a validade do gateway; 24 h é a regra adotada aqui (ajuste em um só lugar).
export const PERIODOS = { hoje: 1, "7d": 7, "30d": 30, "90d": 90, tudo: 0 };
export const PERIODO_PADRAO = "30d";
export const PIX_VALIDADE_MS = 24 * 3600_000;
export const LIM_ULTIMAS = 100;
export const LIM_LEADS = 200_000, LIM_PEDIDOS = 200_000; // teto de leitura paginada; se for atingido, a resposta avisa (incompleto).
const FUSO_MS = 3 * 3600_000; // Brasília (UTC-3, sem horário de verão)
const DIA_MS = 86400_000;

export const diaBR = (ms) => new Date(ms - FUSO_MS).toISOString().slice(0, 10);
const inicioDiaBR = (ms) => Date.parse(diaBR(ms) + "T00:00:00.000Z") + FUSO_MS;
const ms = (iso) => { const v = Date.parse(iso || ""); return Number.isFinite(v) ? v : NaN; };
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
export const moedaDoPedido = (p) => /^rvl:([A-Z]{3}):/.exec(p?.transaction_id || "")?.[1] || "BRL";

// Período pedido -> janela em ISO. "hoje", "7d", "30d" e "90d" começam à meia-noite de Brasília (o dia de hoje conta).
export function janela(periodo, agora = Date.now()) {
  const p = Object.hasOwn(PERIODOS, periodo) ? periodo : PERIODO_PADRAO, dias = PERIODOS[p];
  const desde = dias ? new Date(inicioDiaBR(agora) - (dias - 1) * DIA_MS).toISOString() : null;
  return { periodo: p, desde, ate: new Date(agora).toISOString() };
}

// Follow-up automático enviado: conta por dia de Brasília em estado.fupDias (guarda os últimos 120 dias).
export function registrarFollowup(estado, agora = Date.now()) {
  const d = { ...(estado.fupDias || {}) }, k = diaBR(agora);
  d[k] = (Number(d[k]) || 0) + 1;
  const chaves = Object.keys(d).sort();
  for (const c of chaves.slice(0, Math.max(0, chaves.length - 120))) delete d[c];
  estado.fupDias = d;
  return estado;
}

// Nome do plano de um pedido a partir do fluxo compilado do bot (o pedido só guarda etapa e valor).
export function nomePlano(p, comp) {
  if (p.etapa === -1) return "Renovação";
  const nos = comp?.grafo?.nos;
  if (Array.isArray(nos)) {
    const n = nos[p.etapa];
    if (n?.tipo === "pix" && n.centavos === p.centavos && n.nome) return n.nome;
    const outro = nos.find((x) => x?.tipo === "pix" && x.centavos === p.centavos && x.nome);
    return outro?.nome || "Plano sem nome";
  }
  const e = comp?.etapas?.[p.etapa], itens = e?.itens || [];
  const exato = itens.find((i) => i.centavos === p.centavos);
  if (exato?.nome) return exato.nome;
  if (e?.bump) { const b = itens.find((i) => i.centavos + e.bump.centavos === p.centavos); if (b?.nome) return b.nome + " + " + (e.bump.nome || "adicional"); }
  if (e?.centavos === p.centavos && e?.nome) return e.nome;
  return "Plano sem nome";
}

const statusPedido = (p, agora) => (p.status === "paid" ? "pago" : agora - ms(p.criado_em) < PIX_VALIDADE_MS ? "pendente" : "expirado");

export function agregarDados({ owner, periodo, desde, ate, agora = Date.now(), bots = [], leads = [], pedidos = [], planoDe = () => "Plano sem nome", incompleto = false }) {
  const ini = desde ? ms(desde) : -Infinity, fim = ms(ate);
  const noPeriodo = (iso) => { const v = ms(iso); return v >= ini && v <= fim; };
  // Isolamento: mesmo que a leitura traga algo de outra conta, nada fora do dono entra na conta.
  const meusBots = bots.filter((b) => b.usuario_id === owner), idsBots = new Set(meusBots.map((b) => b.id));
  const meus = (r) => r.usuario_id === owner && idsBots.has(r.bot_id);
  const ls = leads.filter(meus), ps = pedidos.filter(meus);

  const pagantes = new Set(ps.filter((p) => p.status === "paid").map((p) => p.lead_id));
  const porBot = new Map(meusBots.map((b) => [b.id, { botId: b.id, nome: b.nome || "", username: b.username || "", starts: 0, pixGerados: 0, vendas: 0, receitaCentavos: 0 }]));
  const serie = new Map(), diaDe = (iso) => { const k = diaBR(ms(iso)); let d = serie.get(k); if (!d) serie.set(k, (d = { dia: k, starts: 0, pixGerados: 0, vendas: 0, receitaCentavos: 0 })); return d; };
  const t = { starts: 0, abandono: 0, abandonoPct: 0, pixGerados: 0, pixPagos: 0, conversaoPct: 0, followups: 0, vendas: 0, receitaCentavos: 0, ticketMedioCentavos: 0, pendentes: 0, pendentesCentavos: 0 };
  const diaIni = desde ? diaBR(ini) : "", diaFim = diaBR(fim);

  for (const l of ls) {
    if (noPeriodo(l.criado_em)) {
      t.starts++; porBot.get(l.bot_id).starts++; diaDe(l.criado_em).starts++;
      if (!pagantes.has(l.id) && !l.estado?.pago?.length) t.abandono++;
    }
    for (const [c, v] of Object.entries(l.estado?.rmk || {})) if (c !== "voltouEm" && typeof v === "string" && /^\d{4}-/.test(v) && noPeriodo(v)) t.followups++;
    for (const [k, n] of Object.entries(l.estado?.fupDias || {})) if (k >= diaIni && k <= diaFim) t.followups += Math.max(0, Number(n) || 0);
  }

  let vendasBRL = 0;
  const planos = new Map(), lista = [];
  for (const p of ps) {
    const brl = moedaDoPedido(p) === "BRL", b = porBot.get(p.bot_id);
    if (noPeriodo(p.criado_em)) {
      lista.push(p);
      if (brl) {
        t.pixGerados++; b.pixGerados++; diaDe(p.criado_em).pixGerados++;
        if (p.status === "paid") t.pixPagos++;
        else if (agora - ms(p.criado_em) < PIX_VALIDADE_MS) { t.pendentes++; t.pendentesCentavos += p.centavos; }
      }
    }
    const pagoEm = p.pago_em || p.criado_em;
    if (p.status === "paid" && noPeriodo(pagoEm)) {
      if (!noPeriodo(p.criado_em)) lista.push(p);
      const d = diaDe(pagoEm), nome = planoDe(p), pl = planos.get(nome) || { nome, vendas: 0, receitaCentavos: 0 };
      t.vendas++; b.vendas++; d.vendas++; pl.vendas++;
      if (brl) { vendasBRL++; t.receitaCentavos += p.centavos; b.receitaCentavos += p.centavos; d.receitaCentavos += p.centavos; pl.receitaCentavos += p.centavos; }
      planos.set(nome, pl);
    }
  }
  t.transacoes = lista.length;
  t.abandonoPct = pct(t.abandono, t.starts);
  t.conversaoPct = pct(t.pixPagos, t.pixGerados);
  t.ticketMedioCentavos = vendasBRL ? Math.round(t.receitaCentavos / vendasBRL) : 0;

  // Série diária contínua (dias sem movimento aparecem zerados). Em "tudo", começa no primeiro dia com dado.
  const primeiro = desde ? diaIni : [...serie.keys()].sort()[0] || diaFim, dias = [];
  for (let d = Date.parse(primeiro + "T00:00:00Z"), f = Date.parse(diaFim + "T00:00:00Z"); d <= f; d += DIA_MS) {
    const k = new Date(d).toISOString().slice(0, 10);
    dias.push(serie.get(k) || { dia: k, starts: 0, pixGerados: 0, vendas: 0, receitaCentavos: 0 });
  }

  const nomeBot = new Map(meusBots.map((b) => [b.id, b.nome || ""])), porLead = new Map(ls.map((l) => [l.id, l])), quando = (p) => (p.status === "paid" && p.pago_em) || p.criado_em;
  const ultimas = lista.sort((a, b) => ms(quando(b)) - ms(quando(a))).slice(0, LIM_ULTIMAS).map((p) => ({
    id: p.id, data: quando(p), botNome: nomeBot.get(p.bot_id) || "", plano: planoDe(p), centavos: p.centavos, status: statusPedido(p, agora), moeda: moedaDoPedido(p),
    comprador: porLead.get(p.lead_id)?.nome || "", username: porLead.get(p.lead_id)?.username || "", acesso: p.status === "paid" && !!porLead.get(p.lead_id)?.estado?.vipLink && !porLead.get(p.lead_id)?.estado?.vipRevogado,
  }));

  return {
    periodo, desde, ate,
    totais: t,
    serie: dias,
    porBot: [...porBot.values()].sort((a, b) => b.receitaCentavos - a.receitaCentavos || b.starts - a.starts),
    financeiro: { porPlano: [...planos.values()].sort((a, b) => b.receitaCentavos - a.receitaCentavos || b.vendas - a.vendas), ultimas },
    ...(incompleto ? { incompleto: true } : {}),
  };
}
