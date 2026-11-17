// Armazenamento dos bots de Telegram: Supabase na nuvem, arquivo JSON local. Só o servidor acessa.
import path from "node:path";
import { lerJSON, gravarJSON } from "./util.mjs";

const falha = (m) => Object.assign(new Error(m), { status: 503 });
const VAZIO = () => ({ bots: [], leads: [], pedidos: [] });
const T = { bots: "estudio_telegram_bots", leads: "estudio_telegram_leads", pedidos: "estudio_telegram_pedidos" };

export class TelegramStore {
  constructor(manager) { this.m = manager; this.file = path.join(manager.base.dados, "telegram-bots.json"); this.fila = Promise.resolve(); }
  async db(q) {
    if (!this.m.db) throw falha("Configure o Supabase administrativo para usar os bots de Telegram.");
    const { data, error } = await q;
    if (error) throw falha("O armazenamento dos bots não está disponível. Aplique supabase/migracao-010-telegram.sql no Supabase.");
    return data;
  }
  local(fn) {
    const exec = async () => { const d = Object.assign(VAZIO(), await lerJSON(this.file, VAZIO())); const r = await fn(d); await gravarJSON(this.file, d); return r; };
    const p = this.fila.then(exec, exec); this.fila = p.catch(() => {}); return p;
  }
  get nuvem() { return this.m.cloud; }

  bots(owner) { return this.nuvem ? this.db(this.m.db.from(T.bots).select("*").eq("usuario_id", owner).order("criado_em")) : this.local((d) => d.bots.filter((b) => b.usuario_id === owner)); }
  bot(id) { return this.nuvem ? this.db(this.m.db.from(T.bots).select("*").eq("id", id).maybeSingle()) : this.local((d) => d.bots.find((b) => b.id === id) || null); }
  salvarBot(row) { return this.nuvem ? this.db(this.m.db.from(T.bots).upsert(row, { onConflict: "id" })) : this.local((d) => { const i = d.bots.findIndex((b) => b.id === row.id); if (i < 0) d.bots.push(row); else d.bots[i] = row; }); }
  async removerBot(id) {
    if (this.nuvem) return this.db(this.m.db.from(T.bots).delete().eq("id", id));
    return this.local((d) => { d.bots = d.bots.filter((b) => b.id !== id); d.leads = d.leads.filter((l) => l.bot_id !== id); d.pedidos = d.pedidos.filter((p) => p.bot_id !== id); });
  }

  lead(botId, chatId) { return this.nuvem ? this.db(this.m.db.from(T.leads).select("*").eq("bot_id", botId).eq("chat_id", String(chatId)).maybeSingle()) : this.local((d) => d.leads.find((l) => l.bot_id === botId && l.chat_id === String(chatId)) || null); }
  leadId(id) { return this.nuvem ? this.db(this.m.db.from(T.leads).select("*").eq("id", id).maybeSingle()) : this.local((d) => d.leads.find((l) => l.id === id) || null); }
  salvarLead(row) { return this.nuvem ? this.db(this.m.db.from(T.leads).upsert(row, { onConflict: "id" })) : this.local((d) => { const i = d.leads.findIndex((l) => l.id === row.id); if (i < 0) d.leads.push(row); else d.leads[i] = row; }); }
  leadsDoBot(botId, limite = 200) { return this.nuvem ? this.db(this.m.db.from(T.leads).select("*").eq("bot_id", botId).order("atualizado_em", { ascending: false }).limit(limite)) : this.local((d) => d.leads.filter((l) => l.bot_id === botId).sort((a, b) => b.atualizado_em.localeCompare(a.atualizado_em)).slice(0, limite)); }
  leadsVencidos(ateIso, limite = 40) { return this.nuvem ? this.db(this.m.db.from(T.leads).select("*").not("proximo_em", "is", null).lte("proximo_em", ateIso).order("proximo_em").limit(limite)) : this.local((d) => d.leads.filter((l) => l.proximo_em && l.proximo_em <= ateIso).sort((a, b) => a.proximo_em.localeCompare(b.proximo_em)).slice(0, limite)); }

  pedido(id) { return this.nuvem ? this.db(this.m.db.from(T.pedidos).select("*").eq("id", id).maybeSingle()) : this.local((d) => d.pedidos.find((p) => p.id === id) || null); }
  pedidoTransacao(botId, tx) { return this.nuvem ? this.db(this.m.db.from(T.pedidos).select("*").eq("bot_id", botId).eq("transaction_id", tx).maybeSingle()) : this.local((d) => d.pedidos.find((p) => p.bot_id === botId && p.transaction_id === tx) || null); }
  pedidosDoBot(botId, limite = 200) { return this.nuvem ? this.db(this.m.db.from(T.pedidos).select("*").eq("bot_id", botId).order("criado_em", { ascending: false }).limit(limite)) : this.local((d) => d.pedidos.filter((p) => p.bot_id === botId).sort((a, b) => b.criado_em.localeCompare(a.criado_em)).slice(0, limite)); }
  salvarPedido(row) { return this.nuvem ? this.db(this.m.db.from(T.pedidos).upsert(row, { onConflict: "id" })) : this.local((d) => { const i = d.pedidos.findIndex((p) => p.id === row.id); if (i < 0) d.pedidos.push(row); else d.pedidos[i] = row; }); }
  // true só para quem de fato mudou de "esperando" para "pago" (evita liberar o acesso duas vezes).
  async confirmarPedido(id, pagoEm) {
    if (this.nuvem) { const r = await this.db(this.m.db.from(T.pedidos).update({ status: "paid", pago_em: pagoEm }).eq("id", id).neq("status", "paid").select("id")); return !!r?.length; }
    return this.local((d) => { const p = d.pedidos.find((x) => x.id === id); if (!p || p.status === "paid") return false; p.status = "paid"; p.pago_em = pagoEm; return true; });
  }
}
