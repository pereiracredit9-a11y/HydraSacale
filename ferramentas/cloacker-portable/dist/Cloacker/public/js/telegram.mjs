import {vBotaoPreviaTelegram} from './telegram-preview.mjs';
import {organizar} from './grafo-layout.mjs';
import {escreverZip} from './zip-escrever.mjs';
import {montarSequencia,funilDoFluxo,PADRAO as SEQ_PADRAO} from './telegram-sequencia.mjs';
import {reciclarFluxo,midiasDoFluxo,arrobaSemelhante} from './telegram-reciclar.mjs';
import {IDIOMAS,MOEDAS,dinheiro,localeDe} from './telegram-idiomas.mjs?v=4.192.0';
import {mascote} from './mascote.mjs?v=4.191.0';
import {lerZip} from './zip-leitor.mjs';
import {vEntregavel,normalizarEntregavel,bolhasEntregavel} from './telegram-entregavel.mjs';
import {vCobrancasProntas,cobrancasDoFluxo} from './telegram-cobrancas-auto.mjs';
import {vRemarketing,vPreviaRemarketing,vContatosRemarketing,contatosRemarketing,publicoRemarketing} from './telegram-remarketing.mjs';
import {lerOfertaEntrada,vEditorOfertaEntrada,vPreviaOfertaEntrada,lerFormularioOferta,adicionarOfertaEntrada} from './telegram-oferta-entrada.mjs';
import {vMidiaPreviaTelegram,vMockupTelegram,formatarPausaTelegram,ligarErrosPreviaTelegram,urlPreviaTelegram} from './telegram-preview.mjs';
// Bot Telegram: bots, fluxos reutilizÃ¡veis e editor da jornada com prÃ©via da conversa.
import {vFluxoStudio,vVariacoes,vBasePlanos,alterarVariacao,blocosStudio} from "./telegram-studio.mjs";
import {criarBaseTresPlanos} from "./telegram-base-planos.mjs";
import {estadoDados,carregarDados,vPainelDados,vFinanceiro,vVendas,filtrarVendas} from './telegram-dados-view.mjs?v=20261204-hopper';
import { lerEntrada, converter } from "./telegram-importar.mjs?v=4";
import { abrirFunilZip, midiasDoFunil, converterFunil, mimeDe, fotoPequena } from "./telegram-clonar.mjs";
import { vClonadorTg, montarClonadorTg } from "./telegram-clonador.mjs?v=11";
import { ehFluxoShark, converterShark, decodificarShark, ehCodigoShark, ehCodigoInterno } from "./shark-importar.mjs?v=3";
import { htmlCanvas, iniciarCanvas, focarNo, esquecerCanvas } from "./telegram-canvas.mjs?v=4.191.0";
import {copiarMidiasFluxo} from './telegram-media-import.mjs?v=1';

const SVG = {
  pause: '<path d="M9 5v14M15 5v14"/>',
  play: '<path d="m8 5 11 7-11 7V5Z"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>',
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
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  fit: '<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/>',
  full: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
  download: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/>',
  video: '<rect x="3" y="6" width="12.5" height="12" rx="2.5"/><path d="m15.5 10.5 5.5-3v9l-5.5-3"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  arquivo: '<path d="M7 3h7l5 5v13H7zM14 3v5h5"/>',
  mais: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  sobe: '<path d="m4 17 6-6 4 4 6-8M15 7h5v5"/>',
  desce: '<path d="m4 7 6 6 4-4 6 8M15 17h5v-5"/>',
};
const ico = (n, t = 18) => `<svg class="tg-svg" viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[n] || ""}</svg>`;

// Menu do editor: a jornada do cliente, do primeiro contato atÃ© a recompra.
const MENU = [
  ["ComeÃ§o", [["bots", "Conectar bots", "bot"]]],
  ["Jornada do cliente", [["boas", "Boas-vindas", "chat"], ["previas", "PrÃ©vias", "eye"], ["planos", "Planos", "card"], ["bump", "Order Bump", "cart"], ["upsell", "Upsell", "up"], ["downsell", "Downsell", "down"], ["packs", "Packs avulsos", "box"]]],
  ["RecorrÃªncia", [["assinatura", "Assinatura", "refresh"]]],
  ["Resultados", [["pagamentos", "Pagamentos", "cash"], ["top", "Top assinantes", "trophy"], ["starts", "Starts do bot", "bot"], ["followup", "Remarketing", "send"], ["funil", "Funil e abandono", "flow"], ["conversoes", "ConversÃµes", "chart"], ["botoes", "Cliques nos botÃµes", "click"]]],
];
const MENU_GRAFO = [
  ["ComeÃ§o", [["bots", "Conectar bots", "bot"]]],
  ["Funil", [["roteiro", "Roteiro do funil", "flow"], ["midias", "MÃ­dias do funil", "image"]]],
  MENU[3],
];
const ANALISE = ["pagamentos", "top", "starts", "followup", "funil", "conversoes", "botoes"];
const ehGrafo = () => tg.rasc?.config?.versao === 3;
const menuAtual = () => [["EstÃºdio",[["visao","Fluxo completo","flow"]]],...(ehGrafo()?MENU_GRAFO:MENU).filter(([g])=>g!=="Resultados"),["ConfiguraÃ§Ã£o",[["entregavel","EntregÃ¡vel","box"],["fetiche","PÃ³s-compra","chat"],["recebimentos","Recebimentos","cash"]]]];
const STATUS = { novo: "Novo", rodando: "Em andamento", clique: "Aguardando escolha", pix: "Aguardando Pix", espera: "Em espera", fim: "ConcluÃ­do", bloqueado: "Bloqueou o bot" };
const tg = { dados: null, gr: { botId: null, lista: [], codigo: "", msg: "", ocupado: false }, chat:{lista:[],botId:'',leadId:'',detalhe:null,carregando:false}, biblioteca: [], admin: false, visao: "canvas", foco: null, impTexto: "", impArq: "", carregado: false, carregando: false, erro: null, aviso011: "", bots: [], fluxos: [], integracaoPix: false, gateways:[], tela: "robos", modo: "bot", botId: null, fluxoId: null, secao: "bots", rasc: null, sujo: false, analise: null, ocupado: "", avisosImport: [], fu: { filtro: "semCompra", texto: "{nome}, vi que vocÃª comeÃ§ou a falar comigo e nÃ£o finalizou. Ainda dÃ¡ tempo de garantir o seu acesso.", botao: "Ver oferta", minHoras: 2, campanha: "", rodando: false, msg: "" } };
// No editor de um fluxo traduzido os preÃ§os aparecem na moeda dele; no resto do painel, em reais.
const reais = (c) => tg.tela === "editor" && tg.rasc?.config?.idioma ? dinheiro(tg.rasc.config, Number(c || 0)) : (Number(c || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rid = (p) => p + Math.random().toString(36).slice(2, 10);
const bot = () => tg.bots.find((b) => b.id === tg.botId) || null;
const fluxo = () => tg.fluxos.find((f) => f.id === tg.fluxoId) || null;
const data = (iso) => iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "â€”";

export function vTelegram() {
  return `<div class="tg-pagina tgs-root">
    <div class="tg-modo" role="tablist" aria-label="Ãreas do Telegram">
      <button type="button" class="${tg.modo === "clonador" ? "" : "on"}" data-tgmodo="bot">Bot do Telegram</button>
      <button type="button" class="${tg.modo === "clonador" ? "on" : ""}" data-tgmodo="clonador">Clonador Telegram</button>
    </div>
    <div id="tgRaiz" class="tg-raiz"><p class="tg-vazio">Carregandoâ€¦</p></div>
    <div id="tgcRaiz" class="tgc" hidden></div>
  </div>`;
}

export async function montarTelegram(S, api, aviso) {
  const pagina = document.querySelector(".tg-pagina");
  if (pagina && !pagina.dataset.modoLigado) {
    pagina.dataset.modoLigado = "1";
    pagina.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-tgmodo]");
      if (!b || b.dataset.tgmodo === tg.modo) return;
      tg.modo = b.dataset.tgmodo;
      for (const x of pagina.querySelectorAll("[data-tgmodo]")) x.classList.toggle("on", x.dataset.tgmodo === tg.modo);
      const raizBot = document.getElementById("tgRaiz"), raizClone = document.getElementById("tgcRaiz");
      if (raizBot) raizBot.hidden = tg.modo === "clonador";
      if (raizClone) raizClone.hidden = tg.modo !== "clonador";
      montarTelegram(S, api, aviso);
    });
  }
  if (tg.modo === "clonador") {
    await montarClonadorTg(S, api, aviso);
    return;
  }
  tg.dados ||= estadoDados();
  if (!tg.carregado && !tg.carregando) {
    tg.carregando = true;
    try { await carregar(api); tg.erro = null; tg.carregado = true; } catch (e) { tg.erro = e.message; }
    tg.carregando = false;
  }
  desenhar(S, api, aviso);
  if (!tg.chat.timer) tg.chat.timer = setInterval(() => { if (tg.tela === 'conversas' && document.visibilityState === 'visible' && document.getElementById('tgRaiz')) carregarConversas(S, api, aviso, true); }, 4000);
}
async function carregar(api) {
  const r = await api("telegram");
  tg.gateways=r.gateways||[];tg.bots = r.bots || []; tg.fluxos = r.fluxos || []; tg.integracaoPix = !!r.integracaoPix; tg.aviso011 = r.avisoFluxos || ""; tg.biblioteca = r.biblioteca || []; tg.admin = !!r.admin;
  if (tg.fluxoId && !fluxo()) { tg.fluxoId = null; if (tg.tela === "editor") tg.tela = "fluxos"; }
  if (tg.botId && !bot()) { tg.botId = null; if (tg.tela === "bot") tg.tela = "robos"; }
}

// ---------- estrutura geral ----------
function desenhar(S, api, aviso) {
  const raiz = document.getElementById("tgRaiz"); if (!raiz) return;
  if (tg.erro) { raiz.innerHTML = configurar(tg.erro, "migracao-010-telegram.sql"); return ligar(raiz, S, api, aviso); }
  const t = tg.tela, vista = t === "editor" ? `editor-${tg.secao}-${tg.visao}` : t;
  if (raiz.classList && raiz.dataset) { raiz.classList.toggle("tg-entrando", vista !== raiz.dataset.vista); raiz.dataset.vista = vista; }
  raiz.innerHTML = `<div class="tg-orbes" aria-hidden="true"></div>${t === "editor" ? telaEditor() : `${hero()}${t === "conversas" ? telaConversas() : t === "dashboard" ? `<div class="tgx tgh-dashboard">${vPainelDados(tg.dados)}${vDashboard()}</div>` : t === "vendas" ? vVendas(tg.dados) : t === "financeiro" ? vFinanceiro(tg.dados) : t === "remarketing" ? telaRemarketing() : t === "grupos" ? telaGrupos() : t === "clonar" ? telaFluxos() : t === "fluxos" ? telaFluxos() : t === "bot" ? telaBot() : t === "novobot" ? telaNovoBot() : telaRobos()}`}`;
  ligar(raiz, S, api, aviso);
  ligarErrosPreviaTelegram(raiz);
  carregarFotos(raiz, api);
  const abas = raiz.querySelector(".tg-tabs"), aba = abas?.querySelector(".sel");
  if (aba && abas.scrollWidth > abas.clientWidth) abas.scrollLeft += aba.getBoundingClientRect().left - abas.getBoundingClientRect().left - (abas.clientWidth - aba.offsetWidth) / 2;
  if (t === "dashboard" && tg.dash && !tg.dash.a && !tg.dash.carregando) carregarDash(S, api, aviso);
  if (["dashboard", "financeiro", "vendas"].includes(t)) carregarDados(tg.dados, api, redesenharDados);
  const nav = raiz.querySelector(".tg-nav"), selecionada = nav?.querySelector(".sel");
  if (selecionada && nav.scrollWidth > nav.clientWidth) nav.scrollLeft += selecionada.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - selecionada.offsetWidth) / 2;
  if (tg.codigoExport) raiz.insertAdjacentHTML("afterbegin", modalExport());
  if(tg.variacao)raiz.insertAdjacentHTML("beforeend",vVariacoes(tg));
  if(tg.basePlanos)raiz.insertAdjacentHTML("beforeend",vBasePlanos(tg));
  if(tg.ofertaEntrada)raiz.insertAdjacentHTML("beforeend",vEditorOfertaEntrada(tg.rasc.config,tg.ofertaEntrada,tg.gateways));
  if(tg.seq)raiz.insertAdjacentHTML("beforeend",vSequencia());
  if(tg.reciclar)raiz.insertAdjacentHTML("beforeend",vReciclar());
  if(tg.trad)raiz.insertAdjacentHTML("beforeend",vTraduzir());
  const modal=raiz.querySelector(".tgs-modal");if(modal){for(const c of raiz.children)if(c!==modal)c.inert=true;modal.querySelector("button,input,textarea")?.focus();}
  if (t === "editor") atualizarFone();
  if (t === "editor" && ehGrafo() && tg.secao === "roteiro" && tg.visao === "canvas") montarCanvas();
}
// Troca sÃ³ o painel de dados, sem fechar menus nem perder o foco do resto da tela.
function redesenharDados() {
  if (!["dashboard", "financeiro", "vendas"].includes(tg.tela)) return;
  const el = document.getElementById("tgDados"); if (!el) return;
  const f = el.contains?.(document.activeElement) ? document.activeElement.dataset : null, foco = f?.tg ? `[data-tg="${f.tg}"]${f.v ? `[data-v="${f.v}"]` : ""}` : "";
  el.outerHTML = tg.tela === "financeiro" ? vFinanceiro(tg.dados) : tg.tela === "vendas" ? vVendas(tg.dados) : vPainelDados(tg.dados);
  if (foco) document.getElementById("tgDados")?.querySelector(foco)?.focus({ preventScroll: true });
}
const configurar = (msg, arq) => `<div class="tg-vidro tg-config"><div class="tg-config-ic">${ico("db", 26)}</div><h2>Falta criar as tabelas no Supabase</h2><p class="tg-ajuda">${esc(msg)}</p>
  <ol class="tg-passos"><li>Abra o <b>Supabase</b>, depois <b>SQL Editor</b> e <b>New query</b>.</li><li>Cole o conteÃºdo de <code>supabase/${arq}</code> e clique em <b>Run</b>.</li><li>Volte aqui e clique em <b>Tentar de novo</b>.</li></ol>
  <button class="btn prim" data-tg="recarregar">Tentar de novo</button></div>`;

const TITULOS = { dashboard: ["Dashboard", "Resultados dos seus bots e fluxos"], robos: ["Meus Bots", "Gerencie seus bots de atendimento"], conversas:["Conversas", "Acompanhe e responda aos contatos do Telegram"], fluxos: ["Fluxos", "Monte e personalize as conversas dos seus bots"], grupos: ["Grupos", "Copie e organize os grupos dos seus bots"], clonar: ["Clonar mÃ­dias", "Leve as mÃ­dias de um fluxo para outro"], remarketing: ["Remarketing", "Volte a falar com quem ainda nÃ£o comprou"], vendas: ["Minhas vendas", "TransaÃ§Ãµes dos seus bots"], financeiro: ["Financeiro", "Vendas e receita dos seus bots"] };
// CabeÃ§alho das telas do Telegram: abas das seÃ§Ãµes e, fora da pÃ¡gina do bot, tÃ­tulo + aÃ§Ã£o principal da aba.
function hero() {
  const t = ["dashboard", "conversas", "fluxos", "grupos", "clonar", "remarketing", "vendas", "financeiro"].includes(tg.tela) ? tg.tela : "robos", [titulo, sub] = TITULOS[t];
  const aba = (v, rot, attrs = `data-tg="tela" data-v="${v}"`) => `<button type="button" class="${t === v ? "sel" : ""}" aria-current="${t === v ? "page" : "false"}" ${attrs}>${rot}</button>`;
  const nav = `<nav class="tgx-tabs tgx-secoes" aria-label="SeÃ§Ãµes do Telegram">${aba("dashboard", "Dashboard")}${aba("robos", "Meus bots")}${aba("conversas", "Conversas")}${aba("vendas", "Minhas vendas")}${aba("financeiro", "Financeiro")}${aba("remarketing", "Remarketing")}${aba("fluxos", "AutomaÃ§Ãµes e fluxos")}${aba("grupos", "Grupos", 'data-tg="grupos"')}<button type="button" data-tg="abrirreciclar">Reciclar fluxo</button></nav>`;
  if (tg.tela === "bot") return `<div class="tgx tgx-estreito">${nav}</div>`;
  if (["dashboard", "conversas", "vendas", "financeiro", "remarketing"].includes(t)) return `<div class="tgx tgx-nav-apenas">${nav}</div>`;
  const acao = t === "robos" ? `<button type="button" class="tgx-btn tgx-prim" data-tg="novobot">${ico("plus", 16)}Criar bot</button>` : t === "fluxos" ? `<button type="button" class="tgx-btn tgx-prim" data-tg="novocanvas" ${tg.fluxos.length >= 20 ? "disabled" : ""}>${ico("plus", 16)}Novo fluxo</button>` : "";
  return `<div class="tgx">${nav}<header class="tgx-topo"><div><h1 class="tgx-grad">${titulo}</h1><p class="tgx-mut">${sub}</p></div>${acao}</header></div>`;
}

// ---------- RobÃ´s ----------
const kpi = (ic, rot, v) => `<div class="tg-kpi"><span class="tg-kpi-ic">${ico(ic, 20)}</span><div><small>${rot}</small><b>${v ?? "â€”"}</b></div></div>`;
function telaRobos() {
  if (!tg.bots.length) return `<div class="tgx"><section class="tgx-card tgx-vazio"><span class="tgx-vazio-ic">${ico("bot", 28)}</span><h2>Conecte seu primeiro bot</h2>
    <p class="tgx-mut">Crie um bot no @BotFather, cole o token e monte o funil de vendas: planos, Pix, upsell e acesso ao grupo VIP.</p>
    <ol class="tgx-passos"><li>Abra o <b>@BotFather</b> no Telegram e envie <code>/newbot</code></li><li>Copie o token que ele enviar</li><li>Cole o token aqui: o nome do bot aparece sozinho</li></ol>
    <button type="button" class="tgx-btn tgx-prim" data-tg="novobot">${ico("plus", 16)}Criar bot</button></section></div>`;
  const grupos = { ativos: tg.bots.filter((b) => b.ativo), inativos: tg.bots.filter((b) => !b.ativo), pendentes: tg.bots.filter((b) => b.problemas.length), todos: tg.bots };
  const filtro = grupos[tg.filtroBots] ? tg.filtroBots : (grupos.ativos.length ? "ativos" : "todos"), lista = grupos[filtro];
  const aba = (v, rot) => `<button type="button" class="${filtro === v ? "sel" : ""}" aria-pressed="${filtro === v}" data-tg="filtrobots" data-v="${v}">${rot} (${grupos[v].length})</button>`;
  return `<div class="tgx"><div class="tgx-tabs" role="group" aria-label="Filtrar bots">${aba("ativos", "Ativos")}${aba("inativos", "Inativos")}${aba("pendentes", "Com pendÃªncias")}${aba("todos", "Todos")}</div>
    <div class="tgx-grade tgx-grade-bots">${lista.map(cartaoBot).join("") || `<p class="tgx-nada">Nenhum bot nesta lista.</p>`}</div></div>`;
}
// Foto real do bot (buscada uma vez por sessÃ£o); sem foto, mostra a inicial do nome.
const fotosBots = new Map();
function avatarBot(b) {
  const foto = fotosBots.get(b.id), inicial = (String(b.nome || b.username || "").match(/[\p{L}\p{N}]/u)?.[0] || "B").toUpperCase();
  return `<span class="tg-foto-bot" data-foto-bot="${esc(b.id)}">${foto ? `<img src="${esc(foto)}" alt="Foto de ${esc(b.nome)}">` : `<b aria-hidden="true">${esc(inicial)}</b>`}</span>`;
}
// Foto do bot: quadrada, JPEG, cabendo no limite do servidor (90 mil caracteres).
async function fotoJpegBot(arq){
  try{const bmp=await createImageBitmap(arq),lado=Math.min(bmp.width,bmp.height);
    for(const [L,q] of [[640,.85],[512,.8],[400,.75],[320,.7]]){const c=document.createElement("canvas");c.width=c.height=Math.min(L,lado);c.getContext("2d").drawImage(bmp,(bmp.width-lado)/2,(bmp.height-lado)/2,lado,lado,0,0,c.width,c.height);const u=c.toDataURL("image/jpeg",q);if(u.length<=88000)return u;}
  }catch{}return "";
}
function carregarFotos(raiz, api) {
  for (const id of new Set([...raiz.querySelectorAll("[data-foto-bot]")].map((el) => el.dataset.fotoBot))) {
    if (fotosBots.has(id)) continue;
    fotosBots.set(id, null);
    api(`telegram/bots/${id}/foto`).then(({ foto }) => {
      if (!foto) return;
      fotosBots.set(id, foto);
      for (const el of document.querySelectorAll("[data-foto-bot]")) if (el.dataset.fotoBot === id) el.innerHTML = `<img src="${esc(foto)}" alt="Foto do bot">`;
    }).catch(() => fotosBots.delete(id));
  }
}
// Bandeira do idioma do fluxo do bot (inglÃªs cobrando em libra mostra a do Reino Unido).
// Desenhadas em SVG: o Windows nÃ£o mostra bandeira em emoji (aparece "BR", "US").
const svgFlag = (corpo) => `<svg viewBox="0 0 30 20" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${corpo}</svg>`;
const listras = (cores) => cores.map((c, i) => `<rect x="${i * 10}" width="10" height="20" fill="${c}"/>`).join("");
const BANDEIRAS = {
  pt: ["PortuguÃªs", svgFlag('<rect width="30" height="20" fill="#009c3b"/><path d="M15 2.5 27 10 15 17.5 3 10z" fill="#ffdf00"/><circle cx="15" cy="10" r="4.6" fill="#002776"/>')],
  en: ["English", svgFlag('<rect width="30" height="20" fill="#fff"/><path d="M0 0h30v1.54H0zm0 3.08h30v1.54H0zm0 3.08h30v1.54H0zm0 3.08h30v1.54H0zm0 3.08h30v1.54H0zm0 3.08h30v1.54H0zm0 3.08h30v1.54H0z" fill="#b22234"/><rect width="13" height="10.8" fill="#3c3b6e"/>')],
  gb: ["English", svgFlag('<rect width="30" height="20" fill="#012169"/><path d="M0 0l30 20M30 0 0 20" stroke="#fff" stroke-width="4"/><path d="M0 0l30 20M30 0 0 20" stroke="#c8102e" stroke-width="1.6"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6"/><path d="M15 0v20M0 10h30" stroke="#c8102e" stroke-width="3.4"/>')],
  es: ["EspaÃ±ol", svgFlag('<rect width="30" height="20" fill="#aa151b"/><rect y="5" width="30" height="10" fill="#f1bf00"/>')],
  fr: ["FranÃ§ais", svgFlag(listras(["#002395", "#fff", "#ed2939"]))],
  it: ["Italiano", svgFlag(listras(["#009246", "#fff", "#ce2b37"]))],
  de: ["Deutsch", svgFlag('<rect width="30" height="20" fill="#000"/><rect y="6.67" width="30" height="6.67" fill="#dd0000"/><rect y="13.33" width="30" height="6.67" fill="#ffce00"/>')],
};
function bandeirasBot(b) {
  const f = tg.fluxos.find((x) => x.id === b.fluxoId); if (!f) return "";
  const { idioma, moeda } = localeDe(f.config), [nome, svg] = BANDEIRAS[idioma === "en" && moeda === "GBP" ? "gb" : idioma] || BANDEIRAS.pt;
  return `<span class="tgx-flag" title="${nome}" role="img" aria-label="${nome}">${svg}</span>`;
}
function cartaoBot(b) {
  const f = tg.fluxos.find((x) => x.id === b.fluxoId), flags = bandeirasBot(b), trava = tg.ocupado ? "disabled" : "";
  return `<article class="tgx-card tgx-bot"><div class="tgx-capa"><button type="button" class="tgx-capa-abrir" data-tg="bot" data-id="${esc(b.id)}" aria-label="Abrir ${esc(b.nome)}">${avatarBot(b)}</button>
      <label class="tgx-foto-btn" title="Trocar a foto do bot">${ico("image", 14)}<span>Editar foto</span><input type="file" accept="image/*" data-fotobot="${esc(b.id)}" hidden ${trava}></label>
      <span class="tgx-ponto ${b.ativo ? "on" : ""}" title="${b.ativo ? "Ativo" : "Pausado"}"></span></div>
    <div class="tgx-bot-corpo"><div class="tgx-bot-nome"><div><h3>${esc(b.nome)}</h3>
      <a class="tgx-arroba" href="https://t.me/${encodeURIComponent(b.username)}" target="_blank" rel="noopener noreferrer">@${esc(b.username)}<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg></a></div>${flags ? `<div class="tgx-flags">${flags}</div>` : ""}</div>
      <div class="tgx-campo"><span class="tgx-rot tgx-xs">Fluxo em uso</span><div class="tgx-fluxo tgx-fluxo-sm">${menuFluxo(b)}</div></div>
      ${f ? "" : '<p class="tgx-aviso-sm">Escolha um fluxo para o bot responder.</p>'}
      <button type="button" class="tgx-btn tgx-out tgx-cheio tgx-sm" data-tg="bot" data-id="${esc(b.id)}">Acessar</button></div></article>`;
}

function telaRemarketing() {
  const pagina = tg.fu.pagina || "bots", escolhido = tg.bots.find((b) => b.id === tg.fu.botId);
  const titulo = `<header class="tgh-rmk-cab"><div><h1>Remarketing</h1><p>Recupere conversas e acompanhe as campanhas dos seus bots.</p></div></header>`;
  if (pagina === "bots" || !escolhido) return `<div class="tgx tgh-rmk">${titulo}<p class="tgh-instrucao">Selecione um bot para ver as campanhas e criar uma nova.</p><div class="tgh-galeria">${tg.bots.map((b) => `<article class="tgh-bot"><div class="tgh-bot-capa">${avatarBot(b)}</div><div class="tgh-bot-corpo"><h2>${esc(b.nome)}</h2><p>@${esc(b.username)}</p><span class="tgh-bot-estado ${b.ativo ? "ativo" : ""}">${b.ativo ? "Ativo" : "Pausado"}</span><button type="button" class="tgx-btn tgx-out" data-tg="rmkbot" data-id="${esc(b.id)}" ${b.fluxoId ? "" : "disabled"}>Ver campanhas <span aria-hidden="true">â†’</span></button></div></article>`).join("") || '<p class="tgx-nada">Conecte um bot para comeÃ§ar.</p>'}</div></div>`;
  const volta = `<button type="button" class="tgh-voltar" data-tg="rmkvoltar" data-v="${pagina === "criar" ? "campanhas" : "bots"}" aria-label="Voltar">${ico("back", 18)} Voltar</button>`;
  const identidade = `<div class="tgh-identidade">${avatarBot(escolhido)}<div><strong>${esc(escolhido.nome)}</strong><small>@${esc(escolhido.username)}</small></div><span class="tgh-bot-estado ${escolhido.ativo ? "ativo" : ""}">${escolhido.ativo ? "Ativo" : "Pausado"}</span></div>`;
  if (pagina === "criar") return `<div class="tgx tgh-rmk">${volta}<header class="tgh-rmk-cab"><div><h1>Criar campanha de remarketing</h1><p>Escolha o pÃºblico e confira a prÃ©via antes do envio.</p></div></header>${identidade}${vRemarketing(tg, { global: false })}</div>`;
  const campanhas = tg.analise?.followup?.campanhas || [];
  return `<div class="tgx tgh-rmk">${volta}<header class="tgh-rmk-cab"><div><h1>Campanhas de remarketing</h1><p>HistÃ³rico de envios registrados para o fluxo deste bot.</p></div></header>${identidade}<section class="tgh-campanhas"><div class="tgh-campanhas-topo"><div><h2>Campanhas</h2><p>Envios jÃ¡ registrados para os contatos.</p></div><button type="button" class="tgx-btn tgx-prim" data-tg="rmkcriar">${ico("plus", 16)} Criar nova campanha</button></div>${tg.rmkCarregando ? '<p class="tgd-nada">Carregando campanhasâ€¦</p>' : campanhas.length ? `<div class="tgh-scroll"><table><thead><tr><th>Campanha</th><th>Mensagens enviadas</th><th>SituaÃ§Ã£o</th></tr></thead><tbody>${campanhas.map((c) => `<tr><td>#${esc(c.id)}</td><td>${Number(c.enviados || 0).toLocaleString("pt-BR")}</td><td><span class="tgh-selo">Registrada</span></td></tr>`).join("")}</tbody></table></div>` : '<p class="tgd-nada">Nenhuma campanha enviada por este fluxo ainda.</p>'}</section></div>`;
}

function menuFluxo(b) {
  const atual = tg.fluxos.find((f) => f.id === b.fluxoId);
  const opcoes = [{ id: "", nome: "Sem fluxo" }, ...tg.fluxos];
  return `<details class="tg-dropdown" name="tg-escolher-fluxo"><summary aria-label="Fluxo de ${esc(b.nome)}"><span>${esc(atual?.nome || "Escolher fluxo")}</span>${ico("back", 14)}</summary><div class="tg-dropdown-lista" aria-label="Fluxos disponÃ­veis">${opcoes.map((f) => `<button type="button" data-tg="escolherfluxo" data-id="${esc(b.id)}" data-fluxo="${esc(f.id)}" aria-pressed="${(b.fluxoId || "") === f.id}" ${tg.ocupado ? "disabled" : ""}><span>${esc(f.nome)}</span>${(b.fluxoId || "") === f.id ? ico("check", 14) : ""}</button>`).join("")}${tg.fluxos.length ? "" : '<p>Crie seu primeiro fluxo na aba Fluxos.</p>'}</div></details>`;
}

function telaNovoBot() {
  return `<div class="tg-vidro tg-novo"><button class="tg-voltar" data-tg="tela" data-v="robos">${ico("back", 15)} Voltar</button><h2>Conectar um bot</h2>
    <ol class="tg-passos"><li>No Telegram, abra o <b>@BotFather</b> e envie <code>/newbot</code>.</li><li>Escolha um nome e um usuÃ¡rio que termine em <code>bot</code>.</li><li>Copie o <b>token</b> que ele enviar e cole abaixo: o nome aparece sozinho.</li></ol>
    <div id="tgVer" class="tg-ver" hidden></div>
    <form id="tgForm" class="tg-form"><label class="tg-f"><span>Token do bot</span><input id="tgToken" type="text" autocomplete="off" spellcheck="false" placeholder="123456789:ABC-DEFâ€¦" required></label>
      <label class="tg-f"><span>Nome do bot</span><input id="tgNome" type="text" maxlength="80" placeholder="Preenchido automaticamente pelo token"></label>
      <button class="btn prim" id="tgIr" type="submit" ${tg.ocupado ? "disabled" : ""}>${tg.ocupado === "criar" ? "Conectandoâ€¦" : "Conectar bot"}</button></form>
    <p class="tg-ajuda tg-ico-l">${ico("lock", 14)} O token fica criptografado no servidor e nunca Ã© exibido de novo.</p></div>`;
}

function telaBot() {
  const b = bot(); if (!b) return "";
  const f = tg.fluxos.find((x) => x.id === b.fluxoId), trava = tg.ocupado ? "disabled" : "";
  const passos = [
    [!!b.fluxoId, "Fluxo escolhido", b.fluxoId ? esc(f?.nome || "") : "Escolha o fluxo no campo acima"],
    [b.adminVinculado, "Seu Telegram vinculado", b.adminVinculado ? "DÃ¡ para testar e enviar mÃ­dias pelo painel" : `Abra o bot e envie <code>/admin ${esc(b.codigoAdmin)}</code>`],
    [b.vipVinculado, "Grupo VIP vinculado", b.vipVinculado ? "Convites de uso Ãºnico prontos" : `Adicione o bot como <b>administrador</b> do grupo e envie lÃ¡ <code>/vincular ${esc(b.codigoAdmin)}</code>`],
    [tg.gateways.length > 0, "Gateway de pagamento", tg.gateways.length ? "Conectado. Escolha o destino em Recebimentos, dentro do fluxo" : "Conecte em IntegraÃ§Ãµes para cobrar por Pix"],
  ];
  const atalho = (ic, rot, attrs, classe = "tgx-out") => `<button type="button" class="tgx-btn ${classe} tgx-atalho" ${attrs}>${ico(ic, 16)}${rot}</button>`;
  return `<div class="tgx tgx-estreito">
    <button type="button" class="tgx-btn tgx-ghost tgx-voltar" data-tg="tela" data-v="robos">${ico("back", 16)}Voltar para Meus Bots</button>
    <div><h1 class="tgx-h1">Editar Bot</h1><p class="tgx-mut">${esc(b.nome)} Â· @${esc(b.username)} Â· ${b.ativo ? "Ativo" : "Pausado"}</p></div>
    <div class="tgx-atalhos">
      ${atalho("flow", f ? "Personalizar InteraÃ§Ã£o" : "Escolher um fluxo", f ? `data-tg="editar" data-id="${esc(f.id)}"` : 'data-tg="tela" data-v="fluxos"')}
      ${atalho("send", "Remarketing", `data-tg="rmkbot" data-id="${esc(b.id)}" ${b.fluxoId ? "" : "disabled"}`)}
      ${atalho("users", "Trocar Grupo", 'data-tg="grupos"')}
      ${atalho("chart", "EstatÃ­sticas do bot", f ? `data-tg="dashfluxo" data-id="${esc(f.id)}"` : 'data-tg="tela" data-v="financeiro"')}
      ${atalho("chat", "Testar no meu Telegram", `data-tg="testar" data-id="${esc(b.id)}" ${trava}`)}
      ${atalho("chat", "Ver conversas", `data-tg="abrirchat" data-id="${esc(b.id)}"`)}
      ${atalho(b.ativo ? "pause" : "play", b.ativo ? "Pausar Bot" : "Ativar Bot", `data-tg="ligar" data-id="${esc(b.id)}" ${trava}`)}
      ${atalho("refresh", "Gerar novo cÃ³digo", `data-tg="codigo" data-id="${esc(b.id)}" ${trava}`)}
      ${atalho("trash", "Excluir Bot", `data-tg="excluir" data-id="${esc(b.id)}" ${trava}`, "tgx-perigo")}
    </div>
    ${b.link ? `<section class="tgx-card tgx-divulga"><div class="tgx-divulga-tit">${ico("click", 16)}<h3>Link de divulgaÃ§Ã£o</h3></div>
      <div class="tgx-divulga-linha"><div class="tgx-url">${esc(b.link)}</div><button type="button" class="tgx-btn tgx-prim tgx-sm" data-tg="copiarlink" data-v="${esc(b.link)}">${ico("copy", 16)}<span>Copiar</span></button></div></section>` : ""}
    <section class="tgx-card tgx-form">
      <div class="tgx-campo"><span class="tgx-rot">Imagem do Bot</span>
        <div class="tgx-img-linha"><span class="tgx-img-prev">${avatarBot(b)}</span>
        <label class="tgx-drop" for="tgBotIdentFoto">${ico("image", 16)}<span id="tgBotIdentFotoNome">Selecionar nova imagem</span></label><input id="tgBotIdentFoto" type="file" accept="image/*" hidden></div></div>
      <label class="tgx-campo"><span class="tgx-rot">Nome do Bot</span><input class="tgx-input" id="tgBotIdentNome" maxlength="64" value="${esc(b.nome)}"></label>
      <label class="tgx-campo"><span class="tgx-rot">UsuÃ¡rio do Bot</span><input class="tgx-input" value="@${esc(b.username)}" readonly><small class="tgx-mut tgx-xs">O usuÃ¡rio Ã© definido no @BotFather e nÃ£o pode ser alterado aqui</small></label>
      <div class="tgx-campo"><span class="tgx-rot">Fluxo do bot</span><div class="tgx-fluxo">${menuFluxo(b)}</div></div>
      <div class="tgx-rodape"><button type="button" class="tgx-btn tgx-out" data-tg="tela" data-v="robos">Cancelar</button><button type="button" class="tgx-btn tgx-prim" data-tg="identbot" data-id="${esc(b.id)}" ${trava}>Salvar AlteraÃ§Ãµes</button></div>
    </section>
    <section class="tgx-card tgx-form"><span class="tgx-rot">ConfiguraÃ§Ã£o</span>
      <ul class="tgx-check">${passos.map(([ok, t, d]) => `<li class="${ok ? "ok" : ""}"><span>${ok ? ico("check", 12) : ""}</span><div><b>${t}</b><small class="tgx-mut">${d}</small></div></li>`).join("")}</ul>
      ${b.problemas.length ? `<div class="tgx-alerta"><b>Antes de ativar:</b><ul>${b.problemas.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
      <details class="tgx-det"><summary>Follow-up e renovaÃ§Ã£o automÃ¡ticos</summary><p class="tgx-mut tgx-xs">Para lembretes, downsell por tempo, renovaÃ§Ã£o e expiraÃ§Ã£o do VIP saÃ­rem na hora certa, chame <code>/api/telegram/cron</code> a cada minuto com o cabeÃ§alho <code>Authorization: Bearer SEU_CRON_SECRET</code> (ex.: cron-job.org). Sem isso, essas aÃ§Ãµes sÃ³ rodam uma vez por dia.</p></details>
    </section></div>`;
}

function vListaConversas() {
  const c=tg.chat;
  return c.lista.map((x)=>`<button type="button" class="tg-chat-contato ${c.leadId===x.id?'sel':''}" data-tg="chatcontato" data-id="${esc(x.id)}" data-bot="${esc(x.botId)}"><b>${esc(x.nome)}</b><small>${esc(x.bot)} Â· ${data(x.atualizadoEm)}</small>${x.fetiche?.resposta?`<small>Desejo: ${esc(x.fetiche.resposta)}</small>`:''}</button>`).join('') || '<p class="tgx-mut">Nenhuma conversa ainda. As novas mensagens aparecerÃ£o aqui.</p>';
}
function vMensagensConversa() {
  const d=tg.chat.detalhe;if(!d)return '<p class="tgx-mut">Selecione um contato.</p>';
  return `${(d.mensagens||[]).map((m)=>`<div class="tg-chat-balao ${m.direcao==='saida'?'saida':'entrada'}"><span>${esc(m.texto||'[MÃ­dia]')}</span><small>${data(m.criado_em)}</small></div>`).join('')||'<p class="tgx-mut">Ainda nÃ£o hÃ¡ mensagens registradas para este contato.</p>'}`;
}
function telaConversas(){const c=tg.chat,d=c.detalhe;return `<div class="tgx tg-chat"><aside class="tgx-card tg-chat-lateral"><label class="tgx-campo"><span class="tgx-rot">Bot</span><select class="tgx-input" id="tgChatBot"><option value="">Todos os bots</option>${tg.bots.map((b)=>`<option value="${esc(b.id)}" ${c.botId===b.id?'selected':''}>${esc(b.nome)}</option>`).join('')}</select></label><div id="tgChatLista">${vListaConversas()}</div></aside><section class="tgx-card tg-chat-principal"><header><h2>${esc(d?.contato?.nome||'Conversa')}</h2>${d?.contato?.username?`<small>@${esc(d.contato.username)}</small>`:''}<button type="button" class="tgx-btn tgx-ghost" data-tg="chatatualizar">Atualizar</button></header>${d?.contato?.fetiche?.resposta?`<div class="tg-chat-resumo"><b>Resposta pÃ³s-compra</b><p>${esc(d.contato.fetiche.resposta)}</p>${d.contato.fetiche.valor?`<p>Quanto pagaria: ${esc(d.contato.fetiche.valor)}</p>`:''}</div>`:''}<div id="tgChatMensagens" class="tg-chat-mensagens" role="log">${vMensagensConversa()}</div><form id="tgChatForm" class="tg-chat-form"><textarea id="tgChatTexto" maxlength="4096" placeholder="Escreva sua respostaâ€¦" ${d?'':'disabled'} required></textarea><button type="submit" class="tgx-btn tgx-prim" ${d?'':'disabled'}>Enviar</button></form></section></div>`;}
async function carregarConversas(S,api,aviso,silencioso=false){const c=tg.chat;if(c.carregando)return;c.carregando=true;const anterior=c.detalhe?.contato?.id,resumo=JSON.stringify(c.detalhe?.contato?.fetiche||null);try{const r=await api('telegram/bots/conversas'+(c.botId?'?botId='+encodeURIComponent(c.botId):''));c.lista=r.conversas||[];if(!c.lista.some(x=>x.id===c.leadId)){c.leadId=c.lista[0]?.id||'';c.detalhe=null;}const x=c.lista.find(x=>x.id===c.leadId);if(x)c.detalhe=await api(`telegram/bots/${x.botId}/conversas/${x.id}`);else c.detalhe=null;if(tg.tela==='conversas'){if(!silencioso||anterior!==c.detalhe?.contato?.id||resumo!==JSON.stringify(c.detalhe?.contato?.fetiche||null))desenhar(S,api,aviso);else{const lista=document.getElementById('tgChatLista'),msgs=document.getElementById('tgChatMensagens');if(lista)lista.innerHTML=vListaConversas();if(msgs){const fim=msgs.scrollHeight-msgs.scrollTop-msgs.clientHeight<80;msgs.innerHTML=vMensagensConversa();if(fim)msgs.scrollTop=msgs.scrollHeight;}const titulo=document.querySelector('.tg-chat-principal h2');if(titulo)titulo.textContent=c.detalhe?.contato?.nome||'Conversa';}}}catch(e){if(!silencioso)aviso(e.message,true);}finally{c.carregando=false;}}

// ---------- Dashboard: todos os resultados de um fluxo (e dos bots ligados a ele) numa tela sÃ³ ----------
function vDashboard() {
  const fs = tg.fluxos.filter((f) => f.botIds.length); if (!fs.length) return "";
  const d = tg.dash || (tg.dash = { fluxoId: "", a: null, carregando: false });
  if (!fs.some((f) => f.id === d.fluxoId)) { d.fluxoId = fs[0].id; d.a = null; }
  const f = fs.find((x) => x.id === d.fluxoId), a = d.a, din = (c) => dinheiro(f.config?.idioma ? f.config : null, Number(c || 0));
  const topo = `<header class="tgx-dash-topo"><div><h2>Dashboard</h2><p class="tgx-mut">Pagamentos, assinantes, starts, funil, cliques e remarketing do fluxo escolhido</p></div>
    <div class="tgx-dash-ctl"><select class="tgx-input" data-dash aria-label="Fluxo do dashboard">${fs.map((x) => `<option value="${esc(x.id)}" ${x.id === f.id ? "selected" : ""}>${esc(x.nome)} Â· ${x.botIds.length} bot${x.botIds.length > 1 ? "s" : ""}</option>`).join("")}</select>
    <button type="button" class="tgx-btn tgx-out tgx-sm" data-tg="dashatualizar" aria-label="Atualizar dados">${ico("refresh", 16)}</button></div></header>`;
  if (!a) return `<section class="tgx-dash" id="tgDash">${topo}<p class="tgx-carregando">Carregando os resultadosâ€¦</p></section>`;
  if (a.erro) return `<section class="tgx-dash" id="tgDash">${topo}<p class="tgx-nada">${esc(a.erro)}</p></section>`;
  const r = a.resumo || {}, st = a.starts || {}, conv = a.conversoes || [], topoConv = Math.max(1, conv[0]?.total || 1);
  const kpi = (rot, v, sub = "") => `<div class="tgx-card tgx-kpi"><small>${rot}</small><b>${v}</b>${sub ? `<span class="tgx-mut tgx-xs">${sub}</span>` : ""}</div>`;
  const taxa = r.leads ? Math.round((r.vendas || 0) / r.leads * 1000) / 10 : 0;
  const cartao = (ic, tit, corpo, extra = "") => `<section class="tgx-card tgx-dcard"><header><h3>${ico(ic, 16)}${tit}</h3>${extra}</header>${corpo}</section>`;
  const linha = (a1, a2, a3 = "") => `<li><span>${a1}</span><span class="tgx-mut">${a2}</span>${a3 ? `<b>${a3}</b>` : ""}</li>`;
  const pessoa = (x) => `${esc(x.nome || "â€”")}${x.username ? ` <small class="tgx-mut">@${esc(x.username)}</small>` : ""}`;
  const pagto = (p) => linha(pessoa(p), `${p.status === "paid" ? "Pago" : "Aguardando"} Â· ${data(p.pagoEm || p.criadoEm)}`, dinheiro(p.moeda && p.moeda !== "BRL" ? { idioma: "en", moeda: p.moeda } : null, p.centavos));
  const pags = a.pagamentos || [], rank = a.ranking || [], bts = a.botoes || [], maxB = Math.max(1, ...bts.map((b) => b.cliques)), dias = st.porDia || [], maxD = Math.max(1, ...dias.map((x) => x.starts));
  const mais = (lista, n, fn, rot) => lista.length > n ? `<details class="tgx-ver"><summary>${rot} (${lista.length})</summary><ul class="tgx-lista">${lista.slice(n).map(fn).join("")}</ul></details>` : "";
  return `<section class="tgx-dash" id="tgDash">${topo}
    <div class="tgx-kpis">${kpi("Receita", din(r.receitaCentavos))}${kpi("Vendas", r.vendas || 0)}${kpi("Aguardando Pix", r.aguardando || 0)}${kpi("VIPs ativos", r.vips || 0)}${kpi("Starts", st.total ?? r.leads ?? 0, `${st.hoje || 0} hoje Â· ${st.d7 || 0} em 7 dias`)}${kpi("ConversÃ£o", taxa.toLocaleString("pt-BR") + "%", "de quem deu start")}</div>
    <div class="tgx-dgrade">
      ${cartao("flow", "Funil e conversÃµes", conv.length ? `<div class="tgx-funil">${conv.map((c, i) => `<div><span>${esc(c.nome)}</span><div class="tgx-barra"><i style="width:${Math.max(4, Math.round(c.total / topoConv * 100))}%"></i></div><b>${c.total}${i ? ` <small class="tgx-mut">${Math.round(c.total / topoConv * 100)}%</small>` : ""}</b></div>`).join("")}</div>` : '<p class="tgx-vazio-sm">NinguÃ©m passou pelo funil ainda.</p>')}
      ${cartao("bot", "Starts do bot", `<div class="tgx-trio"><div><b>${st.hoje || 0}</b><small>Hoje</small></div><div><b>${st.ontem || 0}</b><small>Ontem</small></div><div><b>${st.d30 || 0}</b><small>30 dias</small></div></div>
        ${dias.length ? `<div class="tgx-colunas" aria-label="Starts por dia">${dias.map((x) => `<div title="${esc(x.dia)}: ${x.starts}"><i style="height:${Math.round(x.starts / maxD * 100)}%"></i><small>${esc(String(x.dia).slice(8))}</small></div>`).join("")}</div>` : ""}
        <p class="tgx-mut tgx-xs">${st.bloquearam || 0} bloquearam o bot Â· ${st.reinicios || 0} reinÃ­cios de /start</p>`)}
      ${cartao("cash", "Pagamentos", pags.length ? `<ul class="tgx-lista">${pags.slice(0, 6).map(pagto).join("")}</ul>${mais(pags, 6, pagto, "Ver todos")}` : '<p class="tgx-vazio-sm">Nenhuma cobranÃ§a ainda.</p>')}
      ${cartao("trophy", "Top assinantes", rank.length ? `<ol class="tgx-lista tgx-rank">${rank.slice(0, 6).map((x) => linha(pessoa(x), `${x.compras} compra${x.compras > 1 ? "s" : ""} Â· ${x.ativo ? (x.vipExpiraEm ? "atÃ© " + data(x.vipExpiraEm) : "vitalÃ­cio") : "sem acesso"}`, reais(x.totalCentavos))).join("")}</ol>` : '<p class="tgx-vazio-sm">Ainda nÃ£o hÃ¡ compradores.</p>')}
      ${cartao("click", "Cliques nos botÃµes", bts.length ? `<div class="tgx-funil">${bts.slice(0, 8).map((b) => `<div><span>${esc(b.nome)}</span><div class="tgx-barra"><i style="width:${Math.round(b.cliques / maxB * 100)}%"></i></div><b>${b.cliques}</b></div>`).join("")}</div>` : '<p class="tgx-vazio-sm">Nenhum clique registrado ainda.</p>')}
      ${cartao("send", "Remarketing", `<div class="tgx-trio"><div><b>${a.followup?.voltaram || 0}</b><small>Voltaram pelo botÃ£o</small></div><div><b>${(a.followup?.campanhas || []).length}</b><small>Campanhas</small></div><div><b>${(a.followup?.campanhas || []).reduce((n, c) => n + (c.enviados || 0), 0)}</b><small>Mensagens enviadas</small></div></div>`, `<button type="button" class="tgx-btn tgx-out tgx-sm" data-tg="tela" data-v="remarketing">Abrir</button>`)}
      ${(st.origens || []).length ? cartao("users", "De onde vieram", `<ul class="tgx-lista">${st.origens.slice(0, 6).map((o) => linha(esc(o.origem), `${o.starts} starts Â· ${o.pagaram} pagaram`, o.conversao + "%")).join("")}</ul>`) : ""}
    </div></section>`;
}
async function carregarDash(S, api, aviso) {
  const d = tg.dash; if (!d || d.carregando || d.a || !d.fluxoId) return;
  d.carregando = true; const id = d.fluxoId;
  try { const a = await api(`telegram/fluxos/${id}/analise`); if (d.fluxoId === id) d.a = a; } catch (e) { if (d.fluxoId === id) d.a = { erro: e.message }; }
  d.carregando = false; if (tg.tela === "dashboard") desenhar(S, api, aviso);
}

// ---------- Fluxos ----------
function telaFluxos() {
  if(tg.aviso011)return configurar(tg.aviso011,"migracao-011-telegram-fluxos.sql");
  const cheio = tg.fluxos.length >= 20, trava = tg.ocupado ? "disabled" : "";
  return `<div class="tgx"><div class="tgx-barra-fl"><span class="tgx-mut">${tg.fluxos.length} de 20 fluxos</span><span class="tgx-esp"></span><button type="button" class="tgx-btn tgx-out tgx-sm" data-tg="abrirreciclar">${ico("refresh", 16)}Reciclar fluxo</button><button type="button" class="tgx-btn tgx-out tgx-sm" data-tg="novabase" ${cheio ? "disabled" : ""}>${ico("plus", 16)}Base de 3 planos</button></div>
    <div class="tgx-grade tgx-grade-fl">${tg.fluxos.map(cartaoFluxo).join("") || `<p class="tgx-nada">Nenhum fluxo ainda. Crie um novo, importe a captura de um bot ou use um modelo abaixo.</p>`}</div>
    <div class="tgx-criar">
      <details class="tgx-card tgx-dobra"><summary><span>${ico("download", 16)}Importar do Telegram</span><small class="tgx-mut">ZIP da captura do Companion</small></summary>
        <form id="tgClonar" class="tgx-dobra-corpo"><p class="tgx-mut tgx-xs">Percorra o bot como cliente, capture com a extensÃ£o e importe o ZIP: mensagens, pausas, botÃµes e mÃ­dias viram o seu fluxo. <a class="tgx-link" href="/api/extensao-story/download?v=4.191.0" download>Baixar Companion</a></p>
          <label class="tgx-drop" for="tgClonArq">${ico("download", 16)}<span id="tgClonArqNome">${tg.clonArq ? esc(tg.clonArq.name) : "Escolher ZIP da captura"}</span></label><input type="file" id="tgClonArq" accept=".zip,application/zip" hidden>
          <label class="tgx-campo"><span class="tgx-rot">Nome do seu fluxo</span><input class="tgx-input" id="tgClonNome" maxlength="40" placeholder="Usar o nome do bot capturado"></label>
          <p id="tgClonProg" class="tgx-mut tgx-xs" role="status" aria-live="polite">${esc(tg.clonMsg || "")}</p><button class="tgx-btn tgx-prim" type="submit" ${trava}>Importar e revisar</button></form></details>
      <details class="tgx-card tgx-dobra"><summary><span>${ico("plus", 16)}ComeÃ§ar do zero</span><small class="tgx-mut">Por etapas ou no canvas</small></summary>
        <div class="tgx-dobra-corpo"><form id="tgFluxoNovo" class="tgx-pilha"><label class="tgx-campo"><span class="tgx-rot">Nome do fluxo</span><input class="tgx-input" id="tgFluxoNome" maxlength="40" placeholder="Ex.: Minha jornada VIP" required></label><button class="tgx-btn tgx-out" type="submit" ${cheio ? "disabled" : ""}>Criar fluxo por etapas</button></form>
          <button class="tgx-btn tgx-prim" type="button" data-tg="novocanvas" ${cheio ? "disabled" : ""}>${ico("flow", 16)}Criar no canvas</button></div></details>
      <details class="tgx-card tgx-dobra"><summary><span>${ico("box", 16)}Modelos e cÃ³digos</span><small class="tgx-mut">Modelo pronto, cÃ³digo ou JSON</small></summary>
        <div class="tgx-dobra-corpo"><div class="tgx-duas"><button class="tgx-btn tgx-out" data-tg="usarmodelo">Funil por seÃ§Ãµes</button><button class="tgx-btn tgx-out" data-tg="usarfoxpriv">Roteiro completo</button></div>
          <form id="tgImportar" class="tgx-pilha"><label class="tgx-campo"><span class="tgx-rot">Nome da cÃ³pia</span><input class="tgx-input" id="tgImpNome" maxlength="40" placeholder="Nome da nova cÃ³pia"></label>
          <label class="tgx-drop" for="tgImpArq">${ico("clip", 16)}<span id="tgImpArqNome">${esc(tg.impArq || "Escolher .zip, .json ou .txt")}</span></label><input type="file" id="tgImpArq" accept=".zip,.json,.txt" hidden>
          <textarea class="tgx-input tgx-area" id="tgImpCodigo" rows="3" placeholder="Ou cole o cÃ³digo HYDRA, SHK1 ou STG1â€¦">${esc(tg.impTexto)}</textarea><button class="tgx-btn tgx-out" type="submit">Importar cÃ³digo</button></form></div></details>
    </div></div>
  ${tg.biblioteca.length?'<h3 class="tg-sub-t">Biblioteca da plataforma</h3><div class="tg-grid">'+tg.biblioteca.map(cartaoBib).join('')+'</div>':''}`;
}
// Bot ligado ao fluxo: dÃ¡ a foto quando o fluxo nÃ£o tem uma prÃ³pria.
const botDoFluxo = (f) => (f?.botIds || []).map((id) => tg.bots.find((b) => b.id === id)).find(Boolean) || null;
function cartaoIdentidade(i) {
  const f = fluxo(), b = botDoFluxo(f), resp = i.respostaImediata === true ? "Responde na hora" : i.respostaImediata === false ? "Responde com atraso" : "";
  const foto = i.foto ? `<span class="tg-foto-bot"><img src="${esc(i.foto)}" alt="Foto do bot"></span>` : b ? avatarBot(b) : `<span class="tg-foto-bot">${ico("flow", 22)}</span>`;
  return `<div class="tgx tgx-solto"><section class="tgx-card tgx-ident"><div class="tgx-ident-perfil"><span class="tgx-ident-foto">${foto}</span><div><b>${esc(i.nome || b?.nome || "Seu bot")}</b><small class="tgx-mut">${i.usuario ? "@" + esc(i.usuario) : b ? "@" + esc(b.username) : "sem @"}${resp ? " Â· " + resp : ""}</small>
      ${i.foto || i.fotoUrl ? `<button type="button" class="tgx-btn tgx-ghost tgx-sm" data-tg="baixarfoto">${ico("download", 14)}Baixar foto</button>` : ""}</div></div>
    <div class="tgx-ident-form"><label class="tgx-campo"><span class="tgx-rot">Aplicar no meu bot</span><select class="tgx-input" id="tgsIdentBot">${tg.bots.map((x) => `<option value="${esc(x.id)}" ${x.id === b?.id ? "selected" : ""}>@${esc(x.username)} Â· ${esc(x.nome)}</option>`).join("")}</select></label>
      <label class="tgx-campo"><span class="tgx-rot">Nome de exibiÃ§Ã£o</span><input class="tgx-input" id="tgsIdentNome" maxlength="64" value="${esc(i.nome)}"></label>
      <div class="tgx-ident-acoes"><button type="button" class="tgx-btn tgx-prim tgx-sm" data-tg="aplicaridentidade" ${tg.bots.length ? "" : "disabled"}>Aplicar nome e foto</button><button type="button" class="tgx-btn tgx-out tgx-sm" data-tg="sincronizaridentidade" ${tg.bots.length ? "" : "disabled"}>Atualizar @ do Telegram</button></div>
      <small class="tgx-mut tgx-xs">Nome e foto mudam pelo painel. O @ de um bot nÃ£o muda: para outro @, crie um bot no <a class="tgx-link" href="https://t.me/BotFather" target="_blank" rel="noopener">BotFather</a> e conecte aqui.</small></div></section></div>`;
}
function cartaoFluxo(f) {
  const bots = f.botIds.map((id) => tg.bots.find((b) => b.id === id)).filter(Boolean), b = bots[0], grafo = f.config?.versao === 3, cheio = tg.fluxos.length >= 20;
  const foto = f.config?.identidade?.foto ? `<span class="tg-foto-bot"><img src="${esc(f.config.identidade.foto)}" alt=""></span>` : b ? avatarBot(b) : `<span class="tg-foto-bot">${ico("flow", 20)}</span>`;
  const loc = f.config?.idioma ? localeDe(f.config) : null;
  return `<article class="tgx-card tgx-fl"><div class="tgx-fl-topo"><span class="tgx-fl-foto">${foto}</span><div class="tgx-fl-id"><h3>${esc(f.nome)}</h3><p class="tgx-mut tgx-xs">${grafo ? `${f.config.grafo.nos.length} blocos Â· ` : "Por etapas Â· "}${bots.length} bot${bots.length === 1 ? "" : "s"}${loc && IDIOMAS[loc.idioma] ? ` Â· ${esc(IDIOMAS[loc.idioma].nome)} Â· ${esc(loc.moeda)}` : ""}</p></div>
      <details class="tgx-mais"><summary aria-label="Mais aÃ§Ãµes do fluxo">${ico("mais", 18)}</summary><div class="tgx-menu">
        ${grafo ? `<button type="button" data-tg="editar" data-id="${f.id}">${ico("edit", 15)}Editar por seÃ§Ãµes</button>` : ""}
        <button type="button" data-tg="compartilhar" data-id="${f.id}">${ico("send", 15)}Compartilhar</button>
        ${f.config?.idioma ? "" : `<button type="button" data-tg="abrirtraduzir" data-id="${f.id}" ${cheio ? "disabled" : ""}>${ico("chat", 15)}Traduzir</button>`}
        <button type="button" data-tg="dupfluxo" data-id="${f.id}" ${tg.ocupado || cheio ? "disabled" : ""}>${ico("copy", 15)}Duplicar</button>
        <button type="button" class="tgx-menu-perigo" data-tg="rmfluxo" data-id="${f.id}">${ico("trash", 15)}Excluir</button></div></details></div>
    <p class="tgx-fl-bots">${bots.map((x) => `<span>@${esc(x.username)}</span>`).join("") || '<span class="tgx-mut">Nenhum bot usando</span>'}</p>
    <div class="tgx-trio"><div><b>${f.resumo.leads}</b><small>Leads</small></div><div><b>${f.resumo.vips}</b><small>VIPs</small></div><div><b>${reais(f.resumo.receitaCentavos)}</b><small>Receita</small></div></div>
    <div class="tgx-duas">${grafo ? `<button type="button" class="tgx-btn tgx-prim tgx-sm" data-tg="abrircanvas" data-id="${f.id}">${ico("flow", 16)}Abrir canvas</button><button type="button" class="tgx-btn tgx-out tgx-sm" data-tg="editar" data-id="${f.id}">Editar fluxo</button>` : `<button type="button" class="tgx-btn tgx-prim tgx-sm" data-tg="editar" data-id="${f.id}">Editar fluxo</button>`}${bots.length ? `<button type="button" class="tgx-btn tgx-out tgx-sm" data-tg="dashfluxo" data-id="${f.id}">${ico("chart", 16)}Resultados</button>` : ""}</div></article>`;
}

// ---------- Editor ----------
function configurada(id) {
  if (ehGrafo()) return undefined;
  const c = tg.rasc.config, o = c.oferta;
  return { boas: c.boasVindas.length > 0, previas: c.previas.length > 0, planos: o.planos.length > 0, bump: !!o.bump.ativo, upsell: !!c.upsell.ativo, downsell: !!c.downsell.ativo, packs: o.packs.length > 0, assinatura: !!c.assinatura.renovar }[id];
}
// CobranÃ§as do funil: recolhidas; a pessoa abre se quiser ver ou testar.
function vCobrancasDobradas() { const n = cobrancasDoFluxo(tg.rasc.config).length; return `<div class="tgx tgx-solto"><details class="tgx-card tgx-dobra"><summary><span>${ico("cash", 16)}CobranÃ§as do funil</span><small class="tgx-mut">${n} preparada${n === 1 ? "" : "s"} Â· clique para ver</small></summary><div class="tgx-dobra-corpo tgx-cobr">${vCobrancasProntas(tg.rasc.config, tg.gateways)}</div></details></div>`; }
function telaEditor() {
  const f = fluxo(); if (!f || !tg.rasc) return "";
  const todas = menuAtual().flatMap(([, l]) => l), atual = todas.find((s) => s[0] === tg.secao) || todas[0];
  const pend = [...new Set(f.botIds.flatMap((id) => tg.bots.find((b) => b.id === id)?.problemas || []))];
  return `<div class="tg-editor ${tg.secao==='visao'?'tgs-wide':''} ${ehGrafo()&&tg.secao==='roteiro'&&tg.visao==='canvas'?'tgs-canvas':''}">
    <header class="tg-vidro tg-barra"><button class="btn tg-btn-ic" data-tg="tela" data-v="fluxos">${ico("back", 15)} Fluxos</button>
      <input class="tg-nome" data-nome="1" value="${esc(tg.rasc.nome)}" maxlength="40" aria-label="Nome do fluxo"><span class="tg-estado ${tg.sujo ? "sujo" : ""}" id="tgEstado">${tg.sujo ? "AlteraÃ§Ãµes nÃ£o salvas" : "Tudo salvo"}</span><span class="tg-espaco"></span><button class="btn tg-btn-ic" data-tg="dashfluxo" data-id="${esc(f.id)}" ${f.botIds.length ? "" : "hidden"}>${ico("chart", 15)} Resultados</button><button class="btn tg-btn-ic tg-seq-botao" data-tg="abrirseq" data-v="recuperacao" ${ehGrafo()?"":"hidden"}>${ico("spark", 15)} Remarketing automÃ¡tico</button><details class="tg-ferramentas"><summary class="btn tg-btn-ic">${ico("spark", 15)} Ferramentas</summary><div>
      ${tg.admin ? `<button class="btn tg-btn-ic" data-tg="publicar">${ico("box", 15)} Publicar na biblioteca</button>` : ""}
      <button class="btn tg-btn-ic" data-tg="variacoes">â†» Mudar variaÃ§Ãµes</button>
      ${ehGrafo()?`<button class="btn tg-btn-ic" data-tg="ofertaentrada">ï¼‹ Adicionar taxa de entrada</button>`:""}
      <button class="btn tg-btn-ic" data-tg="baseplanos">3 planos + downsell %</button>
      <button class="btn tg-btn-ic" data-tg="exportar">${ico("send", 15)} Compartilhar fluxo</button>
      <button class="btn tg-btn-ic" data-tg="modelo">${ico("spark", 15)} Carregar funil completo</button></div></details>
      <button class="btn prim" id="tgSalvar" data-tg="salvar" ${tg.sujo && !tg.ocupado ? "" : "disabled"}>Salvar alteraÃ§Ãµes</button></header>
    <div class="tg-corpo"><nav class="tg-vidro tg-nav" aria-label="SeÃ§Ãµes do fluxo">${menuAtual().map(([g, l]) => `<div class="tg-nav-secao"><p class="tg-grupo">${g}</p><div class="tg-trilha">${l.map(([id, nome, ic]) => { const ok = configurada(id); return `<button class="${tg.secao === id ? "sel" : ""}" data-tg="secao" data-s="${id}"><i class="tg-no">${ico(ic, 15)}</i><span>${nome}</span>${ok === true ? `<em class="on">${ico("check", 11)}</em>` : ok === false ? `<em></em>` : ""}</button>`; }).join("")}</div></div>`).join("")}</nav>
      <div class="tg-vidro tg-conteudo"><div class="tg-titulo"><h2>${atual[1]}</h2></div>
        ${tg.rasc.config.identidade ? cartaoIdentidade(tg.rasc.config.identidade) : ""}
        ${tg.avisosImport.length ? `<details class="tg-aviso tgs-import-notes"><summary>Fluxo importado Â· ${tg.avisosImport.length} ponto(s) para revisar</summary><ul>${tg.avisosImport.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}
        ${pend.length && !ANALISE.includes(tg.secao) ? `<div class="tg-aviso"><b>Falta resolver para ativar:</b><ul>${pend.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
        <div id="tgImportacaoMidias">${statusImportacaoMidias()}</div>${tg.secao==='visao'&&!tg.rasc.config.idioma?vCobrancasDobradas():''}${secao(tg.secao, f)}</div>
      ${vMockupTelegram({nome:tg.rasc.config.identidade?.nome||f.botIds.map(id=>tg.bots.find(b=>b.id===id)?.nome).find(Boolean)||'Seu bot',usuario:tg.rasc.config.identidade?.usuario||f.botIds.map(id=>tg.bots.find(b=>b.id===id)?.username).find(Boolean)||'',foto:tg.rasc.config.identidade?.fotoUrl||tg.rasc.config.identidade?.foto||'',secao:atual[1]})}</div></div>`;
}

const valor = (path) => path.split(".").reduce((o, k) => o?.[k], tg.rasc.config);
const mostrar = (path, t) => { const v = valor(path); return t === "reais" ? (Number(v || 0) / 100).toFixed(2).replace(".", ",") : v ?? ""; };
const entrada = (rot, path, o = {}) => `<label class="tg-f ${o.largo ? "tg-largo" : ""}"><span>${rot}</span><input data-p="${path}" data-t="${o.t || "txt"}" value="${esc(mostrar(path, o.t))}" placeholder="${esc(o.ph || "")}" ${o.attr || ""}></label>`;
const area = (rot, path, o = {}) => `<label class="tg-f tg-largo"><span>${rot}</span><textarea rows="${o.linhas || 2}" maxlength="${o.max || 2000}" data-p="${path}" data-t="txt" placeholder="${esc(o.ph || "")}">${esc(mostrar(path))}</textarea></label>`;
const chave = (rot, path, dica = "") => `<label class="tg-sw tg-largo"><input type="checkbox" data-p="${path}" data-t="bool" ${valor(path) ? "checked" : ""}><i></i><span>${rot}${dica ? `<small>${dica}</small>` : ""}</span></label>`;
const dica = (t) => `<p class="tg-dica">${t}</p>`;
const VARS = dica("VariÃ¡veis nos textos: <code>{nome}</code> primeiro nome Â· <code>{valor}</code> preÃ§o Â· <code>{link}</code> convite do VIP Â· <code>{suporte}</code> seu @ de suporte");

// Tempo com unidade: segundos, minutos, horas ou dias (o valor guardado Ã© sempre em segundos).
const UNID = [["segundos", 1], ["minutos", 60], ["horas", 3600], ["dias", 86400]];
const melhorUnid = (s) => s && s % 86400 === 0 ? 3 : s && s % 3600 === 0 ? 2 : s && s % 60 === 0 ? 1 : 0;
const duracao = (rot, path, o = {}) => { const s = Number(valor(path) || 0), u = melhorUnid(s); return `<label class="tg-f ${o.largo ? "tg-largo" : ""}"><span>${rot}</span><div class="tg-dur"><input type="number" min="${o.zero ? 0 : 1}" data-dur="${path}" data-zero="${o.zero ? 1 : ""}" value="${s ? s / UNID[u][1] : o.zero ? 0 : 1}"><select data-dur-u="${path}">${UNID.map(([n], i) => `<option value="${i}" ${i === u ? "selected" : ""}>${n}</option>`).join("")}</select></div></label>`; };
const fmtDur = formatarPausaTelegram;

function secao(s, f) {
  const c = tg.rasc.config;
  if (s === "visao") return vFluxoStudio(c);
  if (s === 'fetiche') { c.fetiche ||= {ativo:false,atrasoMin:2,pergunta:'Posso te fazer uma pergunta? VocÃª tem algum fetiche ou desejo que gostaria de realizar?',perguntaValor:'Entendi. Quanto vocÃª pagaria para realizar esse desejo?'};const x=c.fetiche;return `<section class="tgx-card tgx-form"><h3>Conversa pÃ³s-compra</h3><p class="tgx-mut">Depois da confirmaÃ§Ã£o do pagamento, o bot faz duas perguntas. As respostas aparecem em Conversas e vocÃª pode continuar o atendimento por lÃ¡.</p><label class="tgx-campo"><span class="tgx-rot">Ativar automaÃ§Ã£o</span><input type="checkbox" data-p="fetiche.ativo" data-t="bool" ${x.ativo?'checked':''}></label><label class="tgx-campo"><span class="tgx-rot">Esperar apÃ³s o pagamento</span><select class="tgx-input" data-p="fetiche.atrasoMin" data-t="int">${[1,2,3].map(n=>`<option value="${n}" ${Number(x.atrasoMin)===n?'selected':''}>${n} minuto${n>1?'s':''}</option>`).join('')}</select></label><label class="tgx-campo"><span class="tgx-rot">Pergunta sobre o desejo</span><textarea class="tgx-input" data-p="fetiche.pergunta" maxlength="1000">${esc(x.pergunta)}</textarea></label><label class="tgx-campo"><span class="tgx-rot">Pergunta sobre o valor</span><textarea class="tgx-input" data-p="fetiche.perguntaValor" maxlength="1000">${esc(x.perguntaValor)}</textarea></label><p class="tgx-mut tgx-xs">O relÃ³gio do bot precisa chamar /api/telegram/cron a cada minuto para enviar no horÃ¡rio escolhido.</p></section>`; }
  if (s === "funil") return vFunil();
  if(s==='entregavel'){c.entregavel||=normalizarEntregavel({modo:'grupo'});return vEntregavel(c)+(c.entregavel.modo==='bot'?midias('entregavel.midias','Arquivos entregues pelo bot'):'');}
  if(s==="recebimentos")return vRecebimentos();
  if (s === "bots") return secBots(f);
  if (s === "roteiro") return secRoteiro();
  if (s === "midias") return secMidias();
  if (s === "boas") return `${dica("A primeira coisa que a pessoa recebe quando envia /start. Combine mensagens, mÃ­dias e pausas (de segundos a dias).")}${passos("boasVindas")}${VARS}`;
  if (s === "previas") return `${dica("Mostre uma amostra do conteÃºdo antes de apresentar os planos. Chega depois das boas-vindas.")}${passos("previas")}`;
  if (s === "planos") return secPlanos(c);
  if (s === "packs") return `${dica("ConteÃºdos vendidos avulsos. Aparecem no mesmo menu dos planos e sÃ£o entregues assim que o Pix Ã© pago.")}
    <div class="tg-lista">${c.oferta.packs.map((p, i) => `<article class="tg-item"><header><b>Pack ${i + 1}</b>${mover("oferta.packs", i, c.oferta.packs.length)}</header><div class="tg-campos">
      ${entrada("Nome", `oferta.packs.${i}.nome`, { ph: "Ex.: Pack de fotos" })}${entrada("Valor (R$)", `oferta.packs.${i}.centavos`, { t: "reais", attr: 'inputmode="decimal"' })}
      ${area("Mensagem de entrega", `oferta.packs.${i}.texto`, { ph: "Texto enviado depois do pagamento" })}<div class="tg-largo">${midias(`oferta.packs.${i}.midias`, "MÃ­dias entregues")}</div></div></article>`).join("")}</div>
    ${c.oferta.packs.length < 8 ? botaoAdd("oferta.packs", "pack", "+ Adicionar pack") : ""}`;
  if (s === "bump") return `${dica("Uma oferta extra feita no momento da compra: a pessoa escolhe o plano e o bot pergunta se quer adicionar o bÃ´nus ao mesmo Pix.")}
    <div class="tg-campos">${chave("Ativar order bump", "oferta.bump.ativo")}${c.oferta.bump.ativo ? `${entrada("Nome do bÃ´nus", "oferta.bump.nome", { ph: "Ex.: Pack bÃ´nus" })}${entrada("Valor adicional (R$)", "oferta.bump.centavos", { t: "reais", attr: 'inputmode="decimal"' })}
      ${area("Pergunta ao cliente", "oferta.bump.texto", { ph: "Quer levar tambÃ©m o Pack bÃ´nus por {valor}?" })}${area("Mensagem de entrega", "oferta.bump.entrega", { ph: "Aqui estÃ¡ o seu bÃ´nus" })}<div class="tg-largo">${midias("oferta.bump.midias", "MÃ­dias entregues")}</div>` : ""}</div>`;
  if (s === "upsell" || s === "downsell") return secExtra(s, c);
  if (s === "assinatura") return `${dica("A duraÃ§Ã£o vem do plano escolhido. Aqui vocÃª liga o aviso de renovaÃ§Ã£o: antes de vencer, o bot envia um novo Pix; ao pagar, o acesso Ã© estendido. Quem deixa vencer Ã© removido do grupo.")}
    <div class="tg-campos">${chave("Avisar e cobrar a renovaÃ§Ã£o", "assinatura.renovar")}${c.assinatura.renovar ? `${entrada("Avisar quantos dias antes", "assinatura.avisoDias", { t: "int", attr: 'type="number" min="1" max="30"' })}${area("Mensagem de renovaÃ§Ã£o", "assinatura.texto", { ph: "Seu acesso VIP vence em breve. Renove agora com o Pix abaixo:" })}` : ""}
      ${area("Mensagem quando o acesso expira", "mensagemExpirou", { max: 1000 })}</div>`;
  return analiseSecao(s);
}

function passos(caminho) {
  const l = valor(caminho) || [];
  return `<div class="tg-lista">${l.map((e, i) => `<article class="tg-item"><header>${ico(e.tipo === "mensagem" ? "chat" : e.tipo === "midia" ? "image" : "clock", 17)}<b>${e.tipo === "mensagem" ? "Mensagem" : e.tipo === "midia" ? "Foto, vÃ­deo ou Ã¡udio" : "Pausa"}</b>${mover(caminho, i, l.length)}</header>
    <div class="tg-campos">${e.tipo === "mensagem" ? area("Texto", `${caminho}.${i}.texto`, { max: 4000, ph: "Escreva a mensagemâ€¦" }) : e.tipo === "espera" ? duracao("Esperar", `${caminho}.${i}.segundos`) : `${midiaCampos(`${caminho}.${i}.midia`, e.midia)}${area("Legenda (opcional)", `${caminho}.${i}.texto`, { max: 1024 })}`}</div></article>`).join("") || '<p class="tg-vazio">Nada aqui ainda.</p>'}</div>
    <div class="tg-add-linha"><button class="btn" data-tg="add" data-lista="${caminho}" data-novo="msg">+ Mensagem</button><button class="btn" data-tg="add" data-lista="${caminho}" data-novo="midia">+ MÃ­dia</button><button class="btn" data-tg="add" data-lista="${caminho}" data-novo="espera">+ Pausa</button></div>`;
}
const mover = (lista, i, n) => `<span class="tg-espaco"></span><button class="btn sm" data-tg="mv" data-lista="${lista}" data-i="${i}" data-d="-1" ${i === 0 ? "disabled" : ""} aria-label="Subir">â†‘</button><button class="btn sm" data-tg="mv" data-lista="${lista}" data-i="${i}" data-d="1" ${i === n - 1 ? "disabled" : ""} aria-label="Descer">â†“</button><button class="btn sm tg-perigo" data-tg="rm" data-lista="${lista}" data-i="${i}" aria-label="Remover">Remover</button>`;
const botaoAdd = (lista, novo, rot) => `<div class="tg-add-linha"><button class="btn" data-tg="add" data-lista="${lista}" data-novo="${novo}">${rot}</button></div>`;

function midiaCampos(path, m) {
  return `<label class="tg-f"><span>Tipo</span><select data-p="${path}.tipo" data-t="midiatipo">${[["foto", "Foto"], ["video", "VÃ­deo"], ["audio", "Ãudio"], ["voz", "Mensagem de voz"], ["documento", "Arquivo"]].map(([v, n]) => `<option value="${v}" ${m.tipo === v ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <label class="tg-f"><span>Link pÃºblico (https)</span><input data-p="${path}.url" data-t="midiaurl" value="${esc(m.url)}" placeholder="https://â€¦/video.mp4"></label>
    <label class="tg-envio tg-largo"><span>${m.fileId ? `${ico("check", 15)} Arquivo enviado. Trocar` : `${ico("clip", 15)} Ou envie o arquivo do computador`}</span><input type="file" data-up="${path}" accept="image/*,video/*,audio/*,.pdf,.zip"></label>`;
}
function midias(lista, rot) {
  const l = valor(lista) || [];
  return `<div class="tg-sub"><b>${rot}</b>${l.map((m, i) => `<div class="tg-midia"><div class="tg-campos">${midiaCampos(`${lista}.${i}`, m)}</div><button class="btn sm tg-perigo" data-tg="rm" data-lista="${lista}" data-i="${i}" aria-label="Remover mÃ­dia">Ã—</button></div>`).join("")}${l.length < 10 ? `<button class="btn sm" data-tg="add" data-lista="${lista}" data-novo="midiaitem">+ MÃ­dia</button>` : ""}</div>`;
}
function followups(lista) {
  const l = valor(lista) || [];
  return `<div class="tg-sub"><b>Follow-up</b><small>Mensagens enviadas se a pessoa nÃ£o agir. Se houver Pix aberto, ele Ã© reenviado junto.</small>${l.map((x, i) => `<div class="tg-fu">${duracao("Depois de", `${lista}.${i}.segundos`)}<label class="tg-f"><span>Mensagem</span><input data-p="${lista}.${i}.texto" data-t="txt" value="${esc(x.texto)}" placeholder="Mensagem de lembrete" maxlength="1000"></label><button class="btn sm tg-perigo" data-tg="rm" data-lista="${lista}" data-i="${i}" aria-label="Remover">Ã—</button></div>`).join("")}${l.length < 6 ? `<button class="btn sm" data-tg="add" data-lista="${lista}" data-novo="follow">+ Follow-up</button>` : ""}</div>`;
}

function secPlanos(c) {
  const o = c.oferta;
  return `${dica("A vitrine de vendas: o bot apresenta os planos em botÃµes, gera o Pix do plano escolhido e libera o grupo VIP depois da confirmaÃ§Ã£o do pagamento.")}
    <div class="tg-campos">${area("Mensagem que apresenta os planos", "oferta.texto", { ph: "Escolha o seu acesso:" })}${area("Mensagem acima do Pix", "oferta.textoPix", { ph: "Pague o Pix abaixo e o acesso Ã© liberado na hora." })}
      ${area("Mensagem ao pagar (com o convite)", "oferta.aoPagar", { linhas: 3, ph: "Pagamento confirmado! Entre no grupo: {link}" })}</div>
    <div class="tg-lista">${o.planos.map((p, i) => `<article class="tg-item"><header><b>Plano ${i + 1}</b>${mover("oferta.planos", i, o.planos.length)}</header><div class="tg-campos tg-tres">
      ${entrada("Nome", `oferta.planos.${i}.nome`, { ph: "Ex.: VIP mensal" })}${entrada("Valor (R$)", `oferta.planos.${i}.centavos`, { t: "reais", attr: 'inputmode="decimal"' })}${entrada("DuraÃ§Ã£o (dias, 0 = vitalÃ­cio)", `oferta.planos.${i}.dias`, { t: "int", attr: 'type="number" min="0" max="3650"' })}</div></article>`).join("")}</div>
    ${o.planos.length < 8 ? botaoAdd("oferta.planos", "plano", "+ Adicionar plano") : ""}${followups("oferta.followups")}${VARS}`;
}

function secExtra(s, c) {
  const x = c[s], d = s === "upsell";
  return `${dica(d ? "Depois do pagamento do plano, o bot oferece algo a mais. Se a pessoa aceitar, gera um novo Pix e entrega na hora." : "A oferta menor, para quem nÃ£o comprou. Aparece para quem recusou o upsell e, se vocÃª quiser, para quem nÃ£o pagou a oferta principal a tempo.")}
    <div class="tg-campos">${chave(`Ativar ${d ? "upsell" : "downsell"}`, `${s}.ativo`)}${x.ativo ? `${entrada("Nome da oferta", `${s}.nome`, { ph: "Ex.: Pacote extra" })}${entrada("Valor (R$)", `${s}.centavos`, { t: "reais", attr: 'inputmode="decimal"' })}
      ${area("Mensagem da oferta", `${s}.texto`, { ph: "Quer levar o pacote extra por {valor}?" })}${entrada("BotÃ£o de aceitar", `${s}.botaoSim`, { ph: "Quero! (preÃ§o)" })}${entrada("BotÃ£o de recusar", `${s}.botaoNao`, { ph: "Agora nÃ£o" })}
      ${d ? "" : duracao("Oferecer tambÃ©m a quem nÃ£o pagar em (0 = sÃ³ quem recusar o upsell)", "downsell.aposSeg", { zero: true, largo: true })}
      ${area("Mensagem de entrega", `${s}.entrega`, { ph: "Aqui estÃ¡ o seu conteÃºdo" })}<div class="tg-largo">${midias(`${s}.midias`, "MÃ­dias entregues")}</div><div class="tg-largo">${followups(`${s}.followups`)}</div>` : ""}</div>`;
}

function secBots(f) {
  const ligados = f.botIds.map((id) => tg.bots.find((b) => b.id === id)).filter(Boolean), livres = tg.bots.filter((b) => b.fluxoId !== f.id);
  return `<section class="tg-conectar"><header class="tg-conectar-titulo"><span class="tg-conectar-icone">${ico("bot", 23)}</span><div><span class="tg-assinatura">DISTRIBUIÃ‡ÃƒO DO FLUXO</span><h2>${ligados.length ? "Bots deste fluxo" : "Conecte seu bot ao fluxo"}</h2><p>Gerencie os bots que levam esta conversa ao seu pÃºblico.</p></div><span class="tg-conectar-total">${ligados.length}<small> / 5 bots</small></span></header>
    ${ligados.length ? `<div class="tg-lista tg-conectados">${ligados.map((b) => `<div class="tg-linha-bot"><div class="tg-av">${ico("bot", 20)}</div><div><b>${esc(b.nome)}</b><small>@${esc(b.username)}</small></div><span class="tg-chip ${b.ativo ? "on" : ""}">${b.ativo ? "Ativo" : "Inativo"}</span><div class="tg-bot-controles"><button class="btn sm" data-tg="bot" data-id="${b.id}">Configurar</button><button class="btn sm" data-tg="desvincular" data-id="${b.id}">Desvincular</button></div></div>`).join("")}</div>` : `<div class="tg-conectar-vazio"><span>${ico("flow", 28)}</span><div><h3>Um fluxo pronto. O prÃ³ximo passo Ã© conectar.</h3><p>Vincule um bot abaixo para usar este roteiro no Telegram.</p></div></div>`}
    ${livres.length ? `<div class="tg-conectar-escolha"><div class="tg-sel"><span>Bot disponÃ­vel</span><input type="hidden" id="tgAddBot" value="${esc(livres[0].id)}"><details class="tg-dropdown" name="tg-escolher-bot"><summary aria-label="Escolher bot para este fluxo"><span id="tgAddBotNome">${esc(livres[0].nome)} <small>@${esc(livres[0].username)}</small></span>${ico("back", 14)}</summary><div class="tg-dropdown-lista">${livres.map((b, i) => `<button type="button" data-tg="selecionarbot" data-id="${esc(b.id)}" aria-pressed="${i === 0}"><span><b>${esc(b.nome)}</b><small>@${esc(b.username)}</small></span>${ico("bot", 15)}</button>`).join("")}</div></details></div><button class="btn prim tg-btn-ic" data-tg="vincular" ${tg.ocupado ? "disabled" : ""}>${ico("plus", 15)} Vincular bot</button></div>` : `<p class="tg-conectar-pronto">${ico("check", 15)} Todos os seus bots estÃ£o vinculados a este fluxo.</p>`}
    <div class="tg-conectar-metricas"><header><h3>VisÃ£o geral do fluxo</h3><span>Resultados dos bots vinculados</span></header><div class="tg-kpis">${kpi("users", "Leads", f.resumo.leads)}${kpi("crown", "VIPs ativos", f.resumo.vips)}${kpi("bag", "Vendas", f.resumo.vendas)}${kpi("cash", "Receita", reais(f.resumo.receitaCentavos))}</div></div>
    <div class="tg-conectar-suporte"><div><h3>Contato de suporte</h3><p>Use <code>{suporte}</code> nos textos para exibir este contato.</p></div>${entrada("Seu @ no Telegram (opcional)", "suporte", { ph: "@seusuporte" })}</div></section>`;
}

// ---------- prÃ©via no celular ----------
const NOME_MIDIA = { foto: "Foto", video: "VÃ­deo", audio: "Ãudio", voz: "Mensagem de voz", documento: "Arquivo" }, ICO_MIDIA = { foto: "image", video: "video", audio: "audio", voz: "audio", documento: "file" };
function bolhasDe(sec) {
  if(sec==='entregavel')return bolhasEntregavel(tg.rasc.config.entregavel);
  if (ehGrafo()) return bolhasGrafo();
  const c = tg.rasc.config, o = c.oferta, b = o.bump;
  const doPasso = (l) => (l || []).map((e) => e.tipo === "mensagem" ? { x: e.texto } : e.tipo === "midia" ? { x: e.texto, midia: e.midia?.tipo || "foto", recurso:e.midia } : { pausa: e.segundos ?? e.minutos * 60 });
  const menu = (soPacks) => [{ x: o.texto || "Escolha uma opÃ§Ã£o:", botoes: [...(soPacks ? [] : o.planos.map((p) => `${p.nome || "Plano"} â€” ${reais(p.centavos)}${p.dias ? ` (${p.dias} dias)` : ""}`)), ...o.packs.map((p) => `${p.nome || "Pack"} â€” ${reais(p.centavos)}`)] }];
  const pix = (v) => [{ x: o.textoPix || "Para liberar o acesso, pague o Pix abaixo.", pix: reais(v), botoes: ["JÃ¡ paguei"] }];
  const extra = (k) => { const x = c[k]; return x.ativo ? [{ x: x.texto, valor: reais(x.centavos), botoes: [x.botaoSim || `Quero! (${reais(x.centavos)})`, x.botaoNao || "Agora nÃ£o"] }, ...(x.entrega ? [{ x: x.entrega }] : []), ...(x.midias || []).map((m) => ({ midia: m.tipo, recurso:m }))] : []; };
  const bump = b.ativo ? [{ x: b.texto, valor: reais(b.centavos), botoes: [`Sim, adicionar (+${reais(b.centavos)})`, "NÃ£o, obrigado"] }, ...(b.entrega ? [{ x: b.entrega }] : [])] : [];
  const planos = [...menu(false), ...pix(o.planos[0]?.centavos || 0), ...(c.entregavel?bolhasEntregavel(c.entregavel):[{ x: o.aoPagar || "Pagamento confirmado! Seu acesso: {link}" }])];
  const packs = o.packs.length ? [...menu(true), ...o.packs.slice(0, 1).flatMap((p) => [{ x: p.texto }, ...(p.midias || []).map((m) => ({ midia: m.tipo, recurso:m }))])] : [];
  const assin = c.assinatura.renovar ? [{ x: c.assinatura.texto || "Seu acesso VIP vence em breve. Renove agora:", pix: reais(o.planos[0]?.centavos || 0), botoes: ["JÃ¡ paguei"] }, { x: c.mensagemExpirou }] : [];
  const mapa = { boas: doPasso(c.boasVindas), previas: doPasso(c.previas), planos, bump, upsell: extra("upsell"), downsell: extra("downsell"), packs, assinatura: assin };
  if (mapa[sec]) return mapa[sec];
  return [...mapa.boas, ...mapa.previas, ...(o.planos.length ? planos : []), ...bump.slice(0, 1), ...mapa.upsell.slice(0, 1)]; // visÃ£o geral da jornada
}
const subst = (t, b = {}) => String(t || "").replace(/\{nome\}/g, "Maria").replace(/\{valor\}/g, b.valor || b.pix || "[valor do plano]").replace(/\{link\}/g, "[link de acesso gerado apÃ³s pagamento]").replace(/\{suporte\}/g, tg.rasc?.config.suporte || "@suporte");
function atualizarFone() {
  const el = document.getElementById("tgChat"); if (!el || !tg.rasc) return;
  const rolagem = el.scrollTop;
  const lista = bolhasDe(tg.secao), hora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  el.innerHTML = lista.length ? `<div class="tg-dia">Hoje</div>${lista.map((b) => b.nota ? `<div class="tg-pausa">${ico("clock", 12)} ${esc(b.nota)}</div>` : b.pausa !== undefined ? `<div class="tg-pausa">${ico("clock", 12)} ${b.acao === "record_voice" ? "gravando Ã¡udio" : b.acao ? "digitando" : "aguarda"} ${fmtDur(b.pausa)}</div>`
    : `<div class="tg-bolha"><div class="tg-bolha-c">${b.midia ? `${vMidiaPreviaTelegram(b.recurso||{tipo:b.midia})}` : ""}${b.x ? `<p>${esc(subst(b.x, b))}</p>` : ""}${b.pix ? `<p class="tg-pixv"><b>Valor:</b> ${esc(b.pix)}</p><small class="tg-pix-preview">O cÃ³digo Pix serÃ¡ gerado no atendimento apÃ³s a escolha da oferta.</small>` : ""}<span class="tg-h">${hora}</span></div>${b.botoes?.length ? `<div class="tg-bbtn">${b.botoes.map((x,i) => vBotaoPreviaTelegram(subst(x,b),b.linksBotoes?.[i])).join("")}</div>` : ""}</div>`).join("")}`
    : `<div class="tg-fone-vazio">Nada para mostrar ainda.<br>Preencha esta seÃ§Ã£o.</div>`;
  el.scrollTop = rolagem;
}

// ---------- anÃ¡lises ----------
function analiseSecao(s) {
  const a = tg.analise;
  const topo = `<div class="tg-linha"><button class="btn sm tg-btn-ic" data-tg="atualizar">${ico("refresh", 14)} Atualizar</button></div>`;
  if (!a) return '<p class="tg-vazio">Carregandoâ€¦</p>';
  if (s === "starts") return `${topo}${startsVista(a.starts)}`;
  if (s === "followup") return `${topo}${vRemarketing(tg)}`;
  if (s === "pagamentos") return `${topo}<div class="tg-kpis">${kpi("cash", "Receita", reais(a.resumo.receitaCentavos))}${kpi("bag", "Vendas", a.resumo.vendas)}${kpi("clock", "Aguardando Pix", a.resumo.aguardando)}${kpi("crown", "VIPs ativos", a.resumo.vips)}</div>
    ${tabela(["Cliente", "Valor", "SituaÃ§Ã£o", "Data"], a.pagamentos.map((p) => [`${esc(p.nome)}${p.username ? ` <small>@${esc(p.username)}</small>` : ""}${p.renovacao ? ' <em class="tg-tag">renovaÃ§Ã£o</em>' : ""}`, dinheiro(p.moeda && p.moeda !== "BRL" ? { idioma: "en", moeda: p.moeda } : null, p.centavos), `<span class="tg-st tg-st-${p.status === "paid" ? "fim" : "pix"}">${p.status === "paid" ? "Pago" : "Aguardando"}</span>`, data(p.pagoEm || p.criadoEm)]), "Nenhuma cobranÃ§a ainda.")}`;
  if (s === "top") return `${topo}${tabela(["#", "Cliente", "Total pago", "Compras", "Acesso atÃ©"], a.ranking.map((r, i) => [i + 1, `${esc(r.nome)}${r.username ? ` <small>@${esc(r.username)}</small>` : ""}`, `<b>${reais(r.totalCentavos)}</b>`, r.compras, r.ativo ? (r.vipExpiraEm ? data(r.vipExpiraEm) : "VitalÃ­cio") : "Sem acesso"]), "Ainda nÃ£o hÃ¡ compradores.")}`;
  if (s === "botoes") { const max = Math.max(1, ...a.botoes.map((b) => b.cliques)); return `${topo}<div class="tg-barras">${a.botoes.map((b) => `<div class="tg-barra-l"><span>${esc(b.nome)}</span><div><i style="width:${Math.round(b.cliques / max * 100)}%"></i></div><b>${b.cliques}</b></div>`).join("") || '<p class="tg-vazio">Nenhum clique registrado ainda.</p>'}</div>`; }
  const max = Math.max(1, a.conversoes[0]?.total || 1);
  return `${topo}<div class="tg-funil">${a.conversoes.map((c, i) => `<div class="tg-etapa-f"><div class="tg-fb" style="width:${Math.max(8, Math.round(c.total / max * 100))}%"><b>${c.total}</b></div><span>${esc(c.nome)}${i ? ` <small>${Math.round(c.total / max * 100)}%</small>` : ""}</span></div>`).join("")}</div>
    <h3 class="tg-sub-t">Contatos</h3>${tabela(["Contato", "SituaÃ§Ã£o", "Etapa", "Ãšltimo movimento"], a.leads.map((l) => [`${esc(l.nome || "â€”")}${l.username ? ` <small>@${esc(l.username)}</small>` : ""}`, `<span class="tg-st tg-st-${l.status}">${STATUS[l.status] || l.status}</span>${l.erro ? ` <small class="tg-erro">${esc(l.erro)}</small>` : ""}`, l.etapa, data(l.atualizadoEm)]), "NinguÃ©m falou com o bot ainda.")}`;
}
function startsVista(st) {
  if (!st) return '<p class="tg-vazio">Sem dados de starts ainda.</p>';
  const maxH = Math.max(1, ...st.porHora), maxD = Math.max(1, ...st.porDia.map((d) => d.starts)), pct = (n) => st.total ? Math.round(n / st.total * 100) : 0;
  return `<div class="tg-kpis">${kpi("bot", "Starts hoje", st.hoje)}${kpi("clock", "Ontem", st.ontem)}${kpi("chart", "Ãšltimos 7 dias", st.d7)}${kpi("crown", "Total de pessoas", st.total)}</div>
    <p class="tg-dica">${st.reinicios} reinÃ­cio(s) de /start Â· ${st.bloquearam} pessoa(s) bloquearam o bot (${pct(st.bloquearam)}%) Â· Ãºltimos 30 dias: ${st.d30}</p>
    <h3 class="tg-sub-t">Starts por hora (hoje)</h3><div class="tg-barras-v">${st.porHora.map((n, h) => `<div title="${h}h: ${n}"><i style="height:${Math.round(n / maxH * 100)}%"></i><small>${h % 3 === 0 ? h : ""}</small></div>`).join("")}</div>
    <h3 class="tg-sub-t">Starts por dia (14 dias)</h3><div class="tg-barras-v">${st.porDia.map((d) => `<div title="${esc(d.dia)}: ${d.starts}"><i style="height:${Math.round(d.starts / maxD * 100)}%"></i><small>${esc(d.dia.slice(8))}</small></div>`).join("")}</div>
    <h3 class="tg-sub-t">De onde vieram (parÃ¢metro do link t.me/seubot?start=origem)</h3>${tabela(["Origem", "Starts", "Pagaram", "ConversÃ£o"], st.origens.map((o) => [esc(o.origem), o.starts, o.pagaram, o.conversao + "%"]), "Ainda sem starts.")}`;
}
function followupVista(fu) {
  const f = tg.fu, aud = fu?.audiencias || {}, off = f.rodando ? "disabled" : "";
  if (!fu) return '<p class="tg-vazio">Carregandoâ€¦</p>';
  return `<div class="tg-kpis">${kpi("send", "PÃºblico escolhido", aud[f.filtro] ?? 0)}${kpi("chat", "Voltaram pelo botÃ£o", fu.voltaram)}${kpi("bot", "Bots ativos", fu.botsAtivos)}</div>
    <div class="tg-campos"><label class="tg-campo"><span>Para quem enviar</span><select data-fu="filtro" ${off}>${Object.entries(fu.filtros).map(([k, n]) => `<option value="${k}" ${k === f.filtro ? "selected" : ""}>${esc(n)} (${aud[k] ?? 0})</option>`).join("")}</select></label>
    <label class="tg-campo"><span>SÃ³ quem parou hÃ¡ pelo menos (horas)</span><input data-fu="minHoras" type="number" min="0" max="720" value="${esc(String(f.minHoras))}" ${off}></label>
    <label class="tg-campo tg-largo"><span>Mensagem ({nome} vira o primeiro nome)</span><textarea data-fu="texto" rows="4" maxlength="1000" ${off}>${esc(f.texto)}</textarea></label>
    <label class="tg-campo"><span>BotÃ£o que reinicia o funil (vazio = sem botÃ£o)</span><input data-fu="botao" maxlength="40" value="${esc(f.botao)}" ${off}></label></div>
    <div class="tg-linha">${f.rodando ? `<button class="btn sm" data-tg="fuparar">Parar envio</button>` : `<button class="btn sm prim" data-tg="fuenviar">Enviar follow-up</button>`}<span class="tg-dica">${esc(f.msg)}</span></div>
    <p class="tg-dica">Cada pessoa recebe a mesma campanha uma vez sÃ³. Quem bloqueou o bot Ã© marcado e nÃ£o recebe mais. Mantenha esta pÃ¡gina aberta atÃ© terminar; se fechar, Ã© sÃ³ abrir e enviar de novo: quem jÃ¡ recebeu nÃ£o repete.</p>
    ${fu.campanhas.length ? `<h3 class="tg-sub-t">Campanhas jÃ¡ enviadas</h3>${tabela(["Campanha", "Enviados"], fu.campanhas.map((c) => [esc(c.id), c.enviados]), "")}` : ""}`;
}
const tabela = (cab, linhas, vazio) => `<div class="tg-vidro tg-tabela"><table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${cab.length}">${vazio}</td></tr>`}</tbody></table></div>`;

// ---------- eventos ----------
function ligar(raiz, S, api, aviso) {
  raiz.onclick = (e) => { raiz.querySelectorAll(".tg-dropdown[open]").forEach((menu) => { if (!menu.contains(e.target)) menu.open = false; }); return acao(e, S, api, aviso); };
  raiz.onkeydown = (e) => { const modal=e.target.closest?.(".tgs-modal");if(modal&&e.key==="Escape"){tg.variacao=null;tg.basePlanos=false;tg.ofertaEntrada=null;desenhar(S,api,aviso);return;}if(modal&&e.key==="Tab"){const list=[...modal.querySelectorAll("button:not(:disabled),input,textarea,select,a[href],summary")];const i=list.indexOf(document.activeElement),next=e.shiftKey?i-1:i+1;if(next<0||next>=list.length){e.preventDefault();list[e.shiftKey?list.length-1:0]?.focus();}return;} if (e.key === "Escape") { const menu = e.target.closest(".tg-dropdown[open]"); if (menu) { menu.open = false; menu.querySelector("summary").focus(); e.preventDefault(); } } };
  raiz.onchange = (e) => mudou(e, S, api, aviso, true);
  raiz.oninput = (e) => { if (e.target.id === "tgToken") return reconhecer(api); if (e.target.id === "tgNome") e.target.dataset.mexeu = "1"; mudou(e, S, api, aviso, false); };
  raiz.onsubmit = (e) => { e.preventDefault(); const id = e.target.id; if(id==='tgChatForm'){const x=tg.chat.lista.find(x=>x.id===tg.chat.leadId),campo=document.getElementById('tgChatTexto'),texto=campo?.value.trim();if(!x||!texto)return;campo.disabled=true;api(`telegram/bots/${x.botId}/conversas/${x.id}/mensagens`,{metodo:'POST',corpo:{texto}}).then(r=>{tg.chat.detalhe=r;campo.value='';desenhar(S,api,aviso);document.getElementById('tgChatMensagens')?.scrollTo(0,999999);}).catch(err=>aviso(err.message,true)).finally(()=>{if(campo.isConnected)campo.disabled=false;});return;} if (id === "tgForm") criarBot(S, api, aviso); if (id === "tgFluxoNovo") criarFluxo(S, api, aviso, { nome: document.getElementById("tgFluxoNome").value.trim() }); if (id === "tgImportar") importar(S, api, aviso); if (id === "tgClonar") clonarZip(S, api, aviso); if(id==="tgsBasePlanos") criarBase(S,api,aviso,e.target);if(id==="tgOfertaForm"){try{tg.rasc.config=adicionarOfertaEntrada(tg.rasc.config,lerFormularioOferta(e.target));tg.ofertaEntrada=null;tg.foco=null;tg.secao="visao";sujar();desenhar(S,api,aviso);aviso("Oferta adicionada ao rascunho. Confira a prÃ©via e salve o fluxo.");}catch(err){aviso(err.message,true);}} };
}
const sujar = () => { tg.sujo = true; const el = document.getElementById("tgEstado"), b = document.getElementById("tgSalvar"); if (el) { el.textContent = "AlteraÃ§Ãµes nÃ£o salvas"; el.classList.add("sujo"); } if (b) b.disabled = false; atualizarFone(); };
function definir(path, v) { const ks = path.split("."), ult = ks.pop(); ks.reduce((o, k) => o[k], tg.rasc.config)[ult] = v; }

function mudou(e, S, api, aviso, final) {
  if (e.target.dataset?.vendasFiltro !== undefined) { filtrarVendas(document.getElementById("tgRaiz")); return; }
  if(e.target.id==='tgChatBot'&&final){tg.chat.botId=e.target.value;tg.chat.leadId='';tg.chat.detalhe=null;return carregarConversas(S,api,aviso);}
  if (e.target.dataset?.dash !== undefined) { if (final) { tg.dash = { fluxoId: e.target.value, a: null, carregando: false }; desenhar(S, api, aviso); } return; }
  if (e.target.dataset?.fotobot) { if (!final) return; const arq = e.target.files?.[0], id = e.target.dataset.fotobot, b = tg.bots.find((x) => x.id === id); if (!arq || !b) return; return atualizar(S, api, aviso, async () => { const foto = await fotoJpegBot(arq); if (!foto) throw Error("NÃ£o consegui ler essa imagem. Tente um JPG ou PNG."); const r = await api(`telegram/bots/${id}/identidade`, { metodo: "POST", corpo: { nome: b.nome, foto } }); fotosBots.delete(id); await carregar(api); aviso((r.resultados || []).join(" ") || "Foto atualizada.", r.ok === false); }, ""); }
  if (e.target.id === "tgBotIdentFoto") { const arq = e.target.files?.[0], nome = document.getElementById("tgBotIdentFotoNome"), prev = e.target.closest(".tgx-img-linha")?.querySelector(".tg-foto-bot"); if (nome) nome.textContent = arq ? arq.name : "Selecionar nova imagem"; if (arq && prev) prev.innerHTML = `<img src="${URL.createObjectURL(arq)}" alt="Nova imagem do bot">`; return; }
  if(tg.ocupado==='midias')return;
  const t = e.target;
  if(t.dataset.entregavel){tg.rasc.config.entregavel||=normalizarEntregavel({modo:'grupo'});tg.rasc.config.entregavel[t.dataset.entregavel]=t.value;sujar();if(t.dataset.entregavel==='modo'&&final)desenhar(S,api,aviso);return;}
  const ofertaForm=t.closest?.("#tgOfertaForm");if(ofertaForm&&tg.ofertaEntrada){tg.ofertaEntrada=lerFormularioOferta(ofertaForm);const previa=document.getElementById("tgOfertaPreview");if(previa)previa.innerHTML=vPreviaOfertaEntrada(tg.rasc.config,tg.ofertaEntrada);return;}
  if(t.dataset.tgsVar){try{alterarVariacao(tg.variacao.config,t.dataset.tgsVar,t.value);}catch(err){if(final)aviso(err.message,true);}return;}
  if(t.id==='tgRmkOrigem'&&final){if(tg.fu.rodando)return;tg.fu.origemFluxo=t.value;tg.fu.etapa='';tg.fu.botId='';tg.analise=null;return carregarRemarketing(S,api,aviso);}
  if(t.dataset.tgAuto){if(final){if(t.checked)delete tg.rasc.config[t.dataset.tgAuto];else tg.rasc.config[t.dataset.tgAuto]=false;sujar();}return;}
  if(t.dataset.tgreceber!==undefined){if(final){tg.rasc.config.pagamento={integracaoId:t.value};sujar();}return;}
  if(t.id==="tgsVarNome"&&tg.variacao){tg.variacao.nome=t.value;return;}
  if (t.matches("[data-tg-fluxo]") && final) return ligarFluxo(S, api, aviso, t.dataset.tgFluxo, t.value || null);
  if (t.id === "tgGrBot" && final) { tg.gr.botId = t.value; tg.gr.msg = ""; carregarGrupos(S, api, aviso); return; }
  if(t.dataset.fu){if(tg.fu.rodando||tg.fu.campanha)return;tg.fu[t.dataset.fu]=t.dataset.fu==='minHoras'?Math.min(720,Math.max(0,Number(t.value)||0)):t.value;if(t.dataset.fu==='busca'){const el=document.getElementById('tgRmkContatos');if(el)el.innerHTML=vContatosRemarketing(contatosRemarketing(tg.analise,tg.fu,tg.bots,{busca:true}));return;}const el=document.getElementById('tgRmkPreview');if(el)el.innerHTML=vPreviaRemarketing(tg.fu,tg.fluxos.find(x=>x.id===(tg.fu.destinoFluxoId||tg.fluxoId)));if(final&&['filtro','minHoras','botId','status','etapa','destinoFluxoId'].includes(t.dataset.fu))desenhar(S,api,aviso);return;}
  if (t.dataset?.cm) { tg.cm = { ...cmEstado(), [t.dataset.cm]: t.checked }; if (final) desenhar(S, api, aviso); return; } // redesenha para liberar o botÃ£o Clonar (ele depende da caixa de direitos)
  if (t.dataset?.rec) { mudouReciclagem(t); if (t.tagName === "SELECT") desenhar(S, api, aviso); return; }
  if (t.dataset?.cmarq) { lerArquivoCm(t, S, api, aviso); return; }
  if (t.id === "tgImpArq") { lerArquivoImport(t, S, api, aviso); return; }
  if (t.id === "tgClonArq") { tg.clonArq = t.files?.[0] || null; tg.clonMsg = ""; const el = document.getElementById("tgClonArqNome"); if (el) el.textContent = tg.clonArq ? `${tg.clonArq.name} (${Math.round(tg.clonArq.size / 1024)} KB)` : "Escolher o ZIP do funil"; return; }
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
  else if (k === "midiatipo") { definir(p, t.value); definir(p.replace(/\.tipo$/, ".fileId"), ""); delete valor(p.replace(/\.tipo$/,'')).fileIds; if (final) { sujar(); return desenhar(S, api, aviso); } }
  else if (k === "midiaurl") { definir(p, t.value); if (t.value) {const m=valor(p.replace(/\.url$/,''));m.fileId='';m.origem='';delete m.fileIds;} }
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
  if(tg.ocupado==='midias')return;
  if (a === "dashfluxo") { if (tg.sujo && tg.tela === "editor" && !confirm("HÃ¡ alteraÃ§Ãµes nÃ£o salvas neste fluxo. Sair mesmo assim?")) return; tg.sujo = false; tg.analise = null; tg.dash = { fluxoId: id, a: null, carregando: false }; tg.tela = "dashboard"; redesenha(); requestAnimationFrame(() => document.getElementById("tgDash")?.scrollIntoView({ behavior: "smooth", block: "start" })); return; }
  if (a === "dashatualizar") { if (tg.dash) { tg.dash.a = null; tg.dash.carregando = false; } return redesenha(); }
  if (a === "filtrobots") { tg.filtroBots = el.dataset.v; return redesenha(); }
  if(a==='abrirchat'){tg.chat.botId=id;tg.chat.leadId='';tg.tela='conversas';redesenha();return carregarConversas(S,api,aviso);}
  if(a==='chatcontato'){tg.chat.leadId=id;tg.chat.detalhe=null;redesenha();return carregarConversas(S,api,aviso);}
  if(a==='chatatualizar')return carregarConversas(S,api,aviso);
  if (a === "copiarlink") { try { await navigator.clipboard.writeText(el.dataset.v); aviso("Link copiado."); } catch { aviso("NÃ£o consegui copiar. Selecione o link e copie.", true); } return; }
  if(a==="identbot"){const nome=document.getElementById("tgBotIdentNome")?.value.trim(),arq=document.getElementById("tgBotIdentFoto")?.files?.[0];if(!nome)return aviso("Escreva um nome para o bot.",true);
    return atualizar(S,api,aviso,async()=>{let foto="";if(arq){foto=await fotoJpegBot(arq);if(!foto)throw Error("NÃ£o consegui ler essa imagem. Tente um JPG ou PNG.");}
      const r=await api(`telegram/bots/${id}/identidade`,{metodo:"POST",corpo:foto?{nome,foto}:{nome}});if(foto){fotosBots.delete(id);}await carregar(api);aviso((r.resultados||[]).join(" ")||"Salvo.",r.ok===false);},"");}
  if(a==="aplicaridentidade"||a==="sincronizaridentidade"){const botId=document.getElementById("tgsIdentBot")?.value;if(!botId)return aviso("Escolha seu bot de destino.",true);const nome=document.getElementById("tgsIdentNome")?.value.trim(),foto=tg.rasc.config.identidade?.foto||"";return atualizar(S,api,aviso,async()=>{const r=await api(`telegram/bots/${botId}/identidade`,{metodo:"POST",corpo:a==="sincronizaridentidade"?{sincronizar:true}:{nome,foto}});await carregar(api);aviso((r.resultados||[]).join(" "),r.ok===false);},"");}
  if(a==='previacobranca'){const n=tg.rasc.config.grafo?.nos.findIndex(n=>n.id===id);if(n>=0){tg.foco=n;atualizarFone();}else{tg.secao='planos';redesenha();}return;}
  if(a==="studioir"){document.getElementById("tgs-step-"+el.dataset.i)?.scrollIntoView({behavior:"smooth",block:"center"});return;}
  if(a==="ofertaentrada"){tg.ofertaEntrada=lerOfertaEntrada(tg.rasc.config);return redesenha();}
  if(a==="fecharoferta"){tg.ofertaEntrada=null;return redesenha();}
  if(a==="variacoes"){tg.variacao={nome:(tg.rasc.nome+" Â· V2").slice(0,40),config:JSON.parse(JSON.stringify(tg.rasc.config))};return redesenha();}
  if(a==="fecharvariacao"){tg.variacao=null;return redesenha();}
  if(a==="novocanvas"){const nome=document.getElementById("tgFluxoNome")?.value.trim()||"Meu fluxo n8n";return criarFluxo(S,api,aviso,{nome,config:fluxoCanvasInicial()}).then(()=>mostrarCanvas(S,api,aviso));}
  if(a==="abrircanvas"){abrirEditor(S,api,aviso,id);return mostrarCanvas(S,api,aviso);}
  if(a==="novabase")return criarFluxo(S,api,aviso,{nome:"Minha base Â· 3 planos",config:criarBaseTresPlanos()});
  if(a==="baseplanos"){tg.basePlanos=true;return redesenha();}
  if(a==="fecharbase"){tg.basePlanos=false;return redesenha();}
  if(a==="salvarvariacao"){const v=tg.variacao;if(!v)return;try{for(const campo of document.querySelectorAll("[data-tgs-var]"))alterarVariacao(v.config,campo.dataset.tgsVar,campo.value);}catch(err){return aviso(err.message,true);}return criarFluxo(S,api,aviso,{nome:v.nome||"Nova variaÃ§Ã£o",config:v.config});}
  if (a === "selecionarbot") { const b = tg.bots.find((b) => b.id === id); if (!b) return; document.getElementById("tgAddBot").value = id; document.getElementById("tgAddBotNome").textContent = `${b.nome} Â· @${b.username}`; const menu = el.closest("details"); menu.querySelectorAll("button").forEach((botao) => botao.setAttribute("aria-pressed", String(botao === el))); menu.open = false; menu.querySelector("summary").focus(); return; }
  if (a === "escolherfluxo") { if (tg.ocupado) return; el.closest("details").open = false; if ((tg.bots.find((b) => b.id === id)?.fluxoId || "") === el.dataset.fluxo) return; return ligarFluxo(S, api, aviso, id, el.dataset.fluxo || null); }
  if(a==='rmkbot'){if(tg.fu.rodando)return aviso('Pause a campanha atual antes de trocar o pÃºblico.',true);const b=tg.bots.find(b=>b.id===id);if(!b?.fluxoId)return aviso('Vincule um fluxo a este bot antes de criar campanhas.',true);tg.fu.origemFluxo=b.fluxoId;tg.fu.botId=id;tg.fu.etapa='';tg.fu.campanha='';tg.fu.msg='';tg.fu.pagina='campanhas';tg.tela='remarketing';tg.analise=null;return carregarRemarketing(S,api,aviso);}
  if(a==='rmkvoltar'){if(tg.fu.rodando)return aviso('Pause o envio antes de sair da campanha.',true);tg.fu.pagina=el.dataset.v==='bots'?'bots':'campanhas';return redesenha();}
  if(a==='rmkcriar'){if(tg.fu.rodando)return aviso('Pause o envio antes de criar outra campanha.',true);tg.fu.campanha='';tg.fu.msg='';tg.fu.pagina='criar';return redesenha();}
  if(a==='rmkmodo'){if(tg.fu.rodando||tg.fu.campanha)return;tg.fu.modo=el.dataset.v;return redesenha();}
  if(a==='rmknova'){if(tg.fu.rodando)return;tg.fu.campanha='';tg.fu.msg='Nova campanha pronta para editar.';return redesenha();}
  if(a==='rmkatualizar')return tg.tela==='remarketing'?carregarRemarketing(S,api,aviso):carregarAnalise(S,api,aviso);
  if (a === "fuparar") { tg.fu.rodando = false; tg.fu.msg = "Parandoâ€¦"; return redesenha(); }
  if (a === "fuenviar") return enviarFollowup(S, api, aviso);
  if (a === "recarregar") { tg.carregado = false; return montarTelegram(S, api, aviso); }
  if (a === "dadosperiodo") { if (tg.dados.periodo === el.dataset.v) return; tg.dados.periodo = el.dataset.v; return carregarDados(tg.dados, api, redesenharDados, { forcar: true }); }
  if (a === "dadosserie") { tg.dados.serie = el.dataset.v; return redesenharDados(); }
  if (a === "dadosatualizar") return carregarDados(tg.dados, api, redesenharDados, { forcar: true });
  if (a === "tela") { if (tg.sujo && tg.tela === "editor" && !confirm("HÃ¡ alteraÃ§Ãµes nÃ£o salvas neste fluxo. Sair mesmo assim?")) return; tg.tela = el.dataset.v; if(tg.tela==="conversas"){redesenha();return carregarConversas(S,api,aviso);}if(tg.tela==="remarketing"){tg.fu.pagina='bots';tg.analise=null;return redesenha();}tg.sujo = false; tg.analise = null; tg.avisosImport = []; return redesenha(); }
  if (a === "novobot") { tg.tela = "novobot"; return redesenha(); }
  if (a === "bot") { tg.botId = id; tg.tela = "bot"; return redesenha(); }
  if (a === "editar") return abrirEditor(S, api, aviso, id);
  if (a === "secao") { tg.secao = el.dataset.s; redesenha(); if (ANALISE.includes(tg.secao) && !tg.analise) await carregarAnalise(S, api, aviso); return; }
  if (a === "atualizar") { tg.analise = null; redesenha(); return carregarAnalise(S, api, aviso); }
  if (a === "add") { valor(el.dataset.lista).push(NOVO[el.dataset.novo]()); sujar(); return redesenha(); }
  if (a === "rm") { valor(el.dataset.lista).splice(Number(el.dataset.i), 1); sujar(); return redesenha(); }
  if (a === "mv") { const l = valor(el.dataset.lista), i = Number(el.dataset.i), j = i + Number(el.dataset.d); if (l[j]) { [l[i], l[j]] = [l[j], l[i]]; sujar(); redesenha(); } return; }
  if (a === "salvar") return atualizar(S, api, aviso, () => gravar(api), "Fluxo salvo.");
  if (a === "usarbib") { const it = tg.biblioteca.find((x) => x.id === id); return atualizar(S, api, aviso, async () => { const r = await api(`telegram/biblioteca/${id}/usar`, { metodo: "POST", corpo: {} }); await carregar(api); abrirEditorSilencioso(r.fluxo.id, r.midiasSemLink ? [`${r.midiasSemLink} mÃ­dia(s) vieram sem arquivo: envie de novo.`] : []); }, `Fluxo â€œ${it?.nome || ""}â€ adicionado aos seus fluxos.`); }
  if (a === "rmbib") { const it = tg.biblioteca.find((x) => x.id === id); if (!confirm(`Remover â€œ${it?.nome}â€ da biblioteca? Quem jÃ¡ usou continua com a cÃ³pia.`)) return; return atualizar(S, api, aviso, async () => { await api(`telegram/biblioteca/${id}`, { metodo: "DELETE" }); await carregar(api); }, "Removido da biblioteca."); }
  if (a === "baixarfoto") {
    const i = tg.rasc?.config?.identidade; if (!i?.foto && !i?.fotoUrl) return;
    let href = i.foto, limpar = null;
    if (i.fotoUrl) { try { const b = await (await fetch(i.fotoUrl, { credentials: "omit" })).blob(); href = limpar = URL.createObjectURL(b); } catch { window.open(i.fotoUrl, "_blank", "noopener"); return; } }
    const l = document.createElement("a"); l.href = href; l.download = `foto-${i.usuario || "bot"}.jpg`; document.body.append(l); l.click(); l.remove(); if (limpar) setTimeout(() => URL.revokeObjectURL(limpar), 10000); return;
  }
  if (a === "publicar") { const nome = prompt("Nome do fluxo na biblioteca:", tg.rasc.nome); if (nome === null) return; const descricao = prompt("DescriÃ§Ã£o curta (opcional):", "") ?? ""; return atualizar(S, api, aviso, async () => { if (tg.sujo) await gravar(api); await api("telegram/biblioteca", { metodo: "POST", corpo: { fluxoId: tg.fluxoId, nome, descricao } }); await carregar(api); }, "Publicado na biblioteca: qualquer pessoa jÃ¡ pode usar."); }
  if (a === "exportar") return atualizar(S, api, aviso, async () => { if (tg.sujo) await gravar(api); tg.codigoExport = await api(`telegram/fluxos/${tg.fluxoId}/exportar`, { metodo: "POST", corpo: {} }); }, "");
  if (a === "copiarcodigo") { try { await navigator.clipboard.writeText(tg.codigoExport.codigo); aviso("CÃ³digo copiado."); } catch { aviso("NÃ£o consegui copiar: selecione o cÃ³digo e copie.", true); } return; }
  if (a === "baixararq") { const x = tg.codigoExport; return baixar(nomeArquivo(x, "json"), conteudoFluxo(x), "application/json"); }
  if (a === "abrirreciclar") { tg.reciclar = abrirReciclagem(); return redesenha(); }
  if (a === "fecharreciclar") { tg.reciclar = null; return redesenha(); }
  if (a === "reciclar") return criarReciclado(S, api, aviso);
  if (a === "cmpick") { const c = cmEstado(); if (el.dataset.papel === "uso") { c.usoId = el.dataset.id; c.arqUso = null; } else { c.midiasId = el.dataset.id; c.arqMidias = null; } return redesenha(); }
  if (a === "cmlimpar") { const c = cmEstado(); if (el.dataset.papel === "uso") { c.usoId = ""; c.arqUso = null; } else { c.midiasId = ""; c.arqMidias = null; } return redesenha(); }
  if (a === "cmrepetir") { const c = cmEstado(), k = el.dataset.k; c.repetir = { ...(c.repetir || {}), [k]: c.repetir?.[k] === false }; return redesenha(); }
  if (a === "cmcriar") return criarClonado(S, api, aviso);
  if (a === "abrirtraduzir") { tg.trad = { id, idioma: "en", moeda: IDIOMAS.en.moeda, precos: null, valores: {}, erro: "" }; redesenha(); return carregarPrecos(S, api, aviso); }
  if (a === "fechartraduzir") { tg.trad = null; return redesenha(); }
  if (a === "tradidioma" || a === "tradmoeda") {
    lerPrecosDigitados(); const t = tg.trad, moeda = a === "tradidioma" ? IDIOMAS[el.dataset.v].moeda : el.dataset.v;
    if (a === "tradidioma") t.idioma = el.dataset.v;
    if (moeda === t.moeda) return redesenha();
    t.moeda = moeda; t.precos = null; t.valores = {}; redesenha(); return carregarPrecos(S, api, aviso);
  }
  if (a === "traduzirfluxo") return criarTraducao(S, api, aviso);
  if (a === "abrirseq") { const tipo = el.dataset.v; tg.seq = { tipo, passos: SEQ_PADRAO[tipo].map((p) => ({ ...p })) }; return redesenha(); }
  if (a === "fecharseq") { tg.seq = null; return redesenha(); }
  if (a === "maisoferta") { lerSequencia(); const u = tg.seq.passos.at(-1); tg.seq.passos.push({ ...u, horas: u.horas + 24 }); return redesenha(); }
  if (a === "rmoferta") { lerSequencia(); tg.seq.passos.splice(Number(el.dataset.id), 1); return redesenha(); }
  if (a === "criarseq") {
    lerSequencia();
    try { tg.rasc.config = montarSequencia(tg.rasc.config, tg.seq); } catch (e) { return aviso(e.message, true); }
    tg.seq = null; tg.sujo = true; tg.secao = "roteiro"; tg.visao = "canvas"; esquecerCanvas(tg.fluxoId); redesenha(); return aviso("SequÃªncia criada. Revise os blocos e toque em Salvar alteraÃ§Ãµes.");
  }
  if (a === "rmketapa") { Object.assign(tg.fu, { etapa: el.dataset.id, status: "", filtro: "semCompra", botId: "" }); tg.secao = "followup"; return redesenha(); }
  if (a === "baixarzip") { const x = tg.codigoExport; return baixar(nomeArquivo(x, "zip"), escreverZip({ "fluxo.json": conteudoFluxo(x), "LEIA-ME.txt": textoConvite(x) + "\n\nPelo arquivo: escolha este ZIP em Importar cÃ³digo ou JSON." }), "application/zip"); }
  if (a === "compartilhar") return atualizar(S, api, aviso, async () => { tg.codigoExport = await api(`telegram/fluxos/${id}/exportar`, { metodo: "POST", corpo: {} }); }, "");
  if (a === "fecharexport") { tg.codigoExport = null; return redesenha(); }
  if (a === "grupos") { tg.tela = "grupos"; redesenha(); return carregarGrupos(S, api, aviso); }
  if (a === "copiargrupo") return copiarGrupos(S, api, aviso);
  if (a === "rmgrupo") { if (!confirm("Tirar este grupo da lista? O bot continua no grupo; sÃ³ deixa de aparecer aqui.")) return; return atualizar(S, api, aviso, async () => { await api(`telegram/bots/${tg.gr.botId}/grupos/${encodeURIComponent(el.dataset.chat)}`, { metodo: "DELETE" }); await carregarGrupos(S, api, aviso, true); }, "Grupo removido da lista."); }
  if (a === "visao") { tg.visao = el.dataset.v; return redesenha(); }
  if (a === "foco") { tg.foco = Number(el.dataset.ix); document.querySelectorAll(".tg-bn-foco").forEach((x) => x.classList.remove("tg-bn-foco")); el.closest(".tg-item")?.classList.add("tg-bn-foco"); return atualizarFone(); }
  if (a === "irno") { const alvo = document.getElementById("tgno-" + el.dataset.i); alvo?.scrollIntoView({ behavior: "smooth", block: "center" }); alvo?.classList.add("tg-piscar"); setTimeout(() => alvo?.classList.remove("tg-piscar"), 1400); return; }
  if (a === "copiarmidias") return copiarMidias(S, api, aviso);
  if (a === "copiarum") return copiarMidias(S, api, aviso, Number(el.dataset.ix));
  if (a === "irbloco") { const n = tg.rasc.config.grafo.nos[Number(el.dataset.ix)]; if (n) { focarNo(tg.fluxoId, n.id); tg.visao = "canvas"; tg.secao = "roteiro"; } return redesenha(); }
  if (a === "usarmodelo") return criarFluxo(S, api, aviso, { nome: "Funil completo", modelo: true });
  if (a === "usarfoxpriv") return criarFluxo(S, api, aviso, { nome: "Hydra Scale", modelo: "foxpriv" });
  if (a === "modelo") { if (tg.sujo || (valor("boasVindas")||[]).length || (valor("oferta.planos")||[]).length) if (!confirm("Isto substitui o conteÃºdo atual deste fluxo pelo funil completo de exemplo. Continuar?")) return; return atualizar(S, api, aviso, async () => { const r = await api("telegram/modelo"); tg.rasc.config = r.config; tg.sujo = true; }, "Funil completo carregado. Salve para guardar."); }
  if (a === "vincular") { const v = document.getElementById("tgAddBot")?.value; return v && ligarFluxo(S, api, aviso, v, tg.fluxoId); }
  if (a === "desvincular") return ligarFluxo(S, api, aviso, id, null);
  if (a === "ligar") return atualizar(S, api, aviso, async () => { const b = tg.bots.find((x) => x.id === id); await api(`telegram/bots/${id}`, { metodo: "PUT", corpo: { ativo: !b.ativo } }); await carregar(api); }, "Pronto!");
  if (a === "testar") return atualizar(S, api, aviso, () => api(`telegram/bots/${id}/testar`, { metodo: "POST", corpo: {} }), "Funil enviado para o seu Telegram.");
  if (a === "codigo") { if (!confirm("Gerar um novo cÃ³digo desvincula o seu Telegram deste bot. Continuar?")) return; return atualizar(S, api, aviso, async () => { await api(`telegram/bots/${id}/codigo`, { metodo: "POST", corpo: {} }); await carregar(api); }); }
  if (a === "excluir") { const b = tg.bots.find((x) => x.id === id); if (!confirm(`Excluir o bot â€œ${b.nome}â€ e todos os contatos dele?`)) return; return atualizar(S, api, aviso, async () => { await api(`telegram/bots/${id}`, { metodo: "DELETE" }); tg.tela = "robos"; await carregar(api); }, "Bot excluÃ­do."); }
  if (a === "dupfluxo") { const f = tg.fluxos.find((x) => x.id === id); if (!f) return; return criarFluxo(S, api, aviso, { nome: `${f.nome} (cÃ³pia)`.slice(0, 40), config: JSON.parse(JSON.stringify(f.config)) }); }
  if (a === "rmfluxo") { const f = tg.fluxos.find((x) => x.id === id); if (!confirm(`Excluir o fluxo â€œ${f.nome}â€? Os bots ligados a ele serÃ£o desligados.`)) return; return atualizar(S, api, aviso, async () => { await api(`telegram/fluxos/${id}`, { metodo: "DELETE" }); await carregar(api); }, "Fluxo excluÃ­do."); }
}
// Ponto de partida do fluxo em canvas: um funil curto jÃ¡ ligado, para editar em vez de comeÃ§ar do nada.
function fluxoCanvasInicial() {
  const no = (id, tipo, y, extra = {}) => ({ id, tipo, x: 0, y, ...extra });
  const config = { versao: 3, grafo: { inicio: "inicio", nos: [no("inicio", "inicio", 0), no("n1", "digitando", 130, { segundos: 3, acao: "typing" }), no("n2", "mensagem", 270, { texto: "Oi! Que bom te ver por aqui." }),
    no("n3", "botoes", 440, { texto: "Quer conhecer o acesso VIP?", botoes: [{ id: "b1", texto: "Quero entrar", url: "" }] }), no("n4", "pix", 640, { nome: "Acesso VIP", centavos: 1990, dias: 30, textoAntes: "", naoPagoSeg: 600 }), no("n5", "entrega", 840, { texto: "Pagamento confirmado!", botao: "Entrar no grupo" })],
    arestas: [{ de: "inicio", para: "n1", porta: "" }, { de: "n1", para: "n2", porta: "" }, { de: "n2", para: "n3", porta: "" }, { de: "n3", para: "n4", porta: "b1" }, { de: "n4", para: "n5", porta: "pago" }, { de: "n4", para: "n6", porta: "naopago" }] } };
  config.grafo.nos.push(no("n6", "mensagem", 840, { texto: "Seu Pix ainda estÃ¡ esperando. Quer ajuda?" }));
  organizar(config.grafo);
  return config;
}
function mostrarCanvas(S, api, aviso) {
  if (tg.tela !== "editor" || !ehGrafo()) return;
  tg.secao = "roteiro"; tg.visao = "canvas"; desenhar(S, api, aviso);
}
function abrirEditor(S, api, aviso, id) {
  tg.foco = null; tg.fluxoId = id; tg.rasc = JSON.parse(JSON.stringify({ nome: fluxo().nome, config: fluxo().config })); tg.sujo = false; tg.secao = "visao"; tg.variacao=null;tg.basePlanos=false;tg.ofertaEntrada=null; tg.analise = null; tg.tela = "editor"; desenhar(S, api, aviso);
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
function vRecebimentos(){const loc=tg.rasc.config.idioma&&localeDe(tg.rasc.config);if(loc)return '<div class="tg-vidro tg-trad-topo">'+mascote('seguidores',64)+'<div><h3>Este fluxo cobra em '+esc(MOEDAS[loc.moeda])+'</h3><p class="tg-ajuda">O bot envia um link de pagamento da Revolut. Conecte e registre os eventos em <a href="#integracoes">IntegraÃ§Ãµes</a> para a liberaÃ§Ã£o ser automÃ¡tica.</p></div></div>';const id=tg.rasc.config.pagamento?.integracaoId||(tg.gateways.length===1?tg.gateways[0].id:''),escolhida=tg.gateways.find(g=>g.id===id);return vCobrancasProntas(tg.rasc.config,tg.gateways)+'<div class="tg-gateway-box"><span class="tgs-eyebrow">PAGAMENTOS / RECEBIMENTO</span><h3>Onde vocÃª quer receber?</h3><p>Escolha uma integraÃ§Ã£o da sua conta. As cobranÃ§as do fluxo usam este gateway; a taxa adicional pode ter outra escolha.</p><label class="tg-f">Gateway conectado<select data-tgreceber><option value="">Escolha o gateway</option>'+tg.gateways.map(g=>'<option value="'+esc(g.id)+'" '+(g.id===id?'selected':'')+'>'+esc(g.nome)+' Â· '+esc(g.provedor==='savagepay'?'SavagePay':'NxGate')+' Â· '+(g.ambiente==='sandbox'?'Teste':'ProduÃ§Ã£o')+'</option>').join('')+'</select></label><p>'+(escolhida?'Recebimento selecionado: '+esc(escolhida.nome)+'. Salve o fluxo para aplicar.':'Conecte ou gerencie seus gateways em <a href="#integracoes">IntegraÃ§Ãµes</a>. Selecione o destino e salve este fluxo.')+'</p><p>A SavagePay solicita nome completo, e-mail, celular e CPF do pagador no atendimento antes de gerar o Pix. Os dados sÃ£o guardados cifrados.</p></div>';}
async function carregarRemarketing(S,api,aviso){tg.rmkCarregando=true;desenhar(S,api,aviso);try{const fs=tg.fluxos.filter(f=>(!tg.fu.origemFluxo||tg.fu.origemFluxo==='todos'||f.id===tg.fu.origemFluxo)&&f.botIds.length);const rs=await Promise.all(fs.map(f=>api('telegram/fluxos/'+f.id+'/analise')));const leads=[...new Map(rs.flatMap(r=>r.leads||[]).map(l=>[l.id,l])).values()],etapas=new Map();for(const r of rs)for(const et of r.remarketing?.etapas||[]){const v=etapas.get(et.chave||et.id)||{...et,total:0};v.total+=et.total;etapas.set(et.chave||et.id,v);}tg.analise={leads,remarketing:{etapas:[...etapas.values()]},followup:{filtros:rs[0]?.followup?.filtros,voltaram:rs.reduce((n,r)=>n+(r.followup?.voltaram||0),0),campanhas:rs.flatMap(r=>r.followup?.campanhas||[]),botsAtivos:tg.bots.filter(b=>b.ativo).length}};}catch(e){aviso(e.message,true);}tg.rmkCarregando=false;desenhar(S,api,aviso);}
async function enviarFollowup(S, api, aviso) {
 const f=tg.fu;if(f.rodando)return;const modo=f.modo||'mensagem';
 if(modo!=='fluxo'&&!f.texto.trim())return aviso('Escreva a mensagem da campanha.',true);
 if(modo==='banner'){try{const u=new URL(f.banner);if(u.protocol!=='https:'||u.username||u.password)throw Error();}catch{return aviso('Informe o link HTTPS pÃºblico do banner.',true);}}
 if(modo==='fluxo'&&!f.destinoFluxoId)return aviso('Escolha o fluxo da campanha.',true);
 const n=publicoRemarketing(tg.analise,f,tg.bots).length;if(!n)return aviso('Nenhum contato elegÃ­vel neste pÃºblico agora.',true);
 if(!confirm('Enviar esta campanha de '+modo+' para atÃ© '+n+' contato(s)? Confira os filtros e a prÃ©via. O envio nÃ£o pode ser desfeito.'))return;
 f.campanha||='c'+Date.now().toString(36);f.rodando=true;const soma={enviados:0,bloqueados:0,falhas:0,pulados:0};
 const origens=tg.tela==='remarketing'?tg.fluxos.filter(x=>(!f.origemFluxo||f.origemFluxo==='todos'||x.id===f.origemFluxo)&&x.botIds.some(id=>tg.bots.some(b=>b.id===id&&b.ativo))):[{id:tg.fluxoId}];
 try{for(const origem of origens){while(f.rodando){const r=await api('telegram/fluxos/'+origem.id+'/followup',{metodo:'POST',corpo:{filtro:f.filtro,texto:f.texto,botao:f.botao,minHoras:f.minHoras,campanha:f.campanha,modo,banner:f.banner||'',destinoFluxoId:f.destinoFluxoId||'',status:f.status||'',etapa:f.etapa||'',botId:f.botId||''}});for(const k of Object.keys(soma))soma[k]+=r[k]||0;f.msg='Enviados '+soma.enviados+' Â· bloqueios '+soma.bloqueados+' Â· falhas '+soma.falhas+' Â· Pix preservados '+soma.pulados+(r.espera?' Â· aguardando limite do Telegram':'');desenhar(S,api,aviso);if(r.concluido)break;if(r.espera)await new Promise(ok=>setTimeout(ok,Math.min(60000,(r.espera+1)*1000)));else if(!r.enviados&&!r.bloqueados&&!r.falhas&&!r.pulados)break;}if(!f.rodando)break;}f.msg=(f.rodando?'ConcluÃ­do. ':'Pausado. ')+f.msg;}catch(e){aviso(e.message,true);f.msg=e.message+' Retome para continuar a mesma campanha.';}f.rodando=false;if(tg.tela==='remarketing')await carregarRemarketing(S,api,aviso);else await carregarAnalise(S,api,aviso);
}
async function carregarAnalise(S, api, aviso) {
  try { tg.analise = await api(`telegram/fluxos/${tg.fluxoId}/analise`); } catch (e) { aviso(e.message, true); tg.analise = { resumo: { leads: 0, vips: 0, vendas: 0, receitaCentavos: 0, aguardando: 0 }, conversoes: [], botoes: [], ranking: [], pagamentos: [], leads: [] }; }
  desenhar(S, api, aviso);
}

async function criarFluxo(S, api, aviso, corpo) {
  return atualizar(S, api, aviso, async () => { const r = await api("telegram/fluxos", { metodo: "POST", corpo }); await carregar(api); abrirEditorSilencioso(r.fluxo.id, corpo.modelo ? [] : []); }, corpo.modelo ? "Funil completo criado. Vincule um bot, ajuste os textos e salve." : "Fluxo criado.");
}
async function criarBase(S,api,aviso,form){
  try{
    const f=new FormData(form),planos=Array.from({length:3},(_,i)=>({nome:f.get('nome'+i),centavos:Math.round(Number(f.get('preco'+i))*100),dias:Number(f.get('dias'+i))}));
    const boas=[];for(const n of blocosStudio(tg.rasc.config)){if(n.tipo==='botoes'||n.tipo==='pix'||/R\$|pix|escolha.*plano/i.test(n.texto||''))break;if(['mensagem','midia','pausa','digitando','resposta'].includes(n.tipo))boas.push(n);}
    const apos=[];const origem=tg.rasc.config;if(origem.versao===3){const g=origem.grafo,pix=g.nos.find(n=>n.tipo==='pix'),visitados=new Set();let id=pix&&g.arestas.find(a=>a.de===pix.id&&a.porta==='pago')?.para;while(id&&!visitados.has(id)){visitados.add(id);const n=g.nos.find(n=>n.id===id);if(!n||!['mensagem','midia','pausa','digitando','resposta'].includes(n.tipo))break;apos.push(n);id=g.arestas.find(a=>a.de===id&&a.porta===(n.tipo==='resposta'?'ok':''))?.para;}}else if(origem.oferta?.aoPagar)apos.push({tipo:'mensagem',texto:origem.oferta.aoPagar});
    const config=criarBaseTresPlanos({aposPagamento:apos,planos,desconto:Number(f.get('desconto')),espera:Number(f.get('espera'))*60,textoOferta:f.get('oferta'),textoPix:f.get('pix'),textoDownsell:f.get('downsell'),boasVindas:boas,identidade:tg.rasc.config.identidade});
    await criarFluxo(S,api,aviso,{nome:(tg.rasc.nome+' Â· 3 planos').slice(0,40),config});
  }catch(e){aviso(e.message,true);}
}
function abrirEditorSilencioso(id, avisos) { tg.foco = null; tg.fluxoId = id; tg.rasc = JSON.parse(JSON.stringify({ nome: fluxo().nome, config: fluxo().config })); tg.sujo = false; tg.secao = "visao";tg.variacao=null;tg.basePlanos=false;tg.ofertaEntrada=null; tg.analise = null; tg.avisosImport = avisos; tg.tela = "editor"; }

// Clonar fluxo Telegram a partir do ZIP da extensÃ£o: lÃª, sobe as mÃ­dias, monta o fluxo e abre o editor.
async function clonarZip(S, api, aviso) {
  const arq = tg.clonArq; if (!arq) return aviso("Escolha o ZIP gerado pela extensÃ£o.", true);
  if (arq.size > 700 * 1024 * 1024) return aviso("ZIP grande demais (mÃ¡ximo 700 MB).", true);
  const nomeCampo = document.getElementById("tgClonNome")?.value.trim() || "";
  const prog = (t) => { tg.clonMsg = t; const el = document.getElementById("tgClonProg"); if (el) el.textContent = t; };
  tg.ocupado = "clonar"; desenhar(S, api, aviso); prog("Lendo o ZIPâ€¦");
  const avisos = [];
  try {
    const { meta, arq: zip } = await abrirFunilZip(await arq.arrayBuffer());
    let foto = ""; const fotoZip = meta.bot?.foto && zip.get(meta.bot.foto);
    let fotoUrl = "";
    if (fotoZip) {
      const orig = await fotoZip.ler(), mimeFoto = mimeDe(meta.bot.foto) || "image/jpeg"; foto = await fotoPequena(orig, mimeFoto);
      try { // a foto original (qualidade total) fica guardada para vocÃª baixar e enviar ao BotFather
        const up = await api("telegram/fluxos/midia-upload", { metodo: "POST", corpo: { tipo: mimeFoto, bytes: orig.length } });
        const r = await fetch(up.uploadUrl, { method: "PUT", headers: { "Content-Type": mimeFoto, "Cache-Control": "max-age=31536000" }, body: new Blob([orig], { type: mimeFoto }), credentials: "omit" }); if (r.ok) fotoUrl = up.publicUrl;
      } catch { /* sem nuvem: fica sÃ³ a miniatura */ }
    }
    const urls = new Map(), lista = midiasDoFunil(meta); let feitas = 0, semNuvem = false;
    for (const m of lista) {
      const item = zip.get(m.arquivo), mime = mimeDe(m.arquivo);
      if (!item) { avisos.push(`${m.arquivo}: nÃ£o estava no ZIP.`); continue; }
      if (!mime) { avisos.push(`${m.arquivo}: formato nÃ£o suportado (use foto JPG/PNG/WebP, vÃ­deo MP4/WebM ou Ã¡udio OGG/MP3/M4A).`); continue; }
      if (item.tamanho > 50 * 1024 * 1024) { avisos.push(`${m.arquivo}: passa de 50 MB, envie esse pelo editor.`); continue; }
      if (semNuvem) continue;
      prog(`Enviando mÃ­dias ${feitas + 1} de ${lista.length}â€¦`);
      try {
        const bytes = await item.ler(), up = await api("telegram/fluxos/midia-upload", { metodo: "POST", corpo: { tipo: mime, bytes: bytes.length } });
        const r = await fetch(up.uploadUrl, { method: "PUT", headers: { "Content-Type": mime, "Cache-Control": "max-age=31536000" }, body: new Blob([bytes], { type: mime }), credentials: "omit" });
        if (!r.ok) throw new Error("O upload falhou (HTTP " + r.status + ").");
        urls.set(m.arquivo, up.publicUrl);
      } catch (e) { if (e.status === 501) { semNuvem = true; avisos.push("Subir as mÃ­dias sÃ³ funciona na versÃ£o publicada. Envie-as depois pelo editor."); } else avisos.push(`${m.arquivo}: ${e.message}`); }
      feitas++;
    }
    prog("Montando o fluxoâ€¦");
    const c = converterFunil(meta, { urls, foto, fotoUrl }); avisos.unshift(...c.avisos);
    if (urls.size) avisos.push("As mÃ­dias foram guardadas com link prÃ³prio. Em MÃ­dias, use Copiar mÃ­dias para o Telegram depois de vincular o seu bot.");
    if (foto) avisos.push("A foto do bot clonado ficou guardada no fluxo" + (fotoUrl ? " em qualidade original" : " (sÃ³ a miniatura: a versÃ£o original precisa da nuvem)") + ". Para usar no seu bot, baixe a foto no topo do editor e envie pelo @BotFather (/setuserpic).");
    const r = await api("telegram/fluxos", { metodo: "POST", corpo: { nome: (nomeCampo || c.nome).slice(0, 40), config: c.config } });
    tg.ocupado = ""; tg.clonArq = null; tg.clonMsg = "";
    await carregar(api); abrirEditorSilencioso(r.fluxo.id, avisos);
    desenhar(S, api, aviso); aviso(`Fluxo clonado: ${c.resumo.passos} passos, ${c.resumo.planos} plano(s), ${urls.size} mÃ­dia(s) enviada(s).`);
  } catch (e) { tg.ocupado = ""; tg.clonMsg = ""; desenhar(S, api, aviso); aviso(e.message || "NÃ£o consegui clonar o fluxo.", true); }
}

// Importa um fluxo capturado de outro bot (cÃ³digo da extensÃ£o ou JSON exportado do Telegram Desktop).
async function importar(S, api, aviso) {
  const texto = (document.getElementById("tgImpCodigo").value.trim() || tg.impTexto || "").trim();
  let conv, nome = document.getElementById("tgImpNome").value.trim();
  if (/^(HYDRA|FOX)-/i.test(texto)) { // cÃ³digo gerado pelo botÃ£o Exportar fluxo (qualquer conta nossa importa)
    return atualizar(S, api, aviso, async () => { const r = await api("telegram/fluxos/importar-codigo", { metodo: "POST", corpo: { codigo: texto, nome } }); await carregar(api); abrirEditorSilencioso(r.fluxo.id, r.midiasSemLink ? [`${r.midiasSemLink} mÃ­dia(s) vieram sem arquivo: envie de novo ou copie do link original.`] : []); tg.impTexto = ""; tg.impArq = ""; }, "Fluxo importado do cÃ³digo.");
  }
  try {
    let bruto = null; if (texto.startsWith("{")) { try { bruto = JSON.parse(texto); } catch { /* segue como cÃ³digo */ } }
    else if (ehCodigoShark(texto) || ehCodigoInterno(texto)) bruto = await decodificarShark(texto);
    if (bruto?.formato === "estudio-fluxo" && bruto.config) { // arquivo baixado pelo Exportar fluxo
      return atualizar(S, api, aviso, async () => { const r = await api("telegram/fluxos", { metodo: "POST", corpo: { nome: (nome || bruto.nome || "Fluxo importado").slice(0, 40), config: bruto.config } }); await carregar(api); abrirEditorSilencioso(r.fluxo.id, []); tg.impTexto = ""; tg.impArq = ""; }, "Fluxo importado do arquivo.");
    }
    if (bruto?.formato === "estudio-shark-pacote") return importarPacote(S, api, aviso, bruto);
    if (bruto && ehFluxoShark(bruto)) { const r = converterShark(bruto); conv = { config: r.config, avisos: r.avisos, resumo: r.resumo }; nome ||= r.nome; }
    else { const c = converter(lerEntrada(texto)); conv = { config: { versao: 2, ...c.config }, avisos: c.avisos }; }
  } catch (e) { return aviso(e.message, true); }
  nome = (nome || "Fluxo importado").slice(0, 40);
  const resumo = conv.resumo ? `Fluxo importado: ${conv.resumo.blocos} de ${conv.resumo.original} blocos, ${conv.resumo.ligacoes} ligaÃ§Ãµes.` : "Fluxo importado. Revise as seÃ§Ãµes.";
  return atualizar(S, api, aviso, async () => { const r = await api("telegram/fluxos", { metodo: "POST", corpo: { nome, config: conv.config } }); await carregar(api); abrirEditorSilencioso(r.fluxo.id, conv.avisos); tg.impTexto = ""; tg.impArq = ""; }, resumo);
}
// Pacote gerado pela extensÃ£o (Baixar todos os fluxos): cria um fluxo para cada fluxo n8n do arquivo.
async function importarPacote(S, api, aviso, pacote) {
  const itens = (pacote.fluxos || []).filter((x) => x?.flow), importaveis = itens.filter((x) => ehFluxoShark(x.flow)), pulados = itens.length - importaveis.length;
  if (!importaveis.length) return aviso("Nenhum fluxo n8n encontrado neste arquivo (fluxos bÃ¡sicos ainda nÃ£o sÃ£o importados).", true);
  let feitos = 0, ultimo = null; const avisos = [];
  tg.ocupado = "pacote"; desenhar(S, api, aviso);
  for (const it of importaveis) {
    aviso(`Importando ${feitos + 1} de ${importaveis.length}: ${it.nome || "fluxo"}â€¦`);
    try { const r = converterShark(it.flow); const resp = await api("telegram/fluxos", { metodo: "POST", corpo: { nome: String(it.nome || r.nome).slice(0, 40), config: r.config } }); ultimo = resp.fluxo.id; feitos++; for (const a of r.avisos) if (!avisos.includes(a)) avisos.push(a); }
    catch (e) { avisos.push(`${it.nome || "fluxo"}: ${e.message}`); if (/Limite/i.test(e.message)) break; }
  }
  tg.ocupado = ""; tg.impTexto = ""; tg.impArq = "";
  try { await carregar(api); } catch { /* segue */ }
  desenhar(S, api, aviso);
  aviso(`${feitos} fluxo(s) importado(s)${pulados ? `; ${pulados} ignorado(s) (nÃ£o sÃ£o n8n ou deram erro)` : ""}${avisos.length ? ". " + avisos[0] : ""}`, feitos === 0);
}
// ZIP gerado pelo Compartilhar fluxo: o conteÃºdo estÃ¡ em fluxo.json.
async function textoDoZip(arq) {
  const item = (await lerZip(await arq.arrayBuffer())).get("fluxo.json");
  if (!item) throw new Error("Este ZIP nÃ£o tem um fluxo compartilhado (fluxo.json). Capturas da extensÃ£o entram no quadro \"Do Telegram para o seu estÃºdio\".");
  return new TextDecoder().decode(await item.ler());
}
async function lerArquivoImport(input, S, api, aviso) {
  const arq = input.files?.[0]; if (!arq) return;
  if (arq.size > 12 * 1024 * 1024) return aviso("Arquivo grande demais (mÃ¡ximo 12 MB).", true);
  try { tg.impTexto = /\.zip$/i.test(arq.name) ? await textoDoZip(arq) : await arq.text(); } catch (e) { return aviso(e.message, true); }
  tg.impArq = `${arq.name} (${Math.round(arq.size / 1024)} KB)`;
  const el = document.getElementById("tgImpArqNome"); if (el) el.textContent = tg.impArq;
  const campo = document.getElementById("tgImpNome"); if (campo && !campo.value) { try { const o = JSON.parse(tg.impTexto), f = o?.data?.flow ?? o?.flow ?? o; if (f?.nodes && f?.edges) campo.value = "Hydra Scale"; else if (f?.name) campo.value = String(f.name).slice(0, 40); } catch { /* outro formato */ } }
}

async function criarBot(S, api, aviso) {
  const token = document.getElementById("tgToken").value.trim(), nome = document.getElementById("tgNome").value.trim();
  return atualizar(S, api, aviso, async () => { const r = await api("telegram/bots", { metodo: "POST", corpo: { token, nome } }); await carregar(api); tg.botId = r.bot.id; tg.tela = "bot"; }, "Bot conectado! Escolha um fluxo para ele.");
}

async function enviarArquivo(input, S, api, aviso) {
  const file = input.files[0], path = input.dataset.up, m = valor(path);
  const b = tg.bots.find((x) => x.fluxoId === tg.fluxoId && x.adminVinculado);
  if (!b) return aviso("Para enviar arquivos, abra o seu bot no Telegram e envie /admin CÃ“DIGO (o cÃ³digo estÃ¡ em RobÃ´s, Configurar). Ou cole um link pÃºblico.", true);
  if (file.size > 48 * 1024 * 1024) return aviso("Arquivos grandes: use o campo de link. O envio direto funciona atÃ© cerca de 4 MB na versÃ£o publicada.", true);
  input.disabled = true;
  try {
    const r = await api(`telegram/bots/${b.id}/midia?tipo=${m.tipo}&nome=${encodeURIComponent(file.name)}`, { metodo: "POST", bruto: file, tipo: file.type || "application/octet-stream" });
    if(!r.fileId)throw Error('O Telegram nÃ£o confirmou o arquivo.');
    m.fileId = r.fileId; m.fileIds={[b.id]:r.fileId};m.origem="";m.url = ""; sujar(); aviso("Arquivo enviado ao Telegram. Salve o fluxo.");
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
  caixa.hidden = false; caixa.className = "tg-ver"; caixa.innerHTML = `<span class="tg-ver-ic">â€¦</span><div><b>Verificando tokenâ€¦</b></div>`;
  tempoVer = setTimeout(async () => {
    try {
      const r = await api("telegram/verificar", { metodo: "POST", corpo: { token } });
      if (eu !== seqVer) return;
      caixa.className = "tg-ver ok"; caixa.innerHTML = `<span class="tg-ver-ic">${ico("check", 18)}</span><div><b>${esc(r.nome || r.username)} <em>Token vÃ¡lido</em></b><small>@${esc(r.username)}</small></div>`;
      if (nome && !nome.dataset.mexeu) nome.value = r.nome || r.username;
    } catch (e) {
      if (eu !== seqVer) return;
      caixa.className = "tg-ver erro"; caixa.innerHTML = `<span class="tg-ver-ic">!</span><div><b>Token nÃ£o reconhecido</b><small>${esc(e.message)}</small></div>`;
    }
  }, 350);
}

// ---------- roteiro em grafo ----------
const ROT = { inicio: "InÃ­cio", mensagem: "Mensagem", midia: "MÃ­dia", pausa: "Pausa", digitando: "Digitando", resposta: "Espera a resposta", botoes: "BotÃµes", pix: "CobranÃ§a Pix", entrega: "Entrega do grupo VIP" };
const ICO_NO = { inicio: "send", mensagem: "chat", midia: "image", pausa: "clock", digitando: "clock", resposta: "chat", botoes: "click", pix: "cash", entrega: "crown" };
function ordemGrafo(g) { // blocos na ordem em que a pessoa os encontra (largura a partir do inÃ­cio)
  const ix = new Map(g.nos.map((n, i) => [n.id, i])), sai = new Map(); for (const a of g.arestas) (sai.get(a.de) || sai.set(a.de, []).get(a.de)).push(a.para);
  const ordem = [], visto = new Set(), fila = [g.inicio];
  while (fila.length) { const id = fila.shift(); if (visto.has(id) || !ix.has(id)) continue; visto.add(id); ordem.push(ix.get(id)); for (const p of sai.get(id) || []) fila.push(p); }
  g.nos.forEach((n, i) => { if (!visto.has(n.id)) ordem.push(i); });
  return ordem;
}
function secRoteiro() {
  const g = tg.rasc.config.grafo, ord = ordemGrafo(g), pos = new Map(ord.map((ix, k) => [g.nos[ix].id, k + 1]));
  const cont = (t) => g.nos.filter((n) => n.tipo === t).length, externas = g.nos.filter((n) => n.tipo === "midia" && (n.midia.url||n.midia.origem) && !midiaPronta(n.midia)).length;
  const alternar = `<div class="tg-alternar"><button class="${tg.visao === "canvas" ? "sel" : ""}" data-tg="visao" data-v="canvas">${ico("flow", 15)} Canvas</button><button class="${tg.visao === "lista" ? "sel" : ""}" data-tg="visao" data-v="lista">${ico("chat", 15)} Lista</button></div>`;
  const avisoMidias = externas ? `<div class="tg-aviso tg-aviso-acao"><div><b>${externas} mÃ­dia${externas > 1 ? "s" : ""} ainda no servidor de origem.</b> Copie para o seu bot para o funil nÃ£o depender de outro serviÃ§o (precisa do seu Telegram vinculado com /admin).</div><button class="btn prim" data-tg="copiarmidias">Copiar mÃ­dias para o Telegram</button></div>` : "";
  const cfgA = tg.rasc.config, auto = `<div class="tg-auto-funil"><b>${ico("bolt", 14)} AutomÃ¡tico em todo funil</b>
    <label title="Lembretes com o cÃ³digo do Pix aos 5, 10, 15, 30 e 60 min, depois 2 h, 4 h, 8 h e 16 h; com 1 dia sem pagar, Pix novo com 50% de desconto. O 2Âº lembrete leva a prÃ©via em vÃ­deo do funil e o 4Âº o Ã¡udio. NÃ£o roda se o bloco Pix tiver o caminho 'nÃ£o pagou'."><input type="checkbox" data-tg-auto="followupAuto" ${cfgA.followupAuto !== false ? "checked" : ""}> Follow-up do Pix + downsell 50% em 1 dia</label>
    <label title="15 min depois da compra de um plano com prazo, oferece deixar o acesso vitalÃ­cio pelo mesmo preÃ§o (com 1 lembrete em 3 h). NÃ£o roda se o funil jÃ¡ tiver outro Pix depois do pago."><input type="checkbox" data-tg-auto="upsellAuto" ${cfgA.upsellAuto !== false ? "checked" : ""}> Upsell vitalÃ­cio apÃ³s a compra</label></div>`;
  if (tg.visao === "canvas") return `${alternar}${auto}${avisoMidias}${htmlCanvas(ico)}`;
  return `${alternar}${dica("Roteiro importado bloco por bloco: cada cartÃ£o Ã© um passo do funil, com as ligaÃ§Ãµes para o que acontece depois. Edite textos, tempos, preÃ§os e mÃ­dias. Use Ver no celular para ver a conversa atÃ© aquele ponto.")}
    <div class="tg-kpis">${kpi("chat", "Mensagens", cont("mensagem") + cont("botoes"))}${kpi("image", "MÃ­dias", cont("midia"))}${kpi("clock", "Esperas e pausas", cont("pausa") + cont("digitando") + cont("resposta"))}${kpi("cash", "CobranÃ§as Pix", cont("pix"))}</div>
    ${auto}${avisoMidias}
    <div class="tg-lista tg-roteiro">${ord.map((ix) => cartaoNo(g, ix, pos)).join("")}</div>`;
}
function rotuloPorta(n, porta) {
  if (!porta) return "Segue para"; if (porta === "ok") return "Se responder"; if (porta === "tempo") return `Se nÃ£o responder em ${fmtDur(n.timeoutSeg)}`;
  if (porta === "pago") return "Se pagar"; if (porta === "naopago") return n.naoPagoSeg ? `Se nÃ£o pagar em ${fmtDur(n.naoPagoSeg)}` : "Se nÃ£o pagar";
  return `BotÃ£o â€œ${esc(n.botoes?.find((b) => b.id === porta)?.texto || porta)}â€`;
}
function cartaoNo(g, ix, pos) {
  const n = g.nos[ix], p = `grafo.nos.${ix}`, k = pos.get(n.id);
  let campos = "";
  if (n.tipo === "mensagem") campos = area("Texto", `${p}.texto`, { max: 4096 });
  else if (n.tipo === "midia") campos = `${midiaCampos(`${p}.midia`, n.midia)}${area("Legenda (opcional)", `${p}.texto`, { max: 1024 })}<p class="tg-ajuda tg-largo">${midiaPronta(n.midia) ? "Arquivo guardado no seu Telegram." : n.midia.url||n.midia.origem ? "Arquivo ainda no servidor de origem: use Copiar mÃ­dias para o Telegram." : "Sem arquivo."}${n.midia.nome ? ` Original: ${esc(n.midia.nome)}` : ""}</p>`;
  else if (n.tipo === "pausa") campos = duracao("Esperar", `${p}.segundos`, { zero: true });
  else if (n.tipo === "digitando") campos = `${duracao("Mostrar por", `${p}.segundos`, { zero: true })}<label class="tg-f"><span>Aparece como</span><select data-p="${p}.acao" data-t="txt"><option value="typing" ${n.acao === "typing" ? "selected" : ""}>Digitandoâ€¦</option><option value="record_voice" ${n.acao === "record_voice" ? "selected" : ""}>Gravando Ã¡udioâ€¦</option></select></label>`;
  else if (n.tipo === "resposta") campos = `${area("Mensagem enviada antes de esperar (pode ficar vazia)", `${p}.texto`, { max: 1000 })}${duracao("Se a pessoa nÃ£o responder em", `${p}.timeoutSeg`, { largo: true })}`;
  else if (n.tipo === "botoes") campos = `${area("Texto acima dos botÃµes", `${p}.texto`, { max: 1000 })}<div class="tg-largo tg-sub"><b>BotÃµes</b>${n.botoes.map((b, j) => `<label class="tg-f"><span>BotÃ£o ${j + 1}${b.url ? " (abre link)" : ""}</span><input data-p="${p}.botoes.${j}.texto" data-t="txt" value="${esc(b.texto)}" maxlength="60"></label>`).join("")}</div>`;
  else if (n.tipo === "pix") campos = `${entrada("Nome do plano", `${p}.nome`)}${entrada("Valor (R$)", `${p}.centavos`, { t: "reais", attr: 'inputmode="decimal"' })}${entrada("DuraÃ§Ã£o do acesso (dias, 0 = vitalÃ­cio)", `${p}.dias`, { t: "int", attr: 'type="number" min="0" max="3650"' })}${duracao("Considerar nÃ£o pago depois de (0 = nunca)", `${p}.naoPagoSeg`, { zero: true })}${area("Mensagem antes do Pix", `${p}.textoAntes`, { max: 1000 })}`;
  else if (n.tipo === "entrega") campos = `${area("Mensagem da entrega (vazio = padrÃ£o)", `${p}.texto`, { max: 1000 })}${entrada("Texto do botÃ£o do grupo", `${p}.botao`)}<div class="tg-largo tg-entrega-link"><b>O que o cliente recebe depois de pagar</b><small>${esc(tg.rasc.config.entregavel?.link || tg.rasc.config.entregavel?.site || tg.rasc.config.entregavel?.usuario || "Convite do grupo VIP vinculado ao seu bot")}</small><button type="button" class="btn prim" data-tg="secao" data-s="entregavel">Colocar meu link, grupo, bot ou site</button></div><p class="tg-ajuda tg-largo">No modo grupo VIP o convite Ã© criado sozinho, de uso Ãºnico. O acesso dura o que estiver no Pix que foi pago.</p>`;
  else campos = '<p class="tg-ajuda tg-largo">Ponto de partida: o que acontece quando a pessoa envia /start.</p>';
  const saidas = g.arestas.filter((a) => a.de === n.id).map((a) => `<button class="tg-saida" data-tg="irno" data-i="${pos.get(a.para)}">${rotuloPorta(n, a.porta)} <b>#${pos.get(a.para)}</b></button>`).join("");
  return `<article class="tg-item tg-bn tg-bn-${n.tipo} ${tg.foco === ix ? "tg-bn-foco" : ""}" id="tgno-${k}"><header><span class="tg-num">#${k}</span>${ico(ICO_NO[n.tipo] || "chat", 17)}<b>${ROT[n.tipo]}</b><span class="tg-espaco"></span><button class="btn sm" data-tg="foco" data-ix="${ix}">Ver no celular</button></header>
    <div class="tg-campos">${campos}</div>${saidas ? `<footer class="tg-saidas">${saidas}</footer>` : ""}</article>`;
}
function menorCaminho(g, alvoId) { // do inÃ­cio atÃ© o bloco escolhido, passando pelo menor nÃºmero de blocos
  const sai = new Map(); for (const a of g.arestas) (sai.get(a.de) || sai.set(a.de, []).get(a.de)).push(a.para);
  const pai = new Map([[g.inicio, null]]), fila = [g.inicio];
  while (fila.length) { const id = fila.shift(); if (id === alvoId) break; for (const p of sai.get(id) || []) if (!pai.has(p)) { pai.set(p, id); fila.push(p); } }
  if (!pai.has(alvoId)) return [alvoId];
  const c = []; for (let id = alvoId; id; id = pai.get(id)) c.unshift(id); return c;
}
function bolhasGrafo() {
  const g = tg.rasc.config.grafo, por = new Map(g.nos.map((n) => [n.id, n]));
  let ids; if (tg.foco != null && g.nos[tg.foco]) ids = menorCaminho(g, g.nos[tg.foco].id);
  else { ids = []; const sai = new Map(); for (const a of g.arestas) if (a.porta === "" || a.porta === "ok" || a.porta === "pago" || !sai.has(a.de)) sai.set(a.de, a.para); for (let id = g.inicio, i = 0; id && i < g.nos.length && !ids.includes(id); id = sai.get(id), i++) ids.push(id); }
  const out = [];
  for (const id of ids) { const n = por.get(id); if (!n) continue;
    if (n.tipo === "mensagem") { if (n.texto) out.push({ x: n.texto }); }
    else if (n.tipo === "midia") out.push({ midia: n.midia.tipo, recurso:n.midia, x: n.texto });
    else if (n.tipo === "pausa") { if (n.segundos) out.push({ pausa: n.segundos }); }
    else if (n.tipo === "digitando") out.push({ pausa: n.segundos, acao: n.acao });
    else if (n.tipo === "resposta") { if (n.texto) out.push({ x: n.texto }); out.push({ nota: `aguarda resposta (atÃ© ${fmtDur(n.timeoutSeg)})` }); }
    else if (n.tipo === "botoes") out.push({ x: n.texto, botoes: n.botoes.map((b) => b.texto) });
    else if (n.tipo === "pix") out.push({ x: n.textoAntes || "Para liberar o acesso, pague o Pix abaixo.", pix: reais(n.centavos), botoes: ["JÃ¡ paguei"] });
    else if(n.tipo==='entrega'&&tg.rasc.config.entregavel)out.push(...bolhasEntregavel(tg.rasc.config.entregavel));
    else if (n.tipo === "entrega") out.push({ x: n.texto || "Pagamento confirmado! Toque no botÃ£o para entrar no grupo.", botoes: [n.botao] });
  }
  return out;
}
function midiaPronta(m){const bots=tg.bots.filter(b=>b.fluxoId===tg.fluxoId);return m.fileIds?bots.length>0&&bots.every(b=>m.fileIds[b.id]):!!m.fileId;}
function statusImportacaoMidias(){
  const p=tg.importacaoMidias;if(!p||p.fluxoId!==tg.fluxoId)return '';
  return `<div class="tg-aviso" role="status" aria-live="polite"><b>${p.status==='copiando'?'Importando mÃ­diasâ€¦':p.falhas.length||p.semLink?'ImportaÃ§Ã£o com pendÃªncias':'MÃ­dias importadas e salvas'}</b><p>${p.concluidas} de ${p.total} cÃ³pia(s) concluÃ­da(s) e salva(s).${p.atual?' '+esc(p.atual):''}</p>${p.status==='copiando'?`<progress max="${Math.max(1,p.total)}" value="${p.concluidas}" style="width:100%;accent-color:#2952e3"></progress>`:''}${p.semLink?`<p>${p.semLink} bloco(s) vieram sem arquivo ou link. Adicione o arquivo em MÃ­dias do funil.</p>`:''}${p.falhas.length?`<ul>${p.falhas.slice(0,10).map(f=>`<li><b>${esc(f.nome||'MÃ­dia')}</b>${f.bot?' Â· @'+esc(f.bot):''}: ${esc(f.erro)}</li>`).join('')}</ul>${p.falhas.length>10?`<p>Mais ${p.falhas.length-10} falha(s).</p>`:''}`:''}</div>`;
}
// Copia somente para bots vinculados ao fluxo e persiste cada mÃ­dia confirmada.
async function copiarMidias(S, api, aviso, soIx) {
  if(tg.ocupado)return;
  tg.ocupado='midias';desenhar(S,api,aviso);
  try{
    const p=await copiarMidiasFluxo({fluxoId:tg.fluxoId,rascunho:tg.rasc,bots:tg.bots,api,indices:soIx==null?undefined:[soIx],onProgress:p=>{tg.importacaoMidias={...p,fluxoId:tg.fluxoId};const box=document.getElementById('tgImportacaoMidias');if(box)box.innerHTML=statusImportacaoMidias();}});
    tg.sujo=p.salvamentoPendente;
    const f=fluxo();if(f&&!tg.sujo){f.nome=tg.rasc.nome;f.config=JSON.parse(JSON.stringify(tg.rasc.config));}
    aviso(p.falhas.length?'Algumas mÃ­dias nÃ£o foram importadas. Veja os motivos no editor.':`${p.concluidas} cÃ³pia(s) importada(s) e salva(s) no fluxo.`,p.falhas.length>0);
  }catch(e){tg.importacaoMidias={fluxoId:tg.fluxoId,status:'erro',concluidas:0,total:0,semLink:0,falhas:[{nome:'ImportaÃ§Ã£o',erro:e.message}]};aviso(e.message,true);}
  finally{tg.ocupado='';desenhar(S,api,aviso);}
}

// ---------- canvas do roteiro ----------
function painelNo(ix) { const g = tg.rasc.config.grafo, ord = ordemGrafo(g), pos = new Map(ord.map((i, k) => [g.nos[i].id, k + 1])); return cartaoNo(g, ix, pos); }
function montarCanvas() {
  iniciarCanvas({
    chave: tg.fluxoId, ico, esc, fmtDur, reais,
    grafo: () => tg.rasc.config.grafo,
    definirGrafo: (novo) => { tg.rasc.config.grafo = novo; },
    painel: painelNo,
    mudou: () => { sujar(); },
  });
}

// ---------- reciclar fluxo ----------
const nomeSugerido = (f) => String(f?.config?.identidade?.nome || f?.nome || "").replace(/[^\p{L}\s]/gu, " ").replace(/\b(vip|fluxo|n8n|importado|reciclado|bot|c[oÃ³]pia)\b/gi, " ").trim().split(/\s+/)[0] || "";
function abrirReciclagem(modeloId, meuId) {
  const modelos = tg.fluxos.filter((f) => f.config?.versao === 3);
  const modelo = modelos.find((f) => f.id === modeloId) || modelos[0], meu = tg.fluxos.find((f) => f.id === meuId) || tg.fluxos.find((f) => f.id !== modelo?.id);
  return { modeloId: modelo?.id || "", meuId: meu?.id || "", nomeModelo: nomeSugerido(modelo), meuNome: nomeSugerido(meu), manterAudio: true, meusPrecos: false, soMidias: true };
}
function vReciclar() {
  const r = tg.reciclar, modelos = tg.fluxos.filter((f) => f.config?.versao === 3), modelo = modelos.find((f) => f.id === r.modeloId), meu = tg.fluxos.find((f) => f.id === r.meuId);
  const topo = `<div class="tg-modal" role="dialog" aria-modal="true" aria-label="Reciclar fluxo"><div class="tg-vidro tg-modal-c tg-seq tg-reciclar"><button class="tg-modal-x" data-tg="fecharreciclar" aria-label="Fechar">Ã—</button><span class="tgs-eyebrow">RECICLAR FLUXO</span><h2>Um funil que jÃ¡ funciona, com a sua cara.</h2>`;
  if (!modelos.length || tg.fluxos.length < 2) return topo + dica("VocÃª precisa de dois fluxos: o modelo em canvas (n8n) e o seu, com as suas mÃ­dias. Importe o modelo pelo cÃ³digo HYDRA em Importar cÃ³digo ou JSON.") + "</div></div>";
  const opcoes = (lista, sel) => lista.map((f) => `<option value="${esc(f.id)}" ${f.id === sel ? "selected" : ""}>${esc(f.nome)}</option>`).join("");
  const usa = midiasDoFluxo(modelo?.config), tenho = midiasDoFluxo(meu?.config), igual = r.modeloId === r.meuId;
  return topo + `<div class="tg-reciclar-par"><label class="tg-f"><span>1. Fluxo que quero usar</span><select data-rec="modeloId">${opcoes(modelos, r.modeloId)}</select><small>Blocos, textos, pausas, botÃµes e ligaÃ§Ãµes</small></label><span class="tg-reciclar-seta" aria-hidden="true">+</span><label class="tg-f"><span>2. Fluxo com as mÃ­dias</span><select data-rec="meuId">${opcoes(tg.fluxos, r.meuId)}</select><small>De onde saem as fotos, vÃ­deos e Ã¡udios</small></label></div>
    <div class="tg-reciclar-midias">${[["foto", "Fotos"], ["video", "VÃ­deos"], ["audio", "Ãudios"], ["documento", "Arquivos"]].map(([k, n]) => `<article class="${usa[k].length && !tenho[k].length ? "falta" : ""}"><span>${n}</span><b>${tenho[k].length}</b><small>modelo usa ${usa[k].length}</small></article>`).join("")}</div>
    <div class="tg-reciclar-par"><label class="tg-f"><span>Nome que aparece no modelo</span><input data-rec="nomeModelo" maxlength="40" value="${esc(r.nomeModelo)}"></label><span class="tg-reciclar-seta" aria-hidden="true">â†’</span><label class="tg-f"><span>Meu nome</span><input data-rec="meuNome" maxlength="40" value="${esc(r.meuNome)}"></label></div>
    <label class="tg-reciclar-op"><input type="checkbox" data-rec="soMidias" ${r.soMidias ? "checked" : ""}> Trocar sÃ³ as mÃ­dias: mantÃ©m nome, links, entrega, pagamento e suporte do fluxo 1</label>
    <label class="tg-reciclar-op"><input type="checkbox" data-rec="manterAudio" ${r.manterAudio ? "checked" : ""}> Se o meu fluxo nÃ£o tiver Ã¡udio, manter o Ã¡udio padrÃ£o do modelo</label>
    <label class="tg-reciclar-op"><input type="checkbox" data-rec="meusPrecos" ${r.meusPrecos ? "checked" : ""}> Usar os preÃ§os do meu fluxo (desmarcado: preÃ§os do modelo)</label>
    <p class="tg-dica">Ã‰ criado um fluxo novo; os dois originais nÃ£o mudam. Foto e vÃ­deo do modelo nunca vÃ£o para o seu: faltando, o espaÃ§o fica vazio.</p>
    <div class="tg-seq-fim"><button class="btn" data-tg="fecharreciclar">Cancelar</button><button class="btn prim" data-tg="reciclar" ${igual || tg.ocupado ? "disabled" : ""}>${igual ? "Escolha dois fluxos diferentes" : "Criar fluxo reciclado"}</button></div></div></div>`;
}
function mudouReciclagem(el) {
  const campo = el.dataset.rec; tg.reciclar[campo] = el.type === "checkbox" ? el.checked : el.value;
  if (campo === "modeloId") tg.reciclar.nomeModelo = nomeSugerido(tg.fluxos.find((f) => f.id === el.value));
  if (campo === "meuId") tg.reciclar.meuNome = nomeSugerido(tg.fluxos.find((f) => f.id === el.value));
}
async function criarReciclado(S, api, aviso) {
  const r = tg.reciclar, modelo = tg.fluxos.find((f) => f.id === r.modeloId), meu = tg.fluxos.find((f) => f.id === r.meuId);
  let saida;
  try { saida = reciclarFluxo(modelo.config, meu.config, r); } catch (e) { return aviso(e.message, true); }
  tg.reciclar = null;
  await atualizar(S, api, aviso, async () => {
    const novo = await api("telegram/fluxos", { metodo: "POST", corpo: { nome: `${r.meuNome || meu.nome} (reciclado)`.slice(0, 40), config: saida.config } });
    await carregar(api); abrirEditorSilencioso(novo.fluxo.id, saida.avisos); tg.secao = "roteiro"; tg.visao = "canvas";
  }, "Fluxo reciclado criado. Revise os avisos antes de ativar.");
}

// ---------- clonar funil de mÃ­dias ----------
// Dois funis, cada um vindo de um arquivo (ZIP do Compartilhar fluxo, JSON n8n) ou de um fluxo jÃ¡ salvo. Nada Ã© salvo atÃ© clonar.
const cmEstado = () => tg.cm || (tg.cm = { usoId: "", midiasId: "", arqUso: null, arqMidias: null, soMidias: true, manterAudio: true, direitos: false });
const totalMidias = (m) => m.foto.length + m.video.length + m.audio.length + m.documento.length;
const cmFonte = (papel) => { const c = cmEstado(), arq = papel === "uso" ? c.arqUso : c.arqMidias, id = papel === "uso" ? c.usoId : c.midiasId; if (arq) return { nome: arq.nome, config: arq.config, arquivo: true, captura: arq.captura || null }; const f = tg.fluxos.find((x) => x.id === id); return f ? { nome: f.nome, config: f.config, arquivo: false } : null; };
const resumoCm = (src) => `${src.config?.grafo?.nos?.length || 0} blocos Â· ${totalMidias(midiasDoFluxo(src.config))} mÃ­dias`;
function cartaoCm(f, papel, escolhido, bloqueado) {
  return `<button type="button" class="tg-cm-card ${escolhido ? "sel" : ""}" data-tg="cmpick" data-papel="${papel}" data-id="${esc(f.id)}" aria-pressed="${escolhido}" ${bloqueado ? "disabled" : ""}><b>${esc(f.nome)}</b><small>${f.config?.grafo?.nos?.length || 0} blocos Â· ${totalMidias(midiasDoFluxo(f.config))} mÃ­dias</small></button>`;
}
function passoCm(num, papel, titulo, desc) {
  const c = cmEstado(), src = cmFonte(papel), outroId = papel === "uso" ? c.midiasId : c.usoId, meuId = papel === "uso" ? c.usoId : c.midiasId, temArq = !!(papel === "uso" ? c.arqUso : c.arqMidias);
  const lista = papel === "uso" ? tg.fluxos.filter((f) => f.config?.versao === 3) : tg.fluxos;
  return `<div class="tg-cm-passo"><h4><span class="tg-cm-num">${num}</span>${titulo}</h4><small>${desc}</small>
    ${src ? `<div class="tg-cm-escolhido"><span><b>${esc(src.nome)}</b><small>${src.captura ? "Captura da extensÃ£o" : src.arquivo ? "Arquivo" : "Fluxo salvo"} Â· ${resumoCm(src)}</small></span><button type="button" class="btn sm" data-tg="cmlimpar" data-papel="${papel}">Trocar</button></div>` : ""}
    <label class="tg-cm-drop ${src ? "tem" : ""}"><input type="file" accept=".zip,.json,.txt" data-cmarq="${papel}"><b>${src ? "Trocar pelo outro arquivo" : "Solte o ZIP aqui ou clique para escolher"}</b><small>ZIP da captura da extensÃ£o, ZIP do Compartilhar fluxo ou JSON n8n</small></label>
    ${lista.length ? `<details class="tg-cm-ja" ${!src && !temArq ? "" : ""}><summary>Ou escolha um fluxo que jÃ¡ estÃ¡ aqui (${lista.length})</summary><div class="tg-cm-grade">${lista.map((f) => cartaoCm(f, papel, !temArq && f.id === meuId, f.id === outroId)).join("")}</div></details>` : ""}</div>`;
}
function telaClonarMidias() {
  const c = cmEstado(), uso = cmFonte("uso"), fonte = cmFonte("midias");
  const topo = `<section class="tg-vidro tg-bloco tg-cm"><span class="tgs-eyebrow">CLONAR FUNIL DE MÃDIAS</span><h3>Seu funil, com as mÃ­dias de outro.</h3>`;
  const passo3 = uso && fonte ? (() => {
    const usa = midiasDoFluxo(uso.config), tenho = midiasDoFluxo(fonte.config), canvas = uso.config?.versao === 3;
    const id = identidadeCm(uso.config.identidade, fonte.config), foto = id.foto || id.fotoUrl, deFonte = !!(fonte.config.identidade?.foto || fonte.config.identidade?.fotoUrl);
    const bot = `<div class="tg-cm-bot">${foto ? `<img src="${esc(foto)}" alt="Foto do novo bot">` : `<span class="tg-cm-bot-vazio">${ico("bot", 22)}</span>`}<div><small>Bot do novo funil</small><b>${esc(id.nome || uso.nome)}</b><span>${id.usuario ? "@" + esc(id.usuario) : "sem @"}</span></div><p>${deFonte ? `Foto do bot de <b>${esc(fonte.nome)}</b>` : "O funil das mÃ­dias nÃ£o tem foto do bot"}${id.usuario ? " Â· @ parecido, para criar no BotFather" : ""}</p></div>`;
    const cards = [["foto", "Fotos", "image"], ["video", "VÃ­deos", "video"], ["audio", "Ãudios", "audio"], ["documento", "Arquivos", "file"]].map(([k, n, icone]) => {
      const u = usa[k].length, t = tenho[k].length, extra = u > t && t > 0, rep = c.repetir?.[k] !== false;
      const [estado, texto] = !u ? ["neutro", t ? `NÃ£o usa Â· ${t} sobram` : "NÃ£o usa"] : !t ? (k === "audio" && c.manterAudio ? ["aviso", "MantÃ©m o original"] : ["falta", "Sem mÃ­dia nova"]) : extra ? (rep ? ["aviso", `${t} se repetem nos ${u}`] : ["falta", `${u - t} ficam vazios`]) : ["ok", t > u ? `Troca completa Â· ${t - u} sobram` : "Troca completa"];
      return `<article class="tg-cm-tipo ${estado}"><header>${ico(icone, 16)}<span>${n}</span></header><div class="tg-cm-conta"><div><b>${u}</b><small>no funil</small></div><i aria-hidden="true">â†’</i><div><b>${t}</b><small>novas</small></div></div><em>${texto}</em>${extra ? `<button type="button" class="tg-cm-switch" role="switch" aria-checked="${rep}" data-tg="cmrepetir" data-k="${k}"><i></i>Repetir mÃ­dias</button>` : ""}</article>`;
    }).join("");
    const op = (k, titulo, desc, cls = "") => `<label class="tg-cm-op ${cls}"><input type="checkbox" data-cm="${k}" ${c[k] ? "checked" : ""}><span><b>${titulo}</b><small>${desc}</small></span></label>`;
    return `<div class="tg-cm-passo"><h4><span class="tg-cm-num">3</span>Conferir e clonar</h4>${canvas ? "" : dica("O funil que vocÃª quer usar nÃ£o Ã© em canvas (n8n). SÃ³ funis em canvas servem de base.")}${bot}<div class="tg-cm-tipos">${cards}</div>
      <div class="tg-cm-ops">${op("soMidias", "Trocar sÃ³ as mÃ­dias", "MantÃ©m textos, links, entrega, pagamento e suporte do funil que quero usar.")}${op("manterAudio", "Manter o Ã¡udio original", "Se o funil das mÃ­dias nÃ£o tiver Ã¡udio, fica o Ã¡udio do funil que quero usar.")}${fonte.captura ? op("direitos", "Tenho direito de usar estas mÃ­dias", "SÃ£o do meu bot ou da minha operaÃ§Ã£o.", "tg-cm-direitos" + (c.direitos ? "" : " pendente")) : ""}</div>
      <p class="tg-cm-rodape">Ã‰ criado um funil novo; nada do que vocÃª colocou aqui Ã© alterado. As mÃ­dias do funil que vocÃª quer usar nÃ£o entram no novo.</p>
      <div class="tg-seq-fim"><button class="btn prim" data-tg="cmcriar" ${tg.ocupado || !canvas || (fonte.captura && !c.direitos) ? "disabled" : ""}>Clonar funil com as novas mÃ­dias</button></div></div>`;
  })() : dica("Coloque os dois funis acima para ver o que serÃ¡ trocado.");
  return topo + passoCm(1, "uso", "Funil que quero usar", "Os blocos, textos, pausas, botÃµes e ligaÃ§Ãµes vÃªm daqui.") + passoCm(2, "midias", "Funil com as mÃ­dias", "As fotos, vÃ­deos e Ã¡udios do novo funil saem daqui.") + passo3 + "</section>";
}
// LÃª o arquivo solto e devolve a configuraÃ§Ã£o do fluxo. Capturas da extensÃ£o ficam na memÃ³ria: as mÃ­dias sÃ³ sÃ£o enviadas ao clonar.
const PENDENTE = "https://pendente.invalid/";
async function configDoArquivoCm(arq) {
  const ehZip = /\.zip$/i.test(arq.name);
  if (arq.size > (ehZip ? 700 : 12) * 1024 * 1024) throw new Error(ehZip ? "ZIP grande demais (mÃ¡ximo 700 MB)." : "Arquivo grande demais (mÃ¡ximo 12 MB).");
  if (ehZip) {
    const buf = await arq.arrayBuffer();
    if ((await lerZip(buf)).get("funil.json")) {
      const { meta, arq: zip } = await abrirFunilZip(buf), lista = midiasDoFunil(meta), fz = meta.bot?.foto && zip.get(meta.bot.foto);
      let foto = ""; if (fz) { try { foto = await fotoPequena(await fz.ler(), mimeDe(meta.bot.foto) || "image/jpeg"); } catch { /* sem miniatura */ } }
      const c = converterFunil(meta, { urls: new Map(lista.map((m) => [m.arquivo, PENDENTE + m.arquivo])), foto });
      return { nome: String(c.nome || arq.name.replace(/\.\w+$/, "")).slice(0, 40), config: c.config, captura: { meta, zip, lista } };
    }
  }
  const texto = (ehZip ? await textoDoZip(arq) : await arq.text()).trim();
  if (/^(HYDRA|FOX)-/i.test(texto)) throw new Error("Este arquivo Ã© sÃ³ um cÃ³digo. Importe-o em Fluxos e depois escolha o fluxo aqui.");
  let bruto = null;
  if (texto.startsWith("{")) { try { bruto = JSON.parse(texto); } catch { /* formato desconhecido */ } }
  else if (ehCodigoShark(texto) || ehCodigoInterno(texto)) bruto = await decodificarShark(texto);
  if (bruto?.formato === "estudio-fluxo" && bruto.config) return { nome: String(bruto.nome || arq.name.replace(/\.\w+$/, "")).slice(0, 40), config: bruto.config };
  if (bruto?.formato === "estudio-shark-pacote") throw new Error("Este arquivo tem vÃ¡rios fluxos. Importe em Fluxos e escolha aqui o que quiser.");
  if (bruto && ehFluxoShark(bruto)) { const r = converterShark(bruto); return { nome: String(r.nome || arq.name.replace(/\.\w+$/, "")).slice(0, 40), config: r.config }; }
  throw new Error("Formato nÃ£o reconhecido. Use o ZIP da captura, o ZIP do Compartilhar fluxo ou o JSON do fluxo n8n.");
}
async function lerArquivoCm(input, S, api, aviso) {
  const arq = input.files?.[0], papel = input.dataset.cmarq; if (!arq) return;
  try {
    const r = await configDoArquivoCm(arq), c = cmEstado();
    if (papel === "uso") { c.arqUso = r; c.usoId = ""; } else { c.arqMidias = r; c.midiasId = ""; c.direitos = false; }
    desenhar(S, api, aviso);
  } catch (e) { aviso(e.message, true); input.value = ""; }
}
// Troca os endereÃ§os provisÃ³rios da captura pelos reais (ou por vazio, quando a mÃ­dia nÃ£o vai ser usada).
const trocarPendentes = (config, mapa) => JSON.parse(JSON.stringify(config), (k, v) => typeof v === "string" && v.startsWith(PENDENTE) ? (mapa.get(v.slice(PENDENTE.length)) || "") : v);
async function enviarMidiasCm(cap, api, aviso) {
  const urls = new Map(), avisos = []; let n = 0;
  for (const m of cap.lista) {
    const item = cap.zip.get(m.arquivo), mime = mimeDe(m.arquivo);
    if (!item) { avisos.push(`${m.arquivo}: nÃ£o estava no ZIP.`); continue; }
    if (!mime) { avisos.push(`${m.arquivo}: formato nÃ£o suportado.`); continue; }
    if (item.tamanho > 50 * 1024 * 1024) { avisos.push(`${m.arquivo}: passa de 50 MB, envie esse pelo editor.`); continue; }
    aviso(`Enviando mÃ­dias ${++n} de ${cap.lista.length}â€¦`);
    const bytes = await item.ler(), up = await api("telegram/fluxos/midia-upload", { metodo: "POST", corpo: { tipo: mime, bytes: bytes.length } });
    const r = await fetch(up.uploadUrl, { method: "PUT", headers: { "Content-Type": mime, "Cache-Control": "max-age=31536000" }, body: new Blob([bytes], { type: mime }), credentials: "omit" });
    if (!r.ok) throw new Error("O upload falhou (HTTP " + r.status + ").");
    urls.set(m.arquivo, up.publicUrl);
  }
  return { urls, avisos };
}
// Foto original do bot da captura (qualidade total, para baixar e enviar ao BotFather). Sem nuvem fica sÃ³ a miniatura.
async function fotoOriginalCm(cap, api) {
  const fz = cap.meta.bot?.foto && cap.zip.get(cap.meta.bot.foto); if (!fz) return "";
  try {
    const orig = await fz.ler(), mime = mimeDe(cap.meta.bot.foto) || "image/jpeg";
    const up = await api("telegram/fluxos/midia-upload", { metodo: "POST", corpo: { tipo: mime, bytes: orig.length } });
    const r = await fetch(up.uploadUrl, { method: "PUT", headers: { "Content-Type": mime, "Cache-Control": "max-age=31536000" }, body: new Blob([orig], { type: mime }), credentials: "omit" });
    return r.ok ? up.publicUrl : "";
  } catch { return ""; }
}
// O bot do novo funil: foto do bot do funil das mÃ­dias e um @ parecido com o dele (ou com o do funil base, se ele nÃ£o tiver @).
function identidadeCm(base, fonte) {
  const de = fonte?.identidade || {}, id = { ...(base || {}) };
  if (de.foto || de.fotoUrl) { delete id.foto; delete id.fotoUrl; if (de.foto) id.foto = de.foto; if (de.fotoUrl) id.fotoUrl = de.fotoUrl; }
  const arroba = arrobaSemelhante(de.usuario || id.usuario); if (arroba) id.usuario = arroba;
  return id;
}
async function criarClonado(S, api, aviso) {
  const c = cmEstado(), uso = cmFonte("uso"), fonte = cmFonte("midias");
  if (!uso || !fonte) return aviso("Coloque os dois funis.", true);
  if (fonte.captura && !c.direitos) return aviso("Confirme que tem direito de usar as mÃ­dias deste funil.", true);
  tg.ocupado = "cm"; desenhar(S, api, aviso);
  try {
    let modelo = uso.captura ? trocarPendentes(uso.config, new Map()) : uso.config, meu = fonte.config, extras = [];
    if (fonte.captura) {
      const { urls, avisos } = await enviarMidiasCm(fonte.captura, api, aviso); extras = avisos;
      if (!urls.size) throw new Error("Nenhuma mÃ­dia deste ZIP pÃ´de ser enviada.");
      const fotoUrl = await fotoOriginalCm(fonte.captura, api);
      meu = converterFunil(fonte.captura.meta, { urls, foto: fonte.config.identidade?.foto || "", fotoUrl }).config;
    }
    const saida = reciclarFluxo(modelo, meu, { soMidias: c.soMidias, manterAudio: c.manterAudio, repetir: c.repetir || {} });
    saida.avisos.unshift(...extras);
    saida.config.identidade = identidadeCm(saida.config.identidade, meu);
    const idNovo = saida.config.identidade;
    if (idNovo.foto || idNovo.fotoUrl) saida.avisos.push(`A foto do bot veio de ${fonte.nome}. Baixe no topo do editor e envie pelo @BotFather (/setuserpic).`);
    if (idNovo.usuario) saida.avisos.push(`@ sugerido para o novo bot: @${idNovo.usuario}. Crie no @BotFather; se estiver ocupado, troque uma letra.`);
    if (fonte.captura) saida.avisos.push("As mÃ­dias foram guardadas com link prÃ³prio. Em MÃ­dias, use Copiar mÃ­dias para o Telegram depois de vincular o seu bot.");
    const novo = await api("telegram/fluxos", { metodo: "POST", corpo: { nome: `${uso.nome} (mÃ­dias novas)`.slice(0, 40), config: saida.config } });
    tg.ocupado = ""; await carregar(api); abrirEditorSilencioso(novo.fluxo.id, saida.avisos); tg.secao = "roteiro"; tg.visao = "canvas"; desenhar(S, api, aviso);
    aviso("Funil clonado com as novas mÃ­dias. Revise os avisos antes de ativar.");
  } catch (e) { tg.ocupado = ""; desenhar(S, api, aviso); aviso(e.message || "NÃ£o consegui clonar o funil.", true); }
}

// ---------- traduÃ§Ã£o ----------
const emDecimal = (c) => (c / 100).toFixed(2).replace(".", ",");
const emCentavos = (v) => Math.round(Number(String(v).trim().replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) * 100);
function lerPrecosDigitados() { for (const c of document.querySelectorAll("[data-trad-preco]")) tg.trad.valores[c.dataset.tradPreco] = c.value; }
async function carregarPrecos(S, api, aviso) {
  const t = tg.trad, moeda = t.moeda;
  try {
    const r = await api(`telegram/fluxos/${t.id}/precos?moeda=${moeda}`); if (tg.trad !== t || t.moeda !== moeda) return;
    t.precos = r.precos; t.revolut = r.revolut; t.erro = "";
    for (const p of r.precos) t.valores[p.chave] ??= p.sugestao ? emDecimal(p.sugestao) : "";
  } catch (e) { if (tg.trad !== t) return; t.precos = []; t.erro = e.message; }
  desenhar(S, api, aviso);
}
function vTraduzir() {
  const t = tg.trad, f = tg.fluxos.find((x) => x.id === t.id), simbolo = { USD: "US$", EUR: "â‚¬", GBP: "Â£" }[t.moeda];
  const chips = (acao, itens, sel) => `<div class="tg-chips">${itens.map(([k, n]) => `<button type="button" class="tg-chip ${k === sel ? "sel" : ""}" data-tg="${acao}" data-v="${k}" aria-pressed="${k === sel}">${esc(n)}</button>`).join("")}</div>`;
  const precos = !t.precos ? '<p class="tg-ajuda">Buscando os preÃ§os do fluxoâ€¦</p>' : !t.precos.length ? '<p class="tg-ajuda">Este fluxo nÃ£o tem cobranÃ§a.</p>' : t.precos.map((p) => `<label class="tg-trad-preco"><span><b>${esc(p.nome)}</b><small>Hoje: ${esc(dinheiro(null, p.centavos))}${p.sugestao ? " Â· sugestÃ£o pela cotaÃ§Ã£o: " + simbolo + " " + emDecimal(p.sugestao) : ""}</small></span><i>${simbolo}</i><input inputmode="decimal" data-trad-preco="${esc(p.chave)}" value="${esc(t.valores[p.chave] || "")}" placeholder="0,00" aria-label="PreÃ§o de ${esc(p.nome)}"></label>`).join("");
  return `<div class="tg-modal" role="dialog" aria-modal="true" aria-label="Traduzir fluxo"><div class="tg-vidro tg-modal-c tg-seq tg-trad"><button class="tg-modal-x" data-tg="fechartraduzir" aria-label="Fechar">Ã—</button>
    <div class="tg-trad-topo">${mascote("comentarios", 72)}<div><span class="tgs-eyebrow">TRADUZIR FLUXO</span><h2>${esc(f?.nome || "")} em outro idioma</h2><p class="tg-ajuda">Nasce uma cÃ³pia traduzida. O fluxo original continua igual.</p></div></div>
    <h3>Idioma</h3>${chips("tradidioma", Object.entries(IDIOMAS).map(([k, v]) => [k, v.nome]), t.idioma)}
    <h3>Cobrar em</h3>${chips("tradmoeda", Object.entries(MOEDAS), t.moeda)}
    <h3>PreÃ§os na nova moeda</h3>${precos}
    ${t.revolut === false ? '<p class="tg-trad-alerta">Conecte a Revolut em <a href="#integracoes">IntegraÃ§Ãµes</a>: Ã© ela que cobra em dÃ³lar, euro e libra.</p>' : ""}
    ${t.erro ? `<p class="tg-trad-alerta" role="alert">${esc(t.erro)}</p>` : ""}
    <p class="tg-ajuda">Textos e botÃµes sÃ£o traduzidos por IA. Ãudios, vÃ­deos e textos dentro de imagens ficam como estÃ£o: troque-os na cÃ³pia. Revise antes de ativar.</p>
    <button class="btn prim" data-tg="traduzirfluxo" ${t.enviando || !t.precos || t.revolut === false ? "disabled" : ""}>${t.enviando ? "Traduzindo, aguardeâ€¦" : "Traduzir e criar cÃ³pia"}</button></div></div>`;
}
async function criarTraducao(S, api, aviso) {
  const t = tg.trad; if (!t || t.enviando) return; lerPrecosDigitados();
  const precos = {};
  for (const p of t.precos) { const c = emCentavos(t.valores[p.chave]); if (!Number.isSafeInteger(c) || c < 100) { t.erro = `Informe o preÃ§o de "${p.nome}" (mÃ­nimo 1,00).`; return desenhar(S, api, aviso); } precos[p.chave] = c; }
  Object.assign(t, { enviando: true, erro: "" }); desenhar(S, api, aviso);
  try {
    const novo = await api(`telegram/fluxos/${t.id}/traduzir`, { metodo: "POST", corpo: { idioma: t.idioma, moeda: t.moeda, precos } });
    tg.trad = null; await carregar(api); abrirEditorSilencioso(novo.fluxo.id, []); desenhar(S, api, aviso); aviso("Fluxo traduzido. Revise os textos antes de ativar.");
  } catch (e) { t.enviando = false; t.erro = e.message; desenhar(S, api, aviso); }
}

// ---------- funil e remarketing automÃ¡tico ----------
const TIPO_FUNIL = { inicio: "InÃ­cio", mensagem: "Mensagem", midia: "MÃ­dia", pausa: "Pausa", digitando: "Digitando", resposta: "Resposta", botoes: "BotÃµes", pix: "Pix", entrega: "Entrega" };
function vFunil() {
  if (!ehGrafo()) return dica("O funil por bloco aparece nos fluxos em canvas (n8n). Neste fluxo por etapas, use ConversÃµes.");
  if (!tg.analise) return '<p class="tg-vazio">Carregandoâ€¦</p>';
  const lista = funilDoFluxo(tg.rasc.config, tg.analise.leads || []), entraram = lista[0]?.chegaram || 0, compraram = (tg.analise.leads || []).filter((l) => l.comprou).length;
  if (!entraram) return `<div class="tg-funil-vazio">${ico("flow", 26)}<h3>Ainda nÃ£o hÃ¡ contatos neste fluxo.</h3><p>Assim que alguÃ©m enviar /start, vocÃª vÃª aqui atÃ© onde cada pessoa foi e onde parou.</p></div>`;
  const pior = [...lista].filter((e) => e.tipo !== "entrega").sort((a, b) => b.parados - a.parados)[0];
  return `<div class="tg-kpis">${kpi("users", "Entraram", entraram)}${kpi("bag", "Compraram", compraram)}${kpi("cash", "ConversÃ£o", Math.round(compraram / entraram * 100) + "%")}${kpi("alert", "Maior abandono", pior?.parados ? `${pior.parados} em ${TIPO_FUNIL[pior.tipo]}` : "â€”")}</div>
    <div class="tg-funil-acoes"><button class="btn tg-btn-ic" data-tg="atualizar">${ico("refresh", 14)} Atualizar</button><button class="btn prim tg-btn-ic" data-tg="abrirseq" data-v="recuperacao">${ico("spark", 15)} Criar remarketing automÃ¡tico</button></div>
    <ol class="tg-funil">${lista.map((e, i) => `<li class="${e.parados && e.id === pior?.id ? "pior" : ""}" style="--p:${e.percentual}%;--i:${i}"><span class="tg-funil-n">${i + 1}</span><div><b>${esc(TIPO_FUNIL[e.tipo] || e.tipo)}${e.nome ? ` Â· ${esc(e.nome)}` : ""}</b><i></i><small>${e.chegaram} chegaram (${e.percentual}%) Â· ${e.parados} pararam aqui sem comprar</small></div><button class="btn sm" data-tg="rmketapa" data-id="${esc(e.id)}" ${e.parados ? "" : "disabled"}>Chamar quem parou</button></li>`).join("")}</ol>
    <p class="tg-ajuda">A contagem usa o caminho mais curto do inÃ­cio atÃ© o bloco onde cada pessoa estÃ¡ agora.</p>`;
}
function vSequencia() {
  const q = tg.seq, rec = q.tipo === "recuperacao";
  return `<div class="tg-modal" role="dialog" aria-modal="true" aria-label="Remarketing automÃ¡tico"><div class="tg-vidro tg-modal-c tg-seq"><button class="tg-modal-x" data-tg="fecharseq" aria-label="Fechar">Ã—</button>
    <span class="tgs-eyebrow">REMARKETING AUTOMÃTICO</span><h2>${rec ? "Recuperar quem nÃ£o pagou" : "Upsell depois da compra"}</h2>
    <div class="tg-seq-tipos"><button class="btn ${rec ? "prim" : ""}" data-tg="abrirseq" data-v="recuperacao">Recuperar quem nÃ£o pagou</button><button class="btn ${rec ? "" : "prim"}" data-tg="abrirseq" data-v="upsell">Upsell pÃ³s-compra</button></div>
    <p class="tg-ajuda">${rec ? "Os horÃ¡rios contam a partir do primeiro Pix. O desconto Ã© sobre o preÃ§o dele e o pagamento libera o mesmo acesso." : "Os horÃ¡rios contam a partir da entrega. Cada oferta gera um Pix prÃ³prio; depois de criar, edite a mensagem de agradecimento com o que a pessoa recebe."} As mÃ­dias do fluxo sÃ£o reaproveitadas em ordem.</p>
    <div class="tg-seq-lista">${q.passos.map((p, i) => `<fieldset data-seq="${i}"><legend>Oferta ${i + 1}</legend><label class="tg-f"><span>Depois de (horas)</span><input data-seq-c="horas" type="number" min="1" max="720" value="${esc(p.horas)}"></label><label class="tg-f"><span>${rec ? "Desconto (%)" : "PreÃ§o (R$)"}</span><input data-seq-c="${rec ? "desconto" : "preco"}" type="number" min="0" step="${rec ? 1 : 0.1}" max="${rec ? 90 : 100000}" value="${rec ? Number(p.desconto || 0) : (Number(p.centavos || 0) / 100).toFixed(2)}"></label><label class="tg-f tg-seq-texto"><span>Mensagem</span><textarea data-seq-c="texto" rows="2" maxlength="1000">${esc(p.texto)}</textarea></label><button class="btn sm tg-perigo" data-tg="rmoferta" data-id="${i}" ${q.passos.length <= 1 ? "disabled" : ""}>Remover</button></fieldset>`).join("")}</div>
    <p class="tg-dica">Os envios por horÃ¡rio precisam do relÃ³gio do bot (<code>/api/telegram/cron</code> a cada minuto). Nada Ã© salvo antes de vocÃª revisar no canvas e tocar em Salvar.</p>
    <div class="tg-seq-fim"><button class="btn" data-tg="maisoferta" ${q.passos.length >= 12 ? "disabled" : ""}>ï¼‹ Outra oferta</button><button class="btn prim" data-tg="criarseq">Criar no fluxo</button></div></div></div>`;
}
function lerSequencia() {
  for (const el of document.querySelectorAll("[data-seq]")) {
    const p = tg.seq.passos[Number(el.dataset.seq)], v = (c) => el.querySelector(`[data-seq-c="${c}"]`)?.value;
    p.horas = Number(v("horas")); p.texto = v("texto");
    if (v("desconto") !== undefined) p.desconto = Number(v("desconto"));
    if (v("preco") !== undefined) p.centavos = Math.round(Number(v("preco")) * 100);
  }
}

// ---------- exportar fluxo ----------
function modalExport() {
  const x = tg.codigoExport, texto = encodeURIComponent(textoConvite(x));
  return `<div class="tg-modal" role="dialog" aria-modal="true" aria-label="Compartilhar fluxo"><div class="tg-vidro tg-modal-c tg-partilha"><button class="tg-modal-x" data-tg="fecharexport" aria-label="Fechar">Ã—</button>
    <span class="tgs-eyebrow">COMPARTILHAR FLUXO</span><h2>${esc(x.nome)}</h2><p class="tg-ajuda">Quem receber importa em Bot Telegram &gt; Fluxos &gt; Importar cÃ³digo ou JSON. VÃ£o os blocos, textos, tempos, preÃ§os e ligaÃ§Ãµes.</p>
    <div class="tg-codigo"><code id="tgCodigoTxt">${esc(x.codigo)}</code></div>
    <div class="tg-partilha-grade"><button class="btn prim tg-btn-ic" data-tg="copiarcodigo">${ico("copy", 15)} Copiar cÃ³digo</button>
      <a class="btn tg-btn-ic tg-zap" href="https://wa.me/?text=${texto}" target="_blank" rel="noopener noreferrer">${ico("chat", 15)} Enviar no WhatsApp</a>
      <a class="btn tg-btn-ic" href="https://t.me/share/url?url=${encodeURIComponent(location.origin)}&text=${texto}" target="_blank" rel="noopener noreferrer">${ico("send", 15)} Enviar no Telegram</a>
      <button class="btn tg-btn-ic" data-tg="baixarzip">${ico("download", 15)} Baixar ZIP</button>
      <button class="btn tg-btn-ic" data-tg="baixararq">${ico("arquivo", 15)} Baixar .json</button></div>
    <p class="tg-ajuda">${ico("lock", 13)} Seu gateway de pagamento, o link de entrega e o seu @ de suporte nÃ£o vÃ£o junto.${x.midiasSemLink ? ` ${x.midiasSemLink} mÃ­dia(s) sem link de origem vÃ£o sem arquivo: quem importar precisa enviÃ¡-las de novo.` : ""}</p></div></div>`;
}
const textoConvite = (x) => `Fluxo de bot "${x.nome}" para vocÃª.\nCÃ³digo: ${x.codigo}\nImporte no Hydra Scale em Bot Telegram > Fluxos > Importar cÃ³digo.`;
const nomeArquivo = (x, ext) => `fluxo-${String(x.nome || "fluxo").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "fluxo"}.${ext}`;
const conteudoFluxo = (x) => JSON.stringify({ formato: "estudio-fluxo", versao: 1, nome: x.nome, codigo: x.codigo, geradoEm: new Date().toISOString(), config: x.config }, null, 1);
function baixar(nome, dados, tipo) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([dados], { type: tipo })); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); }

function cartaoBib(b) {
  return `<article class="tg-vidro tg-bot tg-fluxo"><div class="tg-bot-topo"><div class="tg-av">${ico(b.roteiro ? "flow" : "box", 20)}</div><div class="tg-bot-id"><h3>${esc(b.nome)}</h3><span class="tg-user">${b.roteiro ? `Roteiro Â· ${b.blocos} blocos` : "Funil por seÃ§Ãµes"} Â· ${b.usos} uso${b.usos === 1 ? "" : "s"}</span></div></div>
    <p class="tg-ajuda">${esc(b.descricao) || "Fluxo pronto da plataforma."}</p>
    <div class="tg-acoes"><button class="btn prim" data-tg="usarbib" data-id="${b.id}" ${tg.ocupado ? "disabled" : ""}>Usar este funil</button>${tg.admin ? `<button class="btn tg-perigo" data-tg="rmbib" data-id="${b.id}">Remover</button>` : ""}</div></article>`;
}

// ---------- mÃ­dias do funil: onde estÃ£o e o que falta adicionar ----------
function secMidias() {
  const g = tg.rasc.config.grafo, ord = ordemGrafo(g), pos = new Map(ord.map((ix, k) => [g.nos[ix].id, k + 1]));
  const lista = ord.filter((ix) => g.nos[ix].tipo === "midia"), est = (n) => midiaPronta(n.midia) ? "pronta" : n.midia.url||n.midia.origem ? "link" : "falta";
  const c = (e) => lista.filter((ix) => est(g.nos[ix]) === e).length;
  const NOME = { foto: "Foto", video: "VÃ­deo", audio: "Ãudio", voz: "Ãudio de voz", documento: "Arquivo" }, ICO = { foto: "image", video: "video", audio: "audio", voz: "audio", documento: "file" };
  const ESTADO = { pronta: "Anexada", link: "Link de origem", falta: "Falta arquivo" };
  const miniatura = (m) => { const url = urlPreviaTelegram(m.url) || urlPreviaTelegram(m.origem), tipo = m.tipo || "foto";
    if (url && tipo === "foto") return `<img src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;
    if (url && tipo === "video") return `<video src="${esc(url)}#t=0.5" preload="metadata" muted playsinline></video>`;
    return `<span class="tgx-md-ic">${ico(ICO[tipo] || "image", 26)}</span>`; };
  return `<div class="tgx tgx-solto"><div class="tgx-md-resumo"><span><b>${lista.length}</b> mÃ­dias</span><span><b>${c("pronta")}</b> anexadas</span><span><b>${c("link")}</b> sÃ³ com link</span><span class="${c("falta") ? "tgx-falta" : ""}"><b>${c("falta")}</b> faltam</span><span class="tgx-esp"></span>
      ${c("link") ? `<button type="button" class="tgx-btn tgx-prim tgx-sm" data-tg="copiarmidias">Copiar ${c("link")} para o Telegram</button>` : ""}</div>
    <p class="tgx-mut tgx-xs">Clique numa mÃ­dia para trocar o arquivo, o link ou a legenda.${c("link") ? " As que estÃ£o sÃ³ com link funcionam, mas dependem do outro servidor: copie para o Telegram e elas ficam guardadas no seu bot." : ""}</p>
    <div class="tgx-md-grade">${lista.map((ix) => { const n = g.nos[ix], e = est(n), p = `grafo.nos.${ix}`;
      return `<details class="tgx-md tgx-md-${e}"><summary><span class="tgx-md-thumb">${miniatura(n.midia)}<em class="tgx-md-num">#${pos.get(n.id)}</em><em class="tgx-md-tipo">${ico(ICO[n.midia.tipo] || "image", 13)}</em></span>
          <span class="tgx-md-info"><b>${NOME[n.midia.tipo] || "MÃ­dia"}${n.midia.nome ? " Â· " + esc(n.midia.nome) : ""}</b><i class="tgx-md-st">${ESTADO[e]}</i></span></summary>
        <div class="tgx-md-corpo"><div class="tg-campos">${midiaCampos(`${p}.midia`, n.midia)}${area("Legenda (opcional)", `${p}.texto`, { max: 1024 })}</div>
          <div class="tgx-md-acoes">${e === "link" ? `<button type="button" class="tgx-btn tgx-out tgx-sm" data-tg="copiarum" data-ix="${ix}">Copiar sÃ³ esta para o Telegram</button>` : ""}<button type="button" class="tgx-btn tgx-out tgx-sm" data-tg="irbloco" data-ix="${ix}">Ver no canvas</button></div></div></details>`; }).join("") || '<p class="tgx-nada">Este fluxo nÃ£o tem mÃ­dias.</p>'}</div></div>`;
}

// ---------- grupos: copiar mÃ­dias entre os SEUS grupos (bot administrador dos dois) ----------
async function carregarGrupos(S, api, aviso, silencioso) {
  const b = tg.bots.find((x) => x.id === tg.gr.botId) || tg.bots[0]; if (!b) return desenhar(S, api, aviso);
  tg.gr.botId = b.id;
  try { const r = await api(`telegram/bots/${b.id}/grupos`); tg.gr.lista = r.grupos; tg.gr.codigo = r.codigo; } catch (e) { if (!silencioso) aviso(e.message, true); tg.gr.lista = []; }
  desenhar(S, api, aviso);
}
function telaGrupos() {
  if (!tg.bots.length) return '<section class="tg-vidro tg-bloco"><p class="tg-vazio">Conecte um bot primeiro (aba Meus bots).</p></section>';
  const g = tg.gr, opc = (sel) => g.lista.map((x) => `<option value="${esc(x.id)}" ${x.id === sel ? "selected" : ""}>${esc(x.nome)} Â· ID ${x.ultimoId}</option>`).join("");
  return `<div class="tg-grupos"><section class="tg-vidro tg-bloco tg-gr-como"><h3>Mover mÃ­dias entre os seus grupos</h3>
    <p class="tg-ajuda">Para grupos e canais que <b>vocÃª administra</b>. O bot copia as mensagens (fotos, vÃ­deos, Ã¡udios, Ã¡lbuns e textos) de um para o outro direto no Telegram, sem baixar nada. NÃ£o apaga nada na origem. Grupos com â€œrestringir salvamento de conteÃºdoâ€ sÃ£o recusados pelo Telegram, e isso nÃ£o Ã© contornado.</p>
    <label class="tg-f"><span>Bot</span><select id="tgGrBot">${tg.bots.map((b) => `<option value="${b.id}" ${b.id === g.botId ? "selected" : ""}>${esc(b.nome)} Â· @${esc(b.username)}</option>`).join("")}</select></label>
    <ol class="tg-passos"><li>Adicione o bot como <b>administrador</b> dos dois grupos (no de destino, com permissÃ£o de publicar).</li><li>Dentro de cada grupo, envie <code>/grupo ${esc(g.codigo || "CÃ“DIGO")}</code>.</li><li>Volte aqui, atualize a lista e escolha origem e destino.</li></ol>
    <div class="tg-linha"><button class="btn sm tg-btn-ic" data-tg="grupos">${ico("refresh", 14)} Atualizar lista</button></div></section>
    <section class="tg-vidro tg-bloco tg-gr-lista"><h3>Grupos vinculados <small>${g.lista.length}/10</small></h3>
      <div class="tg-lista">${g.lista.map((x) => `<div class="tg-linha-bot"><div class="tg-av">${ico("users", 20)}</div><div><b>${esc(x.nome)}</b><small>${esc(x.tipo)} Â· Ãºltima mensagem vista: ID ${x.ultimoId}</small></div><span class="tg-espaco"></span><button class="btn sm tg-perigo" data-tg="rmgrupo" data-chat="${esc(x.id)}">Remover</button></div>`).join("") || '<p class="tg-vazio">Nenhum grupo vinculado ainda.</p>'}</div></section>
    <form class="tg-vidro tg-bloco tg-gr-copiar" id="tgGrForm" onsubmit="return false"><h3>Copiar</h3><div class="tg-campos">
      <label class="tg-f"><span>De (origem)</span><select id="tgGrOrigem">${opc("")}</select></label><label class="tg-f"><span>Para (destino)</span><select id="tgGrDestino">${opc(g.lista[1]?.id || "")}</select></label>
      <label class="tg-f"><span>Ãšltimas mensagens</span><input id="tgGrQtd" type="number" min="1" max="20000" value="200"></label><label class="tg-f"><span>ou a partir do ID (opcional)</span><input id="tgGrDe" type="number" min="1" placeholder="ex.: 1"></label></div>
      <p class="tg-ajuda">O ID de uma mensagem aparece no link dela (t.me/c/â€¦/<b>45</b>). O bot sÃ³ enxerga a numeraÃ§Ã£o do grupo; mensagens apagadas sÃ£o ignoradas.</p>
      <div class="tg-add-linha"><button class="btn prim" data-tg="copiargrupo" ${g.ocupado || g.lista.length < 2 ? "disabled" : ""}>${g.ocupado ? "Copiandoâ€¦" : "Copiar para o grupo de destino"}</button></div><p class="tg-ajuda" id="tgGrMsg">${esc(g.msg)}</p></form></div>`;
}
async function copiarGrupos(S, api, aviso) {
  const g = tg.gr, origem = document.getElementById("tgGrOrigem").value, destino = document.getElementById("tgGrDestino").value;
  if (!origem || !destino || origem === destino) return aviso("Escolha dois grupos diferentes.", true);
  const corpo = { origem, destino, quantidade: Number(document.getElementById("tgGrQtd").value) || 200, de: Number(document.getElementById("tgGrDe").value) || 0 };
  if (!confirm("Copiar as mensagens do grupo de origem para o de destino? Nada Ã© apagado na origem.")) return;
  g.ocupado = true; desenhar(S, api, aviso);
  const msg = (t) => { g.msg = t; const el = document.getElementById("tgGrMsg"); if (el) el.textContent = t; };
  let total = 0;
  try {
    for (let i = 0; i < 400; i++) {
      const r = await api(`telegram/bots/${g.botId}/grupos/copiar`, { metodo: "POST", corpo }); total += r.copiadas; corpo.de = r.de; corpo.ate = r.ate; corpo.proximo = r.proximo;
      msg(`Copiandoâ€¦ ${total} mensagem(ns) copiada(s), ID ${r.proximo} de ${r.ate}.`);
      if (r.espera) { msg(`O Telegram pediu uma pausa de ${r.espera} s. Continuando em seguidaâ€¦`); await new Promise((ok) => setTimeout(ok, r.espera * 1000 + 500)); continue; }
      if (r.fim) break;
    }
    msg(`Pronto: ${total} mensagem(ns) copiada(s) para o grupo de destino.`); aviso(`${total} mensagem(ns) copiada(s).`);
  } catch (e) { msg(e.message); aviso(e.message, true); }
  g.ocupado = false; desenhar(S, api, aviso);
}
