// Ranking geral num bonequinho dourado no canto: toque no troféu para abrir; dia e mês; engrenagem muda nome e foto.
import { mascote } from "./mascote.mjs?v=4.191.0";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (n) => Number(n || 0).toLocaleString("pt-BR");
const traco = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TROFEU = traco('<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M9.5 21l.5-4h4l.5 4"/>');
const ENGRENAGEM = traco('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>');
const FECHAR = traco('<path d="M6 6l12 12M18 6 6 18"/>');
const plural = (n, um, varios) => num(n) + " " + (n === 1 ? um : varios);
// Visual da referência: fundo preto, líder com tag dourada e coroa; os outros com posição, barrinha e views em amarelo.
const COROA = '<svg class="rg-coroa" viewBox="0 0 24 14" aria-hidden="true"><path d="M2 12 1 3l6 4 5-6 5 6 6-4-1 9z" fill="#facc15" stroke="#a16207" stroke-width=".8" stroke-linejoin="round"/><circle cx="1" cy="3" r="1.3" fill="#facc15"/><circle cx="12" cy="1.3" r="1.3" fill="#facc15"/><circle cx="23" cy="3" r="1.3" fill="#facc15"/></svg>';
const iniciais = (nome) => String(nome || "?").replace(/[^\p{L}\p{N}]+/gu, " ").trim().slice(0, 2).toUpperCase() || "?";
const avatar = (p) => (/^(data:image\/|\/img\/)/.test(p.foto || "") ? `<img class="rg-foto" src="${esc(p.foto)}" alt="">` : `<span class="rg-foto rg-inicial" aria-hidden="true">${esc(iniciais(p.nome))}</span>`);
const linha = (periodo, topo) => (l) => {
  const sub = `${plural(l.contas, "conta", "contas")} com views · ${plural(l.posts || 0, "post", "posts")} ${periodo === "mes" ? "no mês" : "hoje"}`;
  const nome = `<strong><span class="rg-nome">${esc(l.nome)}</span>${l.meu ? " <i>você</i>" : ""}</strong>`;
  if (l.posicao === 1) return `<li class="rg-linha lider${l.meu ? " meu" : ""}"><span class="rg-sr">1º lugar</span><span class="rg-av">${COROA}${avatar(l)}</span><span class="rg-quem"><span class="rg-tag">LÍDER DO ${periodo === "mes" ? "MÊS" : "DIA"}</span>${nome}<small>${sub}</small></span><span class="rg-views"><strong>${num(l.views)}</strong><small>views ${periodo === "mes" ? "no mês" : "hoje"}</small></span></li>`;
  const pct = topo > 0 ? Math.max(3, Math.min(100, Math.round((l.views / topo) * 100))) : 3;
  return `<li class="rg-linha p${Math.min(l.posicao, 4)}${l.meu ? " meu" : ""}"><b class="rg-pos"><span class="rg-sr">${l.posicao}º lugar</span><span aria-hidden="true">${l.posicao}º</span></b>${avatar(l)}<span class="rg-quem">${nome}<small>${sub}</small><span class="rg-barra" aria-hidden="true"><i style="width:${pct}%"></i></span></span><span class="rg-views"><strong>${num(l.views)} views</strong></span></li>`;
};

function ajustesHtml(r = {}, salvando) {
  return `<form class="rg-ajustes" data-rg-form><div class="rg-previa">${avatar(r)}<label class="rg-btn">Escolher foto<input type="file" accept="image/jpeg,image/png,image/webp" data-rg="foto" hidden></label>${r.foto ? '<button type="button" class="rg-btn" data-rg="semfoto">Tirar foto</button>' : ""}</div>
    <label class="rg-campo">Nome no ranking<input name="rg-nome" maxlength="40" value="${esc(r.nome)}" placeholder="Nome da sua conta"></label>
    <label class="rg-marca"><input type="checkbox" name="rg-aparecer" ${r.aparecer === false ? "" : "checked"}> Aparecer no ranking</label>
    <small>Os outros veem só o nome, a foto, quantas contas você tem, quantos posts e as views.</small>
    <div class="rg-acoes"><button type="button" class="rg-btn" data-rg="voltar">Voltar</button><button type="submit" class="rg-btn ouro" ${salvando ? "disabled" : ""}>${salvando ? "Salvando…" : "Salvar"}</button></div></form>`;
}

// Top 5; se você estiver mais abaixo, sua linha aparece no fim com a sua posição.
const visiveis = (linhas) => { const top = linhas.slice(0, 5), eu = linhas.find((l) => l.meu); return eu && eu.posicao > 5 ? [...top, eu] : top; };
export function vRankingGeral({ aberto, periodo = "dia", dados, ajustes, rascunho, carregando, salvando, erro, anima } = {}) {
  const botao = `<button type="button" class="rg-botao" data-rg="abrir" aria-expanded="${!!aberto}" aria-label="Ranking da plataforma" title="Ranking da plataforma">${mascote("ranking", 58)}<span class="rg-trofeu">${TROFEU}</span></button>`;
  if (!aberto) return botao;
  const linhas = dados?.linhas || [];
  const corpo = erro ? `<div class="rg-vazio" role="alert"><p>${esc(erro)}</p><button type="button" class="rg-btn" data-rg="recarregar">Tentar de novo</button></div>`
    : ajustes ? ajustesHtml(rascunho, salvando)
    : carregando && !dados ? '<p class="rg-vazio" role="status">Carregando o ranking…</p>'
    : (linhas.length ? `<ol class="rg-lista">${visiveis(linhas).map(linha(periodo, linhas[0]?.views || 0)).join("")}</ol>` : '<p class="rg-vazio">Ninguém no ranking ainda.</p>') +
      (dados?.eu?.aparecer === false ? '<p class="rg-nota">Você está fora do ranking. Ligue na engrenagem.</p>' : "") +
      `<p class="rg-nota">${periodo === "mes" ? "Soma das views ganhas em cada dia do mês, contadas desde que o ranking entrou no ar." : "Views ganhas hoje. Atualiza ao longo do dia."}</p>`;
  const aba = (id, nome) => `<button type="button" role="tab" data-rg="periodo" data-v="${id}" aria-selected="${periodo === id}">${nome}</button>`;
  return `<section class="rg-painel${anima === "abrir" ? " abrindo" : ""}" role="dialog" aria-label="Ranking da plataforma"><header>${ajustes ? `<h2>Meu nome e foto</h2>` : `<div class="rg-titulos"><small>Ranking de views do ${periodo === "mes" ? "mês" : "dia"}</small><h2>Top 5 melhores players do ${periodo === "mes" ? "mês" : "dia"}</h2></div>`}
    <button type="button" class="rg-icone" data-rg="ajustes" aria-label="Personalizar nome e foto" aria-pressed="${!!ajustes}">${ENGRENAGEM}</button><button type="button" class="rg-icone" data-rg="fechar" aria-label="Fechar ranking">${FECHAR}</button></header>
    ${ajustes ? "" : `<div class="rg-abas${anima === "aba" ? " deslizando" : ""}" role="tablist" data-ativo="${periodo}"><span class="rg-ind" aria-hidden="true"></span>${aba("dia", "Dia")}${aba("mes", "Mês")}</div>`}${corpo}</section>${botao}`;
}

async function reduzirFoto(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 8 * 1024 ** 2) throw Error("Use uma foto JPG, PNG ou WebP de até 8 MB.");
  const b = await createImageBitmap(file), c = document.createElement("canvas"), lado = Math.min(b.width, b.height);
  c.width = c.height = 160;
  c.getContext("2d").drawImage(b, (b.width - lado) / 2, (b.height - lado) / 2, lado, lado, 0, 0, 160, 160);
  b.close();
  return c.toDataURL("image/jpeg", 0.8);
}

export function instalarRankingGeral(api) {
  if (typeof document === "undefined" || document.getElementById("rankingGeral")) return;
  const raiz = document.createElement("div"), s = { aberto: false, periodo: "dia" };
  raiz.id = "rankingGeral"; raiz.className = "rg";
  document.body.append(raiz);
  let pedido = 0;
  // A animação de abrir e a da aba valem só na pintura em que aconteceram.
  const pintar = () => { raiz.innerHTML = vRankingGeral(s); s.anima = null; };
  const lerRascunho = () => {
    const f = raiz.querySelector("[data-rg-form]");
    if (f) s.rascunho = { ...s.rascunho, nome: f.elements["rg-nome"].value, aparecer: f.elements["rg-aparecer"].checked };
  };
  async function carregar() {
    const n = ++pedido, periodo = s.periodo;
    s.carregando = true; s.erro = ""; pintar();
    try { const d = await api("workspace/ranking-geral?periodo=" + periodo); if (n !== pedido) return; s.dados = d; }
    catch (e) { if (n !== pedido) return; s.erro = "Não deu para carregar o ranking: " + (e.message || e); }
    s.carregando = false; if (s.aberto) pintar();
  }
  const fechar = () => { s.aberto = false; s.ajustes = false; pintar(); raiz.querySelector("[data-rg=abrir]")?.focus(); };
  raiz.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-rg]");
    if (!b || b.tagName !== "BUTTON") return;
    const acao = b.dataset.rg;
    if (acao === "abrir") { if (s.aberto) return fechar(); s.aberto = true; s.anima = "abrir"; carregar(); }
    else if (acao === "fechar") fechar();
    else if (acao === "periodo") { if (s.periodo === b.dataset.v) return; s.periodo = b.dataset.v; s.dados = null; s.anima = "aba"; carregar(); }
    else if (acao === "recarregar") carregar();
    else if (acao === "ajustes") { s.ajustes = !s.ajustes && !!s.dados; s.rascunho = s.dados ? { ...s.dados.eu } : null; pintar(); }
    else if (acao === "voltar") { s.ajustes = false; pintar(); }
    else if (acao === "semfoto") { lerRascunho(); s.rascunho.foto = ""; s.rascunho.mudouFoto = true; pintar(); }
  });
  raiz.addEventListener("change", async (ev) => {
    if (ev.target.dataset?.rg !== "foto" || !ev.target.files[0]) return;
    lerRascunho();
    try { s.rascunho.foto = await reduzirFoto(ev.target.files[0]); s.rascunho.mudouFoto = true; pintar(); }
    catch (e) { s.erro = e.message; s.ajustes = false; pintar(); }
  });
  raiz.addEventListener("submit", async (ev) => {
    ev.preventDefault(); lerRascunho();
    const r = s.rascunho;
    // A foto só vai quando a pessoa mexeu nela: a padrão continua sendo a da plataforma.
    const corpo = { nome: r.nome, aparecer: r.aparecer, ...(r.mudouFoto ? { foto: r.foto } : {}) };
    s.salvando = true; pintar();
    try { s.dados = await api("workspace/ranking-geral?periodo=" + s.periodo, { metodo: "PUT", corpo }); s.ajustes = false; }
    catch (e) { s.erro = "Não deu para salvar: " + (e.message || e); s.ajustes = false; }
    s.salvando = false; pintar();
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && s.aberto) fechar(); });
  pintar();
}
