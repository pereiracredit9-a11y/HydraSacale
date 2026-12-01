import {fotoConta} from './profile-account-view.mjs';
// Painel "Suas contas": rostos com anel, saúde da operação e detalhe de cada conta.
const REDES = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube" };
const num = (n) => (Number.isFinite(Number(n)) && n !== null ? Number(n).toLocaleString("pt-BR") : "—");
export function contasDaOperacao(S) {
  const lista = [];
  for (const i of S.integracoes || []) for (const c of i.contas || []) lista.push({ ...c, integ: i.id, integNome: i.nome });
  return lista;
}
export function estadoConta(S, c) {
  if (!c.ativa || c.precisaReconectar) return "off";
  const s = (S.saude?.contas || []).find((x) => x.rede === c.rede && (x.id ? x.id === c.id : x.usuario === c.usuario));
  return s && s.ok === false ? "ruim" : "ok";
}
const letra = (c) => String(c.usuario || "?").replace(/^@/, "").slice(0, 1).toUpperCase();
const foto = (c, esc, cls = "") => (fotoConta(c) ? `<img class="${cls}" src="${esc(c.foto.startsWith('data:')?c.foto:'/api/foto-conta?u='+encodeURIComponent(c.foto))}" alt="" loading="lazy" decoding="async" data-hy-letra="${esc(letra(c))}">` : `<span class="hy-inicial ${cls}">${esc(letra(c))}</span>`);
// Se a foto não carregar, troca pela inicial em vez de deixar um círculo preto.
if (typeof document !== "undefined" && typeof document.addEventListener === "function") document.addEventListener("error", (ev) => { const i = ev.target; if (i?.tagName !== "IMG" || i.dataset?.hyLetra === undefined) return; const s = document.createElement("span"); s.className = "hy-inicial " + i.className; s.textContent = i.dataset.hyLetra; i.replaceWith(s); }, true);
const ROTULO = { ok: "Saudável", ruim: "Com problema", off: "Pausada" };
export function vPainelContas(S, esc, { agendados = 0, atencao = 0 } = {}) {
  // Contas com foto e conectadas primeiro; sem foto/pausadas vão para o fim.
  const peso = (c) => (fotoConta(c) ? 0 : 2) + (estadoConta(S, c) === "off" ? 1 : 0);
  const contas = contasDaOperacao(S).map((c, i) => ({ c, i })).sort((a, b) => peso(a.c) - peso(b.c) || a.i - b.i).map((x) => x.c).filter((c) => estadoConta(S, c) !== "off"); // suspensas/pausadas saem da rota e da contagem
  if (!contas.length) return "";
  const estados = contas.map((c) => estadoConta(S, c)), ruins = estados.filter((e) => e === "ruim").length, pausadas = estados.filter((e) => e === "off").length, ativas = estados.filter((e) => e === "ok").length;
  const geral = ruins ? "critico" : pausadas || atencao ? "atencao" : "saudavel", textoGeral = { critico: "Operação com problema", atencao: "Operação pede atenção", saudavel: "Operação saudável" }[geral];
  const det = S.contaDetalhe ? contas.find((c) => c.integ + "/" + c.id === S.contaDetalhe) : null;
  const chip = (c, i) => `<button type="button" class="hy-story ${estados[i]}" data-acao="contaDetalhe" data-chave="${esc(c.integ + "/" + c.id)}" aria-pressed="${det === c}" aria-label="@${esc(c.usuario)}, ${ROTULO[estados[i]]}"><span class="hy-anel">${foto(c, esc)}<i aria-hidden="true"></i></span><b>@${esc(c.usuario)}</b><small>${esc(REDES[c.rede] || c.rede)}</small></button>`;
  return `<section class="hy-contas" aria-label="Suas contas e a saúde da operação">
    <header><div><span class="rotulo">SUAS CONTAS</span><h2>${contas.length} conta${contas.length > 1 ? "s" : ""} na operação</h2></div><span class="hy-geral ${geral}"><i></i>${textoGeral}</span></header>
    <div class="hy-stories" role="list">${contas.map(chip).join("")}</div>
    ${det ? vDetalhe(S, det, estadoConta(S, det), esc) : '<p class="hy-dica">Toque numa conta para ver a saúde e as métricas dela.</p>'}
    <div class="hy-metricas"><div><b>${ativas}<small>/${contas.length}</small></b><span>contas ativas</span></div><div><b>${ruins + pausadas}</b><span>precisam de atenção</span></div><div><b>${agendados}</b><span>posts agendados</span></div><div><b>${atencao}</b><span>publicações com alerta</span></div></div>
  </section>`;
}
function vDetalhe(S, c, estado, esc) {
  const ativa = S.integracaoId === c.integ && S.contaId === c.id, t = ativa ? S.res?.totais : null;
  const texto = { ok: "Conectada e publicando normalmente.", ruim: "Esta conta desconectou ou não está conseguindo postar. Reconecte em Ajustes.", off: "Esta conta está pausada ou precisa ser reconectada." }[estado];
  const tile = (n, v) => `<div><b>${num(v)}</b><span>${n}</span></div>`;
  return `<div class="hy-detalhe ${estado}">
    <div class="hy-det-id">${foto(c, esc, "hy-det-foto")}<div><b>@${esc(c.usuario)}</b><small>${esc(REDES[c.rede] || c.rede)} · ${esc(c.provider === "instagram" ? "API oficial" : c.integNome || "Zernio")}</small><span class="hy-estado ${estado}"><i></i>${ROTULO[estado]}</span></div><button type="button" class="hy-fechar" data-acao="contaFechar" aria-label="Fechar detalhe">×</button></div>
    <p class="hy-det-texto">${texto}</p>
    ${t ? `<div class="hy-det-numeros">${tile("visualizações", t.views)}${tile("alcance", t.alcance)}${tile("curtidas", t.curtidas)}${tile("comentários", t.comentarios)}</div>` : '<p class="hy-dica">Abra as métricas para carregar os números desta conta.</p>'}
    <div class="hy-det-acoes"><button type="button" class="btn prim" data-acao="contaMetricas" data-integracao="${esc(c.integ)}" data-conta="${esc(c.id)}">Ver métricas completas</button>${ativa ? "" : `<button type="button" class="btn" data-acao="trocarIntegracao" data-integracao="${esc(c.integ)}" data-conta="${esc(c.id)}">Gerenciar esta conta</button>`}${c.provider === "instagram" ? `<button type="button" class="btn" data-acao="conectarInstagram">Reconectar</button>` : '<a class="btn" href="#ajustes">Reconectar</a>'}<button type="button" class="btn perigo" data-acao="removerIntegracao" data-integracao="${esc(c.integ)}">Desconectar</button></div>
  </div>`;
}
