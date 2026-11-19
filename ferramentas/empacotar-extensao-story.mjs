import { promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";
import { gerarExtensaoStory } from "../lib/story-extension.mjs";
const { bytes, versao, nome } = await gerarExtensaoStory();
const nomes = [nome, "extensao-story.zip", `extensao-story-teste-${versao}.zip`];
for (const nome of nomes) {
  const arquivo = new URL(`../public/${nome}`, import.meta.url);
  await fs.writeFile(arquivo, bytes);
  console.log(fileURLToPath(arquivo));
}
