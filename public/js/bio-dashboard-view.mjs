import {vPeriodoPriv} from "./bio-period-picker.mjs";
import {vFunil} from "./bio-funnel.mjs";
import {vRegioes} from "./bio-regions-view.mjs";
import {mascote} from './mascote.mjs?v=4.191.0';
// Painel geral da Hydra Priv no padrão Mono Bots: bonequinhos, cartões cheios,
// títulos grandes e a mesma leitura da dashboard do Estúdio. Sem dados pessoais dos visitantes.
const num = (n) => Number(n || 0).toLocaleString("pt-BR");
const brl = (c) => (Number(c || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);
const diaCurto = (iso) => { const [, m, d] = String(iso).split("-"); return `${d}/${m}`; };
// Data e hora do último pagamento, no relógio de Brasília (o servidor roda em UTC).
function diaEHora(iso) {
  const t = Date.parse(iso || "");
  if (!Number.isFinite(t)) return "";
  const d = new Date(t - 3 * 3600000), agora = new Date(Date.now() - 3 * 3600000);
  const dia = d.toISOString().slice(0, 10), hoje = agora.toISOString().slice(0, 10);
  const ontem = new Date(agora.getTime() - 86400000).toISOString().slice(0, 10);
  const dd = String(d.getUTCDate()).padStart(2, "0"), mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const rotulo = dia === hoje ? "hoje" : dia === ontem ? "ontem" : `${dd}/${mm}`;
  return `${rotulo} às ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}
function grafico(serie, esc) {
  if (!serie?.length) return `<div class="pbm-grafico-vazio">${mascote('media', 72)}<p>Os números do período aparecem aqui assim que a sua página receber visitas.</p></div>`;
  const W = 700, H = 280, pad = 28, n = serie.length, max = Math.max(3, ...serie.map((s) => Math.max(s.visitantes, s.pix, s.pagos)));
  const bw = Math.min(30, (W - pad * 2) / n - 7), x = (i) => pad + (i + 0.5) * ((W - pad * 2) / n), y = (v) => H - 30 - (v / max) * (H - 56);
  const linha = (k, cor) => `<polyline fill="none" stroke="${cor}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${serie.map((s, i) => `${x(i).toFixed(1)},${y(s[k]).toFixed(1)}`).join(" ")}"/>` + serie.map((s, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(s[k]).toFixed(1)}" r="3.4" fill="${cor}"/>`).join("");
  const grade = [0, 0.5, 1].map((f) => `<line x1="${pad}" x2="${W - pad}" y1="${y(max * f).toFixed(1)}" y2="${y(max * f).toFixed(1)}" stroke="currentColor" opacity=".1"/><text x="4" y="${(y(max * f) + 4).toFixed(1)}" font-size="9.5" fill="currentColor" opacity=".45">${Math.round(max * f)}</text>`).join("");
  const barras = serie.map((s, i) => `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${y(s.visitantes).toFixed(1)}" width="${bw}" height="${Math.max(0, H - 30 - y(s.visitantes)).toFixed(1)}" rx="7" fill="url(#pbmBarra)"><title>${esc(diaCurto(s.dia))}: ${num(s.visitantes)} visitantes</title></rect>`).join("");
  const rotulos = serie.map((s, i) => (n > 12 && i % Math.max(3, Math.ceil(n / 10)) ? "" : `<text x="${x(i).toFixed(1)}" y="${H - 9}" text-anchor="middle" font-size="9.5" fill="currentColor" opacity=".5">${esc(diaCurto(s.dia))}</text>`)).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="pbm-grafico" role="img" aria-label="Visitantes, Pix gerados e pagamentos aprovados por dia"><defs><linearGradient id="pbmBarra" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".92"/><stop offset="1" stop-color="#ffffff" stop-opacity=".12"/></linearGradient></defs>${grade}${barras}${linha("pix", "#f2b45a")}${linha("pagos", "#3ecf8e")}${rotulos}</svg>`;
}
// Um bonequinho por indicador: o olhar acompanha o ponteiro no tema Mono Bots.
const kpi = (quem, rotulo, valor, nota, tom = "", dica = "") => `<article class="pbm-kpi ${tom}"${dica ? ` title="${dica.replace(/"/g, "&quot;")}" tabindex="0"` : ""}><div class="pbm-kpi-cab"><span>${rotulo}${dica ? ` <i class="pbm-info" aria-hidden="true">?</i>` : ""}</span>${mascote(quem, 36)}</div><b>${valor}</b><small>${nota}</small></article>`;
export function vPainelPriv(S, esc) {
  const d = S.privPainel;
  if (!d || d.carregando) return `<div class="pbm"><section class="cartao vazio pbm-carregando"><h1>Painel</h1><p>Montando as métricas da sua Hydra Priv…</p></section></div>`;
  if (d.erro) return `<div class="pbm"><section class="cartao vazio"><h1>Painel</h1><p role="alert">${esc(d.erro)}</p><button class="btn prim" data-acao="privAtualizar">Tentar novamente</button></section></div>`;
  const t = d.telas, c = d.clientes, p = d.pix, g = d.pagamentos, f = d.funil, dias = d.periodo;
  const taxa = g.taxaAprovacao == null ? "—" : g.taxaAprovacao.toLocaleString("pt-BR") + "%";
  const total = c.mobile + c.desktop;
  const hora = new Date(d.atualizadoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `<div class="pbm">
  <header class="pbm-topo">
    <div class="pbm-topo-txt">
      <span class="pbm-eyebrow">HYDRA PRIV / PAINEL</span>
      <h1>Sua operação, <em>em tempo real.</em></h1>
      <p>Telas no ar, clientes ativos, Pix e aprovação. Atualizado às ${esc(hora)}.</p>
      <div class="pbm-acoes"><span class="pbm-live"><i></i> ao vivo</span>${vPeriodoPriv(dias)}</div>
    </div>
    <div class="pbm-cena" aria-hidden="true">${mascote('views', 104, 'pbm-bot-grande')}${mascote('curtidas', 64, 'pbm-bot-par')}<span class="pbm-fala">${t.ativas ? 'Tudo no ar, sem rodeios.' : 'Publique a primeira página.'}</span></div>
  </header>

  <section class="pbm-ultimo ${d.ultimoPagamento ? "tem" : "sem"}" aria-label="Último pagamento recebido">
    ${d.ultimoPagamento ? `<span class="pbm-ultimo-icone" aria-hidden="true">${mascote("gosto", 46)}</span>
    <div class="pbm-ultimo-dados">
      <span class="pbm-eyebrow">ÚLTIMO PAGAMENTO RECEBIDO</span>
      <b>${brl(d.ultimoPagamento.centavos)}</b>
      <small>${esc(diaEHora(d.ultimoPagamento.em))}${d.ultimoPagamento.titulo ? " · " + esc(d.ultimoPagamento.titulo) : ""}${d.ultimoPagamento.pagina ? " · " + esc(d.ultimoPagamento.pagina) : ""}</small>
    </div>
    <a class="btn sm" href="#transacoes">Ver extrato</a>` : `<span class="pbm-ultimo-icone" aria-hidden="true">${mascote("tracker", 46)}</span>
    <div class="pbm-ultimo-dados">
      <span class="pbm-eyebrow">ÚLTIMO PAGAMENTO RECEBIDO</span>
      <b>—</b>
      <small>Nenhum Pix confirmado ainda. A primeira venda cai aqui com data e hora.</small>
    </div>
    <a class="btn sm" href="#transacoes">Ver extrato</a>`}
  </section>

  <section class="pbm-kpis" aria-label="Indicadores">
    ${kpi('posts', "Telas ativas", `${num(t.ativas)}<em> / ${num(t.total)}</em>`, t.total ? "páginas publicadas no ar" : "publique sua primeira página", t.ativas ? "ok" : "", "Quantas das suas páginas de venda estão publicadas e abertas ao público.")}
    ${kpi('seguidores', "Clientes ativos agora", num(c.ativosAgora), `${num(c.ativos24h)} nas últimas 24h`, c.ativosAgora ? "ok" : "", "Pessoas que mexeram em alguma das suas páginas nos últimos 5 minutos.")}
    ${kpi('contas', "Visitantes únicos", num(c.visitantes), esc(d.periodoRotulo || "Período selecionado"), "", "Pessoas diferentes que abriram sua página no período. Cada pessoa conta uma vez, mesmo que volte.")}
    ${kpi('ideia', "Cliques nos planos", num(p.cliquesPlanos), `${num(p.cliquesPlanosUnicos)} pessoas`, "", "Toques no botão de um plano na página (ex.: 1 mês, 6 meses). É o interesse: a pessoa abriu o checkout, mas ainda não gerou nenhum Pix. Vem do navegador do visitante, então bloqueador de anúncios e navegador interno do Instagram podem esconder alguns.")}
    ${kpi('tracker', "Pix gerados no checkout", num(p.checkout), `${num(p.checkoutUnicos)} pessoas · ${num(p.copiados)} copiados`, "alerta", "Códigos Pix criados direto no checkout, contados no servidor no momento em que o gateway recebe o pedido. É o número mais fiel ao gateway: não depende do navegador do visitante. A mesma pessoa pode gerar vários Pix. Gerar não é pagar.")}
    ${kpi('media', "Pix vistos no site", num(p.gerados), `${num(p.unicos)} pessoas`, "", "Quantas vezes a página avisou que um Pix foi gerado (só o primeiro por plano e por visita). Vem do navegador. Se for bem menor que Pix gerados no checkout, parte dos Pix está nascendo sem passar pelo rastreio da página.")}
    ${kpi('gosto', "Pagamentos aprovados", num(g.pagos), `${num(g.pendentes)} aguardando`, "ok", "Pix confirmados como pagos pelo gateway. Os que ainda esperam o cliente pagar aparecem como aguardando.")}
    ${kpi('acervo', "Taxa de aprovação", taxa, g.pedidos ? `${num(g.pagos)} de ${num(g.pedidos)} Pix do gateway` : "sem pedidos no período", g.taxaAprovacao >= 50 ? "ok" : "", "Pagos ÷ Pix criados. Fica baixa porque o mesmo cliente costuma gerar vários Pix e pagar só um. Para a conversão real da página, olhe Visitante → Pix e a jornada.")}
    ${kpi('campanha', "Receita aprovada", brl(g.receitaCentavos), g.pagos ? `ticket médio ${brl(g.ticketMedioCentavos)}` : "nenhum pagamento ainda", "", "Soma dos Pix pagos no período, em valor bruto, antes da taxa do gateway.")}
    ${kpi('ranking', "Visitante → Pix", pct(f.pixGerados, f.visitas).toLocaleString("pt-BR") + "%", "quem chegou e gerou o código", "", "De cada 100 pessoas que abriram a página, quantas geraram um Pix (pelo rastreio do navegador). Mede o interesse real, não pagamento.")}
  </section>

  <div class="pbm-grade dois">
    <section class="cartao pbm-cartao pbm-grafico-caixa">
      <header class="pbm-cab"><div>${mascote('media', 44)}<div><span class="pbm-eyebrow">VISITAS E VENDAS</span><h2>Dia a dia</h2><small class="ajuda">Brasília · pedidos agrupados pelo dia de criação</small></div></div>
        <div class="pbm-legenda"><i class="pbm-v"></i>Visitantes<i class="pbm-p"></i>Pix<i class="pbm-a"></i>Aprovados</div></header>
      ${grafico(d.serie, esc)}
    </section>
    <section class="cartao pbm-cartao">
      <header class="pbm-cab"><div>${mascote('tracker', 44)}<div><span class="pbm-eyebrow">JORNADA</span><h2>Do toque ao pagamento</h2></div></div></header>
      ${vFunil(f, {pagamento: true})}
      <p class="ajuda">Pedidos criados no período, nas suas páginas. Aprovações atualizadas pelo gateway; testes e cobranças avulsas do painel ficam fora.</p>
    </section>
  </div>

  <div class="pbm-geo">${vRegioes(d.regioes, esc)}</div>

  ${(() => {
    const es = d.entradaSaida || {};
    const origens = Object.entries(es.entradasPorOrigem || {}).slice(0, 6);
    const saidas = Object.entries(es.saidasPorSecao || {}).slice(0, 6);
    const maiorO = Math.max(1, ...origens.map((x) => x[1]));
    const maiorS = Math.max(1, ...saidas.map((x) => x[1]));
    const relogio = (s) => { const n = Math.max(0, Math.round(Number(s) || 0)); return n >= 60 ? `${Math.floor(n / 60)}m ${String(n % 60).padStart(2, "0")}s` : `${n}s`; };
    const linha = (nome, qtd, maior) => `<li><b>${esc(nome)}</b><span class="pbm-es-barra"><i style="width:${Math.round(qtd / maior * 100)}%"></i></span><em>${num(qtd)}</em></li>`;
    return `<section class="cartao pbm-cartao pbm-es">
      <header class="pbm-cab"><div>${mascote('tracker', 44)}<div><span class="pbm-eyebrow">ENTRADA E SAÍDA</span><h2>Por onde entram, onde param</h2><small class="ajuda">Só evento real do navegador: origem da visita e a última seção vista antes de sair.</small></div></div><span class="pbm-selo">${num(es.entradas || 0)} entradas</span></header>
      <div class="pbm-es-grade">
        <div class="pbm-es-col"><h3>De onde vêm</h3>${origens.length ? `<ul>${origens.map(([k, v]) => linha(k, v, maiorO)).join("")}</ul>` : "<p class=\"ajuda\">Sem entradas registradas no período.</p>"}</div>
        <div class="pbm-es-col"><h3>Onde param</h3>${saidas.length ? `<ul>${saidas.map(([k, v]) => linha(k, v, maiorS)).join("")}</ul>` : "<p class=\"ajuda\">Sem saídas registradas no período.</p>"}</div>
        <div class="pbm-mini pbm-es-mini">
          <div><b>${relogio(es.tempoMedio)}</b><span>tempo médio na página</span></div>
          <div><b>${num(es.profundidadeSaidaMedia)}%</b><span>rolagem na saída</span></div>
          <div><b>${es.taxaDeSaida == null ? "—" : es.taxaDeSaida.toLocaleString("pt-BR") + "%"}</b><span>saídas por entrada</span></div>
        </div>
      </div>
    </section>`;
  })()}

  <div class="pbm-grade tres">
    <section class="cartao pbm-cartao">
      <header class="pbm-cab"><div>${mascote('comentarios', 44)}<div><span class="pbm-eyebrow">DISPOSITIVOS</span><h2>Quem acessa</h2></div></div></header>
      <div class="pbm-disp"><div class="pbm-barra"><i style="width:${pct(c.mobile, total)}%"></i></div><p><b>${pct(c.mobile, total).toLocaleString("pt-BR")}%</b> celular · <b>${pct(c.desktop, total).toLocaleString("pt-BR")}%</b> computador</p></div>
      <div class="pbm-mini"><div><b>${num(d.interacoes.cliques)}</b><span>toques e cliques</span></div><div><b>${num(d.interacoes.arrastes)}</b><span>arrastes de dedo</span></div><div><b>${c.profundidadeMedia}%</b><span>rolagem média</span></div></div>
    </section>
    <section class="cartao pbm-cartao pbm-calor"><header class="pbm-cab"><div>${mascote('gosto', 44)}<div><span class="pbm-eyebrow">SENSOR DE CALOR</span><h2>Onde o lead tocou</h2></div></div></header>
      <p class="ajuda">Mapa de calor por cima da sua página, com toques, arrastes do dedo, rolagem e o caminho de cada visitante.</p>
      <div class="pbm-calor-previa" aria-hidden="true"><i style="left:22%;top:30%"></i><i style="left:58%;top:52%;--s:1.5"></i><i style="left:40%;top:74%;--s:.8"></i><svg viewBox="0 0 100 60"><path d="M22 18 C 36 30, 52 28, 58 31" fill="none" stroke="#c9b6ff" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="3 3"/></svg></div>
      <a class="btn prim" href="#clientes">Abrir mapa de calor</a>
    </section>
    <section class="cartao pbm-cartao"><header class="pbm-cab"><div>${mascote('colecao', 44)}<div><span class="pbm-eyebrow">SUAS TELAS</span><h2>Páginas</h2></div></div></header>
      ${t.lista.length ? `<ul class="pbm-telas">${t.lista.slice(0, 8).map((x) => `<li><span class="pbm-ponto ${x.ativa ? "on" : ""}"></span><div><b>${esc(x.nome)}</b><small>${x.ativa ? "No ar · /bio/" + esc(x.slug) : "Rascunho"}</small></div><div class="pbm-num"><b>${num(x.visitantes)}</b><small>visitantes</small></div><div class="pbm-num"><b>${num(x.pixGerados)}</b><small>Pix</small></div></li>`).join("")}</ul>` : `<div class="pbm-vazio-cartao">${mascote('colecao', 56)}<p>Nenhuma página criada ainda.</p><a class="btn" href="#bio-priv">Montar a primeira página</a></div>`}
    </section>
  </div>
  ${d.interacoes.limite ? '<p class="ajuda">Amostra dos 20 mil eventos mais recentes do período.</p>' : ""}
  <p class="ajuda pbm-priv">O painel mostra números agregados. Nenhum texto digitado, código Pix ou dado bancário é gravado.</p>
  </div>`;
}
