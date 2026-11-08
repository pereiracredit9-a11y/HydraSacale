// A vector version of the studio mascot, built for a single signature reveal.
export function vLogoAnimada(compacta = false) {
  return `<div class="logo-motion${compacta ? ' logo-motion--compacta' : ''}" aria-hidden="true">
    <svg class="logo-mark" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path class="logo-body" pathLength="100" d="M48 109C42 97 43 82 46 69C51 45 68 30 91 30C119 30 137 51 137 78V89C146 78 155 78 158 85C162 94 150 105 139 112C138 132 126 150 115 150C106 150 105 141 98 142C91 143 88 152 78 152C67 152 66 143 59 145C44 151 40 143 43 133L48 109Z"/>
      <path class="logo-face" d="M60 86C58 65 72 48 92 48C113 48 126 63 126 83C126 99 115 105 94 105C73 105 62 101 60 86Z"/>
      <g class="logo-look"><g class="logo-eyes"><ellipse cx="78" cy="79" rx="5" ry="8"/><ellipse cx="109" cy="79" rx="5" ry="8"/></g></g>
      <path class="logo-smile" pathLength="100" d="M85 93C90 99 98 99 103 93"/>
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
