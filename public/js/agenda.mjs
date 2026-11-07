// Horários sempre no relógio da pessoa (fuso configurado), no formato "AAAA-MM-DDTHH:mm".
// O Zernio recebe esse horário junto com o fuso, então não há conta de UTC a errar.

export const GRADE_PADRAO = [0, 1, 2, 3, 4, 5, 6].flatMap((dia) => [
  { dia, hora: "11:30" },
  { dia, hora: "19:00" },
]);

const RE_QUANDO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
export const quandoValido = (q) => typeof q === "string" && RE_QUANDO.test(q) && !isNaN(Date.parse(`${q}:00Z`));

export function fusoValido(fuso) {
  if (typeof fuso !== "string" || !fuso) return false;
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: fuso });
    return true;
  } catch {
    return false;
  }
}

export function agoraNoFuso(fuso, data = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(data).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function somaDias(dia, n) {
  const d = new Date(`${dia}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const diaDaSemana = (dia) => new Date(`${dia}T00:00:00Z`).getUTCDay();

export function somaMinutos(quando, min) {
  const d = new Date(`${quando}:00Z`);
  d.setUTCMinutes(d.getUTCMinutes() + min);
  return d.toISOString().slice(0, 16);
}

export function gradeValida(grade) {
  if (!Array.isArray(grade) || grade.length > 7 * 12) return false;
  return grade.every((s) => Number.isInteger(s.dia) && s.dia >= 0 && s.dia <= 6 && /^([01]\d|2[0-3]):[0-5]\d$/.test(s.hora));
}

// Próximos horários livres da grade, a partir de agora + folga (o Zernio precisa de alguns minutos).
export function proximosLivres(grade, ocupados, agora, quantos = 1, folgaMin = 15) {
  const livres = [];
  if (!grade?.length) return livres;
  const limite = somaMinutos(agora, folgaMin);
  const ordenada = [...grade].sort((a, b) => a.hora.localeCompare(b.hora));
  const dia0 = agora.slice(0, 10);
  for (let i = 0; i < 120 && livres.length < quantos; i++) {
    const dia = somaDias(dia0, i);
    const ds = diaDaSemana(dia);
    for (const s of ordenada) {
      if (s.dia !== ds) continue;
      const q = `${dia}T${s.hora}`;
      if (q <= limite || ocupados.has(q) || livres.includes(q)) continue;
      livres.push(q);
      if (livres.length >= quantos) break;
    }
  }
  return livres;
}

const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
export function quandoLegivel(q) {
  if (!quandoValido(q)) return "";
  const [d, h] = q.split("T");
  const [, m, dd] = d.split("-");
  return `${DIAS[diaDaSemana(d)]} ${dd}/${m} às ${h}`;
}
