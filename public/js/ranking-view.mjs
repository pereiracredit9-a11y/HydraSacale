// Ranking de faturamento: pódio com os três primeiros, lista logo abaixo e o perfil da pessoa na própria aba.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export function rotuloPeriodo(periodo, d) {
  if (periodo === "mes") return d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  if (periodo === "semana") { const ini = new Date(d); ini.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const fim = new Date(ini); fim.setDate(ini.getDate() + 6); return "semana de " + ini.getDate() + " a " + fim.toLocaleDateString("pt-BR", { day: "numeric", month: "long" }); }
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
}
export const brl = (centavos) => (Number(centavos || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pos = (n) => String(n).padStart(2, "0");
const nomeVisivel = (r) => (r.exemplo ? `<span class="rk-borrado">${esc(nome(r))}</span>` : esc(nome(r)));
const nome = (r) => r.nick || (r.arroba ? "@" + r.arroba : "Participante");
const avatar = (r, cls = "") => (r.foto ? `<img class="rk-foto ${cls}" src="${esc(r.foto)}" alt="Foto de ${esc(nome(r))}">` : `<span class="rk-foto rk-inicial ${cls}" aria-hidden="true">${esc(nome(r).replace(/^@/, "").slice(0, 1).toUpperCase())}</span>`);
const selo = (o) => { const k = o === "confirmado" || o === "validado" ? o : "declarado"; return `<i class="rk-selo ${k}">${k}</i>`; };
const COROA = '<svg class="rk-coroa" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>';

function podio(rows) {
  const [p1, p2, p3] = rows;
  const lugar = (r, n) => (r
    ? `<div class="rk-lugar rk-l${n}${r.meu ? " meu" : ""}">${n === 1 ? COROA : ""}${avatar(r)}<b>${nomeVisivel(r)}</b><small>${esc(brl(r.centavos))}</small>${selo(r.origem)}<div class="rk-degrau"><strong>${pos(n)}</strong><span>${n === 1 ? "LÍDER" : "PÓDIO"}</span></div></div>`
    : `<div class="rk-lugar rk-l${n} vazio"><span class="rk-foto rk-inicial" aria-hidden="true">·</span><b>Vaga aberta</b><small>—</small><div class="rk-degrau"><strong>${pos(n)}</strong><span>PÓDIO</span></div></div>`);
  return `<div class="rk-podio" role="list" aria-label="Pódio">${lugar(p2, 2)}${lugar(p1, 1)}${lugar(p3, 3)}</div>`;
}

function perfil(s) {
  const p = s.perfil || {}, dia = s.rk?.dia || "", fd = s.fatEditado || p.fatDiaData === dia ? p.fatDia || "" : "", fm = s.fatEditado || p.fatMesMes === dia.slice(0, 7) ? p.fatMes || "" : "";
  return `<details class="rk-perfil" ${s.rkPerfilAberto || !p.nick ? "open" : ""}><summary><span class="rk-perfil-id">${p.foto ? `<img class="rk-foto" src="${esc(p.foto)}" alt="Sua foto">` : `<span class="rk-foto rk-inicial" aria-hidden="true">${esc((p.nick || "V").slice(0, 1).toUpperCase())}</span>`}<span><b>${esc(p.nick || "Monte o seu perfil")}</b><small>${p.participar ? "Aparece no ranking" : "Perfil privado"}</small></span></span><em>Editar perfil</em></summary>
    <div class="rk-perfil-corpo"><div class="rk-campos"><label>Nick<input data-growth-perfil="nick" maxlength="40" value="${esc(p.nick)}" placeholder="Como você quer aparecer"></label><label>@ público<input data-growth-perfil="arroba" maxlength="31" value="${esc(p.arroba)}" placeholder="@seunick"></label><label class="rk-upload">Foto de perfil<input type="file" data-growth-foto accept="image/jpeg,image/png,image/webp"></label></div>
    <div class="rk-campos rk-fat"><label>Faturamento de hoje (R$)<input data-growth-perfil="fatDia" inputmode="decimal" maxlength="20" value="${esc(fd)}" placeholder="0,00"></label><label>Faturamento do mês (R$)<input data-growth-perfil="fatMes" inputmode="decimal" maxlength="20" value="${esc(fm)}" placeholder="0,00"></label><p class="rk-nota">O que você informa aparece com o selo “declarado” até o admin central da Hydra conferir e marcar como “validado”. Pagamentos confirmados pela plataforma ganham o selo “confirmado”. Cada valor vale só no dia ou no mês em que foi informado.</p></div>
    <label class="rk-chave"><span><b>Aparecer no ranking</b><small>Mostra seu nick, sua foto e o seu faturamento no ranking público.</small></span><span class="bio-switch"><input type="checkbox" role="switch" data-growth-perfil="participar" ${p.participar ? "checked" : ""} aria-label="Aparecer no ranking"><i></i></span></label>
    <button class="btn prim" data-growth="salvarPerfil" ${s.busy ? "disabled" : ""}>Salvar meu perfil</button></div></details>`;
}

function adminCard(r) {
  const lista = r.manual || [], total = (p) => (p.lancamentos || []).reduce((n, l) => n + l.centavos, 0);
  return `<details class="rk-admin"><summary><span><b>Lançamentos do administrador</b><small>Só você vê esta área</small></span><em>${lista.length} participante${lista.length === 1 ? "" : "s"}</em></summary><div class="rk-admin-corpo"><p>Faturamento de quem vendeu dentro da plataforma e ainda não tem pedido registrado. Cada salvamento guarda quem lançou e quando.</p>
    ${lista.length ? `<ul>${lista.map((p) => `<li>${avatar(p)}<span><b>${esc(p.nick)}</b><small>@${esc(p.arroba)} · ${(p.lancamentos || []).length} lançamento(s)</small></span><strong>${esc(brl(total(p)))}</strong><button type="button" class="btn sm" data-growth="rkRemover" data-id="${esc(p.id)}">Remover</button></li>`).join("")}</ul>` : ""}
    <div class="rk-lancar"><select id="rkQuem" aria-label="Participante">${lista.map((p) => `<option value="${esc(p.id)}">${esc(p.nick)}</option>`).join("")}</select><select id="rkPer" aria-label="Período do valor"><option value="dia">Hoje</option><option value="semana">Semana</option></select><input id="rkValor" inputmode="decimal" placeholder="Valor em R$" aria-label="Valor em reais"><input id="rkData" type="date" value="${esc(r.dia || "")}" aria-label="Data do faturamento"><button type="button" class="btn" data-growth="rkLancar">Lançar valor</button></div>
    <div class="rk-admin-acoes"><button type="button" class="btn prim" data-growth="rkPreset">Lançar Cortez, Boris e Mateus</button><button type="button" class="btn" data-growth="rkExemplo">${r.exemplo ? "Voltar ao ranking real" : "Prévia com dados de exemplo"}</button></div></div></details>`;
}
export function vRankingPublico(r, periodo) {
  const rows = r?.rows || [], lista = rows.slice(3).map((x) => `<li class="rk-linha"><span class="rk-pos">${pos(x.posicao)}</span>${avatar(x)}<span class="rk-quem"><b>${esc(nome(x))}</b><small>${x.arroba ? "@" + esc(x.arroba) : "Participante"}</small></span><strong class="rk-valor">${esc(brl(x.centavos))}</strong>${selo(x.origem)}</li>`).join("");
  const vazio = !rows.length ? `<div class="rk-vazio"><b>Ninguém no ranking ${periodo === "mes" ? "neste mês" : periodo === "semana" ? "esta semana" : "hoje"} ainda.</b><p>Entre na plataforma, informe o seu faturamento no perfil e ligue “Aparecer no ranking”.</p></div>` : "";
  return `<section class="rk-palco"><div class="rk-palco-cab"><div><span class="rotulo">CLASSIFICAÇÃO OFICIAL</span><h2>Placar ao vivo</h2></div><small><i></i>Atualiza a cada minuto</small></div>${podio(rows)}${vazio}${lista ? `<div class="rk-tabela-cab"><span>POSIÇÃO</span><span>COMPETIDOR</span><span>FATURAMENTO</span></div><ol class="rk-lista">${lista}</ol>` : ""}</section>`;
}
export function vRankingFaturamento(s) {
  const periodo = s.periodo === "dia" ? "dia" : "semana", r = s.rk || { rows: [], eu: null }, rows = r.rows || [], eu = r.eu;
  const hoje = r.dia ? new Date(r.dia + "T12:00:00") : new Date(), rotulo = rotuloPeriodo(periodo, hoje);
  const lista = rows.slice(3).map((x) => `<li class="rk-linha${x.meu ? " meu" : ""}"><span class="rk-pos">${pos(x.posicao)}</span>${avatar(x)}<span class="rk-quem"><b>${nomeVisivel(x)}</b><small>${x.exemplo ? '<span class="rk-borrado">@exemplo</span>' : x.arroba ? "@" + esc(x.arroba) : "Participante"}${x.meu ? " · você" : ""}</small></span><strong class="rk-valor">${esc(brl(x.centavos))}</strong>${selo(x.origem)}</li>`).join("");
  const vazio = !rows.length ? `<div class="rk-vazio"><b>Ninguém no ranking ${periodo === "mes" ? "neste mês" : periodo === "semana" ? "esta semana" : "hoje"} ainda.</b><p>Informe o seu faturamento no perfil acima e ligue “Aparecer no ranking” para entrar. Pagamentos confirmados pela plataforma também contam.</p></div>` : "";
  const minha = eu ? `<section class="rk-eu"><span class="rotulo">SUA POSIÇÃO</span><div class="rk-linha meu"><span class="rk-pos">${eu.posicao ? pos(eu.posicao) : "—"}</span>${avatar({ nick: (s.perfil || {}).nick || "Você", foto: (s.perfil || {}).foto })}<span class="rk-quem"><b>${esc((s.perfil || {}).nick || "Você")}</b><small>${(s.perfil || {}).participar ? "Sua conta" : "Sua conta · privada, só você vê"}</small></span><strong class="rk-valor">${esc(brl(eu.centavos))}</strong></div></section>` : "";
  return `<div class="growth-page rk-pagina" data-growth-panel="ranking">
    <header class="rk-cab"><div><span class="rotulo">COMUNIDADE HYDRA SCALE</span><h1>Ranking</h1><p>Valores validados e confirmados pelo admin central da Hydra · ${esc(rotulo)} · horário de Brasília</p></div>
      <a class="btn sm rk-publico" href="/ranking" target="_blank" rel="noopener">Ver página pública ↗</a><div class="rk-periodos" role="tablist" aria-label="Período">${[["dia", "Hoje"], ["semana", "Esta semana"]].map(([k, n]) => `<button type="button" role="tab" data-growth="periodo" data-periodo="${k}" aria-selected="${periodo === k}">${n}</button>`).join("")}</div></header>
    ${r.exemplo ? '<div class="rk-exemplo" role="note"><b>DADOS DE EXEMPLO</b><span>Prévia só para o administrador: nomes fictícios e borrados. Nada disto aparece para os outros usuários nem na página pública.</span></div>' : ""}
    <p data-growth-status role="status" class="rk-status">${esc(s.erro || s.status)}</p>
    ${perfil(s)}
    ${r.admin ? adminCard(r) : ""}
    <section class="rk-palco"><div class="rk-palco-cab"><div><span class="rotulo">CLASSIFICAÇÃO OFICIAL</span><h2>Placar ao vivo</h2></div><small><i></i>Atualiza a cada minuto</small></div>
      ${podio(rows)}${vazio}
      ${lista ? `<div class="rk-tabela-cab"><span>POSIÇÃO</span><span>COMPETIDOR</span><span>FATURAMENTO</span></div><ol class="rk-lista">${lista}</ol>` : ""}
      ${minha}</section></div>`;
}
