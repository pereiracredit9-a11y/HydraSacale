// Cartões do topo do Dashboard: os seis coloridos, cada um na cor do seu bonequinho, com texto em contraste AA.
import test from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";

// OKLCH -> luminância relativa (WCAG).
function luminancia(L, C, h) {
  const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((v) => Math.min(1, Math.max(0, v)));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
const cores = (txt) => [...txt.matchAll(/oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/g)].map((m) => m.slice(1).map(Number));

test("os seis cartões têm gradiente próprio e o texto passa de 4,5:1 sobre todas as pontas", async () => {
  const css = await fs.readFile(new URL("../public/css/dashboard.css", import.meta.url), "utf8");
  const tinta = cores(css.match(/--kpi-tinta:(oklch\([^)]*\))/)[1])[0];
  const matizes = [];
  for (let n = 1; n <= 6; n++) {
    const regra = css.match(new RegExp("\\.dash-kpis>article:nth-child\\(" + n + "\\)\\{--kpi-a:(oklch\\([^)]*\\));--kpi-b:(oklch\\([^)]*\\))"));
    assert.ok(regra, "cartão " + n + " sem cor");
    for (const fundo of cores(regra[1] + regra[2])) {
      const [x, y] = [luminancia(...fundo), luminancia(...tinta)].sort((p, q) => q - p);
      assert.ok((x + 0.05) / (y + 0.05) >= 4.5, "contraste baixo no cartão " + n);
      matizes[n - 1] = fundo[2];
    }
  }
  assert.equal(new Set(matizes).size, 6);
  assert.match(css, /\.dash-kpis>article\{background:linear-gradient\([^;]*var\(--kpi-a\)[^;]*var\(--kpi-b\)\)!important/);
});

test("a ordem dos cartões no painel continua a que o CSS pinta", async () => {
  const js = await fs.readFile(new URL("../public/js/dashboard.mjs", import.meta.url), "utf8");
  const lista = js.match(/const metricas=\[.*\];/)[0];
  assert.deepEqual([...lista.matchAll(/\['([^']+)',[^,]+,'(\w+)'/g)].map((m) => m[2]), ["views", "posts", "media", "curtidas", "comentarios", "seguidores"]);
});
