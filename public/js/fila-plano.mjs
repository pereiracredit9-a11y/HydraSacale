// Planejador da fila de publicações: ordem dos arquivos, cadência ("X reels a cada X horas"),
// tempo aleatório (mínimo entre posts) e campanha de aquecimento. Sem DOM: serve ao navegador e aos testes.
import { somaMinutos } from "./agenda.mjs";

export const ORDENS = ["escolhida", "antigos", "recentes", "aleatoria"];
export const LIMITE_FILA = 400;
const entre = (v, min, max, padrao) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : padrao; };

export function filaPadrao() {
  return {
    ordem: "escolhida",
    repetir: 1,
    cadencia: { modo: "intervalo", quantidade: 3, cadaHoras: 3 },
    aleatorio: { ativo: false, minMin: 10 },
    aquecimento: { ativo: false, videos: 4, cadaHoras: 3 },
    semente: 1,
  };
}
export function normalizarFila(f) {
  const b = f && typeof f === "object" ? f : {}, p = filaPadrao();
  return {
    ordem: ORDENS.includes(b.ordem) ? b.ordem : p.ordem,
    repetir: entre(b.repetir, 1, 5, 1),
    cadencia: {
      modo: b.cadencia?.modo === "lote" ? "lote" : "intervalo",
      quantidade: entre(b.cadencia?.quantidade, 1, 24, p.cadencia.quantidade),
      cadaHoras: entre(b.cadencia?.cadaHoras, 1, 72, p.cadencia.cadaHoras),
    },
    aleatorio: { ativo: b.aleatorio?.ativo === true, minMin: entre(b.aleatorio?.minMin, 1, 240, p.aleatorio.minMin) },
    aquecimento: { ativo: b.aquecimento?.ativo === true, videos: entre(b.aquecimento?.videos, 1, 50, p.aquecimento.videos), cadaHoras: entre(b.aquecimento?.cadaHoras, 1, 72, p.aquecimento.cadaHoras) },
    semente: entre(b.semente, 1, 2147483646, 1),
  };
}
// A fila "personalizada" só existe quando alguma regra além do intervalo simples está ligada.
export const filaPersonalizada = (f) => { const n = normalizarFila(f); return n.cadencia.modo === "lote" || n.aleatorio.ativo || n.aquecimento.ativo; };

// Gerador pseudoaleatório com semente (mulberry32): o mesmo plano sai igual até a pessoa pedir outro sorteio.
export function sorteador(semente) {
  let a = Number(semente) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function ordenarArquivos(itens, ordem, semente = 1) {
  const lista = [...itens], data = (it) => Number(it.arquivo?.lastModified ?? it.modificadoEm ?? 0);
  if (ordem === "antigos") return lista.map((it, i) => ({ it, i })).sort((x, y) => data(x.it) - data(y.it) || x.i - y.i).map((x) => x.it);
  if (ordem === "recentes") return lista.map((it, i) => ({ it, i })).sort((x, y) => data(y.it) - data(x.it) || x.i - y.i).map((x) => x.it);
  if (ordem === "aleatoria") { const r = sorteador(semente); for (let i = lista.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [lista[i], lista[j]] = [lista[j], lista[i]]; } return lista; }
  return lista;
}

// Deslocamentos (em minutos) de cada post a partir do início, antes do sorteio.
function deslocamentos(n, passoMin, fila) {
  const off = [], A = fila.aquecimento, C = fila.cadencia;
  const aquecer = A.ativo ? Math.min(n, A.videos) : 0;
  for (let i = 0; i < aquecer; i++) off.push(i * A.cadaHoras * 60);
  const base = aquecer ? aquecer * A.cadaHoras * 60 : 0, resto = n - aquecer;
  for (let j = 0; j < resto; j++) {
    if (C.modo === "lote") {
      const janela = C.cadaHoras * 60, lote = Math.floor(j / C.quantidade), dentro = j % C.quantidade;
      off.push(base + lote * janela + Math.floor(dentro * (janela / C.quantidade)));
    } else off.push(base + j * passoMin);
  }
  return off;
}

/**
 * Horários locais "YYYY-MM-DDTHH:mm" de n posts. Sem regras extras, é a grade fixa de sempre (inicio + i*passo).
 * Com tempo aleatório, cada post cai num ponto sorteado da sua "faixa" e sempre respeita o mínimo entre posts.
 */
export function horariosFila({ n, inicio, passoMin, fila: bruta }) {
  const fila = normalizarFila(bruta);
  let off = deslocamentos(n, Math.max(1, passoMin || 1), fila);
  if (fila.aleatorio.ativo && n > 0) {
    const r = sorteador(fila.semente), min = fila.aleatorio.minMin;
    off = off.map((o, i) => {
      const proximo = i < off.length - 1 ? off[i + 1] : o + (off.length > 1 ? o - off[i - 1] : Math.max(passoMin || 60, min * 2));
      const faixa = Math.max(0, proximo - o - min);
      return o + Math.floor(r() * (faixa + 1));
    });
  }
  for (let i = 1; i < off.length; i++) if (off[i] < off[i - 1] + (fila.aleatorio.ativo ? fila.aleatorio.minMin : 0)) off[i] = off[i - 1] + (fila.aleatorio.ativo ? fila.aleatorio.minMin : 0);
  return off.map((o) => somaMinutos(inicio, o));
}

// Compara o áudio declarado com o público pretendido. Sem país escolhido, não presume região.
// Devolve null (tudo certo), "musica" | "idioma" (foco no Brasil sem voz em português) ou "br-fora" (público de fora, conteúdo em português do Brasil).
export function descompassoAudio({ audio = "br", publico = "" } = {}) {
  if(!publico||!['br','musica','outro'].includes(audio))return null;
  const brasil = (publico || "BR") === "BR";
  if (brasil && audio !== "br") return audio === "musica" ? "musica" : "idioma";
  if (!brasil && audio === "br") return "br-fora";
  return null;
}

// Avisos de risco: muitas publicações por conta numa janela de 24 h aumentam a chance de limitação.
export const LIMITE_SEGURO_DIA = 12;
export function avisosFila(horarios) {
  const avisos = [];
  const minutos = horarios.filter(Boolean).map((q) => Math.floor(Date.parse(q + ":00Z") / 60000)).sort((a, b) => a - b);
  let maior = 0;
  for (let i = 0, j = 0; i < minutos.length; i++) { while (minutos[i] - minutos[j] >= 1440) j++; maior = Math.max(maior, i - j + 1); }
  if (maior > LIMITE_SEGURO_DIA) avisos.push(`Este plano tem até ${maior} posts em 24 h na mesma conta. Acima de ${LIMITE_SEGURO_DIA} por dia o Instagram costuma limitar o alcance ou a conta. Considere espaçar mais.`);
  return avisos;
}

// Repete a fila N vezes (volta ao começo respeitando o intervalo). Devolve as cópias a acrescentar.
export function copiasDaFila(itens, voltas, criarCopia) {
  const extras = [], total = itens.length * Math.max(1, voltas);
  if (total > LIMITE_FILA) throw Object.assign(new Error(`A fila repetida passaria de ${LIMITE_FILA} posts. Reduza as voltas ou os arquivos.`), { status: 400 });
  for (let v = 1; v < voltas; v++) for (const it of itens) extras.push(criarCopia(it, v));
  return extras;
}
