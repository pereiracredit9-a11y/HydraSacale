// Gráfico de linha com área, desenhado à mão em SVG (sem biblioteca). Só monta o texto do SVG;
// quem põe na tela e cuida do mouse é o app.mjs. Cores vêm das variáveis do tema (--marca, --linha...).

// Escala "redonda" pro eixo: 0, 250, 500, 750, 1.000 em vez de 0, 237, 474...
function passoRedondo(bruto) {
  const p = 10 ** Math.floor(Math.log10(bruto || 1));
  const n = bruto / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

// Curva suave que não passa do ponto (monotônica): não inventa pico nem vale que não existe.
function caminhoSuave(x, y) {
  const n = x.length;
  if (n < 2) return n ? `M${x[0]},${y[0]}` : "";
  const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  m.push(d[0]);
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  let c = `M${x[0].toFixed(1)},${y[0].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (x[i + 1] - x[i]) / 3;
    c += ` C${(x[i] + h).toFixed(1)},${(y[i] + m[i] * h).toFixed(1)} ${(x[i + 1] - h).toFixed(1)},${(y[i + 1] - m[i + 1] * h).toFixed(1)} ${x[i + 1].toFixed(1)},${y[i + 1].toFixed(1)}`;
  }
  return c;
}

// valores: números (um por dia); rotulos: texto curto de cada dia (ex.: "08/10").
// Devolve o SVG e as posições de cada ponto (pra dica do mouse).
export function graficoLinha(valores, rotulos, { largura = 720, altura = 240, fmt = String, estreito = false } = {}) {
  const esq = estreito ? 38 : 48, dir = 14, cima = 22, baixo = 28;
  const w = Math.max(200, largura), h = altura;
  const min = Math.min(0, ...valores), maxV = Math.max(...valores, 0);
  const faixa = maxV - min || 1;
  const passo = passoRedondo(faixa / 4);
  const topo = Math.ceil(maxV / passo) * passo || passo, fundo = Math.floor(min / passo) * passo;
  const X = (i) => esq + (valores.length < 2 ? (w - esq - dir) / 2 : (i * (w - esq - dir)) / (valores.length - 1));
  const Y = (v) => cima + ((topo - v) * (h - cima - baixo)) / (topo - fundo || 1);
  const xs = valores.map((_, i) => X(i)), ys = valores.map(Y);
  const linhas = [];
  for (let v = fundo; v <= topo + passo / 2; v += passo) {
    linhas.push(`<line class="g-grade${v === 0 ? " zero" : ""}" x1="${esq}" x2="${w - dir}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/>
      <text class="g-eixo" x="${esq - 8}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${fmt(v)}</text>`);
  }
  const nRot = Math.min(valores.length, estreito ? 4 : 7);
  const idxRot = [...new Set(Array.from({ length: nRot }, (_, k) => Math.round((k * (valores.length - 1)) / Math.max(1, nRot - 1))))];
  const datas = idxRot.map((i, k) => `<text class="g-eixo" x="${xs[i].toFixed(1)}" y="${h - 8}" text-anchor="${k === 0 ? "start" : k === idxRot.length - 1 ? "end" : "middle"}">${rotulos[i] || ""}</text>`).join("");
  const linha = caminhoSuave(xs, ys);
  const base = Y(Math.max(0, fundo));
  const area = linha ? `${linha} L${xs.at(-1).toFixed(1)},${base.toFixed(1)} L${xs[0].toFixed(1)},${base.toFixed(1)} Z` : "";
  const ult = valores.length - 1;
  const svg = `<svg class="g-svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico dia a dia">
    <defs><linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" style="stop-color:var(--marca);stop-opacity:.6"/><stop offset=".65" style="stop-color:var(--marca);stop-opacity:.14"/><stop offset="1" style="stop-color:var(--marca);stop-opacity:0"/>
    </linearGradient></defs>
    ${linhas.join("")}
    <path class="g-area" d="${area}"/>
    <path class="g-linha" d="${linha}"/>
    ${ult >= 0 ? `<circle class="g-halo" cx="${xs[ult].toFixed(1)}" cy="${ys[ult].toFixed(1)}" r="9"/><circle class="g-ponto" cx="${xs[ult].toFixed(1)}" cy="${ys[ult].toFixed(1)}" r="4.5"/>` : ""}
    ${datas}
    <line class="g-mira" x1="0" x2="0" y1="${cima}" y2="${h - baixo}" visibility="hidden"/>
    <circle class="g-ponto g-mira-p" r="5" cx="0" cy="0" visibility="hidden"/>
    <rect class="g-toque" x="${esq}" y="0" width="${w - esq - dir}" height="${h}" fill="transparent"/>
  </svg>`;
  return { svg, xs, ys, esq, dir, largura: w };
}
