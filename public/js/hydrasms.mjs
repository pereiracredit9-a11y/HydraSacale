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

const H = { favs: lerFavs(), estado: null, saldo: null, aba: "sms", pais: "brazil", paises: null, catalogo: null, busca: "", visiveis: [], precos: null, siteSel: "instagram.com", erro: "", aviso: "", carregando: "", confirmar: "", pedidos: [], admin: false, carteira: null, recarga: null, recebedor: "", integracoes: [], timer: null, instalado: false, api: null, sirius: null, srvSel: 1, filtro: "todos", buscaPed: "", tick: null, qtd: 1, periodo: "todo", buscaServ: "", chaves: {} };
const final = (p) => (FINAIS[p.tipo] || []).includes(p.status);

// ---------- Gmail do Sirius Mail (pago do saldo) e painel de pedidos ----------
const CANCELADOS = ["canceled", "refund", "failed", "recusado"];
const LIMITE_SIRIUS_MS = 20 * 60 * 1000;
const temCodigo = (p) => !!(p.codigo || p.codigos?.length);
const contagem = (p) => { const resta = Date.parse(p.criadoEm) + LIMITE_SIRIUS_MS - Date.now(); if (!(resta > 0)) return "0:00"; const s = Math.ceil(resta / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function pedidosFiltrados() {
  const q = norm(H.buscaPed.trim());
  return H.pedidos.filter((p) => {
    if (H.periodo !== "todo") { const dias = { hoje: 1, "7": 7, "30": 30 }[H.periodo] || 0, ini = new Date(); ini.setHours(0, 0, 0, 0); ini.setDate(ini.getDate() - (dias - 1)); if (!(Date.parse(p.criadoEm) >= ini.getTime())) return false; }
    if (H.filtro === "andamento" && final(p)) return false;
    if (H.filtro === "codigo" && !temCodigo(p)) return false;
    if (H.filtro === "cancelados" && !CANCELADOS.includes(p.status)) return false;
    return !q || norm(p.email).includes(q) || norm(p.codigo).includes(q) || norm(p.numero).includes(q);
  });
}
function resumoMes() {
  const agora = new Date(), mes = H.pedidos.filter((p) => { const d = new Date(p.criadoEm); return d.getFullYear() === agora.getFullYear() && d.getMonth() === agora.getMonth(); });
  const gasto = mes.filter((p) => !p.estornado && !CANCELADOS.includes(p.status)).reduce((s, p) => s + (Number(H.admin ? p.custo : p.preco) || 0), 0);
  const com = mes.filter((p) => p.status === "received" || p.status === "sms_received").length, ruins = mes.filter((p) => ["canceled", "refund", "failed"].includes(p.status)).length;
  return { gasto, total: mes.length, com, ruins, taxa: com + ruins ? Math.round((com / (com + ruins)) * 100) : null };
}
function textoLista(que) {
  const l = pedidosFiltrados();
  if (que === "emails") return l.map((p) => p.email).filter(Boolean).join("\n");
  if (que === "codigos") return l.map((p) => p.codigo).filter(Boolean).join("\n");
  const cel = (v) => { const t = String(v ?? "").replace(/"/g, '""'); return `"${/^[=+\-@]/.test(t) ? "'" + t : t}"`; };
  return ["email;codigo;status;preco;data", ...l.map((p) => [p.email, p.codigo, ROTULO[p.status] || p.status, (Number(p.preco || 0) / 100).toFixed(2).replace(".", ","), p.criadoEm].map(cel).join(";"))].join("\n");
}
function barraPedidos() {
  if (!H.pedidos.length) return "";
  const r = resumoMes(), n = pedidosFiltrados().length, F = [["todos", "Todos"], ["andamento", "Em andamento"], ["codigo", "Com código"], ["cancelados", "Cancelados"]];
  return `<section class="cartao secao hs-resumo"><div class="hs-stat"><span>Gasto no mês</span><strong>${brl(r.gasto)}</strong></div><div class="hs-stat"><span>Pedidos no mês</span><strong>${r.total}</strong><small>${r.com} com código · ${r.ruins} cancelados</small></div><div class="hs-stat"><span>Sucesso</span><strong>${r.taxa == null ? "—" : r.taxa + "%"}</strong><small>pedidos com código</small></div></section>
  <section class="cartao secao hs-filtros"><label class="hs-campo"><input id="hsBuscaPed" data-hs-input="busca-pedidos" aria-label="Buscar e-mail ou código" placeholder="Buscar e-mail ou código" autocomplete="off" value="${esc(H.buscaPed)}"></label>
    <div class="hs-chips">${F.map(([k, t]) => `<button type="button" class="hs-chip ${H.filtro === k ? "on" : ""}" data-hs="filtro" data-f="${k}">${t}</button>`).join("")}</div>
    <div class="hs-copiar"><span>Copiar tudo o que está filtrado (${n}):</span><button type="button" class="btn sm" data-hs="copiar-lista" data-que="emails">E-mails</button><button type="button" class="btn sm" data-hs="copiar-lista" data-que="codigos">Códigos</button><button type="button" class="btn sm" data-hs="copiar-lista" data-que="csv">CSV</button></div></section>`;
}
const STATUS_CURTO = { waiting: "Aguardando código", received: "Concluído", canceled: "Cancelado", refund: "Expirou", failed: "Falhou", recusado: "Recusado", comprando: "Comprando" };
const TOM = (st) => (st === "received" || st === "sms_received" ? "ok" : CANCELADOS.includes(st) ? "ruim" : "espera");
function ultimos7() {
  const dias = []; const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  for (let i = 6; i >= 0; i--) { const d = new Date(hoje); d.setDate(d.getDate() - i); dias.push({ ini: d.getTime(), rot: i === 0 ? "hoje" : d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", ""), valor: 0 }); }
  for (const p of H.pedidos) { if (p.estornado || CANCELADOS.includes(p.status)) continue; const t = Date.parse(p.criadoEm); const dia = dias.find((x) => t >= x.ini && t < x.ini + 86400000); if (dia) dia.valor += Number(H.admin ? p.custo : p.preco) || 0; }
  return dias;
}
function painelInicio() {
  const r = resumoMes(), dias = ultimos7(), max = Math.max(1, ...dias.map((d) => d.valor)), hoje = dias[6].valor, taxa = r.taxa == null ? 0 : r.taxa;
  return `<section class="cartao hs-inicio"><div class="hs-ini-col"><span>Gasto no mês</span><strong class="hs-grande">${brl(r.gasto)}</strong><div class="hs-barras" aria-hidden="true">${dias.map((d, i) => `<div class="hs-barra-col"><i style="height:${Math.max(4, Math.round((d.valor / max) * 100))}%" class="${i === 6 ? "hoje" : ""}"></i><small>${esc(d.rot)}</small></div>`).join("")}</div><p class="hs-hoje">Hoje: <b>${brl(hoje)}</b></p></div>
    <div class="hs-ini-col"><span>Pedidos no mês</span><strong class="hs-grande">${r.total}</strong><small>${r.com} com código · ${r.ruins} cancelados</small></div>
    <div class="hs-ini-col hs-rosca-col"><div class="hs-rosca" style="--p:${taxa}" role="img" aria-label="Sucesso ${r.taxa == null ? "sem dados" : taxa + "%"}"></div><div><strong class="hs-grande">${r.taxa == null ? "—" : r.taxa + "%"}</strong><small>de sucesso, pedidos com código</small></div></div></section>`;
}
function tabelaServicos() {
  const s = H.sirius, srvs = s?.servidores || [], ok = srvs.filter((x) => x.disponivel);
  const q = norm(H.buscaServ.trim()), mostra = !q || "instagram gmail".includes(q);
  const estoque = ok.every((x) => Number.isInteger(x.estoque)) && ok.length ? ok.reduce((a, x) => a + x.estoque, 0).toLocaleString("pt-BR") : ok.length ? "Disponível" : "Sem estoque";
  const menor = ok.length ? Math.min(...ok.map((x) => x.centavos)) : null;
  return `<section class="cartao hs-tabela-serv"><div class="hs-barra-busca"><input data-hs-input="busca-serv" aria-label="Buscar serviço" placeholder="Buscar serviço (Instagram…)" value="${esc(H.buscaServ)}" autocomplete="off"><div class="hs-seg" role="tablist"><button type="button" class="on" role="tab" aria-selected="true">Gmail</button><button type="button" role="tab" aria-selected="false" disabled title="Em breve">iCloud</button></div></div>
    <table class="hs-tab"><thead><tr><th>Serviço</th><th>Estoque</th><th class="d">Preço</th><th></th></tr></thead><tbody>${mostra ? `<tr><td><b>Instagram</b> · ${srvs.length || 2} servidores</td><td>${esc(estoque)}</td><td class="d">${menor == null ? "—" : `${srvs.length > 1 ? "a partir de " : ""}<b class="amarelo">${brl(menor)}</b>`}</td><td class="d"><button type="button" class="btn sm hs-amarelo" data-hs="srv-comprar" ${ok.length ? "" : "disabled"}>Comprar</button></td></tr>` : `<tr><td colspan="4" class="vazio">Nenhum serviço com esse nome.</td></tr>`}</tbody></table></section>`;
}
function tabelaPedidos(lista) {
  if (!lista.length) return `<p class="ajuda">Nenhum pedido encontrado.</p>`;
  return `<table class="hs-tab hs-tab-ped"><thead><tr><th>Serviço</th><th>E-mail</th><th>Códigos</th><th>Status</th></tr></thead><tbody>${lista.slice(0, 30).map((p) => `<tr><td><b>Instagram</b></td><td>${esc(p.email || "—")}${p.email ? `<button type="button" class="hs-mini" data-hs="copiar" data-valor="${esc(p.email)}" aria-label="Copiar e-mail">⧉</button>` : ""}</td><td>${p.codigo ? `<b class="amarelo">${esc(p.codigo)}</b><button type="button" class="hs-mini" data-hs="copiar" data-valor="${esc(p.codigo)}" aria-label="Copiar código">⧉</button>` : "—"}</td><td><span class="hs-st ${TOM(p.status)}">${esc(STATUS_CURTO[p.status] || p.status || "—")}</span></td></tr>`).join("")}</tbody></table>`;
}
function cartaoSirius() {
  const s = H.sirius; if (!s || !s.configurado) return "";
  const srvs = s.servidores || [], srv = srvs.find((x) => x.servidor === H.srvSel && x.disponivel) || srvs.find((x) => x.disponivel) || srvs[0];
  if (!srv) return `<section class="cartao secao hs-sirius"><h2>Comprar Gmail</h2><p class="ajuda">${esc(s.motivo || "Gmail indisponível agora. Seu saldo não foi tocado.")}</p><button type="button" class="btn sm" data-hs="atualizar-sirius">Atualizar</button></section>`;
  const pendente = H.confirmar === "sirius";
  return `<section class="cartao secao hs-sirius"><div class="hs-sirius-cab"><span class="hs-letra" aria-hidden="true">@</span><div><h2>Comprar Gmail para o Instagram</h2><p class="ajuda">Compre um Gmail na hora, use no cadastro e veja o código aqui no painel. Se nenhum código chegar em 20 min, o saldo volta sozinho.</p></div></div>
    <div class="hs-servico-linha"><div><span>Serviço</span><b class="hs-pill on">Instagram</b></div><div><span>E-mail</span><b class="hs-pill on">Gmail</b></div><div><span>Entrega</span><b class="hs-pill">Código automático</b></div></div>
    <div class="hs-srvs" role="radiogroup" aria-label="Servidor">${srvs.map((x) => `<button type="button" role="radio" aria-checked="${x.servidor === srv.servidor}" class="hs-srv ${x.servidor === srv.servidor ? "on" : ""}" data-hs="srv" data-n="${x.servidor}" ${x.disponivel ? "" : "disabled"}><b>Servidor ${x.servidor}</b><strong>${brl(x.centavos)}</strong><small>${x.disponivel ? (Number.isInteger(x.estoque) ? x.estoque + " em estoque" : "disponível") : "sem estoque"}</small></button>`).join("")}</div>
    <div class="hs-conta hs-conta-v2"><div class="hs-conta-saldo"><span>Carteira pública</span><strong>${(H.sirius?.saldoSirius == null ? "—" : brl(H.sirius.saldoSirius))}</strong><small>saldo compartilhado: todos compram dele</small></div><div class="hs-conta-preco"><span>Valor por Gmail</span><strong>${brl(srv.centavos)}</strong><small>sai da carteira pública, sem cobrança</small></div></div>
    <div class="hs-qtd-bloco"><span class="hs-rot">Quantidade</span><div class="hs-qtd"><button type="button" class="hs-q" data-hs="qtd" data-d="-1" aria-label="Menos" ${H.qtd <= 1 ? "disabled" : ""}>−</button><b>${H.qtd}</b><button type="button" class="hs-q" data-hs="qtd" data-d="1" aria-label="Mais" ${H.qtd >= 10 ? "disabled" : ""}>+</button><div class="hs-qtd-rap">${[1, 5, 10].map((n) => `<button type="button" class="hs-q ${H.qtd === n ? "on" : ""}" data-hs="qtd" data-n="${n}">${n}</button>`).join("")}</div></div></div>
    <div class="hs-totais"><div><span>Preço por e-mail</span><b>${brl(srv.centavos)}</b></div><div><span>Total</span><strong>${brl(srv.centavos * H.qtd)}</strong></div></div>
    <button type="button" class="btn prim hs-comprar-sirius" data-hs="comprar-sirius" ${srv.disponivel ? "" : "disabled"}>${pendente ? `Confirmar compra — ${brl(srv.centavos * H.qtd)}` : `Comprar agora — ${brl(srv.centavos * H.qtd)} · Servidor ${srv.servidor}`}</button>
    <p class="hs-rateio"><b>Valor dividido entre os usuários.</b> Usou várias contas e teve lucro? Ajude a firma com uma recarga: todo saldo entra por Pix, direto aqui na plataforma, e cai na hora.</p>
    <p class="ajuda hs-nota">Todos compram da carteira pública, sem cobrar o seu saldo. Dinheiro dividido entre os usuários: usou várias contas e teve lucro? Ajude a firma recarregando. O código chega aqui sozinho. Cada Gmail serve para o cadastro de uma conta.</p></section>`;
}

function cartaoPedido(p) {
  const fim = final(p), ok = p.tipo === "sms" ? p.status === "sms_received" : p.status === "received";
  const principal = p.tipo === "sms" ? p.numero : p.email, ultimo = p.codigos?.[p.codigos.length - 1];
  const codigo = p.tipo === "sms" ? ultimo?.codigo : p.codigo, texto = p.tipo === "sms" ? ultimo?.texto : p.mensagem;
  return `<article class="hs-pedido ${ok ? "ok" : fim ? "fim" : "espera"}" data-hs-id="${esc(p.id)}">
    <header><span class="hs-tipo">${p.tipo === "sms" ? "SMS" : "E-MAIL"}</span><b>${esc(p.provedor === "sirius" ? "Gmail · Instagram" : p.tipo === "sms" ? `${nomeServico(p.service)} · ${nomePais(p.country)}` : `${p.site || ""} · ${p.domain || ""}`)}</b><small>${esc(ROTULO[p.status] || p.status || "")} · ${brl(H.admin ? p.custo : p.preco)}</small></header>
    <div class="hs-linha"><code>${esc(principal || "—")}</code><button type="button" class="btn sm" data-hs="copiar" data-valor="${esc(principal || "")}">Copiar</button></div>
    ${codigo ? `<div class="hs-codigo"><span>Código</span><strong>${esc(codigo)}</strong><button type="button" class="btn sm prim" data-hs="copiar" data-valor="${esc(codigo)}">Copiar código</button></div>${texto ? `<p class="hs-texto">${esc(texto)}</p>` : ""}` : !fim ? (p.provedor === "sirius" ? `<p class="hs-espera"><i></i>Aguardando o 1º código… <b class="hs-cont" data-hs-cont="${esc(p.criadoEm)}">${contagem(p)}</b> · se não chegar, o saldo volta sozinho.</p>` : `<p class="hs-espera"><i></i>Aguardando o código… atualiza sozinho a cada 6 segundos.</p>`) : ""}
    <footer>${!fim && p.provedor !== "sirius" ? `<button type="button" class="btn sm perigo" data-hs="cancelar" data-id="${esc(p.id)}">${H.confirmar === "c" + p.id ? "Confirmar cancelamento" : "Cancelar e recuperar saldo"}</button>` : ""}${p.provedor === "sirius" && CANCELADOS.includes(p.status) ? `<button type="button" class="btn sm" data-hs="comprar-de-novo" data-n="${esc(p.servidor || 1)}">Comprar de novo</button>` : ""}${p.tipo === "email" && p.status === "received" && p.provedor !== "sirius" ?`<button type="button" class="btn sm" data-hs="reutilizar" data-id="${esc(p.id)}">${H.confirmar === "r" + p.id ? "Confirmar nova cobrança" : "Receber outra mensagem"}</button>` : ""}</footer>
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
  if (H.estado && H.estado.sirius === false) return `<section class="cartao secao hs-vazio"><h2>Falta conectar o Sirius Mail</h2><p>Gere a chave em <b>siriusmail.com.br → API → Gerar chave</b> e salve-a na Vercel como variável <code>SIRIUS_API_KEY</code>. Depois publique de novo. A chave nunca fica no navegador nem no código.</p></section>`;
  const lista = pedidosFiltrados(), ativos = lista.filter((p) => !final(p)), concluidos = lista.filter(final), sms = false;
  return `<div class="hs-topo"><div class="hs-saldo"><span>SMS Bear · conta pública</span><strong>${H.saldo == null ? (H.saldoConfigurado === false ? "sem token" : "—") : brl(H.saldo)}</strong><small>saldo único da conta do SMS Bear: todo mundo compra dele</small></div><button type="button" class="btn sm" data-hs="atualizar">Atualizar</button><button type="button" class="hs-saldo-pill" data-hs="ir-recarga" aria-label="Recarregar a carteira pública">Carteira pública <b>${(H.sirius?.saldoSirius == null ? "—" : brl(H.sirius.saldoSirius))}</b><i>+</i></button></div>
  ${H.erro ? `<p class="hs-erro" role="alert">${esc(H.erro)}</p>` : ""}${H.aviso ? `<p class="hs-ok" role="status">${esc(H.aviso)}</p>` : ""}
  <div class="hs-grade"><div class="hs-esq">${tabelaServicos()}${vCarteira({ saldo: H.carteira?.saldo, recarga: H.recarga, admin: H.admin, integracoes: H.integracoes, recebedor: H.recebedor }, esc)}</div><div class="hs-dir">${cartaoSirius()}</div></div>
  <h2 class="hs-titulo-sec">Início</h2>${painelInicio()}
  <div class="hs-grade"><section class="cartao secao hs-esq hs-recentes"><h2>Pedidos recentes</h2><div class="hs-filtros-linha"><input id="hsBuscaPed" data-hs-input="busca-pedidos" aria-label="Buscar e-mail ou código" placeholder="Buscar e-mail ou código" autocomplete="off" value="${esc(H.buscaPed)}"><select data-hs-input="periodo" aria-label="Período">${[["todo", "Todo o período"], ["hoje", "Hoje"], ["7", "Últimos 7 dias"], ["30", "Últimos 30 dias"]].map(([v, t]) => `<option value="${v}" ${H.periodo === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
    <div class="hs-chips">${[["todos", "Todos"], ["andamento", "Em andamento"], ["codigo", "Com código"], ["cancelados", "Cancelados"]].map(([k, t]) => `<button type="button" class="hs-chip ${H.filtro === k ? "on" : ""}" data-hs="filtro" data-f="${k}">${t}</button>`).join("")}</div>
    <div class="hs-copiar"><span>Copiar tudo o que está filtrado (${lista.length}):</span><button type="button" class="btn sm" data-hs="copiar-lista" data-que="emails">E-mails</button><button type="button" class="btn sm" data-hs="copiar-lista" data-que="codigos">Códigos</button><button type="button" class="btn sm" data-hs="copiar-lista" data-que="csv">CSV</button></div>${tabelaPedidos(lista)}</section>
  <section class="cartao secao hs-dir hs-pedidos"><h2>Em andamento <span class="hs-ativo-n">${ativos.length} ativo${ativos.length === 1 ? "" : "s"}</span></h2>${ativos.length ? ativos.map(cartaoPedido).join("") : `<p class="ajuda">Nada aguardando. Os pedidos novos aparecem aqui e o código chega sozinho.</p>`}</section></div>`;
}

export function vHydraSms() {
  return `<div class="hs-wrap"><div class="sem-topo"><span class="rotulo">HYDRA SMS</span><h1>Gmail para verificação de contas</h1></div><div id="hsRaiz">${corpo()}</div></div>`;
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

async function carregarSaldo() {
  // Conta pública do SMS Bear: todo mundo lê o mesmo saldo (o token fica no servidor).
  try { const r = await H.api("hydrasms/saldo"); H.saldo = r.centavos; H.saldoEm = r.em || ""; H.saldoConfigurado = r.configurado !== false; H.erro = ""; }
  catch (e) { H.saldo = null; H.erro = e.message; }
  desenhar();
}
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
async function carregarPedidos() { const r = await H.api("hydrasms/pedidos"); H.pedidos = (r.pedidos || []).filter((p) => p.provedor === "sirius"); }
async function carregarSirius() {
  if (!H.estado?.sirius) return;
  try { H.sirius = await H.api("hydrasms/email/sirius"); } catch (e) { H.sirius = { configurado: true, disponivel: false, servidores: [], motivo: "Não consegui consultar o preço agora. Tente atualizar." }; }
  desenhar();
}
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
  desenhar(); if (novos.length) carregarSaldo();
}
// Relógio dos pedidos do Sirius: atualiza só o número, sem redesenhar a tela.
function agendarRelogio() { clearInterval(H.tick); H.tick = setInterval(() => { if (!document.getElementById("hsRaiz")) { clearInterval(H.tick); H.tick = null; return; } for (const n of document.querySelectorAll("[data-hs-cont]")) n.textContent = contagem({ criadoEm: n.dataset.hsCont }); }, 1000); }
function agendarPolling() { agendarRelogio(); clearInterval(H.timer); let volta = 0; H.timer = setInterval(() => { if (!document.getElementById("hsRaiz")) { clearInterval(H.timer); H.timer = null; return; } if (!document.hidden && (H.recarga || ++volta % 2 === 0)) atualizarPedidos(); }, 6000); }

async function acao(el) {
  const a = el.dataset.hs;
  if (a === "aba") { H.aba = el.dataset.aba; H.confirmar = ""; H.erro = ""; H.aviso = ""; desenhar(); if (H.aba === "sms" && !H.catalogo) carregarCatalogo(); if (H.aba === "email") carregarSirius(); return; }
  if (a === "srv") { H.srvSel = Number(el.dataset.n) === 2 ? 2 : 1; H.confirmar = ""; return desenhar(); }
  if (a === "ir-recarga") { const c = document.querySelector(".hs-carteira"); c?.scrollIntoView({ behavior: "smooth", block: "center" }); c?.querySelector("input,button")?.focus({ preventScroll: true }); return; }
  if (a === "atualizar-sirius") return carregarSirius();
  if (a === "srv-comprar") { document.querySelector(".hs-sirius")?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
  if (a === "qtd") { H.qtd = el.dataset.n ? Math.min(10, Math.max(1, Number(el.dataset.n))) : Math.min(10, Math.max(1, H.qtd + Number(el.dataset.d))); H.confirmar = ""; return desenhar(); }
  if (a === "filtro") { H.filtro = ["andamento", "codigo", "cancelados"].includes(el.dataset.f) ? el.dataset.f : "todos"; return desenhar(); }
  if (a === "copiar-lista") { const t = textoLista(el.dataset.que); if (!t) return msg("Nada para copiar com esse filtro."); try { await navigator.clipboard.writeText(t); msg("", "Copiado."); setTimeout(() => { if (H.aviso === "Copiado.") msg(""); }, 1500); } catch { msg("Não consegui copiar. Tente de novo."); } return; }
  if (a === "comprar-de-novo") { H.aba = "email"; H.srvSel = Number(el.dataset.n) === 2 ? 2 : 1; desenhar(); carregarSirius(); document.querySelector(".hs-sirius")?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
  if (a === "comprar-sirius") {
    const srv = (H.sirius?.servidores || []).find((x) => x.servidor === H.srvSel && x.disponivel); if (!srv) return msg("Esse servidor está sem estoque agora.");
    if (H.confirmar !== "sirius") { H.confirmar = "sirius"; setTimeout(() => { if (H.confirmar === "sirius") { H.confirmar = ""; desenhar(); } }, 6000); return desenhar(); }
    H.confirmar = ""; H.erro = ""; if (H.comprandoSirius) return; H.comprandoSirius = true; desenhar();
    let feitos = 0;
    try {
      for (let i = 0; i < H.qtd; i++) {
        const novo = await H.api("hydrasms/email/comprar", { metodo: "POST", corpo: { provedor: "sirius", servidor: srv.servidor, chave: crypto.randomUUID() } });
        H.pedidos.unshift(novo); feitos++; desenhar();
      }
      H.filtro = "todos"; H.buscaPed = "";
      msg("", feitos > 1 ? feitos + " Gmails comprados. Use no cadastro e aguarde os códigos aqui." : "Gmail comprado. Use no cadastro e aguarde o código aqui."); await carregarCarteira().catch(() => {}); atualizarPedidos();
    } catch (e) { if (feitos) { await carregarCarteira().catch(() => {}); atualizarPedidos(); } msg(/saldo insuficiente/i.test(e.message) ? "Saldo insuficiente. Faça uma recarga por Pix acima." : e.message); carregarSirius(); }
    finally { H.comprandoSirius = false; desenhar(); }
    return;
  }
  if (a === "atualizar") { carregarSirius(); await carregarCarteira().catch((e) => msg(e.message)); await carregarPedidos().catch(() => {}); desenhar(); return atualizarPedidos(); }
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
      // A mesma chave em qualquer retentativa desta compra: rede caiu, clique repetido, nada cobra duas vezes.
      const idem = (H.chaves[chave] ||= crypto.randomUUID());
      const corpoCompra = email ? { site: H.siteSel, domain: l.domain, chave: idem } : { service: l.service, country: l.country, chave: idem }; if (max) corpoCompra.maxPrice = max;
      const novo = await H.api(`hydrasms/${email ? "email" : "sms"}/comprar`, { metodo: "POST", corpo: corpoCompra });
      delete H.chaves[chave];
      H.pedidos.unshift(novo);
      msg("", email ? "E-mail comprado. Use no site e aguarde o código aqui." : "Número comprado. Use no site e aguarde o código aqui."); carregarSaldo(); await carregarCarteira().catch(() => {}); desenhar(); atualizarPedidos();
    } catch (e) {
      // Recusa do fornecedor (400/409) não cobrou nada: o próximo clique começa uma compra nova.
      // 502/429 e queda de rede são incertos: a chave fica, para a retentativa não cobrar duas vezes.
      if (e && e.status && e.status !== 502 && e.status !== 429) delete H.chaves[chave];
      msg(/saldo insuficiente/i.test(e.message) ? "Saldo insuficiente. Faça uma recarga por Pix acima." : e.message);
    }
    return;
  }
  if (a === "cancelar" || a === "reutilizar") {
    const chave = (a === "cancelar" ? "c" : "r") + el.dataset.id;
    if (H.confirmar !== chave) { H.confirmar = chave; setTimeout(() => { if (H.confirmar === chave) { H.confirmar = ""; desenhar(); } }, 6000); return desenhar(); }
    H.confirmar = ""; const p = H.pedidos.find((x) => x.id === el.dataset.id); if (!p) return;
    try {
      if (a === "cancelar") { await H.api(`hydrasms/${p.tipo}/cancelar/${encodeURIComponent(p.id)}`, { metodo: "POST" }); await carregarPedidos(); msg("", "Cancelado. O valor volta para o saldo."); }
      else { const novo = await H.api(`hydrasms/email/reutilizar/${encodeURIComponent(p.id)}`, { metodo: "POST" }); H.pedidos.unshift({ ...novo }); msg("", "Pedido de nova mensagem criado."); }
      carregarSaldo(); await carregarCarteira(); desenhar();
    } catch (e) { msg(e.message); }
  }
}

export function montarHydraSms(S, aviso, api) {
  H.api = api;
  if (!H.instalado) {
    H.instalado = true;
    document.addEventListener("click", (ev) => { const el = ev.target.closest("[data-hs]"); if (!el || !document.getElementById("hsRaiz")) return; acao(el).catch((e) => msg(e.message)); });
    document.addEventListener("change", (ev) => { const el = ev.target.closest("[data-hs-change]"); if (!el || !document.getElementById("hsRaiz")) return; if (el.dataset.hsChange === "pais") { H.pais = el.value; H.busca = ""; carregarCatalogo(); } });
    document.addEventListener("input", (ev) => { const el = ev.target.closest("[data-hs-input]"); if (!el || !document.getElementById("hsRaiz")) return; if (el.dataset.hsInput === "busca-pedidos") { H.buscaPed = el.value; desenhar(); return; } if (el.dataset.hsInput === "periodo") { H.periodo = el.value; desenhar(); return; } if (el.dataset.hsInput === "busca-serv") { H.buscaServ = el.value; desenhar(); return; } if (el.dataset.hsInput === "busca") { H.busca = el.value; H.confirmar = ""; const l = document.getElementById("hsLista"); if (l) l.innerHTML = listaServicos(); } });
  }
  const iniciar = async () => { H.aba = "email"; await carregarSaldo().catch(() => {}); await carregarCarteira().catch((e) => msg(e.message)); await carregarPedidos().catch((e) => msg(e.message)); desenhar(); carregarSirius(); atualizarPedidos(); if (!H.precos) carregarDominios("instagram.com").catch(() => {}); };
  if (H.estado === null) {
    H.estado = {};
    api("hydrasms/estado").then((r) => { H.estado = r; H.admin = !!r.admin; desenhar(); if (r.sirius) iniciar(); }).catch((e) => { H.estado = { configurado: true }; msg(e.message); });
  } else if (H.estado.sirius) { carregarSirius(); carregarCarteira().then(carregarPedidos).then(desenhar).then(atualizarPedidos).catch((e) => msg(e.message)); }
  agendarPolling();
}
