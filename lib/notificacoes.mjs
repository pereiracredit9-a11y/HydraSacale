import path from "node:path";
import { lerJSON, gravarJSON } from "./util.mjs";
import { cifrarSessaoMeta, decifrarSessaoMeta } from "./meta-session.mjs";
import { criarChavesPush, enviarPush, validarSubscription } from "./web-push.mjs";

export function marcosDaConta(seguidores = 0) {
  const alvo = Math.max(100, Number(seguidores || 0) * .25), escala = 10 ** Math.floor(Math.log10(alvo));
  const base = Math.ceil(alvo / escala) * escala;
  return { views: [base, base * 2, base * 5, base * 10], dms: Math.max(1, Math.min(10, Math.round(Number(seguidores || 0) / 100))) };
}
export function avaliarNotificacoes(p, estado = {}) {
  const marcos = marcosDaConta(p.seguidores?.total || p.conta?.seguidores), novos = { ...estado, vistas: { ...(estado.vistas || {}) } }, eventos = [];
  const nome = p.conta?.usuario ? "@" + p.conta.usuario : "Sua conta";
  const primeira = !estado.inicializado;
  for (const v of p.videos || [...(p.melhoresVideos || []), ...(p.pioresVideos || [])]) {
    if (v.n?.views == null) continue;
    const maior = marcos.views.filter((m) => v.n.views >= m).at(-1) || 0;
    const antes = novos.vistas[v.id] || 0;
    if (!primeira && maior >= 1000 && maior > antes) eventos.push({ title: `${nome}: vídeo em destaque`, body: `Seu vídeo atingiu ${maior.toLocaleString("pt-BR")} visualizações.`, tag: `video-${v.id}-${maior}`, url: "/#posts" });
    novos.vistas[v.id] = Math.max(antes, maior);
  }
  if (p.dms?.naoLidas != null) {
    const atual = Math.max(0, Number(p.dms.naoLidas) || 0), anterior = estado.naoLidas ?? atual;
    // Keep a snapshot count; summing polling deltas creates phantom notifications.
    novos.pendentes = atual;
    const intervaloOk = !estado.ultimoAvisoDm || Date.now() - Date.parse(estado.ultimoAvisoDm) >= 30 * 60_000;
    const lote = Math.max(5, marcos.dms);
    if (!primeira && intervaloOk && novos.pendentes >= lote) {
      eventos.push({ title: `${nome}: mensagens para responder`, body: `Há ${atual} conversa(s) não lida(s). Confira quando puder.`, tag: `novas-dms-${p.conta?.id || p.conta?.usuario || "conta"}`, url: "/#mensagens" });
      novos.pendentes = 0; novos.ultimoAvisoDm = new Date().toISOString();
    }
    novos.naoLidas = atual;
  }
  novos.inicializado = true;
  return { estado: novos, eventos: eventos.slice(0, 3), marcos };
}
export async function identidadePush(manager) {
  const segredo = await manager.segredo();
  if (manager.cloud) {
    const row = await manager.banco(manager.db.from("estudio_push_identity").select("*").eq("id", "principal").maybeSingle());
    if (row) return decifrarSessaoMeta(row.keys_ciphertext, segredo);
    const keys = criarChavesPush();
    const { error } = await manager.db.from("estudio_push_identity").insert({ id: "principal", keys_ciphertext: cifrarSessaoMeta(keys, segredo) });
    if (error) { const atual = await manager.banco(manager.db.from("estudio_push_identity").select("*").eq("id", "principal").single()); return decifrarSessaoMeta(atual.keys_ciphertext, segredo); }
    return keys;
  }
  const file = path.join(manager.base.dados, "push-identity.json");
  const row = await lerJSON(file, null); if (row) return decifrarSessaoMeta(row.keys_ciphertext, segredo);
  const keys = criarChavesPush(); await gravarJSON(file, { keys_ciphertext: cifrarSessaoMeta(keys, segredo) }); return keys;
}
export class Notificacoes {
  constructor(estudio, manager) { this.estudio = estudio; this.manager = manager; this.file = path.join(estudio.p.dados, "notificacoes.json"); }
  async config() { return await lerJSON(this.file, { subscriptions: [], estado: {} }) || { subscriptions: [], estado: {} }; }
  async status() { const cfg = await this.config(), keys = await identidadePush(this.manager); return { publicKey: keys.publicKey, ativadas: cfg.subscriptions.length > 0, marcos: marcosDaConta((await this.estudio.estado()).contas?.[0]?.seguidores), aviso: "O servidor precisa estar ativo para enviar atualizações." }; }
  async assinar(subscription, desativar = false) {
    if (!validarSubscription(subscription)) throw Object.assign(new Error("Assinatura de notificações inválida."), { status: 400 });
    const cfg = await this.config(); cfg.subscriptions = cfg.subscriptions.filter((s) => s.endpoint !== subscription.endpoint);
    if (!desativar) cfg.subscriptions.push(subscription);
    await gravarJSON(this.file, cfg); return { ok: true, ativadas: cfg.subscriptions.length > 0 };
  }
  async conferir() {
    if (this.verificando) return;
    const cfg = await this.config(); if (!cfg.subscriptions.length) return;
    this.verificando = true;
    try {
      const p = await this.estudio.panorama(), resultado = avaliarNotificacoes(p, cfg.estado);
      const keys = await identidadePush(this.manager), url = this.manager.env.SITE_URL || (this.manager.env.VERCEL_URL ? "https://" + this.manager.env.VERCEL_URL : "https://localhost");
      const subject = this.manager.env.VAPID_SUBJECT || url;
      for (const evento of resultado.eventos) for (const sub of [...cfg.subscriptions]) {
        if (this.estudio.scopeContext) { const sc = this.estudio.scopeContext; const u = new URL(evento.url, url); u.searchParams.set("integracao", sc.integracao); u.searchParams.set("conta", sc.accountId); evento.url = u.pathname + u.search + u.hash; }
        try { await enviarPush(sub, evento, keys, subject); }
        catch (e) { if ([404, 410].includes(e.status)) cfg.subscriptions = cfg.subscriptions.filter((s) => s.endpoint !== sub.endpoint); else throw e; }
      }
      cfg.estado = resultado.estado; cfg.ultimaVerificacao = new Date().toISOString(); await gravarJSON(this.file, cfg);
    } finally { this.verificando = false; }
  }
}
