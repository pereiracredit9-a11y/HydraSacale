// Armazenamento dos bots de Telegram: Supabase na nuvem, arquivo JSON local. Só o servidor acessa.
import path from "node:path";
import { lerJSON, gravarJSON, lerTudo } from "./util.mjs";

const falha = (m) => Object.assign(new Error(m), { status: 503 });
const VAZIO = () => ({ bots: [], leads: [], pedidos: [], fluxos: [], codigos: [], biblioteca: [], mensagens: [] });
const T = { bots: "estudio_telegram_bots", leads: "estudio_telegram_leads", pedidos: "estudio_telegram_pedidos", fluxos: "estudio_telegram_fluxos", codigos: "estudio_telegram_codigos", biblioteca: "estudio_telegram_biblioteca", mensagens: "estudio_telegram_mensagens" };

export class TelegramStore {
  constructor(manager) { this.m = manager; this.file = path.join(manager.base.dados, "telegram-bots.json"); this.fila = Promise.resolve(); }
  async db(q, mig = "010") {
    if (!this.m.db) throw falha("Configure o Supabase administrativo para usar os bots de Telegram.");
    const { data, error } = await q;
    if (error) throw falha("O armazenamento dos bots não está disponível. Aplique supabase/migracao-"+(mig==="027"?"027-telegram-conversas":mig==="012"?"012-telegram-codigos":mig==="011"?"011-telegram-fluxos":"010-telegram")+".sql no Supabase.");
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
    return this.local((d) => { d.bots = d.bots.filter((b) => b.id !== id); d.leads = d.leads.filter((l) => l.bot_id !== id); d.pedidos = d.pedidos.filter((p) => p.bot_id !== id); d.mensagens = d.mensagens.filter((x) => x.bot_id !== id); });
  }

  // Fluxos: o funil vive aqui e pode ser usado por vários bots (bot.fluxo_id).
  fluxos(owner) { return this.nuvem ? this.db(this.m.db.from(T.fluxos).select("*").eq("usuario_id", owner).order("criado_em"), "011") : this.local((d) => d.fluxos.filter((f) => f.usuario_id === owner)); }
  fluxo(id) { return this.nuvem ? this.db(this.m.db.from(T.fluxos).select("*").eq("id", id).maybeSingle(), "011") : this.local((d) => d.fluxos.find((f) => f.id === id) || null); }
  salvarFluxo(row) { return this.nuvem ? this.db(this.m.db.from(T.fluxos).upsert(row, { onConflict: "id" }), "011") : this.local((d) => { const i = d.fluxos.findIndex((f) => f.id === row.id); if (i < 0) d.fluxos.push(row); else d.fluxos[i] = row; }); }
  removerFluxo(id) { return this.nuvem ? this.db(this.m.db.from(T.fluxos).delete().eq("id", id), "011") : this.local((d) => { d.fluxos = d.fluxos.filter((f) => f.id !== id); }); }
  // Códigos de exportação (HYDRA-…): qualquer conta autenticada importa o fluxo pelo código.
  codigo(cod) { return this.nuvem ? this.db(this.m.db.from(T.codigos).select("*").eq("codigo", cod).maybeSingle(), "012") : this.local((d) => d.codigos.find((c) => c.codigo === cod) || null); }
  salvarCodigo(row) { return this.nuvem ? this.db(this.m.db.from(T.codigos).upsert(row, { onConflict: "codigo" }), "012") : this.local((d) => { const i = d.codigos.findIndex((c) => c.codigo === row.codigo); if (i < 0) d.codigos.push(row); else d.codigos[i] = row; }); }
  // Biblioteca da plataforma: fluxos publicados por administradores.
  biblioteca() { return this.nuvem ? this.db(this.m.db.from(T.biblioteca).select("*").order("publicado_em", { ascending: false }), "012") : this.local((d) => [...d.biblioteca].sort((a, b) => String(b.publicado_em).localeCompare(String(a.publicado_em)))); }
  bibItem(id) { return this.nuvem ? this.db(this.m.db.from(T.biblioteca).select("*").eq("id", id).maybeSingle(), "012") : this.local((d) => d.biblioteca.find((b) => b.id === id) || null); }
  salvarBib(row) { return this.nuvem ? this.db(this.m.db.from(T.biblioteca).upsert(row, { onConflict: "id" }), "012") : this.local((d) => { const i = d.biblioteca.findIndex((b) => b.id === row.id); if (i < 0) d.biblioteca.push(row); else d.biblioteca[i] = row; }); }
  removerBib(id) { return this.nuvem ? this.db(this.m.db.from(T.biblioteca).delete().eq("id", id), "012") : this.local((d) => { d.biblioteca = d.biblioteca.filter((b) => b.id !== id); }); }
  // Painel de dados: tudo do dono desde `desde` (null = tudo), paginado — a API corta qualquer consulta em 1000 linhas.
  // Leads: atualizado_em >= desde cobre os criados no período e os que receberam follow-up nele (salvar atualiza a data).
  // Só os campos do estado que o painel usa vêm da nuvem. Devolve { linhas, completo }.
  async leadsParaDados(owner, desde, max = 200000) {
    if (this.nuvem) {
      const data = await this.db(lerTudo(() => { let q = this.m.db.from(T.leads).select("id,bot_id,usuario_id,criado_em,atualizado_em,rmk:estado->rmk,fupDias:estado->fupDias,pago:estado->pago").eq("usuario_id", owner); if (desde) q = q.gte("atualizado_em", desde); return q.order("id"); }, max));
      return { linhas: data.map(({ rmk, fupDias, pago, ...l }) => ({ ...l, estado: { rmk, fupDias, pago } })), completo: data.length < max };
    }
    return this.local((d) => { const linhas = d.leads.filter((l) => l.usuario_id === owner && (!desde || String(l.atualizado_em) >= desde)).map((l) => ({ id: l.id, bot_id: l.bot_id, usuario_id: l.usuario_id, criado_em: l.criado_em, atualizado_em: l.atualizado_em, estado: { rmk: l.estado?.rmk, fupDias: l.estado?.fupDias, pago: l.estado?.pago } })); return { linhas: linhas.slice(0, max), completo: linhas.length < max }; });
  }
  // Pedidos criados OU pagos no período (um Pix de ontem pago hoje é venda de hoje).
  async pedidosParaDados(owner, desde, max = 200000) {
    if (this.nuvem) {
      const data = await this.db(lerTudo(() => { let q = this.m.db.from(T.pedidos).select("id,bot_id,lead_id,usuario_id,etapa,centavos,transaction_id,status,criado_em,pago_em").eq("usuario_id", owner); if (desde) q = q.or(`criado_em.gte."${desde}",pago_em.gte."${desde}"`); return q.order("id"); }, max));
      return { linhas: data, completo: data.length < max };
    }
    return this.local((d) => { const linhas = d.pedidos.filter((p) => p.usuario_id === owner && (!desde || String(p.criado_em) >= desde || (p.pago_em && String(p.pago_em) >= desde))).map((p) => ({ ...p })); return { linhas: linhas.slice(0, max), completo: linhas.length < max }; });
  }
  pedidosDoUsuario(owner, limite = 300) { return this.nuvem ? this.db(this.m.db.from(T.pedidos).select("*").eq("usuario_id", owner).order("criado_em", { ascending: false }).limit(limite)) : this.local((d) => d.pedidos.filter((p) => p.usuario_id === owner).sort((a, b) => b.criado_em.localeCompare(a.criado_em)).slice(0, limite)); }

  lead(botId, chatId) { return this.nuvem ? this.db(this.m.db.from(T.leads).select("*").eq("bot_id", botId).eq("chat_id", String(chatId)).maybeSingle()) : this.local((d) => d.leads.find((l) => l.bot_id === botId && l.chat_id === String(chatId)) || null); }
  leadId(id) { return this.nuvem ? this.db(this.m.db.from(T.leads).select("*").eq("id", id).maybeSingle()) : this.local((d) => d.leads.find((l) => l.id === id) || null); }
  salvarLead(row) { return this.nuvem ? this.db(this.m.db.from(T.leads).upsert(row, { onConflict: "id" })) : this.local((d) => { const i = d.leads.findIndex((l) => l.id === row.id); if (i < 0) d.leads.push(row); else d.leads[i] = row; }); }
  salvarMensagem(row) {
    if (this.nuvem) return this.db(this.m.db.from(T.mensagens).upsert(row, { onConflict: "bot_id,chat_id,direcao,telegram_message_id", ignoreDuplicates: true }), "027");
    return this.local((d) => { if (row.telegram_message_id != null && d.mensagens.some((x) => x.bot_id === row.bot_id && x.chat_id === row.chat_id && x.direcao === row.direcao && x.telegram_message_id === row.telegram_message_id)) return; d.mensagens.push(row); });
  }
  mensagensDoChat(botId, chatId, limite = 100) {
    return this.nuvem ? this.db(this.m.db.from(T.mensagens).select("id,direcao,tipo,texto,criado_em").eq("bot_id", botId).eq("chat_id", String(chatId)).order("telegram_message_id", { ascending: false }).limit(limite), "027").then((xs) => xs.reverse()) : this.local((d) => d.mensagens.filter((x) => x.bot_id === botId && x.chat_id === String(chatId)).sort((a, b) => b.telegram_message_id-a.telegram_message_id).slice(0, limite).reverse());
  }
  leadsDoBot(botId, limite = 200,offset=0) { return this.nuvem ? this.db(this.m.db.from(T.leads).select("*").eq("bot_id", botId).order("atualizado_em", { ascending: false }).range(offset,offset+limite-1)) : this.local((d) => d.leads.filter((l) => l.bot_id === botId).sort((a, b) => b.atualizado_em.localeCompare(a.atualizado_em)).slice(offset, offset+limite)); }
  async todosLeadsDoBot(botId){const lista=[];for(let offset=0;;offset+=500){const parte=await this.leadsDoBot(botId,500,offset);lista.push(...parte);if(parte.length<500)return lista;}}
  async leadsVencidos(ateIso,limite=40){
    if(this.nuvem){const lista=await this.db(this.m.db.from(T.leads).select('*,bot_ativo:estudio_telegram_bots!inner(ativo)').eq('bot_ativo.ativo',true).not('proximo_em','is',null).lte('proximo_em',ateIso).order('proximo_em').limit(limite));return lista.map(({bot_ativo,...lead})=>lead);}
    return this.local(d=>d.leads.filter(l=>l.proximo_em&&l.proximo_em<=ateIso&&d.bots.some(b=>b.id===l.bot_id&&b.ativo)).sort((a,b)=>a.proximo_em.localeCompare(b.proximo_em)).slice(0,limite));
  }
  async reservarLead(lead,agora){
    const ate=new Date(Date.parse(agora)+120000).toISOString();
    if(this.nuvem){const r=await this.db(this.m.db.from(T.leads).update({proximo_em:ate}).eq('id',lead.id).eq('proximo_em',lead.proximo_em).lte('proximo_em',agora).select('id'));return !!r?.length;}
    return this.local(d=>{const l=d.leads.find(l=>l.id===lead.id);if(!l||l.proximo_em!==lead.proximo_em||!l.proximo_em||l.proximo_em>agora)return false;l.proximo_em=ate;return true;});
  }

  pedido(id) { return this.nuvem ? this.db(this.m.db.from(T.pedidos).select("*").eq("id", id).maybeSingle()) : this.local((d) => d.pedidos.find((p) => p.id === id) || null); }
  pedidoTransacao(botId, tx) { return this.nuvem ? this.db(this.m.db.from(T.pedidos).select("*").eq("bot_id", botId).eq("transaction_id", tx).maybeSingle()) : this.local((d) => d.pedidos.find((p) => p.bot_id === botId && p.transaction_id === tx) || null); }
  pedidoPorTransacoes(lista) { return this.nuvem ? this.db(this.m.db.from(T.pedidos).select("*").in("transaction_id", lista).limit(1).maybeSingle()) : this.local((d) => d.pedidos.find((p) => lista.includes(p.transaction_id)) || null); }
  pedidosDoBot(botId, limite = 200) { return this.nuvem ? this.db(this.m.db.from(T.pedidos).select("*").eq("bot_id", botId).order("criado_em", { ascending: false }).limit(limite)) : this.local((d) => d.pedidos.filter((p) => p.bot_id === botId).sort((a, b) => b.criado_em.localeCompare(a.criado_em)).slice(0, limite)); }
  salvarPedido(row) { return this.nuvem ? this.db(this.m.db.from(T.pedidos).upsert(row, { onConflict: "id" })) : this.local((d) => { const i = d.pedidos.findIndex((p) => p.id === row.id); if (i < 0) d.pedidos.push(row); else d.pedidos[i] = row; }); }
  // true só para quem de fato mudou de "esperando" para "pago" (evita liberar o acesso duas vezes).
  async confirmarPedido(id, pagoEm) {
    if (this.nuvem) { const r = await this.db(this.m.db.from(T.pedidos).update({ status: "paid", pago_em: pagoEm }).eq("id", id).neq("status", "paid").select("id")); return !!r?.length; }
    return this.local((d) => { const p = d.pedidos.find((x) => x.id === id); if (!p || p.status === "paid") return false; p.status = "paid"; p.pago_em = pagoEm; return true; });
  }
}
