// Simula o upsell automático de ponta a ponta, sem Telegram: quantas ofertas
// saem, em que minutos e quando para (24 h, pagamento ou interação do lead).
import { normalizarGrafoConfig, MotorGrafo, UP_AUTO_MIN } from "../lib/telegram-grafo.mjs";

let falhas = 0;
const ok = (cond, texto) => { console.log((cond ? "ok   " : "FALHA") + " · " + texto); if (!cond) falhas++; };

const cadencia = [10, 20, 30, 60, 120, 240, 480, 960];
const nos = [{ id: "a", tipo: "inicio" }, { id: "p", tipo: "pix", centavos: 3700, nome: "VIP 30 dias" }];
const arestas = [{ de: "a", para: "p", porta: "" }];
const fluxo = normalizarGrafoConfig({
  versao: 3, upsellAuto: true, upsellMinutos: cadencia, followupAuto: false,
  grafo: { inicio: "a", nos, arestas },
});

ok(JSON.stringify(fluxo.upsellMinutos) === JSON.stringify(cadencia), "fluxo guarda upsellMinutos: " + JSON.stringify(fluxo.upsellMinutos));

let agora = Date.parse("2026-12-16T12:00:00Z");
const enviados = [];
const api = {
  enviarTexto: async (chat, texto) => { enviados.push({ min: Math.round((agora - base) / 60000), texto: String(texto) }); },
  enviarMidia: async () => true,
  acaoChat: async () => {},
  removerMembro: async () => {},
};
const pix = { criar: async () => ({ pedidoId: "p" + enviados.length, codigo: "00020126" + enviados.length }) };
const base = agora;
const motor = new MotorGrafo({ bot: { fluxo, vip_chat_id: 1 }, api, pix, agora: () => new Date(agora) });

// Lead que já pagou o plano e ficou sem falar nada.
const lead = {
  chat_id: 7, nome: "Ana",
  estado: { no: "p", status: "fim", vipExpiraEm: new Date(agora + 30 * 86400000).toISOString(), pedidoValor: 3700, pedidoCodigo: "antigo", pend: {} },
};
motor.planejarUpsell(lead, { no: "p", dias: 30, nome: "VIP 30 dias" });
ok(!!lead.estado.upAuto, "planejarUpsell marcou o upsell automático");
ok(motor.upsellProximo(lead.estado) - base === cadencia[0] * 60000, "primeira oferta em " + cadencia[0] + " min");

// Roda o relógio até passar de 24 h: um upsell por horário da cadência e mais nada.
const marcas = [];
for (let i = 0; i < 40; i++) {
  const prox = motor.upsellProximo(lead.estado);
  if (prox == null) break;
  agora = prox;
  marcas.push(Math.round((agora - base) / 60000));
  await motor.upsellAuto(lead);
}
ok(JSON.stringify(marcas) === JSON.stringify(cadencia), "ofertas nos minutos " + marcas.join("/") + " (24 h no fim)");
ok(enviados.length === cadencia.length, "total de mensagens: " + enviados.length + " (oferta + " + (cadencia.length - 1) + " lembretes)");
ok(/vital[íi]cio/i.test(enviados[0].texto), "primeira oferta fala do acesso vitalício");
ok(new Set(enviados.slice(1).map((e) => e.texto)).size >= 2, "lembretes variam de texto");
ok(lead.estado.upAuto.fim === true, "a cadência se encerra depois das 24 h");
ok(motor.upsellProximo(lead.estado) == null, "nada mais agendado depois de 24 h");

// Interação do lead derruba a insistência.
agora = base; enviados.length = 0;
const lead2 = { chat_id: 8, estado: { no: "p", status: "fim", vipExpiraEm: new Date(agora + 30 * 86400000).toISOString(), pedidoValor: 3700, pend: {} } };
motor.planejarUpsell(lead2, { no: "p", dias: 30, nome: "VIP 30 dias" });
lead2.estado.status = "resposta";
agora = base + 16 * 60000;
await motor.upsellAuto(lead2);
ok(enviados.length === 0 && lead2.estado.upAuto.fim === true, "lead que respondeu não recebe upsell");

// Fluxo sem cadência própria usa a padrão.
const padrao = normalizarGrafoConfig({ versao: 3, grafo: { inicio: "a", nos, arestas } });
const motor3 = new MotorGrafo({ bot: { fluxo: padrao }, api, pix });
ok(padrao.upsellMinutos === undefined && JSON.stringify(motor3.upLista()) === JSON.stringify(UP_AUTO_MIN), "sem cadência própria usa a padrão " + UP_AUTO_MIN.join("/") + " min");

console.log(falhas ? "\n" + falhas + " falha(s)" : "\ntudo certo");
process.exit(falhas ? 1 : 0);
