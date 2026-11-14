// Raposa do Seu Estúdio: a mesma geometria usada nos ícones estáticos.
export const marcaRaposa = `
  <path class="logo-body" pathLength="100" d="M39 91 32 28Q31 20 39 25L78 53Q100 45 122 53L161 25Q169 20 168 28L161 91Q167 116 146 135L112 160Q100 169 88 160L54 135Q33 116 39 91Z"/>
  <path class="logo-ear" d="m44 39 8 42 18-21Zm112 0-8 42-18-21Z"/>
  <path class="logo-face" d="M42 93Q60 85 80 106L100 133 120 106Q140 85 158 93Q159 115 141 130L109 153Q100 160 91 153L59 130Q41 115 42 93Z"/>
  <g class="logo-look"><g class="logo-eyes"><path d="M65 94q8-5 15 3M120 97q7-8 15-3"/><circle cx="76" cy="101" r="3"/><circle cx="124" cy="101" r="3"/></g></g>
  <path class="logo-nose" d="M91 129Q100 125 109 129Q108 136 100 140Q92 136 91 129Z"/>
  <path class="logo-smile" pathLength="100" d="M100 139v5m-8 0q8 8 16 0"/>`;

export function vLogoAnimada(compacta = false) {
  return `<div class="logo-motion${compacta ? ' logo-motion--compacta' : ''}" aria-hidden="true">
    <svg class="logo-mark" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
      ${marcaRaposa}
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
