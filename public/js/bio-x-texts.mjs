const PADROES = [
  ['Atenção: este perfil pode incluir conteúdo sensível', 'Caution: This profile may include potentially sensitive content'],
  ['Você está vendo este aviso porque as publicações podem conter imagens ou linguagem sensível. Deseja continuar e ver o perfil?', 'You’re seeing this warning because the posts may contain sensitive images or language. Do you still want to view it?'],
  ['Sim, ver perfil', 'Yes, view profile'],
];
export function textoPadraoX(valor) {
  return PADROES.find(([pt, en]) => valor === en)?.[0] ?? valor;
}
