import path from "node:path";
import { lerJSON, gravarJSON } from "./util.mjs";
import { cifrarSessaoMeta, decifrarSessaoMeta } from "./meta-session.mjs";
import { criarChavesPush, enviarPush, validarSubscription } from "./web-push.mjs";
import { createHash, createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import { avaliarAlertas, TIPOS_ALERTA, PREFERENCIAS_PADRAO, validarPreferencias } from "./alertas.mjs";

// Compatibilidade com consumidores antigos; os marcos agora seguem a regra fixa da tela.
export function marcosDaConta() { return { views: [10_000, 50_000, 100_000, 500_000, 1_000_000], dms: 5 }; }
export function avaliarNotificacoes(p, estado = {}) {
  const r = avaliarAlertas({ agora: p.agora, usuario: p.conta?.usuario, naoLidas: p.dms?.naoLidas, videos: (p.videos || [...(p.melhoresVideos || []), ...(p.pioresVideos || [])]).map(v => ({ ...v, views: v.n?.views })), itens: [] }, estado);
  return { ...r, marcos: marcosDaConta() };
}
export async function identidadePush(manager) {
  const segredo = await manager.segredo();
  // Se a chave guardada não abre mais (segredo do servidor mudou), cria uma nova em vez de quebrar os alertas.
  // Avisos já ativados em celulares precisam ser ativados de novo, pois a identidade anterior era ilegível.
  if (manager.cloud) {
    const row = await manager.banco(manager.db.from("estudio_push_identity").select("*").eq("id", "principal").maybeSingle());
    if (row) { const lidas = decifrarSessaoMeta(row.keys_ciphertext, segredo); if (lidas?.publicKey) return lidas; }
    const keys = criarChavesPush(), keys_ciphertext = cifrarSessaoMeta(keys, segredo);
    if (row) { await manager.banco(manager.db.from("estudio_push_identity").update({ keys_ciphertext }).eq("id", "principal")); return keys; }
    const { error } = await manager.db.from("estudio_push_identity").insert({ id: "principal", keys_ciphertext });
    if (error) { const atual = await manager.banco(manager.db.from("estudio_push_identity").select("*").eq("id", "principal").single()); const lidas = decifrarSessaoMeta(atual.keys_ciphertext, segredo); if (lidas?.publicKey) return lidas; }
    return keys;
  }
  const file = path.join(manager.base.dados, "push-identity.json");
  const row = await lerJSON(file, null); if (row) { const lidas = decifrarSessaoMeta(row.keys_ciphertext, segredo); if (lidas?.publicKey) return lidas; }
  const keys = criarChavesPush(); await gravarJSON(file, { keys_ciphertext: cifrarSessaoMeta(keys, segredo) }); return keys;
}const filas = new Map();
const hash = s => createHash("sha256").update(s).digest("hex");
const falha = (m, status = 400) => Object.assign(Error(m), { status });
export const EVENTOS_ZERNIO = ["post.published", "post.partial", "post.failed", "post.platform.published", "post.platform.failed", "account.connected", "account.disconnected", "analytics.synced", "conversation.started", "lead.received"];
export function assinaturaWebhookValida(raw, signature, secret) {
  if (typeof signature !== "string" || !/^[a-f0-9]{64}$/.test(signature)) return false;
  return timingSafeEqual(Buffer.from(signature, "hex"), createHmac("sha256", secret).update(raw).digest());
}
export function metricasDoPost(p, conta) {
  const alvo = p.platformAnalytics?.find(a => String(a.accountId?._id || a.accountId) === String(conta));
  if (p.platformAnalytics?.length && !alvo) return null;
  if (["pending", "unavailable"].includes(alvo?.syncStatus || p.syncStatus)) return null;
  const n = alvo?.analytics || p.analytics;
  if (typeof n?.views !== "number" || !Number.isFinite(n.views) || n.views < 0) return null;
  const id = alvo?.platformPostId || p.platformPostId || p.id || p._id;
  if (!id) return null;
  return { id: String(id), views: n.views, titulo: String(p.content || p.caption || "Vídeo").slice(0, 100), link: alvo?.platformPostUrl || p.platformPostUrl, atualizadoEm: n.lastUpdated || null, publicadoEm: p.publishedAt || p.timestamp || p.createdAt || null, video: /video|reel/i.test(p.mediaType || "") || p.mediaItems?.some(m => m.type === "video") };
}

export class Notificacoes {
  constructor(estudio, manager, { enviar = enviarPush, agora = Date.now } = {}) {
    this.estudio = estudio; this.manager = manager; this.enviar = enviar; this.agora = agora;
    this.file = path.join(estudio.p.dados, "notificacoes.json");
  }
  async serial(fn) {
    const anterior = filas.get(this.file) || Promise.resolve();
    const r = anterior.catch(() => {}).then(fn); filas.set(this.file, r);
    try { return await r; } finally { if (filas.get(this.file) === r) filas.delete(this.file); }
  }
  async config() {
    const d = await lerJSON(this.file, {}) || {};
    return { ...d, subscriptions: d.subscriptions || [], preferencias: { ...PREFERENCIAS_PADRAO, ...d.preferencias }, estadoAlertas: d.estadoAlertas || {}, historico: d.historico || [], entregas: d.entregas || [], recebidos: d.recebidos || {}, lotes: d.lotes || [] };
  }
  async status() {
    const cfg = await this.config(), keys = await identidadePush(this.manager), conta = await this.estudio.config();
    return { provider: conta.linha, publicKey: keys.publicKey, ativadas: cfg.subscriptions.length > 0, tipos: TIPOS_ALERTA, preferencias: cfg.preferencias, fuso: conta.fuso, ultimaVerificacao: cfg.ultimaVerificacao || null, resumo: cfg.estadoAlertas.resumo || null, avisos: cfg.avisos || [], webhook: cfg.webhook ? { ativo: true, atualizadoEm: cfg.webhook.atualizadoEm, ultimoEvento: cfg.ultimoEvento || null } : { ativo: false }, historico: cfg.historico.slice(-50).reverse(), aviso: "Views do dia são incrementos registrados durante o acompanhamento, sujeitos ao atraso do Zernio. A primeira coleta fixa a base. Servidor ou agendador ativo é necessário; projeções exigem 7 dias completos." };
  }
  async preferencias(valor) {
    const patch = validarPreferencias(valor);
    return this.serial(async () => { const cfg = await this.config(); Object.assign(cfg.preferencias, patch); await gravarJSON(this.file, cfg); return { ok: true, preferencias: cfg.preferencias }; });
  }
  async assinar(subscription, desativar = false) {
    if (!validarSubscription(subscription)) throw falha("Assinatura de notificações inválida.");
    return this.serial(async () => {
      const cfg = await this.config(); cfg.subscriptions = cfg.subscriptions.filter(s => s.endpoint !== subscription.endpoint);
      if (!desativar) { if (cfg.subscriptions.length >= 20) throw falha("Limite de 20 dispositivos atingido."); cfg.subscriptions.push(subscription); }
      // As entregas pendentes consultam as assinaturas atuais antes de enviar.
      await gravarJSON(this.file, cfg); return { ok: true, ativadas: cfg.subscriptions.length > 0 };
    });
  }
  async registrarLote({ ids, falhas = 0 }) {
    if (!Array.isArray(ids) || ids.length > 100 || !Number.isInteger(falhas) || falhas < 0 || falhas > 100) throw falha("Lote inválido.");
    const existentes = new Set((await this.estudio.itens.listar()).map(i => i.id));
    if (ids.some(id => typeof id !== "string" || !existentes.has(id))) throw falha("O lote contém publicações de outra conta ou inexistentes.");
    if (!ids.length && !falhas) return { ok: true };
    return this.serial(async () => { const cfg = await this.config(), unicos = [...new Set(ids)], id = hash(unicos.slice().sort().join("/") + "/" + falhas).slice(0, 24); if (!cfg.lotes.some(l => l.id === id)) cfg.lotes.push({ id, ids: unicos, falhas, em: Date.now() }); cfg.lotes = cfg.lotes.slice(-100); await gravarJSON(this.file, cfg); return { ok: true, id }; });
  }
  urlEvento(evento) {
    const url = this.manager.env.SITE_URL || (this.manager.env.VERCEL_URL ? "https://" + this.manager.env.VERCEL_URL : "https://localhost");
    const u = new URL(evento.url || "/#ajustes", url), sc = this.estudio.scopeContext;
    // As notificações sempre abrem o próprio Estúdio; links de posts ficam no corpo.
    if (u.origin !== new URL(url).origin) return this.urlEvento({ url: "/#feed" });
    if (u.pathname === '/') u.pathname = '/painel';
    if (sc) { u.searchParams.set("integracao", sc.integracao); u.searchParams.set("conta", sc.accountId); }
    return u.pathname + u.search + u.hash;
  }
  async enfileirar(cfg, eventos, ignorar = new Set()) {
    for (const evento of eventos) {
      if (cfg.historico.some(h => h.tag === evento.tag)) continue;
      const payload = { ...evento, url: this.urlEvento(evento) };
      cfg.historico.push({ ...payload, entrega: cfg.subscriptions.length ? "pendente" : "somente no histórico" });
      for (const sub of cfg.subscriptions) {
        if (ignorar.has(sub.endpoint)) continue;   // o mesmo aparelho assinado em mais de uma conta recebe um aviso só
        const id = hash((this.estudio.scopeContext?.integracao || "local") + "/" + (this.estudio.scopeContext?.accountId || "local") + "/" + evento.tag + "/" + sub.endpoint);
        if (!cfg.entregas.some(e => e.id === id)) cfg.entregas.push({ id, endpoint: sub.endpoint, payload, tentativas: 0, proxima: 0 });
      }
    }
    cfg.historico = cfg.historico.slice(-100);
    // Não descarta entregas antigas silenciosamente: ficam visíveis no histórico.
    const expiradas = cfg.entregas.filter(e => this.agora() - Date.parse(e.payload.em) > 3 * 86400_000);
    for (const e of expiradas) { const h = cfg.historico.find(h => h.tag === e.payload.tag); if (h) h.entrega = "expirada"; }
    cfg.entregas = cfg.entregas.filter(e => !expiradas.includes(e));
  }
  async coletar({ somenteViews = false } = {}) {
    const config = await this.estudio.config(), conta = config.contas?.find(a => !this.estudio.scopeContext || a._id === this.estudio.scopeContext.accountId);
    const dados = { agora: this.agora(), somenteViews, porDono: !!this.estudio.scopeContext, fuso: config.fuso, usuario: conta?.username, itens: await this.estudio.itens.listar(), avisos: [] };
    if (!config.chave || !['zernio', 'instagram'].includes(config.linha) || !conta) return { ...dados, demo: true };
    const cli = this.estudio.cliente(config);
    const [saude, metricas, mensagens] = await Promise.allSettled([
      somenteViews ? null : this.estudio.saude(),
      (async () => {
        const posts = [];
        for (let pagina = 1; pagina <= 10; pagina++) {
          const d = await cli.numeros({ plataforma: conta.platform, accountId: conta._id, desde: new Date(Date.now() - 365 * 86400_000).toISOString().slice(0, 10), limite: 100, pagina, rapido: true });
          const lista = d.posts || []; posts.push(...lista);
          const mais = d.pagination?.hasMore ?? (d.pagination?.totalPages ? pagina < d.pagination.totalPages : lista.length === 100);
          if (!mais) return { posts, completa: true };
        }
        return { posts, completa: false };
      })(),
      somenteViews ? null : this.estudio.directConversas(),
    ]);
    if (saude.status === "fulfilled") dados.saude = saude.value?.contas?.find(a => a.id === conta._id);
    else dados.avisos.push("Saúde da conta: " + saude.reason.message);
    if (!somenteViews && conta.isActive === false) dados.saude = { id: conta._id, ok: false, reconectar: true, status: "desconectada", problemas: ["A conta está desconectada no Zernio."] };
    if (metricas.status === "fulfilled") {
      const lista = metricas.value.posts.map(p => metricasDoPost(p, conta._id));
      dados.metricas = lista.filter(Boolean); dados.videos = dados.metricas.filter(p => p.video);
      dados.metricasCompletas = metricas.value.completa && lista.every(Boolean);
      if (!dados.metricasCompletas) dados.avisos.push("Coleta de métricas parcial. Totais do dia e projeções aguardam uma coleta completa.");
    } else dados.avisos.push("Métricas: " + metricas.reason.message);
    if (mensagens.status === "fulfilled" && mensagens.value && !mensagens.value.cursor) dados.naoLidas = mensagens.value.conversas.reduce((n, c) => n + Number(c.nNaoLidas || 0), 0);
    return dados;
  }
  async conferir({ resumoCampanhas = false, somenteViews = false } = {}) {
    // Uma conferência completa em andamento também serve a quem só quer as views; o contrário não.
    if (this.verificando && (somenteViews || !this.verificandoViews)) return this.verificando;
    if (this.verificando) await this.verificando.catch(() => {});
    this.verificandoViews = somenteViews;
    const rodada = (async () => {
      const dados = await this.coletar({ somenteViews }); if (dados.demo) return { ok: true, demo: true };
      return this.serial(async () => {
        const cfg = await this.config(), resultado = avaliarAlertas({ ...dados, lotes: cfg.lotes }, cfg.estadoAlertas, cfg.preferencias);
        // Conferência só de views: vale regravar a conta no banco quando há aviso, dia novo ou vídeo novo. Subida pequena
        // se recalcula sozinha na próxima, a partir da mesma base gravada.
        const a = cfg.estadoAlertas, d = resultado.estado, temNovo = (k) => Object.keys(d[k] || {}).some(id => !Object.hasOwn(a[k] || {}, id));
        const gravar = !somenteViews || resultado.eventos.length > 0 || a.resumo?.dia !== d.resumo?.dia || temNovo("videos") || temNovo("baseViews") || temNovo("emitidos");
        cfg.estadoAlertas = resultado.estado; cfg.ultimaVerificacao = new Date(dados.agora).toISOString(); if (!somenteViews) cfg.avisos = dados.avisos;
        await this.enfileirar(cfg, resultado.eventos); await gravarJSON(this.file, cfg);
        return { ok: true, eventos: resultado.eventos.length, avisos: cfg.avisos, ...(somenteViews ? { novos: resultado.eventos, gravar, fuso: dados.fuso, usuario: dados.usuario, metricas: dados.metricas || null } : {}),
          ...(resumoCampanhas ? { itens: dados.itens.map(i => ({ id: i.id, status: i.status, quando: i.quando, pausado: i.pausado, fonte: i.importacao?.fonte })) } : {}) };
      });
    })().finally(() => { if (this.verificando === rodada) this.verificando = null; });
    this.verificando = rodada;
    return rodada;
  }
  // Aviso montado fora desta conta (total do dono, rodada de campanha, conta sem aparelho): mesma fila e mesma trava por tag.
  async publicar(eventos) {
    return this.serial(async () => {
      const cfg = await this.config();
      if (!cfg.subscriptions.length) return 0;
      const novos = eventos.filter(e => cfg.preferencias[e.tipo] && !cfg.historico.some(h => h.tag === e.tag));
      if (novos.length) { await this.enfileirar(cfg, novos); await gravarJSON(this.file, cfg); }
      return novos.length;
    });
  }
  async avisarCampanhas({ dia, publicacoes, contas, proximo }) {
    if (!publicacoes || !contas) return { ok: true, aviso: false };
    return this.serial(async () => {
      const cfg = await this.config();
      if (!cfg.preferencias.disparo || !cfg.subscriptions.length) return { ok: true, aviso: false };
      const proximoTexto = proximo ? ` Próximo horário: ${proximo.slice(8,10)}/${proximo.slice(5,7)} às ${proximo.slice(11,16)}.` : '';
      const evento = { tipo: 'disparo', tag: `campanhas-${dia}`, title: `${publicacoes} publicaç${publicacoes === 1 ? 'ão' : 'ões'} em ${contas} conta${contas === 1 ? '' : 's'}`, body: `Publicações confirmadas nas contas conectadas ao seu perfil em ${dia.slice(8,10)}/${dia.slice(5,7)}.${proximoTexto}`, url: '/#semana', em: new Date().toISOString() };
      const jaExiste = cfg.historico.some(h => h.tag === evento.tag);
      await this.enfileirar(cfg, [evento]); await gravarJSON(this.file, cfg);
      return { ok: true, aviso: !jaExiste };
    });
  }
  // Um perfil terminou (foto, bio, nome e @ aplicados): enfileira o push para os aparelhos assinados. Limite de 30 a cada 10 minutos.
  async perfilPronto({ titulo, corpo } = {}) {
    titulo = String(titulo || "").replace(/\s+/g, " ").trim().slice(0, 80); corpo = String(corpo || "").replace(/\s+/g, " ").trim().slice(0, 240);
    if (!titulo) throw falha("Informe o título do aviso.");
    return this.serial(async () => {
      const cfg = await this.config();
      if (!cfg.subscriptions.length) return { ok: true, entregue: false, motivo: "sem-assinatura" };
      if (!cfg.preferencias.perfil) return { ok: true, entregue: false, motivo: "desligado" };
      const recentes = cfg.historico.filter(h => h.tipo === "perfil" && Date.now() - Date.parse(h.em) < 600_000).length;
      if (recentes >= 30) return { ok: true, entregue: false, motivo: "limite" };
      await this.enfileirar(cfg, [{ tipo: "perfil", tag: `perfil-${randomUUID()}`, title: titulo, body: corpo, em: new Date().toISOString(), url: "/#clonador" }]);
      await gravarJSON(this.file, cfg); return { ok: true, entregue: true };
    });
  }
  // Venda por Pix pago: um push por aparelho. A mesma venda (tag) nunca é avisada duas vezes na mesma conta.
  async vendaPaga({ tag, titulo, corpo, jaAvisados = new Set() } = {}) {
    titulo = String(titulo || "").replace(/\s+/g, " ").trim().slice(0, 80); corpo = String(corpo || "").replace(/\s+/g, " ").trim().slice(0, 240);
    if (!titulo || !/^venda:[\w-]{6,80}$/.test(String(tag || ""))) throw falha("Venda inválida para aviso.");
    return this.serial(async () => {
      const cfg = await this.config();
      if (!cfg.subscriptions.length) return { ok: true, entregue: false, motivo: "sem-assinatura" };
      if (!cfg.preferencias.venda) return { ok: true, entregue: false, motivo: "desligado" };
      if (cfg.historico.some(h => h.tag === tag)) return { ok: true, entregue: false, motivo: "repetida" };
      await this.enfileirar(cfg, [{ tipo: "venda", tag, title: titulo, body: corpo, em: new Date().toISOString(), url: "/#painel" }], jaAvisados);
      for (const s of cfg.subscriptions) jaAvisados.add(s.endpoint);
      await gravarJSON(this.file, cfg); return { ok: true, entregue: true };
    });
  }
  async testar() {
    return this.serial(async () => { const cfg = await this.config(); if (!cfg.subscriptions.length) throw falha("Ative os avisos neste dispositivo primeiro.", 409); await this.enfileirar(cfg, [{ tipo: "teste", tag: `teste-${randomUUID()}`, title: "Hydra Scale: teste de notificação", body: "Os avisos desta conta estão configurados.", em: new Date().toISOString(), url: "/#ajustes" }]); await gravarJSON(this.file, cfg); return { ok: true }; });
  }
  async segredoWebhook() {
    const sc = this.estudio.scopeContext;
    if (!sc) throw falha("Selecione uma integração Zernio para conectar os eventos.", 409);
    return createHmac("sha256", await this.manager.segredo()).update(`alertas-v1/${sc.integracao}/${sc.accountId}`).digest("hex");
  }
  async conectarEventos() {
    const sc = this.estudio.scopeContext, config = await this.estudio.config();
    if (config.linha === 'instagram') {
      const result = await this.estudio.cliente(config).conectarEventos();
      await this.serial(async () => { const cfg = await this.config(); cfg.webhook = { id: 'instagram', provider: 'instagram', atualizadoEm: new Date().toISOString() }; await gravarJSON(this.file, cfg); });
      return result;
    }
    if (!sc || !config.chave) throw falha("Selecione uma integração Zernio.", 409);
    const origem = this.manager.env.SITE_URL || (this.manager.env.VERCEL_URL ? "https://" + this.manager.env.VERCEL_URL : "");
    if (!/^https:\/\//.test(origem)) throw falha("Configure SITE_URL com o endereço HTTPS público do Estúdio para receber eventos.", 409);
    return this.serial(async () => {
      const cfg = await this.config(), cli = this.estudio.cliente(config);
      const url = new URL(`/api/zernio-webhook/${encodeURIComponent(sc.integracao)}/${encodeURIComponent(sc.accountId)}`, origem).href;
      // Reconcilia pela URL após timeout ou falha de persistência; não cria endpoints duplicados.
      const endpoints = await cli.listarWebhooks();
      const existente = endpoints.find(w => w.url === url);
      const corpo = { name: `Hydra Scale · ${config.contas?.[0]?.username || sc.accountId}`.slice(0, 50), url, secret: await this.segredoWebhook(), events: EVENTOS_ZERNIO, accountIds: [sc.accountId], isActive: true };
      const d = existente ? await cli.atualizarWebhook(existente._id || existente.id, corpo) : await cli.criarWebhook(corpo);
      const id = d.webhook?._id || d.webhook?.id || existente?._id || existente?.id;
      if (!id) throw falha("O Zernio não confirmou o cadastro dos eventos.", 502);
      cfg.webhook = { id, atualizadoEm: new Date().toISOString() }; await gravarJSON(this.file, cfg); return { ok: true };
    });
  }
  async receber(raw, signature) {
    if (!assinaturaWebhookValida(raw, signature, await this.segredoWebhook())) throw falha("Assinatura do evento inválida.", 401);
    let p; try { p = JSON.parse(raw.toString("utf8")); } catch { throw falha("Evento inválido."); }
    if (typeof p.id !== "string" || p.id.length > 200 || typeof p.event !== "string" || !Number.isFinite(Date.parse(p.timestamp))) throw falha("Evento inválido.");
    const conta = this.estudio.scopeContext.accountId;
    const alvo = p.account?.accountId || p.account?.id;
    if (p.event !== "webhook.test" && (alvo ? alvo !== conta : !p.post?.platforms?.some(a => a.accountId === conta))) return { ok: true, ignorado: true };
    return this.serial(async () => {
      const cfg = await this.config(); if (cfg.recebidos[p.id]) return { ok: true, duplicado: true };
      const agora = Date.now(); cfg.recebidos[p.id] = agora; cfg.ultimoEvento = new Date().toISOString();
      cfg.recebidos = Object.fromEntries(Object.entries(cfg.recebidos).filter(([, t]) => agora - t < 7 * 86400_000));
      const eventos = [], evento = (tipo, tag, title, body) => { if (cfg.preferencias[tipo]) eventos.push({ tipo, tag, title, body, em: new Date().toISOString(), url: tipo === "lead" ? "/#mensagens" : "/#ajustes" }); };
      // Eventos atrasados não revertem o estado mais recente da conta.
      if (["account.connected", "account.disconnected"].includes(p.event) && Date.parse(p.timestamp) >= (cfg.estadoAlertas.saudeEventoEm || 0)) {
        cfg.estadoAlertas.saudeEventoEm = Date.parse(p.timestamp);
        const ruim = p.event === "account.disconnected", antes = !!cfg.estadoAlertas.contaRuim;
        cfg.estadoAlertas.contaRuim = ruim;
        if (ruim !== antes) evento("conta", `conta-evento-${p.id}`, ruim ? "Conta desconectada" : "Conta recuperada", ruim ? "O Zernio confirmou a desconexão. Abra Ajustes para reconectar." : "O Zernio confirmou a reconexão da conta.");
      }
      if (["lead.received", "conversation.started"].includes(p.event)) {
        const sujeito = p.lead?.id || p.lead?._id || p.lead?.leadId || p.conversation?.contactId || p.conversation?.id;
        const chave = `lead-${p.event}-${sujeito}`;
        cfg.leads ||= {};
        if (sujeito && !cfg.leads[chave]) { cfg.leads[chave] = agora; evento("lead", chave, "Novo lead", p.event === "lead.received" ? `Novo lead recebido${p.lead.formName ? ` no formulário ${String(p.lead.formName).slice(0, 100)}` : ""}. Confira no Zernio.` : "Uma nova conversa começou no direct desta conta."); }
        cfg.leads = Object.fromEntries(Object.entries(cfg.leads).filter(([, t]) => agora - t < 90 * 86400_000));
      }
      await this.enfileirar(cfg, eventos); await gravarJSON(this.file, cfg);
      return { ok: true, conferir: p.event === 'analytics.synced' || p.event.startsWith('post.'), sincronizar: p.event.startsWith('post.') };
    });
  }
  async receberInstagram(entry) {
    if (!this.estudio.officialClient || String(entry.id) !== String(await this.estudio.officialClient.accountId())) throw falha('Evento não pertence a esta conta.', 404);
    return this.serial(async () => {
      const cfg = await this.config(), now = Date.now(), events = [];
      cfg.leads ||= {};
      for (const event of entry.messaging || []) {
        const mid = event.message?.mid, sender = String(event.sender?.id || '');
        if (!mid || !sender || sender === String(entry.id) || event.message?.is_echo || cfg.recebidos['ig:' + mid]) continue;
        cfg.recebidos['ig:' + mid] = now;
        if (!cfg.leads['ig:' + sender]) {
          cfg.leads['ig:' + sender] = now;
          if (cfg.preferencias.lead) events.push({ tipo: 'lead', tag: 'ig-lead:' + sender, title: 'Nova conversa no Instagram', body: 'Uma nova pessoa entrou em contato com esta conta.', em: new Date(now).toISOString(), url: '/painel#direct' });
        }
      }
      cfg.ultimoEvento = new Date(now).toISOString();
      cfg.recebidos = Object.fromEntries(Object.entries(cfg.recebidos).filter(([, t]) => now - t < 7 * 86400000));
      cfg.leads = Object.fromEntries(Object.entries(cfg.leads).filter(([, t]) => now - t < 90 * 86400000));
      await this.enfileirar(cfg, events); await gravarJSON(this.file, cfg);
      return { ok: true, events: events.length };
    });
  }
  async entregar() {
    return this.serial(async () => {
      const cfg = await this.config();
      if (!cfg.entregas.length && !this.manager.cloud) return { ok: true };
      const keys = await identidadePush(this.manager), segredo = await this.manager.segredo();
      const sc = this.estudio.scopeContext;
      const subject = this.manager.env.VAPID_SUBJECT || this.manager.env.SITE_URL || "https://localhost";
      let fila = cfg.entregas;
      if (this.manager.cloud) {
        if (!sc) return;
        const escopo = hash(sc.integracao + "/" + sc.accountId);
        if (fila.length) await this.manager.banco(this.manager.db.from("estudio_alerta_entregas").upsert(fila.map(e => ({ id: e.id, escopo, integracao_id: sc.integracao, payload_ciphertext: cifrarSessaoMeta(e, segredo) })), { onConflict: "id", ignoreDuplicates: true }));
        // O banco reserva cada entrega: duas instâncias serverless não enviam simultaneamente.
        const rows = await this.manager.banco(this.manager.db.rpc("estudio_reservar_alertas", { p_escopo: escopo }));
        fila = (rows || []).map(r => ({ ...decifrarSessaoMeta(r.payload_ciphertext, segredo), reserva: r.reserva, tentativas: r.tentativas }));
        cfg.entregas = [];
      }
      for (const e of fila.slice(0, 20)) {
        if (!this.manager.cloud && e.proxima > Date.now()) continue;
        const sub = cfg.subscriptions.find(s => s.endpoint === e.endpoint);
        const ligado = e.payload.tipo === "teste" || cfg.preferencias[e.payload.tipo];
        let situacao = "enviada", erro = null;
        try { if (sub && ligado) await this.enviar(sub, e.payload, keys, subject); else situacao = "cancelada"; }
        catch (err) {
          erro = `HTTP ${Number(err.status) || "indisponível"}`;
          if ([404, 410].includes(err.status)) { cfg.subscriptions = cfg.subscriptions.filter(s => s.endpoint !== e.endpoint); situacao = "assinatura expirada"; }
          else { e.tentativas++; e.proxima = Date.now() + Math.min(3600_000, 30_000 * 2 ** e.tentativas); situacao = e.tentativas >= 7 ? "falhou" : "nova tentativa"; }
        }
        if (this.manager.cloud) await this.manager.banco(this.manager.db.from("estudio_alerta_entregas").update({ estado: situacao === "nova tentativa" ? "pendente" : "concluida", tentativas: e.tentativas, proxima_em: new Date(e.proxima || Date.now()).toISOString(), reserva: null, reservado_ate: null, resultado: situacao }).eq("id", e.id).eq("reserva", e.reserva));
        else if (situacao !== "nova tentativa") cfg.entregas = cfg.entregas.filter(x => x.id !== e.id);
        const h = cfg.historico.find(h => h.tag === e.payload.tag);
        if (h) { h.entrega = situacao; h.erroEntrega = erro; }
      }
      await gravarJSON(this.file, cfg);
      return { ok: true };
    });
  }
}
