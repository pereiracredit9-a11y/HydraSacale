// Ranking geral num bonequinho dourado no canto: toque no troféu para abrir; dia e mês; engrenagem muda nome e foto.
import { mascote } from "./mascote.mjs?v=4.191.0";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (n) => Number(n || 0).toLocaleString("pt-BR");
const traco = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TROFEU = traco('<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M9.5 21l.5-4h4l.5 4"/>');
const ENGRENAGEM = traco('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>');
const BAIXAR = traco('<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>');
const FECHAR = traco('<path d="M6 6l12 12M18 6 6 18"/>');
const plural = (n, um, varios) => num(n) + " " + (n === 1 ? um : varios);
const iniciais = (nome) => String(nome || "?").replace(/[^\p{L}\p{N}]+/gu, " ").trim().slice(0, 2).toUpperCase() || "?";
const avatar = (p) => (/^(data:image\/|\/img\/)/.test(p.foto || "") ? `<img class="rg-foto" src="${esc(p.foto)}" alt="">` : `<span class="rg-foto rg-inicial" aria-hidden="true">${esc(iniciais(p.nome))}</span>`);
// Pódio dos Mono Bots: cada posição tem o bonequinho da sua cor com o prêmio (troféu, medalha de prata, de bronze).
const grad = (id, a, b, c) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>`;
const TROFEU_OURO = `<svg class="rg-trofeu-ouro" viewBox="0 0 32 32" aria-hidden="true">${grad("rgOuro", "#fff6c9", "#f7c21a", "#a8710a")}<path d="M9 5h14v8a7 7 0 0 1-14 0z" fill="url(#rgOuro)"/><path d="M9 7H5v2a6 6 0 0 0 5.4 6M23 7h4v2a6 6 0 0 1-5.4 6" fill="none" stroke="url(#rgOuro)" stroke-width="2.2" stroke-linecap="round"/><path d="M14.5 19.5h3l.6 4.5h-4.2zM10 24h12v4H10z" fill="url(#rgOuro)"/><path d="m16 8 1.2 2.5 2.7.3-2 1.8.6 2.7-2.5-1.4-2.5 1.4.6-2.7-2-1.8 2.7-.3z" fill="#fffbe8"/></svg>`;
const medalha = (n, classe, id, a, b, c) => `<svg class="rg-medalha ${classe}" viewBox="0 0 32 32" aria-hidden="true">${grad(id, a, b, c)}<path d="M8 2h6l4 11h-6zM24 2h-6l-4 11h6z" fill="url(#${id})" opacity=".75"/><circle cx="16" cy="20.5" r="9.5" fill="url(#${id})"/><circle cx="16" cy="20.5" r="6.6" fill="none" stroke="#fff" stroke-opacity=".65"/><text x="16" y="24.3" text-anchor="middle" font-size="10.5" font-weight="800" fill="#1c1712">${n}</text></svg>`;
const PODIO = [
  { forma: "bolha", cor: "#f7c21a", px: 60, premio: TROFEU_OURO },
  { forma: "macio", cor: "#d9dbe0", px: 46, premio: medalha(2, "prata", "rgPrata", "#ffffff", "#c9ccd1", "#7d8086") },
  { forma: "quadrado", cor: "#d98a4e", px: 46, premio: medalha(3, "bronze", "rgBronze", "#ffd9b8", "#d98a4e", "#8a4a22") },
];
const bot = ({ forma, cor, px }) => `<span class="hb" data-mono-bot="${forma},${cor},${px}" style="--hb:${cor};--hb-px:${px}px" aria-hidden="true"></span>`;
const VOCE = " <i>você</i>";
function degrau(l, n) {
  const p = PODIO[n - 1], cena = `<span class="rg-cena">${bot(p)}<span class="rg-premio">${p.premio}</span></span>`, base = `<span class="rg-base" aria-hidden="true">${n}</span>`;
  if (!l) return `<li class="rg-degrau d${n} vago">${cena}<span class="rg-cartao"><small>Lugar vago</small></span>${base}</li>`;
  return `<li class="rg-degrau d${n}${l.meu ? " meu" : ""}"><span class="rg-sr">${n}º lugar</span>${cena}<span class="rg-cartao">${avatar(l)}<strong class="rg-nome" title="${esc(l.nome)}">${esc(l.nome)}</strong>${l.meu ? VOCE : ""}<span class="rg-views"><strong>${num(l.views)}</strong><small>views</small></span><small>${plural(l.contas, "conta", "contas")}</small><small>${plural(l.posts || 0, "post", "posts")}</small></span>${base}</li>`;
}
const linha = (l) => `<li class="rg-linha${l.meu ? " meu" : ""}${l.posicao > 5 ? " fora" : ""}"><b class="rg-pos"><span class="rg-sr">${l.posicao}º lugar</span><span class="rg-chip" aria-hidden="true">${l.posicao}</span></b>${avatar(l)}<span class="rg-quem"><strong><span class="rg-nome">${esc(l.nome)}</span>${l.meu ? VOCE : ""}</strong><small>${plural(l.contas, "conta", "contas")} · ${plural(l.posts || 0, "post", "posts")}</small></span><span class="rg-views"><strong>${num(l.views)}</strong><small>views</small></span></li>`;
// Pódio com os três primeiros, lista até o 5º e a sua linha à parte quando você está mais abaixo.
function placar(linhas) {
  const eu = linhas.find((l) => l.meu), resto = linhas.slice(3, 5).map(linha);
  if (eu && eu.posicao > 5) resto.push('<li class="rg-sep">Sua posição</li>', linha(eu));
  return `<ol class="rg-podio">${[1, 2, 3].map((n) => degrau(linhas[n - 1], n)).join("")}</ol>${resto.length ? `<ol class="rg-lista" start="4">${resto.join("")}</ol>` : ""}`;
}

function ajustesHtml(r = {}, salvando) {
  return `<form class="rg-ajustes" data-rg-form><div class="rg-previa">${avatar(r)}<label class="rg-btn">Escolher foto<input type="file" accept="image/jpeg,image/png,image/webp" data-rg="foto" hidden></label>${r.foto ? '<button type="button" class="rg-btn" data-rg="semfoto">Tirar foto</button>' : ""}</div>
    <label class="rg-campo">Nome no ranking<input name="rg-nome" maxlength="40" value="${esc(r.nome)}" placeholder="Nome da sua conta"></label>
    <label class="rg-marca"><input type="checkbox" name="rg-aparecer" ${r.aparecer === false ? "" : "checked"}> Aparecer no ranking</label>
    <small>Os outros veem só o nome, a foto, quantas contas você tem, quantos posts e as views.</small>
    <div class="rg-acoes"><button type="button" class="rg-btn" data-rg="voltar">Voltar</button><button type="submit" class="rg-btn ouro" ${salvando ? "disabled" : ""}>${salvando ? "Salvando…" : "Salvar"}</button></div></form>`;
}

export function vRankingGeral({ aberto, periodo = "dia", dados, ajustes, rascunho, carregando, salvando, erro, anima, baixando, avisoPng } = {}) {
  const botao = `<button type="button" class="rg-botao" data-rg="abrir" aria-expanded="${!!aberto}" aria-label="Ranking da plataforma" title="Ranking da plataforma">${mascote("ranking", 58)}<span class="rg-trofeu">${TROFEU}</span></button>`;
  if (!aberto) return botao;
  const linhas = dados?.linhas || [];
  const corpo = erro ? `<div class="rg-vazio" role="alert"><p>${esc(erro)}</p><button type="button" class="rg-btn" data-rg="recarregar">Tentar de novo</button></div>`
    : ajustes ? ajustesHtml(rascunho, salvando)
    : carregando && !dados ? '<p class="rg-vazio" role="status">Carregando o ranking…</p>'
    : '<div class="rg-corpo">' + (avisoPng ? `<p class="rg-nota" role="alert">${esc(avisoPng)}</p>` : "") + (linhas.length ? placar(linhas) : '<p class="rg-vazio">Ninguém no ranking ainda.</p>') +
      (dados?.eu?.aparecer === false ? '<p class="rg-nota">Você está fora do ranking. Ligue na engrenagem.</p>' : "") +
      `<p class="rg-nota">${periodo === "mes" ? "Soma das views ganhas em cada dia do mês, contadas desde que o ranking entrou no ar." : "Views ganhas hoje. Atualiza ao longo do dia."}</p></div>`;
  const aba = (id, nome) => `<button type="button" role="tab" data-rg="periodo" data-v="${id}" aria-selected="${periodo === id}">${nome}</button>`;
  return `<section class="rg-painel${anima === "abrir" ? " abrindo" : ""}" role="dialog" aria-label="Ranking da plataforma"><header><span class="rg-taca">${TROFEU}</span>${ajustes ? `<h2>Meu nome e foto</h2>` : `<div class="rg-titulos"><small>Só os melhores habitam o pódio</small><h2>Pódio dos players em destaque · ${periodo === "mes" ? "mês" : "hoje"}</h2></div>`}
    ${ajustes ? "" : `<button type="button" class="rg-icone" data-rg="png" aria-label="Baixar PNG" title="Baixar PNG"${!linhas.length || baixando ? " disabled" : ""}${baixando ? ' aria-busy="true"' : ""}>${BAIXAR}</button>`}<button type="button" class="rg-icone" data-rg="ajustes" aria-label="Personalizar nome e foto" aria-pressed="${!!ajustes}">${ENGRENAGEM}</button><button type="button" class="rg-icone" data-rg="fechar" aria-label="Fechar ranking">${FECHAR}</button></header>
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
    s.avisoPng = "";
    s.carregando = true; s.erro = ""; pintar();
    try { const d = await api("workspace/ranking-geral?periodo=" + periodo); if (n !== pedido) return; s.dados = d; }
    catch (e) { if (n !== pedido) return; s.erro = "Não deu para carregar o ranking: " + (e.message || e); }
    s.carregando = false; if (s.aberto) pintar();
  }
  async function baixar() {
    if (!s.dados?.linhas?.length || s.baixando) return;
    s.baixando = true; s.avisoPng = ""; pintar();
    try { await (await import("./ranking-png.mjs?v=1")).baixarRanking(s.dados, s.periodo); }
    catch (e) { s.avisoPng = "Não deu para gerar a imagem: " + (e.message || e); }
    s.baixando = false; if (s.aberto) { pintar(); raiz.querySelector("[data-rg=png]")?.focus(); }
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
    else if (acao === "png") baixar();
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
