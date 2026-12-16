// Conserta arquivos que foram gravados duas vezes em UTF-8 ("Ã§" no lugar de "ç").
// A volta é exata: cada caractere do texto corrompido representa um byte do original
// lido como Windows-1252; basta remontar os bytes e decodificar em UTF-8.
//
// Uso: node scripts/corrigir-acentos.mjs [--aplicar] [pasta ou arquivo...]
import fs from "node:fs/promises";
import path from "node:path";

const decoder = new TextDecoder("windows-1252");
const volta = new Map();
for (let b = 0x80; b <= 0xff; b++) {
  const c = decoder.decode(Uint8Array.of(b));
  if (c && c !== "\ufffd" && !volta.has(c)) volta.set(c, b);
}
const SOSPEITA = /[ÃÂ]/;

export function desfazer(texto) {
  const bytes = [];
  for (const c of texto) {
    const cp = c.codePointAt(0);
    if (cp < 0x80) { bytes.push(cp); continue; }
    const b = volta.get(c);
    if (b === undefined) return null; // caractere fora do CP1252: não mexe
    bytes.push(b);
  }
  const saida = Buffer.from(bytes).toString("utf8");
  if (saida.includes("\ufffd")) return null;
  return saida;
}

async function arquivos(alvo, lista = []) {
  const st = await fs.stat(alvo).catch(() => null);
  if (!st) return lista;
  if (st.isFile()) { if (/\.(mjs|js|html|css|json|md|txt)$/i.test(alvo)) lista.push(alvo); return lista; }
  for (const e of await fs.readdir(alvo, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".git") continue;
    await arquivos(path.join(alvo, e.name), lista);
  }
  return lista;
}

const args = process.argv.slice(2);
const aplicar = args.includes("--aplicar");
const alvos = args.filter((a) => a !== "--aplicar");
if (!alvos.length) alvos.push("public", "ferramentas/cloacker-portable/dist/Cloacker/public");

let mexidos = 0, pulados = 0;
for (const alvo of alvos) {
  for (const arquivo of await arquivos(alvo)) {
    const texto = await fs.readFile(arquivo, "utf8").catch(() => null);
    if (!texto || !SOSPEITA.test(texto)) continue;
    const corrigido = desfazer(texto);
    if (!corrigido || corrigido === texto) { pulados++; console.log("pulado:", arquivo); continue; }
    const antes = (texto.match(/[ÃÂ]/g) || []).length;
    const depois = (corrigido.match(/[ÃÂ]/g) || []).length;
    console.log((aplicar ? "corrigido: " : "corrigiria: ") + arquivo + "  Ã/Â " + antes + " -> " + depois);
    if (aplicar) await fs.writeFile(arquivo, corrigido, "utf8");
    mexidos++;
  }
}
console.log(`\n${aplicar ? "arquivos corrigidos" : "arquivos a corrigir"}: ${mexidos}${pulados ? ` (pulados: ${pulados})` : ""}`);
