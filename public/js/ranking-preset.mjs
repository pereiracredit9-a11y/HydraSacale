// Lançamentos do administrador: quem já vendeu dentro da plataforma, com foto e @ da equipe.
// segunda-feira da semana de uma data AAAA-MM-DD
export function inicioSemana(dia) { const d = new Date(dia + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); }
export function presetRanking(dia) {
  const sem = inicioSemana(dia);
  const lanc = (hoje, semana) => [{ data: dia, centavos: hoje, periodo: "dia", nota: "Faturamento de hoje" }, { data: sem, centavos: semana, periodo: "semana", nota: "Faturamento da semana" }];
  return [
    { id: "cortez-gdh", nick: "Cortez", arroba: "cortez.gdh", foto: "/img/ranking/cortez.png", lancamentos: lanc(56190, 1648000) },
    { id: "boris-gdh", nick: "Boris", arroba: "boris.gdh", foto: "/img/ranking/boris.png", lancamentos: lanc(240500, 721500) },
    { id: "mateus-gdh", nick: "Mateus", arroba: "theus.gdh", foto: "/img/ranking/mateus.png", lancamentos: lanc(145333, 436000) },
  ];
}
// "16.480,50", "561,9" ou "1200" -> centavos inteiros (0 se vazio ou inválido)
export function centavosDeTexto(t) {
  const x = String(t ?? "").replace("R$", "").replace(/ /g, "");
  if (!x) return 0;
  for (const ch of x) if (!"0123456789.,".includes(ch)) return 0;
  const sep = Math.max(x.lastIndexOf(","), x.lastIndexOf("."));
  let inteiro = x, frac = "";
  if (sep >= 0 && x.length - sep - 1 <= 2 && (x.includes(",") || x.split(".").length === 2)) { inteiro = x.slice(0, sep); frac = x.slice(sep + 1); }
  const n = Number(inteiro.split(".").join("").split(",").join("") + "." + (frac || "0").padEnd(2, "0"));
  return Number.isFinite(n) && n > 0 && n < 1e9 ? Math.round(n * 100) : 0;
}
