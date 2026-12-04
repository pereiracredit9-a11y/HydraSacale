// Painel de Dados e aba Financeiro do Telegram. Consome GET /api/telegram/dados?periodo=…
export const PERIODOS = [["hoje", "Hoje"], ["7d", "7 dias"], ["30d", "30 dias"], ["90d", "90 dias"], ["tudo", "Tudo"]];
const SERIES = [["receitaCentavos", "Receita"], ["starts", "Starts"], ["pixGerados", "Pix gerados"], ["vendas", "Vendas"]];
const VALIDADE = 60000;

const SVG = {
  starts: '<path d="m7 4 12 8-12 8V4Z"/>',
  abandono: '<path d="M14 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4"/><path d="M4 12h11M11 8l4 4-4 4"/>',
  pix: '<path d="m12 3 9 9-9 9-9-9 9-9Z"/><path d="m8 12 4-4 4 4-4 4-4-4Z"/>',
  pago: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
  followup: '<path d="M21.5 3.5 2.8 10.7c-.9.4-.9 1.6.1 1.9l4.7 1.5 1.8 5.6c.3.9 1.4 1.1 2 .4l2.6-2.9 4.6 3.4c.7.5 1.7.1 1.9-.8L22.9 5c.2-1-.7-1.9-1.4-1.5Z"/>',
  vendas: '<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  receita: '<rect x="3" y="6" width="18" height="12" rx="3"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 12h.01M17.5 12h.01"/>',
  pendente: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  ticket: '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7Z"/><path d="M14 7v10"/>',
  atualizar: '<path d="M20 11a8 8 0 0 0-14.5-4M4 4v3.5h3.5"/><path d="M4 13a8 8 0 0 0 14.5 4M20 20v-3.5h-3.5"/>',
  aviso: '<path d="M12 4 2.8 19.5h18.4L12 4Z"/><path d="M12 10v4.5M12 17.3v.2"/>',
};
const ico = (n, t = 18) => `<svg class="tg-svg" viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[n] || ""}</svg>`;
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v) => Number.isFinite(Number(v)) ? Number(v) : 0;
const inteiro = (v) => num(v).toLocaleString("pt-BR");
export const dinheiroBR = (c) => (num(c) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v) => `${num(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const diaCurto = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || "")); return m ? `${m[3]}/${m[2]}` : String(d || ""); };
const quando = (iso) => { const d = new Date(iso); return iso && !Number.isNaN(d.getTime()) ? d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—"; };

export const estadoDados = () => ({ periodo: "30d", serie: "receitaCentavos", fase: "inicial", dados: null, erro: "", em: 0, pedido: 0, buscando: false });

// Busca só quando precisa (primeira vez, período novo, dado vencido ou "Atualizar").
export async function carregarDados(est, api, redesenha, { forcar = false } = {}) {
  if (!forcar && (est.buscando || (est.fase !== "inicial" && Date.now() - est.em < VALIDADE))) return;
  const pedido = ++est.pedido, periodo = est.periodo;
  est.buscando = true;
  if (est.fase !== "ok" || est.dados?.periodo !== periodo) est.fase = "carregando";
  redesenha();
  try {
    const r = await api(`telegram/dados?periodo=${periodo}`);
    if (pedido !== est.pedido) return;
    if (!r?.totais) throw Object.assign(new Error("Resposta sem dados."), { status: 404 });
    est.dados = { ...r, periodo }; est.fase = "ok"; est.erro = "";
  } catch (e) {
    if (pedido !== est.pedido) return;
    est.dados = null; est.erro = e.message; est.fase = e.obsoleto ? "inicial" : e.status === 404 ? "indisponivel" : "erro";
  }
  est.em = Date.now(); est.buscando = false;
  redesenha();
}

function cabecalho(est, titulo, texto) {
  return `<header class="tgd-topo"><div><span class="tg-assinatura">SUA OPERAÇÃO</span><h2 id="tgdTitulo">${titulo}</h2><p>${texto}</p></div>
    <div class="tgd-filtros"><div class="tgd-seg" role="group" aria-label="Período">${PERIODOS.map(([v, r]) => `<button type="button" class="${est.periodo === v ? "sel" : ""}" aria-pressed="${est.periodo === v}" data-tg="dadosperiodo" data-v="${v}">${r}</button>`).join("")}</div>
    <button type="button" class="tgd-atualizar" data-tg="dadosatualizar" aria-label="Atualizar dados" title="Atualizar dados">${ico("atualizar", 16)}</button></div></header>`;
}

function estadoSemDados(est) {
  if (est.fase === "indisponivel") return `<div class="tgd-estado" role="status">${ico("aviso", 26)}<h3>Dados indisponíveis</h3><p>O servidor ainda não entrega este painel. Seus bots e fluxos continuam funcionando.</p><button type="button" class="btn" data-tg="dadosatualizar">Tentar de novo</button></div>`;
  if (est.fase === "erro") return `<div class="tgd-estado erro" role="alert">${ico("aviso", 26)}<h3>Não deu para carregar os dados</h3><p>${esc(est.erro)}</p><button type="button" class="btn" data-tg="dadosatualizar">Tentar de novo</button></div>`;
  return `<div class="tgd-carregando" role="status" aria-label="Carregando dados"><div class="tgd-kpis">${'<span class="tgd-esq"></span>'.repeat(8)}</div><span class="tgd-esq alto"></span></div>`;
}

const cartao = (icone, rotulo, valor, nota, tom = "") => `<div class="tgd-kpi ${tom}"><span class="tgd-kpi-ic">${ico(icone, 18)}</span><small>${rotulo}</small><b>${valor}</b><em>${nota}</em></div>`;

// Teto "redondo" do eixo; contagens nunca usam marcas fracionadas.
export function tetoEixo(max, passos = 4) {
  if (!(max > 0)) return passos;
  const bruto = max / passos, base = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * base).find((p) => p >= bruto) ?? 10 * base;
  return Math.max(1, Math.ceil(passo)) * passos;
}

export function vGrafico(serie, chave) {
  const rotulo = SERIES.find(([k]) => k === chave)?.[1] || "Receita";
  const dados = (Array.isArray(serie) ? serie : []).map((s) => ({ dia: diaCurto(s.dia), v: Math.max(0, num(s[chave])) }));
  const total = dados.reduce((s, d) => s + d.v, 0);
  const moeda = chave === "receitaCentavos", fmt = moeda ? dinheiroBR : inteiro;
  if (!total) return `<div class="tgd-grafico-vazio"><b>Sem movimento no período</b><span>${rotulo}: nada registrado ainda.</span></div>`;
  const max = Math.max(...dados.map((d) => d.v)), teto = moeda ? tetoEixo(max / 100) * 100 : tetoEixo(max);
  const L = 1000, A = 200, faixa = L / dados.length, larg = Math.max(1, Math.min(44, faixa - Math.min(6, faixa * .3)));
  const barras = dados.map((d, i) => { const h = d.v ? Math.max(2, d.v / teto * A) : 0; return `<g class="tgd-barra"><title>${esc(d.dia)}: ${esc(fmt(d.v))}</title><rect class="tgd-alvo" x="${(i * faixa).toFixed(2)}" y="0" width="${faixa.toFixed(2)}" height="${A}"/><rect class="tgd-marca" x="${(i * faixa + (faixa - larg) / 2).toFixed(2)}" y="${(A - h).toFixed(2)}" width="${larg.toFixed(2)}" height="${h.toFixed(2)}"/></g>`; }).join("");
  const eixoX = [...new Set([0, Math.floor((dados.length - 1) / 2), dados.length - 1])].map((i) => `<span>${esc(dados[i].dia)}</span>`).join("");
  const melhor = dados.find((d) => d.v === max);
  return `<figure class="tgd-figura"><div class="tgd-plot"><div class="tgd-eixo-y" aria-hidden="true">${[1, .75, .5, .25, 0].map((f) => `<span>${esc(fmt(teto * f))}</span>`).join("")}</div>
    <svg viewBox="0 0 ${L} ${A}" preserveAspectRatio="none" role="img" aria-label="${esc(`${rotulo} por dia. Total ${fmt(total)}. Maior valor ${fmt(max)} em ${melhor.dia}.`)}">${[0, .25, .5, .75, 1].map((f) => `<line class="tgd-grade" x1="0" x2="${L}" y1="${A * f}" y2="${A * f}"/>`).join("")}${barras}</svg>
    <div class="tgd-eixo-x ${dados.length === 1 ? "um" : ""}" aria-hidden="true">${eixoX}</div></div>
    <figcaption>Total no período: <b>${esc(fmt(total))}</b> · pico em ${esc(melhor.dia)}</figcaption>
    <details class="tgd-tabela-dias"><summary>Ver como tabela</summary><div class="tgd-rolagem"><table><thead><tr><th scope="col">Dia</th><th scope="col">${rotulo}</th></tr></thead><tbody>${dados.map((d) => `<tr><th scope="row">${esc(d.dia)}</th><td>${esc(fmt(d.v))}</td></tr>`).join("")}</tbody></table></div></details></figure>`;
}

const tabela = (colunas, linhas, vazio) => linhas.length
  ? `<table class="tgd-tabela"><thead><tr>${colunas.map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((v, i) => i ? `<td data-rotulo="${colunas[i]}">${v}</td>` : `<th scope="row">${v}</th>`).join("")}</tr>`).join("")}</tbody></table>`
  : `<p class="tgd-nada">${vazio}</p>`;

function corpoDados(est) {
  const d = est.dados, t = d.totais;
  const bots = [...(d.porBot || [])].sort((a, b) => num(b.receitaCentavos) - num(a.receitaCentavos) || num(b.starts) - num(a.starts));
  return `<div class="tgd-kpis">${cartao("starts", "Starts", inteiro(t.starts), "pessoas que iniciaram")}${cartao("abandono", "Abandono", inteiro(t.abandono), `${pct(t.abandonoPct)} de abandono`, "alerta")}${cartao("pix", "Pix gerados", inteiro(t.pixGerados), `${inteiro(t.pixPagos)} pagos`)}${cartao("pago", "Conversão", pct(t.conversaoPct), `${inteiro(t.pixPagos)} Pix pagos`)}${cartao("followup", "Follow-ups", inteiro(t.followups), "feitos no período")}${cartao("vendas", "Vendas", inteiro(t.vendas), "realizadas", "bom")}${cartao("receita", "Receita", dinheiroBR(t.receitaCentavos), `ticket médio ${dinheiroBR(t.ticketMedioCentavos)}`, "bom destaque")}${cartao("pendente", "Pendentes", dinheiroBR(t.pendentesCentavos), `${inteiro(t.pendentes)} aguardando pagamento`, "espera")}</div>
    <section class="tg-vidro tgd-bloco"><div class="tgd-bloco-topo"><h3>Evolução por dia</h3><div class="tgd-seg menor" role="group" aria-label="Indicador do gráfico">${SERIES.map(([k, r]) => `<button type="button" class="${est.serie === k ? "sel" : ""}" aria-pressed="${est.serie === k}" data-tg="dadosserie" data-v="${k}">${r}</button>`).join("")}</div></div>${vGrafico(d.serie, est.serie)}</section>
    <section class="tg-vidro tgd-bloco"><h3>Desempenho por bot</h3>${tabela(["Bot", "Starts", "Pix gerados", "Vendas", "Receita"], bots.map((b) => [`<b>${esc(b.nome || "Bot")}</b>${b.username ? `<small>@${esc(b.username)}</small>` : ""}`, inteiro(b.starts), inteiro(b.pixGerados), inteiro(b.vendas), dinheiroBR(b.receitaCentavos)]), "Nenhum bot com movimento neste período.")}</section>`;
}

export function vPainelDados(est) {
  return `<section id="tgDados" class="tgd" aria-labelledby="tgdTitulo" aria-busy="${est.buscando}">${cabecalho(est, "Dashboard", "Do primeiro start ao pagamento, no período escolhido.")}${est.fase === "ok" ? corpoDados(est) : estadoSemDados(est)}</section>`;
}

function situacao(s) {
  const t = String(s || "").toLowerCase();
  if (/^(pag|aprov|paid|conclu)/.test(t)) return ["bom", "Pago"];
  if (/^(pend|aguard|waiting|criad)/.test(t)) return ["espera", "Pendente"];
  return ["", t ? t[0].toUpperCase() + t.slice(1) : "—"];
}

function corpoFinanceiro(d) {
  const t = d.totais, planos = [...(d.financeiro?.porPlano || [])].sort((a, b) => num(b.receitaCentavos) - num(a.receitaCentavos));
  const maior = Math.max(1, ...planos.map((p) => num(p.receitaCentavos)));
  const ultimas = d.financeiro?.ultimas || [];
  return `<div class="tgd-kpis">${cartao("receita", "Receita", dinheiroBR(t.receitaCentavos), "no período", "bom destaque")}${cartao("vendas", "Vendas", inteiro(t.vendas), "realizadas", "bom")}${cartao("ticket", "Ticket médio", dinheiroBR(t.ticketMedioCentavos), "por venda")}${cartao("pendente", "Pendentes", dinheiroBR(t.pendentesCentavos), `${inteiro(t.pendentes)} aguardando pagamento`, "espera")}</div>
    <section class="tg-vidro tgd-bloco"><h3>Receita por dia</h3>${vGrafico(d.serie, "receitaCentavos")}</section>
    <div class="tgd-duas"><section class="tg-vidro tgd-bloco"><h3>Receita por plano</h3>${planos.length ? `<ul class="tgd-planos">${planos.map((p) => `<li><div><b>${esc(p.nome || "Sem nome")}</b><b>${dinheiroBR(p.receitaCentavos)}</b></div><i aria-hidden="true"><i style="width:${Math.max(0, num(p.receitaCentavos) / maior * 100).toFixed(1)}%"></i></i><small>${inteiro(p.vendas)} venda${num(p.vendas) === 1 ? "" : "s"}</small></li>`).join("")}</ul>` : '<p class="tgd-nada">Nenhum plano vendido neste período.</p>'}</section>
    <section class="tg-vidro tgd-bloco"><h3>Últimas vendas</h3>${ultimas.length ? `<ul class="tgd-vendas">${ultimas.map((v) => { const [tom, rotulo] = situacao(v.status); return `<li><div><b>${esc(v.plano || "Venda")}</b><small>${esc(v.botNome || "Bot")} · ${esc(quando(v.data))}</small></div><div><b>${dinheiroBR(v.centavos)}</b><span class="tgd-status ${tom}">${esc(rotulo)}</span></div></li>`; }).join("")}</ul>` : '<p class="tgd-nada">Nenhuma venda neste período.</p>'}</section></div>`;
}

export function vFinanceiro(est) {
  return `<section id="tgDados" class="tgd" aria-labelledby="tgdTitulo" aria-busy="${est.buscando}">${cabecalho(est, "Financeiro", "Receita, pendências e o que cada plano está trazendo.")}${est.fase === "ok" ? corpoFinanceiro(est.dados) : estadoSemDados(est)}</section>`;
}

const valorMoeda = (centavos, moeda) => (num(centavos) / 100).toLocaleString("pt-BR", { style: "currency", currency: ["BRL", "USD", "EUR", "GBP"].includes(moeda) ? moeda : "BRL" });

// As vendas internacionais têm moeda própria. O total em reais vem da API e não mistura câmbio.
export function vVendas(est) {
  const d = est.dados, vendas = d?.financeiro?.ultimas || [];
  const bots = [...new Set(vendas.map((v) => v.botNome).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const filtros = `<div class="tgh-filtros" role="group" aria-label="Filtrar vendas"><label>Buscar<input type="search" data-vendas-filtro="busca" placeholder="Comprador, @ ou plano"></label><label>Bot<select data-vendas-filtro="bot"><option value="">Todos os bots</option>${bots.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join("")}</select></label><label>Situação<select data-vendas-filtro="status"><option value="">Todas</option><option value="pago">Pagas</option><option value="pendente">Pendentes</option><option value="expirado">Expiradas</option></select></label><label>Moeda<select data-vendas-filtro="moeda"><option value="">Todas</option>${["BRL", "USD", "EUR", "GBP"].map((m) => `<option value="${m}">${m}</option>`).join("")}</select></label></div>`;
  const linhas = vendas.map((v) => { const [tom, status] = situacao(v.status), filtroStatus = tom === "bom" ? "pago" : tom === "espera" ? "pendente" : "expirado", busca = `${v.comprador || ""} ${v.username || ""} ${v.plano || ""} ${v.botNome || ""}`.toLocaleLowerCase("pt-BR"); return `<tr data-venda-row data-venda-bot="${esc(v.botNome)}" data-venda-status="${filtroStatus}" data-venda-moeda="${esc(v.moeda)}" data-venda-busca="${esc(busca)}"><td data-label="Data">${esc(quando(v.data))}</td><td data-label="Comprador"><strong>${esc(v.comprador || "Comprador")}</strong>${v.username ? `<small>@${esc(v.username)}</small>` : ""}</td><td data-label="Bot">${esc(v.botNome || "Bot")}</td><td data-label="Plano">${esc(v.plano || "Plano")}</td><td data-label="Status"><span class="tgd-status ${tom}">${esc(status)}</span></td><td data-label="Pagamento">${v.moeda === "BRL" ? "Pix" : "Checkout internacional"}</td><td data-label="Valor" class="tgh-valor">${esc(valorMoeda(v.centavos, v.moeda))}</td><td data-label="Acesso">${v.acesso ? "Ativo" : filtroStatus === "pago" ? "A conferir" : "—"}</td></tr>`; }).join("");
  return `<section id="tgDados" class="tgd tgh-vendas" aria-labelledby="tgdTitulo" aria-busy="${est.buscando}">${cabecalho(est, "Minhas vendas", "Transações dos bots, planos e acessos no período escolhido.")}${est.fase === "ok" ? `<div class="tgh-resumo"><article><span>Transações</span><b>${inteiro(d.totais.transacoes ?? vendas.length)}</b><small>No período selecionado</small></article><article><span>Receita em reais</span><b>${dinheiroBR(d.totais.receitaCentavos)}</b><small>Vendas em outras moedas aparecem na tabela</small></article></div><section class="tg-vidro tgh-tabela"><div class="tgh-tabela-topo"><div><h3>Vendas</h3><p>Dados reais dos pagamentos registrados pelos bots.</p></div><span>${inteiro(vendas.length)} registros recentes</span></div>${filtros}<div class="tgh-scroll"><table><thead><tr><th>Data</th><th>Comprador</th><th>Bot</th><th>Plano</th><th>Status</th><th>Pagamento</th><th>Valor</th><th>Acesso</th></tr></thead><tbody>${linhas}</tbody></table></div><p class="tgh-sem-filtro" hidden>Nenhuma venda corresponde aos filtros.</p>${!vendas.length ? '<p class="tgd-nada">Nenhuma transação registrada neste período.</p>' : ""}</section>` : estadoSemDados(est)}</section>`;
}

export function filtrarVendas(raiz) {
  const caixa = raiz.querySelector(".tgh-vendas"); if (!caixa) return;
  const valor = (campo) => caixa.querySelector(`[data-vendas-filtro="${campo}"]`)?.value || "";
  const busca = valor("busca").trim().toLocaleLowerCase("pt-BR"), bot = valor("bot"), status = valor("status"), moeda = valor("moeda");
  let visiveis = 0;
  for (const linha of caixa.querySelectorAll("[data-venda-row]")) {
    const ok = (!busca || linha.dataset.vendaBusca.includes(busca)) && (!bot || linha.dataset.vendaBot === bot) && (!status || linha.dataset.vendaStatus === status) && (!moeda || linha.dataset.vendaMoeda === moeda);
    linha.hidden = !ok; if (ok) visiveis++;
  }
  const vazio = caixa.querySelector(".tgh-sem-filtro"); if (vazio) vazio.hidden = !!visiveis || !caixa.querySelector("[data-venda-row]");
}
