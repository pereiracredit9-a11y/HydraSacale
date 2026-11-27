// Hydra SMS: compra números SMS e e-mails temporários pela API do SMSBear. O token fica só no servidor.
// O catálogo é montado a partir da própria API: país -> todos os serviços com preço e estoque; serviço -> todos os países.
import { vCarteira } from "./hydra-carteira-view.mjs";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brl = (c) => (Number(c || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const FINAIS = { sms: ["sms_received", "refund", "canceled", "failed", "recusado"], email: ["received", "refund", "canceled", "failed", "recusado"] };
const ROTULO = { comprando: "Confirmando a compra…", recusado: "Não concluído · saldo devolvido", awaiting_sms: "Aguardando SMS", sms_received: "SMS recebido", waiting: "Aguardando e-mail", received: "Mensagem recebida", refund: "Expirou · saldo devolvido", canceled: "Cancelado · saldo devolvido", failed: "Falhou · saldo devolvido" };
const NOMES = { whatsapp: "WhatsApp", instagram: "Instagram", telegram: "Telegram", facebook: "Facebook", tiktok: "TikTok", google: "Google / Gmail", gmail: "Gmail", twitter: "X (Twitter)", x: "X (Twitter)", discord: "Discord", kwai: "Kwai", uber: "Uber", ifood: "iFood", amazon: "Amazon", paypal: "PayPal", netflix: "Netflix", microsoft: "Microsoft", linkedin: "LinkedIn", snapchat: "Snapchat", tinder: "Tinder", openai: "OpenAI", viber: "Viber", line: "Line", wechat: "WeChat" };
const FIXOS = ["instagram", "whatsapp", "telegram", "google", "gmail", "facebook", "tiktok", "twitter", "x", "discord", "kwai", "microsoft", "openai"];
const PAISES_NOME = { brazil: "Brasil", usa: "Estados Unidos", portugal: "Portugal", argentina: "Argentina", chile: "Chile", colombia: "Colômbia", mexico: "México", peru: "Peru", spain: "Espanha", england: "Reino Unido", uk: "Reino Unido", germany: "Alemanha", france: "França", italy: "Itália", canada: "Canadá", india: "Índia", indonesia: "Indonésia", russia: "Rússia", ukraine: "Ucrânia", philippines: "Filipinas", vietnam: "Vietnã" };
const SITES = ["instagram.com", "facebook.com", "tiktok.com", "x.com", "telegram.org", "google.com", "discord.com", "kwai.com"];
const bonito = (s) => String(s || "").replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const nomeServico = (s) => NOMES[String(s).toLowerCase()] || bonito(s);
const nomePais = (p) => PAISES_NOME[String(p).toLowerCase()] || bonito(p);
const MAIS_USADOS = ["instagram", "whatsapp", "telegram", "google", "gmail", "facebook", "tiktok"];
const CORES = { instagram: "linear-gradient(45deg,#f9ce34,#ee2a7b 55%,#6228d7)", whatsapp: "#25d366", telegram: "#2aabee", facebook: "#1877f2", tiktok: "linear-gradient(135deg,#25f4ee,#111 45%,#fe2c55)", google: "conic-gradient(#ea4335 0 25%,#fbbc05 0 50%,#34a853 0 75%,#4285f4 0)", gmail: "#ea4335", twitter: "#111", x: "#111", discord: "#5865f2", microsoft: "#00a4ef", openai: "#10a37f", kwai: "#ff5000" };
const corDe = (s) => { const k = String(s).toLowerCase(); if (CORES[k]) return CORES[k]; let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h} 55% 45%)`; };
const CAIXA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m21 8-9-5-9 5v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>';
const CORACAO = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.600-7 10-7 10z"/></svg>';
const FAVS = "hydrasms-fav-v1";
const lerFavs = () => { try { const a = JSON.parse(localStorage.getItem(FAVS) || "[]"); return Array.isArray(a) ? a.filter((x) => typeof x === "string").slice(0, 50) : []; } catch { return []; } };
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const H = { favs: lerFavs(), estado: null, saldo: null, aba: "sms", pais: "brazil", paises: null, catalogo: null, busca: "", visiveis: [], precos: null, siteSel: "", erro: "", aviso: "", carregando: "", confirmar: "", pedidos: [], admin: false, carteira: null, recarga: null, recebedor: "", integracoes: [], timer: null, instalado: false, api: null };
const final = (p) => (FINAIS[p.tipo] || []).includes(p.status);

function cartaoPedido(p) {
  const fim = final(p), ok = p.tipo === "sms" ? p.status === "sms_received" : p.status === "received";
  const principal = p.tipo === "sms" ? p.numero : p.email, ultimo = p.codigos?.[p.codigos.length - 1];
  const codigo = p.tipo === "sms" ? ultimo?.codigo : p.codigo, texto = p.tipo === "sms" ? ultimo?.texto : p.mensagem;
  return `<article class="hs-pedido ${ok ? "ok" : fim ? "fim" : "espera"}" data-hs-id="${esc(p.id)}">
    <header><span class="hs-tipo">${p.tipo === "sms" ? "SMS" : "E-MAIL"}</span><b>${esc(p.tipo === "sms" ? `${nomeServico(p.service)} · ${nomePais(p.country)}` : `${p.site || ""} · ${p.domain || ""}`)}</b><small>${esc(ROTULO[p.status] || p.status || "")} · ${brl(H.admin ? p.custo : p.preco)}</small></header>
    <div class="hs-linha"><code>${esc(principal || "—")}</code><button type="button" class="btn sm" data-hs="copiar" data-valor="${esc(principal || "")}">Copiar</button></div>
    ${codigo ? `<div class="hs-codigo"><span>Código</span><strong>${esc(codigo)}</strong><button type="button" class="btn sm prim" data-hs="copiar" data-valor="${esc(codigo)}">Copiar código</button></div>${texto ? `<p class="hs-texto">${esc(texto)}</p>` : ""}` : !fim ? `<p class="hs-espera"><i></i>Aguardando o código… atualiza sozinho a cada 6 segundos.</p>` : ""}
    <footer>${!fim ? `<button type="button" class="btn sm perigo" data-hs="cancelar" data-id="${esc(p.id)}">${H.confirmar === "c" + p.id ? "Confirmar cancelamento" : "Cancelar e recuperar saldo"}</button>` : ""}${p.tipo === "email" && p.status === "received" ? `<button type="button" class="btn sm" data-hs="reutilizar" data-id="${esc(p.id)}">${H.confirmar === "r" + p.id ? "Confirmar nova cobrança" : "Receber outra mensagem"}</button>` : ""}</footer>
  </article>`;
}

function listaServicos() {
  if (H.carregando === "catalogo" && !H.catalogo) return `<p class="ajuda hs-carregando">Carregando os serviços de ${esc(nomePais(H.pais))}…</p>`;
  if (!H.catalogo) return "";
  const q = norm(H.busca.trim()), pos = (s) => { const f = H.favs.includes(String(s).toLowerCase()) ? -1000 : 0, i = FIXOS.indexOf(String(s).toLowerCase()); return f + (i < 0 ? 999 : i); };
  H.visiveis = H.catalogo.filter((l) => !q || norm(nomeServico(l.service)).includes(q) || norm(l.service).includes(q)).sort((a, b) => pos(a.service) - pos(b.service) || nomeServico(a.service).localeCompare(nomeServico(b.service)));
  if (!H.visiveis.length) return `<p class="ajuda">${H.catalogo.length ? "Nenhum serviço com esse nome neste país." : "Nenhum serviço disponível neste país agora."}</p>`;
  return `<p class="hs-contagem">${H.visiveis.length} serviço(s) em ${esc(nomePais(H.pais))}</p><div class="hs-servicos">${H.visiveis.map((l, i) => {
    const pendente = H.confirmar === "s" + i, sem = !l.estoque, k = String(l.service).toLowerCase(), fav = H.favs.includes(k), popular = MAIS_USADOS.includes(k);
    return `<div class="hs-servico ${sem ? "sem" : ""}">${popular ? `<span class="hs-selo">MAIS USADO</span>` : ""}<div class="hs-cab"><span class="hs-icone" style="background:${corDe(k)}" aria-hidden="true">${esc(nomeServico(l.service).charAt(0))}</span><span class="hs-info"><b>${esc(nomeServico(l.service))}</b><strong>${brl(l.centavos)}</strong></span><button type="button" class="hs-fav ${fav ? "on" : ""}" data-hs="fav" data-servico="${esc(k)}" aria-pressed="${fav}" aria-label="${fav ? "Tirar dos favoritos" : "Favoritar"} ${esc(nomeServico(l.service))}">${CORACAO}</button></div><div class="hs-rodape"><span class="hs-disp">${CAIXA}${sem ? "Sem estoque" : `<b>${l.estoque}</b> disponíveis`}</span><button type="button" class="btn sm ${pendente ? "perigo" : "prim"}" data-hs="comprar" data-origem="sms" data-i="${i}" ${sem ? "disabled" : ""}>${pendente ? `Confirmar ${brl(l.centavos)}` : "Comprar"}</button></div></div>`;
  }).join("")}</div>`;
}

function listaEmail() {
  if (H.carregando === "precos") return `<p class="ajuda hs-carregando">Buscando domínios…</p>`;
  const pr = H.precos; if (!pr) return "";
  if (!pr.linhas.length) return `<p class="ajuda">Nenhum domínio disponível para esse site agora.</p>`;
  return `<p class="hs-contagem">${pr.linhas.length} domínio(s) para ${esc(H.siteSel)}</p><div class="hs-servicos">${pr.linhas.map((l, i) => {
    const pendente = H.confirmar === "e" + i, sem = !l.estoque;
    return `<div class="hs-servico ${sem ? "sem" : ""}"><span class="hs-letra" aria-hidden="true">@</span><span class="hs-info"><b>${esc(l.domain)}</b><small>${sem ? "Sem estoque" : l.estoque + " disponíveis"}</small></span><strong>${brl(l.centavos)}</strong><button type="button" class="btn sm ${pendente ? "perigo" : "prim"}" data-hs="comprar" data-origem="email" data-i="${i}" ${sem ? "disabled" : ""}>${pendente ? `Confirmar ${brl(l.centavos)}` : "Comprar"}</button></div>`;
  }).join("")}</div>`;
}

function seletorPais() {
  const lista = H.paises?.length ? H.paises : ["brazil", "usa", "portugal"];
  const ops = lista.includes(H.pais) ? lista : [H.pais, ...lista];
  return `<select id="hsPaisSel" data-hs-change="pais">${ops.map((p) => `<option value="${esc(p)}" ${p === H.pais ? "selected" : ""}>${esc(nomePais(p))}</option>`).join("")}</select>`;
}

function corpo() {
  if (H.estado && H.estado.configurado === false) return `<section class="cartao secao hs-vazio"><h2>Falta conectar o token</h2><p>Crie o token em <b>smsbear.net → Configurações → API</b> (precisa do 2FA) e salve-o na Vercel como variável <code>SMSBEAR_API_TOKEN</code>. Depois publique de novo. O token nunca fica no navegador nem no código.</p></section>`;
  const ativos = H.pedidos.filter((p) => !final(p)), concluidos = H.pedidos.filter(final), sms = H.aba === "sms";
  return `<div class="hs-topo">${H.admin && H.saldo != null ? `<div class="hs-saldo"><span>Saldo no SMSBear</span><strong>${brl(H.saldo)}</strong></div>` : `<div class="hs-saldo"><span>Compre números e e-mails para verificação de contas</span></div>`}<button type="button" class="btn sm" data-hs="atualizar">${H.carregando === "saldo" ? "Atualizando…" : "Atualizar"}</button></div>
  ${H.erro ? `<p class="hs-erro" role="alert">${esc(H.erro)}</p>` : ""}${H.aviso ? `<p class="hs-ok" role="status">${esc(H.aviso)}</p>` : ""}
  ${vCarteira({ saldo: H.carteira?.saldo, recarga: H.recarga, admin: H.admin, integracoes: H.integracoes, recebedor: H.recebedor }, esc)}
  <div class="hs-abas" role="tablist"><button type="button" role="tab" class="${sms ? "on" : ""}" data-hs="aba" data-aba="sms" aria-selected="${sms}">Números SMS</button><button type="button" role="tab" class="${!sms ? "on" : ""}" data-hs="aba" data-aba="email" aria-selected="${!sms}">E-mails temporários</button></div>
  <section class="cartao secao hs-busca">${sms ? `
    <h2>Comprar número SMS</h2><p class="ajuda">Escolha o país e o serviço (Instagram, WhatsApp, Telegram, Gmail e outros). O código chega aqui; se não chegar, o valor volta.</p>
    <div class="hs-campos"><label class="hs-campo">País${seletorPais()}</label><label class="hs-campo">Buscar serviço<input id="hsBusca" data-hs-input="busca" placeholder="instagram, whatsapp, gmail…" autocomplete="off" value="${esc(H.busca)}"></label><label class="hs-campo">Preço máximo (R$)<input id="hsMax" inputmode="decimal" placeholder="opcional, ex.: 2,50"></label></div>
    <div id="hsLista">${listaServicos()}</div>` : `
    <h2>Comprar e-mail temporário</h2><p class="ajuda">Para receber o código de verificação de um site. Toque num site ou digite outro.</p>
    <div class="hs-chips">${SITES.map((s) => `<button type="button" class="hs-chip ${H.siteSel === s ? "on" : ""}" data-hs="site" data-site="${s}">${s}</button>`).join("")}</div>
    <div class="hs-campos"><label class="hs-campo">Outro site<input id="hsSite" placeholder="exemplo.com" maxlength="120" autocomplete="off" value="${esc(SITES.includes(H.siteSel) ? "" : H.siteSel)}"></label><label class="hs-campo">Preço máximo (R$)<input id="hsMax" inputmode="decimal" placeholder="opcional, ex.: 2,50"></label><div class="hs-campo hs-btn"><button type="button" class="btn prim" data-hs="site-outro">Ver domínios</button></div></div>
    <div id="hsLista">${listaEmail()}</div>`}
  </section>
  <section class="cartao secao hs-pedidos"><h2>Pedidos em andamento</h2>${ativos.length ? ativos.map(cartaoPedido).join("") : `<p class="ajuda">Nada aguardando. Os pedidos novos aparecem aqui e o código chega sozinho.</p>`}</section>
  ${concluidos.length ? `<section class="cartao secao hs-pedidos"><h2>Concluídos</h2>${concluidos.map(cartaoPedido).join("")}</section>` : ""}`;
}

export function vHydraSms() {
  return `<div class="hs-wrap"><div class="sem-topo"><span class="rotulo">HYDRA SMS</span><h1>Números e e-mails para verificação</h1></div><div id="hsRaiz">${corpo()}</div></div>`;
}
function desenhar() {
  const el = document.getElementById("hsRaiz"); if (!el) return;
  // Mantém o foco e o cursor do campo em que a pessoa está digitando, mesmo quando a tela se atualiza sozinha.
  const a = document.activeElement, id = a && el.contains(a) ? a.id : "", ini = id ? a.selectionStart : null, fim = id ? a.selectionEnd : null, max = document.getElementById("hsMax")?.value, valor = document.getElementById("hsValor")?.value;
  el.innerHTML = corpo();
  if (max) { const m = document.getElementById("hsMax"); if (m) m.value = max; }
  if (valor) { const v = document.getElementById("hsValor"); if (v) v.value = valor; }
  if (id) { const n = document.getElementById(id); if (n) { n.focus(); try { if (ini != null) n.setSelectionRange(ini, fim); } catch {} } }
}
function msg(erro, aviso = "") { H.erro = erro || ""; H.aviso = aviso; desenhar(); }
const maxReais = () => { const t = String(document.getElementById("hsMax")?.value || "").trim().replace(",", "."); if (!t) return undefined; const n = Number(t); return Number.isFinite(n) && n > 0 ? n : NaN; };

async function carregarSaldo() { H.carregando = "saldo"; desenhar(); try { const r = await H.api("hydrasms/saldo"); H.saldo = r.centavos; H.erro = ""; } catch (e) { H.erro = e.message; } H.carregando = ""; desenhar(); }
function qrDe(codigo) {
  try { const q = window.qrcode(0, "M"); q.addData(codigo); q.make(); return q.createDataURL(4, 8); } catch { return ""; }
}
function carregarQr() {
  if (window.qrcode || document.getElementById("hsQrLib")) return;
  const s = document.createElement("script"); s.id = "hsQrLib"; s.src = "/vendor/qrcode-generator-1.4.4.js"; s.onload = () => { if (H.recarga) { H.recarga.qr = qrDe(H.recarga.codigo); desenhar(); } }; document.head.append(s);
}
function mostrarRecarga(r) { H.recarga = r ? { ...r, qr: qrDe(r.codigo) } : null; if (r) carregarQr(); }
async function carregarCarteira() {
  const r = await H.api("hydrasms/carteira"); H.carteira = r; H.recebedor = r.recebedor || "";
  if (H.admin) { try { H.integracoes = (await H.api("pagamentos")).integracoes || []; } catch { H.integracoes = []; } }
  else if (!H.recarga && r.recargas?.[0]) mostrarRecarga(r.recargas[0]);
}
async function carregarPedidos() { const r = await H.api("hydrasms/pedidos"); H.pedidos = r.pedidos || []; }
async function conferirRecarga() {
  if (!H.recarga) return;
  const r = await H.api(`hydrasms/carteira/recarga/${encodeURIComponent(H.recarga.id)}`);
  if (r.status === "paga") { H.recarga = null; if (H.carteira) H.carteira.saldo = r.saldo; window.foxSom?.("success"); msg("", "Pagamento confirmado. Saldo adicionado."); }
}
async function carregarPaises() {
  if (H.paises) return;
  try { const r = await H.api("hydrasms/sms/precos?service=whatsapp"); const set = [...new Set(r.precos.map((p) => p.country))].sort((a, b) => nomePais(a).localeCompare(nomePais(b))); H.paises = ["brazil", ...set.filter((p) => p !== "brazil")]; } catch { H.paises = ["brazil", "usa", "portugal"]; }
  desenhar();
}
async function carregarCatalogo() {
  H.erro = ""; H.confirmar = ""; H.carregando = "catalogo"; H.catalogo = null; desenhar();
  try { const r = await H.api(`hydrasms/sms/precos?country=${encodeURIComponent(H.pais)}`); H.catalogo = r.precos; } catch (e) { H.catalogo = []; H.erro = e.message; }
  H.carregando = ""; desenhar();
}
async function carregarDominios(site) {
  site = String(site || "").trim(); if (!site) return msg("Informe o site.");
  H.siteSel = site; H.erro = ""; H.aviso = ""; H.confirmar = ""; H.carregando = "precos"; desenhar();
  try { const r = await H.api(`hydrasms/email/precos?site=${encodeURIComponent(site)}`); H.precos = { tipo: "email", linhas: [...r.precos].sort((x, y) => x.centavos - y.centavos) }; } catch (e) { H.precos = null; H.erro = e.message; }
  H.carregando = ""; desenhar();
}
async function atualizarPedidos() {
  await conferirRecarga().catch(() => {});
  const abertos = H.pedidos.filter((p) => !final(p)); if (!abertos.length) return;
  // Compra sem resposta do fornecedor é retomada pelo servidor quando a carteira é consultada.
  if (abertos.some((p) => p.status === "comprando")) { await carregarCarteira().catch(() => {}); await carregarPedidos().catch(() => {}); }
  const novos = [];
  for (const p of H.pedidos.filter((p) => !final(p) && p.status !== "comprando")) {
    try { Object.assign(p, await H.api(`hydrasms/${p.tipo}/pedido/${encodeURIComponent(p.id)}`)); } catch { continue; }
    if (p.status === "sms_received" || p.status === "received") novos.push(p); else if (final(p)) await carregarCarteira().catch(() => {});
  }
  if (novos.length) window.foxSom?.("success");
  desenhar(); if (novos.length && H.admin) carregarSaldo();
}
function agendarPolling() { clearInterval(H.timer); let volta = 0; H.timer = setInterval(() => { if (!document.getElementById("hsRaiz")) { clearInterval(H.timer); H.timer = null; return; } if (!document.hidden && (H.recarga || ++volta % 2 === 0)) atualizarPedidos(); }, 6000); }

async function acao(el) {
  const a = el.dataset.hs;
  if (a === "aba") { H.aba = el.dataset.aba; H.confirmar = ""; H.erro = ""; H.aviso = ""; desenhar(); if (H.aba === "sms" && !H.catalogo) carregarCatalogo(); return; }
  if (a === "atualizar") { await carregarSaldo(); await carregarCarteira().catch((e) => msg(e.message)); await carregarPedidos().catch(() => {}); desenhar(); return atualizarPedidos(); }
  if (a === "copiar") { try { await navigator.clipboard.writeText(el.dataset.valor || ""); msg("", "Copiado."); setTimeout(() => { if (H.aviso === "Copiado.") msg(""); }, 1500); } catch { msg("Não consegui copiar. Selecione e copie manualmente."); } return; }
  if (a === "recarga-fechar") { H.recarga = null; return desenhar(); }
  if (a === "recebedor") { const id = document.getElementById("hsRecebedor")?.value; if (!id) return msg("Escolha a NxGate que vai receber."); await H.api("hydrasms/carteira/recebedor", { metodo: "POST", corpo: { integracaoId: id } }); H.recebedor = id; return msg("", "Pronto. As recargas vão para essa conta."); }
  if (a === "recarregar") {
    const centavos = el.dataset.centavos ? Number(el.dataset.centavos) : Math.round(Number(String(document.getElementById("hsValor")?.value || "").replace(",", ".")) * 100);
    if (!(centavos >= 150)) return msg("A recarga mínima é R$ 1,50.");
    if (H.gerando) return; H.gerando = true;
    try { mostrarRecarga(await H.api("hydrasms/carteira/recarga", { metodo: "POST", corpo: { centavos } })); msg(""); } finally { H.gerando = false; }
    return;
  }
  if (a === "fav") { const k = el.dataset.servico; H.favs = H.favs.includes(k) ? H.favs.filter((x) => x !== k) : [k, ...H.favs].slice(0, 50); try { localStorage.setItem(FAVS, JSON.stringify(H.favs)); } catch {} const l = document.getElementById("hsLista"); if (l) l.innerHTML = listaServicos(); return; }
  if (a === "site") return carregarDominios(el.dataset.site);
  if (a === "site-outro") return carregarDominios(document.getElementById("hsSite")?.value);
  if (a === "comprar") {
    const email = el.dataset.origem === "email", i = Number(el.dataset.i), l = email ? H.precos?.linhas?.[i] : H.visiveis[i], chave = (email ? "e" : "s") + i; if (!l) return;
    if (H.confirmar !== chave) { H.confirmar = chave; setTimeout(() => { if (H.confirmar === chave) { H.confirmar = ""; desenhar(); } }, 6000); return desenhar(); }
    H.confirmar = ""; const max = maxReais(); if (Number.isNaN(max)) return msg("Preço máximo inválido.");
    H.erro = "";
    try {
      const corpoCompra = email ? { site: H.siteSel, domain: l.domain } : { service: l.service, country: l.country }; if (max) corpoCompra.maxPrice = max;
      const novo = await H.api(`hydrasms/${email ? "email" : "sms"}/comprar`, { metodo: "POST", corpo: corpoCompra });
      H.pedidos.unshift(novo);
      msg("", email ? "E-mail comprado. Use no site e aguarde o código aqui." : "Número comprado. Use no site e aguarde o código aqui."); if (H.admin) carregarSaldo(); else await carregarCarteira().catch(() => {}); desenhar(); atualizarPedidos();
    } catch (e) { msg(/saldo insuficiente/i.test(e.message) ? "Saldo insuficiente. Faça uma recarga por Pix acima." : e.message); }
    return;
  }
  if (a === "cancelar" || a === "reutilizar") {
    const chave = (a === "cancelar" ? "c" : "r") + el.dataset.id;
    if (H.confirmar !== chave) { H.confirmar = chave; setTimeout(() => { if (H.confirmar === chave) { H.confirmar = ""; desenhar(); } }, 6000); return desenhar(); }
    H.confirmar = ""; const p = H.pedidos.find((x) => x.id === el.dataset.id); if (!p) return;
    try {
      if (a === "cancelar") { await H.api(`hydrasms/${p.tipo}/cancelar/${encodeURIComponent(p.id)}`, { metodo: "POST" }); await carregarPedidos(); msg("", "Cancelado. O valor volta para o saldo."); }
      else { const novo = await H.api(`hydrasms/email/reutilizar/${encodeURIComponent(p.id)}`, { metodo: "POST" }); H.pedidos.unshift({ ...novo }); msg("", "Pedido de nova mensagem criado."); }
      if (H.admin) carregarSaldo(); else await carregarCarteira(); desenhar();
    } catch (e) { msg(e.message); }
  }
}

export function montarHydraSms(S, aviso, api) {
  H.api = api;
  if (!H.instalado) {
    H.instalado = true;
    document.addEventListener("click", (ev) => { const el = ev.target.closest("[data-hs]"); if (!el || !document.getElementById("hsRaiz")) return; acao(el).catch((e) => msg(e.message)); });
    document.addEventListener("change", (ev) => { const el = ev.target.closest("[data-hs-change]"); if (!el || !document.getElementById("hsRaiz")) return; if (el.dataset.hsChange === "pais") { H.pais = el.value; H.busca = ""; carregarCatalogo(); } });
    document.addEventListener("input", (ev) => { const el = ev.target.closest("[data-hs-input]"); if (!el || !document.getElementById("hsRaiz")) return; if (el.dataset.hsInput === "busca") { H.busca = el.value; H.confirmar = ""; const l = document.getElementById("hsLista"); if (l) l.innerHTML = listaServicos(); } });
  }
  const iniciar = async () => { if (H.admin) await carregarSaldo().catch(() => {}); await carregarCarteira().catch((e) => msg(e.message)); await carregarPedidos().catch((e) => msg(e.message)); desenhar(); carregarPaises(); if (H.aba === "sms" && !H.catalogo) carregarCatalogo(); atualizarPedidos(); };
  if (H.estado === null) {
    H.estado = {};
    api("hydrasms/estado").then((r) => { H.estado = r; H.admin = !!r.admin; desenhar(); if (r.configurado) iniciar(); }).catch((e) => { H.estado = { configurado: true }; msg(e.message); });
  } else if (H.estado.configurado) { if (H.aba === "sms" && !H.catalogo && H.carregando !== "catalogo") carregarCatalogo(); carregarCarteira().then(carregarPedidos).then(desenhar).then(atualizarPedidos).catch((e) => msg(e.message)); }
  agendarPolling();
}
