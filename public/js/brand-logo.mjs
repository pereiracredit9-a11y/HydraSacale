// Hydra Scale: o mesmo desenho alimenta a animação de entrada, o app instalado, os favicons e as notificações.
const M = (pts) => pts.map(([x, y]) => [200 - x, y]);
const D = (pts, fecha = false) => pts.map(([x, y], i) => (i ? "L" : "M") + x + " " + y).join("") + (fecha ? "Z" : "");
// Seis tentáculos em ângulos secos, cada um termina num gancho.
const TENTACULOS = [
  [[70, 82], [52, 72], [36, 76], [31, 90], [40, 100], [54, 97], [58, 86], [50, 80]],
  [[72, 106], [50, 108], [34, 120], [33, 138], [45, 150], [62, 148], [67, 134], [58, 125], [49, 128]],
  [[84, 124], [75, 144], [64, 158], [66, 173], [80, 179], [90, 169], [87, 157], [78, 157]],
];
const CABECA = [[67, 56], [78, 49], [100, 45], [122, 49], [133, 56], [136, 80], [128, 102], [118, 114], [116, 138], [84, 138], [82, 114], [72, 102], [64, 80]];
const CHIFRE_E = [[64, 36], [79, 53], [65, 55]];
const FENDA_E = [[78, 78], [97, 85], [94, 92], [78, 87]];
const TESTA = [[100, 56], [108, 70], [100, 82], [92, 70]];

export const marcaHydra = `
  <defs>
    <linearGradient id="hydra-aco" x1="100" y1="36" x2="100" y2="182" gradientUnits="userSpaceOnUse"><stop stop-color="#ffffff"/><stop offset=".62" stop-color="#e7e9ef"/><stop offset="1" stop-color="#9a9eab"/></linearGradient>
    <radialGradient id="hydra-brasa" cx="100" cy="86" r="70" gradientUnits="userSpaceOnUse"><stop stop-color="#ff2a3d" stop-opacity=".55"/><stop offset="1" stop-color="#ff2a3d" stop-opacity="0"/></radialGradient>
  </defs>
  <circle class="logo-aura" cx="100" cy="88" r="70" fill="url(#hydra-brasa)"/>
  <g class="logo-tentaculos" fill="none" stroke="url(#hydra-aco)" stroke-width="9" stroke-linejoin="miter" stroke-miterlimit="3" stroke-linecap="butt">
    ${TENTACULOS.map((t, i) => `<path class="logo-t logo-t${i * 2 + 1}" pathLength="100" d="${D(t)}"/><path class="logo-t logo-t${i * 2 + 2}" pathLength="100" d="${D(M(t))}"/>`).join("\n    ")}
  </g>
  <g class="logo-cabeca">
    <path class="logo-chifre" d="${D(CHIFRE_E, true)}"/><path class="logo-chifre" d="${D(M(CHIFRE_E), true)}"/>
    <path class="logo-head" style="fill:url(#hydra-aco)" d="${D(CABECA, true)}"/>
    <path class="logo-testa" d="${D(TESTA, true)}"/>
    <g class="logo-olhos"><path class="logo-olho" d="${D(FENDA_E, true)}"/><path class="logo-olho" d="${D(M(FENDA_E), true)}"/></g>
  </g>`;

export function vMarcaHydraMini(classe = "") {
  return `<svg class="${classe}" aria-hidden="true" viewBox="24 30 152 156" fill="none"><g stroke="currentColor" stroke-width="9" stroke-linejoin="miter" stroke-miterlimit="3">${TENTACULOS.map((t) => `<path d="${D(t)}"/><path d="${D(M(t))}"/>`).join("")}</g><path fill="currentColor" d="${D(CABECA, true)}"/><path fill="currentColor" d="${D(CHIFRE_E, true)}"/><path fill="currentColor" d="${D(M(CHIFRE_E), true)}"/><path fill="var(--bio-fundo,#fff)" d="${D(TESTA, true)}"/><path fill="var(--bio-acento,#ff2a3d)" d="${D(FENDA_E, true)}"/><path fill="var(--bio-acento,#ff2a3d)" d="${D(M(FENDA_E), true)}"/></svg>`;
}

export const marcaRaposa = marcaHydra; // nome antigo, mantido para quem ainda importa
let sequenciaLogo = 0;

export function vLogoAnimada(compacta = false) {
  const marca = marcaHydra.replaceAll("hydra-aco", `hydra-aco-${++sequenciaLogo}`).replaceAll("hydra-brasa", `hydra-brasa-${sequenciaLogo}`);
  return `<div class="logo-motion${compacta ? " logo-motion--compacta" : ""}" aria-hidden="true">
    <svg class="logo-mark" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
      ${marca}
    </svg>
    ${compacta ? "" : '<div class="logo-signature"><span><b class="logo-w1">HYDRA</b><b class="logo-w2">SCALE</b></span></div>'}
  </div>`;
}

export function repetirLogo(root) {
  if (!root) return;
  root.getAnimations({ subtree: true }).forEach(animation => {
    animation.cancel();
    animation.play();
  });
}
