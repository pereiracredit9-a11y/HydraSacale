import { promises as fs } from "node:fs";
import { fileURLToPath } from "node:url";
import { gerarExtensaoStory } from "../lib/story-extension.mjs";
const { bytes, versao } = await gerarExtensaoStory();
const nomes = ["extensao-story.zip", `extensao-story-teste-${versao}.zip`, "extensao-story-teste-1.2.0.zip", "extensao-story-teste-1.2.1.zip", "extensao-story-teste-1.3.0.zip", "extensao-story-teste-1.3.1.zip"];
for (const nome of nomes) {
  const arquivo = new URL(`../public/${nome}`, import.meta.url);
  await fs.writeFile(arquivo, bytes);
  console.log(fileURLToPath(arquivo));
}
