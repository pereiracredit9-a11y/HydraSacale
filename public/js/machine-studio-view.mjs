// Machine Studio — tela de workflows de vídeo IA (fal.ai).
// Recria os fluxos da NEIA: Motion Clone, Motion Transfer, Upscale.
// Padrão do projeto: vMachine(S,esc) devolve HTML; instalarMachine(...) liga os eventos (delegados).
// Classes reais do design system usadas aqui: .btn / .btn.prim / .btn.sm, .cartao, .rotulo.
// Tudo que é específico da tela vive em classes .ms-* próprias, definidas em /css/machine-studio.css,
// escopadas no wrapper <div class="ms-pagina"> que esta tela sempre devolve (sem depender de nenhum
// id="machine" — o contêiner real da SPA é #tela[data-aba="machine"], sem id próprio por tela).

const chave = (S) => [S.loginUsuario?.id || "local", S.integracaoId || "local", S.contaId || "local"].join("/");
const st = (S) => {
  if (S.machine?.chave !== chave(S)) S.machine = { chave: chave(S), cfg: null, carregando: false, erro: "", jobs: {}, arquivos: {}, admin: false, aberto: null, vista: null, cfgAberto: false };
  return S.machine;
};
const WF_ORDEM = ["motion-clone", "motion-transfer", "upscale"];
const ICONE = {
  "motion-clone": '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/><path d="m18 3 2 2-2 2"/></svg>',
  "motion-transfer": '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h12M12 4l8 8-8 8"/><circle cx="4" cy="12" r="1.6"/></svg>',
  "upscale": '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 15V5a2 2 0 0 1 2-2h10"/><path d="m8 8 4-4 4 4M12 4v12"/><rect x="9" y="15" width="12" height="6" rx="2"/></svg>',
};
const ICONE_VIDEO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="14" height="14" rx="2"/><path d="m17 9 4-2v10l-4-2"/></svg>';

export async function carregarMachine(S, api, render) {
  const u = st(S);
  if (u.carregando) return;
  u.carregando = true; u.erro = "";
  try { const d = await api("machine-studio/config"); if (st(S) === u) u.cfg = d; }
  catch (e) { if (st(S) === u) u.erro = e.message; }
  finally { u.carregando = false; if (S.aba === "machine") render(); }
}

function cabecalho(botaoExtra) {
  return `<header class="ms-cab">
    <div><span class="rotulo">IA DE VÍDEO</span><h1>Machine Studio</h1><p class="ms-sub">Workflows de vídeo com IA — imagem + vídeo viram um vídeo novo.</p></div>
    ${botaoExtra}
  </header>`;
}

// ---- Tela de edição em nós (nosso desenho): tela cheia, mídia em destaque, grupo colorido, pan e zoom ----
// Palco fixo de 820 × 700 dentro de um "mundo" que se move (arrastar) e escala (roda do mouse / botões).
const PALCO = { w: 820, h: 700 };
const COR_GRUPO = { "motion-clone": "plum", "motion-transfer": "oliva", "upscale": "petroleo" };
function layoutNos(entradas) {
  const um = entradas.length === 1;
  const ins = entradas.map((campo, k) => ({ campo, x: 30, y: um ? 120 : 56 + k * 320, w: 240, h: um ? 430 : (k === 0 ? 300 : 290) }));
  const proc = { x: 335, y: um ? 270 : 280, w: 180, h: 150 }, res = { x: 570, y: 130, w: 220, h: 440 };
  const ligacoes = [
    ...ins.map((n) => ({ de: [n.x + n.w, n.y + n.h / 2], para: [proc.x, proc.y + proc.h / 2] })),
    { de: [proc.x + proc.w, proc.y + proc.h / 2], para: [res.x, res.y + res.h / 2] },
  ];
  return { ins, proc, res, ligacoes };
}
const curva = ({ de, para }) => { const dx = Math.max(40, (para[0] - de[0]) / 2); return `M${de[0]} ${de[1]} C${de[0] + dx} ${de[1]} ${para[0] - dx} ${para[1]} ${para[0]} ${para[1]}`; };
// vista inicial: o palco inteiro centralizado na janela
export function vistaInicial() {
  if (typeof window === "undefined") return { x: 120, y: 60, z: 0.8 };
  const z = Math.max(0.4, Math.min(1, (window.innerWidth - 300) / PALCO.w, (window.innerHeight - 170) / PALCO.h));
  return { x: Math.round((window.innerWidth - PALCO.w * z) / 2), y: Math.round((window.innerHeight - PALCO.h * z) / 2 + 24), z: Math.round(z * 100) / 100 };
}

// miniatura (galeria e minimapa): o mesmo desenho, bem pequeno
function miniGrafo(w, classe = "ms-mini-grafo") {
  const entradas = w.precisa.map((x) => x === "imagem" ? "imagem" : "video"), L = layoutNos(entradas), r = (n) => `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="14"/>`;
  return `<svg class="${classe}" viewBox="0 0 ${PALCO.w} ${PALCO.h}" aria-hidden="true" focusable="false">${L.ligacoes.map((l) => `<path d="${curva(l)}"/>`).join("")}${L.ins.map(r).join("")}${r(L.proc)}${r(L.res)}</svg>`;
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

function vCanvas(S, u, cfg, id, esc) {
  const w = cfg.workflows[id], job = u.jobs[id] || {}, arq = u.arquivos[id] || {}, configurado = cfg.configurado;
  const rodando = job.status && job.status !== "COMPLETED" && job.status !== "ERRO";
  const entradas = w.precisa.map((x) => x === "imagem" ? "imagem" : "video"), L = layoutNos(entradas);
  const v = u.vista || vistaInicial(), z = v.z;
  const faltando = (w.precisa.includes("imagem") && !arq.imagem) ? "Envie a imagem do personagem" : (w.precisa.includes("video") && !arq.video) ? "Envie o vídeo" : "";
  const statusTxt = job.erro ? `<span class="ms-no-erro">${esc(job.erro)}</span>`
    : rodando ? `<span class="ms-dot"></span>${esc(rotuloStatus(job.status, job.fila))}`
      : job.video ? `<span class="ms-ok">Pronto</span>` : (faltando ? esc(faltando) : (configurado ? "Tudo pronto" : "Em breve"));
  const desabilita = rodando || !configurado ? "disabled" : "";
  const grupo = { x: 0, y: 0, w: PALCO.w, h: PALCO.h };
  const res = w.resolucoes?.length ? `<select class="ms-res" data-ms-res="${id}" aria-label="Resolução">${w.resolucoes.map((r) => `<option ${((u.res?.[id] || w.resolucaoPadrao) === r) ? "selected" : ""}>${r}</option>`).join("")}</select>` : `<span class="ms-chip">Automático</span>`;
  const saida = job.video
    ? `<video class="ms-no-midia" src="${job.video}" controls autoplay loop muted playsinline></video>`
    : `<div class="ms-vazio ms-vazio-saida ${rodando ? "gerando" : ""}"><span class="ms-ico">${ICONE[id] || ""}</span><b>${rodando ? "Gerando…" : "Resultado"}</b><small>${rodando ? esc(rotuloStatus(job.status, job.fila)) : "o vídeo aparece aqui"}</small></div>`;
  return `<div class="ms-imersivo ms-pagina-canvas" data-ms-vista>
    <div class="ms-mundo" data-ms-mundo style="transform:translate(${v.x}px,${v.y}px) scale(${z})">
      <div class="ms-palco" style="width:${PALCO.w}px;height:${PALCO.h}px">
        <div class="ms-grupo ${COR_GRUPO[id] || "plum"}" style="left:${grupo.x}px;top:${grupo.y}px;width:${grupo.w}px;height:${grupo.h}px"><span class="ms-grupo-rotulo">${esc(w.nome)}</span></div>
        <svg class="ms-linhas" viewBox="0 0 ${PALCO.w} ${PALCO.h}" width="${PALCO.w}" height="${PALCO.h}" aria-hidden="true" focusable="false">${L.ligacoes.map((l) => `<path class="${rodando ? "ativa" : ""}" d="${curva(l)}"/>`).join("")}</svg>
        ${L.ins.map((n) => noEntrada(id, n.campo, n, arq, esc)).join("")}
        <div class="ms-no ms-no-proc" style="left:${L.proc.x}px;top:${L.proc.y}px;width:${L.proc.w}px;height:${L.proc.h}px">
          <div class="ms-no-topo"><span class="ms-ico ms-ico-sm">${ICONE[id] || ""}</span><b>${esc(w.nome)}</b></div>
          <div class="ms-no-config">${res}<button class="ms-play" data-ms="rodar" data-wf="${id}" ${desabilita} aria-label="${configurado ? "Gerar" : "Gerar (em breve)"}" title="${configurado ? "Gerar" : "Gerar (em breve)"}">${ICO_PLAY}<span>${rodando ? "Processando…" : configurado ? "Gerar" : "Em breve"}</span></button></div>
          <div class="ms-status">${statusTxt}</div>
        </div>
        <div class="ms-no ms-no-out" style="left:${L.res.x}px;top:${L.res.y}px;width:${L.res.w}px;height:${L.res.h}px">
          <div class="ms-no-palco">${saida}</div>
          <div class="ms-no-legenda"><span>Resultado<small>VÍDEO · ${job.video ? "pronto" : rodando ? "gerando" : "aguardando"}</small></span>${job.video ? `<a class="ms-trocar" href="${job.video}" download="${id}.mp4" target="_blank" rel="noopener" title="Baixar vídeo" aria-label="Baixar vídeo">${ICO_BAIXAR}</a>` : ""}</div>
        </div>
      </div>
    </div>

    <div class="ms-pilula ms-p-esq"><button class="ms-p-btn" data-ms="voltar" aria-label="Voltar para os workflows" title="Voltar">${ICO_VOLTAR}</button><span class="ms-ico ms-ico-sm">${ICONE[id] || ""}</span><b>${esc(w.nome)}</b></div>
    <div class="ms-pilula ms-p-meio" role="toolbar" aria-label="Ações do workflow">
      <button class="ms-p-btn ms-p-play" data-ms="rodar" data-wf="${id}" ${desabilita} aria-label="Gerar" title="${configurado ? "Gerar" : "Gerar (em breve)"}">${ICO_PLAY}</button>
      <button class="ms-p-btn" data-ms="zoom" data-d="0" aria-label="Ajustar à tela" title="Ajustar à tela">${ICO_AJUSTAR}</button>
    </div>
    <div class="ms-pilula ms-p-dir"><span class="ms-p-status">${statusTxt}</span>${S.ehAdmin ? `<button class="ms-p-btn" data-ms="cfg" aria-label="Configuração do administrador" title="Configuração (admin)">${ICO_ENGRENAGEM}</button>` : ""}</div>
    <nav class="ms-dock" aria-label="Navegação"><button class="ms-p-btn" data-ms="voltar" aria-label="Todos os workflows" title="Todos os workflows">${ICO_GRADE}</button><i></i><button class="ms-p-btn" data-ms="zoom" data-d="0" aria-label="Ajustar" title="Ajustar à tela">${ICO_AJUSTAR}</button></nav>
    <div class="ms-baixo">
      <div class="ms-minimapa" aria-hidden="true">${miniGrafo(w, "ms-minimapa-svg")}</div>
      <div class="ms-zoom" role="group" aria-label="Zoom da tela"><button class="ms-p-btn" data-ms="zoom" data-d="-1" aria-label="Diminuir">−</button><span class="ms-zoom-pct" data-ms-pct>${Math.round(z * 100)}%</span><button class="ms-p-btn" data-ms="zoom" data-d="1" aria-label="Aumentar">+</button></div>
    </div>
    ${S.ehAdmin && u.cfgAberto ? `<aside class="ms-gaveta" aria-label="Configuração do Machine Studio"><button class="ms-p-btn ms-gaveta-fechar" data-ms="cfg" aria-label="Fechar">×</button>${vConfigAdmin(cfg, esc)}</aside>` : ""}
    ${configurado ? "" : `<p class="ms-dica-flutuante">${S.ehAdmin ? "Configure a chave do fal (engrenagem) para liberar a geração." : "Você já pode montar tudo e conferir. A geração será liberada assim que o Machine Studio for configurado."}</p>`}
  </div>`;
}

export function vMachine(S, esc) {
  const u = st(S);
  if (u.carregando && !u.cfg) return `<div class="ms-pagina">${cabecalho("")}<p class="ms-status"><span class="ms-dot"></span>Carregando…</p></div>`;
  if (u.erro && !u.cfg) return `<div class="ms-pagina">${cabecalho("")}<p class="ms-aviso ruim">${esc(u.erro)}</p><button class="btn sm" data-ms="recarregar">Tentar de novo</button></div>`;

  const cfg = u.cfg || { configurado: false, workflows: {}, modelos: {} };
  const configurado = cfg.configurado;
  if (u.aberto && cfg.workflows?.[u.aberto]) return vCanvas(S, u, cfg, u.aberto, esc);

  // Galeria: cada workflow é um cartão com o desenho dos nós e um botão para abrir
  const cards = WF_ORDEM.map((id) => {
    const w = cfg.workflows?.[id]; if (!w) return "";
    const nos = w.precisa.length + 2, job = u.jobs[id] || {};
    const rodando = job.status && job.status !== "COMPLETED" && job.status !== "ERRO";
    return `<article class="ms-card" data-ms-card="${id}">
      <button class="ms-card-capa" data-ms="abrir" data-wf="${id}" aria-label="Abrir ${esc(w.nome)}">${miniGrafo(w)}<span class="ms-nos">${nos} nós</span>${rodando ? '<span class="ms-card-rodando"><span class="ms-dot"></span>Gerando</span>' : ""}</button>
      <div class="ms-card-info"><div class="ms-row"><span class="ms-ico">${ICONE[id] || ""}</span><h3>${esc(w.nome)}</h3></div>
        <p class="ms-desc">${esc(w.descricao)}</p>
        <div class="ms-row"><button class="btn prim" data-ms="abrir" data-wf="${id}">Abrir workflow</button></div></div>
    </article>`;
  }).join("");

  // Todo mundo vê e abre os workflows. Instruções técnicas (SQL, chave do fal) são só do administrador; para os demais a geração fica "em breve".
  const aviso = cfg.erro && S.ehAdmin
    ? `<p class="ms-aviso ruim">${esc(cfg.erro)}</p>`
    : configurado ? "" : `<p class="ms-aviso">${S.ehAdmin ? "Configure a chave do fal abaixo para liberar a geração." : "Você já pode ver todos os workflows. O botão Gerar será liberado assim que o Machine Studio for configurado."}</p>`;

  return `<div class="ms-pagina">
    ${cabecalho('<button class="btn sm" data-ms="recarregar">Atualizar</button>')}
    ${aviso}
    <div class="ms-grid">${cards}</div>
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
    const limite = ehImg ? 12 : 90;
    if (file.size > limite * 1024 ** 2) { aviso(`${ehImg ? "A imagem" : "O vídeo"} precisa ter até ${limite} MB.`, true); return; }
    u.arquivos[id] ||= {};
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

  // Pan (arrastar o fundo), zoom (roda do mouse) e Esc: a vista é guardada no estado e aplicada direto no elemento, sem redesenhar
  const aplicarVista = () => {
    const v = get().vista; if (!v) return;
    const m = document.querySelector("[data-ms-mundo]"); if (m) m.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`;
    const t = document.querySelector("[data-ms-pct]"); if (t) t.textContent = Math.round(v.z * 100) + "%";
  };
  let pan = null;
  document.addEventListener("pointerdown", (e) => {
    const tela = e.target.closest?.("[data-ms-vista]"); if (!tela || e.button > 0) return;
    if (e.target.closest(".ms-no, .ms-pilula, .ms-dock, .ms-baixo, .ms-gaveta, button, a, select, input, label, video")) return;
    const u = get(); u.vista ||= vistaInicial(); pan = { x: e.clientX, y: e.clientY, v: { ...u.vista } }; tela.classList.add("arrastando");
  });
  document.addEventListener("pointermove", (e) => { if (!pan) return; get().vista = { ...pan.v, x: pan.v.x + e.clientX - pan.x, y: pan.v.y + e.clientY - pan.y }; aplicarVista(); });
  const soltar = () => { pan = null; document.querySelector("[data-ms-vista]")?.classList.remove("arrastando"); };
  document.addEventListener("pointerup", soltar); document.addEventListener("pointercancel", soltar);
  document.addEventListener("wheel", (e) => {
    if (!e.target.closest?.("[data-ms-vista]") || e.target.closest(".ms-gaveta")) return;
    e.preventDefault();
    const u = get(), v = u.vista ||= vistaInicial(), z2 = Math.min(1.6, Math.max(0.3, Math.round(v.z * (e.deltaY < 0 ? 1.1 : 0.9) * 100) / 100)), k = z2 / v.z;
    u.vista = { x: Math.round(e.clientX - (e.clientX - v.x) * k), y: Math.round(e.clientY - (e.clientY - v.y) * k), z: z2 }; aplicarVista();
  }, { passive: false });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && S.aba === "machine" && get().aberto) { get().aberto = null; render(); } });

  document.addEventListener("change", (e) => { const s = e.target.closest?.("[data-ms-res]"); if (!s) return; const u = get(); (u.res ||= {})[s.dataset.msRes] = s.value; });

  document.addEventListener("click", async (e) => {
    const b = e.target.closest?.("[data-ms]"); if (!b) return;
    const u = get(), acao = b.dataset.ms;
    if (acao === "recarregar") return carregarMachine(S, api, render);
    if (acao === "abrir") { u.aberto = b.dataset.wf; u.vista = vistaInicial(); u.cfgAberto = false; render(); return; }
    if (acao === "voltar") { u.aberto = null; render(); return; }
    if (acao === "cfg") { u.cfgAberto = !u.cfgAberto; render(); return; }
    if (acao === "zoom") {
      const d = Number(b.dataset.d), v = u.vista || vistaInicial();
      if (d === 0) u.vista = vistaInicial();
      else { const z2 = Math.min(1.6, Math.max(0.3, Math.round((v.z + d * 0.1) * 100) / 100)), k = z2 / v.z, cx = window.innerWidth / 2, cy = window.innerHeight / 2; u.vista = { x: Math.round(cx - (cx - v.x) * k), y: Math.round(cy - (cy - v.y) * k), z: z2 }; }
      aplicarVista(); return;
    }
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
  }, 3000);
}

async function rodar(S, api, render, aviso, id) {
  const u = st(S), arq = u.arquivos[id] || {};
  const cfgWf = u.cfg?.workflows?.[id]; if (!cfgWf) return;
  if (cfgWf.precisa.includes("imagem") && !arq.imagem) return aviso("Envie a imagem do personagem.", true);
  if (cfgWf.precisa.includes("video") && !arq.video) return aviso("Envie o vídeo de referência.", true);
  u.jobs[id] = { status: "ENVIANDO", parado: false };
  render();
  try {
    const r = await api("machine-studio/run", { metodo: "POST", corpo: { workflow: id, imagem: arq.imagem, video: arq.video, resolucao: (u.res || {})[id] } });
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
