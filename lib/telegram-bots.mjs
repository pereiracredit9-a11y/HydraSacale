import {validarCampanha,correspondeCampanha,etapaContato,resumoRemarketing,preservarHistorico} from './telegram-remarketing.mjs';
import {textosDoFluxo,precosDoFluxo,montarTraduzido,traduzirTextos,cotacao} from './telegram-traducao.mjs';
import {localeDe,emOutraMoeda,frase,IDIOMAS,configDaCobranca,moedasDoFluxo} from '../public/js/telegram-idiomas.mjs';
import {checkoutRevolut} from './revolut.mjs';
import {gatewaysTelegram,escolherGateway,escolherRevolut,CAMPOS_CLIENTE,campoCliente,validarCliente} from './telegram-payment-choice.mjs';
import {classificarEventoSavage} from './savagepay.mjs';
// Serviço dos bots de Telegram: cadastro, webhooks, funil, Pix (NxGate) e acesso ao grupo VIP.
import { randomUUID, randomBytes, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { cifrarSessaoMeta, decifrarSessaoMeta } from "./meta-session.mjs";
import { classificarEventoNxGate } from "./nxgate.mjs";
import { Telegram, ErroTelegram } from "./telegram-api.mjs";
import { baixarPublico } from "./baixar-publico.mjs";
import {resolverMidiasBot} from './telegram-media.mjs';
import { MotorGrafo } from "./telegram-grafo.mjs";
import { Motor, normalizarFluxo, normalizarConfig, compilar, modeloConfig, configVazia, temCobranca, problemas } from "./telegram-motor.mjs";
import { TelegramStore } from "./telegram-store.mjs";
import { janela, agregarDados, nomePlano } from "./telegram-dados.mjs";
import { resumoStarts, audiencias, elegivel, FILTROS, LIM_FOLLOWUP, idCampanha, montarTexto } from "./telegram-starts.mjs";

const falha = (m, status = 400) => Object.assign(new Error(m), { status });
const igual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const uuid = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s || "");
const TOKEN = /^\d{6,12}:[A-Za-z0-9_-]{30,50}$/;
export const MAX_BOTS = 5;
export const MAX_FLUXOS = 20;
// Troca file_id (válido só para o bot de origem) pelo link de origem da mídia.
// O que sai daqui vai para outra pessoa: ficam fora o gateway de pagamento, o destino privado da entrega, o suporte e os file_id.
const PRIVADOS = ["integracaoId", "suporte"];
export function paraExportar(v) {
  if (Array.isArray(v)) return v.map(paraExportar);
  if (v && typeof v === "object") {
    const o = {}; for (const [k, x] of Object.entries(v)) if (!PRIVADOS.includes(k)) o[k] = paraExportar(x);
    if (o.entregavel) for (const k of ["link", "site", "usuario"]) delete o.entregavel[k];
    if ("fileId" in o && "tipo" in o && "url" in o) { o.url = o.url || o.origem || ""; o.fileId = ""; o.origem = ""; delete o.fileIds; }
    return o;
  }
  return v;
}
function contarMidiasSemLink(v, n = 0) {
  if (Array.isArray(v)) return v.reduce((s, x) => contarMidiasSemLink(x, s), n);
  if (v && typeof v === "object") { if ("fileId" in v && "tipo" in v && "url" in v && !v.url && !v.fileId && v.tipo) n += 0; if ("fileId" in v && "url" in v && !v.url && v.nome !== undefined) n++; return Object.values(v).reduce((s, x) => contarMidiasSemLink(x, s), n); }
  return n;
}
// Cobranças da Revolut guardam a moeda junto do número do pedido; as somas em reais ignoram essas.
const moedaDoPedido = (p) => /^rvl:([A-Z]{3}):/.exec(p.transaction_id || "")?.[1] || "BRL";
const somaReais = (pagos) => pagos.reduce((s, p) => s + (moedaDoPedido(p) === "BRL" ? p.centavos : 0), 0);
const vipAtivo = (l) => !!l.estado?.vipLink && !l.estado?.vipRevogado;

export class TelegramBots {
  constructor(manager, pagamentos, { store = new TelegramStore(manager), makeApi = (t) => new Telegram(t), agora = () => new Date(), dormir,baixar=baixarPublico,traduzir=traduzirTextos,cotar=cotacao } = {}) {
    this.m = manager; this.pg = pagamentos; this.store = store; this.makeApi = makeApi; this.agora = agora; this.dormir = dormir; this.baixar=baixar; this.traduzir=traduzir; this.cotar=cotar; this.travas = new Map(); this.apis = new WeakMap(); this.cfgs = new WeakMap();
  }
  // Funil que vale para este bot: o do fluxo vinculado (se houver) ou o antigo, guardado no próprio bot.
  cfgDe(row) { return resolverMidiasBot(this.cfgs.get(row) ?? row.fluxo,row.id); }
  async carregarFluxo(row) {
    const f = row.fluxo_id ? await this.store.fluxo(row.fluxo_id) : null;
    this.cfgs.set(row, f && f.usuario_id === row.usuario_id ? f.config : row.fluxo);
    return row;
  }
  async segredoCifra() { return "telegram-v1/" + await this.m.segredo(); }
  async token(row) {
    const d = decifrarSessaoMeta(row.token_ciphertext, await this.segredoCifra());
    if (!d || d.owner !== row.usuario_id || d.id !== row.id) throw falha("Não foi possível abrir o token deste bot. Cadastre-o de novo.", 503);
    return d.token;
  }
  async api(row) { return this.makeApi(await this.token(row)); }
  publico(row, resumo = null) {
    const fluxo = normalizarFluxo(this.cfgDe(row));
    return { id: row.id, nome: row.nome, username: row.username, link: row.username ? "https://t.me/" + row.username : "", ativo: !!row.ativo, codigoAdmin: row.codigo_admin, adminVinculado: !!row.admin_chat_id, vipVinculado: !!row.vip_chat_id, fluxoId: row.fluxo_id || null, fluxo, problemas: row.fluxo_id || fluxo.etapas.length ? problemas(fluxo, row) : ["Escolha um fluxo para este bot."], ...(resumo ? { resumo } : {}) };
  }
  async dono(owner, id) { const b = uuid(id) ? await this.store.bot(id) : null; if (!b || b.usuario_id !== owner) throw falha("Bot não encontrado nesta conta.", 404); return this.carregarFluxo(b); }
  urlWebhook(origin, row) { return origin.replace(/\/$/, "") + "/api/webhooks/telegram/" + row.id + "/" + row.segredo; }
  urlPix(origin, row) { return origin.replace(/\/$/, "") + "/api/webhooks/telegram/pix/" + row.id + "/" + row.segredo; }
  codigo() { return randomBytes(5).toString("hex").toUpperCase(); }

  // ---------- painel ----------
  async listar(owner) {
    const [bots, pedidos] = await Promise.all([this.store.bots(owner), this.store.pedidosDoUsuario(owner)]);
    let fluxos = []; try { fluxos = await this.store.fluxos(owner); } catch (e) { if (bots.some((b) => b.fluxo_id)) throw e; this.semFluxos = e.message; }
    const porId = new Map(fluxos.map((f) => [f.id, f])), saida = [], leadsPor = new Map();
    for (const b of bots) {
      await this.carregarFluxo(b); const ls = await this.store.todosLeadsDoBot(b.id); leadsPor.set(b.id, ls);
      const pagos = pedidos.filter((p) => p.bot_id === b.id && p.status === "paid");
      saida.push(this.publico(b, { leads: ls.length, vendas: pagos.length, receitaCentavos: somaReais(pagos) }));
    }
    return {
      bots: saida,
      gateways:gatewaysTelegram(await this.pg.store.integracoes(owner)),
      fluxos: fluxos.map((f) => {
        const ids = bots.filter((b) => b.fluxo_id === f.id).map((b) => b.id), pagos = pedidos.filter((p) => ids.includes(p.bot_id) && p.status === "paid");
        const ls = ids.flatMap((id) => leadsPor.get(id) || []);
        return { id: f.id, nome: f.nome, config: normalizarConfig(f.config), botIds: ids, atualizadoEm: f.atualizado_em, resumo: { leads: ls.length, vips: ls.filter(vipAtivo).length, vendas: pagos.length, receitaCentavos: somaReais(pagos) } };
      }),
      avisoFluxos: porId.size || !this.semFluxos ? "" : this.semFluxos,
    };
  }

  // ---------- fluxos ----------
  async fluxoDono(owner, id) { const f = uuid(id) ? await this.store.fluxo(id) : null; if (!f || f.usuario_id !== owner) throw falha("Fluxo não encontrado nesta conta.", 404); return f; }
  // Gera um código (HYDRA-XXXXXXXXXX) com uma cópia do fluxo. O file_id do Telegram só vale para o bot que enviou o arquivo,
  // então ele não vai junto: vai o link de origem (se houver) para quem importar copiar de novo.
  async exportarFluxo(owner, id) {
    const f = await this.fluxoDono(owner, id), config = paraExportar(normalizarConfig(f.config));
    const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", b = randomBytes(10);
    const codigo = "HYDRA-" + Array.from(b, (x) => alfabeto[x % alfabeto.length]).join("");
    await this.store.salvarCodigo({ codigo, usuario_id: owner, nome: f.nome, config, usos: 0, criado_em: new Date().toISOString() });
    return { codigo, nome: f.nome, config, midiasSemLink: contarMidiasSemLink(config) };
  }
  async importarCodigo(owner, codigo, nome) {
    const c = String(codigo || "").trim().toUpperCase();
    if (!/^(HYDRA|FOX)-[A-HJ-NP-Z2-9]{10}$/.test(c)) throw falha("Código inválido. Ele tem o formato HYDRA- e 10 letras e números."); // FOX- = códigos antigos
    const row = await this.store.codigo(c); if (!row) throw falha("Código não encontrado. Peça um novo a quem exportou o fluxo.", 404);
    const r = await this.criarFluxo(owner, { nome: nome || row.nome, config: row.config });
    row.usos = (row.usos || 0) + 1; await this.store.salvarCodigo(row);
    return { ...r, midiasSemLink: contarMidiasSemLink(row.config) };
  }
  // ---------- tradução ----------
  async precosParaTraduzir(owner, id, moeda) {
    const f = await this.fluxoDono(owner, id), precos = precosDoFluxo(normalizarConfig(f.config)), taxa = moeda ? await this.cotar(moeda) : null;
    return { precos: precos.map((p) => ({ ...p, sugestao: taxa ? Math.max(100, Math.round(p.centavos * taxa / 10) * 10) : null })), revolut: (await this.pg.store.integracoes(owner)).some((r) => r.ativa && r.provedor === "revolut") };
  }
  // O fluxo original não muda: nasce uma cópia no idioma e na moeda escolhidos.
  async traduzirFluxo(owner, id, { idioma, moeda, precos }) {
    const f = await this.fluxoDono(owner, id), base = normalizarConfig(f.config);
    if (base.idioma) throw falha("Traduza a partir do fluxo original em português.", 409);
    if ((await this.store.fluxos(owner)).length >= MAX_FLUXOS) throw falha(`Limite de ${MAX_FLUXOS} fluxos por conta.`, 409);
    const gateway = escolherRevolut(await this.pg.store.integracoes(owner));
    const opcoes = { idioma, moeda, precos, integracaoId: gateway.id };
    montarTraduzido(base, { ...opcoes, traducoes: new Map() }); // confere idioma, moeda e preços antes de gastar com a IA
    const traducoes = await this.traduzir(textosDoFluxo(base), idioma, { moeda, precos: precosDoFluxo(base).map((p) => ({ de: p.centavos, para: precos[p.chave] })) });
    const sufixo = " (" + idioma.toUpperCase() + ")";
    return this.criarFluxo(owner, { nome: f.nome.slice(0, 40 - sufixo.length) + sufixo, config: montarTraduzido(base, { ...opcoes, traducoes }) });
  }

  // ---------- biblioteca da plataforma ----------
  // Quem pode publicar: e-mails em ESTUDIO_ADMIN_EMAILS (separados por vírgula).
  ehAdmin(email) { const l = String(process.env.ESTUDIO_ADMIN_EMAILS || "").toLowerCase().split(/[\s,;]+/).filter(Boolean); return !!email && l.includes(String(email).toLowerCase()); }
  async biblioteca() {
    return (await this.store.biblioteca()).map((r) => ({ id: r.id, nome: r.nome, descricao: r.descricao || "", roteiro: r.config?.versao === 3, blocos: r.config?.grafo?.nos?.length ?? null, usos: r.usos || 0, publicadoEm: r.publicado_em }));
  }
  async publicar(owner, email, { fluxoId, nome, descricao }) {
    if (!this.ehAdmin(email)) throw falha("Só administradores da plataforma publicam na biblioteca.", 403);
    const f = await this.fluxoDono(owner, fluxoId), config = paraExportar(normalizarConfig(f.config));
    const row = { id: randomUUID(), nome: String(nome || f.nome).trim().slice(0, 60) || f.nome, descricao: String(descricao || "").trim().slice(0, 300), config, autor_id: owner, usos: 0, publicado_em: new Date().toISOString() };
    await this.store.salvarBib(row); return { ok: true, id: row.id, midiasSemLink: contarMidiasSemLink(config) };
  }
  async usarBiblioteca(owner, id, nome) {
    const row = uuid(id) ? await this.store.bibItem(id) : null; if (!row) throw falha("Esse fluxo não está mais na biblioteca.", 404);
    const r = await this.criarFluxo(owner, { nome: nome || row.nome, config: row.config });
    row.usos = (row.usos || 0) + 1; await this.store.salvarBib(row);
    return { ...r, midiasSemLink: contarMidiasSemLink(row.config) };
  }
  async despublicar(email, id) {
    if (!this.ehAdmin(email)) throw falha("Só administradores da plataforma removem da biblioteca.", 403);
    if (!uuid(id)) throw falha("Fluxo não encontrado.", 404); await this.store.removerBib(id); return { ok: true, id };
  }
  async criarFluxo(owner, { nome, modelo, config }) {
    if ((await this.store.fluxos(owner)).length >= MAX_FLUXOS) throw falha(`Limite de ${MAX_FLUXOS} fluxos por conta.`, 409);
    const agora = new Date().toISOString(), row = { id: randomUUID(), usuario_id: owner, nome: String(nome || "Meu fluxo").trim().slice(0, 40) || "Meu fluxo", config: config && typeof config === "object" ? normalizarConfig(config) : modelo === "foxpriv" ? normalizarConfig(JSON.parse(await readFile(new URL("./modelos/foxpriv.json", import.meta.url), "utf8"))) : modelo ? modeloConfig() : configVazia(), criado_em: agora, atualizado_em: agora };
    await this.validarRecebimentos(owner,row.config);
    await this.store.salvarFluxo(row);
    return { fluxo: { id: row.id, nome: row.nome, config: row.config, botIds: [], atualizadoEm: agora, resumo: { leads: 0, vips: 0, vendas: 0, receitaCentavos: 0 } } };
  }
  async salvarFluxo(owner, id, { nome, config }) {
    const f = await this.fluxoDono(owner, id);
    if (nome !== undefined) f.nome = String(nome).trim().slice(0, 40) || f.nome;
    if (config !== undefined) { const cfg=normalizarConfig(config);await this.validarRecebimentos(owner,cfg);f.config=cfg; }
    f.atualizado_em = new Date().toISOString();
    await this.store.salvarFluxo(f);
    const bots = (await this.store.bots(owner)).filter((b) => b.fluxo_id === id);
    return { fluxo: { id: f.id, nome: f.nome, config: normalizarConfig(f.config) }, problemas: Object.fromEntries(bots.map((b) => [b.id, problemas(normalizarFluxo(f.config), b)])) };
  }
  async removerFluxo(owner, id) {
    const f = await this.fluxoDono(owner, id);
    for (const b of (await this.store.bots(owner)).filter((x) => x.fluxo_id === id)) { b.fluxo_id = null; b.fluxo = normalizarFluxo(f.config); b.ativo = false; await this.store.salvarBot(b); } // o bot guarda uma cópia, mas desliga
    await this.store.removerFluxo(id); return { ok: true, id };
  }
  // Painel de dados + financeiro de todos os bots do dono (GET /api/telegram/dados). Regras em lib/telegram-dados.mjs.
  async dados(owner, periodo) {
    const agora = +this.agora(), j = janela(periodo, agora), bots = await this.store.bots(owner);
    const [leads, pedidos] = await Promise.all([this.store.leadsParaDados(owner, j.desde), this.store.pedidosParaDados(owner, j.desde)]);
    const comps = new Map();
    for (const b of bots) { try { await this.carregarFluxo(b); comps.set(b.id, compilar(this.cfgDe(b))); } catch { comps.set(b.id, null); } }
    return agregarDados({ ...j, owner, agora, bots, leads: leads.linhas, pedidos: pedidos.linhas, incompleto: !leads.completo || !pedidos.completo, planoDe: (p) => nomePlano(p, comps.get(p.bot_id)) });
  }
  // Conversões, botões, ranking de compradores e pagamentos de um fluxo (somando todos os bots ligados a ele).
  async analise(owner, id) {
    const f = await this.fluxoDono(owner, id), bots = (await this.store.bots(owner)).filter((b) => b.fluxo_id === id), comp = compilar(f.config);
    const [leadsPor, pedidosPor] = await Promise.all([Promise.all(bots.map((b) => this.store.todosLeadsDoBot(b.id))), Promise.all(bots.map((b) => this.store.pedidosDoBot(b.id, 500)))]);
    const leads = leadsPor.flat(), pedidos = pedidosPor.flat().sort((a, b) => String(b.criado_em).localeCompare(String(a.criado_em))), pagos = pedidos.filter((p) => p.status === "paid");
    const porLead = new Map(leads.map((l) => [l.id, l])), compradores = new Map();
    const configsCampanha=new Map();for(const cid of new Set(leads.map(l=>l.estado?.rmkFluxoId).filter(Boolean))){const cf=await this.store.fluxo(cid);if(cf?.usuario_id===owner)configsCampanha.set(cid,normalizarFluxo(cf.config));}
    const compLead=l=>configsCampanha.get(l.estado?.rmkFluxoId)||comp;
    for (const p of pagos) { const c = compradores.get(p.lead_id) || { total: 0, compras: 0 }; if (moedaDoPedido(p) === "BRL") c.total += p.centavos; c.compras++; compradores.set(p.lead_id, c); }
    const nomes = {}; for (const e of comp.etapas) { for (const it of e.itens || []) nomes["o:" + it.id] = `${it.tipo === "pack" ? "Pack" : "Plano"}: ${it.nome}`; if (e.tipo === "botoes") nomes["c:" + e.id] = "Botão do funil"; }
    Object.assign(nomes, { "bump:sim": "Order bump: aceitou", "bump:nao": "Order bump: recusou", "up:sim": "Upsell: aceitou", "up:nao": "Upsell: recusou", "down:sim": "Downsell: aceitou", "down:nao": "Downsell: recusou" });
    const cliques = {}; for (const l of leads) for (const [k, n] of Object.entries(l.estado?.cliq || {})) cliques[k] = (cliques[k] || 0) + n;
    const idxOferta = comp.etapas.findIndex((e) => e.tipo === "ofertas"), dePix = new Set(pedidos.map((p) => p.lead_id)), dePagos = new Set(pagos.map((p) => p.lead_id));
    const escolheram = leads.filter((l) => Object.keys(l.estado?.cliq || {}).some((k) => k.startsWith("o:")) || dePix.has(l.id)).length;
    const grafo = !!comp.grafo;
    const agora = +this.agora(), voltaram = leads.filter((l) => l.estado?.rmk?.voltou).length, campanhas = new Map();
    for (const l of leads) for (const [c, v] of Object.entries(l.estado?.rmk || {})) if (typeof v === "string" && c !== "voltouEm" && /^\d{4}-/.test(v)) campanhas.set(c, (campanhas.get(c) || 0) + 1);
    return {
      starts: resumoStarts(leads, dePagos, agora),
      remarketing:{etapas:resumoRemarketing(leads,compLead)},
      followup: { filtros: FILTROS, audiencias: audiencias(leads, { pagantes: dePagos, comPix: dePix, agora }), voltaram, campanhas: [...campanhas.entries()].map(([id, enviados]) => ({ id, enviados })).slice(-10), botsAtivos: bots.filter((b) => b.ativo).length },
      resumo: { leads: leads.length, vips: leads.filter(vipAtivo).length, vendas: pagos.length, receitaCentavos: somaReais(pagos), aguardando: leads.filter((l) => l.estado?.status === "pix").length },
      conversoes: grafo ? [{ nome: "Iniciaram o bot", total: leads.length }, { nome: "Responderam ao bot", total: leads.filter((l) => l.estado?.respondeu).length }, { nome: "Geraram o Pix", total: dePix.size }, { nome: "Pagaram", total: dePagos.size }] : [
        { nome: "Iniciaram o bot", total: leads.length },
        ...(idxOferta >= 0 ? [{ nome: "Viram as ofertas", total: leads.filter((l) => (l.estado?.max ?? 0) >= idxOferta).length }] : []),
        { nome: "Escolheram uma opção", total: escolheram }, { nome: "Geraram o Pix", total: dePix.size }, { nome: "Pagaram", total: dePagos.size },
      ],
      botoes: Object.entries(cliques).map(([k, n]) => ({ chave: k, nome: nomes[k] || (k.startsWith("b:") ? "Botão: " + k.slice(2) : k), cliques: n })).sort((a, b) => b.cliques - a.cliques),
      ranking: [...compradores.entries()].sort((a, b) => b[1].total - a[1].total).slice(0, 10).map(([lid, c]) => { const l = porLead.get(lid); return { nome: l?.nome || "—", username: l?.username || "", totalCentavos: c.total, compras: c.compras, vipExpiraEm: l?.estado?.vipExpiraEm || null, ativo: l ? vipAtivo(l) : false }; }),
      pagamentos: pedidos.slice(0, 60).map((p) => { const l = porLead.get(p.lead_id); return { id: p.id, nome: l?.nome || "—", username: l?.username || "", centavos: p.centavos, moeda: moedaDoPedido(p), status: p.status, criadoEm: p.criado_em, pagoEm: p.pago_em, renovacao: p.etapa === -1 }; }),
      leads: leads.sort((a, b) => String(b.atualizado_em).localeCompare(String(a.atualizado_em))).map((l) => ({ id: l.id, botId:l.bot_id,botNome:bots.find(b=>b.id===l.bot_id)?.nome||'',etapaDetalhe:etapaContato(l,compLead(l)),iniciadoEm:l.criado_em,comprou:dePagos.has(l.id)||!!l.estado?.pago?.length,comPix:dePix.has(l.id)||!!l.estado?.pedidoId||l.estado?.status==='pix',starts:l.estado?.starts||1,fluxoCampanhaId:l.estado?.rmkFluxoId||null,nome: l.nome, username: l.username, status: l.estado?.status || "novo", etapa: (l.estado?.i ?? 0) + 1, erro: l.estado?.erro || "", vipExpiraEm: l.estado?.vipExpiraEm || null, atualizadoEm: l.atualizado_em })),
    };
  }

  // Follow-up em massa para quem iniciou o bot. Cada chamada envia um lote (até 20) e devolve quantos faltam; a tela repete
  // até zerar. Cada pessoa recebe a mesma campanha uma única vez (marca em estado.rmk), mesmo se a tela fechar no meio.
  async enviarFollowup(owner, fluxoId, b = {},origin="") {
    const op=validarCampanha(b);const alvo=op.modo==='fluxo'?await this.fluxoDono(owner,op.destinoFluxoId):null;
    await this.fluxoDono(owner, fluxoId);
    const filtro = Object.hasOwn(FILTROS, b.filtro) ? b.filtro : "", campanha = idCampanha(b.campanha), texto = String(b.texto || "").trim().slice(0, LIM_FOLLOWUP.texto);
    const botao = String(b.botao || "").trim().slice(0, LIM_FOLLOWUP.botao), minHoras = Math.min(LIM_FOLLOWUP.minHorasMax, Math.max(0, Number(b.minHoras) || 0));
    if (!filtro) throw falha("Escolha para quem enviar."); if (!campanha) throw falha("Campanha inválida. Atualize a página e tente de novo."); if (!texto&&op.modo!=='fluxo') throw falha("Escreva a mensagem do follow-up.");
    const bots = (await this.store.bots(owner)).filter((x) => x.fluxo_id === fluxoId && x.ativo);
    if (!bots.length) throw falha("Ligue ao menos um bot ativo neste fluxo para enviar.", 409);
    const agora = +this.agora(), pedidosPor = await Promise.all(bots.map((x) => this.store.pedidosDoBot(x.id, 500))), pedidos = pedidosPor.flat();
    const pagantes = new Set(pedidos.filter((p) => p.status === "paid").map((p) => p.lead_id)), comPix = new Set(pedidos.map((p) => p.lead_id));
    const lote = Math.min(LIM_FOLLOWUP.lote, Math.max(1, Math.floor(Number(b.lote)) || LIM_FOLLOWUP.lote)), ctx = { pagantes, comPix, minHoras, campanha, agora };
    let enviados = 0, bloqueados = 0, falhas = 0, restantes = 0, espera = 0,pulados=0;
    for (const row of bots) {
      const leads = (await this.store.todosLeadsDoBot(row.id)).filter((l) => correspondeCampanha(l, filtro, ctx,op));
      if (!leads.length) continue;
      await this.preparar(row); const api = this.apiSync(row);
      if(alvo){const p=problemas(normalizarFluxo(resolverMidiasBot(alvo.config,row.id)),row);if(p.length)throw falha("O fluxo da campanha precisa de revisão: "+p.join(" "),422);await this.validarRecebimentos(owner,alvo.config);}
      for (const lead of leads) {
        if (espera || enviados + bloqueados + falhas + pulados >= lote) { restantes++; continue; }
        const marcar = async (v) => { const atual = await this.store.leadId(lead.id) || lead; atual.estado = { ...atual.estado, rmk: { ...(atual.estado?.rmk || {}), [campanha]: v } }; await this.salvarLead(atual); return atual; };
        try {
          await this.comTrava(row.id+':'+lead.chat_id,async()=>{
            const atual=await this.store.leadId(lead.id)||lead;if(!correspondeCampanha(atual,filtro,ctx,op))return;
            if(op.modo==='fluxo'){
              if(atual.estado?.pedidoId||Object.keys(atual.estado?.pend||{}).length){await marcar('pix-preservado');pulados++;return;}
              const historico=preservarHistorico(atual.estado||{}),m=this.motor(row,origin,resolverMidiasBot(alvo.config,row.id));
              await m.iniciar(atual,{preservar:{...historico,rmkFluxoId:alvo.id,rmk:{...(historico.rmk||{}),[campanha]:new Date(agora).toISOString()}}});await this.salvarLead(atual);
              if(atual.estado.erro)throw Error(atual.estado.erro);
            }else{const opts=botao?{reply_markup:{inline_keyboard:[[{text:botao,callback_data:'s:r'}]]}}:{};
              if(op.modo==='banner')await api.enviarMidia(atual.chat_id,'foto',op.banner,montarTexto(texto,atual),opts);
              else await api.enviarTexto(atual.chat_id,montarTexto(texto,atual),opts);
              await marcar(new Date(agora).toISOString());}
            enviados++;
          });
        } catch (e) {
          if (e instanceof ErroTelegram && e.espera) { espera = e.espera; restantes++; continue; } // limite do Telegram: a tela espera e retoma
          if (e instanceof ErroTelegram && (e.codigo === 403 || /blocked|deactivated|chat not found/i.test(String(e.descricao || e.message)))) { const a = await marcar("bloqueado"); a.estado.status = "bloqueado"; await this.salvarLead(a); bloqueados++; }
          else { falhas++; await marcar("falhou").catch(() => {}); }
        }
      }
    }
    return { enviados, bloqueados, falhas, pulados,restantes, espera, concluido: restantes === 0 && !espera };
  }

  // Reconhece o token antes de conectar: devolve só nome e @ do bot (não grava nada).
  async verificar(owner, { token }) {
    token = String(token || "").trim();
    if (!TOKEN.test(token)) throw falha("O token parece inválido. Copie o token inteiro enviado pelo @BotFather.");
    const eu = await this.makeApi(token).getMe();
    return { nome: String(eu.first_name || ""), username: String(eu.username || "") };
  }

  async criar(owner, { token, nome }, origin) {
    token = String(token || "").trim();
    if (!TOKEN.test(token)) throw falha("O token parece inválido. Copie o token inteiro enviado pelo @BotFather (formato 123456:ABC...).");
    if ((await this.store.bots(owner)).length >= MAX_BOTS) throw falha(`Limite de ${MAX_BOTS} bots por conta.`, 409);
    const api = this.makeApi(token), eu = await api.getMe();
    const id = randomUUID(), segredo = randomBytes(24).toString("base64url"), agora = new Date().toISOString();
    const row = { id, usuario_id: owner, nome: String(nome || eu.first_name || "Meu bot").trim().slice(0, 80), username: String(eu.username || ""), token_ciphertext: cifrarSessaoMeta({ owner, id, token }, await this.segredoCifra()), segredo, codigo_admin: this.codigo(), admin_chat_id: null, vip_chat_id: null, ativo: false, fluxo: normalizarFluxo({ etapas: [] }), criado_em: agora, atualizado_em: agora };
    await api.setWebhook(this.urlWebhook(origin, row), segredo);
    await this.store.salvarBot(row);
    return { bot: this.publico(row) };
  }

  async salvar(owner, id, b, origin) {
    const row = await this.dono(owner, id);
    if (b.nome !== undefined) row.nome = String(b.nome).trim().slice(0, 80) || row.nome;
    if (b.fluxo !== undefined) { row.fluxo = normalizarFluxo(b.fluxo); this.cfgs.set(row, row.fluxo); }
    if (b.fluxoId !== undefined) { // liga o bot a um fluxo (ou desliga com null)
      if (b.fluxoId === null) row.fluxo_id = null; else { await this.fluxoDono(owner, b.fluxoId); row.fluxo_id = b.fluxoId; }
      await this.carregarFluxo(row);
    }
    if (b.ativo !== undefined) {
      const ligar = b.ativo === true, flx = normalizarFluxo(this.cfgDe(row)), p = problemas(flx, row);
      if (ligar && !row.fluxo_id && !flx.etapas.length) throw falha("Escolha um fluxo para este bot antes de ativar.", 422);
      if (ligar && p.length) throw falha("Resolva antes de ativar: " + p.join(" "), 422);
      if (ligar && temCobranca(flx)) { const gid = normalizarConfig(this.cfgDe(row)).pagamento?.integracaoId; for (const m of moedasDoFluxo(flx)) { const cfgM = configDaCobranca(flx, { moeda: m }); if (!(await this.integracaoPix(owner, emOutraMoeda(cfgM) === emOutraMoeda(flx) ? gid : '', cfgM))) throw falha(emOutraMoeda(cfgM)?"Conecte e ative a Revolut em Recebimentos para cobrar em outra moeda.":"Escolha um gateway conectado para cobrar por Pix.", 409); } }
      row.ativo = ligar;
      if (origin) await (await this.api(row)).setWebhook(this.urlWebhook(origin, row), row.segredo); // garante o webhook certo ao ativar
    }
    row.atualizado_em = new Date().toISOString();
    await this.store.salvarBot(row);
    return { bot: this.publico(row) };
  }

  async novoCodigo(owner, id) { const row = await this.dono(owner, id); row.codigo_admin = this.codigo(); row.admin_chat_id = null; await this.store.salvarBot(row); return { bot: this.publico(row) }; }
  async foto(owner, id) {
    const row = await this.dono(owner, id), cache = (this.cacheFotos ||= new Map()), salva = cache.get(id);
    if (salva && Date.now() - salva.em < 30 * 60000) return { foto: salva.foto };
    const api = await this.api(row), me = await api.getMe(), foto = await api.fotoPerfil(me.id);
    cache.set(id, { em: Date.now(), foto });
    return { foto };
  }
  async identidade(owner,id,{nome,foto,sincronizar=false}={}){
    const row=await this.dono(owner,id),api=await this.api(row),resultados=[];
    let bytes;
    if(foto){if(typeof foto!=='string'||foto.length>90000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(foto))throw falha('Use uma foto JPEG de perfil válida.',400);bytes=Buffer.from(foto.split(',')[1],'base64');if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw falha('A foto não é um arquivo JPEG.',400);}
    const novoNome=nome===undefined?'':String(nome).trim();if(nome!==undefined&&(!novoNome||novoNome.length>64))throw falha('Use um nome de 1 a 64 caracteres.',400);
    if(novoNome){await api.setMyName(novoNome);row.nome=novoNome;await this.store.salvarBot(row);resultados.push('Nome atualizado no Telegram.');}
    if(bytes){try{await api.setMyProfilePhoto(bytes);this.cacheFotos?.delete(id);resultados.push('Foto atualizada no Telegram.');}catch(e){resultados.push('Foto não atualizada: '+e.message);return {ok:false,bot:this.publico(row),resultados};}}
    if(sincronizar){const me=await api.getMe();row.username=me.username||row.username;row.nome=me.first_name||row.nome;await this.store.salvarBot(row);resultados.push('Nome e @ sincronizados com o Telegram.');}
    return {ok:true,bot:this.publico(row),resultados};
  }

  async remover(owner, id) {
    const row = await this.dono(owner, id);
    try { await (await this.api(row)).deleteWebhook(); } catch { /* token já revogado: segue a exclusão */ }
    await this.store.removerBot(id); return { ok: true, id };
  }

  async leads(owner, id) {
    const row = await this.dono(owner, id), [leads, pedidos] = await Promise.all([this.store.leadsDoBot(id), this.store.pedidosDoBot(id)]);
    const pagos = pedidos.filter((p) => p.status === "paid");
    return {
      resumo: { leads: leads.length, pagos: pagos.length, receitaCentavos: somaReais(pagos), aguardando: leads.filter((l) => l.estado?.status === "pix").length },
      leads: leads.map((l) => ({ id: l.id, nome: l.nome, username: l.username, status: l.estado?.status || "novo", etapa: (l.estado?.i ?? 0) + 1, erro: l.estado?.erro || "", vipExpiraEm: l.estado?.vipExpiraEm || null, criadoEm: l.criado_em, atualizadoEm: l.atualizado_em })),
    };
  }

  async conversas(owner, botId) {
    const bots = botId ? [await this.dono(owner, botId)] : await this.store.bots(owner);
    const grupos = await Promise.all(bots.map(async (b) => (await this.store.leadsDoBot(b.id, 200)).map((l) => ({ id: l.id, botId: b.id, bot: b.nome, nome: l.nome || l.username || l.chat_id, username: l.username, atualizadoEm: l.atualizado_em, status: l.estado?.status || 'novo', fetiche: l.estado?.fetiche || null }))));
    return { conversas: grupos.flat().sort((a, b) => String(b.atualizadoEm).localeCompare(String(a.atualizadoEm))).slice(0, 300) };
  }
  async conversa(owner, botId, leadId) {
    const row = await this.dono(owner, botId), lead = uuid(leadId) ? await this.store.leadId(leadId) : null;
    if (!lead || lead.bot_id !== row.id || lead.usuario_id !== owner) throw falha('Conversa não encontrada nesta conta.', 404);
    return { contato: { id: lead.id, nome: lead.nome || lead.username || lead.chat_id, username: lead.username, status: lead.estado?.status || 'novo', fetiche: lead.estado?.fetiche || null }, mensagens: await this.store.mensagensDoChat(row.id, lead.chat_id, 150) };
  }
  async enviarConversa(owner, botId, leadId, texto) {
    const row = await this.dono(owner, botId), lead = uuid(leadId) ? await this.store.leadId(leadId) : null;
    if (!lead || lead.bot_id !== row.id || lead.usuario_id !== owner) throw falha('Conversa não encontrada nesta conta.', 404);
    texto = String(texto || '').trim(); if (!texto || texto.length > 4096) throw falha('Escreva uma mensagem com até 4096 caracteres.');
    await this.preparar(row);
    await this.comTrava(row.id + ':' + lead.chat_id, () => this.apiSync(row).enviarTexto(lead.chat_id, texto));
    return this.conversa(owner, botId, leadId);
  }

  // Sobe um arquivo pelo bot (enviado ao chat do dono) só para obter o file_id reutilizável no funil.
  async subirMidia(owner, id, { tipo, nome, mime, bytes }) {
    const row = await this.dono(owner, id);
    if (!row.admin_chat_id) throw falha("Antes, vincule o seu Telegram: abra o bot e envie /admin CÓDIGO.", 409);
    const r = await (await this.api(row)).subirMidia(row.admin_chat_id, ["foto", "video", "audio", "voz", "documento"].includes(tipo) ? tipo : "documento", bytes, nome, mime);
    return { fileId: r.fileId };
  }

  // Copia uma mídia de um link https público para o Telegram (fica independente do serviço de origem). Um arquivo por chamada.
  async copiarMidia(owner, id, { url, tipo, nome }) {
    const row = await this.dono(owner, id);
    if (!row.admin_chat_id) throw falha("Antes, vincule o seu Telegram: abra o bot e envie /admin CÓDIGO.", 409);
    const { bytes, mime } = await this.baixar(url,{tempoMs:20000}), t = ["foto", "video", "audio", "voz", "documento"].includes(tipo) ? tipo : "documento";
    const r = await (await this.api(row)).subirMidia(row.admin_chat_id, t, bytes, String(nome || "arquivo").slice(0, 120), mime);
    if(!/^[\w-]{1,300}$/.test(r?.fileId||''))throw falha('O Telegram não confirmou o arquivo. O link original foi mantido.',502);
    return { fileId: r.fileId, bytes: bytes.length };
  }

  async testar(owner, id, origin) {
    const row = await this.dono(owner, id);
    if (!row.admin_chat_id) throw falha("Antes, vincule o seu Telegram: abra o bot e envie /admin CÓDIGO.", 409);
    const p = problemas(normalizarFluxo(this.cfgDe(row)), row); if (p.length) throw falha(p.join(" "), 422);
    await this.comTrava(row.id + ":" + row.admin_chat_id, () => this.comecar(row, { chat: row.admin_chat_id, nome: "Teste", username: "" }, origin));
    return { ok: true };
  }

  // ---------- Pix (NxGate já conectada em Integrações) ----------
  async integracaoPix(owner,id='',config=null) {try{return (emOutraMoeda(config)?escolherRevolut:escolherGateway)(await this.pg.store.integracoes(owner),id);}catch{return null;}}
  async validarRecebimentos(owner,cfg){if(emOutraMoeda(cfg)){if(cfg.pagamento?.integracaoId)escolherRevolut(await this.pg.store.integracoes(owner),cfg.pagamento.integracaoId);return;}const ids=[cfg.pagamento?.integracaoId,...(cfg.grafo?.nos||[]).filter(n=>n.tipo==='pix').map(n=>n.integracaoId)].filter(Boolean);if(!ids.length)return;const rows=await this.pg.store.integracoes(owner);for(const id of new Set(ids)){const r=escolherGateway(rows,id);if(r.usuario_id!==owner)throw falha('Gateway de outra conta.',403);if(r.provedor==='savagepay'&&cfg.versao!==3)throw falha('A SavagePay requer um fluxo em blocos para coletar os dados do pagador.');}}
  pixDe(row, origin,config=null) {
    return { criar:async({lead,centavos,etapa,descricao,integracaoId,moeda,idioma})=>{
      const base=config||normalizarConfig(this.cfgDe(row)),cfg=moeda?configDaCobranca(base,{moeda,idioma}):base,outraBase=emOutraMoeda(base)!==emOutraMoeda(cfg);
      if(emOutraMoeda(cfg))return this.cobrarFora(row,outraBase?{...cfg,pagamento:{}}:cfg,{lead,centavos,etapa,descricao});
      const r=escolherGateway(await this.pg.store.integracoes(row.usuario_id),integracaoId||(outraBase?'':cfg.pagamento?.integracaoId)||'');
      if(r.usuario_id!==row.usuario_id)throw falha('Gateway de outra conta.',403);
      const cred=await this.pg.credenciais(r);let pedidoId,resp;
      if(r.provedor==='savagepay'){
        const salvo=lead.estado?.pagadorCipher?decifrarSessaoMeta(lead.estado.pagadorCipher,await this.segredoCifra()):null;
        let cliente;try{if(salvo?.owner!==row.usuario_id||salvo?.lead!==lead.id)throw Error();cliente=validarCliente(salvo.cliente);}catch{lead.estado.cadastroPagamento=0;await this.apiSync(row).enviarTexto(lead.chat_id,CAMPOS_CLIENTE[0][1]);return {cadastro:true};}
        pedidoId=await this.reservarTentativaPix(lead,r,centavos,etapa,descricao);const existente=await this.store.pedido(pedidoId);if(existente)return {pedidoId,codigo:existente.codigo};
        const j=await this.pg.makeSavage(cred.chave,cred.segredo).criar({centavos,descricao,cliente,idem:pedidoId});
        if(!j.id||!String(j.pixCode||j.pixCopyPaste||'').startsWith('000201'))throw falha('A SavagePay não devolveu o código Pix.',502);
        resp={idTransaction:String(j.id),paymentCode:j.pixCode||j.pixCopyPaste};
      }else {pedidoId=await this.reservarTentativaPix(lead,r,centavos,etapa,descricao);const existente=await this.store.pedido(pedidoId);if(existente)return {pedidoId,codigo:existente.codigo};resp=await this.pg.makeClient(cred.chave,r.ambiente).criar({centavos,pedido:pedidoId,webhook:this.urlPix(origin,row),descricao});}
      if(typeof resp.idTransaction!=='string'||!resp.idTransaction||typeof resp.paymentCode!=='string'||!resp.paymentCode)throw falha('O gateway não devolveu o código Pix.',502);
      await this.store.salvarPedido({id:pedidoId,bot_id:row.id,lead_id:lead.id,usuario_id:row.usuario_id,integracao_id:r.id,ambiente:r.ambiente,etapa,centavos,transaction_id:resp.idTransaction.slice(0,200),codigo:resp.paymentCode.slice(0,4096),status:'waiting',criado_em:new Date().toISOString(),pago_em:null});
      return {pedidoId,codigo:resp.paymentCode.slice(0,4096)};
    }};
  }
  async cobrarFora(row,cfg,{lead,centavos,etapa,descricao}){
    const r=escolherRevolut(await this.pg.store.integracoes(row.usuario_id),cfg.pagamento?.integracaoId||''),{moeda}=localeDe(cfg);
    if(r.usuario_id!==row.usuario_id)throw falha('Gateway de outra conta.',403);
    const pedidoId=await this.reservarTentativaPix(lead,r,centavos,etapa,moeda+':'+descricao),existente=await this.store.pedido(pedidoId);if(existente)return {pedidoId,codigo:existente.codigo};
    const j=await(await this.pg.client(r)).criar({centavos,moeda,titulo:descricao,pedido:pedidoId});
    if(!uuid(j.id)||j.amount!==centavos||j.currency!==moeda)throw falha('A Revolut retornou um pedido incompatível.',502);
    const codigo=checkoutRevolut(j.checkout_url,r.ambiente);
    await this.store.salvarPedido({id:pedidoId,bot_id:row.id,lead_id:lead.id,usuario_id:row.usuario_id,integracao_id:r.id,ambiente:r.ambiente,etapa,centavos,transaction_id:'rvl:'+moeda+':'+j.id,codigo,status:'waiting',criado_em:new Date().toISOString(),pago_em:null});
    return {pedidoId,codigo};
  }
  // Chamado depois que a assinatura do evento da Revolut já foi conferida; o pedido ainda é consultado na API.
  async webhookRevolut(integracaoId,body,origin){
    const ref=body?.order_id;if(!uuid(ref))return {ok:true};
    const p=await this.store.pedidoPorTransacoes(['USD','EUR','GBP'].map(m=>'rvl:'+m+':'+ref));if(!p||p.integracao_id!==integracaoId)return {ok:true};
    const row=await this.store.bot(p.bot_id);if(!row)return {ok:true};
    await this.preparar(row);await this.confirmar(row,p,origin);return {ok:true};
  }
  async reservarTentativaPix(lead,r,centavos,etapa,descricao){const chave=[r.id,centavos,etapa,descricao,lead.estado?.rmkFluxoId||''].join('|');if(lead.estado?.pixTentativa?.chave===chave)return lead.estado.pixTentativa.id;lead.estado.pixTentativa={chave,id:randomUUID()};await this.salvarLead(lead);return lead.estado.pixTentativa.id;}
  async responderCadastro(row,lead,texto,origin){
    const e=lead.estado,k=CAMPOS_CLIENTE[e.cadastroPagamento]?.[0];if(!k)return;
    let v;try{v=campoCliente(k,texto);}catch(err){await this.apiSync(row).enviarTexto(lead.chat_id,err.message);return;}
    const salvo=e.pagadorCipher?decifrarSessaoMeta(e.pagadorCipher,await this.segredoCifra()):null;
    const cliente=salvo?.owner===row.usuario_id&&salvo?.lead===lead.id?salvo.cliente:{};cliente[k]=v;
    e.pagadorCipher=cifrarSessaoMeta({owner:row.usuario_id,lead:lead.id,cliente},await this.segredoCifra());
    e.cadastroPagamento++;if(e.cadastroPagamento<CAMPOS_CLIENTE.length)await this.apiSync(row).enviarTexto(lead.chat_id,CAMPOS_CLIENTE[e.cadastroPagamento][1]);
    else{delete e.cadastroPagamento;e.status='rodando';const m=await this.motorLead(row,lead,origin);await m.rodar(lead);m.agendar(lead);}
    await this.salvarLead(lead);
  }

  // Confere na NxGate (nunca confia só no aviso recebido) e libera o funil uma única vez.
  async confirmar(row, pedido, origin, jaComTrava = false) {
    if (pedido.status === "paid") return false;
    const r = await this.pg.store.integracao(pedido.integracao_id);
    if (!r||r.usuario_id!==row.usuario_id) throw falha("Integração de pagamento removida.", 409);
    const cred=await this.pg.credenciais(r);let pago=false;
    const fora=/^rvl:([A-Z]{3}):(.+)$/.exec(pedido.transaction_id||'');
    if(fora){if(r.provedor!=='revolut')throw falha('Integração de pagamento trocada.',409);const j=await(await this.pg.client(r)).consultar(fora[2]);if(j.id!==fora[2]||j.amount!==pedido.centavos||j.currency!==fora[1])throw falha('A confirmação da Revolut não corresponde a esta cobrança.',409);pago=j.state==='completed';}
    else if(r.provedor==='savagepay'){const j=await this.pg.makeSavage(cred.chave,cred.segredo).consultar(pedido.transaction_id);if(j.id!==pedido.transaction_id||j.amountCents!==pedido.centavos)throw falha('A confirmação da SavagePay não corresponde a esta cobrança.',409);pago=j.status==='PAID';}
    else{const j=await this.pg.makeClient(cred.chave,r.ambiente).consultar(pedido.transaction_id);if(j.transaction_id!==pedido.transaction_id||j.currency!=='BRL'||Math.round(Number(j.amount)*100)!==pedido.centavos)throw falha('A confirmação da NxGate não corresponde a esta cobrança.',409);pago=j.status==='paid';}
    if(!pago)return false;
    if (!await this.store.confirmarPedido(pedido.id, new Date().toISOString())) return false;
    pedido.status = "paid";
    try { if (!fora) await this.aoPagar?.({ id: pedido.id, status: "paid", transaction_id: pedido.transaction_id, integracao_id: pedido.integracao_id, pago_em: pedido.pago_em || new Date().toISOString(), usuario_id: row.usuario_id, titulo: "Funil do bot " + (row.username ? "@" + row.username : row.nome || "Telegram"), centavos: pedido.centavos, ambiente: r.ambiente === "producao" ? "producao" : "teste" }); } catch {}
    const lead = await this.store.leadId(pedido.lead_id);
    const liberar = async () => { const atual = await this.store.leadId(lead.id), m = await this.motorLead(row,atual,origin); await m.pago(atual, pedido); const cfg=normalizarConfig(this.cfgDe(row)).fetiche;if(cfg.ativo&&!atual.estado.fetiche){atual.estado.fetiche={etapa:'agendado',em:new Date(+this.agora()+cfg.atrasoMin*60000).toISOString(),pedidoId:pedido.id};} await this.salvarLead(atual); };
    if (lead) await (jaComTrava ? liberar() : this.comTrava(lead.bot_id + ":" + lead.chat_id, liberar));
    return true;
  }

  async webhookPix(botId, segredo, body, origin) {
    const row = uuid(botId) ? await this.store.bot(botId) : null;
    if (!row || !igual(segredo, row.segredo)) throw falha("Destino não autorizado.", 401);
    await this.preparar(row);
    const e = body?.event?.startsWith?.("pix.")?classificarEventoSavage(body):classificarEventoNxGate(body);
    if (e.tipo !== "pix-pago") return { ok: true };
    let p = e.referencia ? await this.store.pedidoTransacao(row.id, e.referencia) : null;
    if (!p && uuid(body?.data?.magic_id)) { const c = await this.store.pedido(body.data.magic_id); if (c?.bot_id === row.id && c.transaction_id === e.referencia) p = c; }
    if (!p || p.bot_id !== row.id) return { ok: true };
    await this.confirmar(row, p, origin);
    return { ok: true };
  }

  // ---------- Telegram ----------
  motor(row, origin,config=null) {
    const fluxo = normalizarFluxo(config||this.cfgDe(row)), Classe = fluxo.grafo ? MotorGrafo : Motor;
    return new Classe({ bot: { ...row, fluxo }, api: this.apiSync(row), pix: this.pixDe(row, origin,config), agora: this.agora, origin, ...(this.dormir ? { dormir: this.dormir } : {}) });
  }
  async motorLead(row,lead,origin){if(!lead.estado?.rmkFluxoId)return this.motor(row,origin);const f=await this.fluxoDono(row.usuario_id,lead.estado.rmkFluxoId);return this.motor(row,origin,resolverMidiasBot(f.config,row.id));}
  // O Motor precisa de um cliente síncrono: abre o token uma vez e guarda no próprio objeto do bot.
  apiSync(row) { const a = this.apis.get(row); if (!a) throw falha("Cliente do bot não preparado.", 500); return a; }
  async registrarMensagem(row, chat, direcao, tipo, texto, telegramId, quando) {
    if (!/^\d+$/.test(String(chat)) || !telegramId) return;
    await this.store.salvarMensagem({ id: randomUUID(), bot_id: row.id, usuario_id: row.usuario_id, chat_id: String(chat), direcao, tipo, texto: String(texto || '').slice(0, 4096), telegram_message_id: Number(telegramId), criado_em: quando || new Date(+this.agora()).toISOString() });
  }
  async preparar(row) {
    const api=await this.api(row), self=this;
    this.apis.set(row,new Proxy(api,{get(target,key){const value=target[key];if(typeof value!=='function')return value;if(!['enviarTexto','enviarMidia','enviarAlbum'].includes(key))return value.bind(target);return async(...args)=>{const result=await value.apply(target,args);try{if(key==='enviarAlbum'){for(const [i,msg] of (Array.isArray(result)?result:[]).entries())await self.registrarMensagem(row,args[0],'saida',args[1]?.[i]?.tipo||'midia',args[1]?.[i]?.legenda||'[Mídia]',msg?.message_id);}else await self.registrarMensagem(row,args[0],'saida',key==='enviarTexto'?'texto':args[1],key==='enviarTexto'?args[1]:(args[3]||'[Mídia]'),result?.message_id);}catch(e){console.error('[telegram-conversa] Não foi possível guardar a mensagem enviada:',e.message);}return result;};}}));
    await this.carregarFluxo(row);return row;
  }
  async salvarLead(lead) { const f=lead.estado?.fetiche;if(f?.etapa==='agendado'&&f.em&&(!lead.proximo_em||f.em<lead.proximo_em))lead.proximo_em=f.em;lead.atualizado_em = new Date().toISOString(); await this.store.salvarLead(lead); }
  async comTrava(chave, fn) { // um evento por pessoa de cada vez (cliques repetidos não duplicam mensagens)
    const antes = this.travas.get(chave) || Promise.resolve(), p = antes.then(fn, fn), guarda = p.catch(() => {}); this.travas.set(chave, guarda);
    try { return await p; } finally { if (this.travas.get(chave) === guarda) this.travas.delete(chave); }
  }

  async comecar(row, { chat, nome, username, origem = "" }, origin) {
    await this.preparar(row);
    let lead = await this.store.lead(row.id, chat);
    const agora = new Date(+this.agora()).toISOString();
    if (!lead) { lead = { id: randomUUID(), bot_id: row.id, usuario_id: row.usuario_id, chat_id: String(chat), nome: String(nome || "").slice(0, 80), username: String(username || "").slice(0, 40), estado: { origem }, proximo_em: null, criado_em: agora, atualizado_em: agora }; await this.salvarLead(lead); }
    else { lead.nome = String(nome || lead.nome).slice(0, 80); lead.username = String(username || lead.username).slice(0, 40); }
    if (lead.estado?.pago?.length && lead.estado.status === "fim" && chat !== row.admin_chat_id) { await this.apiSync(row).enviarTexto(chat, frase(this.cfgDe(row), "jaTemAcesso")); return; }
    const starts = (Number(lead.estado?.starts) || (lead.estado?.status ? 1 : 0)) + 1, rmk = lead.estado?.rmk, fupDias = lead.estado?.fupDias, primeiro = lead.estado?.primeiroStart || agora;
    await this.motor(row, origin).iniciar(lead);
    lead.estado = { ...lead.estado, starts, primeiroStart: primeiro, ultimoStart: agora, ...(rmk ? { rmk } : {}), ...(fupDias ? { fupDias } : {}) }; // o motor zera o estado: o rastreio de /start e as campanhas ficam
    await this.salvarLead(lead);
  }

  async webhook(botId, segredo, cabecalho, update, origin) {
    const row = uuid(botId) ? await this.store.bot(botId) : null;
    if (!row || !igual(segredo, row.segredo) || !igual(cabecalho || "", row.segredo)) throw falha("Destino não autorizado.", 401);
    await this.preparar(row);
    const api = this.apiSync(row);
    try {
      if (update.callback_query) return await this.clique(row, update.callback_query, origin);
      const m = update.message || update.channel_post;
      if (m?.chat && m.chat.type !== "private" && Array.isArray(row.grupos) && row.grupos.length) await this.notarGrupo(row, m); // guarda o maior ID visto nos grupos vinculados (mídias também)
      if (m?.chat?.type === 'private' && m.message_id) await this.registrarMensagem(row,m.chat.id,'entrada',typeof m.text==='string'?'texto':m.photo?'foto':m.video?'video':m.voice?'voz':m.document?'documento':'midia',m.text||m.caption||'[Mídia]',m.message_id,m.date?new Date(m.date*1000).toISOString():null);
      if (!m || typeof m.text !== "string") return { ok: true };
      const privado = m.chat?.type === "private", [cmd, arg = ""] = m.text.trim().split(/\s+/, 2), nome = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(" ");
      const comando = cmd.split("@")[0].toLowerCase();
      if (privado && comando === "/admin") {
        if (!igual(arg.toUpperCase(), row.codigo_admin)) { await api.enviarTexto(m.chat.id, "Código inválido."); return { ok: true }; }
        row.admin_chat_id = String(m.chat.id); await this.store.salvarBot(row);
        await api.enviarTexto(m.chat.id, "Telegram vinculado ao painel. Agora você pode enviar mídias pelo painel e testar o funil."); return { ok: true };
      }
      // Em grupo, quem manda o comando é reconhecido pelo próprio Telegram: o dono (que já fez /admin no privado) não precisa
      // digitar o código na frente de ninguém. Quem usa o código à vista tem a mensagem apagada na hora.
      const doDono = !privado && !!row.admin_chat_id && String(m.from?.id ?? "") === String(row.admin_chat_id);
      const noGrupo = (c) => doDono || (c === "/vincular" || c === "/grupo") && !!arg && igual(arg.toUpperCase(), row.codigo_admin);
      const apagarCodigo = async () => { if (!doDono && arg) { try { await api.apagarMensagem(m.chat.id, m.message_id); } catch {} } };
      if (!privado && comando === "/grupo") { // vincula este grupo/canal à lista de grupos do painel (o bot precisa ser administrador aqui)
        if (!noGrupo(comando)) return { ok: true };
        await apagarCodigo();
        const id = String(m.chat.id), lista = (Array.isArray(row.grupos) ? row.grupos : []).filter((g) => g.id !== id);
        if (lista.length >= 10) { await api.enviarTexto(m.chat.id, "Limite de 10 grupos por bot. Remova algum no painel."); return { ok: true }; }
        lista.push({ id, nome: String(m.chat.title || "Grupo").slice(0, 80), tipo: m.chat.type, ultimoId: Number(m.message_id) || 0, vinculadoEm: new Date().toISOString() }); row.grupos = lista;
        try { await this.store.salvarBot(row); await api.enviarTexto(m.chat.id, "Grupo adicionado à lista do painel (Bot Telegram > Grupos)."); }
        catch { await api.enviarTexto(m.chat.id, "Não consegui salvar. Aplique supabase/migracao-013-telegram-grupos.sql no Supabase."); }
        return { ok: true };
      }
      if (!privado && comando === "/vincular") {
        if (!noGrupo(comando)) return { ok: true };
        await apagarCodigo();
        row.vip_chat_id = String(m.chat.id); await this.store.salvarBot(row);
        try { await api.criarConvite(row.vip_chat_id, { horas: 1, nome: "teste" }); await api.enviarTexto(m.chat.id, "Grupo vinculado como VIP. Os convites de uso único serão gerados aqui."); }
        catch { await api.enviarTexto(m.chat.id, "Grupo vinculado, mas o bot precisa ser ADMINISTRADOR com permissão de 'Convidar usuários por link' para gerar os convites."); }
        return { ok: true };
      }
      if (privado && !m.text.startsWith("/") && (row.ativo || String(m.chat.id) === row.admin_chat_id)) { await this.comTrava(row.id + ":" + m.chat.id, () => this.resposta(row, m.chat.id, m.text, origin, m.message_id)); return { ok: true }; }
      if (privado && comando === "/start") {
        if (!row.ativo && String(m.chat.id) !== row.admin_chat_id) return { ok: true };
        await this.comTrava(row.id + ":" + m.chat.id, () => this.comecar(row, { chat: m.chat.id, nome, username: m.from?.username, origem: arg.slice(0, 40) }, origin));
      }
    } catch (e) { if (!(e instanceof ErroTelegram) || e.codigo !== 403) throw e; }
    return { ok: true };
  }

  // ---------- grupos: copiar mídias entre os SEUS grupos (o bot é administrador dos dois; nada é baixado) ----------
  async listarGrupos(owner, id) { const row = await this.dono(owner, id); return { codigo: row.codigo_admin, grupos: (Array.isArray(row.grupos) ? row.grupos : []).map((g) => ({ id: g.id, nome: g.nome, tipo: g.tipo, ultimoId: g.ultimoId || 0 })) }; }
  async removerGrupo(owner, id, chat) { const row = await this.dono(owner, id); row.grupos = (Array.isArray(row.grupos) ? row.grupos : []).filter((g) => g.id !== String(chat)); await this.store.salvarBot(row); return { ok: true }; }
  async notarGrupo(row, m) {
    const g = row.grupos.find((x) => x.id === String(m.chat.id)), mid = Number(m.message_id) || 0;
    if (g && mid > (g.ultimoId || 0) + 9) { g.ultimoId = mid; await this.store.salvarBot(row).catch(() => {}); } // grava a cada ~10 mensagens novas
  }
  // Uma chamada processa até 3 lotes de 100 IDs e devolve onde parou; a tela repete até terminar.
  async copiarGrupo(owner, id, { origem, destino, de, ate, quantidade, proximo } = {}) {
    const row = await this.dono(owner, id), lista = Array.isArray(row.grupos) ? row.grupos : [];
    const o = lista.find((g) => g.id === String(origem)), d = lista.find((g) => g.id === String(destino));
    if (!o || !d) throw falha("Escolha dois grupos vinculados a este bot (envie /grupo CÓDIGO dentro de cada grupo, com o bot como administrador).");
    if (o.id === d.id) throw falha("A origem e o destino precisam ser grupos diferentes.");
    const inteiro = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };
    const ultimo = o.ultimoId || 0, ini = inteiro(de) || Math.max(1, ultimo - (inteiro(quantidade) || 200) + 1), fim = inteiro(ate) || ultimo + 80;
    if (fim < ini) throw falha("O ID final precisa ser maior que o inicial."); if (fim - ini > 20000) throw falha("Intervalo grande demais (máximo 20.000 mensagens por vez).");
    const api = await this.api(row); let cursor = inteiro(proximo) || ini, copiadas = 0, espera = 0;
    for (let lotes = 0; cursor <= fim && lotes < 3; lotes++) {
      const ids = []; for (let i = cursor; i <= Math.min(fim, cursor + 99); i++) ids.push(i);
      try { const r = await api.copiarMensagens(d.id, o.id, ids); copiadas += Array.isArray(r) ? r.length : 0; }
      catch (e) {
        const msg = String(e.descricao || e.message);
        if (e.espera) { espera = e.espera; break; } // limite do Telegram: a tela espera e continua do mesmo ponto
        if (/protected|restrict|forward/i.test(msg)) throw falha("O grupo de origem protege o conteúdo (restringe salvar/encaminhar). O Telegram recusa a cópia e isso não pode ser contornado.", 409);
        if (/not found|invalid|empty/i.test(msg)) { /* lote sem mensagens existentes: segue */ }
        else if (/kicked|not a member|chat not found|administrator|rights/i.test(msg)) throw falha("O bot precisa ser administrador dos dois grupos, com permissão de publicar mensagens no de destino.", 409);
        else throw e;
      }
      cursor += ids.length;
    }
    return { copiadas, proximo: cursor, fim: cursor > fim, espera, de: ini, ate: fim };
  }

  // Texto digitado pela pessoa: só importa para fluxos em grafo que estão esperando uma resposta.
  async resposta(row, chat, texto, origin, messageId = null) {
    const lead = await this.store.lead(row.id, chat); if (!lead) return;
    const atual = await this.store.leadId(lead.id), f=atual?.estado?.fetiche;
    if(messageId&&f?.ultimaMensagemId===messageId)return;
    if(f?.etapa==='pergunta'){f.resposta=String(texto).slice(0,2000);f.etapa='valor';f.ultimaMensagemId=messageId;await this.apiSync(row).enviarTexto(chat,normalizarConfig(this.cfgDe(row)).fetiche.perguntaValor);await this.salvarLead(atual);return;}
    if(f?.etapa==='valor'){f.valor=String(texto).slice(0,2000);f.etapa='concluido';f.ultimaMensagemId=messageId;f.respondidoEm=new Date(+this.agora()).toISOString();await this.salvarLead(atual);return;}
    const m = await this.motorLead(row,atual,origin); if(atual?.estado?.status==="cadastro")return this.responderCadastro(row,atual,texto,origin); if (!m.responder || atual?.estado?.status !== "resposta") return;
    await m.responder(atual, texto); await this.salvarLead(atual);
  }

  async clique(row, q, origin) {
    const api = this.apiSync(row), chat = q.message?.chat?.id, dados = String(q.data || "");
    await api.responderClique(q.id).catch(() => {});
    if (!chat) return { ok: true };
    const lead = await this.store.lead(row.id, chat); if (!lead) return { ok: true };
    // c:<etapa> continuar · p:<etapa|r> "já paguei" · o:<etapa>:<item|n> escolha de plano/oferta · b:<etapa>:<0|1> order bump
    // s:r "voltar ao funil" (botão do follow-up em massa)
    const k = /^([cpobns]):(\d{1,3}|r)(?::(\d{1,3}|n))?$/.exec(dados); if (!k) return { ok: true };
    if (k[1] === "s") {
      if (k[2] !== "r") return { ok: true };
      await this.comTrava(row.id + ":" + chat, async () => {
        const atual = await this.store.leadId(lead.id); if (!atual) return;
        const rmk = { ...(atual.estado?.rmk || {}), voltou: (atual.estado?.rmk?.voltou || 0) + 1, voltouEm: new Date().toISOString() };
        atual.estado = { ...atual.estado, rmk }; await this.salvarLead(atual);
        await this.comecar(row, { chat, nome: atual.nome, username: atual.username }, origin);
      });
      return { ok: true };
    }
    await this.comTrava(row.id + ":" + chat, async () => {
      const atual = await this.store.leadId(lead.id), m = await this.motorLead(row,atual,origin), tipo = k[1], idx = k[2] === "r" ? "r" : Number(k[2]), e = atual.estado || {};
      const tirar = async () => { if (q.message?.message_id) await api.tirarBotoes(chat, q.message.message_id).catch(() => {}); };
      if (tipo === "c" && idx !== "r") { await m.clicar(atual, idx); await this.salvarLead(atual); await tirar(); }
      else if (tipo === "o" && idx !== "r" && k[3]) { const ok = await m.clicarOferta(atual, idx, k[3] === "n" ? "n" : Number(k[3])); await this.salvarLead(atual); if (ok) await tirar(); }
      else if (tipo === "n" && idx !== "r" && k[3] && m.clicarNo) { const ok = await m.clicarNo(atual, idx, Number(k[3])); await this.salvarLead(atual); if (ok) await tirar(); }
      else if (tipo === "b" && idx !== "r" && k[3]) { const ok = await m.clicarBump(atual, idx, k[3] === "1"); await this.salvarLead(atual); if (ok) await tirar(); }
      else if (tipo === "p") {
        const achado = idx === "r" ? e.renovPedido : Object.entries(e.pend || {}).reverse().find(([, v]) => v.etapa === idx)?.[0] || (e.i === idx ? e.pedidoId : null);
        const ped = achado ? await this.store.pedido(achado) : null; if (!ped) return;
        const ok = await this.confirmar(row, ped, origin, true).catch(() => false);
        if (!ok && ped.status !== "paid") await api.enviarTexto(chat, frase(m.f, "naoIdentificado"));
      }
    });
    return { ok: true };
  }

  // Relógio: follow-ups, esperas e expiração. Chamado por /api/telegram/cron (ideal: a cada minuto).
  async processarPendentes(origin, limite = 40) {
    const agora=new Date(+this.agora()).toISOString(),prazo=Date.now()+35000,lista = await this.store.leadsVencidos(agora, limite), bots = new Map(); let feitos = 0, falhas = 0;
    for (const lead of lista) {
      if(Date.now()>=prazo)break;
      try {
        let row = bots.get(lead.bot_id); if (!row) { row = await this.store.bot(lead.bot_id); if (row) await this.preparar(row); bots.set(lead.bot_id, row); }
        if (!row) { lead.proximo_em = null; await this.salvarLead(lead); continue; }
        if(!row.ativo||this.store.reservarLead&&!await this.store.reservarLead(lead,agora))continue;
        await this.comTrava(row.id + ":" + lead.chat_id, async () => { const atual = await this.store.leadId(lead.id), m = await this.motorLead(row,atual,origin); m.restante=0; if(atual.estado?.status==='pix'&&atual.estado.pedidoId){const pedido=await this.store.pedido(atual.estado.pedidoId);if(pedido&&await this.confirmar(row,pedido,origin,true))return;}const f=atual.estado?.fetiche;if(f?.etapa==='agendado'&&f.em<=agora){await this.apiSync(row).enviarTexto(atual.chat_id,normalizarConfig(this.cfgDe(row)).fetiche.pergunta);f.etapa='pergunta';f.enviadoEm=agora;}await m.tempo(atual); await this.salvarLead(atual); });
        feitos++;
      } catch { falhas++; }
    }
    return { pendentes: lista.length, processados: feitos, falhas };
  }
}
