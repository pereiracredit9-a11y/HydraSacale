// Painel de transações da Hydra Priv: a leitura de gateway — cada Pix com valor, status,
// página, data e hora. Sem código Pix, sem dado do comprador: só o que aconteceu.
import {mascote} from './mascote.mjs?v=4.191.0';

const brl = (c) => (Number(c || 0) / 100).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
const num = (n) => Number(n || 0).toLocaleString('pt-BR');
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 0);

// Brasília fixo: o servidor está em UTC e o dono lê o relógio daqui.
function quando(iso, comAno = false) {
  const t = Date.parse(iso || '');
  if (!Number.isFinite(t)) return {rotulo: '—', hora: ''};
  const d = new Date(t - 3 * 3600000);
  const dia = d.toISOString().slice(0, 10);
  const agora = new Date(Date.now() - 3 * 3600000);
  const hoje = agora.toISOString().slice(0, 10);
  const ontem = new Date(agora.getTime() - 86400000).toISOString().slice(0, 10);
  const dd = String(d.getUTCDate()).padStart(2, '0'), mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const rotulo = dia === hoje ? 'hoje' : dia === ontem ? 'ontem' : comAno ? `${dd}/${mm}/${d.getUTCFullYear()}` : `${dd}/${mm}`;
  const hora = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  return {rotulo, hora};
}

const NOME_STATUS = {pago: 'Pago', aguardando: 'Aguardando', expirado: 'Expirado', falha: 'Falha', reembolsado: 'Reembolsado', outro: 'Em análise'};
const FILTROS = [['todos', 'Todas'], ['pago', 'Pagas'], ['aguardando', 'Aguardando'], ['expirado', 'Expiradas'], ['falha', 'Falhas']];

const kpi = (quem, rotulo, valor, nota, tom = '', dica = '') =>
  `<article class="pbm-kpi ${tom}"${dica ? ` title="${dica.replace(/"/g, '&quot;')}" tabindex="0"` : ''}><div class="pbm-kpi-cab"><span>${rotulo}${dica ? ' <i class="pbm-info" aria-hidden="true">?</i>' : ''}</span>${mascote(quem, 36)}</div><b>${valor}</b><small>${nota}</small></article>`;

function graficoReceita(serie) {
  if (!serie?.length) return `<div class="pbm-grafico-vazio trx-vazio">${mascote('media', 64)}<p>Nenhum Pix pago neste período. A primeira venda aparece aqui.</p></div>`;
  const W = 700, H = 190, pad = 16, n = serie.length, max = Math.max(1, ...serie.map((s) => s.centavos));
  const bw = Math.min(38, (W - pad * 2) / n - 8), x = (i) => pad + (i + 0.5) * ((W - pad * 2) / n);
  const y = (v) => H - 34 - (v / max) * (H - 58);
  const barras = serie.map((s, i) => {
    const h = Math.max(3, H - 34 - y(s.centavos));
    return `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${y(s.centavos).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="url(#trxBarra)"><title>${s.dia.split('-').reverse().slice(0, 2).join('/')}: ${brl(s.centavos)} em ${s.pagos} Pix</title></rect>`;
  }).join('');
  const rotulos = serie.map((s, i) => (n > 10 && i % Math.ceil(n / 8) ? '' : `<text x="${x(i).toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="9.5" fill="currentColor" opacity=".5">${s.dia.split('-').reverse().slice(0, 2).join('/')}</text>`)).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="pbm-grafico trx-grafico" role="img" aria-label="Receita recebida por dia"><defs><linearGradient id="trxBarra" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3ecf8e" stop-opacity=".95"/><stop offset="1" stop-color="#3ecf8e" stop-opacity=".16"/></linearGradient></defs>${barras}${rotulos}</svg>`;
}

function linha(l, esc) {
  const q = quando(l.pagoEm || l.criadoEm);
  const idCurto = l.externo ? l.externo.slice(-8) : '';
  const c = quando(l.criadoEm);
  const detalhe = l.pagoEm
    ? `criado ${c.rotulo} às ${c.hora} · pago às ${quando(l.pagoEm).hora}`
    : l.criadoEm ? `criado ${c.rotulo} às ${c.hora}` : 'sem data registrada';
  return `<li class="trx-linha st-${esc(l.categoria)}">
    <div class="trx-quando"><b>${esc(q.rotulo)}</b><span>${esc(q.hora)}</span></div>
    <div class="trx-plano"><b>${esc(l.titulo)}</b><small>${esc(detalhe)}</small></div>
    <div class="trx-pagina"><span title="${esc(l.pagina)}">${esc(l.pagina)}</span>${l.slug ? `<small>/bio/${esc(l.slug)}</small>` : '<small>painel</small>'}</div>
    <div class="trx-status"><i class="trx-selo ${esc(l.categoria)}">${esc(NOME_STATUS[l.categoria] || 'Em análise')}</i></div>
    <div class="trx-id"><code>${idCurto ? esc(idCurto) : '—'}</code></div>
    <div class="trx-valor"><b>${brl(l.centavos)}</b>${l.moeda && l.moeda !== 'BRL' ? `<small>${esc(l.moeda)}</small>` : ''}</div>
  </li>`;
}

export function vTransacoesPriv(S, esc) {
  const d = S.transacoes;
  if (!d || d.carregando) return `<div class="pbm"><section class="cartao vazio pbm-carregando"><h1>Transações</h1><p>Buscando as transações no gateway…</p></section></div>`;
  if (d.erro) return `<div class="pbm"><section class="cartao vazio"><h1>Transações</h1><p role="alert">${esc(d.erro)}</p><button class="btn prim" data-acao="transAtualizar">Tentar novamente</button></section></div>`;
  const r = d.resumo, dias = S.transacoesDias || 7, filtro = S.transacoesFiltro || 'todos';
  const hora = quando(d.atualizadoEm).hora;
  const lista = (d.transacoes || []).filter((l) => filtro === 'todos' || l.categoria === filtro);
  const periodo = [['1', '24 horas'], ['7', '7 dias'], ['30', '30 dias'], ['90', '90 dias']];
  return `<div class="pbm trx">
  <header class="pbm-topo">
    <div class="pbm-topo-txt">
      <span class="pbm-eyebrow">HYDRA PRIV / TRANSAÇÕES</span>
      <h1>Cada Pix, <em>no lugar certo.</em></h1>
      <p>Total de transações, status e recebimento do gateway. Atualizado às ${esc(hora)}.</p>
      <div class="pbm-acoes"><span class="pbm-live"><i></i> ao vivo</span></div>
    </div>
    <div class="pbm-cena" aria-hidden="true">${mascote('tracker', 100, 'pbm-bot-grande')}${mascote('curtidas', 60, 'pbm-bot-par')}<span class="pbm-fala">${r.pagas ? `${num(r.pagas)} Pix pago${r.pagas > 1 ? 's' : ''} no período.` : 'Nenhum Pix pago ainda.'}</span></div>
  </header>

  <div class="trx-filtros" role="group" aria-label="Período das transações">
    ${periodo.map(([v, t]) => `<button type="button" class="${String(dias) === v ? 'sel' : ''}" data-acao="transPeriodo" data-dias="${v}">${t}</button>`).join('')}
    <button type="button" class="trx-refresh" data-acao="transAtualizar" aria-label="Atualizar transações" title="Atualizar">↻</button>
  </div>

  <section class="pbm-kpis" aria-label="Resumo das transações">
    ${kpi('campanha', 'Recebido no período', brl(r.receitaCentavos), `${num(r.pagas)} transaç${r.pagas === 1 ? 'ão paga' : 'ões pagas'}`, r.receitaCentavos ? 'ok' : '', 'Soma dos Pix confirmados como pagos no período, em valor bruto, antes da taxa do gateway.')}
    ${kpi('tracker', 'Total de transações', num(r.total), `${num(r.aguardando)} aguardando · ${num(r.falhas + r.expiradas)} sem pagar`, '', 'Todos os Pix criados no período nas suas páginas e cobranças avulsas do painel. Gerar Pix não é pagar.')}
    ${kpi('ideia', 'Aguardando pagamento', num(r.aguardando), brl(r.aguardandoCentavos), 'alerta', 'Códigos Pix gerados que ainda não foram pagos. O gateway confirma sozinho quando o cliente paga.')}
    ${kpi('acervo', 'Taxa de aprovação', r.taxaAprovacao == null ? '—' : r.taxaAprovacao.toLocaleString('pt-BR') + '%', r.total ? `${num(r.pagas)} de ${num(r.total)}` : 'sem transações no período', r.taxaAprovacao >= 50 ? 'ok' : '', 'Pagos ÷ total de transações. Fica baixa porque o mesmo cliente costuma gerar vários Pix e pagar só um.')}
    ${kpi('gosto', 'Ticket médio', brl(r.ticketMedioCentavos), r.pagas ? 'média por Pix pago' : 'sem pagamento ainda', '', 'Receita recebida dividida pelos Pix pagos no período.')}
  </section>

  <section class="cartao pbm-cartao trx-grafico-caixa">
    <header class="pbm-cab"><div>${mascote('media', 44)}<div><span class="pbm-eyebrow">RECEBIMENTO</span><h2>Recebido por dia</h2><small class="ajuda">Brasília · só Pix confirmados</small></div></div><span class="pbm-selo">${esc(d.periodoRotulo || '')}</span></header>
    ${graficoReceita(d.serie)}
  </section>

  <section class="cartao pbm-cartao trx-caixa">
    <header class="pbm-cab"><div>${mascote('tracker', 44)}<div><span class="pbm-eyebrow">EXTRATO</span><h2>Transações</h2><small class="ajuda">${num(lista.length)} de ${num(r.total)} no período · as 300 mais recentes</small></div></div>
      <div class="trx-chips" role="group" aria-label="Filtrar por status">${FILTROS.map(([v, t]) => `<button type="button" class="${filtro === v ? 'sel' : ''}" data-acao="transFiltro" data-filtro="${v}">${t}${v === 'todos' ? '' : v === 'pago' ? ` ${num(r.pagas)}` : v === 'aguardando' ? ` ${num(r.aguardando)}` : v === 'expirado' ? ` ${num(r.expiradas)}` : ` ${num(r.falhas)}`}</button>`).join('')}</div>
    </header>
    ${lista.length ? `<div class="trx-tabela-caixa">
      <div class="trx-cab-linha" aria-hidden="true"><span>Data</span><span>Transação</span><span>Página</span><span>Status</span><span>ID gateway</span><span>Valor</span></div>
      <ul class="trx-lista">${lista.map((l) => linha(l, esc)).join('')}</ul>
    </div>` : `<div class="pbm-vazio-cartao">${mascote('colecao', 56)}<p>Nenhuma transação com esse filtro no período.</p></div>`}
    <p class="ajuda">Sem código Pix e sem dado do comprador: o extrato mostra valor, plano, página, status e o final do ID do gateway.</p>
  </section>
  </div>`;
}
