// Canvas de funil: modelo do fluxo (blocos + ligações) e o planejador que transforma o desenho em horários.
// Roda no navegador (pré-visualização) e no servidor (execução), por isso não depende de nada além de agenda.mjs.
import { somaMinutos, quandoValido } from "./agenda.mjs";

export const LIMITES = { fluxos: 20, nos: 60, ligacoes: 120, espera: 60 * 24 * 60 /* 60 dias, em min */ };
export const GAP_ENTRE_POSTS_MIN = 10; // dois posts seguidos na mesma conta não saem no mesmo minuto
export const ANTECEDENCIA_MIN = 5;      // mesma regra do agendar: o horário precisa estar a mais de 5 min

// Tipos de bloco. "publica" = vira uma publicação. "item" = guarda um post do estúdio (mídia + legenda).
export const TIPOS = {
  inicio:    { nome: "Início",         publica: false, item: false },
  post:      { nome: "Post (imagem)",  publica: true,  item: true },
  carrossel: { nome: "Carrossel",      publica: true,  item: true },
  reels:     { nome: "Reels",          publica: true,  item: true },
  story:     { nome: "Story",          publica: true,  item: true },
  storylink: { nome: "Story com link", publica: true,  item: false, extensao: true }, // só roda pela extensão, na aba do Chrome
  espera:    { nome: "Espera",         publica: false, item: false },
  contas:    { nome: "Rodar em",       publica: false, item: false },
};
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const ID_EXT = /^[A-Za-z0-9_-]{1,120}$/;
const num = (v, min, max, pad) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : pad; };

export function normalizarNo(n) {
  if (!n || typeof n !== "object" || !ID.test(String(n.id || "")) || !TIPOS[n.tipo]) return null;
  const d = n.dados && typeof n.dados === "object" ? n.dados : {};
  const dados = {};
  if (n.tipo === "inicio") dados.quando = quandoValido(d.quando) ? String(d.quando).slice(0, 16) : "";
  if (TIPOS[n.tipo].item) dados.itemId = ID_EXT.test(String(d.itemId || "")) ? String(d.itemId) : "";
  if (TIPOS[n.tipo].item) dados.titulo = String(d.titulo || "").trim().slice(0, 80);
  if (n.tipo === "espera") dados.minutos = num(d.minutos, 1, LIMITES.espera, 60);
  if (n.tipo === "storylink") {
    dados.link = /^https:\/\/\S{1,480}$/.test(String(d.link || "")) ? String(d.link) : "";
    dados.textoBotao = String(d.textoBotao || "Ver mais").trim().slice(0, 30) || "Ver mais";
    dados.nota = String(d.nota || "").slice(0, 200);
    dados.legenda = String(d.legenda || "").slice(0, 2200);
  }
  if (n.tipo === "storylink" || n.tipo === "story") dados.mencao = String(d.mencao || "").trim().replace(/^@/, "").replace(/[^A-Za-z0-9._]/g, "").slice(0, 30);
  if (n.tipo === "contas") {
    const vistos = new Set(); dados.destinos = [];
    for (const x of Array.isArray(d.destinos) ? d.destinos : []) {
      const integracao = String(x?.integracao || ""), conta = String(x?.conta || "");
      if (!ID_EXT.test(integracao) || !ID_EXT.test(conta) || vistos.has(integracao + "/" + conta) || dados.destinos.length >= 10) continue;
      vistos.add(integracao + "/" + conta); dados.destinos.push({ integracao, conta });
    }
    dados.atrasoMin = num(d.atrasoMin, 0, 120, 3);
  }
  return { id: n.id, tipo: n.tipo, x: num(n.x, -20000, 20000, 0), y: num(n.y, -20000, 20000, 0), dados };
}

export function normalizarFluxo(f) {
  if (!f || typeof f !== "object" || !ID.test(String(f.id || ""))) return null;
  const nos = []; const ids = new Set();
  let inicio = false, contas = false;
  for (const bruto of Array.isArray(f.nos) ? f.nos : []) {
    const n = normalizarNo(bruto);
    if (!n || ids.has(n.id)) continue;
    if (n.tipo === "inicio") { if (inicio) continue; inicio = true; }   // um início só
    if (n.tipo === "contas") { if (contas) continue; contas = true; }   // um "Rodar em" só
    ids.add(n.id); nos.push(n);
    if (nos.length >= LIMITES.nos) break;
  }
  const lig = new Set(); const ligacoes = [];
  for (const l of Array.isArray(f.ligacoes) ? f.ligacoes : []) {
    const de = String(l?.de || ""), para = String(l?.para || "");
    const k = de + ">" + para;
    if (!ids.has(de) || !ids.has(para) || de === para || lig.has(k)) continue;
    const tDe = nos.find((n) => n.id === de).tipo, tPara = nos.find((n) => n.id === para).tipo;
    if (tDe === "contas" || tPara === "contas" || tPara === "inicio") continue; // "Rodar em" e "Início" não têm essas portas
    lig.add(k); ligacoes.push({ de, para });
    if (ligacoes.length >= LIMITES.ligacoes) break;
  }
  const exec = {};
  if (f.execucao && typeof f.execucao === "object") {
    for (const [id, e] of Object.entries(f.execucao)) {
      if (!ids.has(id) || !e || typeof e !== "object") continue;
      exec[id] = {
        ok: e.ok === true, status: e.status ? String(e.status).slice(0, 30) : null,
        quando: e.quando ? String(e.quando).slice(0, 16) : null, em: e.em ? String(e.em).slice(0, 30) : null,
        erro: e.erro ? String(e.erro).slice(0, 300) : null, pulado: e.pulado === true,
        clones: Array.isArray(e.clones) ? e.clones.slice(0, 10).map((c) => ({ conta: String(c?.conta || "").slice(0, 120), ok: c?.ok === true, erro: c?.erro ? String(c.erro).slice(0, 200) : null, quando: c?.quando ? String(c.quando).slice(0, 16) : null })) : [],
      };
    }
  }
  return { id: f.id, nome: String(f.nome || "Novo funil").trim().slice(0, 80) || "Novo funil", nos, ligacoes, execucao: exec, criadoEm: f.criadoEm || null, atualizadoEm: f.atualizadoEm || null };
}

// ---------- planejador ----------
// Regras de tempo (andando pelas ligações a partir do Início):
//  - o primeiro post sai no horário do Início;
//  - "Espera" soma os minutos dela ao caminho;
//  - post logo depois de post ganha GAP_ENTRE_POSTS_MIN de diferença;
//  - quando um bloco recebe de vários caminhos, vale o mais tarde.
export function planejar(fluxo, agoraLocal = null) {
  const f = normalizarFluxo(fluxo) || { nos: [], ligacoes: [] };
  const erros = [], avisos = [], passos = [];
  const por = new Map(f.nos.map((n) => [n.id, n]));
  const inicio = f.nos.find((n) => n.tipo === "inicio");
  if (!inicio) { erros.push("Adicione o bloco Início."); return { passos, erros, avisos, ignorados: [] }; }
  if (!inicio.dados.quando) erros.push("Defina o dia e a hora no bloco Início.");

  const filhos = new Map(f.nos.map((n) => [n.id, []])); const pais = new Map(f.nos.map((n) => [n.id, []]));
  for (const l of f.ligacoes) { filhos.get(l.de).push(l.para); pais.get(l.para).push(l.de); }

  // alcançáveis a partir do Início
  const alcanca = new Set([inicio.id]); const fila = [inicio.id];
  while (fila.length) for (const c of filhos.get(fila.shift())) if (!alcanca.has(c)) { alcanca.add(c); fila.push(c); }
  const ignorados = f.nos.filter((n) => !alcanca.has(n.id) && !["contas"].includes(n.tipo) && n.tipo !== "inicio").map((n) => n.id);
  if (ignorados.length) avisos.push(`${ignorados.length} bloco(s) sem ligação com o Início não vão rodar.`);

  // ordem topológica só entre os alcançáveis (e detecção de ciclo)
  const grau = new Map(); for (const id of alcanca) grau.set(id, pais.get(id).filter((p) => alcanca.has(p)).length);
  const pronta = [inicio.id], ordem = [];
  while (pronta.length) { const id = pronta.shift(); ordem.push(id); for (const c of filhos.get(id)) { grau.set(c, grau.get(c) - 1); if (grau.get(c) === 0) pronta.push(c); } }
  if (ordem.length !== alcanca.size) { erros.push("O funil tem um laço (um bloco volta para outro anterior). Remova essa ligação."); return { passos, erros, avisos, ignorados }; }

  const saida = new Map(); // horário em que o caminho "sai" de cada bloco
  for (const id of ordem) {
    const n = por.get(id);
    if (n.tipo === "inicio") { saida.set(id, inicio.dados.quando || null); continue; }
    let entrada = null;
    for (const p of pais.get(id)) {
      if (!alcanca.has(p) || !saida.get(p)) continue;
      const pn = por.get(p);
      const t = pn.tipo !== "inicio" && TIPOS[pn.tipo].publica && TIPOS[n.tipo].publica ? somaMinutos(saida.get(p), GAP_ENTRE_POSTS_MIN) : saida.get(p);
      if (!entrada || t > entrada) entrada = t;
    }
    if (!entrada) { saida.set(id, null); continue; }
    if (n.tipo === "espera") { saida.set(id, somaMinutos(entrada, n.dados.minutos)); continue; }
    saida.set(id, entrada);
    if (!TIPOS[n.tipo].publica) continue;
    const passo = { noId: id, tipo: n.tipo, itemId: n.dados.itemId || null, quando: entrada, extensao: !!TIPOS[n.tipo].extensao, passado: false, problemas: [] };
    if (TIPOS[n.tipo].item && !passo.itemId) passo.problemas.push("Bloco sem conteúdo (envie a mídia e a legenda).");
    if (n.tipo === "storylink" && !n.dados.link) passo.problemas.push("Falta o link do Story.");
    if (agoraLocal && entrada <= somaMinutos(agoraLocal, ANTECEDENCIA_MIN)) { passo.passado = true; passo.problemas.push("Esse horário já passou ou está a menos de 5 minutos."); }
    passos.push(passo);
  }
  passos.sort((a, b) => a.quando.localeCompare(b.quando) || a.noId.localeCompare(b.noId));
  if (!passos.length && !erros.length) avisos.push("Ligue algum bloco de publicação ao Início.");
  return { passos, erros, avisos, ignorados };
}

export const novoId = (p = "n") => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
