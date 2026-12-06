// "Baixar PNG" do ranking: monta a lista do que vai na imagem (testável) e desenha em <canvas>, sem biblioteca.
const num = (n) => Number(n || 0).toLocaleString("pt-BR");
const plural = (n, um, varios) => num(n) + " " + (n === 1 ? um : varios);
const iniciais = (nome) => String(nome || "?").replace(/[^\p{L}\p{N}]+/gu, " ").trim().slice(0, 2).toUpperCase() || "?";
const diaDe = (dados, agora) => (/^\d{4}-\d{2}-\d{2}$/.test(dados?.dia || "") ? dados.dia : new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(agora)));
export const nomeArquivo = (dados, agora = Date.now()) => `ranking-${diaDe(dados, agora)}.png`;

const LARGURA = 1080, OURO = "#ffd75e", BRANCO = "#ffffff", FRACO = "#c9c4d6";
// x é o centro de cada coluna; os degraus terminam todos na mesma linha.
const PODIO = [
  { cx: 540, forma: "bolha", cor: "#f7c21a", bot: 200, botY: 232, premio: 128, topo: 480, degrau: 120, metal: ["#4a3a08", "#1b1608"], borda: "#f7c21a" },
  { cx: 196, forma: "macio", cor: "#d9dbe0", bot: 148, botY: 320, premio: 104, topo: 540, degrau: 90, metal: ["#3d3f45", "#16171a"], borda: "#d9dbe0" },
  { cx: 884, forma: "quadrado", cor: "#d98a4e", bot: 148, botY: 350, premio: 104, topo: 570, degrau: 66, metal: ["#45291a", "#18100b"], borda: "#d98a4e" },
];
const BASE = 990;

export function montarCartaz(dados, periodo = "dia", agora = Date.now()) {
  const dia = diaDe(dados, agora), br = dia.split("-").reverse().join("/");
  const linhas = (dados?.linhas || []).slice(0, 5), itens = [];
  const texto = (txt, x, y, tam, cor = BRANCO, extra = {}) => itens.push({ t: "texto", txt, x, y, tam, cor, peso: 700, alinh: "center", ...extra });
  const foto = (l, x, y, r, anel) => itens.push({ t: "foto", x, y, r, anel, iniciais: iniciais(l.nome), foto: /^(data:image\/|\/img\/)/.test(l.foto || "") ? l.foto : "" });

  texto("HYDRA SCALE", LARGURA / 2, 78, 30, OURO, { peso: 800, espaco: 8 });
  texto("Pódio dos players em destaque", LARGURA / 2, 152, 56, BRANCO, { peso: 800, max: 1000 });
  texto(periodo === "mes" ? `Mês ${dia.slice(5, 7)}/${dia.slice(0, 4)} · até ${br}` : `Hoje · ${br}`, LARGURA / 2, 204, 30, FRACO, { peso: 500 });

  PODIO.forEach((p, i) => {
    const l = linhas[i], n = i + 1, w = n === 1 ? 336 : 300, x = p.cx - w / 2, base = BASE - p.degrau;
    itens.push({ t: "bot", forma: p.forma, cor: p.cor, x: p.cx - p.bot * 0.66, y: p.botY - p.bot * 0.2, s: p.bot });
    if (n === 1) itens.push({ t: "trofeu", x: p.cx + 18, y: p.botY + p.bot * 0.8 - p.premio * 0.95, s: p.premio });
    else itens.push({ t: "medalha", n, x: p.cx + 16, y: p.botY + p.bot * 0.8 - p.premio, s: p.premio });
    itens.push({ t: "caixa", x, y: p.topo, w, h: base - p.topo - 6, r: 28, cores: p.metal, borda: p.borda, brilho: n === 1 ? 40 : 20 });
    itens.push({ t: "caixa", x, y: base, w, h: p.degrau, r: 18, cores: p.metal, borda: p.borda, brilho: 0 });
    texto(String(n), p.cx, base + p.degrau / 2 + 18, n === 1 ? 62 : 46, p.borda, { peso: 900 });
    if (!l) return texto("Lugar vago", p.cx, p.topo + 150, 30, FRACO, { peso: 500 });
    foto(l, p.cx, p.topo, 62, p.borda);
    texto(String(l.nome), p.cx, p.topo + 112, 36, BRANCO, { peso: 800, max: w - 28 });
    texto(num(l.views), p.cx, p.topo + 180, n === 1 ? 58 : 48, n === 1 ? OURO : BRANCO, { peso: 900, max: w - 24 });
    texto("views", p.cx, p.topo + 214, 26, FRACO, { peso: 500 });
    texto(plural(l.contas, "conta", "contas"), p.cx, p.topo + 266, 28, FRACO, { peso: 600, max: w - 24 });
    texto(plural(l.posts || 0, "post", "posts"), p.cx, p.topo + 304, 28, FRACO, { peso: 600, max: w - 24 });
  });

  let y = BASE + 34;
  for (const [i, l] of linhas.slice(3).entries()) {
    const meio = y + 56;
    itens.push({ t: "caixa", x: 46, y, w: 988, h: 112, r: 26, cores: ["#1d1b24", "#121117"], borda: "#3a3647", brilho: 0 });
    texto(String(i + 4), 100, meio + 13, 38, FRACO, { peso: 800 });
    foto(l, 196, meio, 40, "#5a556a");
    texto(String(l.nome), 262, meio - 6, 34, BRANCO, { peso: 800, alinh: "left", max: 480 });
    texto(`${plural(l.contas, "conta", "contas")} · ${plural(l.posts || 0, "post", "posts")}`, 262, meio + 34, 26, FRACO, { peso: 500, alinh: "left", max: 480 });
    texto(num(l.views), 1000, meio + 2, 40, BRANCO, { peso: 900, alinh: "right", max: 260 });
    texto("views", 1000, meio + 34, 24, FRACO, { peso: 500, alinh: "right" });
    y += 128;
  }
  const altura = y + 90;
  texto("Hydra Scale · ranking de views", LARGURA / 2, altura - 36, 26, FRACO, { peso: 500 });
  return { arquivo: `ranking-${dia}.png`, largura: LARGURA, altura, itens };
}

// ---------- desenho (só no navegador) ----------
const FONTE = "'Bricolage Grotesque',system-ui,'Segoe UI',sans-serif";
function gradiente(c, x, y, w, h, cores) {
  const g = c.createLinearGradient(x, y, x + w, y + h);
  cores.forEach((cor, i) => g.addColorStop(i / (cores.length - 1), cor));
  return g;
}
function redondo(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
const DESENHOS = {
  texto(c, i) {
    c.save();
    c.font = `${i.peso} ${i.tam}px ${FONTE}`; c.fillStyle = i.cor; c.textAlign = i.alinh; c.textBaseline = "alphabetic";
    if (i.espaco && "letterSpacing" in c) c.letterSpacing = i.espaco + "px";
    let s = i.txt;
    // Texto comprido: primeiro diminui até 75%, depois corta com reticências.
    if (i.max) {
      for (let t = i.tam; t > i.tam * 0.75 && c.measureText(s).width > i.max; t--) c.font = `${i.peso} ${t - 1}px ${FONTE}`;
      while (s.length > 1 && c.measureText(s).width > i.max) s = s.slice(0, -2).trimEnd() + "…";
    }
    c.fillText(s, i.x, i.y);
    c.restore();
  },
  caixa(c, i) {
    c.save();
    if (i.brilho) { c.shadowColor = i.borda; c.shadowBlur = i.brilho; }
    redondo(c, i.x, i.y, i.w, i.h, i.r); c.fillStyle = gradiente(c, i.x, i.y, i.w, i.h, i.cores); c.fill();
    c.shadowBlur = 0; c.lineWidth = 2.5; c.strokeStyle = i.borda; c.stroke();
    c.restore();
  },
  bot(c, i, { monoBots }) {
    if (!monoBots) return;
    const pelo = monoBots.criarBot(i.forma, i.cor, i.s).querySelector("canvas");
    c.drawImage(pelo, i.x, i.y, i.s, i.s);
    // Os olhos do bonequinho ficam num SVG por cima do pelo: aqui são redesenhados na mesma grade de 54.
    const [, , ox, oy] = monoBots.FORMAS[i.forma], k = i.s / 54;
    for (const cx of [ox - 6, ox + 6]) {
      c.save(); c.translate(i.x + (cx + 3) * k, i.y + (oy + 2) * k); c.rotate((14 * Math.PI) / 180);
      redondo(c, -3 * k, -5.6 * k, 6 * k, 13 * k, 3 * k); c.fillStyle = "rgba(18,0,28,.3)"; c.fill();
      redondo(c, -3 * k, -6.5 * k, 6 * k, 13 * k, 3 * k); c.fillStyle = "#fff3d8"; c.fill();
      c.restore();
    }
  },
  trofeu(c, i) {
    c.save(); c.translate(i.x, i.y); c.scale(i.s / 32, i.s / 32);
    const ouro = gradiente(c, 4, 4, 24, 24, ["#fff6c9", "#f7c21a", "#a8710a"]);
    c.shadowColor = "#f7c21a"; c.shadowBlur = 24; c.fillStyle = ouro; c.strokeStyle = ouro; c.lineWidth = 2.2; c.lineCap = "round";
    c.fill(new Path2D("M9 5h14v8a7 7 0 0 1-14 0z")); c.stroke(new Path2D("M9 7H5v2a6 6 0 0 0 5.4 6M23 7h4v2a6 6 0 0 1-5.4 6"));
    c.fill(new Path2D("M14.5 19.5h3l.6 4.5h-4.2zM10 24h12v4H10z"));
    c.shadowBlur = 0; c.fillStyle = "#fffbe8"; c.fill(new Path2D("m16 8 1.2 2.5 2.7.3-2 1.8.6 2.7-2.5-1.4-2.5 1.4.6-2.7-2-1.8 2.7-.3z"));
    c.restore();
  },
  medalha(c, i) {
    c.save(); c.translate(i.x, i.y); c.scale(i.s / 32, i.s / 32);
    const metal = gradiente(c, 6, 2, 20, 28, i.n === 2 ? ["#ffffff", "#c9ccd1", "#7d8086"] : ["#ffd9b8", "#d98a4e", "#8a4a22"]);
    c.fillStyle = metal; c.globalAlpha = 0.8; c.fill(new Path2D("M8 2h6l4 11h-6zM24 2h-6l-4 11h6z")); c.globalAlpha = 1;
    c.beginPath(); c.arc(16, 20.5, 9.5, 0, 2 * Math.PI); c.fill();
    c.beginPath(); c.arc(16, 20.5, 6.6, 0, 2 * Math.PI); c.strokeStyle = "rgba(255,255,255,.65)"; c.lineWidth = 1; c.stroke();
    c.fillStyle = "#1c1712"; c.font = `800 10.5px ${FONTE}`; c.textAlign = "center"; c.fillText(String(i.n), 16, 24.3);
    c.restore();
  },
  foto(c, i, { fotos }) {
    const img = fotos.get(i.foto);
    c.save();
    c.beginPath(); c.arc(i.x, i.y, i.r, 0, 2 * Math.PI); c.fillStyle = "#2b2636"; c.fill();
    if (img) {
      c.save(); c.clip();
      const lado = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
      c.drawImage(img, ((img.naturalWidth || img.width) - lado) / 2, ((img.naturalHeight || img.height) - lado) / 2, lado, lado, i.x - i.r, i.y - i.r, i.r * 2, i.r * 2);
      c.restore();
    } else {
      c.fillStyle = BRANCO; c.font = `800 ${Math.round(i.r * 0.7)}px ${FONTE}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(i.iniciais, i.x, i.y + 2);
    }
    c.beginPath(); c.arc(i.x, i.y, i.r, 0, 2 * Math.PI); c.lineWidth = 5; c.strokeStyle = i.anel; c.stroke();
    c.restore();
  },
};

export function desenharCartaz(canvas, cartaz, recursos) {
  canvas.width = cartaz.largura; canvas.height = cartaz.altura;
  const c = canvas.getContext("2d");
  c.fillStyle = "#000000"; c.fillRect(0, 0, cartaz.largura, cartaz.altura);
  const luz = c.createRadialGradient(540, 360, 0, 540, 360, 620);
  luz.addColorStop(0, "rgba(247,194,26,.2)"); luz.addColorStop(1, "rgba(247,194,26,0)");
  c.fillStyle = luz; c.fillRect(0, 0, cartaz.largura, cartaz.altura);
  for (const item of cartaz.itens) DESENHOS[item.t](c, item, recursos);
  return canvas;
}

const carregarFoto = (src) => new Promise((ok) => {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => ok(img); img.onerror = () => ok(null);
  img.src = src;
});
const paraBlob = (canvas) => new Promise((ok, erro) => {
  try { canvas.toBlob((b) => (b ? ok(b) : erro(Error("O navegador não gerou a imagem."))), "image/png"); } catch (e) { erro(e); }
});

export async function gerarPng(dados, periodo) {
  const cartaz = montarCartaz(dados, periodo);
  // Usa o mesmo módulo que a página já carregou: outro endereço instalaria o tema duas vezes.
  const endereco = document.querySelector('script[src*="mono-bots.mjs"]')?.src || new URL("./mono-bots.mjs", import.meta.url).href;
  const monoBots = await import(endereco).catch(() => null);
  const enderecos = [...new Set(cartaz.itens.filter((i) => i.t === "foto" && i.foto).map((i) => i.foto))];
  const fotos = new Map((await Promise.all(enderecos.map(async (e) => [e, await carregarFoto(e)]))).filter(([, img]) => img));
  await document.fonts?.ready;
  const canvas = document.createElement("canvas");
  let blob;
  try { blob = await paraBlob(desenharCartaz(canvas, cartaz, { monoBots, fotos })); }
  // Foto que "suja" o canvas impede exportar: refaz com as iniciais.
  catch { blob = await paraBlob(desenharCartaz(document.createElement("canvas"), cartaz, { monoBots, fotos: new Map() })); }
  return { blob, arquivo: cartaz.arquivo };
}

export async function baixarRanking(dados, periodo) {
  const { blob, arquivo } = await gerarPng(dados, periodo);
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = arquivo;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
