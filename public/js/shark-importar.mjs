// Converte um fluxo exportado do editor n8n do Shark Bot (JSON de /api/flows/<id>) para um fluxo em grafo do Hydra Scale,
// bloco por bloco: cada mensagem, pausa, "digitando", espera de resposta, botão, mídia, Pix e entrega vira um bloco igual,
// com as mesmas ligações. Sem dependências: roda no navegador e no Node (testes).
import { organizar } from "./grafo-layout.mjs";
const UNIDADES = { segundos: 1, segundo: 1, seconds: 1, s: 1, minutos: 60, minuto: 60, minutes: 60, min: 60, horas: 3600, hora: 3600, hours: 3600, dias: 86400, dia: 86400, days: 86400 };
const seg = (v, un, pad = 0) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.round(n * (UNIDADES[String(un || "segundos").toLowerCase()] || 1)) : pad; };
const txt = (v) => String(v ?? "");
const MIDIA = { video: "video", image: "foto", photo: "foto", foto: "foto", audio: "audio", voice: "voz", document: "documento", file: "documento", arquivo: "documento" };

export function ehFluxoShark(obj) {
  const f = obj?.data?.flow ?? obj?.flow ?? obj;
  return !!f && Array.isArray(f.nodes) && Array.isArray(f.edges) && f.nodes.some((n) => n?.type === "start");
}

// Entrada: o objeto lido do arquivo (aceita { success, data: { flow } }, { flow } ou o próprio fluxo).
export function converterShark(obj) {
  const f = obj?.data?.flow ?? obj?.flow ?? obj;
  if (!ehFluxoShark(obj)) throw new Error("Esse arquivo não parece um fluxo do Shark Bot (faltam os blocos e as ligações).");
  const avisos = [], derrubados = new Map(), nos = [], contagem = {}, porId = new Map(f.nodes.map((n) => [n.id, n]));
  const aviso = (t) => { if (!avisos.includes(t)) avisos.push(t); };
  const ehOgg = (n) => /\.(ogg|opus|oga)$/i.test(txt(n.filename || n.mediaUrl));

  for (const n of f.nodes) {
    const d = n.data || {}, base = { id: txt(n.id), x: Math.round(n.position?.x ?? 0), y: Math.round(n.position?.y ?? 0) };
    let novo = null;
    if (n.type === "start") novo = { ...base, tipo: "inicio" };
    else if (n.type === "wait") novo = d.showTyping ? { ...base, tipo: "digitando", segundos: seg(d.delay, d.delayUnit), acao: "typing" } : { ...base, tipo: "pausa", segundos: seg(d.delay, d.delayUnit) };
    else if (n.type === "typing") novo = { ...base, tipo: "digitando", segundos: seg(d.duration, d.durationUnit, 3), acao: d.actionType === "record_voice" ? "record_voice" : "typing" };
    else if (n.type === "user_input") novo = { ...base, tipo: "resposta", texto: txt(d.prompt), timeoutSeg: Math.max(1, seg(d.timeout, "segundos", 60)) };
    else if (n.type === "message") {
      const midia = MIDIA[d.mediaType] && d.mediaUrl, botoes = (Array.isArray(d.buttons) ? d.buttons : []).filter((b) => b?.text && b?.url);
      if (midia) novo = { ...base, tipo: "midia", texto: txt(d.message), midia: { tipo: MIDIA[d.mediaType] === "audio" && ehOgg(d) ? "voz" : MIDIA[d.mediaType], url: txt(d.mediaUrl), fileId: "", nome: txt(d.filename) } };
      else if (MIDIA[d.mediaType]) { novo = { ...base, tipo: "midia", texto: txt(d.message), midia: { tipo: MIDIA[d.mediaType], url: "", fileId: "", nome: "Espaço para mídia (o original não tinha arquivo)" } }; aviso("Um bloco de mídia estava sem arquivo no original: deixei o espaço marcado para você adicionar o arquivo (ou remover o bloco)."); }
      else if (botoes.length) novo = { ...base, tipo: "botoes", texto: txt(d.message), botoes: botoes.map((b, i) => ({ id: "u" + (i + 1), texto: txt(b.text), url: txt(b.url) })) };
      else if (txt(d.message).trim()) novo = { ...base, tipo: "mensagem", texto: txt(d.message) };
    } else if (n.type === "media") {
      if (d.mediaUrl && MIDIA[d.mediaType]) novo = { ...base, tipo: "midia", texto: txt(d.caption), midia: { tipo: MIDIA[d.mediaType] === "audio" && ehOgg(d) ? "voz" : MIDIA[d.mediaType], url: txt(d.mediaUrl), fileId: "", nome: txt(d.filename) } };
      else { novo = { ...base, tipo: "midia", texto: txt(d.caption), midia: { tipo: MIDIA[d.mediaType] || "foto", url: "", fileId: "", nome: "Espaço para mídia (o original não tinha arquivo)" } }; aviso("Um bloco de mídia estava sem arquivo no original: deixei o espaço marcado para você adicionar o arquivo (ou remover o bloco)."); }
    } else if (n.type === "composite_message") {
      const els = Array.isArray(d.elements) ? d.elements : [], textos = [], botoes = [];
      for (const e of els) {
        if (e?.type === "text" && txt(e.text).trim()) textos.push(txt(e.text).trim());
        else if (e?.type === "button") for (const b of e.buttons || []) if (b?.text) botoes.push({ id: txt(b.id || b.value || "b" + (botoes.length + 1)), texto: txt(b.text), url: b.type === "url" ? txt(b.url || b.value) : "" });
        else if (e?.type && e.type !== "text") aviso(`Um bloco composto tem um elemento "${e.type}" que ainda não é suportado e foi ignorado.`);
      }
      if (botoes.length) novo = { ...base, tipo: "botoes", texto: textos.join("\n\n"), botoes };
      else if (textos.length) novo = { ...base, tipo: "mensagem", texto: textos.join("\n\n") };
    } else if (n.type === "pix") {
      const cent = Math.round(Number(d.price) * 100), dias = d.durationType === "vitalicio" || Number(d.days) > 3650 || !Number(d.days) ? 0 : Math.round(Number(d.days));
      if (!(cent >= 100)) aviso(`O Pix "${d.planName || n.id}" tem valor abaixo de R$ 1,00 e foi ajustado para R$ 1,00 (mínimo do Pix).`);
      novo = { ...base, tipo: "pix", nome: txt(d.planName || "Acesso VIP").replace(/\s+/g, " ").trim(), centavos: Math.max(100, cent || 100), dias, textoAntes: txt(d.messageBeforePix), naoPagoSeg: seg(d.notPaidTimeoutMinutes, "minutos", 0) };
      if (d.showQrCode) aviso("Algum Pix mostrava QR Code: aqui o Pix sai como código copia e cola.");
      if (d.priceVariationEnabled) aviso("Variação automática de preço do Pix não é suportada (o valor fica fixo).");
      if (d.socialProofEnabled) aviso("Prova social no Pix não é suportada.");
      if (txt(d.messageAfterPix).trim() || txt(d.customMessage).trim()) aviso("Mensagens extras após o Pix (messageAfterPix/customMessage) não são suportadas.");
    } else if (n.type === "action") {
      if (d.actionType === "send_delivery" && (d.deliveryType === "canal_telegram" || d.deliveryType === "grupo_telegram")) {
        novo = { ...base, tipo: "entrega", texto: txt(d.deliveryMessage), botao: txt(d.buttonText || "Entrar no grupo").replace(/^\s*✅\s*/, (m) => m) };
        if (d.groupId) aviso("O ID do grupo VIP do fluxo original foi ignorado: a entrega usa o grupo VIP vinculado ao seu bot.");
        if (d.kickEnabled) aviso("Remoção automática do grupo após um tempo (kick) não foi importada; use a duração do acesso.");
      } else aviso(`Uma ação "${d.actionType}" (${d.deliveryType || "sem tipo"}) não é suportada e foi ignorada.`);
    } else aviso(`Blocos do tipo "${n.type}" não são suportados e foram ignorados.`);

    if (novo) { nos.push(novo); contagem[novo.tipo] = (contagem[novo.tipo] || 0) + 1; } else derrubados.set(txt(n.id), n);
  }

  // Ligações. Blocos vazios/ignorados são "atravessados": quem apontava para eles passa a apontar para o próximo.
  const saidaPadrao = new Map(); for (const e of f.edges) if (!saidaPadrao.has(e.source)) saidaPadrao.set(e.source, e.target);
  const destino = (id, vistos = new Set()) => { while (derrubados.has(id)) { if (vistos.has(id)) return null; vistos.add(id); id = saidaPadrao.get(id); if (!id) return null; } return id ?? null; };
  const tipoDe = new Map(nos.map((n) => [n.id, n.tipo])), PORTAS = { success: "ok", timeout: "tempo", paid: "pago", not_paid: "naopago" }, arestas = [], vistas = new Set();
  for (const e of f.edges) {
    if (!tipoDe.has(e.source)) continue;
    const para = destino(e.target); if (!para || !tipoDe.has(para)) continue;
    const t = tipoDe.get(e.source); let porta = "";
    if (t === "resposta") porta = PORTAS[e.sourceHandle] || "ok"; else if (t === "pix") porta = PORTAS[e.sourceHandle] || "pago"; else if (t === "botoes") porta = txt(e.sourceHandle);
    const k = e.source + "\u0000" + porta; if (vistas.has(k)) continue; vistas.add(k);
    arestas.push({ de: e.source, para, porta });
  }

  // O início do original pode apontar para um bloco ignorado; garante o primeiro bloco real.
  const inicio = nos.find((n) => n.tipo === "inicio")?.id || nos[0]?.id || "";
  organizar({ nos, arestas, inicio }); // blocos alinhados, de cima para baixo, sem sobreposição (as posições do original eram soltas)
  const semMidiaUrl = nos.filter((n) => n.tipo === "midia" && n.midia.url).length;
  if (semMidiaUrl) aviso(`${semMidiaUrl} mídia(s) apontam para o servidor do Shark Bot. Use "Copiar mídias para o Telegram" no roteiro para ficarem no seu bot.`);
  if (f.protectContent) aviso("O original protegia o conteúdo contra encaminhamento/cópia; essa opção não foi importada.");
  for (const k of ["upsell", "downsell"]) if (f[k]?.enabled) aviso(`O ${k} configurado fora do editor n8n (seção ${k}) não foi importado.`);
  if (f.orderBump?.enabled) aviso("O order bump configurado fora do editor n8n não foi importado.");
  const suporte = txt(f.supportUsername).trim();
  const resumo = { blocos: nos.length, original: f.nodes.length, ligacoes: arestas.length, ligacoesOriginais: f.edges.length, ignorados: derrubados.size, porTipo: contagem, midiasParaCopiar: semMidiaUrl };
  return { nome: "Hydra Scale", config: { versao: 3, suporte, grafo: { inicio, nos, arestas } }, avisos, resumo };
}

// ---------- código gerado pela extensão (SHK1.<gzip em base64url>) ----------
export const PREFIXO_SHARK = "SHK1.";
const paraB64 = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const deB64 = (t) => { const b = atob(t.replace(/-/g, "+").replace(/_/g, "/")), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
export async function codificarShark(fluxo) {
  const gz = new Response(new Blob([new TextEncoder().encode(JSON.stringify(fluxo))]).stream().pipeThrough(new CompressionStream("gzip")));
  return PREFIXO_SHARK + paraB64(new Uint8Array(await gz.arrayBuffer()));
}
export const ehCodigoInterno = (t) => /^\s*(SHK|RVN)-[A-Za-z0-9]{4,}\s*$/.test(String(t || ""));
export const ehCodigoShark = (t) => String(t || "").trim().startsWith(PREFIXO_SHARK);
export async function decodificarShark(texto) {
  const t = String(texto || "").trim();
  if (ehCodigoInterno(t)) throw new Error("Esse é o código interno do Shark Bot/Raven: ele só funciona dentro da plataforma, que exige o seu login. Use a extensão do Hydra Scale no Shark Bot (botão Copiar código) e cole aqui o código SHK1….");
  try {
    const bytes = deB64(t.slice(PREFIXO_SHARK.length)), txt = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
    return JSON.parse(txt);
  } catch { throw new Error("Não consegui ler esse código. Copie de novo, inteiro, a partir de " + PREFIXO_SHARK); }
}