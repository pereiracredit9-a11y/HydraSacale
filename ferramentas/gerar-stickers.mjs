// Gera as figurinhas no MESMO desenho do kit do Post Easy:
// pílula branca com anel/sombra cinza, ícone de link azul, texto Bebas Neue azul
// (com leve engrossamento) e emojis Apple. As 5 originais do kit (sticker_1..5)
// entram como imagem e são normalizadas: recorte no alfa + pílula reescalada
// para 154px, tudo no mesmo canvas 1044x204. As novas (6..10) e as de inglês
// são desenhadas do zero pelo template.
//
// Chrome headless + canvas 2D, saída PNG com transparência.
// Uso: node ferramentas/gerar-stickers.mjs
import { promises as fs } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const PASTA = path.join(ROOT, "ferramentas", "stickers");
const SAIDA = path.join(ROOT, "public", "img", "stickers");
const CHROME = process.env.CHROME_BIN || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const LARGURA = 1080;
const ALTURA = 208;
const PILULA = 150;
const ANEL = 7;

// Novas brasileiras e kit em inglês. As 5 primeiras vêm do PNG original.
const NOVAS = [
  { id: "sticker_6", texto: "SÓ PRA VOCÊ", emojis: ["1f608"] },
  { id: "sticker_7", texto: "CAI DENTRO", emojis: ["1f525"] },
  { id: "sticker_8", texto: "TÁ QUENTE", emojis: ["1f975"] },
  { id: "sticker_9", texto: "ME CHAMA", emojis: ["1f440"] },
  { id: "sticker_10", texto: "ACABEI DE POSTAR", emojis: ["1f447"] },
  { id: "sticker_en_1", texto: "SECRET LINK", emojis: ["1f440"] },
  { id: "sticker_en_2", texto: "MY LAST POST", emojis: ["1f525"] },
  { id: "sticker_en_3", texto: "COME SEE ME", emojis: ["1f608"] },
  { id: "sticker_en_4", texto: "FREE GIFT", emojis: ["1f381"] },
  { id: "sticker_en_5", texto: "DON'T SHARE", emojis: ["1f92b"] },
  { id: "sticker_en_6", texto: "CLICK HERE", emojis: ["1f449"] },
];

const b64 = async (arquivo) => (await fs.readFile(arquivo)).toString("base64");
const dataUrl = async (arquivo, tipo = "image/png") => `data:${tipo};base64,${await b64(arquivo)}`;

const cfg = {
  largura: LARGURA,
  altura: ALTURA,
  pilula: PILULA,
  fonte: await dataUrl(path.join(PASTA, "bebas.woff2"), "font/woff2"),
  icone: await dataUrl(path.join(PASTA, "icone-link.png")),
  emojis: {},
  itens: [],
};

for (const codigo of new Set(NOVAS.flatMap((f) => f.emojis))) {
  cfg.emojis[codigo] = await dataUrl(path.join(PASTA, "emoji", `${codigo}.png`));
}

for (let i = 1; i <= 5; i++) {
  cfg.itens.push({ id: `sticker_${i}`, original: await dataUrl(path.join(PASTA, "originais", `sticker_${i}.png`)) });
}
for (const f of NOVAS) cfg.itens.push({ ...f, icone: cfg.icone });

const html = `<!doctype html><html><head><meta charset="utf-8"></head><body>
<canvas id="alvo" width="${LARGURA}" height="${ALTURA}"></canvas>
<script>
const CFG = ${JSON.stringify(cfg)};
const alvo = document.getElementById("alvo");
const ctx = alvo.getContext("2d");
const cache = {};

function carregar(src) {
  if (!cache[src]) {
    cache[src] = new Promise((ok, erro) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => erro(new Error("falha ao carregar imagem"));
      i.src = src;
    });
  }
  return cache[src];
}

// Caixa do branco da pílula (para reescalar as originais para 154px).
function medirPilula(dados, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (dados[p] > 246 && dados[p + 1] > 246 && dados[p + 2] > 246 && dados[p + 3] > 200) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return { x0, y0, x1, y1 };
}

function medirAlfa(dados, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (dados[(y * w + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return { x0, y0, x1, y1 };
}

async function desenharOriginal(item) {
  const img = await carregar(item.original);
  const off = new OffscreenCanvas(img.width, img.height);
  const octx = off.getContext("2d");
  octx.drawImage(img, 0, 0);
  const dados = octx.getImageData(0, 0, img.width, img.height).data;
  const branco = medirPilula(dados, img.width, img.height);
  const alfa = medirAlfa(dados, img.width, img.height);
  const f = CFG.pilula / (branco.y1 - branco.y0 + 1);
  const cw = alfa.x1 - alfa.x0 + 1;
  const ch = alfa.y1 - alfa.y0 + 1;
  const recorte = new OffscreenCanvas(cw, ch);
  recorte.getContext("2d").drawImage(img, alfa.x0, alfa.y0, cw, ch, 0, 0, cw, ch);
  const l = cw * f;
  const a = ch * f;
  // Centraliza pela pílula branca, não pelo recorte (a sombra é assimétrica).
  const centroX = ((branco.x0 + branco.x1) / 2 - alfa.x0) * f;
  const centroY = ((branco.y0 + branco.y1) / 2 - alfa.y0) * f;
  ctx.drawImage(recorte, CFG.largura / 2 - centroX, CFG.altura / 2 - centroY, l, a);
}

async function desenharNova(item) {
  const icone = 121;
  const emojiL = 122;
  const gapIcone = 38;
  const gapTexto = 22;
  const gapEmoji = 16;
  const padEsq = 21;
  const padDir = 40;
  const maxTexto = 600;

  let fonte = 126;
  ctx.font = fonte + "px Bebas";
  let tw = ctx.measureText(item.texto).width;
  if (tw > maxTexto) {
    fonte = (fonte * maxTexto) / tw;
    ctx.font = fonte + "px Bebas";
    tw = ctx.measureText(item.texto).width;
  }

  const n = item.emojis.length;
  const largura = padEsq + icone + gapIcone + tw + (n ? gapTexto + n * emojiL + (n - 1) * gapEmoji : 0) + padDir;
  const x0 = (CFG.largura - largura) / 2;
  const y0 = (CFG.altura - CFG.pilula) / 2;

  // Anel cinza + sombra, depois a pílula branca.
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.34)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 7;
  ctx.fillStyle = "#a9a8a7";
  ctx.beginPath();
  ctx.roundRect(x0 - ${ANEL}, y0 - ${ANEL}, largura + ${ANEL * 2}, CFG.pilula + ${ANEL * 2}, 46);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#fdfdfd";
  ctx.beginPath();
  ctx.roundRect(x0, y0, largura, CFG.pilula, 40);
  ctx.fill();

  const img = await carregar(item.icone);
  ctx.drawImage(img, x0 + padEsq, CFG.altura / 2 - icone / 2, icone, icone);

  const cap = ctx.measureText("H").actualBoundingBoxAscent;
  const tx = x0 + padEsq + icone + gapIcone;
  const ty = CFG.altura / 2 + cap / 2;
  ctx.fillStyle = "#008bfc";
  ctx.strokeStyle = "#008bfc";
  ctx.lineWidth = Math.max(1.2, fonte * 0.02);
  ctx.lineJoin = "round";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.strokeText(item.texto, tx, ty);
  ctx.fillText(item.texto, tx, ty);

  let ex = tx + tw + gapTexto;
  for (const codigo of item.emojis) {
    const em = await carregar(CFG.emojis[codigo]);
    ctx.drawImage(em, ex, CFG.altura / 2 - emojiL / 2, emojiL, emojiL);
    ex += emojiL + gapEmoji;
  }
}

async function desenhar(item) {
  ctx.clearRect(0, 0, CFG.largura, CFG.altura);
  if (item.original) await desenharOriginal(item);
  else await desenharNova(item);
  return alvo.toDataURL("image/png");
}

window.gerar = async () => {
  const face = new FontFace("Bebas", "url(" + CFG.fonte + ")");
  await face.load();
  document.fonts.add(face);
  await document.fonts.ready;
  const saida = [];
  for (const item of CFG.itens) saida.push({ id: item.id, png: await desenhar(item) });
  return JSON.stringify(saida);
};
</script></body></html>`;

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const perfil = path.join(tmpdir(), `hydra-stickers-${process.pid}`);
const porta = 9400 + Math.floor(Math.random() * 300);
const chrome = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  "--hide-scrollbars", `--user-data-dir=${perfil}`, `--remote-debugging-port=${porta}`, "about:blank",
], { stdio: "ignore" });

let ws;
try {
  let info;
  for (let i = 0; i < 80 && !info; i++) {
    try { info = await (await fetch(`http://127.0.0.1:${porta}/json/version`)).json(); }
    catch { await pausa(150); }
  }
  if (!info) throw Error("O Chrome não abriu a porta de depuração.");
  ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((ok, erro) => { ws.onopen = ok; ws.onerror = () => erro(Error("WS do Chrome falhou.")); });

  let seq = 0;
  const pendentes = new Map();
  ws.onmessage = (e) => {
    const d = JSON.parse(e.data);
    if (d.id && pendentes.has(d.id)) {
      const { ok, erro } = pendentes.get(d.id);
      pendentes.delete(d.id);
      d.error ? erro(Error(d.error.message)) : ok(d.result);
    }
  };
  const enviar = (method, params = {}, sessionId) => new Promise((ok, erro) => {
    const id = ++seq;
    pendentes.set(id, { ok, erro });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });

  const { targetId } = await enviar("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await enviar("Target.attachToTarget", { targetId, flatten: true });
  const sess = (m, p) => enviar(m, p, sessionId);
  await sess("Page.enable");
  await sess("Runtime.enable");
  const { frameTree } = await sess("Page.getFrameTree");
  await sess("Page.setDocumentContent", { frameId: frameTree.frame.id, html });

  const resposta = await sess("Runtime.evaluate", {
    expression: "window.gerar()", awaitPromise: true, returnByValue: true,
  });
  if (resposta.exceptionDetails) throw Error(JSON.stringify(resposta.exceptionDetails));
  if (typeof resposta.result?.value !== "string") {
    console.log("depuracao:", JSON.stringify(resposta).slice(0, 800));
    throw Error("o gerador não devolveu a lista");
  }
  const lista = JSON.parse(resposta.result.value);

  for (const { id, png } of lista) {
    const buffer = Buffer.from(png.replace(/^data:image\/png;base64,/, ""), "base64");
    await fs.writeFile(path.join(SAIDA, `${id}.png`), buffer);
    console.log("ok", id, buffer.length + " bytes");
  }
} finally {
  try { ws?.close(); } catch {}
  chrome.kill();
  await pausa(400);
  await fs.rm(perfil, { recursive: true, force: true }).catch(() => {});
}
