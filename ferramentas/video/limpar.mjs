// Libera espaço: apaga projetos de vídeo antigos (o vídeo pronto continua no estúdio, em conteudo/).
//   node ferramentas/video/limpar.mjs            → lista o que apagaria (projetos com mais de 30 dias)
//   node ferramentas/video/limpar.mjs --dias 15 --apagar
// Também entram os originais já usados: editar/feitos e postar/enviados (os posts continuam no estúdio).
import path from "node:path";
import { promises as fs } from "node:fs";
import { PROJETOS, P } from "./comum.mjs";

const a = process.argv.slice(2);
const iDias = a.indexOf("--dias");
const dias = iDias >= 0 && Number.isFinite(Number(a[iDias + 1])) && Number(a[iDias + 1]) >= 0 ? Number(a[iDias + 1]) : 30;
const apagar = a.includes("--apagar");
const limite = Date.now() - dias * 86400_000;

async function tamanho(dir) {
  let t = 0;
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    t += e.isDirectory() ? await tamanho(p) : (await fs.stat(p)).size;
  }
  return t;
}

const lista = [];
for (const e of await fs.readdir(PROJETOS, { withFileTypes: true }).catch(() => [])) {
  if (!e.isDirectory() || e.name.startsWith("_")) continue;
  const dir = path.join(PROJETOS, e.name);
  const st = await fs.stat(dir);
  if (st.mtimeMs > limite) continue;
  lista.push({ projeto: e.name, mb: +((await tamanho(dir)) / 1048576).toFixed(1) });
  if (apagar) await fs.rm(dir, { recursive: true, force: true });
}
for (const sub of [path.join(P.base, "editar", "feitos"), path.join(P.base, "postar", "enviados")]) {
  for (const e of await fs.readdir(sub, { withFileTypes: true }).catch(() => [])) {
    if (!e.isDirectory()) continue;
    const dir = path.join(sub, e.name);
    if ((await fs.stat(dir)).mtimeMs > limite) continue;
    lista.push({ projeto: path.relative(P.base, dir).split(path.sep).join("/"), mb: +((await tamanho(dir)) / 1048576).toFixed(1) });
    if (apagar) await fs.rm(dir, { recursive: true, force: true });
  }
}
const total = lista.reduce((s, x) => s + x.mb, 0);
console.log(JSON.stringify({ ok: true, apagou: apagar, dias, projetos: lista, liberadoMB: +total.toFixed(1), aviso: apagar ? undefined : "Nada foi apagado. Rode de novo com --apagar pra liberar o espaço." }, null, 2));
