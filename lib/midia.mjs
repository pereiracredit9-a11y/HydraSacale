// Mede imagem e vídeo sem programa externo: largura, altura e duração.
// PNG, JPEG e WebP pelo cabeçalho; MP4 e MOV pelas caixas moov/mvhd/tkhd (inclui vídeo girado do iPhone).
import { promises as fs } from "node:fs";
import { tipoMidia } from "./util.mjs";

export async function medir(arquivo) {
  const tipo = tipoMidia(arquivo);
  const st = await fs.stat(arquivo);
  const base = { tipo, bytes: st.size };
  try {
    if (tipo === "image") return { ...base, ...(await medirImagem(arquivo)) };
    if (tipo === "video") return { ...base, ...(await medirVideo(arquivo)) };
  } catch {
    // arquivo estranho: segue sem medidas, a conferência avisa
  }
  return base;
}

async function lerTrecho(arquivo, inicio, tamanho) {
  const fh = await fs.open(arquivo, "r");
  try {
    const buf = Buffer.alloc(tamanho);
    const { bytesRead } = await fh.read(buf, 0, tamanho, inicio);
    return buf.subarray(0, bytesRead);
  } finally {
    await fh.close();
  }
}

async function medirImagem(arquivo) {
  const b = await lerTrecho(arquivo, 0, 256 * 1024);
  if (b.length >= 24 && b.readUInt32BE(0) === 0x89504e47) {
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      const len = b.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
      }
      i += 2 + len;
    }
    return {};
  }
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
    const chunk = b.toString("ascii", 12, 16);
    if (chunk === "VP8X") return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
    if (chunk === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (chunk === "VP8L") {
      const v = b.readUInt32LE(21);
      return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 };
    }
  }
  return {};
}

async function medirVideo(arquivo) {
  const { size } = await fs.stat(arquivo);
  // acha a caixa moov no nível de cima (pode estar no começo ou no fim)
  let pos = 0;
  while (pos + 8 <= size) {
    const h = await lerTrecho(arquivo, pos, 16);
    if (h.length < 8) break;
    let tam = h.readUInt32BE(0);
    const tipo = h.toString("ascii", 4, 8);
    let cab = 8;
    if (tam === 1) { tam = Number(h.readBigUInt64BE(8)); cab = 16; }
    else if (tam === 0) tam = size - pos;
    if (tam < cab) break;
    if (tipo === "moov") {
      if (tam > 64 * 1024 * 1024) return {};
      const moov = await lerTrecho(arquivo, pos + cab, tam - cab);
      return lerMoov(moov);
    }
    pos += tam;
  }
  return {};
}

function* caixas(buf, inicio = 0, fim = buf.length) {
  let p = inicio;
  while (p + 8 <= fim) {
    let tam = buf.readUInt32BE(p);
    const tipo = buf.toString("ascii", p + 4, p + 8);
    let cab = 8;
    if (tam === 1) { tam = Number(buf.readBigUInt64BE(p + 8)); cab = 16; }
    else if (tam === 0) tam = fim - p;
    if (tam < cab || p + tam > fim) return;
    yield { tipo, ini: p + cab, fim: p + tam };
    p += tam;
  }
}

function lerMoov(moov) {
  const out = {};
  for (const c of caixas(moov)) {
    if (c.tipo === "mvhd") {
      const v = moov[c.ini];
      const escala = v === 1 ? moov.readUInt32BE(c.ini + 20) : moov.readUInt32BE(c.ini + 12);
      const dur = v === 1 ? Number(moov.readBigUInt64BE(c.ini + 24)) : moov.readUInt32BE(c.ini + 16);
      if (escala > 0) out.dur = Math.round((dur / escala) * 10) / 10;
    }
    if (c.tipo === "trak" && !out.w) {
      for (const t of caixas(moov, c.ini, c.fim)) {
        if (t.tipo !== "tkhd") continue;
        const v = moov[t.ini];
        const m = t.ini + 4 + (v === 1 ? 32 : 20) + 16; // início da matriz
        const fx = (o) => moov.readInt32BE(m + o) / 65536;
        const w = moov.readUInt32BE(m + 36) / 65536;
        const h = moov.readUInt32BE(m + 40) / 65536;
        if (w > 0 && h > 0) {
          const girado = Math.abs(fx(0)) < 0.01 && Math.abs(fx(16)) < 0.01;
          out.w = Math.round(girado ? h : w);
          out.h = Math.round(girado ? w : h);
        }
      }
    }
  }
  return out;
}
