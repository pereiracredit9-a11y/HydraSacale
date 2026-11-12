import {errosPlataformas} from "./platform-settings.mjs";
﻿// Conferência antes de agendar: pega o erro aqui, antes de o Instagram ou o TikTok recusarem o post.
// Roda igual no navegador e no servidor (mesmo arquivo), então o que a tela mostra é o que o servidor exige.
// Regras tiradas da documentação do Zernio para Instagram e TikTok (out/2026).

export const LIMITES = {
  instagram: { legenda: 2200, hashtags: 30, itens: 10, videoMaxSeg: 90, videoMaxBytes: 300 * 1024 * 1024, dobra: 125 },
  tiktok: { legendaVideo: 2200, legendaFoto: 4000, fotos: 35, videoMinSeg: 3, videoMaxSeg: 600 },
  story: { videoMinSeg: 3, videoMaxSeg: 60, videoMaxBytes: 100 * 1024 * 1024 },
};

const contarHashtags = (t) => (String(t || "").match(/(^|\s)#[\p{L}\p{N}_]+/gu) || []).length;

// recursos = o que a linha de publicação tem (linha GoHighLevel: sem Story e sem direct automático).
export function conferir(item, { recursos } = {}) {
  const r = [];
  const semDirect = recursos?.direct === false;
  const add = (nivel, texto, rede = null) => r.push({ nivel, texto, rede });
  const midias = item.midias || [];
  const imagens = midias.filter((m) => m.tipo === "image");
  const videos = midias.filter((m) => m.tipo === "video");
  const ig = item.redes?.instagram, tt = item.redes?.tiktok, yt = item.redes?.youtube;
  const leg = item.legenda || {};

  if (!ig && !tt && !yt) add("erro", "Escolha pelo menos uma rede: Instagram, TikTok ou YouTube.");
  if (yt && (videos.length !== 1 || imagens.length || midias.length !== 1)) add("erro", "YouTube aceita exatamente um vídeo por publicação.", "youtube");
  if (yt && item.story) add("erro", "Story só está disponível no Instagram.", "youtube");
  if (yt && recursos && !recursos.redes?.includes("youtube")) add("erro", "YouTube requer integração Zernio.", "youtube");
  for (const mensagem of errosPlataformas(item)) add("erro", mensagem);
  if (!midias.length) add("erro", "O post não tem imagem nem vídeo.");
  if (videos.length && imagens.length && tt) add("erro", "O TikTok não aceita foto e vídeo no mesmo post.", "tiktok");
  if (videos.length > 1 && tt) add("erro", "O TikTok aceita 1 vídeo por post.", "tiktok");

  // Story: só Instagram, 1 mídia em pé, sem legenda e sem comentário (some em 24 h)
  if (item.story && recursos?.story === false) add("erro", "Story não está disponível na linha GoHighLevel. Desligue “Publicar como Story” ou peça pro Claude trocar pra linha Zernio.", "instagram");
  if (item.story) {
    const L = LIMITES.story;
    if (tt) add("erro", "Story só sai no Instagram.", "tiktok");
    if (midias.length > 1) add("erro", "Story é uma imagem ou um vídeo por vez.", "instagram");
    for (const v of videos) {
      if (v.dur && v.dur > L.videoMaxSeg) add("erro", `Story com ${fmtSeg(v.dur)}. O Instagram aceita Story de até ${L.videoMaxSeg} segundos.`, "instagram");
      if (v.dur && v.dur < L.videoMinSeg) add("erro", "Story em vídeo precisa de pelo menos 3 segundos.", "instagram");
      if (v.bytes > L.videoMaxBytes) add("erro", `Vídeo com ${fmtMB(v.bytes)} (máximo 100 MB no Story).`, "instagram");
    }
    if (midias.some((m) => m.w && m.h && Math.abs(m.w / m.h - 9 / 16) > 0.02)) add("aviso", "Story fica melhor em pé, 9:16 (1080 × 1920). Em outro formato o Instagram põe faixas em volta.", "instagram");
    if (item.automacao?.ativa && !semDirect) add("erro", "Story não tem comentário. Pra responder quem responde o Story, use Conversas → Respostas automáticas → Nova resposta → Resposta no Story.", "instagram");
  }

  if (ig && !item.story) {
    const L = LIMITES.instagram;
    const t = String(leg.instagram || "");
    if (!t.trim()) add("aviso", "Legenda do Instagram vazia.", "instagram");
    if (t.length > L.legenda) add("erro", `Legenda do Instagram com ${t.length} caracteres (máximo ${L.legenda}).`, "instagram");
    const h = contarHashtags(t);
    if (h > L.hashtags) add("erro", `${h} hashtags no Instagram (máximo ${L.hashtags}).`, "instagram");
    else if (h > 5) add("aviso", `${h} hashtags. O Instagram recomenda de 3 a 5.`, "instagram");
    const primeira = t.split("\n")[0];
    if (primeira.length > L.dobra) add("aviso", `A primeira linha tem ${primeira.length} caracteres. O Instagram corta em ${L.dobra} e o resto fica escondido no “mais”.`, "instagram");
    if (midias.length > L.itens) add("erro", `Carrossel com ${midias.length} itens (o Instagram aceita até ${L.itens}).`, "instagram");
    for (const v of videos) {
      if (v.dur && midias.length === 1 && v.dur > L.videoMaxSeg) add("erro", `Reels com ${fmtSeg(v.dur)}. Pela API o Instagram aceita até ${L.videoMaxSeg} segundos.`, "instagram");
      if (v.bytes > L.videoMaxBytes) add("erro", `Vídeo com ${fmtMB(v.bytes)} (máximo 300 MB no Instagram).`, "instagram");
      if (v.w && v.h && midias.length === 1 && Math.abs(v.w / v.h - 9 / 16) > 0.02) add("aviso", "Reels fica melhor em pé, 9:16 (1080 × 1920).", "instagram");
    }
    for (const m of imagens) {
      if (m.w && m.h) {
        const p = m.w / m.h;
        if (p < 0.8 || p > 1.92) add("erro", `Imagem ${m.arquivo} fora da proporção aceita (de 4:5 até 1,91:1; o ideal é 4:5).`, "instagram");
      }
    }
    const proporcoes = midias.filter((m) => m.w && m.h).map((m) => (m.w / m.h).toFixed(2));
    if (midias.length > 1 && new Set(proporcoes).size > 1) add("aviso", "As imagens do carrossel têm proporções diferentes. O Instagram corta todas no formato da primeira.", "instagram");
  }

  if (tt && !item.story) {
    const L = LIMITES.tiktok;
    const t = String(leg.tiktok ?? leg.instagram ?? "");
    const max = videos.length ? L.legendaVideo : L.legendaFoto;
    if (t.length > max) add("erro", `Legenda do TikTok com ${t.length} caracteres (máximo ${max}).`, "tiktok");
    if (imagens.length > L.fotos) add("erro", `Mais de ${L.fotos} fotos no TikTok.`, "tiktok");
    for (const v of videos) {
      if (v.dur && v.dur < L.videoMinSeg) add("erro", "O TikTok precisa de vídeo com pelo menos 3 segundos.", "tiktok");
      if (v.dur && v.dur > L.videoMaxSeg) add("erro", "O TikTok aceita vídeo de até 10 minutos.", "tiktok");
      if (v.w && v.h && v.w > v.h) add("aviso", "Vídeo deitado no TikTok perde alcance. Prefira 9:16.", "tiktok");
    }
  }

  const auto = item.automacao;
  // legenda pede pra comentar uma palavra, mas ninguém vai receber nada no direct
  const pede = String(leg.instagram || "").match(/coment[ae]\s+(?:a palavra\s+)?["“']?([A-Za-zÀ-ÿ0-9]{2,30})["”']?/i);
  if (ig && !item.story && !semDirect && pede && !auto?.ativa) add("aviso", `A legenda pede pra comentar “${pede[1].toUpperCase()}”, mas a resposta no direct está desligada. Quem comentar não vai receber nada.`, "instagram");
  if (auto?.ativa && !item.story && !semDirect) {
    if (!ig) add("aviso", "A resposta no direct só funciona no Instagram.", "instagram");
    if (!String(auto.palavra || "").trim()) add("erro", "Falta a palavra que a pessoa comenta.", "instagram");
    if (!String(auto.mensagem || "").trim()) add("erro", "Falta a mensagem que vai no direct.", "instagram");
    if (/\s/.test(String(auto.palavra || "").trim())) add("erro", "A palavra do direct precisa ser uma palavra só, sem espaço.", "instagram");
    const link = String(auto.link || "").trim();
    if (link && !/^https?:\/\/\S+$/.test(link)) add("erro", "O link do direct precisa começar com https://", "instagram");
    const tam = String(auto.mensagem || "").trim().length + (link ? link.length + 2 : 0);
    const max = link ? 640 : 1000;
    if (tam > max) add("erro", `A mensagem do direct tem ${tam} caracteres. O Instagram aceita até ${max}${link ? " quando tem botão de link" : ""}.`, "instagram");
    if (auto.palavra && !String(leg.instagram || "").toLowerCase().includes(String(auto.palavra).toLowerCase())) {
      add("aviso", `A legenda não pede pra comentar “${auto.palavra}”. Sem isso, pouca gente comenta.`, "instagram");
    }
  }

  if (!r.some((x) => x.nivel === "erro")) {
    if (!r.length) add("ok", "Tudo certo pra agendar.");
  }
  return r;
}

export const temErro = (lista) => lista.some((x) => x.nivel === "erro");
export const fmtSeg = (s) => (s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`);
export const fmtMB = (b) => `${(b / 1024 / 1024).toFixed(0)} MB`;
