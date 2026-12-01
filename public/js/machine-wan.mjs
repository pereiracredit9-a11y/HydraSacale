// Machine Studio › Wan 3.0: escolher o modelo, enviar vídeo/fotos/áudio, ajustar e gerar.
import { WAN_MODOS, WAN_RESOLUCOES, WAN_PROPORCOES, estimativaWan } from "./machine-wan-modelos.mjs";

const CAMPOS = {
  videos: { titulo: "Seus vídeos", dica: "Até 5, somando no máximo 15 s. No texto: Video 1, Video 2…", tipos: "video/mp4,video/quicktime,video/webm", max: 5 },
  imagens: { titulo: "Fotos do modelo / referências", dica: "Até 10. No texto: Image 1, Image 2…", tipos: "image/png,image/jpeg,image/webp", max: 10 },
  audios: { titulo: "Áudios (opcional)", dica: "Até 5, somando no máximo 15 s. No texto: Audio 1…", tipos: "audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a", max: 5 },
  inicio: { titulo: "Primeira foto", dica: "O vídeo começa nela.", tipos: "image/png,image/jpeg,image/webp", max: 1 },
  fim: { titulo: "Última foto (opcional)", dica: "O vídeo termina nela.", tipos: "image/png,image/jpeg,image/webp", max: 1 },
};
const novo = () => ({ modo: "referencia", prompt: "", resolucao: "720p", proporcao: "adaptive", duracao: "5", audio: true, expandir: true, pensar: false, seed: "", arquivos: { videos: [], imagens: [], audios: [], inicio: [], fim: [] }, job: null, enviando: false });
const rodando = (job) => !!job && !["COMPLETED", "ERRO"].includes(job.status);
const camposDoModo = (modo) => modo === "referencia" ? ["videos", "imagens", "audios"] : WAN_MODOS[modo].quadros ? ["inicio", "fim"] : [];
export const estadoWan = (u) => (u.wan ||= novo());

export function cartaoWan(u) {
  return `<article class="ms-card ms-card-wan">
    <button class="ms-card-capa wan-capa" data-wan="abrir" aria-label="Abrir Wan 3.0"><b>Wan 3.0</b>${rodando(u.wan?.job) ? '<span class="ms-card-rodando"><span class="ms-dot"></span>Gerando</span>' : ""}</button>
    <div class="ms-card-info"><h3>Wan 3.0</h3><p class="ms-desc">Envie seu vídeo e o modelo, descreva e gere do seu jeito. Também cria a partir de foto ou texto.</p>
      <div class="ms-row"><button class="btn prim" data-wan="abrir">Abrir Wan 3.0</button></div></div>
  </article>`;
}

function campoArquivos(w, campo, esc) {
  const c = CAMPOS[campo], itens = w.arquivos[campo];
  return `<div class="wan-campo"><b>${c.titulo}</b><small>${c.dica}</small>
    <div class="wan-itens">${itens.map((a, i) => `<figure class="wan-item">${a.previa ? (a.tipo.startsWith("video") ? `<video src="${esc(a.previa)}" muted playsinline controls></video>` : a.tipo.startsWith("image") ? `<img src="${esc(a.previa)}" alt="">` : "") : ""}
      <figcaption>${esc(a.nome)}${a.url ? "" : " · enviando…"}</figcaption><button type="button" class="btn sm" data-wan="tirar" data-campo="${campo}" data-i="${i}" aria-label="Remover ${esc(a.nome)}">Remover</button></figure>`).join("")}</div>
    ${itens.length < c.max ? `<label class="wan-soltar" data-wan-drop="${campo}">Escolher ou soltar arquivo<input type="file" data-wan-file="${campo}" accept="${c.tipos}" ${c.max > 1 ? "multiple" : ""}></label>` : ""}
  </div>`;
}

function textoEstimativa(w) {
  const seg = w.arquivos.videos.reduce((s, a) => s + (a.segundos || 0), 0), v = estimativaWan(w.modo, w.resolucao, w.duracao, seg);
  if (v === null) return "Duração automática: o preço depende dos segundos gerados.";
  return `Custo estimado: US$ ${v.toFixed(2)}${w.modo === "referencia" && seg ? ` (inclui ${Math.round(seg)} s do seu vídeo)` : ""}`;
}

function saida(w, esc) {
  const j = w.job;
  if (!j) return '<p class="ms-status">O vídeo gerado aparece aqui.</p>';
  if (j.video) return `<video class="wan-resultado" src="${esc(j.video)}" controls playsinline></video><a class="btn prim" href="${esc(j.video)}" download="wan-3.mp4" target="_blank" rel="noopener">Baixar vídeo</a><small class="ms-sub">Baixe para guardar: o link do fal não é permanente.</small>`;
  if (j.status === "ERRO") return `<p class="ms-aviso ruim">${esc(j.erro || "A geração falhou.")}</p>${j.responseUrl ? '<button class="btn sm" data-wan="conferir">Conferir de novo</button>' : ""}`;
  return `<p class="ms-status" role="status"><span class="ms-dot"></span>${j.status === "IN_QUEUE" ? "Na fila" + (j.fila != null ? ` (posição ${j.fila})` : "") : j.status === "ENVIANDO" ? "Enviando o pedido…" : "Gerando o vídeo…"}</p><small class="ms-sub">Pode sair desta tela; o andamento fica salvo.</small>`;
}

export function vWan(u, cfg, esc) {
  const w = estadoWan(u);
  const opcao = (v, atual, rotulo = v) => `<option value="${v}" ${v === atual ? "selected" : ""}>${rotulo}</option>`;
  const chave = (nome, rotulo) => `<label class="wan-chave"><input type="checkbox" data-wan-campo="${nome}" ${w[nome] ? "checked" : ""}> ${rotulo}</label>`;
  const segundos = ["auto", ...Array.from({ length: 29 }, (_, i) => String(i + 2))];
  const ocupado = w.enviando || rodando(w.job) || Object.values(w.arquivos).flat().some((a) => !a.url);
  return `<div class="ms-pagina wan-pagina">
    <header class="ms-cab"><div><span class="rotulo">MACHINE STUDIO</span><h1>Wan 3.0</h1><p class="ms-sub">${esc(WAN_MODOS[w.modo].ajuda)}</p></div><button class="btn sm" data-wan="voltar">Voltar aos workflows</button></header>
    ${cfg.configurado ? "" : '<p class="ms-aviso">Configure a chave do fal na tela de workflows para liberar o envio e a geração.</p>'}
    <div class="wan-modos" role="radiogroup" aria-label="Modelo">${Object.entries(WAN_MODOS).map(([id, m]) => `<button type="button" role="radio" aria-checked="${id === w.modo}" class="btn ${id === w.modo ? "prim" : ""}" data-wan="modo" data-modo="${id}">${m.nome}</button>`).join("")}</div>
    <div class="wan-colunas">
      <section class="wan-painel">
        ${camposDoModo(w.modo).map((c) => campoArquivos(w, c, esc)).join("")}
        <label class="wan-campo"><b>Como você quer o vídeo</b><textarea rows="5" maxlength="5000" data-wan-campo="prompt" placeholder="${w.modo === "referencia" ? "Ex.: coloque a pessoa da Image 1 fazendo os movimentos do Video 1" : "Descreva a cena e o movimento"}">${esc(w.prompt)}</textarea></label>
        <div class="wan-ajustes">
          <label>Qualidade<select data-wan-campo="resolucao">${WAN_RESOLUCOES.map((r) => opcao(r, w.resolucao)).join("")}</select></label>
          <label>Formato<select data-wan-campo="proporcao">${WAN_PROPORCOES.map((r) => opcao(r, w.proporcao, r === "adaptive" ? "Automático" : r)).join("")}</select></label>
          <label>Duração<select data-wan-campo="duracao">${segundos.map((s) => opcao(s, w.duracao, s === "auto" ? "Automática" : s + " s")).join("")}</select></label>
          <label>Seed (opcional)<input type="number" min="0" max="2147483647" data-wan-campo="seed" value="${esc(w.seed)}" placeholder="aleatória"></label>
        </div>
        <div class="ms-row">${chave("audio", "Gerar com som")}${chave("expandir", "Melhorar minha descrição")}${chave("pensar", "Raciocínio extra")}</div>
        <p class="wan-preco">${textoEstimativa(w)}</p>
        <button class="btn prim" data-wan="gerar" ${!cfg.configurado || ocupado ? "disabled" : ""}>${rodando(w.job) ? "Gerando…" : "Gerar vídeo"}</button>
      </section>
      <section class="wan-painel wan-saida" aria-label="Resultado">${saida(w, esc)}</section>
    </div>
  </div>`;
}

function medir(arquivo, previa) {
  if (!/^(video|audio)\//.test(arquivo.type)) return Promise.resolve(0);
  return new Promise((ok) => {
    const m = document.createElement(arquivo.type.startsWith("video") ? "video" : "audio"); m.preload = "metadata";
    const fim = (v) => ok(Number.isFinite(v) ? v : 0);
    m.onloadedmetadata = () => fim(m.duration); m.onerror = () => fim(0); setTimeout(() => fim(0), 8000); m.src = previa;
  });
}

export function instalarWan(S, api, render, aviso, estado) {
  const w = () => estadoWan(estado());
  const redesenhar = () => { if (S.aba === "machine") render(); };
  const guardado = () => "wan-job:" + estado().chave;
  const salvar = (job) => { try { localStorage.setItem(guardado(), JSON.stringify(job)); } catch { /* sem armazenamento: segue só na memória */ } };
  const relogios = new WeakMap();

  // Acompanha o pedido já enviado. Nunca reenvia: cada envio é uma cobrança nova no fal.
  async function acompanhar(dono, job, chaveJob, falhas = 0) {
    clearTimeout(relogios.get(job));
    if (!rodando(job)) return;
    try {
      const s = await api("machine-studio/status", { metodo: "POST", corpo: { statusUrl: job.statusUrl } });
      if (dono.job !== job) return;
      if (s.status === "COMPLETED") {
        const r = await api("machine-studio/resultado", { metodo: "POST", corpo: { responseUrl: job.responseUrl } });
        if (dono.job !== job) return;
        Object.assign(job, r.video ? { status: "COMPLETED", video: r.video } : { status: "ERRO", erro: "O fal terminou sem entregar um vídeo. Confira o pedido no painel do fal." });
      } else Object.assign(job, { status: s.status, fila: s.fila });
      falhas = 0;
    } catch (e) {
      if (dono.job !== job) return;
      if (++falhas >= 5) Object.assign(job, { status: "ERRO", erro: e.message + " O pedido continua no fal." });
    }
    try { localStorage.setItem(chaveJob, JSON.stringify(job)); } catch { /* idem */ }
    redesenhar();
    if (rodando(job)) relogios.set(job, setTimeout(() => acompanhar(dono, job, chaveJob, falhas), 5000));
  }

  async function enviar(campo, file) {
    const dono = w(), c = CAMPOS[campo];
    if (dono.arquivos[campo].length >= c.max) return aviso(`${c.titulo}: até ${c.max}.`, true);
    if (!c.tipos.split(",").includes(file.type)) return aviso("Formato não aceito neste campo.", true);
    const item = { nome: file.name, tipo: file.type, previa: URL.createObjectURL(file), url: "", segundos: 0 };
    dono.arquivos[campo].push(item); redesenhar();
    try {
      item.segundos = await medir(file, item.previa);
      if (c.max > 1 && item.segundos && dono.arquivos[campo].reduce((s, a) => s + (a.segundos || 0), 0) > 15.5) throw new Error(`${c.titulo}: a soma passa de 15 segundos. Corte o arquivo e envie de novo.`);
      const alvo = await api("machine-studio/upload", { metodo: "POST", corpo: { nome: file.name, tipo: file.type, tamanho: file.size } });
      const r = await fetch(alvo.uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
      if (!r.ok) throw new Error("O envio do arquivo ao fal falhou. Tente de novo.");
      item.url = alvo.fileUrl;
    } catch (e) {
      dono.arquivos[campo] = dono.arquivos[campo].filter((a) => a !== item); URL.revokeObjectURL(item.previa); aviso(e.message, true);
    }
    redesenhar();
  }

  async function gerar() {
    const dono = w(), chaveJob = guardado();
    if (dono.enviando || rodando(dono.job)) return;
    const urls = (campo) => dono.arquivos[campo].map((a) => a.url).filter(Boolean);
    const anterior = dono.job;
    dono.enviando = true; dono.job = { status: "ENVIANDO" }; redesenhar();
    try {
      const { modo, prompt, resolucao, proporcao, duracao, audio, expandir, pensar, seed } = dono;
      const r = await api("machine-studio/wan", { metodo: "POST", corpo: { modo, prompt, resolucao, proporcao, duracao, audio, expandir, pensar, seed, videos: urls("videos"), imagens: urls("imagens"), audios: urls("audios"), inicio: urls("inicio")[0], fim: urls("fim")[0] } });
      dono.job = { status: "IN_QUEUE", statusUrl: r.statusUrl, responseUrl: r.responseUrl, requestId: r.requestId };
      try { localStorage.setItem(chaveJob, JSON.stringify(dono.job)); } catch { /* idem */ }
      acompanhar(dono, dono.job, chaveJob);
    } catch (e) { dono.job = anterior; aviso(e.message, true); }
    dono.enviando = false; redesenhar();
  }

  function retomar() {
    const dono = w(); if (dono.job) return;
    try { dono.job = JSON.parse(localStorage.getItem(guardado()) || "null"); } catch { dono.job = null; }
    if (rodando(dono.job)) acompanhar(dono, dono.job, guardado());
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("[data-wan]"); if (!b) return;
    const a = b.dataset.wan;
    if (a === "abrir") { estado().aberto = "wan"; retomar(); }
    else if (a === "voltar") estado().aberto = null;
    else if (a === "modo") w().modo = b.dataset.modo;
    else if (a === "tirar") { const [item] = w().arquivos[b.dataset.campo].splice(Number(b.dataset.i), 1); if (item?.previa) URL.revokeObjectURL(item.previa); }
    else if (a === "gerar") return void gerar();
    else if (a === "conferir") { const dono = w(); dono.job = { ...dono.job, status: "IN_PROGRESS" }; salvar(dono.job); acompanhar(dono, dono.job, guardado()); }
    redesenhar();
  });
  document.addEventListener("input", (e) => {
    const c = e.target.closest?.("[data-wan-campo]"); if (c && c.type !== "checkbox") w()[c.dataset.wanCampo] = c.value;
  });
  document.addEventListener("change", (e) => {
    const arq = e.target.closest?.("[data-wan-file]");
    if (arq) { const files = [...(arq.files || [])]; arq.value = ""; return void (async () => { for (const f of files) await enviar(arq.dataset.wanFile, f); })(); }
    const c = e.target.closest?.("[data-wan-campo]"); if (!c) return;
    w()[c.dataset.wanCampo] = c.type === "checkbox" ? c.checked : c.value;
    if (["resolucao", "duracao"].includes(c.dataset.wanCampo)) redesenhar();
  });
  document.addEventListener("dragover", (e) => { if (e.target.closest?.("[data-wan-drop]")) e.preventDefault(); });
  document.addEventListener("drop", (e) => {
    const alvo = e.target.closest?.("[data-wan-drop]"); if (!alvo) return;
    e.preventDefault(); const files = [...(e.dataTransfer?.files || [])];
    (async () => { for (const f of files) await enviar(alvo.dataset.wanDrop, f); })();
  });
}
