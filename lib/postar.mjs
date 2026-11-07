// Pasta "postar": a pessoa joga conteúdo PRONTO e ele vira post no estúdio sozinho (sem editar nada).
//   video.mp4 / foto.jpg soltos     → um post cada
//   uma subpasta com várias mídias  → um carrossel (na ordem do nome: 01, 02, 03…)
//   legenda.txt dentro da subpasta  → vira a legenda do post
//   capa.jpg ao lado de um vídeo    → capa do Reels
// O arquivo original vai pra postar/enviados/AAAA-MM-DD/. Só importa o que parou de crescer (cópia terminada).
import path from "node:path";
import { promises as fs } from "node:fs";
import { novoId, tipoMidia, hojeLocal } from "./util.mjs";

const IGNORA = new Set(["enviados", "desktop.ini", ".ds_store", "thumbs.db"]);
const tamanhos = new Map(); // arquivo/pasta → tamanho na última olhada (pra saber se a cópia terminou)

async function tamanho(alvo) {
  const st = await fs.stat(alvo);
  if (!st.isDirectory()) return st.size;
  let soma = 0;
  for (const n of await fs.readdir(alvo)) soma += (await fs.stat(path.join(alvo, n)).catch(() => ({ size: 0 }))).size;
  return soma;
}
const titulo = (nome) => nome.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "Post da pasta";

async function mover(origem, pastaDia) {
  await fs.mkdir(pastaDia, { recursive: true });
  let destino = path.join(pastaDia, path.basename(origem));
  if (await fs.stat(destino).catch(() => null)) destino = path.join(pastaDia, `${Date.now()}-${path.basename(origem)}`);
  await fs.rename(origem, destino).catch(async () => { await fs.cp(origem, destino, { recursive: true }); await fs.rm(origem, { recursive: true, force: true }); });
}

// Devolve a lista de posts criados nesta passada.
export async function importarPostar(P) {
  const pasta = path.join(P.base, "postar");
  await fs.mkdir(pasta, { recursive: true });
  const criados = [];
  const dia = path.join(pasta, "enviados", hojeLocal());
  for (const ent of await fs.readdir(pasta, { withFileTypes: true })) {
    if (IGNORA.has(ent.name.toLowerCase()) || ent.name.startsWith(".") || ent.name.startsWith("~")) continue;
    const alvo = path.join(pasta, ent.name);
    let arquivos = [];
    let legenda = "";
    if (ent.isDirectory()) {
      const nomes = (await fs.readdir(alvo)).sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
      arquivos = nomes.filter((n) => tipoMidia(n));
      if (nomes.some((n) => n.toLowerCase() === "legenda.txt")) legenda = (await fs.readFile(path.join(alvo, nomes.find((n) => n.toLowerCase() === "legenda.txt")), "utf8")).trim();
    } else if (tipoMidia(ent.name)) arquivos = [ent.name];
    else continue;
    if (!arquivos.length) continue;
    // espera a cópia terminar: só importa quando o tamanho é o mesmo de uma olhada pra outra
    const t = await tamanho(alvo).catch(() => -1);
    if (t <= 0 || tamanhos.get(alvo) !== t) { tamanhos.set(alvo, t); continue; }
    tamanhos.delete(alvo);
    const id = novoId(titulo(ent.name));
    const destino = path.join(P.conteudo, id);
    await fs.mkdir(destino, { recursive: true });
    const base = ent.isDirectory() ? alvo : pasta;
    for (const [i, n] of arquivos.entries()) {
      // mantém a ordem e um nome limpo (01.jpg, 02.mp4…); capa.jpg continua capa
      const ext = path.extname(n).toLowerCase();
      const novo = /^capa\./i.test(n) ? `capa${ext}` : arquivos.length > 1 ? `${String(i + 1).padStart(2, "0")}${ext}` : `${tipoMidia(n) === "video" ? "video" : "foto"}${ext}`;
      await fs.copyFile(path.join(base, n), path.join(destino, novo));
    }
    if (legenda) await fs.writeFile(path.join(destino, "legenda.txt"), legenda, "utf8");
    await fs.writeFile(path.join(destino, "item.json"), JSON.stringify({ titulo: titulo(ent.name), origem: "pasta", legenda: legenda ? { instagram: legenda, tiktok: legenda } : undefined }, null, 2), "utf8");
    await mover(alvo, dia);
    criados.push({ id, titulo: titulo(ent.name), arquivos: arquivos.length });
  }
  return criados;
}
