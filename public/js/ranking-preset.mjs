// Lançamentos iniciais do administrador: quem já vendeu dentro da plataforma, com foto e @ da equipe.
export function presetRanking(dia) {
  const mes = dia.slice(0, 8) + "01";
  return [
    { id: "cortez-gdh", nick: "Cortez", arroba: "cortez.gdh", foto: "/img/ranking/cortez.png", lancamentos: [{ data: dia, centavos: 56190, nota: "Faturamento do dia" }, { data: mes, centavos: 1591810, nota: "Faturamento do mês até ontem" }] },
    { id: "boris-gdh", nick: "Boris", arroba: "boris.gdh", foto: "/img/ranking/boris.png", lancamentos: [{ data: mes, centavos: 721500, nota: "Faturamento do mês" }] },
    { id: "mateus-gdh", nick: "Mateus", arroba: "theus.gdh", foto: "/img/ranking/mateus.png", lancamentos: [{ data: mes, centavos: 436000, nota: "Faturamento do mês" }] },
  ];
}
