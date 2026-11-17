// Bot Telegram: bots, fluxos reutilizáveis e editor da jornada com prévia da conversa.
import { lerEntrada, converter } from "./telegram-importar.mjs?v=2";

const SVG = {
  bot: '<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V5"/><circle cx="12" cy="4" r="1"/><path d="M9 13v1.5M15 13v1.5"/>',
  send: '<path d="M21.5 3.5 2.8 10.7c-.9.4-.9 1.6.1 1.9l4.7 1.5 1.8 5.6c.3.9 1.4 1.1 2 .4l2.6-2.9 4.6 3.4c.7.5 1.7.1 1.9-.8L22.9 5c.2-1-.7-1.9-1.4-1.5Z"/><path d="m8 14 9.5-7.5"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18M7 15h3"/>',
  cart: '<path d="M4 5h2l2 10h9.5l2-7H7"/><circle cx="9.5" cy="19" r="1.2"/><circle cx="17" cy="19" r="1.2"/>',
  up: '<path d="m4 16 5.5-5.5 4 4L21 7"/><path d="M15 7h6v6"/>',
  down: '<path d="m4 8 5.5 5.5 4-4L21 17"/><path d="M15 17h6v-6"/>',
  box: '<path d="m12 3 8 4.2v9.6L12 21l-8-4.2V7.2L12 3Z"/><path d="m4 7.2 8 4.3 8-4.3M12 11.5V21"/>',
  eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4M4 4v3.5h3.5"/><path d="M4 13a8 8 0 0 0 14.5 4M20 20v-3.5h-3.5"/>',
  cash: '<circle cx="12" cy="12" r="9"/><path d="M14.8 9.2c-.4-1-1.4-1.6-2.8-1.6-1.6 0-2.7.8-2.7 2 0 3 5.6 1.4 5.6 4.3 0 1.2-1.2 2-2.9 2-1.5 0-2.6-.7-3-1.8M12 6v1.6M12 16.4V18"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4Z"/><path d="M8 6H5v1.5A3 3 0 0 0 8 10.5M16 6h3v1.5a3 3 0 0 1-3 3M12 13v4M8.5 20h7M10 17h4"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  click: '<path d="m9 9 9.5 3.6-4.2 1.7-1.7 4.2L9 9Z"/><path d="M6 4.5 7 7M3.5 8.5l2.7.7M10 3.5 9.3 6.2"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 5.3a3 3 0 0 1 0 5.4M18 14.8c1.8.7 3 2.3 3 5.2"/>',
  crown: '<path d="m3 8 4.5 4L12 5l4.5 7L21 8l-1.8 10H4.8L3 8Z"/>',
  bag: '<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  db: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  flow: '<rect x="3" y="4" width="6" height="5" rx="1.5"/><rect x="15" y="4" width="6" height="5" rx="1.5"/><rect x="9" y="15" width="6" height="5" rx="1.5"/><path d="M6 9v2.5h12V9M12 11.5V15"/>',
  alert: '<path d="M12 4 2.8 19.5h18.4L12 4Z"/><path d="M12 10v4.5M12 17.3v.2"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  clip: '<path d="m20 11-8.3 8.3a5 5 0 0 1-7-7L13 4a3.3 3.3 0 0 1 4.7 4.7L9.5 17a1.7 1.7 0 0 1-2.4-2.4L14 7.7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-5 3.5 3.5L16 13l4 5"/>',
  video: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9.5 5 2.5-5 2.5v-5Z"/>',
  audio: '<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="16" r="2"/>',
  file: '<path d="M7 3h7l5 5v13H7V3Z"/><path d="M14 3v5h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
  download: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/>',
};
const ico = (n, t = 18) => `<svg class="tg-svg" viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[n] || ""}</svg>`;

// Menu do editor: a jornada do cliente, do primeiro contato até a recompra.
const MENU = [
  ["Começo", [["bots", "Conectar bots", "bot"]]],
  ["Jornada do cliente", [["boas", "Boas-vindas", "chat"], ["previas", "Prévias", "eye"], ["planos", "Planos", "card"], ["bump", "Order Bump", "cart"], ["upsell", "Upsell", "up"], ["downsell", "Downsell", "down"], ["packs", "Packs avulsos", "box"]]],
  ["Recorrência", [["assinatura", "Assinatura", "refresh"]]],
  ["Resultados", [["pagamentos", "Pagamentos", "cash"], ["top", "Top assinantes", "trophy"], ["conversoes", "Conversões", "chart"], ["botoes", "Cliques nos botões", "click"]]],
];
const ANALISE = ["pagamentos", "top", "conversoes", "botoes"];
const STATUS = { novo: "Novo", rodando: "Em andamento", clique: "Aguardando escolha", pix: "Aguardando Pix", espera: "Em espera", fim: "Concluído", bloqueado: "Bloqueou o bot" };
const tg = { carregado: false, carregando: false, erro: null, aviso011: "", bots: [], fluxos: [], integracaoPix: false, tela: "robos", botId: null, fluxoId: null, secao: "bots", rasc: null, sujo: false, analise: null, ocupado: "", avisosImport: [] };
const reais = (c) => (Number(c || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rid = (p) => p + Math.random().toString(36).slice(2, 10);
const bot = () => tg.bots.find((b) => b.id === tg.botId) || null;
const fluxo = () => tg.fluxos.find((f) => f.id === tg.fluxoId) || null;
const data = (iso) => iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";

export function vTelegram() { return `<div class="tg-pagina"><div id="tgRaiz" class="tg-raiz"><p class="tg-vazio">Carregando…</p></div></div>`; }

export async function montarTelegram(S, api, aviso) {
  if (!tg.carregado && !tg.carregando) {
    tg.carregando = true;
    try { await carregar(api); tg.erro = null; tg.carregado = true; } catch (e) { tg.erro = e.message; }
    tg.carregando = false;
  }
  desenhar(S, api, aviso);
}
async function carregar(api) {
  const r = await api("telegram");
  tg.bots = r.bots || []; tg.fluxos = r.fluxos || []; tg.integracaoPix = !!r.integracaoPix; tg.aviso011 = r.avisoFluxos || "";
  if (tg.fluxoId && !fluxo()) { tg.fluxoId = null; if (tg.tela === "editor") tg.tela = "fluxos"; }
  if (tg.botId && !bot()) { tg.botId = null; if (tg.tela === "bot") tg.tela = "robos"; }
}

// ---------- estrutura geral ----------
function desenhar(S, api, aviso) {
  const raiz = document.getElementById("tgRaiz"); if (!raiz) return;
  if (tg.erro) { raiz.innerHTML = configurar(tg.erro, "migracao-010-telegram.sql"); return ligar(raiz, S, api, aviso); }
  const t = tg.tela;
  raiz.innerHTML = `<div class="tg-orbes" aria-hidden="true"></div>${t === "editor" ? telaEditor() : `${hero()}${t === "fluxos" ? telaFluxos() : t === "bot" ? telaBot() : t === "novobot" ? telaNovoBot() : telaRobos()}`}`;
  ligar(raiz, S, api, aviso);
  const nav = raiz.querySelector(".tg-nav"), selecionada = nav?.querySelector(".sel");
  if (selecionada && nav.scrollWidth > nav.clientWidth) nav.scrollLeft += selecionada.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - selecionada.offsetWidth) / 2;
  if (t === "editor") atualizarFone();
}
const configurar = (msg, arq) => `<div class="tg-vidro tg-config"><div class="tg-config-ic">${ico("db", 26)}</div><h2>Falta criar as tabelas no Supabase</h2><p class="tg-ajuda">${esc(msg)}</p>
  <ol class="tg-passos"><li>Abra o <b>Supabase</b>, depois <b>SQL Editor</b> e <b>New query</b>.</li><li>Cole o conteúdo de <code>supabase/${arq}</code> e clique em <b>Run</b>.</li><li>Volte aqui e clique em <b>Tentar de novo</b>.</li></ol>
  <button class="btn prim" data-tg="recarregar">Tentar de novo</button></div>`;

function hero() {
  const t = tg.tela === "fluxos" ? "fluxos" : "robos";
  return `<header class="tg-hero"><div class="tg-hero-tx"><h1>Bots de Telegram</h1><p>Bots, fluxos e vendas em um só lugar.</p></div>
    <button class="btn prim tg-btn-ic" data-tg="novobot">${ico("plus", 17)} Conectar bot</button></header>
    <div class="tg-contexto"><nav class="tg-tabs" aria-label="Seções do Telegram"><button class="${t === "robos" ? "sel" : ""}" aria-current="${t === "robos" ? "page" : "false"}" data-tg="tela" data-v="robos">${ico("bot", 17)} Meus bots <span class="tg-contagem">${tg.bots.length}</span></button><button class="${t === "fluxos" ? "sel" : ""}" aria-current="${t === "fluxos" ? "page" : "false"}" data-tg="tela" data-v="fluxos">${ico("flow", 17)} Fluxos <span class="tg-contagem">${tg.fluxos.length}</span></button></nav><p class="tg-contexto-leg">Da primeira mensagem à renovação.</p></div>`;
}

// ---------- Robôs ----------
const kpi = (ic, rot, v) => `<div class="tg-kpi"><span class="tg-kpi-ic">${ico(ic, 20)}</span><div><small>${rot}</small><b>${v ?? "—"}</b></div></div>`;
function telaRobos() {
  if (!tg.bots.length) return `<section class="tg-vidro tg-vazio-c"><div class="tg-vazio-ic">${ico("send", 28)}</div><h2>Conecte seu primeiro bot</h2>
    <p class="tg-ajuda">Crie um bot no @BotFather, cole o token e monte o funil de vendas: planos, Pix, upsell e acesso ao grupo VIP.</p>
    <ol class="tg-passos"><li>Abra o <b>@BotFather</b> no Telegram e envie <code>/newbot</code></li><li>Copie o token que ele enviar</li><li>Cole o token aqui: o nome do bot aparece sozinho</li></ol>
    <button class="btn prim" data-tg="novobot">Conectar bot</button></section>`;
  const ativos = tg.bots.filter((b) => b.ativo).length, vendas = tg.bots.reduce((s, b) => s + (b.resumo?.vendas || 0), 0), receita = tg.bots.reduce((s, b) => s + (b.resumo?.receitaCentavos || 0), 0);
  return `<div class="tg-kpis">${kpi("bot", "Bots conectados", tg.bots.length)}${kpi("spark", "Bots ativos", ativos)}${kpi("bag", "Vendas realizadas", vendas)}${kpi("cash", "Receita total", reais(receita))}</div>
    <div class="tg-secao-topo"><div><span class="tg-assinatura">SUA OPERAÇÃO</span><h2>Cada bot, um ponto de encontro.</h2></div><span class="tg-ajuda">${tg.bots.length} de 5 bots conectados</span></div>
    <div class="tg-grid">${tg.bots.map(cartaoBot).join("")}
      <button class="tg-vidro tg-novo-cartao" data-tg="novobot"><span class="tg-mais">${ico("plus", 18)}</span><span><b>Conectar novo bot</b><small>${tg.bots.length}/5 bots utilizados</small></span></button></div>`;
}
function cartaoBot(b) {
  const r = b.resumo || {};
  return `<article class="tg-vidro tg-bot ${b.ativo ? "on" : ""}"><div class="tg-bot-topo"><div class="tg-av">${ico("bot", 20)}</div><div class="tg-bot-id"><h3>${esc(b.nome)}</h3><span class="tg-user">@${esc(b.username)}</span></div><span class="tg-chip ${b.ativo ? "on" : ""}">${b.ativo ? "Online" : "Offline"}</span></div>
    <div class="tg-mini"><div><b>${r.leads || 0}</b><small>Leads</small></div><div><b>${r.vendas || 0}</b><small>Vendas</small></div><div><b>${reais(r.receitaCentavos)}</b><small>Receita</small></div></div>
    <div class="tg-sel"><span>Fluxo</span>${menuFluxo(b)}</div>
    ${b.problemas.length ? `<p class="tg-pend">${ico("alert", 14)} <span>${esc(b.problemas[0])}${b.problemas.length > 1 ? ` <i>+${b.problemas.length - 1}</i>` : ""}</span></p>` : `<p class="tg-pend ok">${ico("check", 14)} Pronto para vender</p>`}
    <div class="tg-acoes"><button class="btn" data-tg="bot" data-id="${b.id}">Configurar</button><button class="btn ${b.ativo ? "" : "prim"}" data-tg="ligar" data-id="${b.id}" ${tg.ocupado ? "disabled" : ""}>${b.ativo ? "Desligar" : "Ativar"}</button></div></article>`;
}

function menuFluxo(b) {
  const atual = tg.fluxos.find((f) => f.id === b.fluxoId);
  const opcoes = [{ id: "", nome: "Sem fluxo" }, ...tg.fluxos];
  return `<details class="tg-dropdown" name="tg-escolher-fluxo"><summary aria-label="Fluxo de ${esc(b.nome)}"><span>${esc(atual?.nome || "Escolher fluxo")}</span>${ico("back", 14)}</summary><div class="tg-dropdown-lista" aria-label="Fluxos disponíveis">${opcoes.map((f) => `<button type="button" data-tg="escolherfluxo" data-id="${esc(b.id)}" data-fluxo="${esc(f.id)}" aria-pressed="${(b.fluxoId || "") === f.id}" ${tg.ocupado ? "disabled" : ""}><span>${esc(f.nome)}</span>${(b.fluxoId || "") === f.id ? ico("check", 14) : ""}</button>`).join("")}${tg.fluxos.length ? "" : '<p>Crie seu primeiro fluxo na aba Fluxos.</p>'}</div></details>`;
}

function telaNovoBot() {
  return `<div class="tg-vidro tg-novo"><button class="tg-voltar" data-tg="tela" data-v="robos">${ico("back", 15)} Voltar</button><h2>Conectar um bot</h2>
    <ol class="tg-passos"><li>No Telegram, abra o <b>@BotFather</b> e envie <code>/newbot</code>.</li><li>Escolha um nome e um usuário que termine em <code>bot</code>.</li><li>Copie o <b>token</b> que ele enviar e cole abaixo: o nome aparece sozinho.</li></ol>
    <div id="tgVer" class="tg-ver" hidden></div>
    <form id="tgForm" class="tg-form"><label class="tg-f"><span>Token do bot</span><input id="tgToken" type="text" autocomplete="off" spellcheck="false" placeholder="123456789:ABC-DEF…" required></label>
      <label class="tg-f"><span>Nome do bot</span><input id="tgNome" type="text" maxlength="80" placeholder="Preenchido automaticamente pelo token"></label>
      <button class="btn prim" id="tgIr" type="submit" ${tg.ocupado ? "disabled" : ""}>${tg.ocupado === "criar" ? "Conectando…" : "Conectar bot"}</button></form>
    <p class="tg-ajuda tg-ico-l">${ico("lock", 14)} O token fica criptografado no servidor e nunca é exibido de novo.</p></div>`;
}

function telaBot() {
  const b = bot(); if (!b) return "";
  const passos = [
    [true, "Bot conectado", `@${esc(b.username)}`],
    [!!b.fluxoId, "Fluxo escolhido", b.fluxoId ? esc(tg.fluxos.find((f) => f.id === b.fluxoId)?.nome || "") : "Escolha um fluxo na lista de robôs"],
    [b.adminVinculado, "Seu Telegram vinculado", b.adminVinculado ? "Dá para testar e enviar mídias pelo painel" : `Abra o bot e envie <code>/admin ${esc(b.codigoAdmin)}</code>`],
    [b.vipVinculado, "Grupo VIP vinculado", b.vipVinculado ? "Convites de uso único prontos" : `Adicione o bot como <b>administrador</b> do grupo e envie lá <code>/vincular ${esc(b.codigoAdmin)}</code>`],
    [tg.integracaoPix, "NxGate (Pix) conectada", tg.integracaoPix ? "Pronta para cobrar" : "Conecte em Integrações para cobrar por Pix"],
  ];
  return `<button class="tg-voltar" data-tg="tela" data-v="robos">${ico("back", 15)} Robôs</button>
    <div class="tg-duas"><section class="tg-vidro tg-bloco"><h3>Configuração de ${esc(b.nome)}</h3><ul class="tg-check">${passos.map(([ok, t, d]) => `<li class="${ok ? "ok" : ""}"><span>${ok ? ico("check", 13) : ""}</span><div><b>${t}</b><small>${d}</small></div></li>`).join("")}</ul></section>
    <section class="tg-vidro tg-bloco"><h3>Ações</h3><div class="tg-pilha">
      ${b.link ? `<a class="btn" href="${esc(b.link)}" target="_blank" rel="noopener noreferrer">Abrir o bot no Telegram</a>` : ""}
      <button class="btn" data-tg="testar" data-id="${b.id}" ${tg.ocupado ? "disabled" : ""}>Testar no meu Telegram</button>
      <button class="btn ${b.ativo ? "" : "prim"}" data-tg="ligar" data-id="${b.id}" ${tg.ocupado ? "disabled" : ""}>${b.ativo ? "Desligar bot" : "Ativar bot"}</button>
      <button class="btn" data-tg="codigo" data-id="${b.id}">Gerar novo código</button><button class="btn tg-perigo" data-tg="excluir" data-id="${b.id}">Excluir bot</button></div>
      ${b.problemas.length ? `<div class="tg-aviso"><b>Antes de ativar:</b><ul>${b.problemas.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}</section></div>
    <section class="tg-vidro tg-bloco"><h3>Follow-up e renovação automáticos</h3><p class="tg-ajuda">Para lembretes, downsell por tempo, renovação e expiração do VIP saírem na hora certa, chame <code>/api/telegram/cron</code> a cada minuto com o cabeçalho <code>Authorization: Bearer SEU_CRON_SECRET</code> (ex.: cron-job.org). Sem isso, essas ações só rodam uma vez por dia. Tempos abaixo de 1 minuto dependem desse relógio, exceto pausas de até 8 segundos, que são imediatas.</p></section>`;
}

// ---------- Fluxos ----------
function telaFluxos() {
  if (tg.aviso011) return configurar(tg.aviso011, "migracao-011-telegram-fluxos.sql");
  const itens = ["Boas-vindas e prévia", "3 planos (semanal, mensal, vitalício)", "Order bump no Pix", "Upsell e downsell", "Pack avulso", "Renovação da assinatura"];
  return `<section class="tg-vidro tg-destaque"><div class="tg-destaque-tx"><span class="tg-selo">${ico("spark", 14)} Pronto para usar</span><h2>Funil completo</h2><p class="tg-ajuda">Um funil inteiro já montado: é só trocar os textos e os preços, vincular o bot e ativar.</p>
      <ul class="tg-lista-ck">${itens.map((x) => `<li>${ico("check", 14)} ${x}</li>`).join("")}</ul></div>
      <button class="btn prim" data-tg="usarmodelo" ${tg.ocupado ? "disabled" : ""}>Usar este funil</button></section>
    <div class="tg-duas tg-duas-iguais">
      <form id="tgFluxoNovo" class="tg-vidro tg-bloco"><h3>Criar do zero</h3><label class="tg-f"><span>Nome do fluxo</span><input id="tgFluxoNome" maxlength="40" placeholder="Ex.: Conversão VIP" required></label><button class="btn" type="submit" ${tg.ocupado ? "disabled" : ""}>Criar fluxo vazio</button></form>
      <form id="tgImportar" class="tg-vidro tg-bloco"><h3>Importar de outro bot</h3><p class="tg-ajuda">Cole o código gerado pela extensão (STG1…) ou o JSON exportado do Telegram Desktop.</p>
        <label class="tg-f"><span>Nome do fluxo</span><input id="tgImpNome" maxlength="40" placeholder="Ex.: Funil importado" required></label>
        <textarea id="tgImpCodigo" rows="2" placeholder="STG1.eyJ2IjoxLC…" spellcheck="false" required></textarea><button class="btn" type="submit" ${tg.ocupado ? "disabled" : ""}>Importar fluxo</button></form></div>
    <h3 class="tg-sub-t">Meus fluxos <small>${tg.fluxos.length}/20</small></h3>
    <div class="tg-grid">${tg.fluxos.map(cartaoFluxo).join("") || '<p class="tg-vazio">Nenhum fluxo ainda. Use o funil completo acima.</p>'}</div>`;
}
function cartaoFluxo(f) {
  const bots = f.botIds.map((id) => tg.bots.find((b) => b.id === id)).filter(Boolean);
  return `<article class="tg-vidro tg-bot tg-fluxo"><div class="tg-bot-topo"><div class="tg-av">${ico("flow", 20)}</div><div class="tg-bot-id"><h3>${esc(f.nome)}</h3><span class="tg-user">${bots.length} bot${bots.length === 1 ? "" : "s"} vinculado${bots.length === 1 ? "" : "s"}</span></div></div>
    <p class="tg-ajuda">${bots.map((b) => "@" + esc(b.username)).join(" · ") || "Nenhum bot vinculado ainda"}</p>
    <div class="tg-mini"><div><b>${f.resumo.leads}</b><small>Leads</small></div><div><b>${f.resumo.vips}</b><small>VIPs</small></div><div><b>${reais(f.resumo.receitaCentavos)}</b><small>Receita</small></div></div>
    <div class="tg-acoes"><button class="btn prim" data-tg="editar" data-id="${f.id}">Editar fluxo</button><button class="btn tg-perigo" data-tg="rmfluxo" data-id="${f.id}" aria-label="Excluir fluxo">Excluir</button></div></article>`;
}

// ---------- Editor ----------
function configurada(id) {
  const c = tg.rasc.config, o = c.oferta;
  return { boas: c.boasVindas.length > 0, previas: c.previas.length > 0, planos: o.planos.length > 0, bump: !!o.bump.ativo, upsell: !!c.upsell.ativo, downsell: !!c.downsell.ativo, packs: o.packs.length > 0, assinatura: !!c.assinatura.renovar }[id];
}
function telaEditor() {
  const f = fluxo(); if (!f || !tg.rasc) return "";
  const todas = MENU.flatMap(([, l]) => l), atual = todas.find((s) => s[0] === tg.secao) || todas[0];
  const pend = [...new Set(f.botIds.flatMap((id) => tg.bots.find((b) => b.id === id)?.problemas || []))];
  return `<div class="tg-editor">
    <header class="tg-vidro tg-barra"><button class="btn tg-btn-ic" data-tg="tela" data-v="fluxos">${ico("back", 15)} Fluxos</button>
      <input class="tg-nome" data-nome="1" value="${esc(tg.rasc.nome)}" maxlength="40" aria-label="Nome do fluxo"><span class="tg-estado ${tg.sujo ? "sujo" : ""}" id="tgEstado">${tg.sujo ? "Alterações não salvas" : "Tudo salvo"}</span><span class="tg-espaco"></span>
      <button class="btn tg-btn-ic" data-tg="modelo">${ico("spark", 15)} Carregar funil completo</button>
      <button class="btn prim" id="tgSalvar" data-tg="salvar" ${tg.sujo && !tg.ocupado ? "" : "disabled"}>Salvar alterações</button></header>
    <div class="tg-corpo"><nav class="tg-vidro tg-nav" aria-label="Seções do fluxo">${MENU.map(([g, l]) => `<div class="tg-nav-secao"><p class="tg-grupo">${g}</p><div class="tg-trilha">${l.map(([id, nome, ic]) => { const ok = configurada(id); return `<button class="${tg.secao === id ? "sel" : ""}" data-tg="secao" data-s="${id}"><i class="tg-no">${ico(ic, 15)}</i><span>${nome}</span>${ok === true ? `<em class="on">${ico("check", 11)}</em>` : ok === false ? `<em></em>` : ""}</button>`; }).join("")}</div></div>`).join("")}</nav>
      <div class="tg-vidro tg-conteudo"><div class="tg-titulo"><h2>${atual[1]}</h2></div>
        ${tg.avisosImport.length ? `<div class="tg-aviso"><b>Importado. Revise:</b><ul>${tg.avisosImport.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
        ${pend.length && !ANALISE.includes(tg.secao) ? `<div class="tg-aviso"><b>Falta resolver para ativar:</b><ul>${pend.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
        ${secao(tg.secao, f)}</div>
      <aside class="tg-fone-box" aria-label="Prévia da conversa"><header class="tg-previa-cab"><span class="tg-assinatura">DO OUTRO LADO DA TELA</span><h3>Veja como chega.</h3><p>Prévia do conteúdo desta etapa</p></header><div class="tg-fone"><div class="tg-tela">
        <div class="tg-tela-topo"><span class="tg-tela-av">${ico("bot", 16)}</span><div><b>${esc(f.botIds.map((id) => tg.bots.find((b) => b.id === id)?.nome).find(Boolean) || "Seu bot")}</b><small>bot</small></div></div>
        <div class="tg-chat" id="tgChat"></div><div class="tg-tela-in"><span>Mensagem</span></div></div></div><p class="tg-fone-leg">Prévia ao vivo: ${esc(atual[1])}</p></aside></div></div>`;
}

const valor = (path) => path.split(".").reduce((o, k) => o?.[k], tg.rasc.config);
const mostrar = (path, t) => { const v = valor(path); return t === "reais" ? (Number(v || 0) / 100).toFixed(2).replace(".", ",") : v ?? ""; };
const entrada = (rot, path, o = {}) => `<label class="tg-f ${o.largo ? "tg-largo" : ""}"><span>${rot}</span><input data-p="${path}" data-t="${o.t || "txt"}" value="${esc(mostrar(path, o.t))}" placeholder="${esc(o.ph || "")}" ${o.attr || ""}></label>`;
const area = (rot, path, o = {}) => `<label class="tg-f tg-largo"><span>${rot}</span><textarea rows="${o.linhas || 2}" maxlength="${o.max || 2000}" data-p="${path}" data-t="txt" placeholder="${esc(o.ph || "")}">${esc(mostrar(path))}</textarea></label>`;
const chave = (rot, path, dica = "") => `<label class="tg-sw tg-largo"><input type="checkbox" data-p="${path}" data-t="bool" ${valor(path) ? "checked" : ""}><i></i><span>${rot}${dica ? `<small>${dica}</small>` : ""}</span></label>`;
const dica = (t) => `<p class="tg-dica">${t}</p>`;
const VARS = dica("Variáveis nos textos: <code>{nome}</code> primeiro nome · <code>{valor}</code> preço · <code>{link}</code> convite do VIP · <code>{suporte}</code> seu @ de suporte");

// Tempo com unidade: segundos, minutos, horas ou dias (o valor guardado é sempre em segundos).
const UNID = [["segundos", 1], ["minutos", 60], ["horas", 3600], ["dias", 86400]];
const melhorUnid = (s) => s && s % 86400 === 0 ? 3 : s && s % 3600 === 0 ? 2 : s && s % 60 === 0 ? 1 : 0;
const duracao = (rot, path, o = {}) => { const s = Number(valor(path) || 0), u = melhorUnid(s); return `<label class="tg-f ${o.largo ? "tg-largo" : ""}"><span>${rot}</span><div class="tg-dur"><input type="number" min="${o.zero ? 0 : 1}" data-dur="${path}" data-zero="${o.zero ? 1 : ""}" value="${s ? s / UNID[u][1] : o.zero ? 0 : 1}"><select data-dur-u="${path}">${UNID.map(([n], i) => `<option value="${i}" ${i === u ? "selected" : ""}>${n}</option>`).join("")}</select></div></label>`; };
const fmtDur = (s) => { s = Number(s) || 0; return s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : s < 86400 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} d`; };

function secao(s, f) {
  const c = tg.rasc.config;
  if (s === "bots") return secBots(f);
  if (s === "boas") return `${dica("A primeira coisa que a pessoa recebe quando envia /start. Combine mensagens, mídias e pausas (de segundos a dias).")}${passos("boasVindas")}${VARS}`;
  if (s === "previas") return `${dica("Mostre uma amostra do conteúdo antes de apresentar os planos. Chega depois das boas-vindas.")}${passos("previas")}`;
  if (s === "planos") return secPlanos(c);
  if (s === "packs") return `${dica("Conteúdos vendidos avulsos. Aparecem no mesmo menu dos planos e são entregues assim que o Pix é pago.")}
    <div class="tg-lista">${c.oferta.packs.map((p, i) => `<article class="tg-item"><header><b>Pack ${i + 1}</b>${mover("oferta.packs", i, c.oferta.packs.length)}</header><div class="tg-campos">
      ${entrada("Nome", `oferta.packs.${i}.nome`, { ph: "Ex.: Pack de fotos" })}${entrada("Valor (R$)", `oferta.packs.${i}.centavos`, { t: "reais", attr: 'inputmode="decimal"' })}
      ${area("Mensagem de entrega", `oferta.packs.${i}.texto`, { ph: "Texto enviado depois do pagamento" })}<div class="tg-largo">${midias(`oferta.packs.${i}.midias`, "Mídias entregues")}</div></div></article>`).join("")}</div>
    ${c.oferta.packs.length < 8 ? botaoAdd("oferta.packs", "pack", "+ Adicionar pack") : ""}`;
  if (s === "bump") return `${dica("Uma oferta extra feita no momento da compra: a pessoa escolhe o plano e o bot pergunta se quer adicionar o bônus ao mesmo Pix.")}
    <div class="tg-campos">${chave("Ativar order bump", "oferta.bump.ativo")}${c.oferta.bump.ativo ? `${entrada("Nome do bônus", "oferta.bump.nome", { ph: "Ex.: Pack bônus" })}${entrada("Valor adicional (R$)", "oferta.bump.centavos", { t: "reais", attr: 'inputmode="decimal"' })}
      ${area("Pergunta ao cliente", "oferta.bump.texto", { ph: "Quer levar também o Pack bônus por {valor}?" })}${area("Mensagem de entrega", "oferta.bump.entrega", { ph: "Aqui está o seu bônus" })}<div class="tg-largo">${midias("oferta.bump.midias", "Mídias entregues")}</div>` : ""}</div>`;
  if (s === "upsell" || s === "downsell") return secExtra(s, c);
  if (s === "assinatura") return `${dica("A duração vem do plano escolhido. Aqui você liga o aviso de renovação: antes de vencer, o bot envia um novo Pix; ao pagar, o acesso é estendido. Quem deixa vencer é removido do grupo.")}
    <div class="tg-campos">${chave("Avisar e cobrar a renovação", "assinatura.renovar")}${c.assinatura.renovar ? `${entrada("Avisar quantos dias antes", "assinatura.avisoDias", { t: "int", attr: 'type="number" min="1" max="30"' })}${area("Mensagem de renovação", "assinatura.texto", { ph: "Seu acesso VIP vence em breve. Renove agora com o Pix abaixo:" })}` : ""}
      ${area("Mensagem quando o acesso expira", "mensagemExpirou", { max: 1000 })}</div>`;
  return analiseSecao(s);
}

function passos(caminho) {
  const l = valor(caminho) || [];
  return `<div class="tg-lista">${l.map((e, i) => `<article class="tg-item"><header>${ico(e.tipo === "mensagem" ? "chat" : e.tipo === "midia" ? "image" : "clock", 17)}<b>${e.tipo === "mensagem" ? "Mensagem" : e.tipo === "midia" ? "Foto, vídeo ou áudio" : "Pausa"}</b>${mover(caminho, i, l.length)}</header>
    <div class="tg-campos">${e.tipo === "mensagem" ? area("Texto", `${caminho}.${i}.texto`, { max: 4000, ph: "Escreva a mensagem…" }) : e.tipo === "espera" ? duracao("Esperar", `${caminho}.${i}.segundos`) : `${midiaCampos(`${caminho}.${i}.midia`, e.midia)}${area("Legenda (opcional)", `${caminho}.${i}.texto`, { max: 1024 })}`}</div></article>`).join("") || '<p class="tg-vazio">Nada aqui ainda.</p>'}</div>
    <div class="tg-add-linha"><button class="btn" data-tg="add" data-lista="${caminho}" data-novo="msg">+ Mensagem</button><button class="btn" data-tg="add" data-lista="${caminho}" data-novo="midia">+ Mídia</button><button class="btn" data-tg="add" data-lista="${caminho}" data-novo="espera">+ Pausa</button></div>`;
}
const mover = (lista, i, n) => `<span class="tg-espaco"></span><button class="btn sm" data-tg="mv" data-lista="${lista}" data-i="${i}" data-d="-1" ${i === 0 ? "disabled" : ""} aria-label="Subir">↑</button><button class="btn sm" data-tg="mv" data-lista="${lista}" data-i="${i}" data-d="1" ${i === n - 1 ? "disabled" : ""} aria-label="Descer">↓</button><button class="btn sm tg-perigo" data-tg="rm" data-lista="${lista}" data-i="${i}" aria-label="Remover">Remover</button>`;
const botaoAdd = (lista, novo, rot) => `<div class="tg-add-linha"><button class="btn" data-tg="add" data-lista="${lista}" data-novo="${novo}">${rot}</button></div>`;

function midiaCampos(path, m) {
  return `<label class="tg-f"><span>Tipo</span><select data-p="${path}.tipo" data-t="midiatipo">${[["foto", "Foto"], ["video", "Vídeo"], ["audio", "Áudio"], ["documento", "Arquivo"]].map(([v, n]) => `<option value="${v}" ${m.tipo === v ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <label class="tg-f"><span>Link público (https)</span><input data-p="${path}.url" data-t="midiaurl" value="${esc(m.url)}" placeholder="https://…/video.mp4"></label>
    <label class="tg-envio tg-largo"><span>${m.fileId ? `${ico("check", 15)} Arquivo enviado. Trocar` : `${ico("clip", 15)} Ou envie o arquivo do computador`}</span><input type="file" data-up="${path}" accept="image/*,video/*,audio/*,.pdf,.zip"></label>`;
}
function midias(lista, rot) {
  const l = valor(lista) || [];
  return `<div class="tg-sub"><b>${rot}</b>${l.map((m, i) => `<div class="tg-midia"><div class="tg-campos">${midiaCampos(`${lista}.${i}`, m)}</div><button class="btn sm tg-perigo" data-tg="rm" data-lista="${lista}" data-i="${i}" aria-label="Remover mídia">×</button></div>`).join("")}${l.length < 10 ? `<button class="btn sm" data-tg="add" data-lista="${lista}" data-novo="midiaitem">+ Mídia</button>` : ""}</div>`;
}
function followups(lista) {
  const l = valor(lista) || [];
  return `<div class="tg-sub"><b>Follow-up</b><small>Mensagens enviadas se a pessoa não agir. Se houver Pix aberto, ele é reenviado junto.</small>${l.map((x, i) => `<div class="tg-fu">${duracao("Depois de", `${lista}.${i}.segundos`)}<label class="tg-f"><span>Mensagem</span><input data-p="${lista}.${i}.texto" data-t="txt" value="${esc(x.texto)}" placeholder="Mensagem de lembrete" maxlength="1000"></label><button class="btn sm tg-perigo" data-tg="rm" data-lista="${lista}" data-i="${i}" aria-label="Remover">×</button></div>`).join("")}${l.length < 6 ? `<button class="btn sm" data-tg="add" data-lista="${lista}" data-novo="follow">+ Follow-up</button>` : ""}</div>`;
}

function secPlanos(c) {
  const o = c.oferta;
  return `${dica("A vitrine de vendas: o bot apresenta os planos em botões, gera o Pix do plano escolhido e libera o grupo VIP depois da confirmação do pagamento.")}
    <div class="tg-campos">${area("Mensagem que apresenta os planos", "oferta.texto", { ph: "Escolha o seu acesso:" })}${area("Mensagem acima do Pix", "oferta.textoPix", { ph: "Pague o Pix abaixo e o acesso é liberado na hora." })}
      ${area("Mensagem ao pagar (com o convite)", "oferta.aoPagar", { linhas: 3, ph: "Pagamento confirmado! Entre no grupo: {link}" })}</div>
    <div class="tg-lista">${o.planos.map((p, i) => `<article class="tg-item"><header><b>Plano ${i + 1}</b>${mover("oferta.planos", i, o.planos.length)}</header><div class="tg-campos tg-tres">
      ${entrada("Nome", `oferta.planos.${i}.nome`, { ph: "Ex.: VIP mensal" })}${entrada("Valor (R$)", `oferta.planos.${i}.centavos`, { t: "reais", attr: 'inputmode="decimal"' })}${entrada("Duração (dias, 0 = vitalício)", `oferta.planos.${i}.dias`, { t: "int", attr: 'type="number" min="0" max="3650"' })}</div></article>`).join("")}</div>
    ${o.planos.length < 8 ? botaoAdd("oferta.planos", "plano", "+ Adicionar plano") : ""}${followups("oferta.followups")}${VARS}`;
}

function secExtra(s, c) {
  const x = c[s], d = s === "upsell";
  return `${dica(d ? "Depois do pagamento do plano, o bot oferece algo a mais. Se a pessoa aceitar, gera um novo Pix e entrega na hora." : "A oferta menor, para quem não comprou. Aparece para quem recusou o upsell e, se você quiser, para quem não pagou a oferta principal a tempo.")}
    <div class="tg-campos">${chave(`Ativar ${d ? "upsell" : "downsell"}`, `${s}.ativo`)}${x.ativo ? `${entrada("Nome da oferta", `${s}.nome`, { ph: "Ex.: Pacote extra" })}${entrada("Valor (R$)", `${s}.centavos`, { t: "reais", attr: 'inputmode="decimal"' })}
      ${area("Mensagem da oferta", `${s}.texto`, { ph: "Quer levar o pacote extra por {valor}?" })}${entrada("Botão de aceitar", `${s}.botaoSim`, { ph: "Quero! (preço)" })}${entrada("Botão de recusar", `${s}.botaoNao`, { ph: "Agora não" })}
      ${d ? "" : duracao("Oferecer também a quem não pagar em (0 = só quem recusar o upsell)", "downsell.aposSeg", { zero: true, largo: true })}
      ${area("Mensagem de entrega", `${s}.entrega`, { ph: "Aqui está o seu conteúdo" })}<div class="tg-largo">${midias(`${s}.midias`, "Mídias entregues")}</div><div class="tg-largo">${followups(`${s}.followups`)}</div>` : ""}</div>`;
}

function secBots(f) {
  const ligados = f.botIds.map((id) => tg.bots.find((b) => b.id === id)).filter(Boolean), livres = tg.bots.filter((b) => b.fluxoId !== f.id);
  return `<div class="tg-kpis">${kpi("users", "Leads", f.resumo.leads)}${kpi("crown", "VIPs ativos", f.resumo.vips)}${kpi("bag", "Vendas", f.resumo.vendas)}${kpi("cash", "Receita", reais(f.resumo.receitaCentavos))}</div>
    <h3 class="tg-sub-t">Bots vinculados <small>${ligados.length}/5</small></h3>
    <div class="tg-lista">${ligados.map((b) => `<div class="tg-linha-bot"><div class="tg-av">${ico("bot", 20)}</div><div><b>${esc(b.nome)}</b><small>@${esc(b.username)}</small></div><span class="tg-chip ${b.ativo ? "on" : ""}">${b.ativo ? "Online" : "Offline"}</span><span class="tg-espaco"></span><button class="btn sm" data-tg="bot" data-id="${b.id}">Configurar</button><button class="btn sm" data-tg="desvincular" data-id="${b.id}">Remover do fluxo</button></div>`).join("") || '<p class="tg-vazio">Nenhum bot usa este fluxo ainda.</p>'}</div>
    ${livres.length ? `<div class="tg-linha"><select id="tgAddBot">${livres.map((b) => `<option value="${b.id}">${esc(b.nome)} · @${esc(b.username)}</option>`).join("")}</select><button class="btn prim" data-tg="vincular">Vincular ao fluxo</button></div>` : `<p class="tg-dica">Todos os seus bots já usam este fluxo. Conecte outro na aba Robôs.</p>`}
    <div class="tg-campos">${entrada("Seu @ de suporte (opcional)", "suporte", { ph: "@seusuporte", largo: true })}</div>${dica("Use <code>{suporte}</code> nos textos para mostrar o seu contato.")}`;
}

// ---------- prévia no celular ----------
const NOME_MIDIA = { foto: "Foto", video: "Vídeo", audio: "Áudio", documento: "Arquivo" }, ICO_MIDIA = { foto: "image", video: "video", audio: "audio", documento: "file" };
function bolhasDe(sec) {
  const c = tg.rasc.config, o = c.oferta, b = o.bump;
  const doPasso = (l) => (l || []).map((e) => e.tipo === "mensagem" ? { x: e.texto } : e.tipo === "midia" ? { x: e.texto, midia: e.midia?.tipo || "foto" } : { pausa: e.segundos ?? e.minutos * 60 });
  const menu = (soPacks) => [{ x: o.texto || "Escolha uma opção:", botoes: [...(soPacks ? [] : o.planos.map((p) => `${p.nome || "Plano"} — ${reais(p.centavos)}${p.dias ? ` (${p.dias} dias)` : ""}`)), ...o.packs.map((p) => `${p.nome || "Pack"} — ${reais(p.centavos)}`)] }];
  const pix = (v) => [{ x: o.textoPix || "Para liberar o acesso, pague o Pix abaixo.", pix: reais(v), botoes: ["Já paguei"] }];
  const extra = (k) => { const x = c[k]; return x.ativo ? [{ x: x.texto, valor: reais(x.centavos), botoes: [x.botaoSim || `Quero! (${reais(x.centavos)})`, x.botaoNao || "Agora não"] }, ...(x.entrega ? [{ x: x.entrega }] : []), ...(x.midias || []).map((m) => ({ midia: m.tipo }))] : []; };
  const bump = b.ativo ? [{ x: b.texto, valor: reais(b.centavos), botoes: [`Sim, adicionar (+${reais(b.centavos)})`, "Não, obrigado"] }, ...(b.entrega ? [{ x: b.entrega }] : [])] : [];
  const planos = [...menu(false), ...pix(o.planos[0]?.centavos || 0), { x: o.aoPagar || "Pagamento confirmado! Seu acesso: {link}" }];
  const packs = o.packs.length ? [...menu(true), ...o.packs.slice(0, 1).flatMap((p) => [{ x: p.texto }, ...(p.midias || []).map((m) => ({ midia: m.tipo }))])] : [];
  const assin = c.assinatura.renovar ? [{ x: c.assinatura.texto || "Seu acesso VIP vence em breve. Renove agora:", pix: reais(o.planos[0]?.centavos || 0), botoes: ["Já paguei"] }, { x: c.mensagemExpirou }] : [];
  const mapa = { boas: doPasso(c.boasVindas), previas: doPasso(c.previas), planos, bump, upsell: extra("upsell"), downsell: extra("downsell"), packs, assinatura: assin };
  if (mapa[sec]) return mapa[sec];
  return [...mapa.boas, ...mapa.previas, ...(o.planos.length ? planos : []), ...bump.slice(0, 1), ...mapa.upsell.slice(0, 1)]; // visão geral da jornada
}
const subst = (t, b = {}) => String(t || "").replace(/\{nome\}/g, "Maria").replace(/\{valor\}/g, b.valor || b.pix || "R$ 49,90").replace(/\{link\}/g, "t.me/+Ab12Cd").replace(/\{suporte\}/g, tg.rasc?.config.suporte || "@suporte");
function atualizarFone() {
  const el = document.getElementById("tgChat"); if (!el || !tg.rasc) return;
  const lista = bolhasDe(tg.secao), hora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  el.innerHTML = lista.length ? `<div class="tg-dia">Hoje</div>${lista.map((b) => b.pausa !== undefined ? `<div class="tg-pausa">${ico("clock", 12)} aguarda ${fmtDur(b.pausa)}</div>`
    : `<div class="tg-bolha"><div class="tg-bolha-c">${b.midia ? `<div class="tg-bmidia">${ico(ICO_MIDIA[b.midia] || "image", 26)}<small>${NOME_MIDIA[b.midia] || "Mídia"}</small></div>` : ""}${b.x ? `<p>${esc(subst(b.x, b))}</p>` : ""}${b.pix ? `<p class="tg-pixv"><b>Valor:</b> ${esc(b.pix)}</p><code>00020126580014BR.GOV.BCB.PIX0136a1b2c3d4…</code>` : ""}<span class="tg-h">${hora}</span></div>${b.botoes?.length ? `<div class="tg-bbtn">${b.botoes.map((x) => `<span>${esc(subst(x, b))}</span>`).join("")}</div>` : ""}</div>`).join("")}`
    : `<div class="tg-fone-vazio">Nada para mostrar ainda.<br>Preencha esta seção.</div>`;
  el.scrollTop = el.scrollHeight;
}

// ---------- análises ----------
function analiseSecao(s) {
  const a = tg.analise;
  const topo = `<div class="tg-linha"><button class="btn sm tg-btn-ic" data-tg="atualizar">${ico("refresh", 14)} Atualizar</button></div>`;
  if (!a) return '<p class="tg-vazio">Carregando…</p>';
  if (s === "pagamentos") return `${topo}<div class="tg-kpis">${kpi("cash", "Receita", reais(a.resumo.receitaCentavos))}${kpi("bag", "Vendas", a.resumo.vendas)}${kpi("clock", "Aguardando Pix", a.resumo.aguardando)}${kpi("crown", "VIPs ativos", a.resumo.vips)}</div>
    ${tabela(["Cliente", "Valor", "Situação", "Data"], a.pagamentos.map((p) => [`${esc(p.nome)}${p.username ? ` <small>@${esc(p.username)}</small>` : ""}${p.renovacao ? ' <em class="tg-tag">renovação</em>' : ""}`, reais(p.centavos), `<span class="tg-st tg-st-${p.status === "paid" ? "fim" : "pix"}">${p.status === "paid" ? "Pago" : "Aguardando"}</span>`, data(p.pagoEm || p.criadoEm)]), "Nenhuma cobrança ainda.")}`;
  if (s === "top") return `${topo}${tabela(["#", "Cliente", "Total pago", "Compras", "Acesso até"], a.ranking.map((r, i) => [i + 1, `${esc(r.nome)}${r.username ? ` <small>@${esc(r.username)}</small>` : ""}`, `<b>${reais(r.totalCentavos)}</b>`, r.compras, r.ativo ? (r.vipExpiraEm ? data(r.vipExpiraEm) : "Vitalício") : "Sem acesso"]), "Ainda não há compradores.")}`;
  if (s === "botoes") { const max = Math.max(1, ...a.botoes.map((b) => b.cliques)); return `${topo}<div class="tg-barras">${a.botoes.map((b) => `<div class="tg-barra-l"><span>${esc(b.nome)}</span><div><i style="width:${Math.round(b.cliques / max * 100)}%"></i></div><b>${b.cliques}</b></div>`).join("") || '<p class="tg-vazio">Nenhum clique registrado ainda.</p>'}</div>`; }
  const max = Math.max(1, a.conversoes[0]?.total || 1);
  return `${topo}<div class="tg-funil">${a.conversoes.map((c, i) => `<div class="tg-etapa-f"><div class="tg-fb" style="width:${Math.max(8, Math.round(c.total / max * 100))}%"><b>${c.total}</b></div><span>${esc(c.nome)}${i ? ` <small>${Math.round(c.total / max * 100)}%</small>` : ""}</span></div>`).join("")}</div>
    <h3 class="tg-sub-t">Contatos</h3>${tabela(["Contato", "Situação", "Etapa", "Último movimento"], a.leads.map((l) => [`${esc(l.nome || "—")}${l.username ? ` <small>@${esc(l.username)}</small>` : ""}`, `<span class="tg-st tg-st-${l.status}">${STATUS[l.status] || l.status}</span>${l.erro ? ` <small class="tg-erro">${esc(l.erro)}</small>` : ""}`, l.etapa, data(l.atualizadoEm)]), "Ninguém falou com o bot ainda.")}`;
}
const tabela = (cab, linhas, vazio) => `<div class="tg-vidro tg-tabela"><table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${cab.length}">${vazio}</td></tr>`}</tbody></table></div>`;

// ---------- eventos ----------
function ligar(raiz, S, api, aviso) {
  raiz.onclick = (e) => { raiz.querySelectorAll(".tg-dropdown[open]").forEach((menu) => { if (!menu.contains(e.target)) menu.open = false; }); return acao(e, S, api, aviso); };
  raiz.onkeydown = (e) => { if (e.key === "Escape") { const menu = e.target.closest(".tg-dropdown[open]"); if (menu) { menu.open = false; menu.querySelector("summary").focus(); e.preventDefault(); } } };
  raiz.onchange = (e) => mudou(e, S, api, aviso, true);
  raiz.oninput = (e) => { if (e.target.id === "tgToken") return reconhecer(api); if (e.target.id === "tgNome") e.target.dataset.mexeu = "1"; mudou(e, S, api, aviso, false); };
  raiz.onsubmit = (e) => { e.preventDefault(); const id = e.target.id; if (id === "tgForm") criarBot(S, api, aviso); if (id === "tgFluxoNovo") criarFluxo(S, api, aviso, { nome: document.getElementById("tgFluxoNome").value.trim() }); if (id === "tgImportar") importar(S, api, aviso); };
}
const sujar = () => { tg.sujo = true; const el = document.getElementById("tgEstado"), b = document.getElementById("tgSalvar"); if (el) { el.textContent = "Alterações não salvas"; el.classList.add("sujo"); } if (b) b.disabled = false; atualizarFone(); };
function definir(path, v) { const ks = path.split("."), ult = ks.pop(); ks.reduce((o, k) => o[k], tg.rasc.config)[ult] = v; }

function mudou(e, S, api, aviso, final) {
  const t = e.target;
  if (t.matches("[data-tg-fluxo]") && final) return ligarFluxo(S, api, aviso, t.dataset.tgFluxo, t.value || null);
  if (t.dataset.nome) { tg.rasc.nome = t.value; return sujar(); }
  if (t.dataset.up !== undefined) { if (final && t.files?.[0]) enviarArquivo(t, S, api, aviso); return; }
  if (!tg.rasc) return;
  if (t.dataset.dur !== undefined || t.dataset.durU !== undefined) { // tempo com unidade
    const path = t.dataset.dur ?? t.dataset.durU, caixa = t.closest(".tg-dur"), n = Number(caixa.querySelector("[data-dur]").value) || 0, u = Number(caixa.querySelector("[data-dur-u]").value);
    definir(path, Math.max(caixa.querySelector("[data-dur]").dataset.zero ? 0 : 1, Math.round(n * UNID[u][1]))); sujar();
    if (t.dataset.durU !== undefined && final) desenhar(S, api, aviso);
    return;
  }
  const p = t.dataset.p; if (!p) return;
  const k = t.dataset.t;
  if (k === "bool") { if (!final) return; definir(p, t.checked); sujar(); return desenhar(S, api, aviso); }
  if (k === "reais") definir(p, Math.max(100, Math.round((parseFloat(String(t.value).replace(/\./g, "").replace(",", ".")) || 0) * 100)));
  else if (k === "int") definir(p, Math.max(0, Math.round(Number(t.value) || 0)));
  else if (k === "midiatipo") { definir(p, t.value); definir(p.replace(/\.tipo$/, ".fileId"), ""); if (final) { sujar(); return desenhar(S, api, aviso); } }
  else if (k === "midiaurl") { definir(p, t.value); if (t.value) definir(p.replace(/\.url$/, ".fileId"), ""); }
  else definir(p, t.value);
  sujar();
}

const NOVO = {
  msg: () => ({ tipo: "mensagem", texto: "" }), midia: () => ({ tipo: "midia", texto: "", midia: { tipo: "foto", url: "", fileId: "" } }), espera: () => ({ tipo: "espera", segundos: 10 }),
  plano: () => ({ id: rid("p"), nome: "", centavos: 4990, dias: 30 }), pack: () => ({ id: rid("k"), nome: "", centavos: 1990, texto: "", midias: [] }),
  midiaitem: () => ({ tipo: "foto", url: "", fileId: "" }), follow: () => ({ segundos: 1800, texto: "" }),
};

async function acao(e, S, api, aviso) {
  const el = e.target.closest("[data-tg]"); if (!el) return;
  const a = el.dataset.tg, id = el.dataset.id, redesenha = () => desenhar(S, api, aviso);
  if (a === "escolherfluxo") { if (tg.ocupado) return; el.closest("details").open = false; if ((tg.bots.find((b) => b.id === id)?.fluxoId || "") === el.dataset.fluxo) return; return ligarFluxo(S, api, aviso, id, el.dataset.fluxo || null); }
  if (a === "recarregar") { tg.carregado = false; return montarTelegram(S, api, aviso); }
  if (a === "tela") { if (tg.sujo && tg.tela === "editor" && !confirm("Há alterações não salvas neste fluxo. Sair mesmo assim?")) return; tg.tela = el.dataset.v; tg.sujo = false; tg.analise = null; tg.avisosImport = []; return redesenha(); }
  if (a === "novobot") { tg.tela = "novobot"; return redesenha(); }
  if (a === "bot") { tg.botId = id; tg.tela = "bot"; return redesenha(); }
  if (a === "editar") return abrirEditor(S, api, aviso, id);
  if (a === "secao") { tg.secao = el.dataset.s; redesenha(); if (ANALISE.includes(tg.secao) && !tg.analise) await carregarAnalise(S, api, aviso); return; }
  if (a === "atualizar") { tg.analise = null; redesenha(); return carregarAnalise(S, api, aviso); }
  if (a === "add") { valor(el.dataset.lista).push(NOVO[el.dataset.novo]()); sujar(); return redesenha(); }
  if (a === "rm") { valor(el.dataset.lista).splice(Number(el.dataset.i), 1); sujar(); return redesenha(); }
  if (a === "mv") { const l = valor(el.dataset.lista), i = Number(el.dataset.i), j = i + Number(el.dataset.d); if (l[j]) { [l[i], l[j]] = [l[j], l[i]]; sujar(); redesenha(); } return; }
  if (a === "salvar") return atualizar(S, api, aviso, () => gravar(api), "Fluxo salvo.");
  if (a === "usarmodelo") return criarFluxo(S, api, aviso, { nome: "Funil completo", modelo: true });
  if (a === "modelo") { if (tg.sujo || valor("boasVindas").length || valor("oferta.planos").length) if (!confirm("Isto substitui o conteúdo atual deste fluxo pelo funil completo de exemplo. Continuar?")) return; return atualizar(S, api, aviso, async () => { const r = await api("telegram/modelo"); tg.rasc.config = r.config; tg.sujo = true; }, "Funil completo carregado. Salve para guardar."); }
  if (a === "vincular") { const v = document.getElementById("tgAddBot")?.value; return v && ligarFluxo(S, api, aviso, v, tg.fluxoId); }
  if (a === "desvincular") return ligarFluxo(S, api, aviso, id, null);
  if (a === "ligar") return atualizar(S, api, aviso, async () => { const b = tg.bots.find((x) => x.id === id); await api(`telegram/bots/${id}`, { metodo: "PUT", corpo: { ativo: !b.ativo } }); await carregar(api); }, "Pronto!");
  if (a === "testar") return atualizar(S, api, aviso, () => api(`telegram/bots/${id}/testar`, { metodo: "POST", corpo: {} }), "Funil enviado para o seu Telegram.");
  if (a === "codigo") { if (!confirm("Gerar um novo código desvincula o seu Telegram deste bot. Continuar?")) return; return atualizar(S, api, aviso, async () => { await api(`telegram/bots/${id}/codigo`, { metodo: "POST", corpo: {} }); await carregar(api); }); }
  if (a === "excluir") { const b = tg.bots.find((x) => x.id === id); if (!confirm(`Excluir o bot “${b.nome}” e todos os contatos dele?`)) return; return atualizar(S, api, aviso, async () => { await api(`telegram/bots/${id}`, { metodo: "DELETE" }); tg.tela = "robos"; await carregar(api); }, "Bot excluído."); }
  if (a === "rmfluxo") { const f = tg.fluxos.find((x) => x.id === id); if (!confirm(`Excluir o fluxo “${f.nome}”? Os bots ligados a ele serão desligados.`)) return; return atualizar(S, api, aviso, async () => { await api(`telegram/fluxos/${id}`, { metodo: "DELETE" }); await carregar(api); }, "Fluxo excluído."); }
}
function abrirEditor(S, api, aviso, id) {
  tg.fluxoId = id; tg.rasc = JSON.parse(JSON.stringify({ nome: fluxo().nome, config: fluxo().config })); tg.sujo = false; tg.secao = "bots"; tg.analise = null; tg.tela = "editor"; desenhar(S, api, aviso);
}

async function atualizar(S, api, aviso, fn, ok) {
  tg.ocupado = "x"; desenhar(S, api, aviso);
  try { await fn(); if (ok) aviso(ok); } catch (e) { aviso(e.message, true); }
  tg.ocupado = ""; desenhar(S, api, aviso);
}
async function gravar(api) {
  const r = await api(`telegram/fluxos/${tg.fluxoId}`, { metodo: "PUT", corpo: { nome: tg.rasc.nome, config: tg.rasc.config } });
  await carregar(api); tg.rasc = JSON.parse(JSON.stringify({ nome: r.fluxo.nome, config: r.fluxo.config })); tg.sujo = false; tg.avisosImport = [];
}
async function ligarFluxo(S, api, aviso, botId, fluxoId) {
  return atualizar(S, api, aviso, async () => { await api(`telegram/bots/${botId}`, { metodo: "PUT", corpo: { fluxoId } }); await carregar(api); }, fluxoId ? "Bot vinculado ao fluxo." : "Bot desvinculado.");
}
async function carregarAnalise(S, api, aviso) {
  try { tg.analise = await api(`telegram/fluxos/${tg.fluxoId}/analise`); } catch (e) { aviso(e.message, true); tg.analise = { resumo: { leads: 0, vips: 0, vendas: 0, receitaCentavos: 0, aguardando: 0 }, conversoes: [], botoes: [], ranking: [], pagamentos: [], leads: [] }; }
  desenhar(S, api, aviso);
}

async function criarFluxo(S, api, aviso, corpo) {
  return atualizar(S, api, aviso, async () => { const r = await api("telegram/fluxos", { metodo: "POST", corpo }); await carregar(api); abrirEditorSilencioso(r.fluxo.id, corpo.modelo ? [] : []); }, corpo.modelo ? "Funil completo criado. Vincule um bot, ajuste os textos e salve." : "Fluxo criado.");
}
function abrirEditorSilencioso(id, avisos) { tg.fluxoId = id; tg.rasc = JSON.parse(JSON.stringify({ nome: fluxo().nome, config: fluxo().config })); tg.sujo = false; tg.secao = "bots"; tg.analise = null; tg.avisosImport = avisos; tg.tela = "editor"; }

// Importa um fluxo capturado de outro bot (código da extensão ou JSON exportado do Telegram Desktop).
async function importar(S, api, aviso) {
  const nome = document.getElementById("tgImpNome").value.trim(), codigo = document.getElementById("tgImpCodigo").value;
  let conv; try { conv = converter(lerEntrada(codigo)); } catch (e) { return aviso(e.message, true); }
  return atualizar(S, api, aviso, async () => { const r = await api("telegram/fluxos", { metodo: "POST", corpo: { nome, config: { versao: 2, ...conv.config } } }); await carregar(api); abrirEditorSilencioso(r.fluxo.id, conv.avisos); }, "Fluxo importado. Revise as seções.");
}

async function criarBot(S, api, aviso) {
  const token = document.getElementById("tgToken").value.trim(), nome = document.getElementById("tgNome").value.trim();
  return atualizar(S, api, aviso, async () => { const r = await api("telegram/bots", { metodo: "POST", corpo: { token, nome } }); await carregar(api); tg.botId = r.bot.id; tg.tela = "bot"; }, "Bot conectado! Escolha um fluxo para ele.");
}

async function enviarArquivo(input, S, api, aviso) {
  const file = input.files[0], path = input.dataset.up, m = valor(path);
  const b = tg.bots.find((x) => x.fluxoId === tg.fluxoId && x.adminVinculado) || tg.bots.find((x) => x.adminVinculado);
  if (!b) return aviso("Para enviar arquivos, abra o seu bot no Telegram e envie /admin CÓDIGO (o código está em Robôs, Configurar). Ou cole um link público.", true);
  if (file.size > 48 * 1024 * 1024) return aviso("Arquivos grandes: use o campo de link. O envio direto funciona até cerca de 4 MB na versão publicada.", true);
  input.disabled = true;
  try {
    const r = await api(`telegram/bots/${b.id}/midia?tipo=${m.tipo}&nome=${encodeURIComponent(file.name)}`, { metodo: "POST", bruto: file, tipo: file.type || "application/octet-stream" });
    m.fileId = r.fileId; m.url = ""; sujar(); aviso("Arquivo enviado ao Telegram.");
  } catch (e) { aviso(e.message, true); }
  desenhar(S, api, aviso);
}

// Ao colar o token, confere no Telegram e mostra nome e @ do bot na hora.
let tempoVer = 0, seqVer = 0;
function reconhecer(api) {
  const campoTok = document.getElementById("tgToken"), caixa = document.getElementById("tgVer"), nome = document.getElementById("tgNome");
  if (!campoTok || !caixa) return;
  const token = campoTok.value.trim(), eu = ++seqVer;
  clearTimeout(tempoVer); caixa.hidden = true;
  if (!/^\d{6,12}:[A-Za-z0-9_-]{30,50}$/.test(token)) return;
  caixa.hidden = false; caixa.className = "tg-ver"; caixa.innerHTML = `<span class="tg-ver-ic">…</span><div><b>Verificando token…</b></div>`;
  tempoVer = setTimeout(async () => {
    try {
      const r = await api("telegram/verificar", { metodo: "POST", corpo: { token } });
      if (eu !== seqVer) return;
      caixa.className = "tg-ver ok"; caixa.innerHTML = `<span class="tg-ver-ic">${ico("check", 18)}</span><div><b>${esc(r.nome || r.username)} <em>Token válido</em></b><small>@${esc(r.username)}</small></div>`;
      if (nome && !nome.dataset.mexeu) nome.value = r.nome || r.username;
    } catch (e) {
      if (eu !== seqVer) return;
      caixa.className = "tg-ver erro"; caixa.innerHTML = `<span class="tg-ver-ic">!</span><div><b>Token não reconhecido</b><small>${esc(e.message)}</small></div>`;
    }
  }, 350);
}
