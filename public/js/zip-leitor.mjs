// Leitor mínimo de ZIP (métodos "sem compressão" e "deflate"), para o navegador e o Node. Ignora caminhos perigosos.
const LIMITE_ARQUIVO = 400 * 1024 * 1024, LIMITE_ITENS = 1000;
export async function lerZip(buffer) {
  const u8 = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let fim = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { fim = i; break; }
  if (fim < 0) throw new Error("Este arquivo não é um ZIP válido.");
  const total = dv.getUint16(fim + 10, true), itens = new Map(), dec = new TextDecoder();
  if (total > LIMITE_ITENS) throw new Error("ZIP com arquivos demais.");
  let p = dv.getUint32(fim + 16, true);
  for (let i = 0; i < total; i++) {
    if (p + 46 > u8.length || dv.getUint32(p, true) !== 0x02014b50) throw new Error("ZIP danificado.");
    const metodo = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const nome = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cl;
    if (nome.endsWith("/") || /(^|\/)\.\.(\/|$)|^\/|\\/.test(nome)) continue;
    itens.set(nome, {
      nome, tamanho: usize, metodo,
      async ler() {
        if (usize > LIMITE_ARQUIVO) throw new Error("Arquivo grande demais dentro do ZIP.");
        const lnl = dv.getUint16(off + 26, true), lel = dv.getUint16(off + 28, true), ini = off + 30 + lnl + lel, dados = u8.subarray(ini, ini + csize);
        if (metodo === 0) return dados;
        if (metodo !== 8) throw new Error("Este ZIP usa uma compressão não suportada.");
        const ds = new DecompressionStream("deflate-raw"), w = ds.writable.getWriter(); w.write(dados); w.close();
        return new Uint8Array(await new Response(ds.readable).arrayBuffer());
      },
    });
  }
  return itens;
}