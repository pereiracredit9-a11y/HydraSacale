import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { validar, resolverDns } from "./baixar-publico.mjs";

// A URL da mídia remota vem do post (o usuário pode gravar qualquer https), então cada salto
// passa pela mesma proteção anti-SSRF do baixarPublico: só https público, nada de rede interna,
// e redirecionamentos são conferidos um a um em vez de seguidos às cegas.
// `validarUrl` existe só para testes que transmitem de um servidor local.
export async function transmitirMidia(req, res, url, { resolver = resolverDns, validarUrl = (u) => validar(u, resolver) } = {}) {
  const headers = req.headers.range ? { Range: req.headers.range } : {};
  let atual = String(url || ""), upstream;
  for (let salto = 0; ; salto++) {
    if (salto > 3) throw Object.assign(new Error("Redirecionamentos demais na mídia remota."), { status: 502 });
    const u = await validarUrl(atual);
    upstream = await globalThis.fetch(u.href, { headers, redirect: "manual", signal: AbortSignal.timeout(60_000) });
    const destino = upstream.status >= 300 && upstream.status < 400 && upstream.headers.get("location");
    if (!destino) break;
    atual = new URL(destino, u).href;
  }
  const saida = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  for (const nome of ["content-type", "content-length", "content-range", "accept-ranges"]) {
    const valor = upstream.headers.get(nome);
    if (valor) saida[nome] = valor;
  }
  // Só imagem, vídeo ou áudio (anexos de direct) saem com o tipo original; qualquer outra coisa (HTML, SVG, JSON) vira download.
  if (!/^(image\/(jpeg|png|webp|gif|heic|heif|avif)|video\/[\w.+-]+|audio\/(mpeg|mp3|mp4|aac|ogg|opus|wav|x-wav|wave|webm|x-m4a|m4a|flac|3gpp|amr))\s*(;|$)/i.test(saida["content-type"] || "")) saida["content-type"] = "application/octet-stream";
  if (!upstream.ok && upstream.status !== 416) throw Object.assign(new Error("O provedor não disponibilizou esta mídia. Atualize o feed e tente novamente."), { status: 502 });
  res.writeHead(upstream.status, saida);
  if (!upstream.body) return res.end();
  await pipeline(Readable.fromWeb(upstream.body), res);
}
