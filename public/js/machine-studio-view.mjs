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

function vCanvas(S, u, cfg, id, esc) {
  const w = cfg.workflows[id], inf = INFO[id] || { entra: [], tempo: "", cor: "#a78bfa", cat: "" }, job = u.jobs[id] || {}, exemplo = id === 'motion-clone' && !u.arquivos[id];
  const arq = u.arquivos[id] || (exemplo ? MOTION_CLONE_EXEMPLO : {}), configurado = cfg.configurado;
  const rodando = job.status && job.status !== 'COMPLETED' && job.status !== 'ERRO';
  const entradas = w.precisa.filter(x => x === 'imagem' || x === 'video');
  const faltaImg = w.precisa.includes('imagem') && !arq.imagem, faltaVid = w.precisa.includes('video') && !arq.video, textoPrompt = u.prompt?.[id] || '', faltaPrompt = !!w.prompt && textoPrompt.trim().length < 5;
  const faltando = faltaImg ? 'Envie a imagem do personagem' : faltaVid ? 'Envie o vídeo' : faltaPrompt ? 'Descreva o que deve acontecer' : '';
  const statusTxt = job.erro ? `<span class="ms-no-erro">${esc(job.erro)}</span>` : rodando ? `<span class="ms-dot"></span>${esc(rotuloStatus(job.status, job.fila))}` : job.video ? '<span class="ms-ok">Pronto</span>' : faltando ? esc(faltando) : exemplo ? 'Workflow de exemplo' : 'Tudo pronto';
  const desabilita = rodando || !configurado ? 'disabled' : '';
  const res = w.resolucoes?.length ? `<select class="ms-res" data-ms-res="${id}" aria-label="Resolução">${w.resolucoes.map(r => `<option ${((u.res?.[id] || w.resolucaoPadrao) === r) ? 'selected' : ''}>${r}</option>`).join('')}</select>` : '';
  const resultado = job.video || (!job.status && exemplo ? MOTION_CLONE_EXEMPLO.resultado : '');
  const prop = u.prop?.[id] || w.proporcaoPadrao || '9:16', formato = prop === '16:9' ? 'larga' : prop === '1:1' ? 'quadrada' : 'alta';

  // Palco: fluxo (o que entra → IA → vídeo) e a moldura do resultado
  const fluxoEntra = [...entradas.map(c => `<span class="ms-fx-no ${(c === 'imagem' ? !faltaImg : !faltaVid) ? 'ok' : ''}">${c === 'imagem' ? ICO_FOTO : ICONE_VIDEO}${c === 'imagem' ? 'Foto' : 'Vídeo'}</span>`), ...(w.prompt ? [`<span class="ms-fx-no ${!faltaPrompt ? 'ok' : ''}">${ICO_TEXTO}Descrição</span>`] : [])].join('<em class="ms-fx-mais">+</em>');
  const fluxo = `<div class="ms-fluxo ${rodando ? 'ativo' : ''}" aria-label="Como o workflow funciona"><div class="ms-fx-col">${fluxoEntra}</div><span class="ms-fx-linha" aria-hidden="true"></span><span class="ms-fx-ia">${ICO_IA}<b>IA</b><small>${esc(MODELO[id] || 'fal.ai')}</small></span><span class="ms-fx-linha" aria-hidden="true"></span><span class="ms-fx-no sai ${resultado ? 'ok' : ''}">${ICONE_VIDEO}Vídeo</span></div>`;
  const saida = resultado
    ? `<video class="ms-no-midia" src="${esc(resultado)}" controls loop muted playsinline preload="metadata" aria-label="${job.video ? 'Vídeo gerado' : 'Resultado de exemplo fornecido'}"></video>`
    : `<div class="ms-vazio ms-vazio-saida ${rodando ? 'gerando' : ''}"><span class="ms-ico">${ICONE[id] || ''}</span><b>${rodando ? 'Gerando seu vídeo…' : 'Seu vídeo aparece aqui'}</b><small>${rodando ? esc(rotuloStatus(job.status, job.fila)) + ' · leva ' + esc(inf.tempo) : 'Complete os passos e toque em Gerar.'}</small>${rodando ? '<span class="ms-barra" aria-hidden="true"><i></i></span>' : ''}</div>`;
  const palco = `<section class="ms-st-palco" aria-label="Resultado"><div class="ms-preview-head"><span>PRÉVIA</span><strong>${job.video ? 'Vídeo finalizado' : rodando ? 'Gerando vídeo' : 'Resultado'}</strong></div>
    ${fluxo}
    <div class="ms-no ms-no-out ms-moldura ${formato} ${rodando ? 'gerando' : ''}"><div class="ms-no-palco">${saida}</div></div>
    ${resultado ? `<div class="ms-result-actions"><span>${job.video ? 'Vídeo gerado' : 'Exemplo de resultado'}</span><a class="ms-trocar" href="${esc(resultado)}" download="${id}.mp4" target="_blank" rel="noopener" aria-label="Baixar vídeo" title="Baixar vídeo">${ICO_BAIXAR}<span>Baixar</span></a></div>` : ''}
  </section>`;

  return `<div class="ms-imersivo ms-studio ms-pagina-canvas" style="--wf:${inf.cor}">
    <header class="ms-st-topo">
      <button class="ms-st-voltar" data-ms="voltar" aria-label="Voltar para todos os workflows">${ICO_VOLTAR}<span>Workflows</span></button>
      <label class="ms-st-seletor"><span>WORKFLOW</span><span class="ms-st-seletor-ativo"><i>${ICONE[id] || ''}</i><select data-ms-workflow aria-label="Selecionar workflow">${WF_ORDEM.filter(x => cfg.workflows?.[x]).map(x => `<option value="${x}" ${x === id ? 'selected' : ''}>${esc(cfg.workflows[x].nome)}</option>`).join('')}</select></span></label>
      <div class="ms-st-acoes">${S.ehAdmin ? `<button class="ms-p-btn" data-ms="cfg" aria-label="Configuração do administrador" title="Configuração do administrador">${ICO_ENGRENAGEM}</button>` : ''}</div>
    </header>
    <div class="ms-st-corpo">
      ${compositor(u, w, id, { faltaImg, faltaVid, faltaPrompt, faltando, rodando, configurado, res, textoPrompt, job, esc, arq, entradas, inf, exemplo })}
      ${palco}
    </div>
    ${S.ehAdmin && u.cfgAberto ? `<aside class="ms-gaveta" aria-label="Configuração do Machine Studio"><button class="ms-p-btn ms-gaveta-fechar" data-ms="cfg" aria-label="Fechar">×</button>${vConfigAdmin(cfg, esc)}</aside>` : ''}
  </div>`;
}

// Painel de passos: cada passo é um cartão numerado; o Gerar só libera quando tudo está certo e diz o que falta.
function compositor(u, w, id, { faltaImg, faltaVid, faltaPrompt, faltando, rodando, configurado, res, textoPrompt, job, esc, arq, entradas, inf, exemplo }) {
  const passos = [];
  if (w.precisa.includes("imagem")) passos.push(["Foto", !faltaImg]);
  if (w.precisa.includes("video")) passos.push(["Vídeo", !faltaVid]);
  if (w.prompt) passos.push(["Descrição", !faltaPrompt]);
  const pronto = !faltando;
  let n = 0;
  const cartao = (titulo, ajuda, corpo, ok) => { n++; return `<div class="ms-passo-card ${ok ? "ok" : ""}"><div class="ms-passo-cab"><span class="ms-passo-n">${ok ? "✓" : n}</span><div><b>${titulo}</b><small>${ajuda}</small></div></div>${corpo}</div>`; };
  const midias = entradas.map((campo) => {
    const ehImg = campo === "imagem", tem = !!arq[campo], aceita = ehImg ? "image/png,image/jpeg,image/webp" : "video/mp4,video/quicktime,video/webm";
    const titulo = ehImg ? "Imagem do personagem" : (id === "upscale" ? "Vídeo para melhorar" : "Vídeo de referência");
    const midia = ehImg ? (arq.imagemPreview ? `<img class="ms-no-midia" src="${arq.imagemPreview}" alt="${esc(titulo)}" draggable="false">` : "") : (arq.videoUrl ? `<video class="ms-no-midia" src="${arq.videoUrl}" controls muted playsinline loop></video>` : "");
    const legenda = tem ? `${esc((ehImg ? arq.nomeImagem : arq.nomeVideo) || "arquivo")}<small>${ehImg ? "IMAGEM" : "VÍDEO"} · ${esc((ehImg ? arq.dim : arq.tam) || "pronto")}</small>` : "";
    const zona = `<div class="ms-no ms-no-in ${tem ? "cheio" : "vazio"}" data-ms-drop="${id}:${campo}">
      <div class="ms-no-palco">${midia || `<label class="ms-vazio"><span class="ms-ico">${ICO_SUBIR}</span><b>${ehImg ? "Solte a imagem aqui" : "Solte o vídeo aqui"}</b><small>ou clique para escolher · ${ehImg ? "PNG, JPG ou WEBP até 25 MB" : "MP4, MOV ou WEBM até 90 MB"}</small><input type="file" accept="${aceita}" data-ms-file="${id}:${campo}"></label>`}</div>
      ${tem ? `<div class="ms-no-legenda"><span>${legenda}</span><label class="ms-trocar" title="Trocar arquivo" aria-label="Trocar arquivo">${ICO_TROCAR}<input type="file" accept="${aceita}" data-ms-file="${id}:${campo}"></label></div>` : ""}
    </div>`;
    return cartao(ehImg ? "Foto" : "Vídeo", ehImg ? "Quem aparece no vídeo" : (id === "upscale" ? "O vídeo que vai ganhar qualidade" : "O movimento que será copiado"), zona, tem);
  }).join("");
  const exemplos = (EXEMPLOS[id] || []).map((t) => `<button type="button" class="ms-ex" data-ms="exemplo" data-wf="${id}" data-t="${esc(t)}">${esc(t)}</button>`).join("");
  const campoPrompt = w.prompt ? cartao("Descrição", "O que deve acontecer no vídeo", `<div class="ms-prompt"><textarea id="msPrompt" data-ms-prompt="${id}" rows="4" maxlength="1500" aria-label="O que deve acontecer no vídeo?" placeholder="Ex.: ela sorri, acena e a câmera se aproxima devagar…" ${rodando ? "disabled" : ""}>${esc(textoPrompt)}</textarea><div class="ms-ex-linha"><span>Ideias:</span>${exemplos}</div></div>`, !faltaPrompt) : "";
  const duracao = w.duracoes?.length ? `<label class="ms-opt">Duração<select data-ms-dur="${id}">${w.duracoes.map((d) => `<option value="${d}" ${((u.dur?.[id] || w.duracaoPadrao) === d) ? "selected" : ""}>${d} segundos</option>`).join("")}</select></label>` : "";
  const prop = w.proporcoes?.length ? `<label class="ms-opt">Formato<select data-ms-prop="${id}">${w.proporcoes.map((d) => `<option value="${d}" ${((u.prop?.[id] || w.proporcaoPadrao) === d) ? "selected" : ""}>${d === "9:16" ? "9:16 · Reels e Stories" : d === "16:9" ? "16:9 · Horizontal" : "1:1 · Quadrado"}</option>`).join("")}</select></label>` : "";
  const resol = res ? `<label class="ms-opt">Qualidade${res}</label>` : "";
  const ajustes = duracao || prop || resol ? `<div class="ms-opcoes-linha">${duracao}${prop}${resol}</div>` : "";
  const dica = faltando ? `<span class="ms-falta">${esc(faltando)}</span>` : rodando ? `<span class="ms-dot"></span>${esc(rotuloStatus(job.status, job.fila))}` : configurado ? "Tudo certo. É só gerar." : "Geração em breve.";
  return `<section class="ms-compositor" aria-label="Preparar e gerar">
    <div class="ms-compositor-intro"><span class="ms-eyebrow">PREPARE SEU VÍDEO</span><h1>${esc(w.nome)}</h1><p class="ms-st-desc">${esc(w.descricao)}</p><small>${esc(inf.tempo)} para gerar</small></div>
    ${midias}${campoPrompt}
    ${ajustes ? `<div class="ms-passo-card ms-ajustes"><div class="ms-passo-cab"><span class="ms-passo-n">⚙</span><div><b>Ajustes</b><small>Já vêm no melhor padrão</small></div></div>${ajustes}</div>` : ""}
    <div class="ms-comp-acao"><button type="button" class="ms-gerar" data-ms="rodar" data-wf="${id}" ${rodando || !configurado || !pronto ? "disabled" : ""}>${ICO_PLAY}${rodando ? "Gerando…" : configurado ? "Gerar vídeo" : "Gerar (em breve)"}</button>${faltando || rodando || !configurado ? `<small class="ms-dica">${dica}</small>` : ''}</div>
  </section>`;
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
      <button class="ms-card2-topo" data-ms="abrir" data-wf="${id}" aria-label="Abrir ${esc(w.nome)}"><span class="ms-card2-ico">${ICONE[id] || ""}</span>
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
    : configurado ? "" : `<p class="ms-aviso">${S.ehAdmin ? "Configure a chave do fal abaixo para liberar a geração." : "Você já pode ver todos os workflows. O botão Gerar será liberado assim que o Machine Studio for configurado."}</p>`;

  return `<div class="ms-pagina">
    ${cabecalho('<button class="btn sm" data-ms="recarregar">Atualizar</button>')}
    ${aviso}
    ${secoes}
    ${S.ehAdmin ? vConfigAdmin(cfg, esc) : ""}
  </div>`;
}

function rotuloStatus(s, fila) {
  if (s === "IN_QUEUE") return fila != null ? `Na fila (posição ${fila})…` : "Na fila…";
  if (s === "IN_PROGRESS") return "Gerando o vídeo…";
  if (s === "ENVIANDO") return "Enviando as mídias…";
  return "Processando…";
}

function vConfigAdmin(cfg, esc) {
  const badge = cfg.configurado
    ? `<span class="ms-badge ms-ok">Chave ativa (${cfg.origemKey === "painel" ? "painel" : "ambiente"})</span>`
    : `<span class="ms-badge ms-no">Sem chave</span>`;
  const linhas = Object.entries(cfg.workflows || {}).map(([id, w]) => `
    <label>${esc(w.nome)} — endpoint do fal</label>
    <input data-ms-modelo="${id}" value="${esc(cfg.modelos?.[id] || w.modeloPadrao)}" placeholder="${esc(w.modeloPadrao)}">`).join("");
  return `<section class="cartao ms-config">
    <div class="ms-row" style="justify-content:space-between"><h3>Configuração (admin)</h3>${badge}</div>
    <p class="ms-desc">Só você (admin) vê isto. A chave é guardada cifrada no servidor e nunca aparece pra turma.</p>
    <label>Chave da API do fal</label>
    <input type="password" data-ms-cfg="falkey" placeholder="${cfg.configurado ? "•••••••• (já configurada — digite para trocar)" : "cole a chave do fal aqui"}" autocomplete="off">
    ${linhas}
    <div class="ms-row" style="margin-top:14px"><button class="btn prim" data-ms="salvar-cfg">Salvar configuração</button>
      <a class="btn sm" href="/docs/machine-studio-setup.md" target="_blank" rel="noopener">Passo a passo</a></div>
    <div class="ms-passo">
      <b>Como deixar pronto pra turma:</b><br>
      1. Crie conta em <code>fal.ai</code>, adicione crédito e gere a chave em <b>Settings › API Keys</b>.<br>
      2. Cole a chave no campo acima e clique <b>Salvar</b>.<br>
      3. Aplique uma vez a migração <code>supabase/migracao-020-machine-studio.sql</code> no SQL Editor do Supabase.<br>
      4. Pronto — a turma acessa <b>Machine Studio</b> no menu e usa os 3 workflows. O custo vai pra sua conta do fal.
    </div>
  </section>`;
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
  document.addEventListener("dragover", (e) => { if (e.target.closest?.(".ms-no-in")) e.preventDefault(); });
  document.addEventListener("drop", (e) => {
    const alvo = e.target.closest?.(".ms-no-in[data-ms-drop]"); if (!alvo) return;
    e.preventDefault(); const [id, campo] = alvo.dataset.msDrop.split(":"); carregarArquivo(id, campo, e.dataTransfer?.files?.[0]);
  });

  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && S.aba === "machine" && get().aberto) { const u = get(); if (u.cfgAberto) u.cfgAberto = false; else u.aberto = null; render(); } });

  document.addEventListener("change", (e) => { const s = e.target.closest?.("[data-ms-res]"); if (!s) return; const u = get(); (u.res ||= {})[s.dataset.msRes] = s.value; });
  document.addEventListener("change", (e) => { const s = e.target.closest?.("[data-ms-workflow]"); if (!s) return; const u = get(); if (!u.cfg?.workflows?.[s.value]) return; u.aberto = s.value; u.cfgAberto = false; render(); });
  document.addEventListener("change", (e) => { const d = e.target.closest?.("[data-ms-dur]"), p = e.target.closest?.("[data-ms-prop]"); if (d) (get().dur ||= {})[d.dataset.msDur] = d.value; if (p) (get().prop ||= {})[p.dataset.msProp] = p.value; });
  // A descrição é guardada sem redesenhar a tela (mantém o foco e o cursor); só o estado do botão Gerar é atualizado.
  document.addEventListener("input", (e) => {
    const campo = e.target.closest?.("[data-ms-prompt]"); if (!campo) return;
    const u = get(), id = campo.dataset.msPrompt; (u.prompt ||= {})[id] = campo.value;
    const ok = campo.value.trim().length >= 5, btn = document.querySelector(".ms-gerar"), dica = document.querySelector(".ms-comp-acao .ms-dica");
    const arq = u.arquivos[id] || (id === 'motion-clone' ? MOTION_CLONE_EXEMPLO : {}), w = u.cfg?.workflows?.[id];
    const entradasOk = (w?.precisa || []).every(c => c === 'imagem' ? !!arq.imagem : c === 'video' ? !!arq.video : true);
    campo.closest(".ms-passo-card")?.classList.toggle("ok", ok);
    if (btn) btn.disabled = !(ok && entradasOk && u.cfg?.configurado && !u.jobs[id]?.status?.match(/IN_QUEUE|IN_PROGRESS|ENVIANDO/));
    if (dica && ok && entradasOk) dica.remove();
  });

  document.addEventListener("click", async (e) => {
    const b = e.target.closest?.("[data-ms]"); if (!b) return;
    const u = get(), acao = b.dataset.ms;
    if (acao === "recarregar") return carregarMachine(S, api, render);
    if (acao === "abrir") { u.aberto = b.dataset.wf; u.cfgAberto = false; render(); return; }
    if (acao === "exemplo") { const c = document.querySelector("[data-ms-prompt]"); if (c) { c.value = b.dataset.t || ""; c.dispatchEvent(new Event("input", { bubbles: true })); c.focus(); } return; }
    if (acao === "voltar") { u.aberto = null; render(); return; }
    if (acao === "cfg") { u.cfgAberto = !u.cfgAberto; render(); return; }
    if (acao === "rodar") { e.preventDefault(); return rodar(S, api, render, aviso, b.dataset.wf); }
    if (acao === "salvar-cfg") { e.preventDefault(); return salvarCfg(S, api, render, aviso, b); }
  });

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
