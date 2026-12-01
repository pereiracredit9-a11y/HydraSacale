// Canvas do fluxo em grafo (estilo n8n): paleta de blocos à esquerda, plano com zoom e arrastar, ligações curvas entre as
// portas, minimapa, desfazer/refazer, busca, duplicar e painel de edição ao clicar no bloco.
// O estado (blocos e ligações) fica no objeto devolvido por ctx.grafo(); este módulo só desenha e altera esse objeto.
import { organizar } from "./grafo-layout.mjs";
const LARG = 252;
const COR = { "": "#7da2ff", ok: "#4ade80", tempo: "#fbbf24", pago: "#4ade80", naopago: "#fb7185", botao: "#c084fc" };
const COR_TIPO = { inicio: "#34d399", mensagem: "#60a5fa", midia: "#f472b6", pausa: "#94a3b8", digitando: "#94a3b8", resposta: "#fbbf24", botoes: "#c084fc", pix: "#4ade80", entrega: "#facc15" };
const ROT = { inicio: "Início", mensagem: "Mensagem", midia: "Mídia", pausa: "Pausa", digitando: "Digitando", resposta: "Espera resposta", botoes: "Botões", pix: "Cobrança Pix", entrega: "Entrega VIP" };
const ICONE = { inicio: "send", mensagem: "chat", midia: "image", pausa: "clock", digitando: "clock", resposta: "chat", botoes: "click", pix: "cash", entrega: "crown" };
// Cada item da paleta é um atalho para um tipo que o motor já executa (ex.: "Imagem" cria um bloco de mídia do tipo foto).
const PALETA = [
  ["Comunicação", [["mensagem", "Texto", "Mensagem de texto"], ["imagem", "Imagem", "Foto com legenda"], ["video", "Vídeo", "Vídeo com legenda"], ["voz", "Áudio", "Mensagem de voz"], ["documento", "Arquivo", "PDF ou outro documento"], ["digitando", "Digitando", "Mostra digitando ou gravando áudio"], ["botoes", "Botões", "Cada botão segue um caminho"], ["resposta", "Resposta do cliente", "Segue se responder ou se não responder"]]],
  ["Lógica e fluxo", [["pausa", "Atraso", "Espera segundos, minutos, horas ou dias"]]],
  ["Pagamento", [["pix", "Gerar pagamento", "Cobrança Pix: pagou e não pagou"]]],
  ["Sequências", [["upsell", "Upsell", "Nova oferta: ligue na saída Pagou"], ["downsell", "Downsell", "Desconto: ligue na saída Não pagou"]]],
  ["Entrega", [["entrega", "Entrega do grupo", "Libera o grupo VIP"]]],
];
const VISUAL = { imagem: ["image", "#4ade80"], video: ["video", "#fb7185"], voz: ["mic", "#c084fc"], documento: ["arquivo", "#94a3b8"], upsell: ["sobe", "#34d399"], downsell: ["desce", "#fb923c"] };
const midiaNova = (tipo) => () => ({ tipo: "midia", texto: "", midia: { tipo, url: "", fileId: "", nome: "" } });
const NOVO = {
  imagem: midiaNova("foto"), video: midiaNova("video"), voz: midiaNova("voz"), documento: midiaNova("documento"),
  upsell: () => ({ tipo: "pix", nome: "Oferta extra", centavos: 2990, dias: 30, textoAntes: "Quer aproveitar esta oferta extra?", naoPagoSeg: 600 }),
  downsell: () => ({ tipo: "pix", nome: "Oferta com desconto", centavos: 990, dias: 30, textoAntes: "Liberei um desconto para você.", naoPagoSeg: 600 }),
  mensagem: () => ({ tipo: "mensagem", texto: "" }),
  midia: () => ({ tipo: "midia", texto: "", midia: { tipo: "foto", url: "", fileId: "", nome: "" } }),
  pausa: () => ({ tipo: "pausa", segundos: 5 }),
  digitando: () => ({ tipo: "digitando", segundos: 3, acao: "typing" }),
  resposta: () => ({ tipo: "resposta", texto: "", timeoutSeg: 60 }),
  botoes: () => ({ tipo: "botoes", texto: "", botoes: [{ id: "b1", texto: "Opção 1", url: "" }, { id: "b2", texto: "Opção 2", url: "" }] }),
  pix: () => ({ tipo: "pix", nome: "Acesso VIP", centavos: 1990, dias: 30, textoAntes: "", naoPagoSeg: 600 }),
  entrega: () => ({ tipo: "entrega", texto: "", botao: "Entrar no grupo" }),
};
const memoria = new Map();
export const esquecerCanvas = (chave) => memoria.delete(chave); // depois de trocar o grafo inteiro // posição, zoom e seleção por fluxo, para sobreviver a redesenhos da tela
export function focarNo(chave, id) { const e = memoria.get(chave) || { x: 0, y: 0, z: 0, sel: null, hist: [], pos: -1 }; e.sel = id; memoria.set(chave, e); }

export function portasDe(n) {
  if (n.tipo === "resposta") return [{ porta: "ok", rot: "respondeu", cor: COR.ok }, { porta: "tempo", rot: "não respondeu", cor: COR.tempo }];
  if (n.tipo === "pix") return [{ porta: "pago", rot: "pagou", cor: COR.pago }, { porta: "naopago", rot: "não pagou", cor: COR.naopago }];
  if (n.tipo === "botoes") { const l = n.botoes.filter((b) => !b.url).map((b) => ({ porta: b.id, rot: b.texto, cor: COR.botao })); return l.length ? l : [{ porta: "", rot: "", cor: COR[""] }]; }
  return [{ porta: "", rot: "", cor: COR[""] }];
}
const corDaPorta = (n, porta) => portasDe(n).find((p) => p.porta === porta)?.cor || COR[""];

export function htmlCanvas(ico) {
  const b = (c, t, tit) => `<button type="button" class="tgc-b" data-c="${c}" title="${tit}">${t}</button>`;
  return `<div class="tgc" id="tgc"><div class="tgc-topo">
      <div class="tgc-g">${b("desfazer", ico("undo", 16), "Desfazer (Ctrl+Z)")}${b("refazer", ico("redo", 16), "Refazer (Ctrl+Y)")}</div>
      ${b("duplicar", ico("copy", 16) + "<span>Duplicar</span>", "Duplicar o bloco selecionado")}
      <label class="tgc-busca">${ico("search", 15)}<input type="search" placeholder="Buscar bloco…" aria-label="Buscar bloco"><small></small></label>
      <span class="tgc-esp"></span><span class="tgc-info"></span>
      ${b("previa", ico("send", 16) + "<span>Prévia</span>", "Mostrar a conversa no celular")}${b("organizar", ico("flow", 16) + "<span>Organizar</span>", "Alinhar os blocos de cima para baixo, sem sobreposição")}${b("ajustar", ico("fit", 16) + "<span>Ajustar</span>", "Enquadrar todos os blocos")}${b("tela", ico("full", 16) + "<span>Tela cheia</span>", "Tela cheia")}</div>
    <div class="tgc-corpo">
      <aside class="tgc-paleta"><h4>${ico("box", 16)} Blocos disponíveis</h4>${PALETA.map(([g, l]) => `<p class="tgc-grp">${g}</p>${l.map(([t, n, d]) => `<div class="tgc-item" draggable="true" data-novo="${t}" title="${d}"><span class="tgc-ib" style="--c:${VISUAL[t]?.[1] || COR_TIPO[t]}">${ico(VISUAL[t]?.[0] || ICONE[t], 17)}</span><span><b>${n}</b><small>${d}</small></span></div>`).join("")}`).join("")}
        <p class="tgc-dica-p">Arraste um bloco para o plano ou clique para adicionar no centro. Para ligar, arraste da bolinha de baixo de um bloco até outro.</p></aside>
      <div class="tgc-vp" tabindex="0"><div class="tgc-mundo"><svg class="tgc-ligs" width="1" height="1" overflow="visible"></svg></div>
        <div class="tgc-zoom"><button type="button" data-c="mais" title="Aproximar">+</button><button type="button" data-c="menos" title="Afastar">−</button><button type="button" data-c="ajustar" title="Ajustar">${ico("fit", 15)}</button></div>
        <canvas class="tgc-mini" width="190" height="124" aria-label="Minimapa"></canvas>
        <nav class="tgc-passos" aria-label="Navegar pelos blocos"><button type="button" data-c="anterior">‹ Anterior</button><button type="button" class="tgc-atual" data-c="centralizar" title="Centralizar o bloco">Selecione um bloco</button><button type="button" data-c="detalhes">Detalhes</button><button type="button" data-c="proximo">Próximo ›</button></nav></div>
      <aside class="tgc-painel" hidden></aside></div></div>`;
}

export function iniciarCanvas(ctx) {
  const raiz = document.getElementById("tgc"); if (!raiz) return;
  const vp = raiz.querySelector(".tgc-vp"), mundo = raiz.querySelector(".tgc-mundo"), svg = raiz.querySelector(".tgc-ligs"), painel = raiz.querySelector(".tgc-painel"), mini = raiz.querySelector(".tgc-mini"), info = raiz.querySelector(".tgc-info");
  const est = memoria.get(ctx.chave) || { x: 0, y: 0, z: 0, sel: null, hist: [], pos: -1 }; memoria.set(ctx.chave, est);
  const g = () => ctx.grafo(), ico = ctx.ico, esc = ctx.esc;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lim = (t, m) => { const l = Array.from(String(t || "").replace(/\s+/g, " ").trim()); return l.length > m ? l.slice(0, m).join("") + "…" : l.join(""); }; // por caractere, sem cortar letras especiais ao meio
  const elNo = (id) => mundo.querySelector(`.tgc-no[data-id="${CSS.escape(id)}"]`);
  let tiqueMini = 0;
  const aplica = () => { mundo.style.transform = `translate(${est.x}px,${est.y}px) scale(${est.z})`; desenharMini(); };
  const pt = (e) => { const r = vp.getBoundingClientRect(); return { x: (e.clientX - r.left - est.x) / est.z, y: (e.clientY - r.top - est.y) / est.z }; };

  // ----- histórico (desfazer/refazer) -----
  const foto = () => JSON.stringify(g());
  function registrar() { const s = foto(); if (est.hist[est.pos] === s) return; est.hist = est.hist.slice(0, est.pos + 1); est.hist.push(s); if (est.hist.length > 80) est.hist.shift(); est.pos = est.hist.length - 1; botoesHist(); }
  function botoesHist() { raiz.querySelector('[data-c="desfazer"]').disabled = est.pos <= 0; raiz.querySelector('[data-c="refazer"]').disabled = est.pos >= est.hist.length - 1; }
  function restaurar(delta) {
    const p = est.pos + delta; if (p < 0 || p >= est.hist.length) return;
    est.pos = p; ctx.definirGrafo(JSON.parse(est.hist[p]));
    if (est.sel && !g().nos.some((n) => n.id === est.sel)) est.sel = null;
    desenhar(); abrirPainel(); botoesHist(); ctx.mudou();
  }
  function mudou() { registrar(); ctx.mudou(); resumoBarra(); }

  function ordem() { // número de cada bloco: ordem em que a pessoa o encontra
    const gr = g(), sai = new Map(); for (const a of gr.arestas) (sai.get(a.de) || sai.set(a.de, []).get(a.de)).push(a.para);
    const num = new Map(), fila = [gr.inicio]; let k = 0;
    while (fila.length) { const id = fila.shift(); if (num.has(id) || !gr.nos.some((n) => n.id === id)) continue; num.set(id, ++k); for (const p of sai.get(id) || []) fila.push(p); }
    for (const n of gr.nos) if (!num.has(n.id)) num.set(n.id, ++k);
    return num;
  }
  function corpoNo(n) {
    if (n.tipo === "inicio") return "Quando a pessoa envia /start";
    if (n.tipo === "mensagem") return n.texto.trim() ? esc(lim(n.texto, 110)) : '<i class="tgc-vz">sem texto</i>';
    if (n.tipo === "midia") return `${n.midia.nome ? esc(lim(n.midia.nome, 44)) : "Sem nome"}<br>${n.midia.fileId ? '<span class="tgc-st ok">Anexado ao funil</span>' : n.midia.url ? '<span class="tgc-st ok">Pronto (link de origem)</span>' : '<span class="tgc-st falta">Falta adicionar o arquivo</span>'}`;
    if (n.tipo === "pausa") return `Aguarda ${ctx.fmtDur(n.segundos)}`;
    if (n.tipo === "digitando") return `${n.acao === "record_voice" ? "Gravando áudio" : "Digitando"} por ${ctx.fmtDur(n.segundos)}`;
    if (n.tipo === "resposta") return `${n.texto.trim() ? esc(lim(n.texto, 80)) + "<br>" : ""}<span class="tgc-mu">espera até ${ctx.fmtDur(n.timeoutSeg)}</span>`;
    if (n.tipo === "botoes") return `${n.texto.trim() ? esc(lim(n.texto, 80)) + "<br>" : ""}<span class="tgc-mu">${n.botoes.map((b) => esc(lim(b.texto, 22))).join(" · ")}</span>`;
    if (n.tipo === "pix") return `${esc(lim(n.nome, 40))}<br><b>${ctx.reais(n.centavos)}</b> <span class="tgc-mu">· ${n.dias ? n.dias + " dias" : "vitalício"}${n.naoPagoSeg ? " · não pago em " + ctx.fmtDur(n.naoPagoSeg) : ""}</span>`;
    if (n.tipo === "entrega") return `Libera o grupo VIP<br><span class="tgc-mu">botão: ${esc(lim(n.botao, 30))}</span>`;
    return "";
  }
  function htmlNo(n, k) {
    return `<div class="tgc-no tgc-t-${n.tipo} ${est.sel === n.id ? "sel" : ""} ${ach.has(n.id) ? "ach" : ""} ${n.tipo === "midia" && !n.midia.fileId && !n.midia.url ? "tgc-falta" : ""}" data-id="${esc(n.id)}" style="left:${n.x}px;top:${n.y}px;width:${LARG}px;--t:${COR_TIPO[n.tipo]}">
      ${n.tipo === "inicio" ? "" : '<span class="tgc-entrada" title="Entrada"></span>'}
      <div class="tgc-cab">${ico(n.tipo === "midia" ? ({ video: "video", audio: "audio", voz: "audio", documento: "file" }[n.midia.tipo] || "image") : (ICONE[n.tipo] || "chat"), 15)}<b>${n.tipo === "midia" ? ({ foto: "Foto", video: "Vídeo", audio: "Áudio", voz: "Áudio de voz", documento: "Arquivo" }[n.midia.tipo] || "Mídia") : ROT[n.tipo]}</b><span class="tgc-num">#${k}</span></div>
      <div class="tgc-corpo-no">${corpoNo(n)}</div>
      <div class="tgc-saidas">${portasDe(n).map((p) => `<span class="tgc-porta" data-porta="${esc(p.porta)}" style="--c:${p.cor}" title="${esc(p.rot || "segue")}: arraste até outro bloco"><i></i>${p.rot ? `<em>${esc(lim(p.rot, 16))}</em>` : ""}</span>`).join("")}</div></div>`;
  }
  let ach = new Set(); // blocos encontrados pela busca
  function desenhar() {
    const gr = g(), num = ordem();
    mundo.querySelectorAll(".tgc-no,.tgc-rot").forEach((e) => e.remove());
    const frag = document.createElement("div"); frag.innerHTML = gr.nos.map((n) => htmlNo(n, num.get(n.id))).join("");
    while (frag.firstChild) mundo.appendChild(frag.firstChild);
    ligacoes(); resumoBarra(); desenharMini();
  }
  const resumoBarra = () => { info.textContent = `${g().nos.length} blocos · ${g().arestas.length} ligações`; };
  function ancora(id, porta) {
    const el = elNo(id); if (!el) return null;
    const p = [...el.querySelectorAll(".tgc-porta")].find((x) => x.dataset.porta === porta) || el.querySelector(".tgc-porta"), d = p?.querySelector("i");
    if (!d) return { x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight };
    return { x: el.offsetLeft + d.offsetLeft + d.offsetWidth / 2, y: el.offsetTop + d.offsetTop + d.offsetHeight / 2 };
  }
  const entrada = (id) => { const el = elNo(id); return el ? { x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop } : null; };
  const volta = (a, b) => b.y < a.y + 40;
  const pontos = (a, b) => { // pontos de controle da curva
    if (volta(a, b)) { const lado = b.x >= a.x ? 1 : -1, dx = 120 + Math.min(140, Math.abs(b.x - a.x) * 0.35); return [{ x: a.x + lado * dx, y: a.y + 70 }, { x: b.x + lado * dx, y: b.y - 70 }]; }
    const d = clamp((b.y - a.y) / 2, 40, 240); return [{ x: a.x, y: a.y + d }, { x: b.x, y: b.y - d }];
  };
  const curva = (a, b) => { const [c1, c2] = pontos(a, b); return `M${a.x},${a.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${b.x},${b.y}`; };
  const naCurva = (a, b, t) => { const [c1, c2] = pontos(a, b), u = 1 - t, f = (p0, p1, p2, p3) => u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3; return { x: f(a.x, c1.x, c2.x, b.x), y: f(a.y, c1.y, c2.y, b.y) }; };
  function ligacoes() {
    const gr = g(), porId = new Map(gr.nos.map((n) => [n.id, n]));
    svg.innerHTML = `<defs>${Object.entries(COR).map(([k, c]) => `<marker id="tgc-s-${k || "x"}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${c}"/></marker>`).join("")}</defs>`;
    mundo.querySelectorAll(".tgc-rot").forEach((e) => e.remove());
    gr.arestas.forEach((a, i) => {
      const o = porId.get(a.de), A = ancora(a.de, a.porta), B = entrada(a.para); if (!o || !A || !B) return;
      const cor = corDaPorta(o, a.porta), marca = o.tipo === "botoes" ? "botao" : a.porta, d = curva(A, B);
      svg.insertAdjacentHTML("beforeend", `<path class="tgc-lig-hit" data-e="${i}" d="${d}"/><path class="tgc-lig" data-e="${i}" d="${d}" stroke="${cor}" marker-end="url(#tgc-s-${COR[marca] ? marca || "x" : "x"})"/>`);
      const meio = naCurva(A, B, volta(A, B) ? 0.5 : 0.42), rot = portasDe(o).find((p) => p.porta === a.porta)?.rot || "";
      mundo.insertAdjacentHTML("beforeend", `<div class="tgc-rot" data-e="${i}" style="left:${meio.x}px;top:${meio.y}px;--c:${cor}"><button type="button" class="tgc-x" data-e="${i}" title="${esc(rot ? rot + ": remover esta ligação" : "Remover esta ligação")}">×</button></div>`);
    });
  }

  // ----- minimapa -----
  function desenharMini() {
    if (tiqueMini) return; tiqueMini = requestAnimationFrame(() => {
      tiqueMini = 0; const c = mini.getContext("2d"), W = mini.width, H = mini.height, nos = g().nos; c.clearRect(0, 0, W, H); if (!nos.length) return;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const caixas = nos.map((n) => { const el = elNo(n.id), h = el?.offsetHeight || 90; x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x + LARG); y1 = Math.max(y1, n.y + h); return [n, h]; });
      const vx = -est.x / est.z, vy = -est.y / est.z, vw = vp.clientWidth / est.z, vh = vp.clientHeight / est.z;
      x0 = Math.min(x0, vx); y0 = Math.min(y0, vy); x1 = Math.max(x1, vx + vw); y1 = Math.max(y1, vy + vh);
      const k = Math.min((W - 8) / (x1 - x0), (H - 8) / (y1 - y0)); mini._m = { x0, y0, k, ox: (W - (x1 - x0) * k) / 2, oy: (H - (y1 - y0) * k) / 2 };
      const M = mini._m, X = (v) => M.ox + (v - M.x0) * M.k, Y = (v) => M.oy + (v - M.y0) * M.k;
      for (const [n, h] of caixas) { c.fillStyle = COR_TIPO[n.tipo] + (est.sel === n.id ? "" : "aa"); c.fillRect(X(n.x), Y(n.y), Math.max(2, LARG * M.k), Math.max(2, h * M.k)); }
      c.strokeStyle = "#ffffffcc"; c.lineWidth = 1.5; c.strokeRect(X(vx), Y(vy), vw * M.k, vh * M.k);
    });
  }
  function irPeloMini(e) { const M = mini._m; if (!M) return; const r = mini.getBoundingClientRect(), mx = (e.clientX - r.left) * (mini.width / r.width), my = (e.clientY - r.top) * (mini.height / r.height); const wx = (mx - M.ox) / M.k + M.x0, wy = (my - M.oy) / M.k + M.y0; est.x = vp.clientWidth / 2 - wx * est.z; est.y = vp.clientHeight / 2 - wy * est.z; aplica(); }
  mini.addEventListener("pointerdown", (e) => { e.stopPropagation(); mini.setPointerCapture(e.pointerId); mini._arr = true; irPeloMini(e); });
  mini.addEventListener("pointermove", (e) => { if (mini._arr) irPeloMini(e); });
  mini.addEventListener("pointerup", () => { mini._arr = false; });

  function ajustar() {
    const els = [...mundo.querySelectorAll(".tgc-no")]; if (!els.length) { est.x = 40; est.y = 40; est.z = 1; return aplica(); }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const el of els) { x0 = Math.min(x0, el.offsetLeft); y0 = Math.min(y0, el.offsetTop); x1 = Math.max(x1, el.offsetLeft + el.offsetWidth); y1 = Math.max(y1, el.offsetTop + el.offsetHeight); }
    const w = vp.clientWidth || 900, h = vp.clientHeight || 600, z = clamp(Math.min((w - 60) / (x1 - x0), (h - 60) / (y1 - y0)), 0.06, 1);
    est.z = z; est.x = (w - (x1 - x0) * z) / 2 - x0 * z; est.y = (h - (y1 - y0) * z) / 2 - y0 * z; aplica();
  }
  function zoom(fator, cx, cy) {
    const r = vp.getBoundingClientRect(), px = (cx ?? r.left + r.width / 2) - r.left, py = (cy ?? r.top + r.height / 2) - r.top, z = clamp(est.z * fator, 0.05, 2.2), k = z / est.z;
    est.x = px - (px - est.x) * k; est.y = py - (py - est.y) * k; est.z = z; aplica();
  }
  function centrarEm(id) { const n = g().nos.find((x) => x.id === id), el = elNo(id); if (!n || !el) return; est.z = Math.max(est.z, 0.8); est.x = vp.clientWidth / 2 - (n.x + el.offsetWidth / 2) * est.z; est.y = vp.clientHeight / 3 - (n.y + el.offsetHeight / 2) * est.z; aplica(); }

  // ----- painel de edição -----
  function abrirPainel() {
    const gr = g(), ix = gr.nos.findIndex((n) => n.id === est.sel);
    const atual = raiz.querySelector(".tgc-atual"); if (atual) atual.textContent = ix < 0 ? "Selecione um bloco" : ROT[gr.nos[ix].tipo];
    if (ix < 0) { painel.hidden = true; painel.innerHTML = ""; return; }
    const n = gr.nos[ix];
    painel.innerHTML = `<button type="button" class="tgc-fechar" data-c="fechar" aria-label="Fechar">×</button><header class="tgc-det"><small>Detalhes do bloco</small><b>${ROT[n.tipo]}</b><div><button type="button" data-c="centralizar">${ico("fit", 16)}<span>Centralizar</span></button><button type="button" data-c="duplicar" ${n.tipo === "inicio" ? "disabled" : ""}>${ico("copy", 16)}<span>Duplicar</span></button><button type="button" class="tgc-excluir" data-c="rmno" ${n.tipo === "inicio" ? "disabled" : ""}>×<span>Excluir</span></button></div></header>${ctx.painel(ix)}
      <div class="tgc-extra">${n.tipo === "botoes" ? `<button type="button" class="btn sm" data-c="addbtn">+ Botão</button><button type="button" class="btn sm" data-c="rmbtn" ${n.botoes.length <= 1 ? "disabled" : ""}>Remover último botão</button>` : ""}</div>`;
    painel.hidden = false;
  }
  function selecionar(id, centrar) {
    est.sel = id; mundo.querySelectorAll(".tgc-no.sel").forEach((e) => e.classList.remove("sel")); if (id) elNo(id)?.classList.add("sel");
    abrirPainel(); if (centrar && id) centrarEm(id); desenharMini();
  }
  function remover(id) {
    const gr = g(); gr.nos = gr.nos.filter((n) => n.id !== id); gr.arestas = gr.arestas.filter((a) => a.de !== id && a.para !== id);
    if (est.sel === id) est.sel = null; desenhar(); abrirPainel(); mudou();
  }
  function atualizarNo(id) { // refaz só o cartão de um bloco depois de editar no painel
    const n = g().nos.find((x) => x.id === id), el = elNo(id); if (!n || !el) return;
    const novo = document.createElement("div"); novo.innerHTML = htmlNo(n, ordem().get(id)); el.replaceWith(novo.firstChild); ligacoes(); desenharMini();
  }
  function adicionar(tipo, x, y) {
    if (!NOVO[tipo]) return;
    const gr = g(), id = "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    gr.nos.push({ id, x: Math.round(x - LARG / 2), y: Math.round(y), ...NOVO[tipo]() }); desenhar(); selecionar(id); mudou();
  }
  // Abaixo do bloco selecionado (ou do último), desviando para o lado se já houver algo ali.
  function lugarLivre() {
    const nos = g().nos, alt = (n) => elNo(n.id)?.offsetHeight || 120, ref = nos.find((n) => n.id === est.sel) || [...nos].sort((a, b) => b.y + alt(b) - a.y - alt(a))[0];
    if (!ref) return { x: LARG / 2, y: 0 };
    let x = ref.x; const y = ref.y + alt(ref) + 48;
    while (nos.some((n) => Math.abs(n.x - x) < LARG + 12 && n.y < y + 140 && n.y + alt(n) > y - 12)) x += LARG + 32;
    return { x: x + LARG / 2, y };
  }
  function duplicar() {
    const gr = g(), n = gr.nos.find((x) => x.id === est.sel); if (!n || n.tipo === "inicio") return;
    const c = JSON.parse(JSON.stringify(n)); c.id = "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); c.x += 40; c.y += 60;
    gr.nos.push(c); desenhar(); selecionar(c.id); mudou();
  }

  // Anda pelos blocos na ordem do roteiro.
  function passo(delta) {
    const ids = [...ordem().entries()].sort((a, b) => a[1] - b[1]).map(([id]) => id); if (!ids.length) return;
    const i = ids.indexOf(est.sel); selecionar(ids[i < 0 ? 0 : (i + delta + ids.length) % ids.length], true);
  }

  // ----- ponteiro: mover o plano, mover blocos, ligar portas -----
  let modo = null;
  const capturar = (e) => { try { vp.setPointerCapture(e.pointerId); } catch { /* sem ponteiro ativo (ex.: evento sintético) */ } };
  vp.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest(".tgc-x, .tgc-zoom, .tgc-mini, .tgc-passos")) return;
    const porta = e.target.closest(".tgc-porta"), no = e.target.closest(".tgc-no");
    if (porta && no) { e.preventDefault(); capturar(e); const a = ancora(no.dataset.id, porta.dataset.porta); modo = { t: "ligar", de: no.dataset.id, porta: porta.dataset.porta, a }; vp.classList.add("ligando"); svg.insertAdjacentHTML("beforeend", `<path class="tgc-lig tgc-prov" d="${curva(a, a)}" stroke="${porta.style.getPropertyValue("--c") || COR[""]}"/>`); return; }
    if (no) { capturar(e); const n = g().nos.find((q) => q.id === no.dataset.id); modo = { t: "no", id: no.dataset.id, n, ox: n.x, oy: n.y, sx: e.clientX, sy: e.clientY, moveu: false }; return; }
    capturar(e); modo = { t: "pan", sx: e.clientX, sy: e.clientY, ox: est.x, oy: est.y, moveu: false }; vp.classList.add("pegando");
  });
  vp.addEventListener("pointermove", (e) => {
    if (!modo) return;
    if (modo.t === "pan") { est.x = modo.ox + e.clientX - modo.sx; est.y = modo.oy + e.clientY - modo.sy; if (Math.abs(e.clientX - modo.sx) + Math.abs(e.clientY - modo.sy) > 3) modo.moveu = true; aplica(); }
    else if (modo.t === "no") {
      const dx = (e.clientX - modo.sx) / est.z, dy = (e.clientY - modo.sy) / est.z; if (Math.abs(dx) + Math.abs(dy) > 3 / est.z) modo.moveu = true;
      if (modo.moveu) { modo.n.x = Math.round(modo.ox + dx); modo.n.y = Math.round(modo.oy + dy); const el = elNo(modo.id); el.style.left = modo.n.x + "px"; el.style.top = modo.n.y + "px"; ligacoes(); desenharMini(); }
    } else if (modo.t === "ligar") { const prov = svg.querySelector(".tgc-prov"); if (prov) prov.setAttribute("d", curva(modo.a, pt(e))); }
  });
  vp.addEventListener("pointerup", (e) => {
    const m = modo; modo = null; vp.classList.remove("pegando", "ligando"); if (!m) return;
    try { vp.releasePointerCapture(e.pointerId); } catch { /* já liberado */ }
    if (m.t === "pan" && !m.moveu) selecionar(null);
    else if (m.t === "no") { if (m.moveu) mudou(); else selecionar(m.id); }
    else if (m.t === "ligar") {
      svg.querySelector(".tgc-prov")?.remove();
      const alvo = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.classList?.contains("tgc-no") && x.dataset.id !== m.de); if (!alvo) return;
      const gr = g(), destino = gr.nos.find((n) => n.id === alvo.dataset.id); if (!destino || destino.tipo === "inicio") return;
      gr.arestas = gr.arestas.filter((a) => !(a.de === m.de && a.porta === m.porta)); gr.arestas.push({ de: m.de, para: alvo.dataset.id, porta: m.porta });
      ligacoes(); mudou();
    }
  });
  vp.addEventListener("wheel", (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); }, { passive: false });
  mundo.addEventListener("click", (e) => { const x = e.target.closest(".tgc-x"); if (x) { g().arestas.splice(Number(x.dataset.e), 1); ligacoes(); mudou(); } });
  raiz.addEventListener("keydown", (e) => {
    const campo = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
    if ((e.key === "Delete" || e.key === "Backspace") && est.sel && !campo) { const n = g().nos.find((x) => x.id === est.sel); if (n && n.tipo !== "inicio") { e.preventDefault(); remover(est.sel); } }
    if ((e.ctrlKey || e.metaKey) && !campo && e.key.toLowerCase() === "z") { e.preventDefault(); restaurar(e.shiftKey ? 1 : -1); }
    if ((e.ctrlKey || e.metaKey) && !campo && e.key.toLowerCase() === "y") { e.preventDefault(); restaurar(1); }
    if ((e.ctrlKey || e.metaKey) && !campo && e.key.toLowerCase() === "d") { e.preventDefault(); duplicar(); }
  });

  // ----- paleta: clique ou arrastar para o plano -----
  raiz.querySelectorAll(".tgc-item").forEach((it) => {
    it.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/plain", it.dataset.novo); e.dataTransfer.effectAllowed = "copy"; });
    it.addEventListener("click", () => { const p = lugarLivre(); adicionar(it.dataset.novo, p.x, p.y); if (est.sel) centrarEm(est.sel); });
  });
  vp.addEventListener("dragover", (e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; });
  vp.addEventListener("drop", (e) => { e.preventDefault(); const t = e.dataTransfer.getData("text/plain"), p = pt(e); adicionar(t, p.x, p.y); });

  // ----- barra e painel -----
  raiz.addEventListener("click", (e) => {
    const b = e.target.closest("[data-c]"); if (!b || b.disabled) return; const c = b.dataset.c;
    if (c === "previa") { raiz.closest(".tg-editor")?.classList.toggle("tgs-ver-fone"); return; }
    if (c === "organizar") { if (!confirm("Reorganizar a posição de todos os blocos? As ligações e os textos não mudam.")) return; organizar(g(), (n) => (elNo(n.id)?.offsetHeight || 120)); desenhar(); ajustar(); mudou(); return; }
    if (c === "mais") zoom(1.25); else if (c === "menos") zoom(1 / 1.25); else if (c === "ajustar") ajustar();
    else if (c === "tela") { if (document.fullscreenElement) document.exitFullscreen(); else raiz.requestFullscreen?.(); setTimeout(() => { ajustar(); }, 250); }
    else if (c === "desfazer") restaurar(-1); else if (c === "refazer") restaurar(1); else if (c === "duplicar") duplicar();
    else if (c === "fechar") selecionar(null);
    else if (c === "anterior") passo(-1); else if (c === "proximo") passo(1);
    else if (c === "centralizar") { if (est.sel) centrarEm(est.sel); else passo(1); }
    else if (c === "detalhes") { if (!est.sel) passo(1); else if (painel.hidden) abrirPainel(); else painel.hidden = true; }
    else if (c === "rmno") { const n = g().nos.find((x) => x.id === est.sel); if (n && confirm("Remover este bloco e as ligações dele?")) remover(est.sel); }
    else if (c === "addbtn") { const n = g().nos.find((x) => x.id === est.sel); if (n?.botoes && n.botoes.length < 12) { let k = n.botoes.length + 1; while (n.botoes.some((q) => q.id === "b" + k)) k++; n.botoes.push({ id: "b" + k, texto: "Opção " + (n.botoes.length + 1), url: "" }); atualizarNo(n.id); abrirPainel(); mudou(); } }
    else if (c === "rmbtn") { const n = g().nos.find((x) => x.id === est.sel); if (n?.botoes?.length > 1) { const u = n.botoes.pop(); g().arestas = g().arestas.filter((a) => !(a.de === n.id && a.porta === u.id)); atualizarNo(n.id); abrirPainel(); mudou(); } }
  });
  // editar no painel: atualiza o cartão depois que o host aplicar o valor, e guarda no histórico
  let tHist = 0;
  const depois = (e) => { if (!e.target.closest(".tgc-painel") || !est.sel) return; setTimeout(() => atualizarNo(est.sel), 0); clearTimeout(tHist); tHist = setTimeout(registrar, 700); };
  painel.addEventListener("input", depois); painel.addEventListener("change", depois);

  // ----- busca -----
  const busca = raiz.querySelector(".tgc-busca input"), contBusca = raiz.querySelector(".tgc-busca small"); let achados = [], posBusca = -1;
  const textoDe = (n) => [n.texto, n.nome, n.botao, n.midia?.nome, ...(n.botoes || []).map((b) => b.texto)].filter(Boolean).join(" ").toLowerCase();
  busca.addEventListener("input", () => {
    const q = busca.value.trim().toLowerCase(); achados = q ? g().nos.filter((n) => textoDe(n).includes(q)).map((n) => n.id) : []; posBusca = -1; ach = new Set(achados);
    mundo.querySelectorAll(".tgc-no").forEach((el) => el.classList.toggle("ach", ach.has(el.dataset.id))); contBusca.textContent = q ? `${achados.length}` : "";
  });
  busca.addEventListener("keydown", (e) => { if (e.key !== "Enter" || !achados.length) return; e.preventDefault(); posBusca = (posBusca + 1) % achados.length; selecionar(achados[posBusca], true); contBusca.textContent = `${posBusca + 1}/${achados.length}`; });

  desenhar();
  if (!est.hist.length) registrar(); else botoesHist();
  // primeira vez: se o funil é longo demais para caber, abre no começo com zoom legível (Ajustar enquadra tudo)
  const primeiraVista = () => { ajustar(); if (est.z >= 0.75) return; const ini = elNo(g().inicio); est.z = 0.85; est.x = vp.clientWidth / 2 - ((ini ? ini.offsetLeft + ini.offsetWidth / 2 : 0)) * est.z; est.y = 24 - (ini ? ini.offsetTop : 0) * est.z; aplica(); };
  if (!est.z) requestAnimationFrame(primeiraVista); else aplica();
  if (est.sel) selecionar(est.sel, true);
  return { selecionar, ajustar };
}
