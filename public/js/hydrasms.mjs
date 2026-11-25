// Hydra SMS: compra números SMS e e-mails temporários pela API do SMSBear. Só administrador. O token fica no servidor.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brl = (c) => (Number(c || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const CHAVE = "hydrasms-pedidos-v1";
const FINAIS = { sms: ["sms_received", "refund", "canceled", "failed"], email: ["received", "refund", "canceled"] };
const ROTULO = { awaiting_sms: "Aguardando SMS", sms_received: "SMS recebido", waiting: "Aguardando e-mail", received: "Mensagem recebida", refund: "Expirou · saldo devolvido", canceled: "Cancelado · saldo devolvido", failed: "Falhou · saldo devolvido" };
const SERVICOS = ["whatsapp", "telegram", "instagram", "tiktok", "facebook", "google", "discord"], PAISES = ["brazil", "usa", "portugal"];

const H = { estado: null, saldo: null, aba: "sms", precos: null, erro: "", aviso: "", carregando: "", confirmar: "", pedidos: lerPedidos(), timer: null, instalado: false, api: null };
function lerPedidos() { try { const a = JSON.parse(localStorage.getItem(CHAVE) || "[]"); return Array.isArray(a) ? a.filter((p) => p && typeof p.id === "string").slice(0, 30) : []; } catch { return []; } }
function salvarPedidos() { try { localStorage.setItem(CHAVE, JSON.stringify(H.pedidos.slice(0, 30))); } catch {} }
const final = (p) => (FINAIS[p.tipo] || []).includes(p.status);

function cartaoPedido(p) {
  const fim = final(p), ok = p.tipo === "sms" ? p.status === "sms_received" : p.status === "received";
  const principal = p.tipo === "sms" ? p.numero : p.email, ultimo = p.codigos?.[p.codigos.length - 1];
  const codigo = p.tipo === "sms" ? ultimo?.codigo : p.codigo, texto = p.tipo === "sms" ? ultimo?.texto : p.mensagem;
  return `<article class="hs-pedido ${ok ? "ok" : fim ? "fim" : "espera"}" data-hs-id="${esc(p.id)}">
    <header><span class="hs-tipo">${p.tipo === "sms" ? "SMS" : "E-MAIL"}</span><b>${esc(p.tipo === "sms" ? `${p.service || ""} · ${p.country || ""}` : `${p.site || ""} · ${p.domain || ""}`)}</b><small>${esc(ROTULO[p.status] || p.status || "")} · ${brl(p.centavos)}</small></header>
    <div class="hs-linha"><code>${esc(principal || "—")}</code><button type="button" class="btn sm" data-hs="copiar" data-valor="${esc(principal || "")}">Copiar</button></div>
    ${codigo ? `<div class="hs-codigo"><span>Código</span><strong>${esc(codigo)}</strong><button type="button" class="btn sm prim" data-hs="copiar" data-valor="${esc(codigo)}">Copiar código</button></div>${texto ? `<p class="hs-texto">${esc(texto)}</p>` : ""}` : !fim ? `<p class="hs-espera"><i></i>Aguardando o código… atualiza sozinho a cada 6 segundos.</p>` : ""}
    <footer>${!fim ? `<button type="button" class="btn sm perigo" data-hs="cancelar" data-id="${esc(p.id)}">${H.confirmar === "c" + p.id ? "Confirmar cancelamento" : "Cancelar e recuperar saldo"}</button>` : ""}${p.tipo === "email" && p.status === "received" ? `<button type="button" class="btn sm" data-hs="reutilizar" data-id="${esc(p.id)}">${H.confirmar === "r" + p.id ? "Confirmar nova cobrança" : "Receber outra mensagem"}</button>` : ""}<button type="button" class="btn sm" data-hs="esquecer" data-id="${esc(p.id)}">Remover da lista</button></footer>
  </article>`;
}

function tabelaPrecos() {
  const pr = H.precos; if (!pr) return "";
  if (!pr.linhas.length) return `<p class="ajuda">Nenhum resultado para essa busca.</p>`;
  return `<div class="hs-precos">${pr.linhas.map((l, i) => {
    const pendente = H.confirmar === "b" + i, sem = !l.estoque;
    const nome = pr.tipo === "sms" ? `${l.service} · ${l.country}` : `${l.site} · ${l.domain}`;
    return `<div class="hs-preco ${sem ? "sem" : ""}"><span><b>${esc(nome)}</b><small>${sem ? "Sem estoque" : l.estoque + " em estoque"}</small></span><strong>${brl(l.centavos)}</strong><button type="button" class="btn sm ${pendente ? "perigo" : "prim"}" data-hs="comprar" data-i="${i}" ${sem ? "disabled" : ""}>${pendente ? `Confirmar ${brl(l.centavos)}` : "Comprar"}</button></div>`;
  }).join("")}</div>`;
}

function corpo() {
  if (H.estado && H.estado.configurado === false) return `<section class="cartao secao hs-vazio"><h2>Falta conectar o token</h2><p>Crie o token em <b>smsbear.net → Configurações → API</b> (precisa do 2FA) e salve-o na Vercel como variável <code>SMSBEAR_API_TOKEN</code>. Depois publique de novo. O token nunca fica no navegador nem no código.</p></section>`;
  const ativos = H.pedidos.filter((p) => !final(p)), concluidos = H.pedidos.filter(final), sms = H.aba === "sms";
  return `<div class="hs-topo">${H.saldo == null ? "<div class=\"hs-saldo\"><span>Compre números e e-mails para verificação</span></div>" : `<div class="hs-saldo"><span>Saldo no SMSBear</span><strong>${brl(H.saldo)}</strong></div>`}<button type="button" class="btn sm" data-hs="atualizar">${H.carregando === "saldo" ? "Atualizando…" : "Atualizar"}</button></div>
  ${H.erro ? `<p class="hs-erro" role="alert">${esc(H.erro)}</p>` : ""}${H.aviso ? `<p class="hs-ok" role="status">${esc(H.aviso)}</p>` : ""}
  <div class="hs-abas" role="tablist"><button type="button" role="tab" class="${sms ? "on" : ""}" data-hs="aba" data-aba="sms" aria-selected="${sms}">Números SMS</button><button type="button" role="tab" class="${!sms ? "on" : ""}" data-hs="aba" data-aba="email" aria-selected="${!sms}">E-mails temporários</button></div>
  <section class="cartao secao hs-busca">${sms ? `
    <h2>Comprar número</h2><p class="ajuda">Informe o serviço e o país, veja os preços e compre. Se o código não chegar, o saldo volta.</p>
    <div class="hs-campos"><label class="bio-campo">Serviço<input id="hsServico" list="hsServicos" value="whatsapp" maxlength="40" autocomplete="off"></label><label class="bio-campo">País<input id="hsPais" list="hsPaises" value="brazil" maxlength="40" autocomplete="off"></label><label class="bio-campo">Preço máximo (R$)<input id="hsMax" inputmode="decimal" placeholder="opcional, ex.: 2,50"></label></div>
    <datalist id="hsServicos">${SERVICOS.map((s) => `<option value="${s}">`).join("")}</datalist><datalist id="hsPaises">${PAISES.map((s) => `<option value="${s}">`).join("")}</datalist>
    <div class="acoes"><button type="button" class="btn prim" data-hs="precos">${H.carregando === "precos" ? "Buscando…" : "Ver preços"}</button></div>` : `
    <h2>Comprar e-mail temporário</h2><p class="ajuda">Para receber o código de verificação de um site. Escolha o domínio pelo preço.</p>
    <div class="hs-campos"><label class="bio-campo">Site<input id="hsSite" value="instagram.com" maxlength="120" autocomplete="off"></label><label class="bio-campo">Domínio (opcional)<input id="hsDominio" placeholder="gmail.com" maxlength="60" autocomplete="off"></label><label class="bio-campo">Preço máximo (R$)<input id="hsMax" inputmode="decimal" placeholder="opcional, ex.: 2,50"></label></div>
    <div class="acoes"><button type="button" class="btn prim" data-hs="precos">${H.carregando === "precos" ? "Buscando…" : "Ver domínios e preços"}</button></div>`}
    ${tabelaPrecos()}
  </section>
  <section class="cartao secao hs-pedidos"><h2>Pedidos em andamento</h2>${ativos.length ? ativos.map(cartaoPedido).join("") : `<p class="ajuda">Nada aguardando. Os pedidos novos aparecem aqui e o código chega sozinho.</p>`}</section>
  ${concluidos.length ? `<section class="cartao secao hs-pedidos"><h2>Concluídos</h2>${concluidos.map(cartaoPedido).join("")}</section>` : ""}`;
}

export function vHydraSms() {
  return `<div class="hs-wrap"><div class="sem-topo"><span class="rotulo">HYDRA SMS</span><h1>Números e e-mails para verificação</h1></div><div id="hsRaiz">${corpo()}</div></div>`;
}
function desenhar() { const el = document.getElementById("hsRaiz"); if (el) el.innerHTML = corpo(); }
function msg(erro, aviso = "") { H.erro = erro || ""; H.aviso = aviso; desenhar(); }
const maxReais = () => { const t = String(document.getElementById("hsMax")?.value || "").trim().replace(",", "."); if (!t) return undefined; const n = Number(t); return Number.isFinite(n) && n > 0 ? n : NaN; };

async function carregarSaldo() { H.carregando = "saldo"; desenhar(); try { H.saldo = (await H.api("hydrasms/saldo")).centavos; H.erro = ""; } catch (e) { H.erro = e.message; } H.carregando = ""; desenhar(); }
async function atualizarPedidos() {
  const abertos = H.pedidos.filter((p) => !final(p)); if (!abertos.length) return;
  for (const p of abertos) {
    try { const novo = await H.api(`hydrasms/${p.tipo}/pedido/${encodeURIComponent(p.id)}`); Object.assign(p, novo, { id: p.id }); } catch (e) { if (/não encontrado/i.test(e.message)) p.status = "failed"; }
  }
  const novos = H.pedidos.filter((p) => (p.status === "sms_received" || p.status === "received") && !p.avisado);
  for (const p of novos) { p.avisado = true; window.foxSom?.("success"); }
  salvarPedidos(); desenhar(); if (novos.length) carregarSaldo();
}
function agendarPolling() { clearInterval(H.timer); H.timer = setInterval(() => { if (!document.getElementById("hsRaiz")) { clearInterval(H.timer); H.timer = null; return; } if (!document.hidden) atualizarPedidos(); }, 6000); }

async function acao(el) {
  const a = el.dataset.hs;
  if (a === "aba") { H.aba = el.dataset.aba; H.precos = null; H.confirmar = ""; H.erro = ""; H.aviso = ""; return desenhar(); }
  if (a === "atualizar") { await carregarSaldo(); return atualizarPedidos(); }
  if (a === "copiar") { try { await navigator.clipboard.writeText(el.dataset.valor || ""); msg("", "Copiado."); setTimeout(() => { if (H.aviso === "Copiado.") msg(""); }, 1500); } catch { msg("Não consegui copiar. Selecione e copie manualmente."); } return; }
  if (a === "esquecer") { H.pedidos = H.pedidos.filter((p) => p.id !== el.dataset.id); salvarPedidos(); return desenhar(); }
  if (a === "precos") {
    H.erro = ""; H.aviso = ""; H.confirmar = "";
    const sms = H.aba === "sms", v = (id) => encodeURIComponent((document.getElementById(id)?.value || "").trim());
    const consulta = sms ? `service=${v("hsServico")}&country=${v("hsPais")}` : `site=${v("hsSite")}&domain=${v("hsDominio")}`;
    H.carregando = "precos"; desenhar();
    try { const r = await H.api(`hydrasms/${H.aba}/precos?${consulta}`); H.precos = { tipo: H.aba, linhas: [...r.precos].sort((x, y) => x.centavos - y.centavos) }; } catch (e) { H.precos = null; H.erro = e.message; }
    H.carregando = ""; return desenhar();
  }
  if (a === "comprar") {
    const i = Number(el.dataset.i), l = H.precos?.linhas?.[i]; if (!l) return;
    if (H.confirmar !== "b" + i) { H.confirmar = "b" + i; setTimeout(() => { if (H.confirmar === "b" + i) { H.confirmar = ""; desenhar(); } }, 6000); return desenhar(); }
    H.confirmar = ""; const max = maxReais(); if (Number.isNaN(max)) return msg("Preço máximo inválido.");
    H.erro = "";
    try {
      const corpoCompra = H.precos.tipo === "sms" ? { service: l.service, country: l.country } : { site: l.site, domain: l.domain }; if (max) corpoCompra.maxPrice = max;
      const novo = await H.api(`hydrasms/${H.precos.tipo}/comprar`, { metodo: "POST", corpo: corpoCompra });
      H.pedidos.unshift({ ...novo, codigos: [], criadoEm: new Date().toISOString() }); salvarPedidos();
      msg("", H.precos.tipo === "sms" ? "Número comprado. Use no site e aguarde o código aqui." : "E-mail comprado. Use no site e aguarde o código aqui."); carregarSaldo(); atualizarPedidos();
    } catch (e) { msg(e.message); }
    return;
  }
  if (a === "cancelar" || a === "reutilizar") {
    const chave = (a === "cancelar" ? "c" : "r") + el.dataset.id;
    if (H.confirmar !== chave) { H.confirmar = chave; setTimeout(() => { if (H.confirmar === chave) { H.confirmar = ""; desenhar(); } }, 6000); return desenhar(); }
    H.confirmar = ""; const p = H.pedidos.find((x) => x.id === el.dataset.id); if (!p) return;
    try {
      if (a === "cancelar") { await H.api(`hydrasms/${p.tipo}/cancelar/${encodeURIComponent(p.id)}`, { metodo: "POST" }); p.status = "canceled"; msg("", "Cancelado. O saldo volta para a sua conta no SMSBear."); }
      else { const novo = await H.api(`hydrasms/email/reutilizar/${encodeURIComponent(p.id)}`, { metodo: "POST" }); H.pedidos.unshift({ ...novo }); msg("", "Pedido de nova mensagem criado."); }
      salvarPedidos(); carregarSaldo();
    } catch (e) { msg(e.message); }
  }
}

export function montarHydraSms(S, aviso, api) {
  H.api = api;
  if (!H.instalado) {
    H.instalado = true;
    document.addEventListener("click", (ev) => { const el = ev.target.closest("[data-hs]"); if (!el || !document.getElementById("hsRaiz")) return; acao(el).catch((e) => msg(e.message)); });
  }
  if (H.estado === null) {
    H.estado = {};
    api("hydrasms/estado").then(async (r) => { H.estado = r; desenhar(); if (r.configurado) { await carregarSaldo(); atualizarPedidos(); } }).catch((e) => { H.estado = { configurado: true }; msg(e.message); });
  } else if (H.estado.configurado) { carregarSaldo(); atualizarPedidos(); }
  agendarPolling();
}
