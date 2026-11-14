// Raposa do Seu Estúdio: a mesma geometria usada nos ícones estáticos.
export const marcaRaposa = `
  <defs><linearGradient id="raposa-cobre" x1="65" y1="30" x2="135" y2="172" gradientUnits="userSpaceOnUse"><stop stop-color="#ffc47a"/><stop offset=".38" stop-color="#ed9745"/><stop offset="1" stop-color="#b8532c"/></linearGradient></defs>
  <path class="logo-body" style="fill:url(#raposa-cobre)" pathLength="100" d="m100 176-50-35-23-37 10-25-7-60 46 32 24-8 24 8 46-32-7 60 10 25-23 37Z"/>
  <path class="logo-ear" d="m42 39 7 40 17-21Zm116 0-7 40-17-21Z"/>
  <path class="logo-facet" d="m37 79 39-28-15 34 39 46-50-22-23-5Zm126 0-39-28 15 34-39 46 50-22 23-5Z"/>
  <path class="logo-face" d="m29 105 28 2 25 21 18 30 18-30 25-21 28-2-23 34-48 34-48-34Z"/>
  <path class="logo-blaze" d="m76 51 24 22 24-22-24-8Z"/>
  <g class="logo-look"><g class="logo-eyes"><path d="m48 88 37 14-5 11-19-9Zm104 0-37 14 5 11 19-9Z"/><path class="logo-eye-light" d="m59 97 18 7-3 3-10-4Zm82 0-18 7 3 3 10-4Z"/></g></g>
  <path class="logo-bridge" d="m100 84-15 36 15 25 15-25Z"/>
  <path class="logo-nose" d="m89 140 11-3 11 3-11 12Z"/>
  <path class="logo-smile" pathLength="100" d="M100 151v8m-7 4 7-4 7 4"/>`;

let sequenciaLogo = 0;

export function vLogoAnimada(compacta = false) {
  const marca = marcaRaposa.replaceAll('raposa-cobre', `raposa-cobre-${++sequenciaLogo}`);
  return `<div class="logo-motion${compacta ? ' logo-motion--compacta' : ''}" aria-hidden="true">
    <svg class="logo-mark" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
      ${marca}
    </svg>
    ${compacta ? '' : '<div class="logo-signature"><span>seu estúdio<i>.</i></span></div>'}
  </div>`;
}

export function repetirLogo(root) {
  if (!root) return;
  root.getAnimations({ subtree: true }).forEach(animation => {
    animation.cancel();
    animation.play();
  });
}
