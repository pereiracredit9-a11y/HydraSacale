// Publicação direta no Instagram (API do Instagram com login do Instagram, graph.instagram.com).
// Fluxo oficial: 1) cria o contêiner de mídia, 2) espera o Instagram processar (vídeo), 3) publica com media_publish.
// Sem dependências do navegador nem do banco: o token chega pronto e `request` pode ser trocado nos testes.
import { parseMetaJson } from './instagram-login.mjs';
export const GRAPH = "https://graph.instagram.com/v25.0";
export const TIPOS = ["reel", "foto", "story", "carrossel"];
const falha = (codigo, mensagem, status = 400) => Object.assign(new Error(mensagem || codigo), { code: codigo, status });

// Só URLs públicas em https: o Instagram baixa o arquivo do endereço informado.
export function urlPublica(v) {
  let u; try { u = new URL(String(v || "")); } catch { throw falha("url_invalida", "Informe o endereço (https) do arquivo."); }
  if (u.protocol !== "https:" || u.username || u.password) throw falha("url_invalida", "O arquivo precisa estar em um endereço https público.");
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0|\[)/i.test(u.hostname) || u.hostname.endsWith(".local") || u.hostname.endsWith(".internal")) throw falha("url_invalida", "O endereço do arquivo precisa ser público.");
  return u.href;
}
const ehVideo = (url) => /\.(mp4|mov|m4v)(\?|$)/i.test(url);

// Monta o corpo do contêiner conforme o tipo de publicação.
export function corpoContainer({ tipo, url, legenda = "", compartilharNoFeed = true, capa = "", textoAlt = "", itemDeCarrossel = false, trialParams }) {
  if (!TIPOS.includes(tipo)) throw falha("tipo_invalido", "Escolha reel, foto, story ou carrossel.");
  const u = urlPublica(url), c = String(legenda || "").slice(0, 2200), corpo = {};
  if (tipo === "reel") { if (!ehVideo(u)) throw falha("midia_invalida", "O Reel precisa ser um vídeo (.mp4 ou .mov)."); Object.assign(corpo, { media_type: "REELS", video_url: u, share_to_feed: compartilharNoFeed ? "true" : "false" }); if (capa) corpo.cover_url = urlPublica(capa); }
  else if (tipo === "story") Object.assign(corpo, { media_type: "STORIES", [ehVideo(u) ? "video_url" : "image_url"]: u });
  else if (tipo === "foto") { if (ehVideo(u)) throw falha("midia_invalida", "Foto precisa ser uma imagem (.jpg ou .png)."); corpo.image_url = u; }
  else if (itemDeCarrossel) { Object.assign(corpo, { is_carousel_item: "true", [ehVideo(u) ? "video_url" : "image_url"]: u }); if (ehVideo(u)) corpo.media_type = "VIDEO"; }
  if (c && !itemDeCarrossel && tipo !== "story") corpo.caption = c;
  if (textoAlt && (tipo === "foto")) corpo.alt_text = String(textoAlt).slice(0, 1000);
  if (trialParams) {
    if (tipo !== 'reel' || !['MANUAL', 'SS_PERFORMANCE'].includes(trialParams.graduationStrategy)) throw falha('tipo_invalido', 'Configuração de Reel de teste inválida.');
    corpo.trial_params = JSON.stringify({ graduation_strategy: trialParams.graduationStrategy });
  }
  return corpo;
}

export class InstagramPublisher {
  constructor({ request = fetch, dormir = (ms) => new Promise((r) => setTimeout(r, ms)), tentativas = 40, intervaloMs = 3000, timeoutMs = 30000 } = {}) { Object.assign(this, { request, dormir, tentativas, intervaloMs, timeoutMs }); }

  async chamar(caminho, token, { metodo = "GET", corpo } = {}) {
    let r, d;
    try {
      r = await this.request(`${GRAPH}/${caminho}`, { method: metodo, headers: { Authorization: `Bearer ${token}`, ...(corpo ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) }, ...(corpo ? { body: new URLSearchParams(corpo).toString() } : {}), redirect: "error", signal: AbortSignal.timeout(this.timeoutMs) });
      d = typeof r.text === 'function' ? parseMetaJson(await r.text()) : await r.json();
    } catch { throw falha("instagram_indisponivel", "O Instagram não respondeu. Tente de novo em instantes.", 503); }
    if (!r.ok || d?.error) {
      const e = d?.error || {};
      if (e.code === 190) throw falha("reconexao", "A conexão com o Instagram expirou. Conecte a conta de novo em Ajustes.", 401);
      if (e.code === 4 || e.code === 17 || e.code === 32 || e.code === 613) throw falha("limite", "O Instagram limitou as requisições. Espere um pouco e tente de novo.", 429);
      throw falha("instagram_recusou", String(e.error_user_msg || e.message || "O Instagram recusou a publicação.").slice(0, 240), 422);
    }
    return d;
  }

  // Espera o vídeo/imagem ficar pronto. IN_PROGRESS segue; ERROR/EXPIRED encerram com o motivo.
  async aguardar(id, token) {
    for (let i = 0; i < this.tentativas; i++) {
      const s = await this.chamar(`${encodeURIComponent(id)}?fields=status_code,status`, token);
      if (s.status_code === "FINISHED") return;
      if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw falha("processamento", "O Instagram não conseguiu processar o arquivo" + (s.status ? ": " + String(s.status).slice(0, 160) : "") + ".", 422);
      await this.dormir(this.intervaloMs);
    }
    throw falha("demorou", "O Instagram ainda está processando o vídeo. Confira o perfil em alguns minutos antes de tentar de novo.", 202);
  }

  async limite(token, igUserId) {
    const d = await this.chamar(`${encodeURIComponent(igUserId)}/content_publishing_limit?fields=quota_usage,config`, token);
    const x = d?.data?.[0] || {}; return { usado: Number(x.quota_usage) || 0, total: Number(x.config?.quota_total) || 100 };
  }

  async publicar({ token, igUserId, tipo, urls, legenda = "", compartilharNoFeed = true, capa = "", textoAlt = "", trialParams }) {
    if (!token || !/^\d+$/.test(String(igUserId || ""))) throw falha("conta_invalida", "Conta do Instagram não identificada.");
    const lista = (Array.isArray(urls) ? urls : [urls]).filter(Boolean);
    if (!lista.length) throw falha("midia_invalida", "Informe o arquivo a publicar.");
    const lim = await this.limite(token, igUserId).catch(() => null);
    if (lim && lim.usado >= lim.total) throw falha("limite", "A conta atingiu o limite de publicações das últimas 24 horas.", 429);
    let criacao;
    if (tipo === "carrossel") {
      if (lista.length < 2 || lista.length > 10) throw falha("midia_invalida", "O carrossel precisa de 2 a 10 mídias.");
      const filhos = [];
      for (const url of lista) { const f = await this.chamar(`${igUserId}/media`, token, { metodo: "POST", corpo: corpoContainer({ tipo, url, itemDeCarrossel: true }) }); await this.aguardar(f.id, token); filhos.push(f.id); }
      criacao = await this.chamar(`${igUserId}/media`, token, { metodo: "POST", corpo: { media_type: "CAROUSEL", children: filhos.join(","), ...(legenda ? { caption: String(legenda).slice(0, 2200) } : {}) } });
    } else {
      if (lista.length !== 1) throw falha("midia_invalida", "Este tipo aceita um único arquivo.");
      criacao = await this.chamar(`${igUserId}/media`, token, { metodo: "POST", corpo: corpoContainer({ tipo, url: lista[0], legenda, compartilharNoFeed, capa, textoAlt, trialParams }) });
    }
    await this.aguardar(criacao.id, token);
    const pub = await this.chamar(`${igUserId}/media_publish`, token, { metodo: "POST", corpo: { creation_id: criacao.id } });
    let permalink = ""; try { permalink = (await this.chamar(`${encodeURIComponent(pub.id)}?fields=permalink`, token)).permalink || ""; } catch { /* o post já saiu */ }
    return { ok: true, id: pub.id, permalink, tipo };
  }
}
