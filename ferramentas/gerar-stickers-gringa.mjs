// Gera as figurinhas SVG "gringa" no mesmo modelo das brasileiras:
// pílula branca, ícone de link azul à esquerda, texto azul em caixa alta e emoji no fim.
// O texto começa DEPOIS do ícone e é reduzido até caber: nada de ícone em cima da letra.
import { writeFileSync, mkdirSync } from "node:fs";

const AZUL = "#1a7fe8";
const LARGURA = 1024;
const ALTURA = 256;
const ICONE_X = 118; // centro do ícone de link
const TEXTO_INI = 300; // onde o texto pode começar
const TEXTO_FIM = 992; // margem direita
const DISPONIVEL = TEXTO_FIM - TEXTO_INI;
const TEXTO_CENTRO = TEXTO_INI + DISPONIVEL / 2;

const textos = [
  ["sticker_en_1", "SECRET LINK 👀"],
  ["sticker_en_2", "MY LAST POST 🔥"],
  ["sticker_en_3", "COME SEE ME 😈"],
  ["sticker_en_4", "FREE GIFT 🎁"],
  ["sticker_en_5", "DON'T SHARE 🤫"],
  ["sticker_en_6", "CLICK HERE 👉"],
];

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Largura aproximada em "em" (Inter ExtraBold): emoji entra como 1.15em.
function larguraEm(texto) {
  let total = 0;
  for (const ch of texto) {
    if (/[A-Z]/.test(ch)) total += 0.68;
    else if (/[a-z]/.test(ch)) total += 0.58;
    else if (/[0-9]/.test(ch)) total += 0.62;
    else if (ch === " ") total += 0.28;
    else if (/['’.,:;!|]/.test(ch)) total += 0.26;
    else total += 1.15;
  }
  return total;
}

function corpoDoTexto(texto) {
  const em = larguraEm(texto) || 1;
  // 6% de folga: o texto nunca encosta no ícone nem na borda.
  const tamanho = Math.max(40, Math.min(84, Math.floor((DISPONIVEL * 0.94) / em)));
  return { tamanho, em };
}

function svg(texto) {
  const { tamanho } = corpoDoTexto(texto);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGURA}" height="${ALTURA}" viewBox="0 0 ${LARGURA} ${ALTURA}" role="img"><title>${esc(texto)}</title>
  <defs><filter id="s" x="-10%" y="-20%" width="120%" height="150%"><feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#000" flood-opacity=".35"/></filter></defs>
  <rect x="6" y="6" width="${LARGURA - 12}" height="${ALTURA - 12}" rx="60" fill="#ffffff" filter="url(#s)"/>
  <g fill="none" stroke="${AZUL}" stroke-width="16" stroke-linecap="round">
    <rect x="-52" y="-32" width="84" height="64" rx="32" transform="translate(${ICONE_X} 128) rotate(-30)"/>
    <rect x="-12" y="-32" width="84" height="64" rx="32" transform="translate(${ICONE_X} 128) rotate(-30)"/>
  </g>
  <text x="${TEXTO_CENTRO}" y="132" text-anchor="middle" dominant-baseline="middle" font-family="Inter, 'Segoe UI', Arial, sans-serif" font-size="${tamanho}" font-weight="800" letter-spacing="0" fill="${AZUL}">${esc(texto)}</text>
</svg>`;
}

mkdirSync("public/img/stickers", { recursive: true });
for (const [id, texto] of textos) {
  writeFileSync(`public/img/stickers/${id}.svg`, svg(texto));
  const { tamanho } = corpoDoTexto(texto);
  console.log("ok", id, "fonte", tamanho);
}
