// Ritmo seguro de publicação por conta.
//
// Conta nova que publica como veterana é a que mais cai: a Meta trata volume alto
// como spam e restringe a conta antes dela completar a primeira semana. Esta curva
// segura a mão nos primeiros dias, espaça os envios e dá um castigo quando a Meta
// já reclamou, em vez de insistir e escalar a restrição.

export const DIA = 86400000;
export const INTERVALO_MIN = 90 * 60000; // entre duas publicações da mesma conta
export const CASTIGO_RESTRITA = 12 * 3600000; // sem publicar depois de recusa por restrição

// Faixas de aquecimento: publicações por dia conforme a idade da conta.
const CURVA = [
  { ate: 1, porDia: 1 }, // primeiras 24 h
  { ate: 3, porDia: 2 }, // 1 a 3 dias
  { ate: 5, porDia: 3 }, // 3 a 5 dias
  { ate: 7, porDia: 4 }, // 5 a 7 dias
];

export function limiteDeAquecimento(idadeDias) {
  const faixa = CURVA.find((f) => idadeDias < f.ate);
  return faixa ? faixa.porDia : null;
}

export function diaNaZona(ms, fuso = 'America/Sao_Paulo') {
  try {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

function deslocamentoDaZona(ms, fuso) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
      timeZone: fuso, hour12: false,
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - ms;
  } catch {
    return 0;
  }
}

// Primeiro instante depois da meia-noite local (5 s de folga).
export function proximaMeiaNoite(agora, fuso = 'America/Sao_Paulo') {
  const [ano, mes, dia] = diaNaZona(agora, fuso).split('-').map(Number);
  const meiaNoiteLocal = Date.UTC(ano, mes - 1, dia + 1, 0, 0, 5);
  return meiaNoiteLocal - deslocamentoDaZona(agora, fuso);
}

/**
 * Decide se a conta pode publicar agora.
 * idadeMs      idade da conta (desde a primeira atividade conhecida)
 * publicadosHoje quantas publicações saíram hoje na conta
 * ultimoEm     quando saiu a última publicação (ms)
 * restritaEm   quando a Meta restringiu (ms), se restringiu
 */
export function avaliarRitmo({ idadeMs = 0, publicadosHoje = 0, ultimoEm = 0, restritaEm = 0, agora = Date.now(), fuso, intervaloMs = INTERVALO_MIN, castigoMs = CASTIGO_RESTRITA, limiteForcado = null, ignorarRestricaoAte = 0 } = {}) {
  // Ordem do dono datada: recusa anterior a ela não segura a conta; recusa posterior segura de novo.
  const recusa = restritaEm && !(ignorarRestricaoAte && restritaEm <= ignorarRestricaoAte) ? restritaEm : 0;
  if (recusa && agora - recusa < castigoMs) {
    return { pode: false, motivo: 'recusa da Meta: pausa para não escalar a restrição', adiarAte: recusa + castigoMs, limite: null };
  }
  const idadeDias = Math.max(0, idadeMs) / DIA;
  // Liberação manual do dono para hoje: troca o teto da rampa. A recusa por restrição só é ignorada
  // quando ela é anterior à ordem do dono (`ignorarRestricaoAte`); recusa nova volta a travar.
  const forcado = Number.isFinite(limiteForcado) && limiteForcado > 0 ? Math.floor(limiteForcado) : null;
  const limite = forcado ?? limiteDeAquecimento(idadeDias);
  if (limite != null && publicadosHoje >= limite) {
    return { pode: false, motivo: `aquecimento: ${publicadosHoje} de ${limite} publicações hoje`, adiarAte: proximaMeiaNoite(agora, fuso), limite };
  }
  if (limite != null && ultimoEm && agora - ultimoEm < intervaloMs) {
    return { pode: false, motivo: 'intervalo mínimo entre publicações', adiarAte: ultimoEm + intervaloMs, limite };
  }
  return { pode: true, motivo: '', adiarAte: 0, limite };
}
