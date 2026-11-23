// Participantes fictícios só para a prévia do administrador. Nunca entram na página pública nem no ranking dos outros usuários.
const BASE = [
  ["Rafael Moreira", "rafael", [700, 280]], ["Camila Souza", "camila", [600, 210]], ["Lucas Prado", "lucas", [400, 160]], ["Fernanda Alves", "fernanda", [250, 120]],
  ["Bruno Teixeira", "bruno", [100, 90]], ["Juliana Ramos", "juliana", [75, 60]], ["André Lopes", "andre", [50, 50]],
];
export function participantesExemplo(periodo) {
  const i = periodo === "mes" ? 0 : 1;
  return BASE.map(([nick, arroba, valores]) => ({ nick, arroba, foto: "", centavos: valores[i] * 100, origem: "declarado", meu: false, exemplo: true }));
}
export function comExemplo(r) {
  const rows = [...r.rows, ...participantesExemplo(r.periodo)].sort((a, b) => b.centavos - a.centavos || a.nick.localeCompare(b.nick));
  rows.forEach((x, i) => { x.posicao = i + 1; });
  const meu = rows.find((x) => x.meu);
  return { ...r, rows: rows.slice(0, 50), total: rows.length, exemplo: true, eu: meu ? { posicao: meu.posicao, centavos: meu.centavos } : r.eu };
}
