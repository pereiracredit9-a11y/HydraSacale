// Serviço dos bots de Telegram: cadastro, webhooks, funil, Pix (NxGate) e acesso ao grupo VIP.
import { randomUUID, randomBytes, timingSafeEqual } from "node:crypto";
import { cifrarSessaoMeta, decifrarSessaoMeta } from "./meta-session.mjs";
import { classificarEventoNxGate } from "./nxgate.mjs";
import { Telegram, ErroTelegram } from "./telegram-api.mjs";
import { Motor, normalizarFluxo, problemas } from "./telegram-motor.mjs";
import { TelegramStore } from "./telegram-store.mjs";

const falha = (m, status = 400) => Object.assign(new Error(m), { status });
const igual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const uuid = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s || "");
const TOKEN = /^\d{6,12}:[A-Za-z0-9_-]{30,50}$/;
export const MAX_BOTS = 5;

export class TelegramBots {
  constructor(manager, pagamentos, { store = new TelegramStore(manager), makeApi = (t) => new Telegram(t), agora = () => new Date() } = {}) {
    this.m = manager; this.pg = pagamentos; this.store = store; this.makeApi = makeApi; this.agora = agora; this.travas = new Map(); this.apis = new WeakMap();
  }
  async segredoCifra() { return "telegram-v1/" + await this.m.segredo(); }
  async token(row) {
    const d = decifrarSessaoMeta(row.token_ciphertext, await this.segredoCifra());
    if (!d || d.owner !== row.usuario_id || d.id !== row.id) throw falha("Não foi possível abrir o token deste bot. Cadastre-o de novo.", 503);
    return d.token;
  }
  async api(row) { return this.makeApi(await this.token(row)); }
  publico(row, leads = null) {
    const fluxo = normalizarFluxo(row.fluxo);
    return { id: row.id, nome: row.nome, username: row.username, link: row.username ? "https://t.me/" + row.username : "", ativo: !!row.ativo, codigoAdmin: row.codigo_admin, adminVinculado: !!row.admin_chat_id, vipVinculado: !!row.vip_chat_id, fluxo, problemas: problemas(fluxo, row), ...(leads ? { resumo: leads } : {}) };
  }
  async dono(owner, id) { const b = uuid(id) ? await this.store.bot(id) : null; if (!b || b.usuario_id !== owner) throw falha("Bot não encontrado nesta conta.", 404); return b; }
  urlWebhook(origin, row) { return origin.replace(/\/$/, "") + "/api/webhooks/telegram/" + row.id + "/" + row.segredo; }
  urlPix(origin, row) { return origin.replace(/\/$/, "") + "/api/webhooks/telegram/pix/" + row.id + "/" + row.segredo; }
  codigo() { return randomBytes(5).toString("hex").toUpperCase(); }

  // ---------- painel ----------
  async listar(owner) { return { bots: (await this.store.bots(owner)).map((b) => this.publico(b)) }; }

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
    if (b.fluxo !== undefined) row.fluxo = normalizarFluxo(b.fluxo);
    if (b.ativo !== undefined) {
      const ligar = b.ativo === true, p = problemas(normalizarFluxo(row.fluxo), row);
      if (ligar && p.length) throw falha("Resolva antes de ativar: " + p.join(" "), 422);
      if (ligar && row.fluxo.etapas.some((e) => e.tipo === "pix") && !(await this.integracaoPix(owner))) throw falha("Conecte a NxGate em Integrações para cobrar por Pix.", 409);
      row.ativo = ligar;
      if (origin) await (await this.api(row)).setWebhook(this.urlWebhook(origin, row), row.segredo); // garante o webhook certo ao ativar
    }
    row.atualizado_em = new Date().toISOString();
    await this.store.salvarBot(row);
    return { bot: this.publico(row) };
  }

  async novoCodigo(owner, id) { const row = await this.dono(owner, id); row.codigo_admin = this.codigo(); row.admin_chat_id = null; await this.store.salvarBot(row); return { bot: this.publico(row) }; }

  async remover(owner, id) {
    const row = await this.dono(owner, id);
    try { await (await this.api(row)).deleteWebhook(); } catch { /* token já revogado: segue a exclusão */ }
    await this.store.removerBot(id); return { ok: true, id };
  }

  async leads(owner, id) {
    const row = await this.dono(owner, id), [leads, pedidos] = await Promise.all([this.store.leadsDoBot(id), this.store.pedidosDoBot(id)]);
    const pagos = pedidos.filter((p) => p.status === "paid");
    return {
      resumo: { leads: leads.length, pagos: pagos.length, receitaCentavos: pagos.reduce((s, p) => s + p.centavos, 0), aguardando: leads.filter((l) => l.estado?.status === "pix").length },
      leads: leads.map((l) => ({ id: l.id, nome: l.nome, username: l.username, status: l.estado?.status || "novo", etapa: (l.estado?.i ?? 0) + 1, erro: l.estado?.erro || "", vipExpiraEm: l.estado?.vipExpiraEm || null, criadoEm: l.criado_em, atualizadoEm: l.atualizado_em })),
    };
  }

  // Sobe um arquivo pelo bot (enviado ao chat do dono) só para obter o file_id reutilizável no funil.
  async subirMidia(owner, id, { tipo, nome, mime, bytes }) {
    const row = await this.dono(owner, id);
    if (!row.admin_chat_id) throw falha("Antes, vincule o seu Telegram: abra o bot e envie /admin CÓDIGO.", 409);
    const r = await (await this.api(row)).subirMidia(row.admin_chat_id, ["foto", "video", "audio", "documento"].includes(tipo) ? tipo : "documento", bytes, nome, mime);
    return { fileId: r.fileId };
  }

  async testar(owner, id, origin) {
    const row = await this.dono(owner, id);
    if (!row.admin_chat_id) throw falha("Antes, vincule o seu Telegram: abra o bot e envie /admin CÓDIGO.", 409);
    const p = problemas(normalizarFluxo(row.fluxo), row); if (p.length) throw falha(p.join(" "), 422);
    await this.comTrava(row.id + ":" + row.admin_chat_id, () => this.comecar(row, { chat: row.admin_chat_id, nome: "Teste", username: "" }, origin));
    return { ok: true };
  }

  // ---------- Pix (NxGate já conectada em Integrações) ----------
  async integracaoPix(owner) { return (await this.pg.store.integracoes(owner)).find((r) => (r.provedor || "nxgate") === "nxgate" && r.ativa) || null; }

  pixDe(row, origin) {
    return {
      criar: async ({ lead, centavos, etapa, descricao }) => {
        const r = await this.integracaoPix(row.usuario_id);
        if (!r) throw falha("O dono do bot ainda não conectou a NxGate.", 409);
        const cred = await this.pg.credenciais(r), cliente = this.pg.makeClient(cred.chave, r.ambiente), pedidoId = randomUUID();
        const resp = await cliente.criar({ centavos, pedido: pedidoId, webhook: this.urlPix(origin, row), descricao });
        if (typeof resp.idTransaction !== "string" || !resp.idTransaction || typeof resp.paymentCode !== "string" || !resp.paymentCode) throw falha("A NxGate não devolveu o código Pix.", 502);
        await this.store.salvarPedido({ id: pedidoId, bot_id: row.id, lead_id: lead.id, usuario_id: row.usuario_id, integracao_id: r.id, ambiente: r.ambiente, etapa, centavos, transaction_id: resp.idTransaction.slice(0, 200), codigo: resp.paymentCode.slice(0, 4096), status: "waiting", criado_em: new Date().toISOString(), pago_em: null });
        return { pedidoId, codigo: resp.paymentCode.slice(0, 4096) };
      },
    };
  }

  // Confere na NxGate (nunca confia só no aviso recebido) e libera o funil uma única vez.
  async confirmar(row, pedido, origin, jaComTrava = false) {
    if (pedido.status === "paid") return false;
    const r = await this.pg.store.integracao(pedido.integracao_id);
    if (!r) throw falha("Integração de pagamento removida.", 409);
    const cred = await this.pg.credenciais(r), j = await this.pg.makeClient(cred.chave, r.ambiente).consultar(pedido.transaction_id);
    if (j.transaction_id !== pedido.transaction_id || j.currency !== "BRL" || Math.round(Number(j.amount) * 100) !== pedido.centavos) throw falha("A confirmação da NxGate não corresponde a esta cobrança.", 409);
    if (j.status !== "paid") return false;
    if (!await this.store.confirmarPedido(pedido.id, new Date().toISOString())) return false;
    pedido.status = "paid";
    const lead = await this.store.leadId(pedido.lead_id);
    const liberar = async () => { const atual = await this.store.leadId(lead.id), m = this.motor(row, origin); await m.pago(atual, pedido); await this.salvarLead(atual); };
    if (lead) await (jaComTrava ? liberar() : this.comTrava(lead.bot_id + ":" + lead.chat_id, liberar));
    return true;
  }

  async webhookPix(botId, segredo, body, origin) {
    const row = uuid(botId) ? await this.store.bot(botId) : null;
    if (!row || !igual(segredo, row.segredo)) throw falha("Destino não autorizado.", 401);
    await this.preparar(row);
    const e = classificarEventoNxGate(body);
    if (e.tipo !== "pix-pago") return { ok: true };
    let p = e.referencia ? await this.store.pedidoTransacao(row.id, e.referencia) : null;
    if (!p && uuid(body?.data?.magic_id)) { const c = await this.store.pedido(body.data.magic_id); if (c?.bot_id === row.id && c.transaction_id === e.referencia) p = c; }
    if (!p || p.bot_id !== row.id) return { ok: true };
    await this.confirmar(row, p, origin);
    return { ok: true };
  }

  // ---------- Telegram ----------
  motor(row, origin) { return new Motor({ bot: { ...row, fluxo: normalizarFluxo(row.fluxo) }, api: this.apiSync(row), pix: this.pixDe(row, origin), agora: this.agora, origin }); }
  // O Motor precisa de um cliente síncrono: abre o token uma vez e guarda no próprio objeto do bot.
  apiSync(row) { const a = this.apis.get(row); if (!a) throw falha("Cliente do bot não preparado.", 500); return a; }
  async preparar(row) { this.apis.set(row, await this.api(row)); return row; }
  async salvarLead(lead) { lead.atualizado_em = new Date().toISOString(); await this.store.salvarLead(lead); }
  async comTrava(chave, fn) { // um evento por pessoa de cada vez (cliques repetidos não duplicam mensagens)
    const antes = this.travas.get(chave) || Promise.resolve(), p = antes.then(fn, fn), guarda = p.catch(() => {}); this.travas.set(chave, guarda);
    try { return await p; } finally { if (this.travas.get(chave) === guarda) this.travas.delete(chave); }
  }

  async comecar(row, { chat, nome, username, origem = "" }, origin) {
    await this.preparar(row);
    let lead = await this.store.lead(row.id, chat);
    const agora = new Date().toISOString();
    if (!lead) lead = { id: randomUUID(), bot_id: row.id, usuario_id: row.usuario_id, chat_id: String(chat), nome: String(nome || "").slice(0, 80), username: String(username || "").slice(0, 40), estado: { origem }, proximo_em: null, criado_em: agora, atualizado_em: agora };
    else { lead.nome = String(nome || lead.nome).slice(0, 80); lead.username = String(username || lead.username).slice(0, 40); }
    if (lead.estado?.pago?.length && lead.estado.status === "fim" && chat !== row.admin_chat_id) { await this.apiSync(row).enviarTexto(chat, "Você já tem acesso ativo. Se tiver algum problema, fale com o suporte."); return; }
    await this.motor(row, origin).iniciar(lead); await this.salvarLead(lead);
  }

  async webhook(botId, segredo, cabecalho, update, origin) {
    const row = uuid(botId) ? await this.store.bot(botId) : null;
    if (!row || !igual(segredo, row.segredo) || !igual(cabecalho || "", row.segredo)) throw falha("Destino não autorizado.", 401);
    await this.preparar(row);
    const api = this.apiSync(row);
    try {
      if (update.callback_query) return await this.clique(row, update.callback_query, origin);
      const m = update.message || update.channel_post; if (!m || typeof m.text !== "string") return { ok: true };
      const privado = m.chat?.type === "private", [cmd, arg = ""] = m.text.trim().split(/\s+/, 2), nome = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(" ");
      const comando = cmd.split("@")[0].toLowerCase();
      if (privado && comando === "/admin") {
        if (!igual(arg.toUpperCase(), row.codigo_admin)) { await api.enviarTexto(m.chat.id, "Código inválido."); return { ok: true }; }
        row.admin_chat_id = String(m.chat.id); await this.store.salvarBot(row);
        await api.enviarTexto(m.chat.id, "✅ Telegram vinculado ao painel. Agora você pode enviar mídias pelo painel e testar o funil."); return { ok: true };
      }
      if (!privado && comando === "/vincular") {
        if (!igual(arg.toUpperCase(), row.codigo_admin)) return { ok: true };
        row.vip_chat_id = String(m.chat.id); await this.store.salvarBot(row);
        try { await api.criarConvite(row.vip_chat_id, { horas: 1, nome: "teste" }); await api.enviarTexto(m.chat.id, "✅ Grupo vinculado como VIP. Os convites de uso único serão gerados aqui."); }
        catch { await api.enviarTexto(m.chat.id, "⚠️ Grupo vinculado, mas o bot precisa ser ADMINISTRADOR com permissão de 'Convidar usuários por link' para gerar os convites."); }
        return { ok: true };
      }
      if (privado && comando === "/start") {
        if (!row.ativo && String(m.chat.id) !== row.admin_chat_id) return { ok: true };
        await this.comTrava(row.id + ":" + m.chat.id, () => this.comecar(row, { chat: m.chat.id, nome, username: m.from?.username, origem: arg.slice(0, 40) }, origin));
      }
    } catch (e) { if (!(e instanceof ErroTelegram) || e.codigo !== 403) throw e; }
    return { ok: true };
  }

  async clique(row, q, origin) {
    const api = this.apiSync(row), chat = q.message?.chat?.id, dados = String(q.data || "");
    await api.responderClique(q.id).catch(() => {});
    if (!chat) return { ok: true };
    const lead = await this.store.lead(row.id, chat); if (!lead) return { ok: true };
    const k = /^([cp]):(\d{1,3})$/.exec(dados); if (!k) return { ok: true };
    await this.comTrava(row.id + ":" + chat, async () => {
      const atual = await this.store.leadId(lead.id), m = this.motor(row, origin), idx = Number(k[2]);
      if (k[1] === "c") { await m.clicar(atual, idx); await this.salvarLead(atual); if (q.message?.message_id) await api.tirarBotoes(chat, q.message.message_id).catch(() => {}); }
      else if (atual.estado.pedidoId && atual.estado.i === idx) {
        const ped = await this.store.pedido(atual.estado.pedidoId);
        const ok = ped && await this.confirmar(row, ped, origin, true).catch(() => false);
        if (!ok && ped?.status !== "paid") await api.enviarTexto(chat, "Ainda não identificamos o pagamento. Assim que o banco confirmar, você recebe o acesso aqui. Pode levar alguns instantes.");
      }
    });
    return { ok: true };
  }

  // Relógio: follow-ups, esperas e expiração. Chamado por /api/telegram/cron (ideal: a cada minuto).
  async processarPendentes(origin, limite = 40) {
    const lista = await this.store.leadsVencidos(new Date(+this.agora()).toISOString(), limite), bots = new Map(); let feitos = 0, falhas = 0;
    for (const lead of lista) {
      try {
        let row = bots.get(lead.bot_id); if (!row) { row = await this.store.bot(lead.bot_id); if (row) await this.preparar(row); bots.set(lead.bot_id, row); }
        if (!row) { lead.proximo_em = null; await this.salvarLead(lead); continue; }
        await this.comTrava(row.id + ":" + lead.chat_id, async () => { const atual = await this.store.leadId(lead.id), m = this.motor(row, origin); await m.tempo(atual); await this.salvarLead(atual); });
        feitos++;
      } catch { falhas++; }
    }
    return { pendentes: lista.length, processados: feitos, falhas };
  }
}
