import { readFile } from "node:fs/promises";
import { zipArquivos } from "./zip.mjs";
export const ARQUIVOS_IMPORTADOR_TELEGRAM = ["transferidor.py", "test_transferidor.py", "requirements.txt", "Preparar-Importador.cmd", "Iniciar-Importador.cmd", "LEIA-ME.txt"];
export async function gerarKitTelegram() {
  return zipArquivos(await Promise.all(ARQUIVOS_IMPORTADOR_TELEGRAM.map(async nome => [nome, await readFile(new URL("../companion-telegram/" + nome, import.meta.url))])));
}
