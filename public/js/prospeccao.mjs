// Prospecção por engajamento: pega quem curtiu/comentou um post ou reel, monta uma fila e manda uma DM
// personalizada, uma de cada vez, no ritmo humano. Usa a sessão da conta no cofre do Companion (sem cookie no painel).
import { pedirCompanion } from "./story-editor.mjs";

const CHAVE = "hydra-prospeccao-v1";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const limpa = (u) => String(u || "").trim().replace(/^@/, "").toLowerCase();

export const PADRAO = {
  conta: "", link: "", curtidas: true, comentarios: true, limite: 100,
  mensagem: "[Oi|Olá|E aí] {nome}, [vi que você curtiu|vi seu interesse em|notei você por] meu conteúdo. Posso te mandar um material rápido?",
  atrasoMin: 90, atrasoMax: 240, porHora: 12, porDia: 60, janelaIni: 9, janelaFim: 21, pausaACada: 8,
  fila: [], blacklist: [], enviados: {}, log: [],
};

// Primeiro nome com a inicial maiúscula; sem nome real, cai para o @ sem números/pontos.
export function primeiroNome(alvo) {
  const bruto = String(alvo?.nome || "").trim().split(/\s+/)[0] || "";
  const nome = /^[\p{L}'-]{2,20}$/u.test(bruto) ? bruto : String(alvo?.username || "").replace(/[^a-z]/gi, "").slice(0, 14);
  return nome ? nome[0].toUpperCase() + nome.slice(1).toLowerCase() : "";
}

// {nome} {usuario} e variações [a|b|c] sorteadas por mensagem (cada DM sai diferente).
export function montarMensagem(modelo, alvo, rnd = Math.random) {
  const sorteado = String(modelo || "").replace(/\[([^\[\]]+)\]/g, (_, grupo) => { const o = grupo.split("|").map((x) => x.trim()).filter(Boolean); return o.length ? o[Math.floor(rnd() * o.length)] : ""; });
  const nome = primeiroNome(alvo);
  return sorteado.replace(/\{nome\}/gi, nome).replace(/\{usuario\}/gi, "@" + (alvo?.username || "")).replace(/\s+([,.!?])/g, "$1").replace(/\s{2,}/g, " ").replace(/^[\s,]+/, "").trim();
}

// Quantas DMs saíram na última hora / no dia (relógio local).
export function contagem(enviados, agora = Date.now()) {
  const v = Object.values(enviados || {}).map(Number);
  const inicioDia = new Date(agora); inicioDia.setHours(0, 0, 0, 0);
  return { hora: v.filter((t) => agora - t < 3_600_000).length, dia: v.filter((t) => t >= inicioDia.getTime()).length };
}

export function dentroDaJanela(cfg, agora = Date.now()) {
  const h = new Date(agora).getHours(), a = Number(cfg.janelaIni), b = Number(cfg.janelaFim);
  return a <= b ? h >= a && h < b : h >= a || h < b;
}

// Decide o que fazer agora: "enviar" | "esperar" (com motivo) — não depende do DOM, então é testável.
export function decidir(cfg, agora = Date.now()) {
  if (!dentroDaJanela(cfg, agora)) return { acao: "esperar", motivo: `Fora da janela (${cfg.janelaIni}h às ${cfg.janelaFim}h).` };
  const c = contagem(cfg.enviados, agora);
  if (c.dia >= cfg.porDia) return { acao: "esperar", motivo: "Limite do dia atingido." };
  if (c.hora >= cfg.porHora) return { acao: "esperar", motivo: "Limite da hora atingido." };
  const proximo = (cfg.fila || []).find((x) => x.estado === "pendente" && !cfg.enviados[x.pk] && !(cfg.blacklist || []).includes(limpa(x.username)));
  return proximo ? { acao: "enviar", alvo: proximo } : { acao: "esperar", motivo: "Fila vazia.", fim: true };
}

export function atraso(cfg, rnd = Math.random, contador = 0) {
  const min = Math.max(20, Number(cfg.atrasoMin) || 90), max = Math.max(min, Number(cfg.atrasoMax) || 240);
  let s = min + rnd() * (max - min);
  if (cfg.pausaACada > 0 && contador > 0 && contador % cfg.pausaACada === 0) s += 300 + rnd() * 600; // pausa longa de vez em quando
  return Math.round(s * 1000);
}

// Junta alvos novos na fila sem repetir quem já está nela, já recebeu ou está na lista de bloqueio.
export function juntarAlvos(cfg, novos) {
  const vistos = new Set(cfg.fila.map((x) => x.pk));
  let add = 0;
  for (const a of novos) {
    if (vistos.has(a.pk) || cfg.enviados[a.pk] || cfg.blacklist.includes(limpa(a.username))) continue;
    vistos.add(a.pk); cfg.fila.push({ ...a, estado: "pendente", nota: "" }); add++;
  }
  cfg.fila = cfg.fila.slice(-2000);
  return add;
}

const E = { rodando: false, timer: 0, buscando: false, contas: null, erro: "", aviso: "", proxEm: 0, seq: 0, status: "" };
function carregar() { try { return { ...structuredClone(PADRAO), ...JSON.parse(localStorage.getItem(CHAVE) || "{}") }; } catch { return structuredClone(PADRAO); } }
let cfg = null;
const estado = () => (cfg ||= carregar());
function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(estado())); } catch {} }
function anotar(texto, tipo = "info") { const c = estado(); c.log.unshift({ t: Date.now(), tipo, texto }); c.log = c.log.slice(0, 80); salvar(); }

export function vProspeccao() {
  const c = estado(), n = contagem(c.enviados), pend = c.fila.filter((x) => x.estado === "pendente" && !c.enviados[x.pk]).length;
  const contas = E.contas || [];
  const num = (k, rot, min, max) => `<label class="campo"><span>${rot}</span><input type="number" data-pr="${k}" min="${min}" max="${max}" value="${esc(c[k])}"></label>`;
  return `<div class="story-link-wrap" data-prospeccao>
    <section class="cartao">
      <span class="rotulo">PROSPECÇÃO · ENGAJAMENTO</span><h2>Quem curte e comenta recebe a sua DM</h2>
      <p class="ajuda">Cole o link de um post ou reel (seu ou de referência). O painel lista quem curtiu e comentou e manda uma DM personalizada, uma por vez, em ritmo humano, pela conta que está no cofre do Companion.</p>
      <div class="grade-criador-2">
        <label class="campo"><span>Conta que envia (cofre)</span><select data-pr="conta"><option value="">Escolha a conta</option>${contas.map((u) => `<option value="${esc(u)}" ${c.conta === u ? "selected" : ""}>@${esc(u)}</option>`).join("")}</select>
          ${E.contas === null ? '<small class="dica">Carregando o cofre.</small>' : contas.length ? "" : '<small class="dica">Nenhuma conta no cofre. Adicione em Cofre de contas e instale o Companion.</small>'}</label>
        <label class="campo"><span>Link do post ou reel</span><input data-pr="link" value="${esc(c.link)}" placeholder="https://www.instagram.com/reel/..."></label>
      </div>
      <div class="grade-criador-2">
        <label><input type="checkbox" data-pr="curtidas" ${c.curtidas ? "checked" : ""}> Quem curtiu</label>
        <label><input type="checkbox" data-pr="comentarios" ${c.comentarios ? "checked" : ""}> Quem comentou</label>
        ${num("limite", "Máximo de pessoas por busca", 1, 500)}
      </div>
      <button class="btn prim" data-pr-acao="buscar" ${E.buscando ? "disabled" : ""}>${E.buscando ? "Buscando." : "Buscar pessoas e montar a fila"}</button>
      ${E.erro ? `<p class="aviso-proxy" role="alert">${esc(E.erro)}</p>` : ""}${E.aviso ? `<p class="ajuda" role="status">${esc(E.aviso)}</p>` : ""}
    </section>
    <section class="cartao">
      <h2>Mensagem</h2>
      <label class="campo"><span>Texto da DM</span><textarea data-pr="mensagem" rows="4" maxlength="900">${esc(c.mensagem)}</textarea>
        <small class="dica">Use {nome} e {usuario}. Variações [oi|olá|e aí] são sorteadas: cada pessoa recebe um texto um pouco diferente.</small></label>
      <p class="ajuda" data-pr-previa>Prévia: <b>${esc(montarMensagem(c.mensagem, c.fila[0] || { nome: "Maria Silva", username: "maria" }))}</b></p>
      <h2>Ritmo humano</h2>
      <div class="grade-criador-2">
        ${num("atrasoMin", "Espera mínima entre DMs (s)", 20, 3600)}${num("atrasoMax", "Espera máxima (s)", 20, 7200)}
        ${num("porHora", "Máximo por hora", 1, 40)}${num("porDia", "Máximo por dia", 1, 200)}
        ${num("janelaIni", "Começa às (h)", 0, 23)}${num("janelaFim", "Para às (h)", 0, 23)}
        ${num("pausaACada", "Pausa longa a cada N DMs (0 = nunca)", 0, 50)}
      </div>
      <label class="campo"><span>Nunca enviar para (um @ por linha)</span><textarea data-pr="blacklist" rows="2">${esc(c.blacklist.join("\n"))}</textarea></label>
      <p class="ajuda">Comece devagar com conta aquecida (poucas DMs por dia e suba aos poucos). Se o Instagram recusar, a fila pausa sozinha.</p>
    </section>
    <section class="cartao" data-pr-status>${vStatus()}</section>
  </div>`;
}

function vStatus() {
  const c = estado(), n = contagem(c.enviados);
  const pend = c.fila.filter((x) => x.estado === "pendente" && !c.enviados[x.pk]).length;
  const feitos = c.fila.filter((x) => x.estado === "enviado").length, falhas = c.fila.filter((x) => x.estado === "falhou").length;
  return `<h2>Fila</h2>
    <p><b>${pend}</b> na fila · <b>${feitos}</b> enviadas · <b>${falhas}</b> com erro · hoje ${n.dia}/${c.porDia} · última hora ${n.hora}/${c.porHora}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      ${E.rodando ? '<button class="btn prim" data-pr-acao="pausar">Pausar envio</button>' : `<button class="btn prim" data-pr-acao="iniciar" ${pend && c.conta ? "" : "disabled"}>Iniciar envio</button>`}
      <button class="btn" data-pr-acao="limparFila">Limpar fila</button>
    </div>
    ${E.status ? `<p class="ajuda" role="status">${esc(E.status)}</p>` : ""}
    <ul class="sr-lista">${c.fila.slice(0, 40).map((x) => `<li class="sr-item"><div class="sr-id"><b>@${esc(x.username)}</b><small>${esc(x.origens.join(" + "))}${x.nota ? " · " + esc(x.nota) : ""}</small></div><span class="sr-chip ${x.estado === "enviado" ? "ok" : x.estado === "falhou" ? "ruim" : "espera"}">${esc(x.estado)}</span></li>`).join("") || '<li class="ajuda">Nenhuma pessoa na fila ainda.</li>'}</ul>
    ${c.log.length ? `<details><summary>Registro (${c.log.length})</summary><ul>${c.log.slice(0, 30).map((l) => `<li>${new Date(l.t).toLocaleTimeString("pt-BR")} — ${esc(l.texto)}</li>`).join("")}</ul></details>` : ""}`;
}
function pintarStatus() { const el = document.querySelector("[data-pr-status]"); if (el) el.innerHTML = vStatus(); }

async function buscar(render) {
  const c = estado();
  E.erro = ""; E.aviso = "";
  if (!c.conta) { E.erro = "Escolha a conta do cofre."; return render(); }
  if (!c.curtidas && !c.comentarios) { E.erro = "Marque curtidas e/ou comentários."; return render(); }
  E.buscando = true; render();
  try {
    const r = await pedirCompanion("ESTUDIO_PROSPECT_ALVOS", "ESTUDIO_PROSPECT_ALVOS_RESULT", { conta: c.conta, dados: { link: c.link, curtidas: c.curtidas, comentarios: c.comentarios, limite: c.limite } }, 90_000);
    if (!r?.ok) throw Error(r?.note || "Não foi possível ler esse post.");
    const add = juntarAlvos(c, r.alvos || []);
    E.aviso = `${r.alvos.length} pessoa(s) encontradas, ${add} nova(s) na fila.${r.avisos?.length ? " " + r.avisos.join(" ") : ""}`;
    anotar(E.aviso);
  } catch (e) { E.erro = e.message; }
  E.buscando = false; salvar(); render();
}

function agendar(render) {
  clearTimeout(E.timer);
  if (!E.rodando) return;
  const c = estado(), d = decidir(c);
  if (d.acao === "esperar") {
    if (d.fim) { E.rodando = false; E.status = "Fila concluída."; anotar("Fila concluída."); pintarStatus(); return; }
    E.status = d.motivo + " Tentando de novo em 1 minuto."; pintarStatus();
    E.timer = setTimeout(() => agendar(render), 60_000); return;
  }
  enviarUm(d.alvo, render);
}

async function enviarUm(alvo, render) {
  const c = estado(), seq = ++E.seq, texto = montarMensagem(c.mensagem, alvo);
  E.status = `Enviando para @${alvo.username}.`; pintarStatus();
  let r;
  try { r = await pedirCompanion("ESTUDIO_PROSPECT_ENVIAR", "ESTUDIO_PROSPECT_ENVIAR_RESULT", { conta: c.conta, dados: { pk: alvo.pk, texto } }, 40_000); }
  catch (e) { r = { ok: false, note: e.message }; }
  if (r?.ok) { alvo.estado = "enviado"; alvo.nota = ""; c.enviados[alvo.pk] = Date.now(); anotar(`DM enviada para @${alvo.username}.`, "ok"); }
  else {
    alvo.estado = "falhou"; alvo.nota = (r?.note || "Falhou").slice(0, 120); anotar(`@${alvo.username}: ${alvo.nota}`, "erro");
    if (r?.bloqueio) { E.rodando = false; E.status = "O Instagram pediu para esperar. Envio pausado: retome mais tarde e com limites menores."; anotar(E.status, "erro"); salvar(); pintarStatus(); return; }
  }
  salvar(); pintarStatus();
  if (!E.rodando || seq !== E.seq) return; // pausado durante o envio: o resultado já foi gravado
  const feitos = Object.keys(c.enviados).length, espera = atraso(c, Math.random, feitos);
  E.proxEm = Date.now() + espera; E.status = `Próxima DM em ${Math.round(espera / 1000)} s.`; pintarStatus();
  E.timer = setTimeout(() => agendar(render), espera);
}

export function montarProspeccao(S, aviso, render) {
  const c = estado(), raiz = document.querySelector("[data-prospeccao]");
  if (E.contas === null && !E.carregandoContas) {
    E.carregandoContas = true;
    pedirCompanion("ESTUDIO_STORY_COFRE_LISTAR", "ESTUDIO_STORY_COFRE_RESULT", {}, 6000)
      .then((r) => { E.contas = (r?.contas || []).map((x) => x.usuario).filter(Boolean); if (!c.conta && E.contas.length === 1) c.conta = E.contas[0]; })
      .catch(() => { E.contas = []; })
      .finally(() => { E.carregandoContas = false; render(); });
  }
  if (!raiz || raiz.dataset.pronto) return;
  raiz.dataset.pronto = "1";
  raiz.addEventListener("input", (ev) => {
    const k = ev.target.dataset?.pr; if (!k) return;
    const t = ev.target;
    if (k === "blacklist") c.blacklist = t.value.split(/\s+/).map(limpa).filter(Boolean);
    else if (t.type === "checkbox") c[k] = t.checked;
    else if (t.type === "number") c[k] = Number(t.value);
    else c[k] = t.value.trim ? (k === "mensagem" ? t.value : t.value.trim()) : t.value;
    if (k === "mensagem") { const p = raiz.querySelector("[data-pr-previa] b"); if (p) p.textContent = montarMensagem(c.mensagem, c.fila[0] || { nome: "Maria Silva", username: "maria" }); }
    salvar();
  });
  raiz.addEventListener("change", (ev) => { if (ev.target.dataset?.pr === "conta") { c.conta = ev.target.value; salvar(); pintarStatus(); } });
  raiz.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-pr-acao]"); if (!b) return;
    const a = b.dataset.prAcao;
    if (a === "buscar") buscar(render);
    if (a === "iniciar") { if (c.atrasoMax < c.atrasoMin) c.atrasoMax = c.atrasoMin; E.rodando = true; E.status = "Iniciando."; anotar("Envio iniciado."); salvar(); pintarStatus(); agendar(render); }
    if (a === "pausar") { E.rodando = false; E.seq++; clearTimeout(E.timer); E.status = "Envio pausado."; anotar("Envio pausado."); pintarStatus(); }
    if (a === "limparFila") { c.fila = []; E.status = ""; salvar(); pintarStatus(); }
  });
}
