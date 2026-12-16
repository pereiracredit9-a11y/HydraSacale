// Patch do upsell automático: cadência 10/20/30/60/120/240 min, 8 h e 16 h
// (até 24 h) em vez da oferta única + 1 lembrete de antes.
// Roda uma vez: node scripts/patch-upsell-cadencia.mjs
import fs from "node:fs";

const arq = new URL("../lib/telegram-grafo.mjs", import.meta.url);
let t = fs.readFileSync(arq, "utf8");
const aplicado = [];
const trocar = (de, para, nome) => {
  if (!t.includes(de)) { console.log("NÃO ACHEI: " + nome); process.exitCode = 1; return; }
  t = t.replace(de, para);
  aplicado.push(nome);
};

// A) constante da cadência
trocar(
  'export const UP_APOS_MIN = 15, UP_LEMBRETE_MIN = 180;',
  'export const UP_APOS_MIN = 15, UP_LEMBRETE_MIN = 180;\n// Cadência do upsell automático: 10/20/30/60/120/240 min, 8 h e 16 h (para antes das 24 h).\nexport const UP_AUTO_MIN = [10, 20, 30, 60, 120, 240, 480, 960];',
  "constante UP_AUTO_MIN"
);

// B) normalizarGrafoConfig: cadência própria do fluxo
trocar(
  '  return conectarEntregavel(prepararCobrancas({',
  '  // Cadência do upsell (minutos, crescente, no máximo 24 h).\n  const minutosUp = arr(c?.upsellMinutos).map((n) => Math.round(Number(n))).filter((n) => Number.isFinite(n) && n >= 1 && n <= 1440)\n    .sort((a, b) => a - b).filter((n, i, l) => i === 0 || n !== l[i - 1]).slice(0, 12);\n  return conectarEntregavel(prepararCobrancas({',
  "leitura de upsellMinutos"
);
trocar(
  '...(c?.upsellAuto===false?{upsellAuto:false}:{}),grafo: { inicio, nos, arestas } }));',
  '...(minutosUp.length?{upsellMinutos:minutosUp}:{}),...(c?.upsellAuto===false?{upsellAuto:false}:{}),grafo: { inicio, nos, arestas } }));',
  "upsellMinutos na normalização"
);

// C) compilarGrafo leva a cadência
trocar(
  '...(n.upsellAuto===false?{upsellAuto:false}:{}) }; };',
  '...(n.upsellMinutos?{upsellMinutos:n.upsellMinutos}:{}),...(n.upsellAuto===false?{upsellAuto:false}:{}) }; };',
  "upsellMinutos na compilação"
);

// D) métodos de cadência, logo depois de fupAutoProximo
trocar(
  '    if (k < lista.length) return base + lista[k] * 60000;\n    return f.down ? null : base + FUP_DOWN_MIN * 60000;\n  }\n',
  '    if (k < lista.length) return base + lista[k] * 60000;\n    return f.down ? null : base + FUP_DOWN_MIN * 60000;\n  }\n' +
    '  // Cadência do upsell: a do fluxo (10/20/30/60/120/240 min, 8 h e 16 h) ou a padrão.\n' +
    '  upLista() { const l = arr(this.f.upsellMinutos); return l.length ? l : UP_AUTO_MIN; }\n' +
    '  // Próxima oferta: conta a partir do pagamento e para nas 24 h sem interação.\n' +
    '  upsellProximo(e) {\n' +
    '    const u = e?.upAuto; if (!u || u.fim) return null;\n' +
    '    const base = Date.parse(u.base || e.desde) || this.agoraMs(), lista = this.upLista(), k = u.k || 0;\n' +
    '    if (k >= lista.length) return null;\n' +
    '    const quando = base + lista[k] * 60000;\n' +
    '    return quando - base > 24 * 3600000 ? null : quando;\n' +
    '  }\n',
  "upLista/upsellProximo"
);

// E) planejarUpsell guarda a base (hora do pagamento)
trocar(
  '    e.upAuto = { no: p.no, em: this.iso(this.agoraMs() + UP_APOS_MIN * 60000) };',
  '    e.upAuto = { no: p.no, k: 0, base: this.iso(this.agoraMs()), em: this.iso(this.agoraMs() + this.upLista()[0] * 60000) };',
  "planejarUpsell com base"
);

// F) upsellAuto: oferta + lembretes na cadência
const ini = t.indexOf('  async upsellAuto(lead) {');
const fim = t.indexOf('  // Texto com ', ini);
if (ini < 0 || fim < 0) { console.log("NÃO ACHEI: upsellAuto"); process.exitCode = 1; }
else {
  const novo =
    '  async upsellAuto(lead) {\n' +
    '    const e = lead.estado, u = e.upAuto, n = u && this.no(u.no), agora = this.agoraMs();\n' +
    '    if (!u || u.fim) return;\n' +
    '    const base = Date.parse(u.base || e.desde) || agora, lista = this.upLista(), k = u.k || 0;\n' +
    '    // Só insiste com o acesso ativo, sem interação e dentro das 24 h.\n' +
    '    if (!n || n.tipo !== "pix" || !e.vipExpiraEm || e.vipRevogado || e.status !== "fim" || agora - base > 24 * 3600000 || k >= lista.length) { u.fim = true; return; }\n' +
    '    if (!k) {\n' +
    '      // Primeira oferta: prévia do funil e o Pix do acesso vitalício.\n' +
    '      await this.enviarMidiaFunil(lead, this.midiaFunil(["video", "foto"], true));\n' +
    '      await this.enviarPix(lead, { ...n, dias: 0, nome: (String(n.nome || "Acesso").slice(0, 60) + " · Vitalício"), textoAntes: this.pn(UP_TEXTO, lead), naoPagoSeg: 0, upAuto: true });\n' +
    '      // Volta para "fim" para o relógio seguir contando os lembretes; se o Pix parou em cadastro, encerra.\n' +
    '      if (e.status === "pix") e.status = "fim";\n' +
    '      else { if (e.status !== "fim") u.fim = true; return; }\n' +
    '      this.conta(e, "up:oferta");\n' +
    '    } else {\n' +
    '      // Lembrete: mesma cobrança, sem gerar outro Pix.\n' +
    '      const m = mensagemCobranca(this.f, this.pn(UP_LEMBRETE, lead), e.pedidoValor || n.centavos, e.pedidoCodigo, this.ix.get(n.id));\n' +
    '      await this.api.enviarTexto(lead.chat_id, m.texto, m.opcoes); this.conta(e, "up:lembrete");\n' +
    '    }\n' +
    '    u.k = k + 1;\n' +
    '    const prox = this.upsellProximo(e);\n' +
    '    if (prox == null) u.fim = true; else u.em = this.iso(prox);\n' +
    '  }\n\n';
  t = t.slice(0, ini) + novo + t.slice(fim);
  aplicado.push("upsellAuto com cadência");
}

// G) tempo(): usa o próximo da cadência
trocar(
  'if (e.upAuto && !e.upAuto.fim && e.status === "fim" && vencido(e.upAuto.enviado ? e.upAuto.lembrarEm : e.upAuto.em)) await this.upsellAuto(lead);',
  'if (e.upAuto && !e.upAuto.fim && e.status === "fim") { const upProx = this.upsellProximo(e); if (upProx != null && upProx <= agora) await this.upsellAuto(lead); }',
  "tempo() com upsellProximo"
);

// H) agendar(): agenda o próximo da cadência
trocar(
  'if (e.upAuto && !e.upAuto.fim && e.status === "fim") c.push(Date.parse(e.upAuto.enviado ? e.upAuto.lembrarEm : e.upAuto.em));',
  'if (e.upAuto && !e.upAuto.fim && e.status === "fim") { const upProx = this.upsellProximo(e); if (upProx != null) c.push(upProx); }',
  "agendar() com upsellProximo"
);

fs.writeFileSync(arq, t, "utf8");
console.log("aplicado: " + aplicado.join(" · "));
