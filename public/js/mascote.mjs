// Lugar de um bonequinho dentro de uma tela: o tema Mono Bots (mono-bots.mjs) desenha a pelúcia aqui.
// Em outros temas o CSS mostra uma forma colorida simples no mesmo espaço.
export const ELENCO = {
  heroi: ['bolha', '#4fbf26'], sombra: ['macio', '#9a55e8'],
  views: ['nuvem', '#14a8dc'], posts: ['quadrado', '#2f80f5'], media: ['triangulo', '#e8ad00'],
  curtidas: ['gota', '#f0649f'], comentarios: ['pilula', '#12b5b0'], seguidores: ['circulo', '#9a55e8'],
  contas: ['macio', '#f76b15'], reel: ['triangulo', '#e5484d'], post: ['hexagono', '#2f80f5'], story: ['trevo', '#d344c9'],
  tracker: ['pentagono', '#2bb24c'], ranking: ['losango', '#e8ad00'], ideia: ['gota', '#f76b15'],
  colecao: ['quadrado', '#6a55d9'], campanha: ['bolha', '#f76b15'], upload: ['nuvem', '#2bb24c'],
  acervo: ['estrela', '#7c5cff'], entrada: ['ovo', '#2f80f5'], pacote: ['onda', '#ff8a3d'], gosto: ['coracao', '#f0649f'],
};

export function mascote(quem, px = 44, classe = '') {
  const [forma, cor] = ELENCO[quem] || ELENCO.heroi;
  return `<span class="hb${classe ? ' ' + classe : ''}" data-mono-bot="${forma},${cor},${px}" style="--hb:${cor};--hb-px:${px}px" aria-hidden="true"></span>`;
}

export const cenaHeroi = (principal, parceiro, fala) =>
  `<div class="hb-cena" aria-hidden="true">${mascote(principal, 132, 'hb-grande')}${mascote(parceiro, 82, 'hb-par')}<span class="hb-fala">${fala}</span></div>`;
