import {ehMidiaPagamento} from '../public/js/telegram-pagamento-capturado.mjs';
import {normalizarEntregavel,problemasEntregavel} from '../public/js/telegram-entregavel.mjs';
import {enviarEntregavel} from './telegram-entregavel.mjs';
import {normalizarRecebimento} from './telegram-payment-choice.mjs';
import {localeDe,emOutraMoeda,dinheiro,frase,mensagemCobranca} from '../public/js/telegram-idiomas.mjs';
// Motor do funil do bot de Telegram.
// A configuração de um fluxo (versão 2) é dividida em seções — boas-vindas, prévias, planos, order bump, upsell,
// downsell, packs e assinatura — e `compilar` a transforma numa lista de etapas executada para cada pessoa (lead).
// Não conhece banco nem HTTP: recebe o cliente do Telegram (`api`) e o gerador de Pix (`pix`), então é testável.
import { randomBytes } from "node:crypto";
import {idsDeMidia} from './telegram-media.mjs';
import {registrarFollowup} from './telegram-dados.mjs';
import { ehGrafo, normalizarGrafoConfig, compilarGrafo, problemasGrafo, temPix } from "./telegram-grafo.mjs";

export const TIPOS = {
  mensagem: "Mensagem", midia: "Foto / vídeo / áudio", botoes: "Botões", espera: "Espera", pix: "Cobrança Pix", vip: "Liberar grupo VIP",
  ofertas: "Planos e packs", oferta: "Oferta extra",
};
export const LIM = { etapas: 40, texto: 4000, followups: 6, segundosMax: 60 * 60 * 24 * 30, minutosMax: 60 * 24 * 30, planos: 8, packs: 8, midias: 10, passos: 15 };
const MIDIAS = ["foto", "video", "audio", "documento"];
const EXPIROU = "Seu acesso ao grupo VIP terminou. Para voltar, envie /start.";
const txt = (v, n) => String(v ?? "").slice(0, n);
const inteiro = (v, min, max, pad) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : pad; };
const idOk = (v) => /^[A-Za-z0-9_-]{1,40}$/.test(String(v || ""));
const novoId = (p = "e") => p + randomBytes(5).toString("hex");
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const urlHttps = (v) => /^https:\/\/\S{4,1000}$/.test(String(v || "")) ? String(v) : "";
const arr = (v) => Array.isArray(v) ? v : [];

function midiaDe(m) { const ids=idsDeMidia(m);return { tipo: MIDIAS.includes(m?.tipo) ? m.tipo : "foto", url: urlHttps(m?.url), fileId: txt(m?.fileId, 300).replace(/[^\w-]/g, ""), origem: urlHttps(m?.origem),...(Object.keys(ids).length?{fileIds:ids}:{}) }; }
const midiasDe = (l) => arr(l).slice(0, LIM.midias).map(midiaDe).filter((m) => m.url || m.fileId);
const followupsDe = (l) => arr(l).slice(0, LIM.followups)
  .map((f) => { const segundos = segDe(f, 1800); return { segundos, minutos: Math.ceil(segundos / 60), texto: txt(f?.texto, 1000).trim() }; }).filter((f) => f.texto)
  .sort((a, b) => a.segundos - b.segundos);
// Tempo: a unidade guardada é segundos (a tela deixa escolher segundos, minutos, horas ou dias). Fluxos antigos usam "minutos".
const segDe = (o, pad, min = 1) => { const v = o?.segundos != null ? Number(o.segundos) : o?.minutos != null ? Number(o.minutos) * 60 : pad; return Number.isFinite(v) ? Math.min(LIM.segundosMax, Math.max(min, Math.round(v))) : pad; };
const idUnico = (v, vistos, p) => { const id = idOk(v) && !vistos.has(v) ? v : novoId(p); vistos.add(id); return id; };

// ---------- etapas (formato interno e fluxos antigos) ----------
export function normalizarEtapas(lista) {
  const vistos = new Set(), saida = [];
  for (const e of arr(lista).slice(0, LIM.etapas)) {
    if (!e || !TIPOS[e.tipo]||ehMidiaPagamento(e)) continue;
    const o = { id: idUnico(e.id, vistos, "e"), tipo: e.tipo };
    if (["mensagem", "botoes", "pix", "vip"].includes(e.tipo)) o.texto = txt(e.texto, LIM.texto);
    if (e.tipo === "midia") { o.texto = txt(e.texto, 1024); o.midia = midiaDe(e.midia); }
    if (e.tipo === "botoes") o.botoes = arr(e.botoes).slice(0, 6).map((b) => ({ texto: txt(b?.texto, 40).trim(), url: urlHttps(b?.url) })).filter((b) => b.texto);
    if (e.tipo === "espera") { o.segundos = segDe(e, 600); o.minutos = Math.ceil(o.segundos / 60); }
    if (e.tipo === "pix") { o.titulo = txt(e.titulo || "Acesso VIP", 80).trim() || "Acesso VIP"; o.centavos = inteiro(e.centavos, 100, 10000000, 1990); }
    if (e.tipo === "botoes" || e.tipo === "pix") o.followups = followupsDe(e.followups);
    saida.push(o);
  }
  return saida;
}

// ---------- configuração por seção (versão 2) ----------
const extraVazia = () => ({ ativo: false, texto: "", botaoSim: "", botaoNao: "", nome: "", centavos: 1990, entrega: "", midias: [], followups: [] });
const extraDe = (x) => ({
  ativo: x?.ativo === true, texto: txt(x?.texto, 1000), botaoSim: txt(x?.botaoSim, 40), botaoNao: txt(x?.botaoNao, 40), nome: txt(x?.nome, 80).trim(),
  centavos: inteiro(x?.centavos, 100, 10000000, 1990), entrega: txt(x?.entrega, 2000), midias: midiasDe(x?.midias), followups: followupsDe(x?.followups),
});
const passosDe = (l, permitidos) => normalizarEtapas(arr(l).filter((e) => permitidos.includes(e?.tipo))).slice(0, LIM.passos);

export function configVazia() {
  return {
    versao: 2, suporte: "", mensagemExpirou: EXPIROU, boasVindas: [], previas: [],
    oferta: { texto: "", textoPix: "", aoPagar: "", planos: [], packs: [], followups: [], bump: { ativo: false, nome: "", centavos: 990, texto: "", entrega: "", midias: [] } },
    upsell: extraVazia(), downsell: { ...extraVazia(), aposSeg: 0 }, assinatura: { renovar: false, avisoDias: 3, texto: "" },
  };
}

export function normalizarConfig(c) { const r=ehGrafo(c)?normalizarGrafoConfig(c):normalizarConfigV2(c),i=identidadeDe(c?.identidade);Object.assign(r,idiomaDe(c));if(c?.entregavel)r.entregavel=normalizarEntregavel(c.entregavel);const p=normalizarRecebimento(c?.pagamento);if(p)r.pagamento=p;r.fetiche={ativo:c?.fetiche?.ativo===true,atrasoMin:inteiro(c?.fetiche?.atrasoMin,1,3,2),pergunta:txt(c?.fetiche?.pergunta||'Posso te fazer uma pergunta? Você tem algum fetiche ou desejo que gostaria de realizar?',1000).trim(),perguntaValor:txt(c?.fetiche?.perguntaValor||'Entendi. Quanto você pagaria para realizar esse desejo?',1000).trim()};return i?{...r,identidade:i}:r; }
// Idioma e moeda do fluxo (só gravados quando não é o padrão em português e reais).
const idiomaDe=c=>{const l=localeDe(c);return l.idioma==='pt'?{}:{idioma:l.idioma,moeda:l.moeda};};
// Identidade do bot clonado (nome, @ e foto pequena em data URL). Só guarda o que for válido.
const FOTO_OK = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]{20,}$/;
function identidadeDe(i) {
  if (!i || typeof i !== "object") return null;
  const nome = txt(i.nome, 80).trim(), usuario = txt(i.usuario, 40).replace(/^@+/, "").replace(/[^A-Za-z0-9_]/g, ""), foto = typeof i.foto === "string" && i.foto.length <= 90000 && FOTO_OK.test(i.foto) ? i.foto : "";
  const fotoUrl = urlHttps(i.fotoUrl);
  return nome || usuario || foto || fotoUrl ? { nome, usuario, foto, ...(fotoUrl ? { fotoUrl } : {}), respostaImediata: i.respostaImediata === true ? true : i.respostaImediata === false ? false : null } : null;
}
function normalizarConfigV2(c) {
  const r = normalizarConfigV2Base(c), i = identidadeDe(c?.identidade);
  return i ? { ...r, identidade: i } : r;
}
function normalizarConfigV2Base(c) {
  c = c && typeof c === "object" ? c : {};
  const o = c.oferta || {}, vistos = new Set(), b = o.bump || {};
  return {
    versao: 2,
    suporte: (() => { const s = txt(c.suporte, 60).trim().replace(/^@+/, "").replace(/[^\w.]/g, ""); return s ? "@" + s : ""; })(),
    mensagemExpirou: txt(c.mensagemExpirou || EXPIROU, 1000),
    boasVindas: passosDe(c.boasVindas, ["mensagem", "midia", "espera"]),
    previas: passosDe(c.previas, ["mensagem", "midia", "espera"]),
    oferta: {
      texto: txt(o.texto, 1000), textoPix: txt(o.textoPix, 1000), aoPagar: txt(o.aoPagar, 1000),
      planos: arr(o.planos).slice(0, LIM.planos).map((p) => ({ id: idUnico(p?.id, vistos, "p"), nome: txt(p?.nome, 60).trim(), centavos: inteiro(p?.centavos, 100, 10000000, 1990), dias: inteiro(p?.dias, 0, 3650, 30) })),
      packs: arr(o.packs).slice(0, LIM.packs).map((p) => ({ id: idUnico(p?.id, vistos, "k"), nome: txt(p?.nome, 60).trim(), centavos: inteiro(p?.centavos, 100, 10000000, 1990), texto: txt(p?.texto, 2000), midias: midiasDe(p?.midias) })),
      followups: followupsDe(o.followups),
      bump: { ativo: b.ativo === true, nome: txt(b.nome, 80).trim(), centavos: inteiro(b.centavos, 100, 10000000, 990), texto: txt(b.texto, 1000), entrega: txt(b.entrega, 2000), midias: midiasDe(b.midias) },
    },
    upsell: extraDe(c.upsell),
    downsell: { ...extraDe(c.downsell), aposSeg: c.downsell?.aposSeg != null || c.downsell?.apos != null ? segDe({ segundos: c.downsell.aposSeg, minutos: c.downsell.apos }, 0, 0) : 0 },
    assinatura: { renovar: c.assinatura?.renovar === true, avisoDias: inteiro(c.assinatura?.avisoDias, 1, 30, 3), texto: txt(c.assinatura?.texto, 1000) },
  };
}

// Transforma a configuração em etapas executáveis.
export function compilar(cfg) {
  if (ehGrafo(cfg)) return compilarGrafo(cfg);
  const c = normalizarConfigV2(cfg), o = c.oferta, etapas = [...c.boasVindas, ...c.previas];
  if (o.planos.length || o.packs.length) {
    etapas.push({
      id: "oferta", tipo: "ofertas", texto: o.texto, textoPix: o.textoPix, aoPagar: o.aoPagar, followups: o.followups,
      bump: o.bump.ativo ? o.bump : null, aposSeg: c.downsell.ativo ? c.downsell.aposSeg : 0,
      itens: [
        ...o.planos.map((p) => ({ id: p.id, tipo: "acesso", nome: p.nome, centavos: p.centavos, dias: p.dias })),
        ...o.packs.map((k) => ({ id: k.id, tipo: "pack", nome: k.nome, centavos: k.centavos, texto: k.texto, midias: k.midias })),
      ],
    });
  }
  for (const papel of ["upsell", "downsell"]) if (c[papel].ativo) etapas.push({ id: papel, tipo: "oferta", papel, ...c[papel] });
  return { compilado: true, ...idiomaDe(cfg), etapas, vipDias: 0, mensagemExpirou: c.mensagemExpirou, suporte: c.suporte, assinatura: c.assinatura,...(cfg?.entregavel?{entregavel:normalizarEntregavel(cfg.entregavel)}:{}) };
}

// Aceita fluxo antigo (lista de etapas), configuração por seção ou fluxo já compilado.
export function normalizarFluxo(f) {
  if (f?.compilado) return f;
  if (f?.versao === 3) return compilarGrafo(f);
  if (f?.versao === 2) return compilar(f);
  return { etapas: normalizarEtapas(f?.etapas), vipDias: inteiro(f?.vipDias, 0, 3650, 0), mensagemExpirou: txt(f?.mensagemExpirou || EXPIROU, 1000), suporte: "", assinatura: { renovar: false, avisoDias: 3, texto: "" } };
}

export const temCobranca = (fluxo) => ehGrafo(fluxo) ? temPix(fluxo) : (fluxo.etapas || []).some((e) => ["pix", "ofertas", "oferta"].includes(e.tipo));

// Fluxo completo de exemplo (todas as seções preenchidas). Só falta trocar os textos, os preços e enviar as mídias.
export function modeloConfig() {
  const c = configVazia();
  c.boasVindas = normalizarEtapas([
    { tipo: "mensagem", texto: "Oi, {nome}! Que bom ter você aqui. Eu sou a sua porta de entrada para o conteúdo exclusivo." },
    { tipo: "espera", segundos: 5 },
    { tipo: "mensagem", texto: "Em poucos minutos você libera o acesso. Antes, dá uma olhada no que te espera." },
  ]);
  c.previas = normalizarEtapas([
    { tipo: "mensagem", texto: "Amostra do conteúdo: toda semana entram novidades no grupo VIP, com acesso imediato depois do pagamento." },
  ]);
  c.oferta = {
    texto: "Escolha o seu acesso ao grupo VIP:",
    textoPix: "Pague o Pix abaixo. Assim que o banco confirmar, o acesso é liberado automaticamente.",
    aoPagar: "Pagamento confirmado! Entre no grupo VIP por aqui:\n{link}\n\nO link é só seu e expira em 24 horas. Qualquer dúvida, fale com {suporte}.",
    planos: [{ id: "p1", nome: "VIP semanal", centavos: 1990, dias: 7 }, { id: "p2", nome: "VIP mensal", centavos: 4990, dias: 30 }, { id: "p3", nome: "VIP vitalício", centavos: 14990, dias: 0 }],
    packs: [{ id: "k1", nome: "Pack bônus avulso", centavos: 2990, texto: "Obrigado pela compra! O seu pack avulso está liberado. Se quiser mais, é só enviar /start.", midias: [] }],
    followups: [{ minutos: 10, texto: "{nome}, ainda dá tempo de garantir a sua vaga. O Pix continua disponível." }, { minutos: 180, texto: "Última chamada: o Pix está prestes a expirar. Garanta agora." }],
    bump: { ativo: true, nome: "Pack bônus", centavos: 1990, texto: "Quer levar também o Pack bônus por apenas {valor}? Ele entra no mesmo Pix.", entrega: "Aqui está o seu Pack bônus. Aproveite!", midias: [] },
  };
  c.upsell = { ...extraVazia(), ativo: true, nome: "Grupo premium", centavos: 9990, texto: "Compra confirmada. Quer subir de nível? O Grupo premium sai por {valor}, com conteúdo que não está no VIP.", botaoSim: "Quero o Grupo premium", botaoNao: "Agora não", entrega: "Bem-vindo ao Grupo premium! Em instantes você recebe as instruções de acesso.", followups: [{ minutos: 30, texto: "Ainda dá tempo de entrar no Grupo premium, {nome}." }] };
  c.downsell = { ...extraVazia(), ativo: true, nome: "Pacote essencial", centavos: 2990, apos: 60, texto: "Sem problema. Que tal começar pelo Pacote essencial, por apenas {valor}?", botaoSim: "Quero o Pacote essencial", botaoNao: "Não, obrigado", entrega: "Pacote essencial liberado. Aproveite!" };
  c.assinatura = { renovar: true, avisoDias: 3, texto: "O seu acesso VIP vence em breve. Renove agora com o Pix abaixo e continue no grupo." };
  c.mensagemExpirou = "O seu acesso ao grupo VIP terminou. Para voltar, envie /start e escolha um plano.";
  return normalizarConfig(c);
}

// Problemas que impedem o funil de funcionar (a tela mostra, o servidor bloqueia ativar sem resolver).
export function problemas(fluxo, bot = {}) {
  const f = normalizarFluxo(fluxo), p = new Set(), et = f.etapas || [];
  if (f.grafo) return problemasGrafo(f, bot);
  if (!et.length) p.add("Adicione ao menos uma mensagem de boas-vindas ou um plano.");
  et.forEach((e, i) => {
    const n = `Etapa ${i + 1} (${TIPOS[e.tipo]})`;
    if (["mensagem", "botoes"].includes(e.tipo) && !e.texto?.trim()) p.add(`${n}: escreva o texto.`);
    if (e.tipo === "midia" && !e.midia.url && !e.midia.fileId) p.add(`${n}: envie o arquivo ou informe o link.`);
    if (e.tipo === "botoes" && !e.botoes.length) p.add(`${n}: adicione ao menos um botão.`);
    if (e.tipo === "vip" && (!f.entregavel||f.entregavel.modo==='grupo') && !bot.vip_chat_id) p.add(`${n}: vincule o grupo VIP (envie /vincular CÓDIGO no grupo).`);
    if (e.tipo === "ofertas") {
      if (!e.texto.trim()) p.add("Planos: escreva a mensagem que apresenta as opções.");
      for (const it of e.itens) {
        if (!it.nome) p.add("Planos e Packs: dê um nome a cada item.");
        if (it.tipo === "acesso" && (!f.entregavel||f.entregavel.modo==='grupo') && !bot.vip_chat_id) p.add("Planos: vincule o grupo VIP (adicione o bot como administrador e envie /vincular CÓDIGO no grupo).");
        if (it.tipo === "pack" && !it.texto.trim() && !it.midias.length) p.add(`Pack “${it.nome || "sem nome"}”: adicione o texto ou a mídia da entrega.`);
      }
      if (e.bump && (!e.bump.nome || !e.bump.texto.trim())) p.add("Order Bump: preencha o nome e a pergunta.");
      if (e.bump && !e.bump.entrega.trim() && !e.bump.midias.length) p.add("Order Bump: adicione o texto ou a mídia que é entregue.");
    }
    if (e.tipo === "oferta") {
      const nome = e.papel === "upsell" ? "Upsell" : "Downsell";
      if (!e.texto.trim() || !e.nome) p.add(`${nome}: preencha o nome e a mensagem da oferta.`);
      if (!e.entrega.trim() && !e.midias.length) p.add(`${nome}: adicione o texto ou a mídia que é entregue.`);
    }
  });
  for(const erro of problemasEntregavel(f))p.add(erro);
  return [...p];
}

const primeiroNome = (l) => String(l.nome || "").trim().split(/\s+/)[0] || "";
const DIA = 86400000;
const PIX_PADRAO = "Para liberar o acesso, pague o Pix abaixo.\nToque no código para copiar e cole no app do seu banco.";

export class Motor {
  constructor({ bot, api, pix, agora = () => new Date(), origin = "", dormir = (ms) => new Promise((r) => setTimeout(r, ms)),orcamentoMs=8000 }) {
    Object.assign(this, { bot, api, pix, agora, origin, dormir });
    this.f = bot.fluxo || {}; this.etapas = this.f.etapas || [];this.restante=orcamentoMs;
    this.idxDown = this.etapas.findIndex((s) => s.papel === "downsell");
  }
  iso(ms) { return new Date(ms).toISOString(); }
  valor(c) { return dinheiro(this.f, c); }
  textoPagar() { return emOutraMoeda(this.f) ? frase(this.f, "pagar") : PIX_PADRAO; }
  agoraMs() { return +this.agora(); }
  novoEstado() { return { i: 0, status: "rodando", feitos: 0, desde: this.iso(this.agoraMs()) }; }
  p(t, lead, extra = {}) { return String(t || "").replace(/\{(nome|valor|link|suporte)\}/g, (_, k) => k === "nome" ? primeiroNome(lead) : extra[k] ?? (k === "suporte" ? this.f.suporte || "" : "")); }
  conta(e, chave) { const c = (e.cliq ||= {}); if (Object.keys(c).length < 60 || chave in c) c[chave] = (c[chave] || 0) + 1; }

  // Começa (ou recomeça) o funil de uma pessoa.
  async iniciar(lead,{preservar={}}={}) { lead.estado = { ...this.novoEstado(), origem: lead.estado?.origem || "",...preservar }; await this.rodar(lead); this.agendar(lead); return lead; }

  async clicar(lead, idx) {
    const e = lead.estado;
    if (e.status !== "clique" || e.i !== idx) return lead; // clique repetido ou de mensagem antiga
    this.conta(e, "c:" + (this.etapas[idx]?.id || idx));
    e.i++; e.status = "rodando"; e.feitos = 0; await this.rodar(lead); this.agendar(lead); return lead;
  }

  // Escolha no menu de planos/packs ("o:<etapa>:<item>") ou resposta ao upsell/downsell ("o:<etapa>:0" / "o:<etapa>:n").
  async clicarOferta(lead, idx, k) {
    const e = lead.estado, s = this.etapas[idx];
    if (!s || e.status !== "clique" || e.fase !== "menu" || e.i !== idx) return false;
    if (s.tipo === "oferta") {
      const chave = s.papel === "upsell" ? "up" : "down";
      if (k === "n") {
        this.conta(e, chave + ":nao"); e.recusou = s.papel === "upsell"; e.i++; e.status = "rodando"; e.feitos = 0;
        await this.rodar(lead); this.agendar(lead); return true;
      }
      this.conta(e, chave + ":sim");
      return this.gerarPix(lead, s, { id: s.id, nome: s.nome, centavos: s.centavos }, 0, false);
    }
    const item = s.itens?.[Number(k)]; if (!item) return false;
    this.conta(e, "o:" + item.id);
    if (s.bump) {
      e.escolha = Number(k); e.fase = "bump"; e.desde = this.iso(this.agoraMs()); e.feitos = 0;
      try {
        await this.api.enviarTexto(lead.chat_id, this.p(s.bump.texto, lead, { valor: this.valor(s.bump.centavos) }), { reply_markup: { inline_keyboard: [[{ text: frase(this.f, 'bumpSim', { v: this.valor(s.bump.centavos) }), callback_data: `b:${idx}:1` }], [{ text: frase(this.f, 'bumpNao'), callback_data: `b:${idx}:0` }]] } });
      } catch (err) { this.falha(e, err); }
      this.agendar(lead); return true;
    }
    return this.gerarPix(lead, s, item, Number(k), false);
  }

  async clicarBump(lead, idx, v) {
    const e = lead.estado, s = this.etapas[idx];
    if (!s?.bump || e.status !== "clique" || e.fase !== "bump" || e.i !== idx) return false;
    this.conta(e, "bump:" + (v ? "sim" : "nao"));
    return this.gerarPix(lead, s, s.itens[e.escolha], e.escolha, v);
  }

  async gerarPix(lead, s, item, k, comBump) {
    const e = lead.estado, extra = comBump ? s.bump : null, total = item.centavos + (extra?.centavos || 0);
    try {
      const r = await this.pix.criar({ bot: this.bot, lead, centavos: total, etapa: e.i, descricao: (item.nome + (extra ? " + " + extra.nome : "")).slice(0, 80), origin: this.origin });
      delete e.pixTentativa;const pend = (e.pend ||= {}); pend[r.pedidoId] = { etapa: e.i, k, bump: !!extra };
      for (const id of Object.keys(pend).slice(0, -10)) delete pend[id];
      Object.assign(e, { pedidoId: r.pedidoId, pedidoEtapa: e.i, pedidoCodigo: r.codigo, pedidoValor: total, status: "pix", fase: "pix", desde: this.iso(this.agoraMs()), feitos: 0 }); delete e.erro;
      await this.enviarPix(lead, this.p(s.textoPix || this.textoPagar(), lead, { valor: this.valor(total) }), total, r.codigo, e.i);
    } catch (err) {
      if (err.codigo === 403) e.status = "bloqueado";
      else { // não conseguiu gerar o Pix: pede para tentar de novo, mostrando as opções outra vez
        e.erro = String(err.message || err).slice(0, 200); e.status = "clique"; e.fase = "menu";
        await this.api.enviarTexto(lead.chat_id, frase(this.f, "falhaCobranca")).catch(() => {});
        await (s.tipo === "ofertas" ? this.mostrarMenu(lead, s) : this.mostrarOferta(lead, s)).catch(() => {});
      }
    }
    this.agendar(lead); return true;
  }

  // O pagamento é sempre confirmado antes de chegar aqui (consulta à NxGate); aqui só se libera o que foi comprado.
  async pago(lead, pedido) {
    const e = lead.estado;
    if (e.pago?.includes?.(pedido.id)) return lead;
    e.pago = [...(e.pago || []), pedido.id].slice(-10);
    const p = e.pend?.[pedido.id]; if (p) delete e.pend[pedido.id];
    if (e.pedidoId === pedido.id) e.pedidoId = null;
    if (p?.renovar) { // renovação: não mexe na posição do funil
      e.renovPedido = null; e.renovCodigo = null; (e.entregas ||= []).push({ renovar: true });
      try { await this.drenar(lead); } catch (err) { this.falha(e, err); }
      this.agendar(lead); return lead;
    }
    if (p) { (e.entregas ||= []).push(p); e.recusou = false; }
    e.i = Math.max(e.i, pedido.etapa + 1); e.status = "rodando"; e.feitos = 0; delete e.erro; delete e.fase;
    await this.rodar(lead); this.agendar(lead); return lead;
  }

  falha(e, err) {
    if (err.codigo === 403) { e.status = "bloqueado"; e.erro = "A pessoa bloqueou o bot."; return; }
    e.erro = String(err.message || err).slice(0, 200); e.tentarEm = this.iso(this.agoraMs() + 120000);
  }

  async rodar(lead) {
    const e = lead.estado;
    try {
      await this.drenar(lead);
      while (e.i < this.etapas.length) {
        e.max = Math.max(e.max || 0, e.i);
        const s = this.etapas[e.i], chat = lead.chat_id;
        if (s.tipo === "mensagem") await this.api.enviarTexto(chat, this.p(s.texto, lead));
        else if (s.tipo === "midia"&&!ehMidiaPagamento(s)) await this.api.enviarMidia(chat, s.midia.tipo, s.midia.fileId || s.midia.url, this.p(s.texto, lead));
        else if (s.tipo === "botoes") {
          await this.api.enviarTexto(chat, this.p(s.texto, lead), { reply_markup: { inline_keyboard: s.botoes.map((b) => b.url ? [{ text: b.texto, url: b.url }] : [{ text: b.texto, callback_data: `c:${e.i}` }]) } });
          if (s.botoes.some((b) => !b.url)) { e.status = "clique"; e.fase = "menu"; e.desde = this.iso(this.agoraMs()); e.feitos = 0; return; }
        } else if (s.tipo === "espera") {
          const ms = (s.segundos ?? s.minutos * 60) * 1000;
          if (ms <= this.restante) { this.restante-=ms; await this.dormir(ms); e.i++; continue; } // pausa curta: simula "digitando" sem sair do fluxo
          e.i++; e.status = "espera"; e.retomarEm = this.iso(this.agoraMs() + ms); return;
        } else if (s.tipo === "pix") {
          if (!(e.pedidoEtapa === e.i && e.pedidoCodigo)) {
            const r = await this.pix.criar({ bot: this.bot, lead, centavos: s.centavos, etapa: e.i, descricao: s.titulo, origin: this.origin });
            Object.assign(e, { pedidoId: r.pedidoId, pedidoEtapa: e.i, pedidoCodigo: r.codigo, pedidoValor: s.centavos });
          }
          await this.enviarPix(lead, this.p(s.texto || this.textoPagar(), lead, { valor: this.valor(s.centavos) }), s.centavos, e.pedidoCodigo, e.i);
          e.status = "pix"; e.fase = "pix"; e.desde = this.iso(this.agoraMs()); e.feitos = 0; return;
        } else if (s.tipo === "vip") {
          await this.liberarVip(lead, { dias: this.f.vipDias || 0, centavos: 0, nome: "VIP" }, s.texto);
        } else if (s.tipo === "ofertas") { await this.mostrarMenu(lead, s); return; }
        else if (s.tipo === "oferta") {
          if (s.papel === "downsell" && !e.recusou) { e.i++; continue; } // só aparece para quem recusou o upsell ou não pagou a oferta
          await this.mostrarOferta(lead, s); return;
        }
        e.i++;
      }
      e.status = "fim"; delete e.erro; delete e.tentarEm;
    } catch (err) {
      if (err.codigo === 403) { e.status = "bloqueado"; e.erro = "A pessoa bloqueou o bot."; return; }
      e.status = "rodando"; e.erro = String(err.message || err).slice(0, 200); // o relógio (cron) tenta de novo
      e.tentarEm = this.iso(this.agoraMs() + 120000);
    }
  }

  async mostrarMenu(lead, s) {
    const e = lead.estado, agora = this.iso(this.agoraMs());
    const teclado = s.itens.map((it, k) => [{ text: `${it.nome} — ${this.valor(it.centavos)}${it.tipo === "acesso" && it.dias ? ` (${frase(this.f, "dias", { n: it.dias })})` : ""}`.slice(0, 60), callback_data: `o:${e.i}:${k}` }]);
    if (e.ofertaEtapa !== e.i) { e.ofertaEtapa = e.i; e.ofertaDesde = agora; }
    await this.api.enviarTexto(lead.chat_id, this.p(s.texto || frase(this.f, "escolha"), lead), { reply_markup: { inline_keyboard: teclado } });
    Object.assign(e, { status: "clique", fase: "menu", desde: agora, feitos: 0 });
  }

  async mostrarOferta(lead, s) {
    const e = lead.estado, agora = this.iso(this.agoraMs());
    const teclado = [[{ text: (s.botaoSim || frase(this.f, "quero", { v: this.valor(s.centavos) })).slice(0, 60), callback_data: `o:${e.i}:0` }], [{ text: (s.botaoNao || frase(this.f, "agoraNao")).slice(0, 60), callback_data: `o:${e.i}:n` }]];
    await this.api.enviarTexto(lead.chat_id, this.p(s.texto, lead, { valor: this.valor(s.centavos) }), { reply_markup: { inline_keyboard: teclado } });
    Object.assign(e, { status: "clique", fase: "menu", desde: agora, feitos: 0 });
  }

  // Entrega o que foi comprado. A fila só anda depois de cada entrega dar certo (o cron tenta de novo se falhar).
  async drenar(lead) {
    const e = lead.estado;
    while (e.entregas?.length) { await this.entregar(lead, e.entregas[0]); e.entregas.shift(); }
    if (e.entregas) delete e.entregas;
  }

  async entregar(lead, x) {
    const e = lead.estado, chat = lead.chat_id;
    if (x.renovar) return this.renovar(lead);
    const s = this.etapas[x.etapa]; if (!s) return;
    const item = s.tipo === "ofertas" ? s.itens[x.k] : { tipo: "pack", texto: s.entrega, midias: s.midias };
    const enviar = async (texto, midias) => { if (texto) await this.api.enviarTexto(chat, this.p(texto, lead)); for (const m of midias || []) await this.api.enviarMidia(chat, m.tipo, m.fileId || m.url, ""); };
    if (item?.tipo === "acesso") await this.liberarVip(lead, item, s.aoPagar);
    else if (item) await enviar(item.texto, item.midias);
    if (x.bump && s.bump) await enviar(s.bump.entrega, s.bump.midias);
    delete e.erro;
  }

  async liberarVip(lead, { dias, centavos, nome }, texto) {
    if(this.f.entregavel&&!lead.estado.pago?.length)throw Error('A entrega aguarda a confirmação do pagamento.');
    if(await enviarEntregavel({config:this.f,api:this.api,lead,chave:'acesso:'+lead.estado.pago?.at(-1)}))return;
    texto=this.f.entregavel?.texto||texto;
    const e = lead.estado, conv = await this.api.criarConvite(this.bot.vip_chat_id, { horas: 24, nome: `lead ${lead.id}`.slice(0, 32) });
    e.vipLink = conv.invite_link; e.vipExpiraEm = dias ? this.iso(this.agoraMs() + dias * DIA) : null; e.vipRevogado = false; e.avisouRenov = false;
    e.assin = { dias, centavos, nome: String(nome || "VIP").slice(0, 60) };
    await this.api.enviarTexto(lead.chat_id, this.p(texto || frase(this.f, "vipLink", { link: "{link}" }), lead, { link: conv.invite_link }),...(this.f.entregavel?[{reply_markup:{inline_keyboard:[[{text:this.f.entregavel.botao||frase(this.f,'entrarGrupo'),url:conv.invite_link}]]}}]:[]));
  }

  async renovar(lead) {
    const e = lead.estado, a = e.assin; if (!a?.dias) return;
    const agora = this.agoraMs(), base = e.vipRevogado || !e.vipExpiraEm ? agora : Math.max(agora, Date.parse(e.vipExpiraEm));
    e.vipExpiraEm = this.iso(base + a.dias * DIA); e.avisouRenov = false;
    if (e.vipRevogado) { // já tinha sido removido do grupo: manda um convite novo
      const conv = await this.api.criarConvite(this.bot.vip_chat_id, { horas: 24, nome: `lead ${lead.id}`.slice(0, 32) });
      e.vipLink = conv.invite_link; e.vipRevogado = false;
      await this.api.enviarTexto(lead.chat_id, frase(this.f, "renovadaGrupo", { link: conv.invite_link }));
    } else await this.api.enviarTexto(lead.chat_id, frase(this.f, "renovadaAte", { data: new Date(e.vipExpiraEm).toLocaleDateString(localeDe(this.f).local) }));
  }

  async enviarPix(lead, intro, valor, codigo, idx) {
    const m = mensagemCobranca(this.f, intro, valor, codigo, idx);
    await this.api.enviarTexto(lead.chat_id, m.texto, m.opcoes);
  }

  // Chamado pelo relógio: follow-ups, esperas, tentativas, renovação e expiração do acesso.
  async tempo(lead) {
    const e = lead.estado, agora = this.agoraMs(), cfg = this.f.assinatura;
    try {
      if (e.entregas?.length && (!e.tentarEm || Date.parse(e.tentarEm) <= agora)) { delete e.tentarEm; await this.drenar(lead); }
      if (e.status === "rodando" && (!e.tentarEm || Date.parse(e.tentarEm) <= agora)) { delete e.tentarEm; await this.rodar(lead); }
      else if (e.status === "espera" && Date.parse(e.retomarEm) <= agora) { e.status = "rodando"; await this.rodar(lead); }
      else if (e.status === "clique" || e.status === "pix") {
        const s = this.etapas[e.i], f = s?.followups?.[e.feitos];
        if (s?.tipo === "ofertas" && s.aposSeg > 0 && this.idxDown > e.i && e.ofertaDesde && agora >= Date.parse(e.ofertaDesde) + s.aposSeg * 1000) {
          e.recusou = true; e.i = this.idxDown; e.status = "rodando"; e.feitos = 0; await this.rodar(lead); // não pagou a tempo: oferece o downsell
        } else if (f && agora >= Date.parse(e.desde) + f.segundos * 1000) {
          e.feitos++;
          await this.api.enviarTexto(lead.chat_id, this.p(f.texto, lead));
          registrarFollowup(e, agora); // painel de dados: follow-ups automáticos enviados por dia
          if (e.status === "pix" && e.pedidoCodigo) await this.enviarPix(lead, frase(this.f, "aindaDisponivel"), e.pedidoValor || s.centavos, e.pedidoCodigo, e.i);
        }
      }
      if (cfg?.renovar && e.assin?.dias && e.vipExpiraEm && !e.vipRevogado && !e.avisouRenov && agora >= Date.parse(e.vipExpiraEm) - cfg.avisoDias * DIA) await this.avisarRenovacao(lead);
      if (e.vipExpiraEm && !e.vipRevogado && Date.parse(e.vipExpiraEm) <= agora) {
        e.vipRevogado = true;
        await this.api.removerMembro(this.bot.vip_chat_id, Number(lead.chat_id)).catch(() => {});
        await this.api.enviarTexto(lead.chat_id, this.f.mensagemExpirou).catch(() => {});
        if (e.renovPedido && e.renovCodigo) await this.enviarPix(lead, frase(this.f, "voltarRenove"), e.assin.centavos, e.renovCodigo, "r").catch(() => {});
      }
    } catch (err) { this.falha(e, err); }
    this.agendar(lead);
    return lead;
  }

  async avisarRenovacao(lead) {
    const e = lead.estado, a = e.assin; e.avisouRenov = true;
    const r = await this.pix.criar({ bot: this.bot, lead, centavos: a.centavos, etapa: -1, descricao: `Renovação ${a.nome}`.slice(0, 80), origin: this.origin });
    (e.pend ||= {})[r.pedidoId] = { renovar: true }; e.renovPedido = r.pedidoId; e.renovCodigo = r.codigo;
    await this.enviarPix(lead, this.p(this.f.assinatura.texto || frase(this.f, "renovaAviso"), lead, { valor: this.valor(a.centavos) }), a.centavos, r.codigo, "r");
  }

  // Quando o relógio precisa olhar esta pessoa de novo (null = nunca, só por evento).
  agendar(lead) {
    const e = lead.estado, c = [], cfg = this.f.assinatura;
    if (e.entregas?.length) c.push(e.tentarEm ? Date.parse(e.tentarEm) : this.agoraMs() + 120000);
    if (e.status === "rodando") c.push(e.tentarEm ? Date.parse(e.tentarEm) : this.agoraMs() + 120000);
    if (e.status === "espera") c.push(Date.parse(e.retomarEm));
    if (e.status === "clique" || e.status === "pix") {
      const s = this.etapas[e.i], f = s?.followups?.[e.feitos];
      if (f) c.push(Date.parse(e.desde) + f.segundos * 1000);
      if (s?.tipo === "ofertas" && s.aposSeg > 0 && this.idxDown > e.i && e.ofertaDesde) c.push(Date.parse(e.ofertaDesde) + s.aposSeg * 1000);
    }
    if (e.vipExpiraEm && !e.vipRevogado) c.push(Date.parse(e.vipExpiraEm));
    if (cfg?.renovar && e.assin?.dias && e.vipExpiraEm && !e.vipRevogado && !e.avisouRenov) c.push(Date.parse(e.vipExpiraEm) - cfg.avisoDias * DIA);
    lead.proximo_em = c.length ? this.iso(Math.min(...c)) : null;
  }
}
