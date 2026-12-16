// Utilidades sem dependência: caminhos, JSON gravado com segurança, ids e tipos de arquivo.
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Pastas de trabalho. Os testes apontam para outra pasta com ESTUDIO_PASTA.
export function pastas(base = process.env.ESTUDIO_PASTA || (process.env.VERCEL === "1" ? "/tmp/estudio-conteudo" : RAIZ)) {
  return {
    base,
    dados: path.join(base, "dados"),
    conteudo: path.join(base, "conteudo"),
    publico: path.join(RAIZ, "public"),
    demo: path.join(RAIZ, "demo"),
  };
}

export async function lerJSON(arquivo, padrao = null) {
  try {
    return JSON.parse(await fs.readFile(arquivo, "utf8"));
  } catch (e) {
    if (e.code === "ENOENT") return padrao;
    if (e instanceof SyntaxError) throw new Error(`O arquivo ${path.basename(arquivo)} está corrompido (JSON inválido).`);
    throw e;
  }
}

// Grava num arquivo temporário e renomeia: um travamento no meio nunca deixa o JSON pela metade.
export async function gravarJSON(arquivo, dados) {
  await fs.mkdir(path.dirname(arquivo), { recursive: true });
  // nome temporário único: duas gravações no mesmo milissegundo não podem dividir o mesmo arquivo
  const tmp = `${arquivo}.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(dados, null, 2), "utf8");
  // no Windows a troca falha por um instante se outra leitura está com o arquivo aberto: tenta de novo
  for (let i = 0; ; i++) {
    try { await fs.rename(tmp, arquivo); break; }
    catch (e) {
      if (i >= 8 || !["EPERM", "EBUSY", "EACCES"].includes(e.code)) { await fs.rm(tmp, { force: true }); throw e; }
      await new Promise((r) => setTimeout(r, 25 * (i + 1)));
    }
  }
  return dados;
}

// Cabeçalho de download que preserva acentos e espaços (RFC 5987) com um
// nome ASCII de reserva para clientes antigos.
export function disposicaoDownload(nome) {
  const original = String(nome || "arquivo").replace(/[\r\n"]/g, "_");
  const ascii = original.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7e]/g, "_").replace(/[\\"]/g, "_") || "arquivo";
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(original)}`;
}

// Data de hoje no relógio do computador (AAAA-MM-DD). toISOString daria a data de Londres: à noite no Brasil já seria amanhã.
export function hojeLocal(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function novoId(titulo = "post") {
  const data = hojeLocal();
  return `${data}-${slug(titulo).slice(0, 40).replace(/-+$/, "") || "post"}-${crypto.randomBytes(3).toString("hex")}`;
}

export function slug(texto) {
  return String(texto || "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

const MIMES = {
  ".webmanifest": "application/manifest+json", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".ogg": "audio/ogg",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm",
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2",
};
export const mimeDe = (arquivo) => MIMES[path.extname(arquivo).toLowerCase()] || "application/octet-stream";
export const tipoMidia = (arquivo) => {
  const m = mimeDe(arquivo);
  return m.startsWith("image/") ? "image" : m.startsWith("video/") ? "video" : null;
};

// Nome de arquivo seguro: sem barras, sem "..", sem caracteres estranhos.
export function nomeSeguro(nome) {
  const base = path.basename(String(nome || "")).normalize("NFC");
  const limpo = base.replace(/[^\p{L}\p{N}._ -]/gu, "_").replace(/^\.+/, "").slice(0, 120);
  return limpo || `arquivo-${Date.now()}`;
}

export const idValido = (id) => typeof id === "string" && /^[a-z0-9][a-z0-9-]{2,90}$/.test(id);

// A API do Supabase devolve no máximo 1000 linhas por consulta (max_rows), mesmo com .limit(20000): o resto some em silêncio.
// Lê em páginas de 1000 até `max` linhas. `montar` devolve uma consulta nova a cada chamada (já com filtros e ordem estável).
export async function lerTudo(montar, max = 20000, passo = 1000) {
  const linhas = [];
  for (let de = 0; linhas.length < max; de += passo) {
    const r = await montar().range(de, de + passo - 1);
    if (r.error) return { data: null, error: r.error };
    linhas.push(...r.data);
    if (r.data.length < passo) break;
  }
  return { data: linhas.slice(0, max), error: null };
}
