// Baixa um arquivo de uma URL https pública (para copiar mídias de outro serviço para o Telegram).
// Protege contra SSRF: só https, nada de IP/rede privada (também depois de redirecionamentos) e tamanho limitado.
import dns from "node:dns/promises";
import net from "node:net";

const falha = (m, status = 400) => Object.assign(new Error(m), { status });
export const resolverDns = async (h) => (await dns.lookup(h, { all: true })).map((r) => r.address);
export const LIMITE_BYTES = 49 * 1024 * 1024; // limite de envio de arquivos por bot no Telegram: 50 MB

export function ipPrivado(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v === "::1" || v === "::" || v.startsWith("fe8") || v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb") || v.startsWith("fc") || v.startsWith("fd")) return true;
  const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v); return m ? ipPrivado(m[1]) : false;
}

export async function validar(url, resolver = resolverDns) {
  let u; try { u = new URL(url); } catch { throw falha("Link inválido."); }
  if (u.protocol !== "https:") throw falha("Só links https são aceitos.");
  if (u.username || u.password || (u.port && u.port !== "443")) throw falha("Link não permitido.");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (/^localhost$|\.local$|\.internal$/i.test(host) || net.isIP(host)) throw falha("Link não permitido.");
  const ips = await resolver(host).catch(() => []); if (!ips.length) throw falha("Não consegui resolver o endereço do link.");
  if (ips.some(ipPrivado)) throw falha("Link não permitido.");
  return u;
}

export async function baixarPublico(url, { fetcher = fetch, resolver = async (h) => (await dns.lookup(h, { all: true })).map((r) => r.address), limite = LIMITE_BYTES, tempoMs = 45000 } = {}) {
  let atual = String(url || "").trim();
  for (let salto = 0; salto < 4; salto++) {
    const u = await validar(atual, resolver);
    const r = await fetcher(u.href, { redirect: "manual", signal: AbortSignal.timeout(tempoMs), headers: { Accept: "*/*" } }).catch(() => { throw falha("Não consegui baixar o arquivo do link.", 502); });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { atual = new URL(r.headers.get("location"), u).href; continue; }
    if (!r.ok) throw falha(`O link respondeu com erro ${r.status}.`, 502);
    const mime=(r.headers.get("content-type")||"application/octet-stream").split(";")[0].trim().toLowerCase();
    if(/^(text\/html|application\/(json|xhtml\+xml))$/.test(mime))throw falha("O link devolveu uma página de acesso ou erro, não o arquivo de mídia. Abra o arquivo na origem e forneça um link público válido.",422);
    const tam = Number(r.headers.get("content-length")); if (tam > limite) throw falha("O arquivo passa do limite de 49 MB do Telegram.", 413);
    const partes = []; let total = 0;
    for await (const parte of r.body) { total += parte.length; if (total > limite) throw falha("O arquivo passa do limite de 49 MB do Telegram.", 413); partes.push(Buffer.from(parte)); }
    if (!total) throw falha("O arquivo veio vazio.", 502);
    return { bytes: Buffer.concat(partes), mime };
  }
  throw falha("Redirecionamentos demais no link.");
}
