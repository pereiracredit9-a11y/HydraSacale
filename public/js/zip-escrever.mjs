// Escritor mínimo de ZIP (sem compressão) para o navegador e o Node. Recebe { "nome.ext": "texto" } e devolve os bytes.
const TABELA = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (u8) => { let c = 0xffffffff; for (const b of u8) c = TABELA[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

export function escreverZip(arquivos) {
  const enc = new TextEncoder(), partes = [], central = [];
  let pos = 0, tamCentral = 0;
  const cabecalho = (tam, campos) => { const u8 = new Uint8Array(tam), dv = new DataView(u8.buffer); for (const [off, bytes, v] of campos) bytes === 4 ? dv.setUint32(off, v, true) : dv.setUint16(off, v, true); return u8; };
  for (const [nome, texto] of Object.entries(arquivos)) {
    const n = enc.encode(nome), dados = enc.encode(texto), crc = crc32(dados);
    // 0x0800 = nomes em UTF-8; 0x21 = data mínima válida (01/01/1980)
    const local = cabecalho(30, [[0, 4, 0x04034b50], [4, 2, 20], [6, 2, 0x0800], [12, 2, 0x21], [14, 4, crc], [18, 4, dados.length], [22, 4, dados.length], [26, 2, n.length]]);
    const item = cabecalho(46, [[0, 4, 0x02014b50], [4, 2, 20], [6, 2, 20], [8, 2, 0x0800], [14, 2, 0x21], [16, 4, crc], [20, 4, dados.length], [24, 4, dados.length], [28, 2, n.length], [42, 4, pos]]);
    partes.push(local, n, dados); central.push(item, n);
    pos += local.length + n.length + dados.length; tamCentral += item.length + n.length;
  }
  const total = Object.keys(arquivos).length;
  const fim = cabecalho(22, [[0, 4, 0x06054b50], [8, 2, total], [10, 2, total], [12, 4, tamCentral], [16, 4, pos]]);
  const todas = [...partes, ...central, fim], saida = new Uint8Array(pos + tamCentral + 22);
  let o = 0; for (const p of todas) { saida.set(p, o); o += p.length; }
  return saida;
}
