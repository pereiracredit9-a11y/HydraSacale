import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

export async function transmitirMidia(req, res, url) {
  const headers = req.headers.range ? { Range: req.headers.range } : {};
  const upstream = await fetch(url, { headers, signal: AbortSignal.timeout(60_000) });
  const saida = { "Cache-Control": "private, no-store" };
  for (const nome of ["content-type", "content-length", "content-range", "accept-ranges"]) {
    const valor = upstream.headers.get(nome);
    if (valor) saida[nome] = valor;
  }
  if (!upstream.ok && upstream.status !== 416) throw Object.assign(new Error("O provedor não disponibilizou esta mídia. Atualize o feed e tente novamente."), { status: 502 });
  res.writeHead(upstream.status, saida);
  if (!upstream.body) return res.end();
  await pipeline(Readable.fromWeb(upstream.body), res);
}
