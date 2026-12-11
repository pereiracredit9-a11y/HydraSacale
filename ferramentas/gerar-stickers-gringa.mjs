// Gera as figurinhas PNG/SVG "gringa" no mesmo modelo das brasileiras:
// pílula branca, ícone de link azul, texto azul em caixa alta e emoji no fim.
import { writeFileSync, mkdirSync } from "node:fs";

const AZUL = "#1a7fe8";
const textos = [
  ["sticker_en_1", "SECRET LINK 👀"],
  ["sticker_en_2", "MY LAST POST 🔥"],
  ["sticker_en_3", "COME SEE ME 😈"],
  ["sticker_en_4", "FREE GIFT 🎁"],
  ["sticker_en_5", "DON'T SHARE 🤫"],
  ["sticker_en_6", "CLICK HERE 👉"],
];

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function svg(texto) {
  // Caixa: 1024 × 256 (mesma proporção das pílulas atuais, ~4:1).
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="256" viewBox="0 0 1024 256" role="img"><title>${esc(texto)}</title>
  <defs><filter id="s" x="-10%" y="-20%" width="120%" height="150%"><feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#000" flood-opacity=".35"/></filter></defs>
  <rect x="6" y="6" width="1012" height="244" rx="60" fill="#ffffff" filter="url(#s)"/>
  <g fill="none" stroke="${AZUL}" stroke-width="17" stroke-linecap="round">
    <rect x="150" y="94" width="88" height="68" rx="34" transform="rotate(-30 194 128)"/>
    <rect x="198" y="94" width="88" height="68" rx="34" transform="rotate(-30 242 128)"/>
  </g>
  <text x="560" y="145" text-anchor="middle" dominant-baseline="middle" font-family="Inter, 'Segoe UI', Arial, sans-serif" font-size="84" font-weight="800" letter-spacing="1" fill="${AZUL}">${esc(texto)}</text>
</svg>`;
}

mkdirSync("public/img/stickers", { recursive: true });
for (const [id, texto] of textos) {
  writeFileSync(`public/img/stickers/${id}.svg`, svg(texto));
  console.log("ok", id);
}
