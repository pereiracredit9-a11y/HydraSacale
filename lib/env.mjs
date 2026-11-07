// Carrega o .env.local (ou .env) da pasta do app antes de qualquer coisa.
// Sem dependências: lê o arquivo e joga nas variáveis de processo, sem sobrescrever as que já existem.
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function carregarEnv() {
  for (const nome of [".env.local", ".env"]) {
    const arquivo = path.join(RAIZ, nome);
    if (!existsSync(arquivo)) continue;
    const texto = readFileSync(arquivo, "utf8");
    for (const linhaBruta of texto.split(/\r?\n/)) {
      const linha = linhaBruta.trim();
      if (!linha || linha.startsWith("#")) continue;
      const igual = linha.indexOf("=");
      if (igual < 1) continue;
      const chave = linha.slice(0, igual).trim();
      let valor = linha.slice(igual + 1).trim();
      if ((valor.startsWith('"') && valor.endsWith('"')) || (valor.startsWith("'") && valor.endsWith("'"))) {
        valor = valor.slice(1, -1);
      }
      if (!(chave in process.env)) process.env[chave] = valor;
    }
  }
  return {
    supabaseConfigurado: !!(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL),
  };
}
