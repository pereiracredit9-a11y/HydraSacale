import {removerPagamentosCapturados,ehMidiaPagamento} from '../public/js/telegram-pagamento-capturado.mjs';
import {normalizarEntregavel,problemasEntregavel,conectarEntregavel} from '../public/js/telegram-entregavel.mjs';
import {enviarEntregavel} from './telegram-entregavel.mjs';
import {localeDe,emOutraMoeda,frase,mensagemCobranca,configDaCobranca,IDIOMAS} from '../public/js/telegram-idiomas.mjs';
import {prepararCobrancas} from '../public/js/telegram-cobrancas-auto.mjs';
// Fluxo em grafo (versão 3): blocos ligados por portas, como num editor visual. Permite ramificar por botão, esperar a
// resposta digitada da pessoa (com caminho para "não respondeu"), simular "digitando", cobrar por Pix com saídas
// "pago" / "não pagou" e entregar o grupo VIP. Não conhece banco nem HTTP: recebe o cliente do Telegram e o gerador de Pix.
//
// Portas de saída por tipo de bloco:  qualquer = "" (segue)  ·  resposta = "ok" | "tempo"  ·  botoes = id de cada botão  ·  pix = "pago" | "naopago"
import {idsDeMidia} from './telegram-media.mjs';
const MIDIAS = ["foto", "video", "audio", "voz", "documento"];
const TIPOS_G = ["inicio", "mensagem", "midia", "pausa", "digitando", "resposta", "botoes", "pix", "entrega"];
const ACOES = ["typing", "record_voice", "upload_voice", "upload_video", "upload_photo", "upload_document"];
export const LIM_GRAFO = { nos: 600, arestas: 1500, botoes: 12, segundosMax: 60 * 60 * 24 * 30 };
const arr = (v) => Array.isArray(v) ? v : [];
const txt = (v, n) => String(v ?? "").slice(0, n);
const num = (v, min, max, pad) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : pad; };
const idOk = (v) => /^[A-Za-z0-9_-]{1,60}$/.test(String(v || ""));
const urlHttps = (v) => /^https:\/\/\S{4,1500}$/.test(String(v || "")) ? String(v) : "";
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const DIA = 86400000;
// Follow-up automático do Pix quando o funil não tem o caminho "não pagou": lembretes aos 5, 10, 15, 30 e 60 min,
// depois dobrando (2 h, 4 h, 8 h, 16 h); com 1 dia sem pagar, downsell de 50% num Pix novo e mais 2 lembretes.
export const FUP_AUTO_MIN = [5, 10, 15, 30, 60, 120, 240, 480, 960];
export const FUP_DOWN_MIN = 1440, FUP_POS_DOWN_MIN = [60, 360], FUP_DESCONTO = 50;
const FUP_TEXTOS = [
  "{nome}, seu Pix já está gerado. É só copiar o código abaixo e pagar no app do banco: o acesso chega aqui na hora.",
  "Ainda está aí, {nome}? Seu acesso está separado, só esperando o pagamento.",
  "{nome}, falta só o Pix para liberar tudo. Leva menos de 1 minuto.",
  "Seu Pix continua disponível, {nome}. Assim que o banco confirmar, você recebe o acesso automaticamente.",
  "Não quero que você fique de fora, {nome}. O código do Pix está logo abaixo.",
];
const FUP_DOWN_TEXTO = "{nome}, liberei uma condição especial só para você: " + FUP_DESCONTO + "% de desconto. Pagando agora, o acesso chega na hora.";
const FUP_POS_DOWN_TEXTO = "{nome}, o desconto de " + FUP_DESCONTO + "% ainda está valendo. Aproveite enquanto está disponível.";
// Upsell automático: 15 min depois da compra de um plano com prazo, oferece deixar o acesso vitalício (mesmo grupo,
// sem expirar) pelo preço do plano. Só quando o funil não tem um Pix próprio depois do "pago". Um lembrete 3 h depois.
export const UP_APOS_MIN = 15, UP_LEMBRETE_MIN = 180;
// Cadência do upsell automático: 10/20/30/60/120/240 min, 8 h e 16 h (para antes das 24 h).
export const UP_AUTO_MIN = [10, 20, 30, 60, 120, 240, 480, 960];
const UP_TEXTO = "{nome}, seu acesso já está liberado! 🎉\nQuer ficar para sempre, sem precisar renovar? Deixe seu acesso VITALÍCIO agora: condição só para quem acabou de entrar.";
const UP_LEMBRETE = "{nome}, a condição para deixar seu acesso vitalício ainda está aberta. Depois ela some.";
const UP_LEMBRETES = [
  "{nome}, a condição para deixar seu acesso vitalício ainda está aberta. Depois ela some.",
  "{nome}, o Pix do acesso vitalício é o mesmo de antes — pagando ele, você nunca mais renova.",
  "{nome}, acesso vitalício sem renovação: o Pix continua valendo por aqui.",
  "{nome}, essa é a última chamada do acesso vitalício antes de a condição fechar.",
];
const UP_OK = "Pronto, {nome}! Seu acesso agora é vitalício. Aproveite 💜";
const PIX_PADRAO = "Para liberar o acesso, pague o Pix abaixo.\nToque no código para copiar e cole no app do seu banco.";
export const ehGrafo = (c) => c?.versao === 3 || (c?.compilado && !!c?.grafo);

// ---------- normalização ----------
export function normalizarGrafoConfig(c) {
  c=removerPagamentosCapturados(c);
  const g = c?.grafo || {}, vistos = new Set(), nos = [];
  for (const n of arr(g.nos).slice(0, LIM_GRAFO.nos)) {
    if (!n || !TIPOS_G.includes(n.tipo) || !idOk(n.id) || vistos.has(n.id)) continue;
    vistos.add(n.id);
    const o = { id: String(n.id), tipo: n.tipo, x: num(n.x, -100000, 100000, 0), y: num(n.y, -100000, 100000, 0) };
    if (n.tipo === "mensagem") o.texto = txt(n.texto, 4096);
    if (n.tipo === "midia") { o.midia = { tipo: MIDIAS.includes(n.midia?.tipo) ? n.midia.tipo : "foto", url: urlHttps(n.midia?.url), fileId: txt(n.midia?.fileId, 300).replace(/[^\w-]/g, ""), origem: urlHttps(n.midia?.origem), nome: txt(n.midia?.nome, 120) }; o.texto = txt(n.texto, 1024); }
    if(n.tipo==='midia'){const ids=idsDeMidia(n.midia);if(Object.keys(ids).length)o.midia.fileIds=ids;}
    if (n.tipo === "pausa") o.segundos = num(n.segundos, 0, LIM_GRAFO.segundosMax, 5);
    if (n.tipo === "digitando") { o.segundos = num(n.segundos, 0, 60, 3); o.acao = ACOES.includes(n.acao) ? n.acao : "typing"; }
    if (n.tipo === "resposta") { o.texto = txt(n.texto, 1000); o.timeoutSeg = num(n.timeoutSeg, 1, LIM_GRAFO.segundosMax, 60); }
    if (n.tipo === "botoes") {
      const ids = new Set(); o.texto = txt(n.texto, 1000); if(n.timeoutSeg)o.timeoutSeg=num(n.timeoutSeg,1,LIM_GRAFO.segundosMax,60);
      o.botoes = arr(n.botoes).slice(0, LIM_GRAFO.botoes).map((b, i) => { let id = idOk(b?.id) && !ids.has(String(b.id)) ? String(b.id) : "b" + (i + 1); while (ids.has(id)) id += "x"; ids.add(id); return { id, texto: txt(b?.texto, 60).trim(), url: urlHttps(b?.url) }; }).filter((b) => b.texto);
    }
    if (n.tipo === "pix") {
      o.nome = txt(n.nome || "Acesso VIP", 80).trim() || "Acesso VIP"; o.centavos = num(n.centavos, 100, 10000000, 1990);
      const d = Number(n.dias); o.dias = !Number.isFinite(d) || d <= 0 || d > 3650 ? 0 : Math.round(d); // 0 = vitalício
      o.textoAntes = txt(n.textoAntes, 1000); o.naoPagoSeg = num(n.naoPagoSeg, 0, LIM_GRAFO.segundosMax, 0);if(n.preservarPlano===true)o.preservarPlano=true;if(/^[0-9a-f-]{36}$/i.test(n.integracaoId||''))o.integracaoId=n.integracaoId;if(['BRL','USD','EUR','GBP'].includes(n.moeda))o.moeda=n.moeda;if(n.idioma==='pt'||Object.hasOwn(IDIOMAS,n.idioma||''))o.idioma=n.idioma;
    }
    if (n.tipo === "entrega") { o.texto = txt(n.texto, 1000); o.botao = txt(n.botao || "Entrar no grupo", 60).trim() || "Entrar no grupo"; }
    nos.push(o);
  }
  const chaves = new Set(), arestas = [];
  for (const a of arr(g.arestas).slice(0, LIM_GRAFO.arestas)) {
    if (!a || !vistos.has(a.de) || !vistos.has(a.para)) continue;
    const porta = txt(a.porta, 60), k = a.de + "\u0000" + porta; if (chaves.has(k)) continue; chaves.add(k);
    arestas.push({ de: String(a.de), para: String(a.para), porta });
  }
  const inicio = vistos.has(g.inicio) ? g.inicio : nos.find((n) => n.tipo === "inicio")?.id || nos[0]?.id || "";
  const sup = txt(c?.suporte, 60).trim().replace(/^@+/, "").replace(/[^\w.]/g, "");
  // Cadência do follow-up automático do Pix: lista de minutos, crescente, até 24 h.
  const minutosFup = arr(c?.followupMinutos).map((n) => Math.round(Number(n))).filter((n) => Number.isFinite(n) && n >= 1 && n <= 1440)
    .sort((a, b) => a - b).filter((n, i, l) => i === 0 || n !== l[i - 1]).slice(0, 12);
  // Cadência do upsell (minutos, crescente, no máximo 24 h).
  const minutosUp = arr(c?.upsellMinutos).map((n) => Math.round(Number(n))).filter((n) => Number.isFinite(n) && n >= 1 && n <= 1440)
    .sort((a, b) => a - b).filter((n, i, l) => i === 0 || n !== l[i - 1]).slice(0, 12);
  return conectarEntregavel(prepararCobrancas({ versao: 3, suporte: sup ? "@" + sup : "", mensagemExpirou: txt(c?.mensagemExpirou || "Seu acesso ao grupo VIP terminou. Para voltar, envie /start.", 1000), ...(c?.entregavel?{entregavel:normalizarEntregavel(c.entregavel)}:{}),...(c?.followupAuto===false?{followupAuto:false}:{}),...(minutosFup.length?{followupMinutos:minutosFup}:{}),...(minutosUp.length?{upsellMinutos:minutosUp}:{}),...(c?.upsellAuto===false?{upsellAuto:false}:{}),grafo: { inicio, nos, arestas } }));
}
export const compilarGrafo = (c) => { const n = normalizarGrafoConfig(c); const l = localeDe(c); return { compilado: true, ...(l.idioma === 'pt' ? {} : { idioma: l.idioma, moeda: l.moeda }), etapas: [], vipDias: 0, mensagemExpirou: n.mensagemExpirou, suporte: n.suporte, assinatura: { renovar: false, avisoDias: 3, texto: "" }, grafo: n.grafo,...(n.entregavel?{entregavel:n.entregavel}:{}),...(n.followupAuto===false?{followupAuto:false}:{}),...(n.followupMinutos?{followupMinutos:n.followupMinutos}:{}),...(n.upsellMinutos?{upsellMinutos:n.upsellMinutos}:{}),...(n.upsellAuto===false?{upsellAuto:false}:{}) }; };
export const temPix = (f) => arr(f?.grafo?.nos).some((n) => n.tipo === "pix");

// Rótulo curto de um bloco (para listas e mensagens de erro).
export const rotuloNo = (n) => ({ inicio: "Início", mensagem: "Mensagem", midia: "Mídia", pausa: "Pausa", digitando: "Digitando", resposta: "Espera resposta", botoes: "Botões", pix: "Pix", entrega: "Entrega do grupo" }[n.tipo] || n.tipo);

export function problemasGrafo(f, bot = {}) {
  const g = f.grafo || { nos: [], arestas: [] }, p = new Set();
  if (!g.nos.length || !g.inicio) return ["O fluxo está vazio."];
  let semTexto = 0, semArquivo = 0, semBotao = 0;
  for (const n of g.nos) {
    if (n.tipo === "mensagem" && !n.texto.trim()) semTexto++;
    if (n.tipo === "midia" && !n.midia.fileId && !n.midia.url) semArquivo++;
    if (n.tipo === "botoes" && (!n.texto.trim() || !n.botoes.length)) semBotao++;
    if (n.tipo === "entrega" && (!f.entregavel||f.entregavel.modo==='grupo') && !bot.vip_chat_id) p.add("Entrega do grupo: vincule o grupo VIP (adicione o bot como administrador e envie /vincular CÓDIGO no grupo).");
  }
  if (semTexto) p.add(`${semTexto} mensagem(ns) sem texto: preencha ou remova.`);
  if (semArquivo) p.add(`${semArquivo} mídia(s) sem arquivo ou link.`);
  if (semBotao) p.add(`${semBotao} bloco(s) de botões sem texto ou sem botões.`);
  if (!g.nos.some((n) => n.tipo === "pix")) p.add("O fluxo não tem nenhum bloco de Pix: ninguém conseguiria pagar.");
  for(const erro of problemasEntregavel(f))p.add(erro);
  return [...p];
}

// ---------- motor ----------
export class MotorGrafo {
  constructor({ bot, api, pix, agora = () => new Date(), origin = "", dormir = (ms) => new Promise((r) => setTimeout(r, ms)), orcamentoMs = 25000 }) {
    Object.assign(this, { bot, api, pix, agora, origin, dormir });
    this.f = bot.fluxo || {}; this.g = this.f.grafo || { inicio: "", nos: [], arestas: [] };
    this.ix = new Map(this.g.nos.map((n, i) => [n.id, i])); this.saidas = new Map(this.g.arestas.map((a) => [a.de + "\u0000" + a.porta, a.para]));
    this.restante = orcamentoMs; // quanto tempo desta chamada pode ser gasto dormindo (o resto vira agendamento pelo relógio)
  }
  iso(ms) { return new Date(ms).toISOString(); }
  agoraMs() { return +this.agora(); }
  alvo(id, porta) { return this.saidas.get(id + "\u0000" + porta); }
  no(id) { return this.g.nos[this.ix.get(id)]; }
  // Cadência do follow-up: a do fluxo (10/20/30/60/120/240… até 24 h) ou a padrão.
  fupLista() { const l = arr(this.f.followupMinutos); return l.length ? l : FUP_AUTO_MIN; }
  // Só para Pix em reais, sem caminho "não pagou" no funil e sem o follow-up automático desligado.
  fupAutoAtivo(e) { return e?.status === "pix" && this.f.followupAuto !== false && !emOutraMoeda(configDaCobranca(this.f, this.no(e.no))) && !this.alvo(e.no, "naopago") && !e.fupAuto?.fim && !e.pago?.length; }
  fupAutoProximo(e) {
    const f = e.fupAuto || {}, base = Date.parse(e.desde) || this.agoraMs(), lista = f.down ? FUP_POS_DOWN_MIN : this.fupLista(), k = f.k || 0;
    if (k < lista.length) return base + lista[k] * 60000;
    return f.down ? null : base + FUP_DOWN_MIN * 60000;
  }
  // Cadência do upsell: a do fluxo (10/20/30/60/120/240 min, 8 h e 16 h) ou a padrão.
  upLista() { const l = arr(this.f.upsellMinutos); return l.length ? l : UP_AUTO_MIN; }
  // Próxima oferta: conta a partir do pagamento e para nas 24 h sem interação.
  upsellProximo(e) {
    const u = e?.upAuto; if (!u || u.fim) return null;
    const base = Date.parse(u.base || e.desde) || this.agoraMs(), lista = this.upLista(), k = u.k || 0;
    if (k >= lista.length) return null;
    const quando = base + lista[k] * 60000;
    return quando - base > 24 * 3600000 ? null : quando;
  }
  async fupAuto(lead) {
    const e = lead.estado, f = (e.fupAuto ||= { k: 0 }), lista = f.down ? FUP_POS_DOWN_MIN : this.fupLista(), n = this.no(e.no);
    const base = Date.parse(e.desde) || this.agoraMs(), agora = this.agoraMs();
    if (!f.down && agora - base > 3 * 24 * 3600000) { f.fim = true; return; } // Pix antigo demais: não incomoda quem sumiu há dias
    // atrasado (relógio parado, lead antigo): manda só o lembrete mais recente que já venceu, nunca vários seguidos
    if (!f.down && agora >= base + FUP_DOWN_MIN * 60000) f.k = lista.length; // já passou de 1 dia: direto para o desconto
    while ((f.k || 0) + 1 < lista.length && base + lista[(f.k || 0) + 1] * 60000 <= agora) f.k = (f.k || 0) + 1;
    const txt = (t) => { const r = this.p(t, lead).replace(/^,\s*/, ""); return r.charAt(0).toUpperCase() + r.slice(1); };
    if ((f.k || 0) < lista.length) {
      let intro = txt(f.down ? FUP_POS_DOWN_TEXTO : FUP_TEXTOS[(f.k || 0) % FUP_TEXTOS.length]);
      // 2º lembrete leva uma prévia (vídeo/foto do funil) e o 4º um áudio, quando o funil tem
      if (!f.down && f.k === 1 && await this.enviarMidiaFunil(lead, this.midiaFunil(["video", "foto"]), intro)) intro = txt("{nome}, o código do seu Pix está aqui 👇");
      else if (!f.down && f.k === 3) await this.enviarMidiaFunil(lead, this.midiaFunil(["voz", "audio"]));
      const m = mensagemCobranca(this.f, intro, e.pedidoValor, e.pedidoCodigo, this.ix.get(e.no));
      await this.api.enviarTexto(lead.chat_id, m.texto, m.opcoes); f.k = (f.k || 0) + 1; this.conta(e, "fup:auto"); return;
    }
    if (f.down || !n || n.tipo !== "pix") { f.fim = true; return; }
    // 1 dia sem pagar: Pix novo com desconto (mesmo bloco, então o "pago" segue o caminho normal do funil)
    const centavos = Math.max(100, Math.round((Number(e.pedidoValor) || n.centavos) * (100 - FUP_DESCONTO) / 100));
    await this.enviarMidiaFunil(lead, this.midiaFunil(["video", "foto"], true));
    await this.enviarPix(lead, { ...n, centavos, nome: String(n.nome || "Plano").slice(0, 60) + " · " + FUP_DESCONTO + "% OFF", textoAntes: this.pn(FUP_DOWN_TEXTO, lead), naoPagoSeg: 0 });
    if (e.status === "pix") { e.fupAuto = { k: 0, down: true }; this.conta(e, "fup:downsell"); }
  }
  // Mídia do próprio funil para enriquecer os lembretes (prévia em vídeo/foto, áudio). Ignora comprovantes de pagamento.
  midiaFunil(tipos, ultima = false) {
    const l = (this.g?.nos || []).filter((n) => n.tipo === "midia" && !ehMidiaPagamento(n) && (n.midia?.fileId || n.midia?.url));
    for (const t of tipos) { const x = l.filter((n) => n.midia.tipo === t); if (x.length) return ultima ? x.at(-1) : x[0]; }
    return null;
  }
  async enviarMidiaFunil(lead, n, legenda = "") {
    if (!n) return false;
    try {
      await this.api.acaoChat?.(lead.chat_id, { video: "upload_video", foto: "upload_photo", audio: "upload_voice", voz: "record_voice" }[n.midia.tipo] || "typing")?.catch?.(() => {});
      await this.api.enviarMidia(lead.chat_id, n.midia.tipo, n.midia.fileId || n.midia.url, legenda); return true;
    } catch (err) { if (err.codigo === 403) throw err; return false; }
  }
  // Já existe um Pix depois do "pago" deste bloco? Então o funil tem upsell próprio.
  temPixDepois(no) {
    const fila = [this.alvo(no, "pago")].filter(Boolean), vistos = new Set();
    while (fila.length) { const id = fila.shift(); if (vistos.has(id)) continue; vistos.add(id); const n = this.no(id); if (!n) continue; if (n.tipo === "pix") return true;
      for (const a of this.g.arestas) if (a.de === id) fila.push(a.para); }
    return false;
  }
  planejarUpsell(lead, p) {
    const e = lead.estado, n = this.no(p.no);
    if (this.f.upsellAuto === false || e.upAuto || emOutraMoeda(configDaCobranca(this.f, n)) || !n || n.tipo !== "pix" || !(Number(p.dias) > 0) || !e.vipExpiraEm || this.temPixDepois(p.no)) return;
    e.upAuto = { no: p.no, k: 0, base: this.iso(this.agoraMs()), em: this.iso(this.agoraMs() + this.upLista()[0] * 60000) };
  }
  async upsellAuto(lead) {
    const e = lead.estado, u = e.upAuto, n = u && this.no(u.no), agora = this.agoraMs();
    if (!u || u.fim) return;
    const base = Date.parse(u.base || e.desde) || agora, lista = this.upLista(), k = u.k || 0;
    // Só insiste com o acesso ativo, sem interação e dentro das 24 h.
    if (!n || n.tipo !== "pix" || !e.vipExpiraEm || e.vipRevogado || e.status !== "fim" || agora - base > 24 * 3600000 || k >= lista.length) { u.fim = true; return; }
    if (!k) {
      // Primeira oferta: prévia do funil e o Pix do acesso vitalício.
      await this.enviarMidiaFunil(lead, this.midiaFunil(["video", "foto"], true));
      await this.enviarPix(lead, { ...n, dias: 0, nome: (String(n.nome || "Acesso").slice(0, 60) + " · Vitalício"), textoAntes: this.pn(UP_TEXTO, lead), naoPagoSeg: 0, upAuto: true });
      // Volta para "fim" para o relógio seguir contando os lembretes; se o Pix parou em cadastro, encerra.
      if (e.status === "pix") e.status = "fim";
      else { if (e.status !== "fim") u.fim = true; return; }
      this.conta(e, "up:oferta");
    } else {
      // Lembrete: mesma cobrança, sem gerar outro Pix.
      const variacao = UP_LEMBRETES[(k - 1) % UP_LEMBRETES.length];
      const m = mensagemCobranca(this.f, this.pn(variacao, lead), e.pedidoValor || n.centavos, e.pedidoCodigo, this.ix.get(n.id));
      await this.api.enviarTexto(lead.chat_id, m.texto, m.opcoes); this.conta(e, "up:lembrete");
    }
    u.k = k + 1;
    const prox = this.upsellProximo(e);
    if (prox == null) u.fim = true; else u.em = this.iso(prox);
  }

  // Texto com {nome} que funciona também sem nome ("{nome}, oi" vira "Oi").
  pn(t, lead) { const r = this.p(t, lead).replace(/^,\s*/, ""); return r.charAt(0).toUpperCase() + r.slice(1); }
  p(t, lead) { const nome = String(lead.nome || "").trim().split(/\s+/)[0] || ""; return String(t || "").replace(/\{nome\}/g, nome).replace(/\{suporte\}/g, this.f.suporte || ""); }
  conta(e, chave) { const c = (e.cliq ||= {}); if (Object.keys(c).length < 60 || chave in c) c[chave] = (c[chave] || 0) + 1; }

  async iniciar(lead,{preservar={}}={}) {
    lead.estado = { modo: "grafo", status: "rodando", no: this.g.inicio, desde: this.iso(this.agoraMs()), visitados: 0, origem: lead.estado?.origem || "",...preservar };
    await this.rodar(lead); this.agendar(lead); return lead;
  }

  // Dorme dentro da chamada enquanto couber no orçamento; senão agenda o retorno (o relógio retoma do bloco seguinte).
  async esperar(lead, seg) {
    const e = lead.estado, ms = Math.max(0, seg) * 1000; if (!ms) return false;
    if (ms <= this.restante) { this.restante -= ms; await this.dormir(ms); return false; }
    e.status = "espera"; e.retomarEm = this.iso(this.agoraMs() + ms); return true;
  }

  async rodar(lead) {
    const e = lead.estado, chat = lead.chat_id; let guarda = 0;
    try {
      e.status = "rodando";
      for (;;) {
        if (++guarda > 300) { e.erro = "O fluxo tem um laço sem espera; parei para não repetir sem fim."; e.status = "fim"; return; }
        let n = this.no(e.no); if (!n) { e.status = "fim"; return; }
        e.visitados = (e.visitados || 0) + 1;
        if (n.tipo === "mensagem") { if (n.texto.trim()) await this.api.enviarTexto(chat, this.p(n.texto, lead)); }
        else if (n.tipo === "midia"&&!ehMidiaPagamento(n)) {
          const grupo = this.album(n);
          if (grupo.length > 1) { await this.enviarAlbum(chat, grupo, lead); e.visitados += grupo.length - 1; n = grupo.at(-1); }
          else { const src = n.midia.fileId || n.midia.url; if (src) await this.api.enviarMidia(chat, n.midia.tipo, src, this.p(n.texto, lead)); }
        }
        else if (n.tipo === "pausa" || n.tipo === "digitando") {
          if (n.tipo === "digitando") await this.api.acaoChat?.(chat, n.acao).catch?.(() => {});
          const prox = this.alvo(n.id, ""); if (prox) e.no = prox;
          const agendou = await this.esperar(lead, n.segundos); if (agendou) return;
          if (!prox) { e.status = "fim"; return; }
          continue;
        } else if (n.tipo === "resposta") {
          if (n.texto.trim()) await this.api.enviarTexto(chat, this.p(n.texto, lead));
          Object.assign(e, { status: "resposta", desde: this.iso(this.agoraMs()), limite: this.iso(this.agoraMs() + n.timeoutSeg * 1000) }); return;
        } else if (n.tipo === "botoes") {
          const linhas = n.botoes.map((b, k) => [b.url ? { text: b.texto, url: b.url } : { text: b.texto, callback_data: `n:${this.ix.get(n.id)}:${k}` }]);
          await this.api.enviarTexto(chat, this.p(n.texto, lead) || frase(this.f, "escolha"), { reply_markup: { inline_keyboard: linhas } });
          if (n.botoes.some((b) => !b.url)) { Object.assign(e, { status: "clique", desde: this.iso(this.agoraMs()),limite:n.timeoutSeg&&this.alvo(n.id,"tempo")?this.iso(this.agoraMs()+n.timeoutSeg*1000):null }); return; }
        } else if (n.tipo === "pix") { await this.enviarPix(lead, n); return; }
        else if (n.tipo === "entrega") await this.entregar(lead, n);
        const prox = this.alvo(n.id, ""); if (!prox) { e.status = "fim"; delete e.erro; return; }
        e.no = prox;
      }
    } catch (err) {
      if (err.codigo === 403) { e.status = "bloqueado"; e.erro = "A pessoa bloqueou o bot."; return; }
      e.status = "rodando"; e.erro = String(err.message || err).slice(0, 200); e.tentarEm = this.iso(this.agoraMs() + 120000); // o relógio tenta de novo
    }
  }

  // Mídias seguidas, ligadas direto uma na outra (sem pausa nem outro bloco no meio), saem juntas num álbum, lado a lado,
  // como o Telegram mostra. Fotos e vídeos se juntam; áudio só com áudio e arquivo só com arquivo; voz sai sempre sozinha.
  album(n) {
    const familia = (x) => ({ foto: "visual", video: "visual", audio: "audio", documento: "doc" })[x.midia?.tipo], src = (x) => x.midia?.fileId || x.midia?.url;
    const f = familia(n), grupo = [n]; if (!f || !src(n) || !this.api.enviarAlbum) return grupo;
    for (let atual = n; grupo.length < 10;) {
      const prox = this.no(this.alvo(atual.id, ""));
      if (!prox || prox.tipo !== "midia" || ehMidiaPagamento(prox) || familia(prox) !== f || !src(prox) || grupo.includes(prox)) break;
      grupo.push(prox); atual = prox;
    }
    return grupo;
  }
  async enviarAlbum(chat, grupo, lead) {
    const itens = grupo.map((x) => ({ tipo: x.midia.tipo, midia: x.midia.fileId || x.midia.url, legenda: this.p(x.texto, lead) }));
    try { await this.api.enviarAlbum(chat, itens); }
    catch (err) { // se o Telegram recusar o álbum (ex.: um arquivo não serve para álbum), manda uma por uma como antes
      if (err.codigo === 403 || err.codigo === 429) throw err;
      for (const i of itens) await this.api.enviarMidia(chat, i.tipo, i.midia, i.legenda);
    }
  }

  async enviarPix(lead, n) {
    const e = lead.estado, idx = this.ix.get(n.id);
    const cfg = configDaCobranca(this.f, n), r = await this.pix.criar({ bot: this.bot, lead, centavos: n.centavos, etapa: idx, descricao: n.nome.slice(0, 80), integracaoId:n.integracaoId, origin: this.origin, ...(n.moeda ? { moeda: n.moeda, idioma: n.idioma || '' } : {}) });
    if(r.cadastro){e.status="cadastro";return;}delete e.pixTentativa;
    const pend = (e.pend ||= {}); pend[r.pedidoId] = { no: n.id, etapa: idx, dias: n.dias, nome: n.nome, ...(n.preservarPlano?{preservarPlano:true}:{}), ...(n.upAuto?{upAuto:true}:{}) };
    for (const id of Object.keys(pend).slice(0, -12)) delete pend[id];
    const naoPago = n.naoPagoSeg && this.alvo(n.id, "naopago") ? this.iso(this.agoraMs() + n.naoPagoSeg * 1000) : null;
    Object.assign(e, { pedidoId: r.pedidoId, pedidoCodigo: r.codigo, pedidoValor: n.centavos, status: "pix", desde: this.iso(this.agoraMs()), naoPagoEm: naoPago }); delete e.erro;
    const m = mensagemCobranca(cfg, this.p(n.textoAntes || (emOutraMoeda(cfg) ? frase(cfg, "pagar") : PIX_PADRAO), lead), n.centavos, r.codigo, idx);
    await this.api.enviarTexto(lead.chat_id, m.texto, m.opcoes);
  }

  async entregar(lead, n) {
    const entrega=this.f.entregavel;if(entrega&&!lead.estado.pago?.length)throw Error('A entrega aguarda a confirmação do pagamento.');
    if(await enviarEntregavel({config:this.f,api:this.api,lead,chave:n.id+':'+lead.estado.pago?.at(-1)}))return;
    if(entrega)n={...n,texto:entrega.texto||n.texto,botao:entrega.botao||n.botao};
    const e = lead.estado;
    if (!this.bot.vip_chat_id) throw Object.assign(new Error("Grupo VIP não vinculado."), { codigo: 0 });
    const conv = await this.api.criarConvite(this.bot.vip_chat_id, { horas: 24, nome: `lead ${lead.id}`.slice(0, 32) }), dias = Number(e.dias) || 0;
    e.vipLink = conv.invite_link; e.vipExpiraEm = dias ? this.iso(this.agoraMs() + dias * DIA) : null; e.vipRevogado = false;
    await this.api.enviarTexto(lead.chat_id, this.p(n.texto, lead) || frase(this.f, "vipBotao"), { reply_markup: { inline_keyboard: [[{ text: n.botao, url: conv.invite_link }]] } });
  }

  // Toque num botão do bloco `botoes` ("n:<bloco>:<botão>").
  async clicarNo(lead, idx, k) {
    const e = lead.estado, n = this.g.nos[idx];
    if (!n || n.tipo !== "botoes" || e.status !== "clique" || e.no !== n.id) return false;
    const b = n.botoes[k]; if (!b || b.url) return false;
    this.conta(e, "b:" + b.texto.slice(0, 40));
    delete e.limite; const prox = this.alvo(n.id, b.id) ?? this.alvo(n.id, "");
    if (!prox) { e.status = "fim"; this.agendar(lead); return true; }
    e.no = prox; await this.rodar(lead); this.agendar(lead); return true;
  }

  // A pessoa digitou algo enquanto o fluxo esperava uma resposta.
  async responder(lead, texto) {
    const e = lead.estado; if (e.status !== "resposta") return false;
    e.respondeu = true; e.ultimaResposta = String(texto || "").slice(0, 200); delete e.limite;
    const prox = this.alvo(e.no, "ok") ?? this.alvo(e.no, "");
    if (!prox) { e.status = "fim"; this.agendar(lead); return true; }
    e.no = prox; await this.rodar(lead); this.agendar(lead); return true;
  }

  // O pagamento é confirmado antes de chegar aqui; segue pela porta "pago" do bloco Pix que gerou a cobrança.
  async pago(lead, pedido) {
    const e = lead.estado;
    if (e.pago?.includes?.(pedido.id)) return lead;
    e.pago = [...(e.pago || []), pedido.id].slice(-10);
    const p = e.pend?.[pedido.id]; if (p) delete e.pend[pedido.id];
    if (e.pedidoId === pedido.id) e.pedidoId = null;
    delete e.naoPagoEm; delete e.limite; delete e.erro;
    if (!p) { this.agendar(lead); return lead; }
    if (p.upAuto) { // pagou o upsell vitalício: o acesso para de expirar, sem refazer o caminho do funil
      e.dias = 0; e.planoNome = p.nome; e.vipExpiraEm = null; if (e.upAuto) e.upAuto.fim = true; this.conta(e, "up:pago");
      await this.api.enviarTexto(lead.chat_id, this.pn(UP_OK, lead).replace(/^Pronto, !/, "Pronto!")).catch(() => {});
      this.agendar(lead); return lead;
    }
    if(!p.preservarPlano){e.dias = p.dias; e.planoNome = p.nome;}
    if (e.fupAuto) e.fupAuto.fim = true;
    const prox = this.alvo(p.no, "pago");
    if (!prox) { e.status = "fim"; this.agendar(lead); return lead; }
    e.no = prox; await this.rodar(lead); this.planejarUpsell(lead, p); this.agendar(lead); return lead;
  }

  // Relógio: respostas que não vieram, esperas, "não pagou", tentativas e expiração do acesso.
  async tempo(lead) {
    const e = lead.estado, agora = this.agoraMs(), vencido = (iso) => iso && Date.parse(iso) <= agora; this.agendar(lead);
    try {
      if (e.status === "rodando" && (!e.tentarEm || vencido(e.tentarEm))) { delete e.tentarEm; await this.rodar(lead); }
      else if (e.status === "espera" && vencido(e.retomarEm)) { await this.rodar(lead); }
      else if (e.status === "clique" && vencido(e.limite)) {
        const prox=this.alvo(e.no,"tempo");delete e.limite;if(prox){e.no=prox;await this.rodar(lead);}
      }
      else if (e.status === "resposta" && vencido(e.limite)) {
        const prox = this.alvo(e.no, "tempo") ?? this.alvo(e.no, ""); delete e.limite;
        if (prox) { e.no = prox; await this.rodar(lead); } else e.status = "fim";
      } else if (e.status === "pix" && vencido(e.naoPagoEm)) {
        const prox = this.alvo(e.no, "naopago"); delete e.naoPagoEm;
        if (prox) { e.no = prox; await this.rodar(lead); }
      } else if (this.fupAutoAtivo(e)) {
        const t = this.fupAutoProximo(e);
        if (t == null) e.fupAuto.fim = true; else if (t <= agora) await this.fupAuto(lead);
      }
      if (e.upAuto && !e.upAuto.fim && e.status === "fim") { const upProx = this.upsellProximo(e); if (upProx != null && upProx <= agora) await this.upsellAuto(lead); }
      if (e.vipExpiraEm && !e.vipRevogado && Date.parse(e.vipExpiraEm) <= agora) {
        e.vipRevogado = true;
        await this.api.removerMembro(this.bot.vip_chat_id, Number(lead.chat_id)).catch(() => {});
        await this.api.enviarTexto(lead.chat_id, this.f.mensagemExpirou).catch(() => {});
      }
    } catch (err) {
      if (err.codigo === 403) e.status = "bloqueado"; else { e.erro = String(err.message || err).slice(0, 200); e.tentarEm = this.iso(agoraMs(this) + 120000); }
    }
    this.agendar(lead); return lead;
  }

  agendar(lead) {
    const e = lead.estado, c = [],n=this.no(e.no);
    if(e.status==="pix"&&!e.naoPagoEm&&n?.naoPagoSeg&&this.alvo(n.id,"naopago"))e.naoPagoEm=this.iso((Date.parse(e.desde)||this.agoraMs())+n.naoPagoSeg*1000);
    if(e.status==="clique"&&n?.timeoutSeg&&this.alvo(n.id,"tempo")){e.limite||=this.iso((Date.parse(e.desde)||this.agoraMs())+n.timeoutSeg*1000);c.push(Date.parse(e.limite));}
    if (e.status === "rodando") c.push(e.tentarEm ? Date.parse(e.tentarEm) : this.agoraMs() + 120000);
    if (e.status === "espera") c.push(Date.parse(e.retomarEm));
    if (e.status === "resposta" && e.limite) c.push(Date.parse(e.limite));
    if (e.status === "pix") {c.push(this.agoraMs()+60000);if(e.naoPagoEm)c.push(Date.parse(e.naoPagoEm));if(this.fupAutoAtivo(e)){const t=this.fupAutoProximo(e);if(t!=null)c.push(t);}}
    if (e.vipExpiraEm && !e.vipRevogado) c.push(Date.parse(e.vipExpiraEm));
    if (e.upAuto && !e.upAuto.fim && e.status === "fim") { const upProx = this.upsellProximo(e); if (upProx != null) c.push(upProx); }
    lead.proximo_em = c.length ? this.iso(Math.min(...c)) : null;
  }
}
const agoraMs = (m) => m.agoraMs();
