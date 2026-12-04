// Etiquetas de país no nome da campanha: "SAMUCA [EUA]" mostra a bandeira dos EUA ao lado do nome.
// Aceita a sigla sozinha ([EUA], [USA], [US], [BR], [BRL]…) ou junto de outro texto ([OPEUA] → "OP" + bandeira).
// Bandeiras em SVG (o Windows não desenha bandeira em emoji).
const SIGLAS = {
  US: ['EUA', 'USA', 'US'], BR: ['BR', 'BRA', 'BRL', 'BRASIL'], PT: ['PT', 'PRT', 'PORTUGAL'], ES: ['ES', 'ESP', 'ESPANHA'],
  MX: ['MX', 'MEX', 'MEXICO', 'MÉXICO'], AR: ['AR', 'ARG', 'ARGENTINA'], CO: ['CO', 'COL', 'COLOMBIA', 'COLÔMBIA'], CL: ['CL', 'CHL', 'CHILE'],
  PE: ['PE', 'PER', 'PERU'], UY: ['UY', 'URU', 'URUGUAI'], PY: ['PY', 'PAR', 'PARAGUAI'], FR: ['FR', 'FRA', 'FRANCA', 'FRANÇA'],
  DE: ['DE', 'DEU', 'ALE', 'GER', 'ALEMANHA'], IT: ['IT', 'ITA', 'ITALIA', 'ITÁLIA'], GB: ['UK', 'GB', 'GBR', 'ING', 'ENG', 'INGLATERRA'],
  CA: ['CA', 'CAN', 'CANADA', 'CANADÁ'], JP: ['JP', 'JPN', 'JAP', 'JAPAO', 'JAPÃO'],
};
const NOMES = { US: 'Estados Unidos', BR: 'Brasil', PT: 'Portugal', ES: 'Espanha', MX: 'México', AR: 'Argentina', CO: 'Colômbia', CL: 'Chile', PE: 'Peru', UY: 'Uruguai', PY: 'Paraguai', FR: 'França', DE: 'Alemanha', IT: 'Itália', GB: 'Reino Unido', CA: 'Canadá', JP: 'Japão' };
const PARA_ISO = new Map(Object.entries(SIGLAS).flatMap(([iso, l]) => l.map((x) => [x.replace('$', ''), iso])));
// Siglas de 3+ letras que também valem no fim de uma etiqueta maior ([OPEUA], [VIPBRL]).
const SUFIXOS = [...PARA_ISO.keys()].filter((x) => x.length >= 3).sort((a, b) => b.length - a.length);

const faixasH = (cores) => cores.map((c, i) => `<rect y="${(20 / cores.length) * i}" width="30" height="${20 / cores.length + .05}" fill="${c}"/>`).join('');
const faixasV = (cores, pesos = cores.map(() => 1)) => { const t = pesos.reduce((a, b) => a + b, 0); let x = 0; return cores.map((c, i) => { const w = 30 * pesos[i] / t, r = `<rect x="${x}" width="${w + .05}" height="20" fill="${c}"/>`; x += w; return r; }).join(''); };
const SVG = {
  BR: '<rect width="30" height="20" fill="#009b3a"/><path d="M15 2.5 27.5 10 15 17.5 2.5 10z" fill="#fedf00"/><circle cx="15" cy="10" r="4.4" fill="#002776"/><path d="M10.8 9.2q4.6-1.3 8.5 1.6" stroke="#fff" stroke-width=".8" fill="none"/>',
  US: Array.from({ length: 13 }, (_, i) => `<rect y="${i * 20 / 13}" width="30" height="${20 / 13 + .05}" fill="${i % 2 ? '#fff' : '#b22234'}"/>`).join('') + '<rect width="13" height="10.77" fill="#3c3b6e"/>' + Array.from({ length: 12 }, (_, i) => `<circle cx="${1.6 + (i % 4) * 3.2 + (Math.floor(i / 4) % 2) * 1.2}" cy="${1.8 + Math.floor(i / 4) * 3.4}" r=".55" fill="#fff"/>`).join(''),
  PT: faixasV(['#006600', '#ff0000'], [2, 3]) + '<circle cx="12" cy="10" r="3.6" fill="#ffcc00"/><circle cx="12" cy="10" r="2.2" fill="#ff0000"/><rect x="10.9" y="8.6" width="2.2" height="2.8" rx=".6" fill="#fff"/>',
  ES: faixasH(['#aa151b', '#f1bf00', '#f1bf00', '#aa151b']),
  MX: faixasV(['#006847', '#fff', '#ce1126']) + '<circle cx="15" cy="10" r="2.4" fill="#8c5a2b"/>',
  AR: faixasH(['#74acdf', '#fff', '#74acdf']) + '<circle cx="15" cy="10" r="2" fill="#f6b40e"/>',
  CO: '<rect width="30" height="20" fill="#ce1126"/><rect width="30" height="15" fill="#003893"/><rect width="30" height="10" fill="#fcd116"/>',
  CL: faixasH(['#fff', '#d52b1e']) + '<rect width="10" height="10" fill="#0039a6"/><path d="m5 2.6 1 3 3.1 0-2.5 1.9.9 3-2.5-1.8-2.5 1.8.9-3L.9 5.6H4z" transform="translate(0 .3) scale(.95)" fill="#fff"/>',
  PE: faixasV(['#d91023', '#fff', '#d91023']),
  UY: Array.from({ length: 9 }, (_, i) => `<rect y="${i * 20 / 9}" width="30" height="${20 / 9 + .05}" fill="${i % 2 ? '#0038a8' : '#fff'}"/>`).join('') + '<rect width="11" height="11.1" fill="#fff"/><circle cx="5.5" cy="5.5" r="3" fill="#fcd116"/>',
  PY: faixasH(['#d52b1e', '#fff', '#0038a8']) + '<circle cx="15" cy="10" r="1.7" fill="none" stroke="#2c8c3c" stroke-width=".7"/>',
  FR: faixasV(['#0055a4', '#fff', '#ef4135']),
  DE: faixasH(['#000', '#dd0000', '#ffce00']),
  IT: faixasV(['#009246', '#fff', '#ce2b37']),
  GB: '<rect width="30" height="20" fill="#012169"/><path d="M0 0 30 20M30 0 0 20" stroke="#fff" stroke-width="4"/><path d="M0 0 30 20M30 0 0 20" stroke="#c8102e" stroke-width="1.6"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6"/><path d="M15 0v20M0 10h30" stroke="#c8102e" stroke-width="3.4"/>',
  CA: faixasV(['#d80621', '#fff', '#d80621'], [1, 2, 1]) + '<path d="M15 4.5 16.4 7.6 18.6 7 17.6 10.6 19.2 11 15.6 13.4 15.6 15.6H14.4V13.4L10.8 11 12.4 10.6 11.4 7 13.6 7.6z" fill="#d80621"/>',
  JP: '<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#bc002d"/>',
};

function isoDaEtiqueta(t) {
  const n = t.toUpperCase().normalize('NFC').trim();
  if (PARA_ISO.has(n)) return { iso: PARA_ISO.get(n), resto: '' };
  for (const parte of n.split(/[\s\-_/|·.]+/)) if (PARA_ISO.has(parte)) return { iso: PARA_ISO.get(parte), resto: n.replace(parte, '').replace(/^[\s\-_/|·.]+|[\s\-_/|·.]+$/g, '') };
  const suf = SUFIXOS.find((x) => n.length > x.length && n.endsWith(x));
  return suf ? { iso: PARA_ISO.get(suf), resto: n.slice(0, -suf.length).replace(/[\s\-_/|·.]+$/, '') } : null;
}

// "SAMUCA [OPEUA]" → { nome: 'SAMUCA', etiquetas: [{ iso: 'US', resto: 'OP', texto: 'OPEUA' }] }
export function etiquetasDoNome(nome) {
  const etiquetas = [];
  const limpo = String(nome ?? '').replace(/\[([^\]\n]{1,24})\]/g, (todo, dentro) => {
    const r = isoDaEtiqueta(dentro);
    if (!r) return todo;                       // etiqueta que não é país fica no nome como estava
    etiquetas.push({ ...r, texto: dentro.trim() });
    return ' ';
  }).replace(/\s{2,}/g, ' ').trim();
  return { nome: limpo || String(nome ?? '').trim(), etiquetas };
}

export function svgBandeira(iso, tamanho = 18) {
  if (!SVG[iso]) return '';
  return `<svg class="hy-bandeira" viewBox="0 0 30 20" width="${Math.round(tamanho * 1.5)}" height="${tamanho}" role="img" aria-label="${NOMES[iso]}"><title>${NOMES[iso]}</title>${SVG[iso]}</svg>`;
}

// HTML do nome com as bandeiras em fichas logo depois. esc vem de quem chama.
export function nomeComBandeiras(nome, esc, { tamanho = 16 } = {}) {
  const { nome: n, etiquetas } = etiquetasDoNome(nome);
  return `<span class="hy-nome-band"><span class="hy-nome-band-txt">${esc(n)}</span>${etiquetas.map((e) => `<span class="hy-band-ficha" title="${esc(e.texto)}">${svgBandeira(e.iso, tamanho)}${e.resto ? `<em>${esc(e.resto)}</em>` : ''}</span>`).join('')}</span>`;
}

export const CSS_BANDEIRAS = '.hy-nome-band{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}.hy-nome-band-txt{min-width:0;overflow-wrap:anywhere}.hy-band-ficha{display:inline-flex;align-items:center;gap:5px;padding:2px 7px 2px 3px;border:1px solid rgb(255 255 255 / .14);border-radius:999px;background:rgb(255 255 255 / .06);line-height:1}.hy-band-ficha:not(:has(em)){padding:2px 3px}.hy-band-ficha em{font-style:normal;font-size:11px;font-weight:700;letter-spacing:.04em;color:#d4d4d8}.hy-bandeira{display:block;border-radius:3px;box-shadow:0 0 0 1px rgb(0 0 0 / .35);overflow:hidden;flex:none}';
