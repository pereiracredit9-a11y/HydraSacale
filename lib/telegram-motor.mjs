// Motor do funil do bot de Telegram: lista de etapas executada para cada pessoa (lead).
// Não conhece banco nem HTTP: recebe o cliente do Telegram (`api`) e o gerador de Pix (`pix`), então é testável.
import { randomBytes } from "node:crypto";

export const TIPOS = {
  mensagem: "Mensagem", midia: "Foto / vídeo / áudio", botoes: "Botões", espera: "Espera", pix: "Cobrança Pix", vip: "Liberar grupo VIP",
};
export const LIM = { etapas: 40, texto: 4000, followups: 6, minutosMax: 60 * 24 * 30 };
const MIDIAS = ["foto", "video", "audio", "documento"];
const txt = (v, n) => String(v ?? "").slice(0, n);
const inteiro = (v, min, max, pad) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : pad; };
const idOk = (v) => /^[A-Za-z0-9_-]{1,40}$/.test(String(v || ""));
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const urlHttps = (v) => /^https:\/\/\S{4,1000}$/.test(String(v || "")) ? String(v) : "";

export function normalizarEtapas(lista) {
  const vistos = new Set(), saida = [];
  for (const e of Array.isArray(lista) ? lista.slice(0, LIM.etapas) : []) {
    if (!e || !TIPOS[e.tipo]) continue;
    let id = idOk(e.id) && !vistos.has(e.id) ? e.id : "e" + randomBytes(5).toString("hex"); vistos.add(id);
    const o = { id, tipo: e.tipo };
    if (["mensagem", "botoes", "pix", "vip"].includes(e.tipo)) o.texto = txt(e.texto, LIM.texto);
    if (e.tipo === "midia") {
      o.texto = txt(e.texto, 1024);
      o.midia = { tipo: MIDIAS.includes(e.midia?.tipo) ? e.midia.tipo : "foto", url: urlHttps(e.midia?.url), fileId: txt(e.midia?.fileId, 300).replace(/[^\w-]/g, "") };
    }
    if (e.tipo === "botoes") o.botoes = (Array.isArray(e.botoes) ? e.botoes : []).slice(0, 6).map((b) => ({ texto: txt(b?.texto, 40).trim(), url: urlHttps(b?.url) })).filter((b) => b.texto);
    if (e.tipo === "espera") o.minutos = inteiro(e.minutos, 1, LIM.minutosMax, 10);
    if (e.tipo === "pix") { o.titulo = txt(e.titulo || "Acesso VIP", 80).trim() || "Acesso VIP"; o.centavos = inteiro(e.centavos, 100, 10000000, 1990); }
    if (e.tipo === "botoes" || e.tipo === "pix") {
      o.followups = (Array.isArray(e.followups) ? e.followups : []).slice(0, LIM.followups)
        .map((f) => ({ minutos: inteiro(f?.minutos, 1, LIM.minutosMax, 30), texto: txt(f?.texto, 1000).trim() })).filter((f) => f.texto)
        .sort((a, b) => a.minutos - b.minutos);
    }
    saida.push(o);
  }
  return saida;
}

export function normalizarFluxo(f) {
  return { etapas: normalizarEtapas(f?.etapas), vipDias: inteiro(f?.vipDias, 0, 3650, 0), mensagemExpirou: txt(f?.mensagemExpirou || "Seu acesso ao grupo VIP terminou. Para voltar, envie /start.", 1000) };
}

// Problemas que impedem o funil de funcionar (a tela mostra, o servidor bloqueia ativar sem resolver).
export function problemas(fluxo, bot = {}) {
  const p = [], et = fluxo.etapas || [];
  if (!et.length) p.push("Adicione pelo menos uma etapa ao funil.");
  et.forEach((e, i) => {
    const n = `Etapa ${i + 1} (${TIPOS[e.tipo]})`;
    if (["mensagem", "botoes"].includes(e.tipo) && !e.texto?.trim()) p.push(`${n}: escreva o texto.`);
    if (e.tipo === "midia" && !e.midia.url && !e.midia.fileId) p.push(`${n}: envie o arquivo ou informe o link.`);
    if (e.tipo === "botoes" && !e.botoes.length) p.push(`${n}: adicione ao menos um botão.`);
    if (e.tipo === "vip" && !bot.vip_chat_id) p.push(`${n}: vincule o grupo VIP (envie /vincular CÓDIGO no grupo).`);
  });
  return p;
}

const primeiroNome = (l) => String(l.nome || "").trim().split(/\s+/)[0] || "";
const preencher = (t, l, extra = {}) => String(t || "").replace(/\{(nome|valor|link)\}/g, (_, k) => k === "nome" ? primeiroNome(l) : extra[k] ?? "");
const reais = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export class Motor {
  constructor({ bot, api, pix, agora = () => new Date(), origin = "" }) { Object.assign(this, { bot, api, pix, agora, origin }); this.etapas = bot.fluxo?.etapas || []; }
  iso(ms) { return new Date(ms).toISOString(); }
  novoEstado() { return { i: 0, status: "rodando", feitos: 0, desde: this.iso(+this.agora()) }; }

  // Começa (ou recomeça) o funil de uma pessoa.
  async iniciar(lead) { lead.estado = { ...this.novoEstado(), origem: lead.estado?.origem || "" }; await this.rodar(lead); this.agendar(lead); return lead; }

  async clicar(lead, idx) {
    const e = lead.estado;
    if (e.status !== "clique" || e.i !== idx) return lead; // clique repetido ou de mensagem antiga
    e.i++; e.status = "rodando"; e.feitos = 0; await this.rodar(lead); this.agendar(lead); return lead;
  }

  // O pagamento é sempre confirmado antes de chegar aqui (consulta à NxGate); aqui só se libera o resto do funil.
  async pago(lead, pedido) {
    const e = lead.estado;
    if (e.pago?.includes?.(pedido.id)) return lead;
    e.pago = [...(e.pago || []), pedido.id].slice(-10); e.pedidoId = null;
    e.i = Math.max(e.i, pedido.etapa + 1); e.status = "rodando"; e.feitos = 0; delete e.erro;
    await this.rodar(lead); this.agendar(lead); return lead;
  }

  async rodar(lead) {
    const e = lead.estado;
    try {
      while (e.i < this.etapas.length) {
        const s = this.etapas[e.i], chat = lead.chat_id;
        if (s.tipo === "mensagem") await this.api.enviarTexto(chat, preencher(s.texto, lead));
        else if (s.tipo === "midia") await this.api.enviarMidia(chat, s.midia.tipo, s.midia.fileId || s.midia.url, preencher(s.texto, lead));
        else if (s.tipo === "botoes") {
          await this.api.enviarTexto(chat, preencher(s.texto, lead), { reply_markup: { inline_keyboard: s.botoes.map((b) => b.url ? [{ text: b.texto, url: b.url }] : [{ text: b.texto, callback_data: `c:${e.i}` }]) } });
          if (s.botoes.some((b) => !b.url)) { e.status = "clique"; e.desde = this.iso(+this.agora()); e.feitos = 0; return; }
        } else if (s.tipo === "espera") {
          e.i++; e.status = "espera"; e.retomarEm = this.iso(+this.agora() + s.minutos * 60000); return;
        } else if (s.tipo === "pix") {
          if (!(e.pedidoEtapa === e.i && e.pedidoCodigo)) {
            const r = await this.pix.criar({ bot: this.bot, lead, centavos: s.centavos, etapa: e.i, descricao: s.titulo, origin: this.origin });
            Object.assign(e, { pedidoId: r.pedidoId, pedidoEtapa: e.i, pedidoCodigo: r.codigo });
          }
          await this.enviarPix(lead, s, e.pedidoCodigo);
          e.status = "pix"; e.desde = this.iso(+this.agora()); e.feitos = 0; return;
        } else if (s.tipo === "vip") {
          const horas = 24, conv = await this.api.criarConvite(this.bot.vip_chat_id, { horas, nome: `lead ${lead.id}`.slice(0, 32) });
          e.vipLink = conv.invite_link;
          const dias = this.bot.fluxo.vipDias; e.vipExpiraEm = dias ? this.iso(+this.agora() + dias * 86400000) : null; e.vipRevogado = false;
          await this.api.enviarTexto(lead.chat_id, preencher(s.texto || "Pagamento confirmado! Seu acesso ao grupo VIP:\n{link}\n\nO link serve só para você e expira em 24 horas.", lead, { link: conv.invite_link }));
        }
        e.i++;
      }
      e.status = "fim"; delete e.erro;
    } catch (err) {
      if (err.codigo === 403) { e.status = "bloqueado"; e.erro = "A pessoa bloqueou o bot."; return; }
      e.status = "rodando"; e.erro = String(err.message || err).slice(0, 200); // o relógio (cron) tenta de novo
      e.tentarEm = this.iso(+this.agora() + 120000);
    }
  }

  async enviarPix(lead, s, codigo, lembrete = false) {
    const intro = preencher(s.texto || "Para liberar o acesso, pague o Pix abaixo.\nToque no código para copiar e cole no app do seu banco.", lead, { valor: reais(s.centavos) });
    await this.api.enviarTexto(lead.chat_id, `${esc(lembrete ? "Seu Pix ainda está disponível:" : intro)}\n\n<b>Valor:</b> ${esc(reais(s.centavos))}\n\n<code>${esc(codigo)}</code>`, { parse_mode: "HTML", reply_markup: { inline_keyboard: [[{ text: "✅ Já paguei", callback_data: `p:${lead.estado.i}` }]] } });
  }

  // Chamado pelo relógio: follow-ups, esperas, tentativas e expiração do acesso.
  async tempo(lead) {
    const e = lead.estado, agora = +this.agora();
    try {
      if (e.status === "rodando" && (!e.tentarEm || Date.parse(e.tentarEm) <= agora)) { delete e.tentarEm; await this.rodar(lead); }
      else if (e.status === "espera" && Date.parse(e.retomarEm) <= agora) { e.status = "rodando"; await this.rodar(lead); }
      else if (e.status === "clique" || e.status === "pix") {
        const s = this.etapas[e.i], f = s?.followups?.[e.feitos];
        if (f && agora >= Date.parse(e.desde) + f.minutos * 60000) {
          e.feitos++;
          await this.api.enviarTexto(lead.chat_id, preencher(f.texto, lead));
          if (e.status === "pix" && e.pedidoCodigo) await this.enviarPix(lead, s, e.pedidoCodigo, true);
        }
      }
      if (e.vipExpiraEm && !e.vipRevogado && Date.parse(e.vipExpiraEm) <= agora) {
        e.vipRevogado = true;
        await this.api.removerMembro(this.bot.vip_chat_id, Number(lead.chat_id)).catch(() => {});
        await this.api.enviarTexto(lead.chat_id, this.bot.fluxo.mensagemExpirou).catch(() => {});
      }
    } catch (err) { if (err.codigo === 403) e.status = "bloqueado"; else e.erro = String(err.message || err).slice(0, 200); }
    this.agendar(lead);
    return lead;
  }

  // Quando o relógio precisa olhar esta pessoa de novo (null = nunca, só por evento).
  agendar(lead) {
    const e = lead.estado, c = [];
    if (e.status === "rodando") c.push(e.tentarEm ? Date.parse(e.tentarEm) : +this.agora() + 120000);
    if (e.status === "espera") c.push(Date.parse(e.retomarEm));
    if (e.status === "clique" || e.status === "pix") { const f = this.etapas[e.i]?.followups?.[e.feitos]; if (f) c.push(Date.parse(e.desde) + f.minutos * 60000); }
    if (e.vipExpiraEm && !e.vipRevogado) c.push(Date.parse(e.vipExpiraEm));
    lead.proximo_em = c.length ? this.iso(Math.min(...c)) : null;
  }
}
