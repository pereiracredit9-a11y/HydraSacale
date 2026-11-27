import {vFunil} from "./bio-funnel.mjs";
import {vRegioes} from "./bio-regions-view.mjs";
// Painel geral da Hydra Priv: telas, clientes ativos, Pix, aprovação e funil. Sem dados pessoais dos visitantes.
const num = (n) => Number(n || 0).toLocaleString("pt-BR");
const brl = (c) => (Number(c || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
const PERIODOS = [[1, "24 horas"], ["ontem", "Ontem"], [7, "7 dias"], [30, "30 dias"]];
const diaCurto = (iso) => { const [, m, d] = String(iso).split("-"); return `${d}/${m}`; };
function grafico(serie, esc) {
  if (!serie?.length) return "";
  const W = 640, H = 270, pad = 26, n = serie.length, max = Math.max(3, ...serie.map((s) => Math.max(s.visitantes, s.pix, s.pagos)));
  const bw = Math.min(34, (W - pad * 2) / n - 8), x = (i) => pad + (i + 0.5) * ((W - pad * 2) / n), y = (v) => H - 26 - (v / max) * (H - 50);
  const linha = (k, cor) => `<polyline fill="none" stroke="${cor}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="${serie.map((s, i) => `${x(i).toFixed(1)},${y(s[k]).toFixed(1)}`).join(" ")}"/>` + serie.map((s, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(s[k]).toFixed(1)}" r="3.2" fill="${cor}"/>`).join("");
  const grade = [0, 0.5, 1].map((f) => `<line x1="${pad}" x2="${W - pad}" y1="${y(max * f).toFixed(1)}" y2="${y(max * f).toFixed(1)}" stroke="currentColor" opacity=".09"/><text x="4" y="${(y(max * f) + 4).toFixed(1)}" font-size="9" fill="currentColor" opacity=".5">${Math.round(max * f)}</text>`).join("");
  const barras = serie.map((s, i) => `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${y(s.visitantes).toFixed(1)}" width="${bw}" height="${Math.max(0, H - 26 - y(s.visitantes)).toFixed(1)}" rx="6" fill="url(#pvBarra)"><title>${esc(diaCurto(s.dia))}: ${s.visitantes} visitantes</title></rect>`).join("");
  const rotulos = serie.map((s, i) => (n > 12 && i % 3 ? "" : `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="9.5" fill="currentColor" opacity=".55">${esc(diaCurto(s.dia))}</text>`)).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="pv-grafico" role="img" aria-label="Visitantes, Pix gerados e pagamentos aprovados por dia"><defs><linearGradient id="pvBarra" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5a52" stop-opacity=".95"/><stop offset="1" stop-color="#ff5a52" stop-opacity=".25"/></linearGradient></defs>${grade}${barras}${linha("pix", "#f5a524")}${linha("pagos", "#34d399")}${rotulos}</svg>`;
}
const kpi = (rotulo, valor, nota, tom = "", dica = "") => `<article class="pv-kpi ${tom}"${dica ? ` title="${dica.replace(/"/g, "&quot;")}" tabindex="0"` : ""}><span>${rotulo}${dica ? ` <i class="pv-info" aria-hidden="true">?</i>` : ""}</span><b>${valor}</b><small>${nota}</small></article>`;
export function vPainelPriv(S, esc) {
  const d = S.privPainel;
  if (!d || d.carregando) return `<div class="pv-wrap"><section class="cartao secao"><h1>Painel</h1><p>Carregando as métricas da sua Hydra Priv…</p></section></div>`;
  if (d.erro) return `<div class="pv-wrap"><section class="cartao secao"><h1>Painel</h1><p role="alert">${esc(d.erro)}</p><button class="btn" data-acao="privAtualizar">Tentar novamente</button></section></div>`;
  const t = d.telas, c = d.clientes, p = d.pix, g = d.pagamentos, f = d.funil, dias = d.periodo;
  const taxa = g.taxaAprovacao == null ? "—" : g.taxaAprovacao.toLocaleString("pt-BR") + "%";
  const etapas = [["visitas", "Entraram"], ["planos", "Escolheram um plano"], ["pixGerados", "Geraram Pix"], ["pixCopiados", "Copiaram o Pix"], ["pagos", "Pagamento aprovado"]];
  const base = Math.max(1, f.visitas);
  const total = c.mobile + c.desktop;
  return `<div class="pv-wrap">
  <header class="pv-cab"><div><span class="rotulo">HYDRA PRIV / PAINEL</span><h1>Sua operação, em tempo real.</h1><p>Telas no ar, clientes ativos, Pix e aprovação. Atualizado às ${esc(new Date(d.atualizadoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }))}.</p></div>
  <div class="pv-acoes"><div class="pv-seg" role="group" aria-label="Período">${PERIODOS.map(([v, n]) => `<button type="button" class="${String(dias) === String(v) ? "sel" : ""}" data-acao="privPeriodo" data-dias="${v}" aria-pressed="${String(dias) === String(v)}">${n}</button>`).join("")}</div><label class="pv-data">Escolher dia<input type="date" id="privData" aria-label="Filtrar por dia, horário de Brasília" value="${/^\d{4}-\d{2}-\d{2}$/.test(String(dias))?esc(dias):""}" max="${new Date(Date.now()-3*3600000).toISOString().slice(0,10)}"></label><button class="btn" data-acao="privAtualizar">↻ Atualizar</button></div></header>
  <section class="pv-kpis" aria-label="Indicadores">
    ${kpi("Telas ativas", `${num(t.ativas)}<em> / ${num(t.total)}</em>`, t.total ? "páginas publicadas no ar" : "publique sua primeira página", t.ativas ? "ok" : "", "Quantas das suas páginas de venda estão publicadas e abertas ao público.")}
    ${kpi("Clientes ativos agora", num(c.ativosAgora), `${num(c.ativos24h)} nas últimas 24h`, c.ativosAgora ? "ok" : "", "Pessoas que mexeram em alguma das suas páginas nos últimos 5 minutos.")}
    ${kpi("Visitantes únicos", num(c.visitantes), `${esc(d.periodoRotulo||"Período selecionado")}`, "", "Pessoas diferentes que abriram sua página no período. Cada pessoa conta uma vez, mesmo que volte.")}
    ${kpi("Cliques nos planos", num(p.cliquesPlanos), `${num(p.cliquesPlanosUnicos)} pessoas`, "", "Toques no botão de um plano na página (ex.: 1 mês, 6 meses). É o interesse: a pessoa abriu o checkout, mas ainda não gerou nenhum Pix. Vem do navegador do visitante, então bloqueador de anúncios e navegador interno do Instagram podem esconder alguns.")}
    ${kpi("Pix gerados no checkout", num(p.checkout), `${num(p.checkoutUnicos)} pessoas · ${num(p.copiados)} copiados`, "alerta", "Códigos Pix criados direto no checkout, contados no servidor no momento em que o gateway recebe o pedido. É o número mais fiel ao gateway: não depende do navegador do visitante. A mesma pessoa pode gerar vários Pix. Gerar não é pagar.")}
    ${kpi("Pix vistos no site", num(p.gerados), `${num(p.unicos)} pessoas`, "", "Quantas vezes a página avisou que um Pix foi gerado (só o primeiro por plano e por visita). Vem do navegador. Se for bem menor que Pix gerados no checkout, parte dos Pix está nascendo sem passar pelo rastreio da página.")}
    ${kpi("Pagamentos aprovados", num(g.pagos), `${num(g.pendentes)} aguardando`, "ok", "Pix confirmados como pagos pelo gateway. Os que ainda esperam o cliente pagar aparecem como aguardando.")}
    ${kpi("Taxa de aprovação", taxa, g.pedidos ? `${num(g.pagos)} de ${num(g.pedidos)} Pix do gateway` : "sem pedidos no período", g.taxaAprovacao >= 50 ? "ok" : "", "Pagos ÷ Pix criados. Fica baixa porque o mesmo cliente costuma gerar vários Pix e pagar só um. Para a conversão real da página, olhe Visitante → Pix e a jornada.")}
    ${kpi("Receita aprovada", brl(g.receitaCentavos), g.pagos ? `ticket médio ${brl(g.ticketMedioCentavos)}` : "nenhum pagamento ainda", "", "Soma dos Pix pagos no período, em valor bruto, antes da taxa do gateway.")}
    ${kpi("Visitante → Pix", pct(f.pixGerados, f.visitas).toLocaleString("pt-BR") + "%", "quem chegou e gerou o código", "", "De cada 100 pessoas que abriram a página, quantas geraram um Pix (pelo rastreio do navegador). Mede o interesse real, não pagamento.")}
  </section>
  <div class="pv-grade">
    <section class="cartao secao pv-cartao"><div class="pv-titulo"><div><span class="rotulo">VISITAS E VENDAS</span><h2>Dia a dia</h2><small class="ajuda">Brasília · pedidos agrupados pelo dia de criação</small></div><div class="pv-legenda"><i class="v"></i>Visitantes<i class="p"></i>Pix<i class="a"></i>Aprovados</div></div>${grafico(d.serie, esc)}</section>
    <section class="cartao secao pv-cartao"><div class="pv-titulo"><div><span class="rotulo">JORNADA</span><h2>Do toque ao pagamento</h2></div></div>${vFunil(f,{pagamento:true})}<p class="ajuda">Pedidos criados no período, nas suas páginas. Aprovações atualizadas pelo gateway; testes e cobranças avulsas do painel ficam fora.</p></section>
  </div>
  ${vRegioes(d.regioes,esc)}
  <div class="pv-grade tres">
    <section class="cartao secao pv-cartao"><span class="rotulo">DISPOSITIVOS</span><h2>Quem acessa</h2><div class="pv-disp"><div class="pv-barra"><i style="width:${pct(c.mobile, total)}%"></i></div><p><b>${pct(c.mobile, total).toLocaleString("pt-BR")}%</b> celular · <b>${pct(c.desktop, total).toLocaleString("pt-BR")}%</b> computador</p></div><div class="pv-mini"><div><b>${num(d.interacoes.cliques)}</b><span>toques e cliques</span></div><div><b>${num(d.interacoes.arrastes)}</b><span>arrastes de dedo</span></div><div><b>${c.profundidadeMedia}%</b><span>rolagem média</span></div></div></section>
    <section class="cartao secao pv-cartao pv-calor"><span class="rotulo">SENSOR DE CALOR</span><h2>Onde o lead tocou e deslizou</h2><p class="ajuda">Mapa de calor por cima da sua página, com toques, arrastes do dedo, rolagem e o caminho de cada visitante.</p><div class="pv-calor-previa" aria-hidden="true"><i style="left:22%;top:30%"></i><i style="left:58%;top:52%;--s:1.5"></i><i style="left:40%;top:74%;--s:.8"></i><svg viewBox="0 0 100 60"><path d="M22 18 C 36 30, 52 28, 58 31" fill="none" stroke="#a78bfa" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="3 3"/></svg></div><a class="btn prim" href="#clientes">Abrir mapa de calor</a></section>
    <section class="cartao secao pv-cartao"><span class="rotulo">SUAS TELAS</span><h2>Páginas</h2>${t.lista.length ? `<ul class="pv-telas">${t.lista.slice(0, 8).map((x) => `<li><span class="pv-ponto ${x.ativa ? "on" : ""}"></span><div><b>${esc(x.nome)}</b><small>${x.ativa ? "No ar · /bio/" + esc(x.slug) : "Rascunho"}</small></div><div class="pv-num"><b>${num(x.visitantes)}</b><small>visitantes</small></div><div class="pv-num"><b>${num(x.pixGerados)}</b><small>Pix</small></div></li>`).join("")}</ul>` : `<p class="ajuda">Nenhuma página criada ainda.</p>`}</section>
  </div>
  ${d.interacoes.limite ? '<p class="ajuda">Amostra dos 20 mil eventos mais recentes do período.</p>' : ""}
  <p class="ajuda pv-priv">O painel mostra números agregados. Nenhum texto digitado, código Pix ou dado bancário é gravado.</p>
  </div>`;
}
