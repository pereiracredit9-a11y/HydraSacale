// Wan 3.0 (Alibaba) pela fila do fal.ai. Usa a chave do Machine Studio (FalStudio), sempre no servidor.
// Parâmetros conferidos em https://fal.ai/models/alibaba/wan-3.0/<modo>/llms.txt (30/11/2026).

import { WAN_MODOS, WAN_RESOLUCOES, WAN_PROPORCOES } from "../public/js/machine-wan-modelos.mjs";

const falha = (m, status = 400) => Object.assign(new Error(m), { status });
const MB = 1024 ** 2;
const TIPOS = { "image/png": 25, "image/jpeg": 25, "image/webp": 25, "video/mp4": 90, "video/quicktime": 90, "video/webm": 90, "audio/mpeg": 25, "audio/wav": 25, "audio/x-wav": 25, "audio/mp4": 25, "audio/x-m4a": 25 };

function link(url, rotulo) {
  const s = String(url || "").trim();
  if (!/^https:\/\/[^\s]+$/i.test(s) || s.length > 2000) throw falha(`${rotulo}: use um arquivo enviado ou um link https.`);
  return s;
}
function lista(v, max, rotulo) {
  const l = (Array.isArray(v) ? v : []).filter(Boolean);
  if (l.length > max) throw falha(`${rotulo}: até ${max} arquivos.`);
  return l.map((u) => link(u, rotulo));
}

export function montarPedidoWan(p = {}) {
  const modo = Object.hasOwn(WAN_MODOS, p.modo) ? WAN_MODOS[p.modo] : null;
  if (!modo) throw falha("Escolha um modelo da Wan 3.0.");
  const duracao = p.duracao === "auto" ? null : Number(p.duracao ?? 5);
  if (duracao !== null && (!Number.isInteger(duracao) || duracao < 2 || duracao > 30)) throw falha("A duração vai de 2 a 30 segundos.");
  const input = {
    resolution: WAN_RESOLUCOES.includes(p.resolucao) ? p.resolucao : "720p",
    aspect_ratio: WAN_PROPORCOES.includes(p.proporcao) ? p.proporcao : "adaptive",
    duration: duracao,
    audio: p.audio !== false,
    enable_prompt_expansion: p.expandir !== false,
    enable_thinking: p.pensar === true,
  };
  if (p.seed !== undefined && p.seed !== null && String(p.seed).trim() !== "") {
    const s = Number(p.seed);
    if (!Number.isInteger(s) || s < 0 || s > 2147483647) throw falha("Seed deve ser um número inteiro de 0 a 2147483647.");
    input.seed = s;
  }
  const prompt = String(p.prompt || "").trim().slice(0, 5000);
  if (prompt) input.prompt = prompt;
  if (p.modo === "texto" && !prompt) throw falha("Escreva a descrição do vídeo.");
  if (modo.quadros) {
    if (!p.inicio) throw falha("Envie a primeira foto.");
    input.start_image_url = link(p.inicio, "Primeira foto");
    if (p.fim) input.end_image_url = link(p.fim, "Última foto");
  }
  if (p.modo === "referencia") {
    const videos = lista(p.videos, 5, "Vídeos de referência"), imagens = lista(p.imagens, 10, "Fotos de referência"), audios = lista(p.audios, 5, "Áudios de referência");
    if (!prompt && !videos.length && !imagens.length && !audios.length) throw falha("Envie ao menos uma referência ou escreva a descrição.");
    if (imagens.length) input.reference_image_urls = imagens;
    if (videos.length) input.reference_video_urls = videos;
    if (audios.length) input.reference_audio_urls = audios;
  }
  return { modelo: modo.endpoint, input };
}

function recusa(status, j) {
  const motivo = typeof j?.detail === "string" ? j.detail : Array.isArray(j?.detail) ? j.detail.map((d) => d.msg).filter(Boolean).join("; ") : "";
  if (/exhausted balance/i.test(motivo)) return falha("Sua conta do fal está sem saldo. Adicione créditos em fal.ai/dashboard/usage-billing/credits.", 502);
  if (status === 401) return falha("A chave do fal foi recusada. Confira em Administração › Machine Studio.", 502);
  return falha(motivo ? "O fal recusou o pedido: " + motivo.slice(0, 220) : "O fal recusou o pedido.", 502);
}

export async function rodarWan(studio, pedido) {
  const { modelo, input } = montarPedidoWan(pedido);
  const { key } = await studio.pedirChave();
  let r;
  try {
    r = await studio.fetcher(`https://queue.fal.run/${modelo}`, { method: "POST", headers: { Authorization: "Key " + key, "Content-Type": "application/json" }, signal: AbortSignal.timeout(60000), body: JSON.stringify(input) });
  } catch { throw falha("O fal não respondeu ao envio. Antes de gerar de novo, confira no painel do fal se o pedido entrou, para não pagar duas vezes.", 503); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw recusa(r.status, j);
  return { modelo, requestId: j.request_id || null, statusUrl: studio.urlFal(j.status_url), responseUrl: studio.urlFal(j.response_url) };
}

// O navegador envia o arquivo direto ao fal (a Vercel limita o corpo das requisições); a chave fica aqui.
export async function prepararUpload(studio, { nome, tipo, tamanho } = {}) {
  if (!Object.hasOwn(TIPOS, tipo)) throw falha("Formato não aceito. Use PNG, JPG, WEBP, MP4, MOV, WEBM, MP3, WAV ou M4A.");
  if (!(Number(tamanho) > 0) || Number(tamanho) > TIPOS[tipo] * MB) throw falha(`O arquivo precisa ter até ${TIPOS[tipo]} MB.`);
  const { key } = await studio.pedirChave();
  const file_name = String(nome || "arquivo").normalize("NFD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^[.-]+/, "").slice(-80) || "arquivo";
  let r;
  try {
    r = await studio.fetcher("https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3", { method: "POST", headers: { Authorization: "Key " + key, "Content-Type": "application/json" }, signal: AbortSignal.timeout(30000), body: JSON.stringify({ content_type: tipo, file_name }) });
  } catch { throw falha("Não consegui iniciar o envio ao fal.", 503); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw recusa(r.status, j);
  if (!/^https:\/\//.test(j.upload_url || "") || !/^https:\/\//.test(j.file_url || "")) throw falha("O fal não devolveu o endereço de envio.", 502);
  return { uploadUrl: j.upload_url, fileUrl: j.file_url };
}
