// Confere a cadência do follow-up automático do Pix que o funil clonado grava:
// 10/20/30/60/120/240 min, 8 h, 16 h e o desconto às 24 h.
import { normalizarGrafoConfig, compilarGrafo, MotorGrafo, FUP_AUTO_MIN } from "../lib/telegram-grafo.mjs";

let falhas = 0;
const ok = (cond, texto) => { console.log((cond ? "ok   " : "FALHA") + " · " + texto); if (!cond) falhas++; };

// 1) A normalização não pode descartar a cadência vinda da tela.
const grafo = { nos: [{ id: "a", tipo: "inicio" }], arestas: [] };
const cadencia = [10, 20, 30, 60, 120, 240, 480, 960];
const bruto = {
  versao: 3, followupAuto: true, upsellAuto: true, followupMinutos: cadencia,
  grafo: { inicio: "a", nos: grafo.nos, arestas: grafo.arestas },
};
const norm = normalizarGrafoConfig(bruto);
ok(JSON.stringify(norm.followupMinutos) === JSON.stringify(cadencia), "normalizarGrafoConfig mantém followupMinutos: " + JSON.stringify(norm.followupMinutos));
const comp = compilarGrafo(bruto);
ok(JSON.stringify(comp.followupMinutos) === JSON.stringify(cadencia), "compilarGrafo leva a cadência para o fluxo compilado");
ok(comp.followupAuto !== false && comp.upsellAuto !== false, "follow-up e upsell continuam ligados por padrão");

// 2) Agendamento real: cada lembrete cai no minuto certo, e o último é o desconto de 24 h.
const motor = new MotorGrafo({ bot: {}, api: {}, pix: {}, agora: () => new Date("2026-12-16T12:00:00Z") });
motor.f = comp;
const desde = "2026-12-16T12:00:00Z";
const base = Date.parse(desde);
const minutos = cadencia.map((_, k) => Math.round((motor.fupAutoProximo({ desde, fupAuto: { k } }) - base) / 60000));
ok(JSON.stringify(minutos) === JSON.stringify(cadencia), "lembretes em " + minutos.join("/") + " min");
const downsell = Math.round((motor.fupAutoProximo({ desde, fupAuto: { k: cadencia.length } }) - base) / 60000);
ok(downsell === 1440, "desconto agendado às 24 h (" + downsell + " min)");
ok(motor.fupAutoProximo({ desde, fupAuto: { k: cadencia.length, down: true } }) === null, "depois do desconto a cadência para");

// 3) Fluxo antigo (sem followupMinutos) continua com a cadência padrão.
const antigo = normalizarGrafoConfig({ versao: 3, grafo: { inicio: "a", nos: grafo.nos, arestas: [] } });
const motor2 = new MotorGrafo({ bot: {}, api: {}, pix: {} });
motor2.f = antigo;
const padrao = FUP_AUTO_MIN.map((_, k) => Math.round((motor2.fupAutoProximo({ desde, fupAuto: { k } }) - base) / 60000));
ok(JSON.stringify(padrao) === JSON.stringify(FUP_AUTO_MIN), "sem cadência própria usa a padrão: " + padrao.join("/"));

console.log(falhas ? "\n" + falhas + " falha(s)" : "\ntudo certo");
process.exit(falhas ? 1 : 0);
