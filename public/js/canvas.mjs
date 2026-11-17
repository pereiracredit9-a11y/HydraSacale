// Canvas de funil: monte o conteúdo (posts, carrosséis, Reels, Stories, esperas), ligue os blocos e escolha em quais contas roda.
// Tela imperativa (arrastar, ligar, zoom) com estado próprio: o app pode redesenhar a página sem perder o desenho.
import { TIPOS, normalizarFluxo, planejar, novoId } from "./canvas-plano.mjs";

const LARG = 300, PORTA_Y = 30, PASSO_X = 360, PASSO_Y = 400;
const PALETA = [
  ["post", "Post de imagem", "Uma foto no feed"],
  ["carrossel", "Carrossel", "Várias imagens"],
  ["reels", "Reels", "Vídeo vertical"],
  ["story", "Story", "Imagem ou vídeo, 24 h"],
  ["storylink", "Story com link", "Pela extensão do Chrome"],
  ["espera", "Espera", "Pausa entre blocos"],
];
const sv = (d) => `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block">${d}</svg>`;
const ICONE = {
  inicio: sv('<path d="M7 5v14l11-7L7 5Z"/>'),
  post: sv('<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="10" r="1.5"/><path d="m5 18 5-5 3 3 2-2 4 4"/>'),
  carrossel: sv('<rect x="7" y="5" width="13" height="13" rx="2.5"/><path d="M4 8v9a2.5 2.5 0 0 0 2.5 2.5H15"/>'),
  reels: sv('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m10 9 5 3-5 3V9Z"/>'),
  story: sv('<circle cx="12" cy="12" r="8" stroke-dasharray="3 2.4"/><circle cx="12" cy="12" r="3"/>'),
  storylink: sv('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  espera: sv('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  contas: sv('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/>'),
};
const SV_OK = sv('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), SV_X = sv('<path d="M6 6l12 12M18 6 6 18"/>'), SV_PULA = sv('<path d="M5 12h14M14 7l5 5-5 5"/>');
const fmt = (q) => (q ? `${q.slice(8, 10)}/${q.slice(5, 7)} ${q.slice(11, 16)}` : "—");
const cv = { ctx: null, carregando: false, erro: null, fluxos: [], contas: [], podeClonar: false, ativoId: null, selNo: null, selLig: null, vista: { x: 40, y: 30, z: 1 }, itens: new Map(), status: "salvo", rodando: null, painelRodar: false, timer: null, timerLeg: null, teclado: false };

const fluxoAtivo = () => cv.fluxos.find((f) => f.id === cv.ativoId) || null;
const noPorId = (f, id) => f?.nos.find((n) => n.id === id) || null;

function fluxoNovo(S, nome = "Meu funil") {
  const agora = S.estado?.agora || new Date().toISOString().slice(0, 16);
  const d = new Date(`${agora}:00Z`); d.setUTCMinutes(d.getUTCMinutes() + 60 - d.getUTCMinutes() % 30 + 30);
  return normalizarFluxo({ id: novoId("f"), nome, nos: [
    { id: novoId("i"), tipo: "inicio", x: 40, y: 140, dados: { quando: d.toISOString().slice(0, 16) } },
    { id: novoId("c"), tipo: "contas", x: 40, y: 330, dados: { destinos: [], atrasoMin: 3 } },
  ], ligacoes: [] });
}

// ---------- funil pronto ----------
// Story com link → Reels → Story → Reels → Post, já ligados e com esperas: a pessoa só solta a mídia e a legenda em cada bloco.
const MODELO = [
  { tipo: "storylink", dados: { link: "", textoBotao: "Ver mais", nota: "Story de abertura, com o link" } },
  { tipo: "espera", dados: { minutos: 120 } },
  { tipo: "reels", titulo: "Reels 1" },
  { tipo: "espera", dados: { minutos: 180 } },
  { tipo: "story", titulo: "Story" },
  { tipo: "espera", dados: { minutos: 120 } },
  { tipo: "reels", titulo: "Reels 2" },
  { tipo: "espera", dados: { minutos: 240 } },
  { tipo: "post", titulo: "Post" },
];
async function montarModelo(S, api, nome = "Funil pronto") {
  const f = fluxoNovo(S, nome);
  const inicio = f.nos.find((n) => n.tipo === "inicio"), contas = f.nos.find((n) => n.tipo === "contas");
  // 4 blocos por fileira, da esquerda para a direita (a sequência continua na fileira de baixo)
  const pos = (s) => ({ x: 40 + PASSO_X * (s % 4), y: 60 + PASSO_Y * Math.floor(s / 4) });
  Object.assign(inicio, pos(0)); Object.assign(contas, { x: 40 + PASSO_X * 3, y: 60 + PASSO_Y * 2 });
  let anterior = inicio;
  for (let k = 0; k < MODELO.length; k++) {
    const m = MODELO[k], p = pos(k + 1);
    // o rascunho do post só é criado quando a pessoa solta a primeira mídia/legenda (assim o funil nasce instantâneo)
    const no = { id: novoId("n"), tipo: m.tipo, x: p.x, y: p.y, dados: { ...(m.dados || {}), ...(m.titulo ? { titulo: `${m.titulo} · ${nome}` } : {}) } };
    f.nos.push(no); f.ligacoes.push({ de: anterior.id, para: no.id }); anterior = no;
  }
  return normalizarFluxo(f);
}

// ---------- API ----------
async function carregar(S, api, aviso) {
  const ctx = S.integracaoId + "/" + S.contaId;
  cv.carregando = true; cv.erro = null; desenhar(S, api, aviso);
  try {
    const r = await api("canvas");
    if (ctx !== S.integracaoId + "/" + S.contaId) return;
    cv.fluxos = r.fluxos || []; cv.contas = r.contas || []; cv.podeClonar = !!r.podeClonar;
    if (!cv.fluxos.length) {
      cv.montando = true; desenhar(S, api, aviso);
      try { cv.fluxos.push(await montarModelo(S, api)); } catch (e) { cv.fluxos.push(fluxoNovo(S)); aviso("Não consegui criar o funil pronto: " + e.message, true); }
      cv.montando = false; agendarSalvar(S, api, aviso);
    }
    cv.ajustar = true;
    cv.ativoId = cv.fluxos.some((f) => f.id === cv.ativoId) ? cv.ativoId : cv.fluxos[0].id;
    for (const it of S.itens || []) cv.itens.set(it.id, it);
    cv.ctx = ctx;
  } catch (e) { cv.erro = e.message; }
  cv.carregando = false; desenhar(S, api, aviso);
}
function agendarSalvar(S, api, aviso) {
  cv.status = "salvando"; atualizarStatus();
  clearTimeout(cv.timer);
  cv.timer = setTimeout(async () => {
    const f = fluxoAtivo(); if (!f) return;
    try { const r = await api(`canvas/${f.id}`, { metodo: "PUT", corpo: { nome: f.nome, nos: f.nos, ligacoes: f.ligacoes } }); f.execucao = r.fluxo.execucao; cv.status = "salvo"; }
    catch (e) { if (cv.status !== "erro") aviso(e.message, true); cv.status = "erro"; } // avisa uma vez por sequência de falhas
    atualizarStatus();
  }, 600);
}
const atualizarStatus = () => { const el = document.getElementById("cvStatus"); if (el) { el.textContent = cv.status === "salvo" ? "Salvo" : cv.status === "salvando" ? "Salvando…" : "Erro ao salvar"; el.dataset.s = cv.status; } };

async function itemDoNo(api, no) {
  const id = no.dados.itemId; if (!id) return null;
  if (cv.itens.has(id)) return cv.itens.get(id);
  try { const r = await api(`itens/${id}`); cv.itens.set(id, r.item); return r.item; } catch { return null; }
}
async function criarItemParaNo(api, no, titulo = null) {
  const nome = titulo || no.dados.titulo || `${TIPOS[no.tipo].nome} · funil`;
  const { item } = await api("itens", { metodo: "POST", corpo: { titulo: nome } });
  const r = await api(`itens/${item.id}`, { metodo: "PATCH", corpo: { redes: { instagram: true, tiktok: false }, ...(no.tipo === "story" ? { story: true } : {}) } });
  cv.itens.set(r.item.id, r.item); no.dados.itemId = r.item.id; return r.item;
}

// ---------- geometria ----------
const alturaNo = (id) => document.querySelector(`.cv-no[data-id="${id}"]`)?.offsetHeight || 90;
const portaSai = (n) => ({ x: n.x + LARG, y: n.y + PORTA_Y });
const portaEnt = (n) => ({ x: n.x, y: n.y + PORTA_Y });
const curva = (a, b) => { const dx = Math.max(60, Math.abs(b.x - a.x) * 0.5); return `M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`; };
function criaCiclo(f, de, para) { // adicionar de→para cria laço se de já é alcançável a partir de para
  const vistos = new Set([para]), fila = [para];
  while (fila.length) { const x = fila.shift(); if (x === de) return true; for (const l of f.ligacoes) if (l.de === x && !vistos.has(l.para)) { vistos.add(l.para); fila.push(l.para); } }
  return false;
}

// ---------- desenho ----------
export function vCanvas(S, esc) {
  return `<div class="cv-pagina"><div id="cvRaiz" class="cv-raiz"><p class="cv-carregando">Carregando o canvas…</p></div></div>`;
}

function htmlNo(n, f, plano, esc) {
  const t = TIPOS[n.tipo], passo = plano.passos.find((p) => p.noId === n.id), exec = f.execucao[n.id], item = n.dados.itemId ? cv.itens.get(n.dados.itemId) : null;
  const sel = cv.selNo === n.id ? " sel" : "";
  let corpo = "";
  if (n.tipo === "inicio") corpo = `<div class="cv-quando">${n.dados.quando ? "Começa em " + fmt(n.dados.quando) : "Defina o dia e a hora"}</div>`;
  else if (n.tipo === "espera") corpo = `<div class="cv-quando">Espera ${n.dados.minutos >= 1440 && n.dados.minutos % 1440 === 0 ? n.dados.minutos / 1440 + " dia(s)" : n.dados.minutos >= 60 && n.dados.minutos % 60 === 0 ? n.dados.minutos / 60 + " h" : n.dados.minutos + " min"}</div>`;
  else if (n.tipo === "contas") {
    const nomes = n.dados.destinos.map((d) => cv.contas.find((c) => c.integracao === d.integracao && c.conta === d.conta)).filter(Boolean).map((c) => "@" + (c.usuario || c.conta));
    corpo = `<div class="cv-contas"><b>Esta conta</b>${nomes.map((x) => `<span>${esc(x)}</span>`).join("") || '<small>Nenhuma outra conta marcada</small>'}</div>`;
  } else if (n.tipo === "storylink") {
    const link = n.dados.link, host = link ? link.replace(/^https:\/\/(www\.)?/, "").split("/")[0] + (link.length > 40 ? "…" : "") : "youtube.com/seu-video";
    corpo = `<div class="cv-tela cv-tela-sl"><div class="cv-story cv-story-sl">${n.dados.mencao ? `<span class="cv-mencao">@${esc(n.dados.mencao)}</span>` : ""}<span class="cv-sticker${link ? "" : " exemplo"}"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10 13a5 5 0 0 0 7.54.54l-3 3a5 5 0 0 0-7.07-7.07l1.72-1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>${esc(n.dados.textoBotao)}</span><small class="cv-host">${esc(host)}</small></div></div><p class="cv-leg">${esc((n.dados.legenda || "").slice(0, 110)) || '<em>Sem legenda — clique para escrever</em>'}</p>${link ? "" : '<small class="cv-alerta">Falta o link: clique para editar</small>'}`;
  } else {
    const m = item?.midias?.[0], url = m ? `/midia/${item.id}/${encodeURIComponent(item.capa && m.tipo === "video" ? item.capa : m.arquivo)}` : "";
    const vert = n.tipo === "story" || n.tipo === "reels", enq = n.tipo === "post" || n.tipo === "carrossel" ? "cv-quad" : "cv-vert";
    const menc = n.tipo === "story" && n.dados.mencao ? `<span class="cv-mencao">@${esc(n.dados.mencao)}</span>` : "";
    corpo = `<div class="cv-tela ${enq}"><div class="cv-midia">${url ? (m.tipo === "video" && !item.capa ? `<video src="${url}#t=0.5" muted preload="metadata"></video>` : `<img src="${url}" alt="">`) : `<span class="cv-vazio">${vert ? "▷" : "▣"}<br>Solte a mídia aqui<br><small>clique para enviar</small></span>`}${menc}${item?.midias?.length > 1 ? `<i>${item.midias.length}</i>` : ""}</div></div><p class="cv-leg">${esc((item?.legenda?.instagram || "").slice(0, 110)) || '<em>Sem legenda — clique para escrever</em>'}</p>`;
  }
  const hora = passo ? `<span class="cv-hora${passo.problemas.length ? " ruim" : ""}">${fmt(passo.quando)}</span>` : "";
  const est = exec ? (exec.pulado ? '<span class="cv-st aviso">extensão</span>' : exec.ok ? '<span class="cv-st ok">agendado</span>' : `<span class="cv-st ruim" title="${esc(exec.erro || "")}">erro</span>`) : "";
  return `<div class="cv-no cv-t-${n.tipo}${sel}" data-id="${n.id}" style="left:${n.x}px;top:${n.y}px;width:${LARG}px">
    ${n.tipo !== "inicio" && n.tipo !== "contas" ? `<span class="cv-porta ent" data-porta="ent" data-no="${n.id}"></span>` : ""}
    ${n.tipo !== "contas" ? `<span class="cv-porta sai" data-porta="sai" data-no="${n.id}"></span>` : ""}
    <div class="cv-cab" data-arrasta="${n.id}"><span class="cv-ic">${ICONE[n.tipo]}</span><b>${esc(t.nome)}</b>${hora}${est}</div>
    <div class="cv-corpo-no">${corpo}</div></div>`;
}

function desenhar(S, api, aviso) {
  const raiz = document.getElementById("cvRaiz"); if (!raiz) return;
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  if (cv.montando) { raiz.innerHTML = '<p class="cv-carregando">Montando o seu funil pronto: Story com link, Reels, Story, Reels e Post…</p>'; return; }
  if (cv.carregando && !cv.fluxos.length) { raiz.innerHTML = '<p class="cv-carregando">Carregando o canvas…</p>'; return; }
  if (cv.erro) { raiz.innerHTML = `<p class="cv-carregando">${esc(cv.erro)} <button class="btn sm" data-cv="recarregar">Tentar de novo</button></p>`; ligarEventos(raiz, S, api, aviso); return; }
  const f = fluxoAtivo(); if (!f) return;
  const plano = planejar(f, S.estado?.agora || null);
  raiz.innerHTML = `
    <div class="cv-topo">
      <select id="cvFluxo" aria-label="Funil">${cv.fluxos.map((x) => `<option value="${x.id}" ${x.id === f.id ? "selected" : ""}>${esc(x.nome)}</option>`).join("")}</select>
      <button class="btn sm" data-cv="funil-pronto">+ Funil pronto</button>
      <button class="btn sm" data-cv="novo-funil">+ Em branco</button>
      <button class="btn sm" data-cv="renomear">Renomear</button>
      <button class="btn sm" data-cv="excluir-funil">Excluir</button>
      <span class="cv-status" id="cvStatus" data-s="${cv.status}">${cv.status === "salvo" ? "Salvo" : cv.status === "salvando" ? "Salvando…" : "Erro ao salvar"}</span>
      <span class="cv-espaco"></span>
      <button class="btn" data-cv="tela-cheia" id="cvTelaCheia">${document.fullscreenElement ? "Sair da tela cheia" : "Tela cheia"}</button>
      <button class="btn prim" data-cv="rodar">Rodar funil</button>
    </div>
    <div class="cv-corpo">
      <aside class="cv-paleta" aria-label="Blocos">
        <h3>Blocos</h3>
        ${PALETA.map(([t, nome, desc]) => `<button class="cv-add cv-t-${t}" data-cv="add" data-tipo="${t}"><span class="cv-ic">${ICONE[t]}</span><span><b>${nome}</b><small>${desc}</small></span></button>`).join("")}
        <p class="cv-dica">Selecione um bloco antes de adicionar para já ligar o novo a ele. Arraste da bolinha da direita até outro bloco para ligar.</p>
      </aside>
      <div class="cv-sup" id="cvSup">
        <div class="cv-cena" id="cvCena" style="transform:translate(${cv.vista.x}px,${cv.vista.y}px) scale(${cv.vista.z})">
          <svg class="cv-ligs" id="cvLigs" width="1" height="1"></svg>
          ${f.nos.map((n) => htmlNo(n, f, plano, esc)).join("")}
          <button class="cv-x" id="cvX" data-cv="tirar-lig" hidden title="Remover ligação">×</button>
        </div>
        <div class="cv-zoom"><button data-cv="zoom" data-d="1" aria-label="Aproximar">+</button><button data-cv="zoom" data-d="-1" aria-label="Afastar">−</button><button data-cv="zoom" data-d="0" aria-label="Centralizar">⌂</button></div>
        ${plano.erros.length || plano.avisos.length ? `<div class="cv-avisos">${[...plano.erros.map((e) => `<span class="ruim">${esc(e)}</span>`), ...plano.avisos.map((e) => `<span>${esc(e)}</span>`)].join("")}</div>` : ""}
      </div>
      <aside class="cv-painel" id="cvPainel"></aside>
    </div>`;
  desenharLigacoes();
  desenharPainel(S, api, aviso, esc);
  ligarEventos(raiz, S, api, aviso);
  encaixarAltura();
  if (cv.ajustar) { cv.ajustar = false; ajustarVista(); }
}

// O canvas ocupa exatamente o que sobra da tela (sem faixa vazia embaixo).
function encaixarAltura() {
  const r = document.getElementById("cvRaiz"); if (!r) return;
  if (document.fullscreenElement || window.innerWidth <= 1100) { r.style.height = ""; return; }
  const topo = r.getBoundingClientRect().top + window.scrollY;
  r.style.height = Math.max(460, Math.round(window.innerHeight - topo - 16)) + "px";
}
if (!window.__cvAltura) { window.__cvAltura = true; window.addEventListener("resize", () => { encaixarAltura(); }); }

// Enquadra todos os blocos na tela (aproxima ou afasta o necessário).
function ajustarVista() {
  const f = fluxoAtivo(), sup = document.getElementById("cvSup"); if (!f || !sup || !f.nos.length) return;
  const x0 = Math.min(...f.nos.map((n) => n.x)), y0 = Math.min(...f.nos.map((n) => n.y));
  const x1 = Math.max(...f.nos.map((n) => n.x + LARG)), y1 = Math.max(...f.nos.map((n) => n.y + alturaNo(n.id)));
  const w = sup.clientWidth || 900, h = sup.clientHeight || 600;
  const z = Math.max(0.45, Math.min(1, (w - 60) / (x1 - x0), (h - 60) / (y1 - y0)));
  cv.vista = { z, x: (w - (x1 - x0) * z) / 2 - x0 * z, y: Math.max(20, (h - (y1 - y0) * z) / 2) - y0 * z };
  aplicarVista();
}

function desenharLigacoes() {
  const svg = document.getElementById("cvLigs"), f = fluxoAtivo(); if (!svg || !f) return;
  svg.innerHTML = f.ligacoes.map((l) => {
    const a = noPorId(f, l.de), b = noPorId(f, l.para); if (!a || !b) return "";
    const k = l.de + ">" + l.para;
    return `<path class="cv-lig${cv.selLig === k ? " sel" : ""}" d="${curva(portaSai(a), portaEnt(b))}"/><path class="cv-lig-hit" data-lig="${k}" d="${curva(portaSai(a), portaEnt(b))}"/>`;
  }).join("") + '<path id="cvTemp" class="cv-lig temp" d=""/>';
  const x = document.getElementById("cvX");
  if (x) {
    const [de, para] = (cv.selLig || "").split(">"), a = noPorId(f, de), b = noPorId(f, para);
    if (a && b) { const p = portaSai(a), q = portaEnt(b); x.hidden = false; x.style.left = (p.x + q.x) / 2 - 11 + "px"; x.style.top = (p.y + q.y) / 2 - 11 + "px"; } else x.hidden = true;
  }
}

function desenharPainel(S, api, aviso, esc) {
  const el = document.getElementById("cvPainel"), f = fluxoAtivo(); if (!el || !f) return;
  const n = noPorId(f, cv.selNo);
  if (cv.painelRodar) { el.innerHTML = htmlRodar(S, f, esc); return; }
  if (!n) { el.innerHTML = '<div class="cv-painel-vazio"><b>Monte o seu funil</b><p>1. Adicione blocos na esquerda.<br>2. Clique em um bloco para editar a mídia e a legenda.<br>3. Ligue um ao outro, começando pelo Início.<br>4. No bloco <b>Rodar em</b>, escolha as contas.<br>5. Clique em <b>Rodar funil</b>.</p></div>'; return; }
  const t = TIPOS[n.tipo], item = n.dados.itemId ? cv.itens.get(n.dados.itemId) : null;
  let corpo = "";
  if (n.tipo === "inicio") corpo = `<label>Quando o funil começa<input type="datetime-local" data-cv-campo="quando" value="${esc(n.dados.quando)}"></label><p class="cv-ajuda">O primeiro bloco sai nesse horário (horário do seu fuso). Os seguintes saem depois, respeitando as esperas.</p>`;
  else if (n.tipo === "espera") {
    const m = n.dados.minutos, un = m % 1440 === 0 ? 1440 : m % 60 === 0 ? 60 : 1;
    corpo = `<label>Tempo<div class="cv-linha"><input type="number" min="1" data-cv-campo="espera-valor" value="${m / un}"><select data-cv-campo="espera-un"><option value="1" ${un === 1 ? "selected" : ""}>minutos</option><option value="60" ${un === 60 ? "selected" : ""}>horas</option><option value="1440" ${un === 1440 ? "selected" : ""}>dias</option></select></div></label>`;
  } else if (n.tipo === "contas") {
    const outras = cv.contas.filter((c) => !c.atual);
    corpo = !cv.podeClonar ? '<p class="cv-ajuda">Conecte uma conta em Integrações para poder escolher onde o funil roda.</p>' : `<p class="cv-ajuda">O funil sempre roda na conta aberta agora. Marque as outras contas que também recebem tudo:</p>
      <div class="cv-lista">${outras.map((c) => `<label class="cv-chk"><input type="checkbox" data-cv-campo="destino" data-i="${esc(c.integracao)}" data-c="${esc(c.conta)}" ${n.dados.destinos.some((d) => d.integracao === c.integracao && d.conta === c.conta) ? "checked" : ""}><span><b>@${esc(c.usuario || c.conta)}</b><small>${esc(c.integracaoNome || "")}</small></span></label>`).join("") || '<p class="cv-ajuda">Você não tem outras contas conectadas.</p>'}</div>
      <label>Intervalo entre as contas (min)<input type="number" min="0" max="120" data-cv-campo="atraso" value="${n.dados.atrasoMin}"></label>
      <p class="cv-ajuda">Cada conta sai com esse intervalo de diferença. Postar o mesmo conteúdo em várias contas no mesmo minuto aumenta o risco de limitação no Instagram.</p>`;
  } else if (n.tipo === "storylink") corpo = `<label>Link (https://)<input type="url" data-cv-campo="link" value="${esc(n.dados.link)}" placeholder="https://www.youtube.com/watch?v=..."></label><label>Texto do botão<input type="text" maxlength="30" data-cv-campo="botao" value="${esc(n.dados.textoBotao)}"></label><label>Mencionar perfil no Story<input type="text" maxlength="31" data-cv-campo="mencao" value="${n.dados.mencao ? "@" + esc(n.dados.mencao) : ""}" placeholder="@perfil"></label>
    <label>Legenda<textarea rows="5" data-cv-campo="legenda-sl" maxlength="2200" placeholder="Escreva a legenda…">${esc(n.dados.legenda || "")}</textarea></label>${htmlInserir()}
    <label>Anotação<input type="text" maxlength="200" data-cv-campo="nota" value="${esc(n.dados.nota || "")}" placeholder="Ex.: imagem da oferta"></label><p class="cv-ajuda">Story com link é publicado pela <b>extensão no Chrome</b> (navegador aberto e logado no Instagram). Prepare a imagem na página <b>Story com link</b>; o funil guarda o link, o texto, a menção e o horário.</p>`;
  else {
    const video = n.tipo === "reels", multi = n.tipo === "carrossel";
    corpo = `<div class="cv-arq">${(item?.midias || []).map((m) => `<div class="cv-th">${m.tipo === "video" ? `<video src="/midia/${item.id}/${encodeURIComponent(m.arquivo)}#t=0.5" muted preload="metadata"></video>` : `<img src="/midia/${item.id}/${encodeURIComponent(m.arquivo)}" alt="">`}<button data-cv="tirar-arq" data-arq="${esc(m.arquivo)}" aria-label="Remover">×</button></div>`).join("")}</div>
      <label class="cv-envio">${item?.midias?.length ? "Adicionar mais" : video ? "Enviar o vídeo" : multi ? "Enviar as imagens" : "Enviar a imagem"}<input type="file" data-cv-campo="arquivo" ${multi ? "multiple" : ""} accept="${video ? "video/mp4,video/quicktime" : n.tipo === "story" ? "image/*,video/mp4,video/quicktime" : "image/*"}"></label>
      ${n.tipo === "story" ? `<label>Mencionar perfil no Story<input type="text" maxlength="31" data-cv-campo="mencao" value="${n.dados.mencao ? "@" + esc(n.dados.mencao) : ""}" placeholder="@perfil"></label>` : ""}
      <label>Legenda<textarea rows="6" data-cv-campo="legenda" maxlength="2200" placeholder="Escreva a legenda…">${esc(item?.legenda?.instagram || "")}</textarea></label>${htmlInserir()}
      <p class="cv-ajuda">Este bloco vira um rascunho na sua lista de Posts e é agendado quando você roda o funil.${n.tipo === "story" ? " O Instagram não exibe legenda em Story; o texto fica guardado no rascunho." : ""}</p>`;
  }
  el.innerHTML = `<div class="cv-painel-topo cv-t-${n.tipo}"><span class="cv-ic">${ICONE[n.tipo]}</span><b>${esc(t.nome)}</b></div><div class="cv-painel-corpo">${corpo}</div>
    ${n.tipo === "inicio" || n.tipo === "contas" ? "" : '<button class="btn sm cv-apagar" data-cv="apagar-no">Apagar bloco</button>'}`;
}

const htmlInserir = () => `<div class="cv-inserir"><input type="text" id="cvIns" maxlength="60" placeholder="marketing, vendas  ou  @perfil"><div class="cv-linha"><button type="button" class="btn sm" data-cv="inserir" data-t="hash"># Hashtags</button><button type="button" class="btn sm" data-cv="inserir" data-t="mencao">@ Mencionar</button></div></div>`;

function htmlRodar(S, f, esc) {
  const plano = planejar(f, S.estado?.agora || null);
  const contas = f.nos.find((n) => n.tipo === "contas")?.dados.destinos.length || 0;
  const r = cv.rodando;
  // Bloco de publicação precisa ter mídia (o resto da checagem é do servidor)
  for (const p of plano.passos) { const it = p.itemId ? cv.itens.get(p.itemId) : null; if (p.itemId && it && !it.midias?.length) p.problemas.push("Falta enviar a mídia."); }
  const lista = plano.passos.map((p) => {
    const n = noPorId(f, p.noId), ex = f.execucao[p.noId], feito = r?.resultados?.[p.noId] || ex;
    const marca = r?.atual === p.noId ? "…" : feito ? (feito.pulado ? SV_PULA : feito.ok ? SV_OK : SV_X) : "•";
    return `<li class="${feito ? (feito.ok ? "ok" : feito.pulado ? "aviso" : "ruim") : ""}"><span class="m">${marca}</span><div><b>${esc(TIPOS[n.tipo].nome)}</b> <small>${fmt(p.quando)}</small>${p.problemas.length ? `<em>${esc(p.problemas.join(" "))}</em>` : ""}${feito?.erro ? `<em>${esc(feito.erro)}</em>` : ""}${(feito?.clones || []).filter((c) => !c.ok).map((c) => `<em>Cópia: ${esc(c.erro || "falhou")}</em>`).join("")}</div></li>`;
  }).join("");
  const bloqueado = plano.erros.length || plano.passos.some((p) => !p.extensao && p.problemas.length);
  return `<div class="cv-painel-topo cv-t-inicio"><span class="cv-ic">${ICONE.inicio}</span><b>Rodar funil</b></div><div class="cv-painel-corpo">
    <p class="cv-ajuda">Vai agendar <b>${plano.passos.filter((p) => !p.extensao).length} publicação(ões)</b> nesta conta${contas ? ` e copiar em mais <b>${contas}</b> conta(s)` : ""}. Nada é publicado antes do horário de cada bloco.</p>
    ${plano.erros.map((e) => `<p class="cv-erro">${esc(e)}</p>`).join("")}
    <ol class="cv-passos">${lista || "<li><div>Nenhum bloco ligado ao Início.</div></li>"}</ol>
    ${r?.rodando ? '<button class="btn" disabled>Agendando…</button>' : `<button class="btn prim" data-cv="confirmar-rodar" ${bloqueado || !plano.passos.length ? "disabled" : ""}>${r ? "Rodar de novo (só o que falhou)" : "Agendar tudo"}</button>`}
    <button class="btn sm" data-cv="fechar-rodar">Voltar ao desenho</button></div>`;
}

// ---------- eventos ----------
function pontoNaCena(ev) { const r = document.getElementById("cvSup").getBoundingClientRect(); return { x: (ev.clientX - r.left - cv.vista.x) / cv.vista.z, y: (ev.clientY - r.top - cv.vista.y) / cv.vista.z }; }
const aplicarVista = () => { const c = document.getElementById("cvCena"); if (c) c.style.transform = `translate(${cv.vista.x}px,${cv.vista.y}px) scale(${cv.vista.z})`; };

function ligarEventos(raiz, S, api, aviso) {
  if (!cv.teclado) {
    cv.teclado = true;
    document.addEventListener("fullscreenchange", () => { const b = document.getElementById("cvTelaCheia"); if (b) b.textContent = document.fullscreenElement ? "Sair da tela cheia" : "Tela cheia"; setTimeout(ajustarVista, 80); });
    document.addEventListener("keydown", (e) => {
      if (S.aba !== "canvas" || !["Delete", "Backspace"].includes(e.key) || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "")) return;
      const f = fluxoAtivo(); if (!f) return;
      if (cv.selLig) { e.preventDefault(); const [de, para] = cv.selLig.split(">"); f.ligacoes = f.ligacoes.filter((l) => !(l.de === de && l.para === para)); cv.selLig = null; agendarSalvar(S, api, aviso); desenhar(S, api, aviso); }
      else if (cv.selNo && !["inicio", "contas"].includes(noPorId(f, cv.selNo)?.tipo)) { e.preventDefault(); apagarNo(S, api, aviso, cv.selNo); }
    });
  }
  const sup = document.getElementById("cvSup");
  if (sup && !sup.dataset.ok) {
    sup.dataset.ok = "1";
    sup.addEventListener("wheel", (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1 : -1, e); }, { passive: false });
    sup.addEventListener("pointerdown", (e) => iniciarPonteiro(e, S, api, aviso));
  }
  raiz.onclick = (e) => acaoClique(e, S, api, aviso);
  raiz.onchange = (e) => acaoCampo(e, S, api, aviso, true);
  raiz.oninput = (e) => acaoCampo(e, S, api, aviso, false);
}

function zoom(d, ev) {
  const antes = cv.vista.z, z = d === 0 ? 1 : Math.min(1.8, Math.max(0.2, antes * (d > 0 ? 1.12 : 1 / 1.12)));
  if (d === 0) { ajustarVista(); return; } else {
    const r = document.getElementById("cvSup").getBoundingClientRect(), px = ev ? ev.clientX - r.left : r.width / 2, py = ev ? ev.clientY - r.top : r.height / 2;
    cv.vista.x = px - (px - cv.vista.x) * (z / antes); cv.vista.y = py - (py - cv.vista.y) * (z / antes); cv.vista.z = z;
  }
  aplicarVista();
}

function iniciarPonteiro(e, S, api, aviso) {
  if (e.button !== 0) return;
  const f = fluxoAtivo(); if (!f) return;
  const porta = e.target.closest?.('[data-porta="sai"]'), cab = e.target.closest?.("[data-arrasta]"), hit = e.target.closest?.("[data-lig]"), btn = e.target.closest?.("button");
  if (btn && !porta) return;
  const sup = document.getElementById("cvSup");
  if (porta) { // ligar: arrastar da bolinha da direita até outro bloco
    e.preventDefault();
    const de = noPorId(f, porta.dataset.no), temp = () => document.getElementById("cvTemp");
    const mover = (ev) => { const p = pontoNaCena(ev); temp()?.setAttribute("d", curva(portaSai(de), p)); };
    const soltar = (ev) => {
      window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar); temp()?.setAttribute("d", "");
      const alvo = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.(".cv-no"); if (!alvo) return;
      const para = noPorId(f, alvo.dataset.id);
      if (!para || para.id === de.id || ["inicio", "contas"].includes(para.tipo)) return aviso("Ligue a um bloco de publicação ou espera.", true);
      if (f.ligacoes.some((l) => l.de === de.id && l.para === para.id)) return;
      if (criaCiclo(f, de.id, para.id)) return aviso("Essa ligação faria o funil voltar para um bloco anterior.", true);
      f.ligacoes.push({ de: de.id, para: para.id }); agendarSalvar(S, api, aviso); desenhar(S, api, aviso);
    };
    window.addEventListener("pointermove", mover); window.addEventListener("pointerup", soltar); return;
  }
  if (hit) { cv.selLig = hit.dataset.lig; cv.selNo = null; desenharLigacoes(); document.querySelectorAll(".cv-no.sel").forEach((x) => x.classList.remove("sel")); desenharPainel(S, api, aviso, (v) => String(v ?? "")); return; }
  if (cab) { // arrastar bloco (ou só selecionar, se não mexeu)
    e.preventDefault();
    const n = noPorId(f, cab.dataset.arrasta), el = cab.closest(".cv-no"), p0 = pontoNaCena(e), x0 = n.x, y0 = n.y; let moveu = false;
    const mover = (ev) => { const p = pontoNaCena(ev); if (Math.abs(p.x - p0.x) + Math.abs(p.y - p0.y) > 3) moveu = true; n.x = Math.round(x0 + p.x - p0.x); n.y = Math.round(y0 + p.y - p0.y); el.style.left = n.x + "px"; el.style.top = n.y + "px"; desenharLigacoes(); };
    const soltar = () => {
      window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar);
      if (moveu) agendarSalvar(S, api, aviso); else { cv.selNo = n.id; cv.selLig = null; cv.painelRodar = false; desenhar(S, api, aviso); }
    };
    window.addEventListener("pointermove", mover); window.addEventListener("pointerup", soltar); return;
  }
  if (e.target.closest(".cv-no")) { const id = e.target.closest(".cv-no").dataset.id; if (cv.selNo !== id) { cv.selNo = id; cv.selLig = null; cv.painelRodar = false; desenhar(S, api, aviso); } return; }
  // arrastar o fundo = mover a vista
  const x0 = e.clientX, y0 = e.clientY, v0 = { ...cv.vista }; let moveu = false;
  sup.classList.add("pan");
  const mover = (ev) => { moveu = true; cv.vista.x = v0.x + ev.clientX - x0; cv.vista.y = v0.y + ev.clientY - y0; aplicarVista(); };
  const soltar = () => { window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar); sup.classList.remove("pan"); if (!moveu && (cv.selNo || cv.selLig)) { cv.selNo = null; cv.selLig = null; desenhar(S, api, aviso); } };
  window.addEventListener("pointermove", mover); window.addEventListener("pointerup", soltar);
}

async function adicionarNo(S, api, aviso, tipo) {
  const f = fluxoAtivo(); if (!f || f.nos.length >= 60) return aviso("Limite de blocos atingido.", true);
  const sel = noPorId(f, cv.selNo), base = sel && sel.tipo !== "contas" ? sel : null;
  const sup = document.getElementById("cvSup").getBoundingClientRect();
  const n = { id: novoId("n"), tipo, x: base ? base.x + LARG + 70 : Math.round((sup.width / 2 - cv.vista.x) / cv.vista.z - LARG / 2), y: base ? base.y : Math.round((sup.height / 2 - cv.vista.y) / cv.vista.z - 60), dados: tipo === "espera" ? { minutos: 60 } : tipo === "storylink" ? { link: "", textoBotao: "Ver mais" } : {} };
  f.nos.push(normalizarFluxo({ id: "x", nos: [n] }).nos[0] || n);
  if (base) f.ligacoes.push({ de: base.id, para: n.id });
  cv.selNo = n.id; cv.selLig = null; cv.painelRodar = false; agendarSalvar(S, api, aviso); desenhar(S, api, aviso);
}

async function apagarNo(S, api, aviso, id) {
  const f = fluxoAtivo(), n = noPorId(f, id); if (!f || !n || ["inicio", "contas"].includes(n.tipo)) return;
  const item = n.dados.itemId ? cv.itens.get(n.dados.itemId) : null;
  if (item && ["rascunho", "pronto"].includes(item.status)) { try { await api(`itens/${item.id}`, { metodo: "DELETE" }); cv.itens.delete(item.id); } catch { /* o rascunho fica na lista de Posts */ } }
  f.nos = f.nos.filter((x) => x.id !== id); f.ligacoes = f.ligacoes.filter((l) => l.de !== id && l.para !== id);
  cv.selNo = null; agendarSalvar(S, api, aviso); desenhar(S, api, aviso);
}

async function acaoClique(e, S, api, aviso) {
  const b = e.target.closest?.("[data-cv]"); if (!b) return;
  const a = b.dataset.cv, f = fluxoAtivo();
  if (a === "recarregar") return carregar(S, api, aviso);
  if (a === "add") return adicionarNo(S, api, aviso, b.dataset.tipo);
  if (a === "zoom") return zoom(Number(b.dataset.d));
  if (a === "tela-cheia") { const r = document.getElementById("cvRaiz"); try { if (document.fullscreenElement) await document.exitFullscreen(); else await r.requestFullscreen(); } catch { aviso("O navegador não permitiu a tela cheia.", true); } return; }
  if (a === "inserir") {
    const campo = document.querySelector('[data-cv-campo="legenda"], [data-cv-campo="legenda-sl"]'), bruto = document.getElementById("cvIns")?.value || "";
    const termos = bruto.split(/[\s,;]+/).map((x) => x.replace(/^[#@]+/, "").replace(/[^\p{L}\p{N}_.]/gu, "")).filter(Boolean);
    if (!campo || !termos.length) return aviso("Digite as palavras primeiro.", true);
    const marca = b.dataset.t === "hash" ? "#" : "@", txt = termos.map((x) => marca + x).join(" ");
    campo.value = (campo.value.trimEnd() + (campo.value.trim() ? (marca === "#" ? "\n\n" : " ") : "") + txt).slice(0, 2200);
    document.getElementById("cvIns").value = ""; campo.dispatchEvent(new Event("input", { bubbles: true })); return;
  }
  if (a === "tirar-lig") { const [de, para] = (cv.selLig || "").split(">"); f.ligacoes = f.ligacoes.filter((l) => !(l.de === de && l.para === para)); cv.selLig = null; agendarSalvar(S, api, aviso); return desenhar(S, api, aviso); }
  if (a === "apagar-no") return apagarNo(S, api, aviso, cv.selNo);
  if (a === "funil-pronto") {
    const nome = prompt("Nome do funil:", "Funil pronto"); if (!nome) return;
    cv.montando = true; desenhar(S, api, aviso);
    try { const n = await montarModelo(S, api, nome.trim().slice(0, 80)); cv.fluxos.push(n); cv.ativoId = n.id; cv.selNo = null; cv.ajustar = true; agendarSalvar(S, api, aviso); aviso("Funil pronto criado. Clique em cada bloco para soltar a mídia e a legenda."); }
    catch (err) { aviso(err.message, true); }
    cv.montando = false; return desenhar(S, api, aviso);
  }
  if (a === "novo-funil") { const nome = prompt("Nome do novo funil:", "Meu funil"); if (!nome) return; const n = fluxoNovo(S, nome); cv.fluxos.push(n); cv.ativoId = n.id; cv.selNo = null; agendarSalvar(S, api, aviso); return desenhar(S, api, aviso); }
  if (a === "renomear") { const nome = prompt("Novo nome:", f.nome); if (!nome) return; f.nome = nome.trim().slice(0, 80); agendarSalvar(S, api, aviso); return desenhar(S, api, aviso); }
  if (a === "excluir-funil") {
    if (!confirm(`Excluir o funil “${f.nome}”? Os posts já agendados continuam agendados; só o desenho é apagado.`)) return;
    try { await api(`canvas/${f.id}`, { metodo: "DELETE" }); } catch (err) { if (err.status !== 404) return aviso(err.message, true); }
    cv.fluxos = cv.fluxos.filter((x) => x.id !== f.id); if (!cv.fluxos.length) { const n = fluxoNovo(S); cv.fluxos.push(n); agendarSalvar(S, api, aviso); }
    cv.ativoId = cv.fluxos[0].id; cv.selNo = null; return desenhar(S, api, aviso);
  }
  if (a === "rodar") { cv.painelRodar = true; cv.selNo = null; return desenhar(S, api, aviso); }
  if (a === "fechar-rodar") { cv.painelRodar = false; return desenhar(S, api, aviso); }
  if (a === "confirmar-rodar") return rodarFunil(S, api, aviso);
  if (a === "tirar-arq") {
    const n = noPorId(f, cv.selNo); if (!n?.dados.itemId) return;
    try { const r = await api(`itens/${n.dados.itemId}/arquivos/${encodeURIComponent(b.dataset.arq)}`, { metodo: "DELETE" }); cv.itens.set(r.item.id, r.item); desenhar(S, api, aviso); } catch (err) { aviso(err.message, true); }
  }
}

async function acaoCampo(e, S, api, aviso, final) {
  const t = e.target, campo = t.dataset?.cvCampo; if (t.id === "cvFluxo" && final) { cv.ativoId = t.value; cv.selNo = null; cv.painelRodar = false; cv.ajustar = true; return desenhar(S, api, aviso); }
  if (!campo) return;
  const f = fluxoAtivo(), n = noPorId(f, cv.selNo); if (!f || !n) return;
  const marcar = (redesenhar = false) => { agendarSalvar(S, api, aviso); if (redesenhar) desenhar(S, api, aviso); else { const el = document.querySelector(`.cv-no[data-id="${n.id}"]`); if (el) { const novo = document.createElement("div"); novo.innerHTML = htmlNo(n, f, planejar(f, S.estado?.agora || null), (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))); el.replaceWith(novo.firstElementChild); desenharLigacoes(); } } };
  if (campo === "quando" && final) { n.dados.quando = t.value.slice(0, 16); return marcar(true); }
  if (campo === "espera-valor" || campo === "espera-un") {
    if (!final) return;
    const valor = Number(document.querySelector('[data-cv-campo="espera-valor"]').value) || 1, un = Number(document.querySelector('[data-cv-campo="espera-un"]').value) || 1;
    n.dados.minutos = Math.max(1, Math.min(60 * 24 * 60, Math.round(valor * un))); return marcar(true);
  }
  if (campo === "link") { n.dados.link = t.value.trim(); return marcar(false); }
  if (campo === "botao") { n.dados.textoBotao = t.value.slice(0, 30) || "Ver mais"; return marcar(false); }
  if (campo === "legenda-sl") { n.dados.legenda = t.value.slice(0, 2200); return marcar(false); }
  if (campo === "mencao") { n.dados.mencao = t.value.trim().replace(/^@/, "").replace(/[^A-Za-z0-9._]/g, "").slice(0, 30); return marcar(false); }
  if (campo === "nota") { n.dados.nota = t.value.slice(0, 200); return marcar(false); }
  if (campo === "atraso" && final) { n.dados.atrasoMin = Math.max(0, Math.min(120, Math.round(Number(t.value) || 0))); return marcar(false); }
  if (campo === "destino" && final) {
    const resto = n.dados.destinos.filter((d) => !(d.integracao === t.dataset.i && d.conta === t.dataset.c));
    n.dados.destinos = t.checked ? [...resto, { integracao: t.dataset.i, conta: t.dataset.c }] : resto; return marcar(true);
  }
  if (campo === "legenda") {
    clearTimeout(cv.timerLeg); const texto = t.value, no = n;
    const it = no.dados.itemId ? cv.itens.get(no.dados.itemId) : null; if (it) it.legenda = { ...it.legenda, instagram: texto, tiktok: texto, youtube: texto };
    cv.timerLeg = setTimeout(async () => {
      try {
        if (!no.dados.itemId) { if (!texto.trim()) return; await criarItemParaNo(api, no); agendarSalvar(S, api, aviso); } // primeiro texto: cria o rascunho do post
        const id = no.dados.itemId, r = await api(`itens/${id}`, { metodo: "PATCH", corpo: { legenda: texto } }); cv.itens.set(id, r.item);
        const el = document.querySelector(`.cv-no[data-id="${no.id}"] .cv-leg`); if (el) el.textContent = texto.slice(0, 90) || "Sem legenda";
      } catch (err) { aviso(err.message, true); }
    }, 700);
    return;
  }
  if (campo === "arquivo" && final && t.files?.length) {
    t.disabled = true;
    try {
      if (!n.dados.itemId) { await criarItemParaNo(api, n); agendarSalvar(S, api, aviso); } // primeira mídia: cria o rascunho do post
      const id = n.dados.itemId;
      for (const file of t.files) {
        if (file.size > 400 * 1024 * 1024) { aviso(`“${file.name}” passa de 400 MB.`, true); continue; }
        const r = await api(`itens/${id}/arquivos?nome=${encodeURIComponent(file.name)}`, { metodo: "POST", bruto: file, tipo: file.type || "application/octet-stream" });
        cv.itens.set(id, r.item);
      }
    } catch (err) { aviso(err.message, true); }
    desenhar(S, api, aviso);
  }
}

async function rodarFunil(S, api, aviso) {
  const f = fluxoAtivo(); if (!f || cv.rodando?.rodando) return;
  clearTimeout(cv.timer);
  try { const r = await api(`canvas/${f.id}`, { metodo: "PUT", corpo: { nome: f.nome, nos: f.nos, ligacoes: f.ligacoes } }); f.execucao = r.fluxo.execucao; cv.status = "salvo"; } catch (e) { return aviso(e.message, true); }
  const plano = planejar(f, S.estado?.agora || null);
  const r = cv.rodando = { rodando: true, atual: null, resultados: {} };
  for (const p of plano.passos) {
    if (p.extensao) { r.resultados[p.noId] = { pulado: true, erro: "Story com link: agende na página Story com link." }; continue; }
    if (f.execucao[p.noId]?.ok) { r.resultados[p.noId] = f.execucao[p.noId]; continue; } // já agendado antes
    r.atual = p.noId; desenharPainel(S, api, aviso, (v) => String(v ?? ""));
    try { const resp = await api(`canvas/${f.id}/rodar/${p.noId}`, { metodo: "POST", corpo: {} }); r.resultados[p.noId] = resp.resultado; f.execucao[p.noId] = resp.resultado; }
    catch (err) { r.resultados[p.noId] = { ok: false, erro: err.message }; if (err.status === 401 || err.status === 409) break; }
  }
  r.rodando = false; r.atual = null;
  try { S.itens = (await api("itens")).itens; for (const it of S.itens) cv.itens.set(it.id, it); } catch { /* a lista de Posts atualiza ao abrir */ }
  const ok = Object.values(r.resultados).filter((x) => x.ok).length, falhas = Object.values(r.resultados).filter((x) => !x.ok && !x.pulado).length;
  aviso(falhas ? `${ok} bloco(s) agendado(s); ${falhas} com erro. Veja o painel.` : `${ok} bloco(s) agendado(s).`, !!falhas);
  desenhar(S, api, aviso);
}

// chamado pelo app a cada desenho da página
export function montarCanvas(S, api, aviso) {
  const ctx = S.integracaoId + "/" + S.contaId;
  if (cv.ctx !== ctx && !cv.carregando) { Object.assign(cv, { fluxos: [], ativoId: null, selNo: null, selLig: null, rodando: null, painelRodar: false, itens: new Map(), erro: null }); return carregar(S, api, aviso); }
  if (!cv.fluxos.length && !cv.carregando && !cv.erro) return carregar(S, api, aviso);
  desenhar(S, api, aviso);
}
