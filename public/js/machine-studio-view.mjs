// Machine Studio — tela de workflows de vídeo IA (fal.ai).
// Recria os fluxos da NEIA: Motion Clone, Motion Transfer, Upscale.
// Padrão do projeto: vMachine(S,esc) devolve HTML; instalarMachine(...) liga os eventos (delegados).
// Classes reais do design system usadas aqui: .btn / .btn.prim / .btn.sm, .cartao, .rotulo.
// Tudo que é específico da tela vive em classes .ms-* próprias, definidas em /css/machine-studio.css,
// escopadas no wrapper <div class="ms-pagina"> que esta tela sempre devolve (sem depender de nenhum
// id="machine" — o contêiner real da SPA é #tela[data-aba="machine"], sem id próprio por tela).

import { MOTION_CLONE_EXEMPLO } from './machine-studio-example.mjs?v=4.191.0';
const chave = (S) => [S.loginUsuario?.id || "local", S.integracaoId || "local", S.contaId || "local"].join("/");
const st = (S) => {
  if (S.machine?.chave !== chave(S)) S.machine = { chave: chave(S), cfg: null, carregando: false, erro: "", jobs: {}, arquivos: {}, admin: false, aberto: null, vista: null, cfgAberto: false, prompt: {}, dur: {}, prop: {} };
  return S.machine;
};
const WF_ORDEM = ["motion-clone", "motion-transfer", "imagem-para-video", "texto-para-video", "upscale"];
const INFO = {
  "motion-clone": { cat: "Movimento", entra: ["Foto", "Vídeo"], tempo: "2 a 5 min", cor: "#c026d3" },
  "motion-transfer": { cat: "Movimento", entra: ["Foto", "Vídeo"], tempo: "2 a 5 min", cor: "#84cc16" },
  "imagem-para-video": { cat: "Criar do zero", entra: ["Foto", "Descrição"], tempo: "1 a 3 min", cor: "#f59e0b" },
  "texto-para-video": { cat: "Criar do zero", entra: ["Descrição"], tempo: "1 a 3 min", cor: "#38bdf8" },
  "upscale": { cat: "Melhorar", entra: ["Vídeo"], tempo: "3 a 8 min", cor: "#14b8a6" },
};
const EXEMPLOS = { "imagem-para-video": ["A pessoa sorri e acena para a câmera", "Cabelo balançando com o vento, câmera se aproximando devagar", "Ela caminha para frente com passos naturais"], "texto-para-video": ["Uma mulher andando numa rua de Paris ao entardecer, câmera acompanhando", "Close de uma xícara de café fumegando numa mesa de madeira", "Praia ao amanhecer com ondas suaves, vista aérea"] };
const ICONE = {
  "motion-clone": '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/><path d="m18 3 2 2-2 2"/></svg>',
  "motion-transfer": '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h12M12 4l8 8-8 8"/><circle cx="4" cy="12" r="1.6"/></svg>',
  "imagem-para-video": '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 9"/></svg>',
  "texto-para-video": '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h10M4 18h6"/><path d="m16 15 5 3-5 3z" fill="currentColor"/></svg>',
  "upscale": '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 15V5a2 2 0 0 1 2-2h10"/><path d="m8 8 4-4 4 4M12 4v12"/><rect x="9" y="15" width="12" height="6" rx="2"/></svg>',
};
const ICONE_VIDEO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="14" height="14" rx="2"/><path d="m17 9 4-2v10l-4-2"/></svg>';

export async function carregarMachine(S, api, render) {
  const u = st(S);
  if (u.carregando) return;
  u.carregando = true; u.erro = "";
  try { const d = await api("machine-studio/config"); if (st(S) === u) { u.cfg = d; const wf = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('machine-workflow') : null; if (wf && d.workflows?.[wf]) u.aberto = wf; } }
  catch (e) { if (st(S) === u) u.erro = e.message; }
  finally { u.carregando = false; if (S.aba === "machine") render(); }
}

function cabecalho(botaoExtra) {
  return `<header class="ms-cab">
    <div><span class="rotulo">IA DE VÍDEO</span><h1>Machine Studio</h1><p class="ms-sub">Escolha um workflow, envie o que ele pede e gere seu vídeo com IA.</p></div>
    ${botaoExtra}
  </header>`;
}

// ---- Tela de edição em nós (nosso desenho): tela cheia, mídia em destaque, grupo colorido, pan e zoom ----
// Palco fixo de 1050 × 1460 (PALCO) dentro de um "mundo" que se move (arrastar) e escala (roda do mouse / botões).
const PALCO = { w: 1050, h: 1460 };
const COR_GRUPO = { "motion-clone": "plum", "motion-transfer": "oliva", "imagem-para-video": "oliva", "texto-para-video": "petroleo", "upscale": "petroleo" };
function layoutNos(entradas) {
  const um = entradas.length === 1;
  const ins = entradas.map((campo, k) => ({ campo, x: 74, y: um ? 420 : 100 + k * 660, w: 348, h: 624 }));
  const res = { x: entradas.length ? 618 : 346, y: 462, w: 358, h: 640 };
  const ligacoes = [
    ...ins.map((n, k) => ({ de: [n.x + n.w, n.y + n.h / 2], para: [res.x, res.y + res.h * (um ? .5 : k === 0 ? .34 : .68)] })),
  ];
  return { ins, res, ligacoes };
}
const curva = ({ de, para }) => { const dx = Math.max(40, (para[0] - de[0]) / 2); return `M${de[0]} ${de[1]} C${de[0] + dx} ${de[1]} ${para[0] - dx} ${para[1]} ${para[0]} ${para[1]}`; };
// vista inicial: o palco inteiro centralizado na janela
export function vistaInicial() {
  if (typeof window === "undefined") return { x: 440, y: 120, z: 0.5 };
  const z = Math.max(.18, Math.min(.5, (window.innerWidth - (window.innerWidth < 700 ? 100 : 340)) / PALCO.w, (window.innerHeight - 330) / PALCO.h));
  return { x: Math.round((window.innerWidth + 70 - PALCO.w * z) / 2 - Math.max(0, (window.innerWidth - 1000) * .2)), y: Math.round(96 + Math.max(0, (window.innerHeight - 330 - PALCO.h * z) / 2)), z };
}

// miniatura (galeria e minimapa): o mesmo desenho, bem pequeno
function miniGrafo(w, classe = "ms-mini-grafo") {
  const entradas = w.precisa.filter((x) => x === "imagem" || x === "video"), L = layoutNos(entradas), r = (n) => `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="14"/>`;
  return `<svg class="${classe}" viewBox="0 0 ${PALCO.w + 800} ${PALCO.h + 200}" aria-hidden="true" focusable="false">${L.ligacoes.map((l) => `<path d="${curva(l)}"/>`).join("")}${L.ins.map(r).join("")}${r(L.res)}</svg>`;
}
const ICO_TROCAR = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 1-15.5 6.3L3 16M3 12a9 9 0 0 1 15.5-6.3L21 8M21 3v5h-5M3 21v-5h5"/></svg>';
const ICO_BAIXAR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"/></svg>';
const ICO_PLAY = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>';
const ICO_AJUSTAR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const ICO_VOLTAR = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>';
const ICO_GRADE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
const ICO_ENGRENAGEM = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';

// Nó de entrada: a própria mídia ocupa o cartão; a legenda (nome, tipo e tamanho) fica embaixo, com o botão de trocar.
function noEntrada(id, campo, n, arq, esc) {
  const ehImg = campo === "imagem", tem = !!arq[campo];
  const titulo = ehImg ? "Imagem do personagem" : (id === "upscale" ? "Vídeo para aumentar" : "Vídeo de referência");
  const midia = ehImg ? (arq.imagemPreview ? `<img class="ms-no-midia" src="${arq.imagemPreview}" alt="${esc(titulo)}" draggable="false">` : "")
    : (arq.videoUrl ? `<video class="ms-no-midia" src="${arq.videoUrl}" controls muted playsinline loop></video>` : "");
  const legenda = tem ? `${esc((ehImg ? arq.nomeImagem : arq.nomeVideo) || "arquivo")}<small>${ehImg ? "IMAGEM" : "VÍDEO"} · ${esc((ehImg ? arq.dim : arq.tam) || "pronto")}</small>` : `${esc(titulo)}<small>${ehImg ? "IMAGEM" : "VÍDEO"} · aguardando</small>`;
  return `<div class="ms-no ms-no-in ${tem ? "cheio" : "vazio"}" data-ms-drop="${id}:${campo}" style="left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px">
    <div class="ms-no-palco">${midia || `<label class="ms-vazio"><span class="ms-ico">${ehImg ? ICONE["motion-clone"] : ICONE_VIDEO}</span><b>${ehImg ? "Solte a imagem aqui" : "Solte o vídeo aqui"}</b><small>ou clique para escolher</small><input type="file" accept="${ehImg ? "image/png,image/jpeg,image/webp" : "video/mp4,video/quicktime,video/webm"}" data-ms-file="${id}:${campo}"></label>`}</div>
    <div class="ms-no-legenda"><span>${legenda}</span>${tem ? `<label class="ms-trocar" title="Trocar arquivo" aria-label="Trocar arquivo">${ICO_TROCAR}<input type="file" accept="${ehImg ? "image/png,image/jpeg,image/webp" : "video/mp4,video/quicktime,video/webm"}" data-ms-file="${id}:${campo}"></label>` : ""}</div>
  </div>`;
}

const ico = (path) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const TOOLS = {
  nodes: ico('<path d="m12 3 7 4v8l-7 4-7-4V7zM5 7l7 4 7-4M12 11v8M8.5 5l7 4v8"/>'),
  templates: ico('<rect x="3" y="3" width="18" height="6" rx="1"/><rect x="3" y="13" width="7" height="8" rx="1"/><rect x="14" y="13" width="7" height="8" rx="1"/>'),
  library: ico('<path d="M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-3-1-7-2-10 1v15"/>'),
  mood: ico('<rect x="3" y="8" width="18" height="13" rx="2"/><path d="m3 8 17-5-1-3L2 5zM7 4l3 3M13 2l3 3"/>'),
  cursor: ico('<path d="m4 3 16 8-7 2-3 7z"/>'),
  hand: ico('<path d="M8 13V6a2 2 0 0 1 4 0v6-8a2 2 0 0 1 4 0v8-6a2 2 0 0 1 4 0v9c0 5-3 7-7 7-3 0-5-2-7-5l-3-4a2 2 0 0 1 3-3l2 3"/>'),
  link: ico('<circle cx="5" cy="12" r="3"/><circle cx="19" cy="5" r="3"/><circle cx="19" cy="19" r="3"/><path d="m8 11 8-5M8 13l8 5"/>'),
  home: ico('<path d="m3 10 9-8 9 8v11H3z"/>'),
  undo: ico('<path d="m8 4-5 5 5 5M3 9h11a7 7 0 0 1 0 14"/>'),
  redo: ico('<path d="m16 4 5 5-5 5M21 9H10a7 7 0 0 0 0 14"/>'),
  zoom: ico('<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6M7 10h6"/>'),
  plus: ico('<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6M7 10h6M10 7v6"/>'),
};
// Estúdio do workflow: passos à esquerda (mídias, descrição, ajustes, Gerar) e palco à direita (fluxo + resultado).
// Sem pan/zoom: tudo cabe na tela e rola com o mouse ou o dedo como uma página comum.
const DICAS = { "motion-clone": "Foto nítida com o corpo bem visível e vídeo de referência curto (até 10 s) dão o melhor resultado.", "motion-transfer": "Use um vídeo-guia com uma única pessoa e boa luz. Vídeos curtos terminam mais rápido.", "imagem-para-video": "Descreva só o movimento (ex.: sorri e acena). A foto já define quem e onde.", "texto-para-video": "Diga quem, onde e o que acontece. Quanto mais específico, melhor.", "upscale": "Vídeos mais curtos ficam prontos mais rápido." };
const MODELO = { "motion-clone": "Clonagem de movimento", "motion-transfer": "Transferência de performance", "imagem-para-video": "Foto em vídeo", "texto-para-video": "Texto em vídeo", "upscale": "Upscale de vídeo" };
const ICO_IA = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/><circle cx="12" cy="12" r="3.2"/></svg>';
const ICO_TEXTO = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h12M4 18h8"/></svg>';
const ICO_FOTO = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 9"/></svg>';
const ICO_SUBIR = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4m0 0-4 4m4-4 4 4"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>';

// Canvas do workflow no padrão da plataforma (o mesmo do Roteiro do funil no Telegram):
// grade pontilhada, nós com cabeçalho colorido e número, portas e ligações tracejadas,
// arrastar o fundo para mover, roda do mouse/pinça para zoom e controles no canto. Só botões que funcionam.
const AREA_WF = { "motion-clone": "clonador", "motion-transfer": "machine", "imagem-para-video": "posts", "texto-para-video": "pauta", "upscale": "resultados" };
const COR_NO = { imagem: "#2bb24c", video: "#e5484d", prompt: "#e8ad00", ia: "#9a55e8", saida: "#2f80f5" };
const NO_W = 300, MUNDO_PAD = 60;
function layoutCanvas(w) {
  const ins = [];
  let y = 0;
  for (const campo of w.precisa.filter((c) => c === "imagem" || c === "video")) { ins.push({ campo, x: 0, y, w: 320, h: 520 }); y += 520 + 40; }
  if (w.prompt) { ins.push({ campo: "prompt", x: 0, y, w: 320, h: 260 }); y += 260 + 40; }
  const alturaIns = Math.max(0, y - 40), saidaH = 520, alto = Math.max(alturaIns, saidaH);
  const ia = { x: 320 + 120, y: alto / 2 - 95, w: 260, h: 190 };
  const saida = { x: ia.x + ia.w + 120, y: alto / 2 - saidaH / 2, w: 320, h: saidaH };
  const off = (alto - alturaIns) / 2; for (const n of ins) n.y += off;
  const ligacoes = [...ins.map((n) => ({ de: [n.x + n.w, n.y + n.h / 2], para: [ia.x, ia.y + ia.h / 2] })), { de: [ia.x + ia.w, ia.y + ia.h / 2], para: [saida.x, saida.y + saida.h / 2] }];
  return { ins, ia, saida, ligacoes, w: saida.x + saida.w, h: alto };
}
// Enquadra o mundo inteiro na área visível do canvas.
export function enquadrar(L, caixa) {
  const W = caixa?.w || 1200, H = caixa?.h || 700, mw = L.w + MUNDO_PAD * 2, mh = L.h + MUNDO_PAD * 2;
  const z = Math.max(0.3, Math.min(1, (W - 40) / mw, (H - 40) / mh));
  return { x: Math.round((W - mw * z) / 2), y: Math.round((H - mh * z) / 2), z: Math.round(z * 100) / 100 };
}

// "O que roda por trás": modelo, prompt e o pedido enviado ao fal, montado com as mesmas regras do servidor.
function vPorTras(w, id, arq, prompt, u, cfg, esc) {
  const modelo = cfg.modelos?.[id] || w.modeloPadrao, pedido = {};
  if (w.precisa.includes("imagem")) pedido.image_url = arq.imagem ? "(a foto do nó Foto)" : "(falta enviar a foto)";
  if (w.precisa.includes("video")) pedido.video_url = arq.video ? "(o vídeo do nó Vídeo)" : "(falta enviar o vídeo)";
  if (w.prompt) pedido.prompt = prompt.trim() || "(o texto do nó Descrição)";
  if (w.duracoes?.length) pedido.duration = u.dur?.[id] || w.duracaoPadrao;
  if (w.proporcoes?.length) pedido.aspect_ratio = u.prop?.[id] || w.proporcaoPadrao;
  if (w.resolucoes?.length) pedido.resolution = u.res?.[id] || w.resolucaoPadrao;
  const semPrompt = { "motion-clone": "Este modelo não usa texto: ele copia o movimento do vídeo de referência para a pessoa da foto. Vão só as mídias e a qualidade.", "motion-transfer": "Este modelo não usa texto: ele transfere a performance do vídeo-guia para a imagem do personagem. Vão só as mídias e a qualidade.", "upscale": "Este modelo não usa texto: ele só aumenta a resolução e a nitidez do vídeo enviado." }[id] || "Este modelo não usa texto.";
  return `<aside class="msc-painel" aria-label="O que roda por trás"><header><div><small>PROCESSAMENTO</small><b>O que roda por trás</b></div><button type="button" data-ms="ver-ia" aria-label="Fechar">×</button></header>
    <p class="msc-painel-sub">Ao clicar em Gerar, o Hydra envia este pedido para a IA de vídeo (fal.ai). Nada além disso vai junto.</p>
    <dl><dt>Etapa</dt><dd>${esc(MODELO[id] || "IA de vídeo")}</dd><dt>Modelo</dt><dd><code>${esc(modelo)}</code></dd></dl>
    <h4>Prompt</h4>${w.prompt ? (prompt.trim() ? `<pre>${esc(prompt.trim())}</pre>` : '<p class="msc-painel-mut">Você escreve o prompt no nó Descrição. Ele vai exatamente como estiver digitado.</p>') : `<p class="msc-painel-mut">${esc(semPrompt)}</p>`}
    <h4>Pedido enviado</h4><pre>${esc(JSON.stringify(pedido, null, 2))}</pre></aside>`;
}
function vCanvas(S, u, cfg, id, esc) {
  const w = cfg.workflows[id], job = u.jobs[id] || {};
  const exemplo = id === "motion-clone" && !u.arquivos[id], arq = u.arquivos[id] || (exemplo ? MOTION_CLONE_EXEMPLO : {});
  const rodando = !!job.status && !["COMPLETED", "ERRO"].includes(job.status);
  const prompt = u.prompt?.[id] || "";
  const falta = w.precisa.includes("imagem") && !arq.imagem ? "Envie a foto" : w.precisa.includes("video") && !arq.video ? "Envie o vídeo" : w.prompt && prompt.trim().length < 5 ? "Escreva a descrição" : "";
  const resultado = job.video || (exemplo && !job.status ? MOTION_CLONE_EXEMPLO.resultado : "");
  const L = layoutCanvas(w), v = u.vista || { x: 40, y: 40, z: 0.8 };
  let num = 0;
  const no = (n, cor, ic, tipo, titulo, corpo, rodape = "", extra = "") => `<article class="msc-no ${extra}" style="--no:${cor};left:${n.x + MUNDO_PAD}px;top:${n.y + MUNDO_PAD}px;width:${n.w}px;height:${n.h}px">
      <header><span class="msc-no-ic">${ic}</span><div><small>${tipo}</small><b>${titulo}</b></div><em>#${++num}</em></header>
      <div class="msc-no-corpo">${corpo}</div>${rodape ? `<footer>${rodape}</footer>` : ""}
      ${tipo === "ENTRADA" ? '<i class="msc-porta saida" aria-hidden="true"></i>' : tipo === "SAÍDA" ? '<i class="msc-porta entrada" aria-hidden="true"></i>' : '<i class="msc-porta entrada" aria-hidden="true"></i><i class="msc-porta saida" aria-hidden="true"></i>'}
    </article>`;
  const entrada = (n) => {
    if (n.campo === "prompt") return no(n, COR_NO.prompt, ICO_TEXTO, "ENTRADA", "Descrição", `<textarea data-ms-prompt="${id}" maxlength="1500" placeholder="Descreva a cena e o movimento…" ${rodando ? "disabled" : ""}>${esc(prompt)}</textarea>${(EXEMPLOS[id] || []).length ? `<div class="msc-exemplos">${EXEMPLOS[id].map((t) => `<button type="button" data-ms="exemplo" data-t="${esc(t)}">${esc(t)}</button>`).join("")}</div>` : ""}`, "", prompt.trim().length >= 5 ? "pronto" : "");
    const img = n.campo === "imagem", tem = !!arq[n.campo], nome = img ? "Foto" : id === "upscale" ? "Vídeo para melhorar" : "Vídeo de referência";
    const accept = img ? "image/png,image/jpeg,image/webp" : "video/mp4,video/quicktime,video/webm";
    const midia = img ? (arq.imagemPreview ? `<img src="${esc(arq.imagemPreview)}" alt="${esc(nome)}" draggable="false">` : "") : (arq.videoUrl ? `<video src="${esc(arq.videoUrl)}" controls muted playsinline loop></video>` : "");
    const corpo = `<div class="msc-midia" data-ms-drop="${id}:${n.campo}">${midia || `<label class="msc-vazio">${ICO_SUBIR}<b>${img ? "Adicionar foto" : "Adicionar vídeo"}</b><small>Arraste aqui ou clique para escolher</small><input type="file" accept="${accept}" data-ms-file="${id}:${n.campo}"></label>`}</div>`;
    const rodape = tem ? `<span>${esc((img ? arq.nomeImagem : arq.nomeVideo) || nome)}<small>${esc((img ? arq.dim : arq.tam) || "")}</small></span><label class="msc-trocar" title="Trocar ${nome.toLowerCase()}" aria-label="Trocar ${nome.toLowerCase()}">${ICO_TROCAR}<input type="file" accept="${accept}" data-ms-file="${id}:${n.campo}"></label>` : "";
    return no(n, img ? COR_NO.imagem : COR_NO.video, img ? ICO_FOTO : ICONE_VIDEO, "ENTRADA", nome, corpo, rodape, tem ? "pronto" : "");
  };
  const iaCorpo = `<span class="msc-ia-bot" data-mono-area="${AREA_WF[id] || "machine"},64">${ICO_IA}</span><p>${esc(MODELO[id] || "IA de vídeo")}</p><small>${rodando ? esc(rotuloStatus(job.status, job.fila)) : "Suas entradas viram um novo vídeo"}</small>`;
  const saidaCorpo = `<div class="msc-midia msc-midia-saida">${resultado ? `<video src="${esc(resultado)}" controls loop muted playsinline preload="metadata" aria-label="${job.video ? "Vídeo gerado" : "Resultado de exemplo"}"></video>` : `<div class="msc-vazio ${rodando ? "gerando" : ""}">${ICONE_VIDEO}<b>${rodando ? "Gerando seu vídeo…" : "Seu vídeo aparece aqui"}</b><small>${rodando ? esc(rotuloStatus(job.status, job.fila)) : "Prepare as entradas e clique em Gerar"}</small></div>`}</div>`;
  const saidaRodape = resultado ? `<span>${job.video ? "Vídeo gerado" : "Exemplo de resultado"}</span><a href="${esc(resultado)}" download="${id}.mp4" target="_blank" rel="noopener">${ICO_BAIXAR} Baixar</a>` : "";
  const dur = w.duracoes?.length ? `<label>Duração<select data-ms-dur="${id}">${w.duracoes.map((x) => `<option value="${x}" ${(u.dur?.[id] || w.duracaoPadrao) === x ? "selected" : ""}>${x} s</option>`).join("")}</select></label>` : "";
  const prop = w.proporcoes?.length ? `<label>Formato<select data-ms-prop="${id}">${w.proporcoes.map((x) => `<option value="${x}" ${(u.prop?.[id] || w.proporcaoPadrao) === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>` : "";
  const res = w.resolucoes?.length ? `<label>Qualidade<select data-ms-res="${id}">${w.resolucoes.map((x) => `<option value="${x}" ${(u.res?.[id] || w.resolucaoPadrao) === x ? "selected" : ""}>${x}</option>`).join("")}</select></label>` : "";
  const estado = job.erro ? `<span class="msc-estado erro">${esc(job.erro)}</span>` : rodando ? `<span class="msc-estado"><i class="ms-dot"></i>${esc(rotuloStatus(job.status, job.fila))}</span>` : falta ? `<span class="msc-estado falta">${esc(falta)}</span>` : !cfg.configurado ? '<span class="msc-estado">Geração em breve</span>' : '<span class="msc-estado ok">Tudo pronto</span>';
  if (typeof requestAnimationFrame === "function" && !u.vista) requestAnimationFrame(() => { const c = document.querySelector("[data-ms-vista]"); if (!c || st(S) !== u || u.vista) return; const r = c.getBoundingClientRect(); u.vista = enquadrar(L, { w: r.width, h: r.height }); const m = c.querySelector("[data-ms-mundo]"); if (m) m.style.transform = `translate(${u.vista.x}px,${u.vista.y}px) scale(${u.vista.z})`; const p = c.querySelector("[data-ms-pct]"); if (p) p.textContent = Math.round(u.vista.z * 100) + "%"; });
  return `<div class="ms-imersivo msc" style="--wf:${(INFO[id] || {}).cor || "#a78bfa"}">
    <header class="msc-barra"><button type="button" class="msc-btn" data-ms="voltar">${ICO_VOLTAR} Workflows</button>
      <label class="msc-seletor"><span class="msc-seletor-bot" data-mono-area="${AREA_WF[id] || "machine"},30">${ICONE[id] || ""}</span><select data-ms-workflow aria-label="Escolher workflow">${WF_ORDEM.filter((x) => cfg.workflows?.[x]).map((x) => `<option value="${x}" ${x === id ? "selected" : ""}>${esc(cfg.workflows[x].nome)}</option>`).join("")}</select></label>
      ${estado}<span class="msc-esp"></span>${dur || prop || res ? `<div class="msc-ajustes">${dur}${prop}${res}</div>` : ""}
      <button type="button" class="msc-gerar" data-ms="rodar" data-wf="${id}" ${rodando || falta || !cfg.configurado ? "disabled" : ""}>${ICO_PLAY}${rodando ? "Gerando…" : cfg.configurado ? "Gerar vídeo" : "Gerar (em breve)"}</button></header>
    <div class="msc-area" data-ms-vista>
      <div class="msc-mundo" data-ms-mundo style="width:${L.w + MUNDO_PAD * 2}px;height:${L.h + MUNDO_PAD * 2}px;transform:translate(${v.x}px,${v.y}px) scale(${v.z})">
        <svg class="msc-linhas" width="${L.w + MUNDO_PAD * 2}" height="${L.h + MUNDO_PAD * 2}" aria-hidden="true">${L.ligacoes.map((l) => `<path class="${rodando ? "ativa" : ""}" d="${curva({ de: [l.de[0] + MUNDO_PAD, l.de[1] + MUNDO_PAD], para: [l.para[0] + MUNDO_PAD, l.para[1] + MUNDO_PAD] })}"/>`).join("")}</svg>
        ${L.ins.map(entrada).join("")}
        ${no(L.ia, COR_NO.ia, ICO_IA, "PROCESSAMENTO", "IA de vídeo", iaCorpo, `<button type="button" class="msc-ver-ia" data-ms="ver-ia">Ver o que roda por trás</button>`, "msc-no-ia" + (rodando ? " rodando" : "") + (u.iaAberto ? " aberto" : "")).replace('<article class="msc-no msc-no-ia', '<article data-ms="ver-ia" role="button" tabindex="0" aria-expanded="' + !!u.iaAberto + '" class="msc-no msc-no-ia')}
        ${no(L.saida, COR_NO.saida, ICONE_VIDEO, "SAÍDA", "Resultado", saidaCorpo, saidaRodape, resultado ? "pronto" : "")}
      </div>
      ${u.iaAberto ? vPorTras(w, id, arq, prompt, u, cfg, esc) : ""}
      <div class="msc-zoom" role="group" aria-label="Zoom do canvas"><button type="button" data-ms="zoom" data-d="1" aria-label="Aumentar">+</button><button type="button" data-ms="zoom" data-d="-1" aria-label="Diminuir">−</button><button type="button" data-ms="zoom" data-d="0" aria-label="Enquadrar tudo" data-ms-pct>${Math.round(v.z * 100)}%</button></div>
      <p class="msc-dica">${esc(DICAS[id] || "")} <span>Arraste o fundo para mover · roda do mouse para zoom</span></p>
    </div>
  </div>`;
}

export function vMachine(S, esc) {
  const u = st(S);
  if (u.carregando && !u.cfg) return `<div class="ms-pagina">${cabecalho("")}<p class="ms-status"><span class="ms-dot"></span>Carregando…</p></div>`;
  if (u.erro && !u.cfg) return `<div class="ms-pagina">${cabecalho("")}<p class="ms-aviso ruim">${esc(u.erro)}</p><button class="btn sm" data-ms="recarregar">Tentar de novo</button></div>`;

  const cfg = u.cfg || { configurado: false, workflows: {}, modelos: {} };
  const configurado = cfg.configurado;
  if (u.aberto && cfg.workflows?.[u.aberto]) return vCanvas(S, u, cfg, u.aberto, esc);

  // Galeria por categoria: cada workflow mostra o que entra, o que sai e quanto demora
  const cartao = (id) => {
    const w = cfg.workflows?.[id]; if (!w) return "";
    const inf = INFO[id] || { entra: [], tempo: "", cor: "#888" }, job = u.jobs[id] || {};
    const rodando = job.status && job.status !== "COMPLETED" && job.status !== "ERRO";
    return `<article class="ms-card ms-card2" data-ms-card="${id}" style="--wf:${inf.cor}">
      <button class="ms-card2-topo" data-ms="abrir" data-wf="${id}" aria-label="Abrir ${esc(w.nome)}"><span class="ms-card2-ico ms-card2-bot" data-mono-area="${AREA_WF[id] || "machine"},84">${ICONE[id] || ""}</span>
        <span class="ms-fluxo-mini">${inf.entra.map((x) => `<i>${esc(x)}</i>`).join("<em>+</em>")}<em>→</em><i class="sai">Vídeo</i></span>${rodando ? '<span class="ms-card-rodando"><span class="ms-dot"></span>Gerando</span>' : ""}</button>
      <div class="ms-card-info"><h3>${esc(w.nome)}</h3><p class="ms-desc">${esc(w.descricao)}</p>
        <div class="ms-card2-meta"><span>⏱ ${esc(inf.tempo)}</span><span>${inf.entra.length} ${inf.entra.length === 1 ? "entrada" : "entradas"}</span></div>
        <button class="btn prim ms-abrir" data-ms="abrir" data-wf="${id}">Abrir workflow</button></div>
    </article>`;
  };
  const cats = []; for (const id of WF_ORDEM) { const c = INFO[id]?.cat || "Outros"; let g = cats.find((x) => x.c === c); if (!g) cats.push(g = { c, ids: [] }); g.ids.push(id); }
  const secoes = cats.map((g) => { const html = g.ids.map(cartao).join(""); return html ? `<section class="ms-secao"><h2>${esc(g.c)}</h2><div class="ms-grid">${html}</div></section>` : ""; }).join("");

  // Todo mundo vê e abre os workflows. Instruções técnicas (SQL, chave do fal) são só do administrador; para os demais a geração fica "em breve".
  const aviso = cfg.erro && S.ehAdmin
    ? `<p class="ms-aviso ruim">${esc(cfg.erro)}</p>`
    : configurado ? "" : `<p class="ms-aviso">${S.ehAdmin ? 'Configure a chave do fal em <a href="#admin">Administração › Machine Studio</a> para liberar a geração.' : "Você já pode ver todos os workflows. O botão Gerar será liberado assim que o Machine Studio for configurado."}</p>`;

  return `<div class="ms-pagina">
    ${cabecalho('<button class="btn sm" data-ms="recarregar">Atualizar</button>')}
    ${aviso}
    ${secoes}
  </div>`;
}

function rotuloStatus(s, fila) {
  if (s === "IN_QUEUE") return fila != null ? `Na fila (posição ${fila})…` : "Na fila…";
  if (s === "IN_PROGRESS") return "Gerando o vídeo…";
  if (s === "ENVIANDO") return "Enviando as mídias…";
  return "Processando…";
}

export function instalarMachine(S, api, render, aviso) {
  const get = () => st(S);
  const lerArquivo = (file) => new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => no(new Error("Não consegui ler o arquivo.")); fr.readAsDataURL(file); });

  // Seleção de arquivos (imagem/vídeo): pelo clique no nó ou soltando o arquivo em cima dele
  const tamanho = (b) => b >= 1024 ** 2 ? (b / 1024 ** 2).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(b / 1024)) + " KB";
  async function carregarArquivo(id, campo, file) {
    const u = get(); if (!file) return;
    const ehImg = campo === "imagem";
    if (ehImg ? !/^image\/(png|jpeg|webp)$/.test(file.type) : !/^video\/(mp4|quicktime|webm)$/.test(file.type)) { aviso(ehImg ? "Use uma imagem PNG, JPG ou WEBP." : "Use um vídeo MP4, MOV ou WEBM.", true); return; }
    const limite = ehImg ? 25 : 90;
    if (file.size > limite * 1024 ** 2) { aviso(`${ehImg ? "A imagem" : "O vídeo"} precisa ter até ${limite} MB.`, true); return; }
    u.arquivos[id] ||= id === 'motion-clone' ? { ...MOTION_CLONE_EXEMPLO } : {};
    try {
      const data = await lerArquivo(file), a = u.arquivos[id];
      a[campo] = data; a[ehImg ? "nomeImagem" : "nomeVideo"] = file.name;
      if (ehImg) {
        a.imagemPreview = data; a.dim = "";
        const im = new Image(); im.onload = () => { a.dim = im.naturalWidth + " × " + im.naturalHeight; render(); }; im.src = data;
      } else {
        if (a.videoUrl) URL.revokeObjectURL(a.videoUrl);
        a.videoUrl = URL.createObjectURL(file); a.tam = tamanho(file.size); // prévia leve (blob), sem repetir o vídeo inteiro no HTML
      }
      render();
    } catch (err) { aviso(err.message, true); }
  }
  document.addEventListener("change", (e) => {
    const inp = e.target.closest?.("[data-ms-file]"); if (!inp) return;
    const [id, campo] = inp.dataset.msFile.split(":"); carregarArquivo(id, campo, inp.files?.[0]); inp.value = "";
  });
  document.addEventListener("dragover", (e) => { if (e.target.closest?.("[data-ms-drop]")) e.preventDefault(); });
  document.addEventListener("drop", (e) => {
    const alvo = e.target.closest?.("[data-ms-drop]"); if (!alvo) return;
    e.preventDefault(); const [id, campo] = alvo.dataset.msDrop.split(":"); carregarArquivo(id, campo, e.dataTransfer?.files?.[0]);
  });

  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && S.aba === "machine" && get().aberto) { const u = get(); if (u.iaAberto) u.iaAberto = false; else u.aberto = null; render(); }
    if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".msc-no-ia[data-ms]")) { e.preventDefault(); const u = get(); u.iaAberto = !u.iaAberto; render(); } });

  document.addEventListener("change", (e) => { const s = e.target.closest?.("[data-ms-res]"); if (!s) return; const u = get(); (u.res ||= {})[s.dataset.msRes] = s.value; });
  document.addEventListener("change", (e) => { const s = e.target.closest?.("[data-ms-workflow]"); if (!s) return; const u = get(); if (!u.cfg?.workflows?.[s.value]) return; u.aberto = s.value; u.vista = null; render(); });
  document.addEventListener("change", (e) => { const d = e.target.closest?.("[data-ms-dur]"), p = e.target.closest?.("[data-ms-prop]"); if (d) (get().dur ||= {})[d.dataset.msDur] = d.value; if (p) (get().prop ||= {})[p.dataset.msProp] = p.value; });
  // A descrição é guardada sem redesenhar a tela (mantém o foco e o cursor); só o estado do botão Gerar é atualizado.
  document.addEventListener("input", (e) => {
    const campo = e.target.closest?.("[data-ms-prompt]"); if (!campo) return;
    const u = get(), id = campo.dataset.msPrompt; (u.prompt ||= {})[id] = campo.value;
    const ok = campo.value.trim().length >= 5, btn = document.querySelector(".msc-gerar"), estado = document.querySelector(".msc-estado");
    const arq = u.arquivos[id] || (id === 'motion-clone' ? MOTION_CLONE_EXEMPLO : {}), w = u.cfg?.workflows?.[id], rodando = !!u.jobs[id]?.status?.match(/IN_QUEUE|IN_PROGRESS|ENVIANDO/);
    const entradasOk = (w?.precisa || []).every(c => c === 'imagem' ? !!arq.imagem : c === 'video' ? !!arq.video : true);
    if (btn) btn.disabled = !(ok && entradasOk && u.cfg?.configurado && !rodando);
    // o estado da barra acompanha a digitação (sem redesenhar: o cursor fica onde está)
    if (estado && entradasOk && !rodando) { const [cls, txt] = !ok ? ["falta", "Escreva a descrição"] : u.cfg?.configurado ? ["ok", "Tudo pronto"] : ["", "Geração em breve"]; estado.className = "msc-estado" + (cls ? " " + cls : ""); estado.textContent = txt; }
  });

  document.addEventListener("click", async (e) => {
    const b = e.target.closest?.("[data-ms]"); if (!b) return;
    const u = get(), acao = b.dataset.ms;
    if (acao === "recarregar") return carregarMachine(S, api, render);
    if (acao === "abrir") { u.aberto = b.dataset.wf; u.vista = null; u.iaAberto = false; render(); return; }
    if (acao === "ver-ia") { u.iaAberto = !u.iaAberto; render(); return; }
    if (acao === "zoom") { const d = Number(b.dataset.d); if (!d || !u.vista) { u.vista = null; render(); return; } const r = document.querySelector("[data-ms-vista]")?.getBoundingClientRect(); zoomEm((r?.width || 0) / 2, (r?.height || 0) / 2, limitarZ(u.vista.z + d * 0.1)); return; }
    if (acao === "exemplo") { const c = document.querySelector("[data-ms-prompt]"); if (c) { c.value = b.dataset.t || ""; c.dispatchEvent(new Event("input", { bubbles: true })); c.focus(); } return; }
    if (acao === "voltar") { u.aberto = null; render(); return; }
    if (acao === "cfg") { u.cfgAberto = !u.cfgAberto; render(); return; }
    if (acao === "rodar") { e.preventDefault(); return rodar(S, api, render, aviso, b.dataset.wf); }
    if (acao === "salvar-cfg") { e.preventDefault(); return salvarCfg(S, api, render, aviso, b); }
  });

  // Canvas: arrastar o fundo move, roda do mouse e pinça dão zoom (no ponto do cursor). A vista vai direto no elemento, sem redesenhar.
  const aplicarVista = () => { const u = get(), v = u.vista; if (!v) return; const m = document.querySelector("[data-ms-mundo]"); if (m) m.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`; const p = document.querySelector("[data-ms-pct]"); if (p) p.textContent = Math.round(v.z * 100) + "%"; };
  const limitarZ = (z) => Math.min(1.6, Math.max(0.25, Math.round(z * 100) / 100));
  const zoomEm = (cx, cy, z2) => { const u = get(), v = u.vista || { x: 0, y: 0, z: 1 }, k = z2 / v.z; u.vista = { x: Math.round(cx - (cx - v.x) * k), y: Math.round(cy - (cy - v.y) * k), z: z2 }; aplicarVista(); };
  const INTERATIVO = ".msc-no, .msc-zoom, .msc-dica, button, a, select, input, textarea, label, video";
  let pan = null, pinca = null; const toques = new Map();
  document.addEventListener("pointerdown", (e) => {
    const area = e.target.closest?.("[data-ms-vista]"); if (!area || e.button > 0) return;
    toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const u = get(); if (!u.vista) return;
    if (toques.size === 2) { const [a, b] = [...toques.values()], r = area.getBoundingClientRect(); pan = null; pinca = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: u.vista.z, cx: (a.x + b.x) / 2 - r.left, cy: (a.y + b.y) / 2 - r.top }; return; }
    if (e.target.closest(INTERATIVO)) return;
    pan = { x: e.clientX, y: e.clientY, v: { ...u.vista } }; area.classList.add("arrastando");
  });
  document.addEventListener("pointermove", (e) => {
    if (toques.has(e.pointerId)) toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinca && toques.size === 2) { const [a, b] = [...toques.values()]; zoomEm(pinca.cx, pinca.cy, limitarZ(pinca.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinca.d))); return; }
    if (!pan) return; get().vista = { ...pan.v, x: pan.v.x + e.clientX - pan.x, y: pan.v.y + e.clientY - pan.y }; aplicarVista();
  });
  const soltar = (e) => { toques.delete(e.pointerId); if (toques.size < 2) pinca = null; if (!toques.size) { pan = null; document.querySelector("[data-ms-vista]")?.classList.remove("arrastando"); } };
  document.addEventListener("pointerup", soltar); document.addEventListener("pointercancel", soltar);
  document.addEventListener("wheel", (e) => {
    const area = e.target.closest?.("[data-ms-vista]"); if (!area || e.target.closest("textarea, select, video") || !get().vista) return;
    e.preventDefault(); const r = area.getBoundingClientRect(); zoomEm(e.clientX - r.left, e.clientY - r.top, limitarZ(get().vista.z * (e.deltaY < 0 ? 1.1 : 0.9)));
  }, { passive: false });
  window.addEventListener("resize", () => { if (S.aba === "machine" && get().aberto) { get().vista = null; render(); } });

  // Polling dos jobs ativos
  setInterval(async () => {
    if (S.aba !== "machine" || document.hidden) return;
    const u = get();
    for (const [id, job] of Object.entries(u.jobs)) {
      if (!job.statusUrl || job.parado) continue;
      if (job.status === "COMPLETED" || job.status === "ERRO") continue;
      try {
        const s = await api("machine-studio/status", { metodo: "POST", corpo: { statusUrl: job.statusUrl } });
        job.status = s.status; job.fila = s.fila;
        if (s.status === "COMPLETED") {
          const r = await api("machine-studio/resultado", { metodo: "POST", corpo: { responseUrl: job.responseUrl } });
          job.video = r.video || null; job.parado = true;
          if (!r.video) { job.status = "ERRO"; job.erro = "O fal não devolveu um vídeo."; }
        }
        render();
      } catch (err) { job.status = "ERRO"; job.erro = err.message; job.parado = true; render(); }
    }
  }, 6000);
}

async function rodar(S, api, render, aviso, id) {
  const u = st(S), arq = u.arquivos[id] || (id === 'motion-clone' ? MOTION_CLONE_EXEMPLO : {});
  const cfgWf = u.cfg?.workflows?.[id]; if (!cfgWf) return;
  if (cfgWf.precisa.includes("imagem") && !arq.imagem) return aviso("Envie a imagem do personagem.", true);
  if (cfgWf.precisa.includes("video") && !arq.video) return aviso("Envie o vídeo de referência.", true);
  const prompt = (u.prompt?.[id] || "").trim();
  if (cfgWf.prompt && prompt.length < 5) return aviso("Descreva o que deve acontecer no vídeo (pelo menos 5 letras).", true);
  u.jobs[id] = { status: "ENVIANDO", parado: false };
  render();
  try {
    // As mídias locais de exemplo precisam virar data URIs antes do envio ao provedor.
    const enviar = async (url) => { if (!url?.startsWith('/machine-media/')) return url; const r = await fetch(url); if (!r.ok) throw new Error('Não consegui abrir a mídia de exemplo.'); const blob = await r.blob(); return new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => no(new Error('Não consegui ler a mídia de exemplo.')); fr.readAsDataURL(blob); }); };
    const [imagem, video] = await Promise.all([enviar(arq.imagem), enviar(arq.video)]);
    const r = await api("machine-studio/run", { metodo: "POST", corpo: { workflow: id, imagem, video, resolucao: (u.res || {})[id], prompt, duracao: u.dur?.[id], proporcao: u.prop?.[id] } });
    u.jobs[id] = { status: "IN_QUEUE", statusUrl: r.statusUrl, responseUrl: r.responseUrl, requestId: r.requestId, parado: false };
    render();
  } catch (err) { u.jobs[id] = { status: "ERRO", erro: err.message, parado: true }; aviso(err.message, true); render(); }
}

async function salvarCfg(S, api, render, aviso, btn) {
  const u = st(S);
  const falkey = document.querySelector('[data-ms-cfg="falkey"]')?.value || "";
  const modelos = {};
  document.querySelectorAll("[data-ms-modelo]").forEach((i) => { modelos[i.dataset.msModelo] = i.value.trim(); });
  btn.disabled = true; btn.classList.add("carregando");
  try {
    const d = await api("machine-studio/config", { metodo: "PUT", corpo: { fal_key: falkey, modelos } });
    u.cfg = d; aviso("Configuração salva.");
    render();
  } catch (err) { aviso(err.message, true); }
  finally { btn.disabled = false; btn.classList.remove("carregando"); }
}
