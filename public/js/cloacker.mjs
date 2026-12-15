// Cloacker — camuflagem de mídia em um toque.
// Joga o arquivo, o tipo é reconhecido sozinho e o job sai com os ajustes padrão.
// O processamento pesado fica no servidor (/api/cloacker/*).
const MODOS_VIDEO = [
  ["visualAudio", "Vídeo visual + áudio", 3],
  ["visual", "Vídeo visual", 2],
  ["video", "Vídeo clássico (só o áudio)", 1],
];
const VOZES = [
  ["", "Automática do sistema"],
  ["Francisca", "Francisca (pt-BR)"],
  ["Maria", "Maria (pt-BR)"],
  ["Daniel", "Daniel (pt-BR)"],
  ["Antonio", "Antonio (pt-BR)"],
  ["Helena", "Helena (pt-BR)"],
];
const PLATAFORMAS = [
  ["tiktok", "TikTok / Reels"],
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["youtube", "YouTube"],
];
const MODOS_AUDIO = [
  ["whitescript", "White Script (antifase)"],
  ["compat", "Compatível com mono"],
];
const NIVEIS = {
  baixo: { rotulo: "Baixo", dica: "sutil", strength: 3, preset: "sutil", zoom: 1.015, rgbShift: 1, jitter: 2, decoyOpacity: 0.1, introDuration: 1, tailDuration: 2 },
  medio: { rotulo: "Médio", dica: "equilibrado", strength: 6, preset: "moderado", zoom: 1.035, rgbShift: 2, jitter: 4, decoyOpacity: 0.16, introDuration: 1.5, tailDuration: 3 },
  agressivo: { rotulo: "Agressivo", dica: "máximo", strength: 9, preset: "agressivo", zoom: 1.055, rgbShift: 5, jitter: 8, decoyOpacity: 0.28, introDuration: 2, tailDuration: 4 },
};
const CATEGORIAS_NOME = {
  custom: "Personalizado", geral: "Geral", financas: "Finanças", receitas: "Receitas",
  fitness: "Fitness", beleza: "Beleza", viagem: "Viagem", pets: "Pets",
  tecnologia: "Tecnologia", educacao: "Educação", negocios: "Negócios", saude: "Saúde",
};

const ST = {
  carregado: false,
  carregando: false,
  erro: "",
  saldo: null,
  jobs: [],
  categorias: [],
  presets: {},
  limiteMb: 200,
  arquivo: null,
  tipo: "",
  modoVideo: "visualAudio",
  nivel: "medio",
  portatil: null,
  ponte: "",
  extras: { capa: null, decoy: null, intro: null, tail: null },
  opcoes: {
    imagem: { categoria: "geral", strength: 6, flip: false, script: "" },
    audio: { categoria: "tecnologia", plataforma: "tiktok", modo: "whitescript", voz: "", velocidade: 0, script: "" },
    visual: {
      preset: "moderado", zoom: 1.035, rgbShift: 2, jitter: 4, fps: 0, hflip: false, keepFraming: false,
      randomize: true, decoyOpacity: 0.16, introDuration: 1.5, tailDuration: 3, tailFps: 30,
      tailMovement: "static", extendBlackNoise: false, extendMinutes: 10, audioCloak: true,
      categoria: "geral", script: "", voz: "", plataforma: "tiktok", modo: "whitescript", velocidade: 0,
    },
  },
  enviando: false,
  jobAtual: null,
  timer: null,
  aviso: "",
};

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tamanho = (b) => (b > 1024 * 1024 ? (b / 1024 / 1024).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");
const dataCurta = (iso) => { try { return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); } catch { return ""; } };
const rotuloKind = (k) => ({ imagem: "Imagem", audio: "Áudio", video: "Vídeo", visual: "Vídeo visual" }[k] || k);
const rotuloStatus = (s) => ({ na_fila: "Na fila", processando: "Processando", concluido: "Pronto", erro: "Falhou" }[s] || s);

function kindDoArquivo(file) {
  const tipo = String(file?.type || "").toLowerCase();
  const nome = String(file?.name || "").toLowerCase();
  if (tipo.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp|heic|avif)$/.test(nome)) return "imagem";
  if (tipo.startsWith("audio/") || /\.(mp3|wav|m4a|aac|ogg|flac|opus)$/.test(nome)) return "audio";
  if (tipo.startsWith("video/") || /\.(mp4|mov|webm|mkv|avi|m4v)$/.test(nome)) return "video";
  return "";
}

function kindDoJob() {
  if (ST.tipo === "imagem") return "imagem";
  if (ST.tipo === "audio") return "audio";
  return ST.modoVideo === "video" ? "video" : "visual";
}

function custoAtual() {
  if (ST.tipo === "imagem") return 0.5;
  if (ST.tipo === "audio") return 1;
  return MODOS_VIDEO.find(([id]) => id === ST.modoVideo)?.[2] || 2;
}

function opcoesDoJob() {
  const kind = kindDoJob();
  if (kind === "imagem") {
    const o = ST.opcoes.imagem;
    return { ...o, texto: o.script || "" };
  }
  if (kind === "audio") return { ...ST.opcoes.audio };
  const base = { ...ST.opcoes.visual, audioCloak: ST.modoVideo === "visualAudio", camuflarAudio: true };
  return base;
}

async function api(caminho, { metodo = "GET", corpo, bruto, tipo } = {}) {
  const r = await fetch(`${ST.ponte}/api/${caminho}`, {
    method: metodo,
    headers: { "x-estudio": "1", ...(corpo !== undefined ? { "Content-Type": "application/json" } : {}), ...(tipo ? { "Content-Type": tipo } : {}) },
    body: bruto ?? (corpo !== undefined ? JSON.stringify(corpo) : undefined),
    credentials: "same-origin",
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(d.erro || `Erro ${r.status}`), { status: r.status, codigo: d.codigo });
  return d;
}

export function vCloacker() {
  return `<section class="clk" id="clkRaiz" data-clk-montado="0">
    <div class="clk-topo">
      <div class="clk-marca"><span class="clk-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 3 4 6v6c0 4.5 3.3 8.2 8 9 4.7-.8 8-4.5 8-9V6z"/><path d="M9 12l2 2 4-4"/></svg></span>
        <div><h1>Cloacker</h1><p>Joga o arquivo. Sai protegido.</p></div></div>
      <div class="clk-saldo" id="clkSaldo" title="Créditos do Cloacker">—</div>
    </div>
    <div id="clkCorpo"><div class="clk-carregando">Carregando o Cloacker…</div></div>
  </section>`;
}

function campoTipo() {
  const a = ST.arquivo;
  return `<label class="clk-drop" data-clk-drop>
    <input type="file" accept="image/*,audio/*,video/*" data-clk-file="unico">
    <span class="clk-drop-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg></span>
    <b>${a ? esc(a.name) : "Jogue o arquivo aqui"}</b>
    <span>${a ? tamanho(a.size) + " · " + rotuloKind(ST.tipo) + " reconhecido" : "Imagem, áudio ou vídeo — o modo certo é escolhido sozinho"}</span>
    <i>${a ? "Toque para trocar o arquivo" : "Ou toque para escolher do celular"}</i>
  </label>`;
}

function campoSaida(kind) {
  const opcoes = kind === "imagem" ? [["imagem", "Imagem protegida", 0.5]]
    : kind === "audio" ? [["audio", "Áudio protegido", 1]]
    : MODOS_VIDEO.map(([id, nome, custo]) => [id, nome, custo]);
  const atual = kind === "imagem" ? "imagem" : kind === "audio" ? "audio" : ST.modoVideo;
  if (opcoes.length === 1) {
    return `<div class="clk-saida"><span class="clk-etiqueta">${esc(opcoes[0][1])}</span><b>${String(opcoes[0][2]).replace(".", ",")}</b><small>crédito</small></div>`;
  }
  return `<label class="clk-saida clk-saida-select"><span class="clk-etiqueta">Saída</span>
    <select data-clk-modo>${opcoes.map(([id, nome, custo]) => `<option value="${id}" ${atual === id ? "selected" : ""}>${esc(nome)} · ${String(custo).replace(".", ",")} crédito${custo === 1 ? "" : "s"}</option>`).join("")}</select></label>`;
}

function htmlSaidaNivel(kind) {
  return `${campoSaida(kind)}
  <div class="clk-nivel">
    <span class="clk-etiqueta">Nível do Cloacker</span>
    <div class="clk-nivel-botoes" role="group" aria-label="Nível do Cloacker">${Object.entries(NIVEIS).map(([id, n]) =>
      `<button type="button" data-clk-nivel="${id}" class="${ST.nivel === id ? "on" : ""}"><b>${n.rotulo}</b><small>${n.dica}</small></button>`).join("")}</div>
  </div>`;
}

function aplicarNivel(id) {
  const n = NIVEIS[id];
  if (!n) return;
  ST.nivel = id;
  ST.opcoes.imagem.strength = n.strength;
  const v = ST.opcoes.visual;
  v.preset = n.preset;
  v.zoom = n.zoom;
  v.rgbShift = n.rgbShift;
  v.jitter = n.jitter;
  v.decoyOpacity = n.decoyOpacity;
  v.introDuration = n.introDuration;
  v.tailDuration = n.tailDuration;
  v.keepFraming = false;
}

function campoScript(kind, rotulo = "White Script <em>texto de isca</em>") {
  const o = ST.opcoes[kind];
  const categorias = ST.categorias.length ? ST.categorias : [{ id: "custom", texto: "" }];
  return `<div class="clk-grade clk-grade-script">
    <label class="clk-campo"><span>Categoria</span>
      <select data-clk-opt="${kind}.categoria">${categorias.map((c) => `<option value="${esc(c.id)}" ${o.categoria === c.id ? "selected" : ""}>${esc(CATEGORIAS_NOME[c.id] || c.id)}</option>`).join("")}</select>
      <i>Define o texto usado quando o campo ao lado fica vazio.</i></label>
    <label class="clk-campo"><span>${rotulo}</span>
      <textarea rows="2" maxlength="2000" data-clk-opt="${kind}.script" placeholder="${esc(textoDaCategoria(o.categoria) || "Automático")}">${esc(o.script || "")}</textarea>
      <i>Deixe vazio: o texto da categoria entra sozinho.</i></label>
  </div>`;
}

function textoDaCategoria(id) {
  const c = ST.categorias.find((x) => x.id === id);
  return c?.texto || "";
}

function selectOpt(caminho, valor, opcoes) {
  return `<select data-clk-opt="${caminho}">${opcoes.map(([v, t]) => `<option value="${esc(v)}" ${String(valor) === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
}

function campoArquivo(id, rotulo, accept) {
  const atual = ST.extras[id];
  return `<label class="clk-campo clk-arquivo">
    <span>${rotulo} <em>opcional</em></span>
    <input type="file" accept="${accept}" data-clk-file="${id}">
    <i>${atual ? esc(atual.name) + " · " + tamanho(atual.size) : "Toque para escolher"}</i>
  </label>`;
}

function htmlAudioOpcoes(kind) {
  const o = ST.opcoes[kind];
  return `<div class="clk-grade">
    <label class="clk-campo"><span>Voz do White Script</span>${selectOpt(`${kind}.voz`, o.voz, VOZES)}</label>
    <label class="clk-campo"><span>Plataforma</span>${selectOpt(`${kind}.plataforma`, o.plataforma, PLATAFORMAS)}</label>
    <label class="clk-campo"><span>Modo</span>${selectOpt(`${kind}.modo`, o.modo, MODOS_AUDIO)}</label>
    <label class="clk-campo"><span>Velocidade da voz <b data-clk-saida="velocidade">${o.velocidade}</b></span>
      <input type="range" min="-5" max="5" step="1" value="${o.velocidade}" data-clk-opt-range="${kind}.velocidade"></label>
  </div>`;
}

function htmlAjustesImagem() {
  const o = ST.opcoes.imagem;
  return `<div class="clk-grade">
    <label class="clk-campo"><span>Força <b data-clk-saida="forca">${o.strength}</b></span>
      <input type="range" min="1" max="10" step="1" value="${o.strength}" data-clk-opt-range="imagem.strength">
      <i>Sutil → máximo: muda zoom, cores e a intensidade do texto.</i></label>
    <label class="clk-chave clk-chave-caixa"><input type="checkbox" data-clk-opt-check="imagem.flip" ${o.flip ? "checked" : ""}><span>Espelhar a imagem</span></label>
    ${campoArquivo("capa", "Capa limpa (mistura sobre a arte)", "image/*")}
  </div>
  ${campoScript("imagem", "White Script <em>texto repetido na imagem</em>")}`;
}

function htmlAjustesAudio() {
  return `${htmlAudioOpcoes("audio")}
  ${campoScript("audio")}
  <p class="clk-nota">O áudio sai em antifase, com o White Script falado por cima. Em aparelho mono o modo "Compatível" mantém o som audível.</p>`;
}

function htmlAjustesVideo() {
  const o = ST.opcoes.visual;
  const visual = ST.modoVideo !== "video";
  if (!visual) {
    return `${htmlAudioOpcoes("visual")}
    ${campoScript("visual", "White Script <em>a voz que entra no áudio</em>")}
    <p class="clk-nota">Só o áudio muda. O vídeo é copiado sem perder qualidade.</p>`;
  }
  return `<div class="clk-grade">
    <label class="clk-campo"><span>Zoom <b data-clk-saida="zoom">${Number(o.zoom).toFixed(3)}</b></span>
      <input type="range" min="1" max="1.25" step="0.005" value="${o.zoom}" data-clk-opt-range="visual.zoom" ${o.keepFraming ? "disabled" : ""}>
      <i>${o.keepFraming ? "Desligado pelo enquadramento original." : "Corta as bordas e reaproxima o centro."}</i></label>
    <label class="clk-campo"><span>Deslocar canais R/B <b data-clk-saida="rgb">${o.rgbShift} px</b></span>
      <input type="range" min="0" max="12" step="1" value="${o.rgbShift}" data-clk-opt-range="visual.rgbShift"></label>
    <label class="clk-campo"><span>Ruído por quadro <b data-clk-saida="jitter">${o.jitter}</b></span>
      <input type="range" min="0" max="15" step="1" value="${o.jitter}" data-clk-opt-range="visual.jitter"></label>
    <label class="clk-campo"><span>Opacidade do decoy <b data-clk-saida="decoy">${Math.round(o.decoyOpacity * 100)}%</b></span>
      <input type="range" min="0" max="0.8" step="0.02" value="${o.decoyOpacity}" data-clk-opt-range="visual.decoyOpacity"></label>
    <label class="clk-campo"><span>FPS <em>0 = o do arquivo</em></span>
      <input type="number" min="0" max="60" step="1" value="${o.fps}" data-clk-opt-num="visual.fps"></label>
    <label class="clk-campo"><span>Intro <b data-clk-saida="intro">${o.introDuration}s</b></span><input type="range" min="0" max="10" step="0.5" value="${o.introDuration}" data-clk-opt-range="visual.introDuration"></label>
    <label class="clk-campo"><span>Encerramento <b data-clk-saida="tail">${o.tailDuration}s</b></span><input type="range" min="0" max="10" step="0.5" value="${o.tailDuration}" data-clk-opt-range="visual.tailDuration"></label>
    <label class="clk-campo"><span>Movimento do encerramento</span>${selectOpt("visual.tailMovement", o.tailMovement, [["static", "Parado"], ["zoom", "Zoom lento"]])}</label>
  </div>
  <div class="clk-grade">
    ${campoArquivo("decoy", "Decoy (camada sobre o vídeo)", "image/*")}
    ${campoArquivo("intro", "Intro (imagem)", "image/*")}
    ${campoArquivo("tail", "Encerramento (imagem)", "image/*")}
  </div>
  <div class="clk-chaves">
    <label class="clk-chave"><input type="checkbox" data-clk-opt-check="visual.keepFraming" ${o.keepFraming ? "checked" : ""}><span>Manter o enquadramento</span></label>
    <label class="clk-chave"><input type="checkbox" data-clk-opt-check="visual.hflip" ${o.hflip ? "checked" : ""}><span>Espelhar o vídeo</span></label>
    <label class="clk-chave"><input type="checkbox" data-clk-opt-check="visual.randomize" ${o.randomize ? "checked" : ""}><span>Ruído aleatório quadro a quadro</span></label>
    <label class="clk-chave"><input type="checkbox" data-clk-opt-check="visual.extendBlackNoise" ${o.extendBlackNoise ? "checked" : ""}><span>Estender com preto + ruído</span></label>
    <label class="clk-chave"><input type="checkbox" data-clk-opt-check="visual.audioCloak" ${o.audioCloak ? "checked" : ""}><span>Camuflar o áudio também</span></label>
  </div>
  ${htmlAudioOpcoes("visual")}
  ${campoScript("visual", "White Script <em>a voz que entra no áudio</em>")}`;
}

function htmlAjustes() {
  const kind = kindDoJob();
  const conteudo = kind === "imagem" ? htmlAjustesImagem() : kind === "audio" ? htmlAjustesAudio() : htmlAjustesVideo();
  return `<details class="clk-avancado"><summary>Ajustes (opcional — já vem pronto)</summary>${conteudo}</details>`;
}

function htmlEnviar() {
  const custo = custoAtual();
  const nome = ST.tipo === "video" && ST.modoVideo !== "video" ? "Proteger vídeo" : "Proteger mídia";
  return `<div class="clk-enviar">
    <span class="clk-custo"><b>${String(custo).replace(".", ",")}</b> crédito${custo === 1 ? "" : "s"}</span>
    <button class="btn prim clk-botao" type="submit" data-clk-enviar ${ST.enviando ? "disabled" : ""}>${ST.enviando ? "Enviando…" : nome}</button>
  </div>`;
}

function htmlJob(job, destaque = false) {
  const progresso = Math.max(0, Math.min(100, job.progresso || 0));
  const pronto = job.status === "concluido";
  const falhou = job.status === "erro";
  return `<article class="clk-job ${destaque ? "clk-job-atual" : ""} ${falhou ? "falhou" : ""}">
    <header><b>${rotuloKind(job.kind)}</b><span>${dataCurta(job.criadoEm)} · ${job.custo} crédito${job.custo === 1 ? "" : "s"}</span></header>
    <div class="clk-progresso" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progresso}"><i style="width:${progresso}%"></i></div>
    <p class="clk-estado">${falhou ? esc(job.mensagem || "Não foi possível processar.") : pronto ? "Pronto para baixar." : rotuloStatus(job.status) + " · " + progresso + "%"}</p>
    <div class="clk-job-acoes">
      ${pronto ? `<a class="btn prim" href="/api/cloacker/download/${job.id}" download>Baixar ${job.saida?.nome?.split(".").pop()?.toUpperCase() || ""}</a>` : ""}
      ${!destaque ? `<button class="btn" type="button" data-clk-reusar="${job.id}">Ver</button>` : ""}
      ${job.status !== "processando" && job.status !== "na_fila" ? `<button class="clk-apagar" type="button" data-clk-apagar="${job.id}" title="Apagar job">Apagar</button>` : ""}
    </div>
  </article>`;
}

function htmlPortatil() {
  const p = ST.portatil;
  return `<div class="clk-painel">
    <div class="clk-form clk-portatil">
      <div class="clk-marca"><span class="clk-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 3 4 6v6c0 4.5 3.3 8.2 8 9 4.7-.8 8-4.5 8-9V6z"/><path d="M9 12l2 2 4-4"/></svg></span>
        <div><h2>O Cloacker roda no seu computador</h2><p>Baixe uma vez e use quantas vezes quiser, sem conta e sem internet.</p></div></div>
      <ul class="clk-motivos">${(p.motivos || []).map((m) => `<li>${esc(m)}</li>`).join("")}</ul>
      <a class="btn prim clk-baixar-app" href="${esc(p.download)}" download>Baixar o Cloacker (${esc(String(p.tamanhoMb || "").replace(".", ","))} MB)</a>
      <p class="clk-nota">${esc(p.tamanho || "")}. Empacotado com FFmpeg e Node próprios — nada para instalar.</p>
      <h3>Como abrir</h3>
      <ol class="clk-passos">${(p.passos || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
    </div>
    <aside class="clk-lado">
      <h2>Por que no seu PC</h2>
      <p class="clk-nota">Processar vídeo exige tempo de máquina e espaço em disco. No servidor do site isso estouraria o limite por requisição e o seu arquivo subiria para a nuvem — aqui ele fica só com você.</p>
      <h2>O que ele faz</h2>
      <ul class="clk-motivos">
        <li>Imagem: zoom, canais deslocados e White Script em mosaico.</li>
        <li>Áudio: antifase + voz do White Script.</li>
        <li>Vídeo visual: zoom, ruído, decoy, intro, encerramento e áudio camuflado.</li>
      </ul>
    </aside>
  </div>`;
}

function corpo() {
  if (ST.carregando && !ST.carregado) return `<div class="clk-carregando">Carregando o Cloacker…</div>`;
  if (ST.erro) return `<div class="clk-erro"><b>Não foi possível abrir o Cloacker.</b><p>${esc(ST.erro)}</p><button class="btn" type="button" data-clk-recarregar>Tentar de novo</button></div>`;
  if (ST.portatil) return htmlPortatil();
  const ativo = ST.jobAtual ? ST.jobs.find((j) => j.id === ST.jobAtual) : null;
  const form = `${campoTipo()}
    ${ST.arquivo ? `${htmlSaidaNivel(ST.tipo)}${htmlAjustes()}${htmlEnviar()}` : `<p class="clk-dica">Imagem sai com o texto de isca e as cores deslocadas. Áudio e vídeo saem com antifase e White Script. Escolha só o nível e pronto.</p>`}`;
  return `<div class="clk-painel">
      <form class="clk-form" data-clk-form novalidate>${form}</form>
      <aside class="clk-lado">
        ${ST.aviso ? `<div class="clk-aviso">${esc(ST.aviso)}</div>` : ""}
        ${ativo ? `<h2>Seu job</h2>${htmlJob(ativo, true)}` : `<div class="clk-vazio"><b>Nada na fila.</b><p>Jogue o arquivo e toque em proteger. Ele aparece aqui para baixar.</p></div>`}
        <h2>Últimos jobs</h2>
        <div class="clk-historico">${ST.jobs.filter((j) => !ativo || j.id !== ativo.id).length ? ST.jobs.filter((j) => !ativo || j.id !== ativo.id).slice(0, 8).map((j) => htmlJob(j)).join("") : `<p class="clk-sem">Seus jobs aparecem aqui por 24 horas.</p>`}</div>
      </aside>
    </div>`;
}

function pintar(raiz) {
  const corpoEl = raiz.querySelector("#clkCorpo");
  if (corpoEl) corpoEl.innerHTML = corpo();
  const saldoEl = raiz.querySelector("#clkSaldo");
  if (saldoEl) {
    const saldo = ST.saldo == null ? "—" : Number(ST.saldo).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
    saldoEl.innerHTML = `<small>saldo</small><b>${saldo}</b><span>créditos</span>`;
  }
}

async function carregar(raiz) {
  if (ST.carregando) return;
  ST.carregando = true;
  ST.erro = "";
  pintar(raiz);
  try {
    const d = await api("cloacker/painel");
    ST.carregado = true;
    if (d.modo === "portatil") {
      ST.portatil = d;
      return;
    }
    ST.saldo = d.saldo;
    ST.jobs = d.jobs || [];
    ST.categorias = d.categorias || [];
    ST.presets = d.presets || ST.presets;
    ST.limiteMb = d.limiteMb || 200;
  } catch (e) {
    ST.erro = e.message;
  } finally {
    ST.carregando = false;
    pintar(raiz);
  }
}

async function atualizarJob(raiz, id) {
  try {
    const anterior = ST.jobs.find((j) => j.id === id)?.status;
    const d = await api(`cloacker/jobs/${id}`);
    const i = ST.jobs.findIndex((j) => j.id === id);
    if (i >= 0) ST.jobs[i] = d; else ST.jobs.unshift(d);
    if (["concluido", "erro"].includes(d.status) && anterior !== d.status) {
      if (ST.timer) { clearInterval(ST.timer); ST.timer = null; }
      if (d.status === "erro") ST.saldo = Number((Number(ST.saldo || 0) + Number(d.custo || 0)).toFixed(2));
      ST.aviso = d.status === "erro" ? d.mensagem : "";
    }
    pintar(raiz);
  } catch (e) {
    if (ST.timer) { clearInterval(ST.timer); ST.timer = null; }
    ST.aviso = e.message;
    pintar(raiz);
  }
}

function acompanhar(raiz, id) {
  if (ST.timer) clearInterval(ST.timer);
  ST.timer = setInterval(() => {
    if (!document.body.contains(raiz)) { clearInterval(ST.timer); ST.timer = null; return; }
    atualizarJob(raiz, id);
  }, 1400);
}

async function enviarArquivo(file) {
  if (file.size > ST.limiteMb * 1024 * 1024) throw Error(`Arquivo acima de ${ST.limiteMb} MB.`);
  return api(`cloacker/arquivo?nome=${encodeURIComponent(file.name)}`, { metodo: "POST", bruto: file, tipo: file.type || "application/octet-stream" });
}

async function enviarJob(raiz) {
  if (ST.enviando) return;
  if (!ST.arquivo) throw Error("Escolha o arquivo primeiro.");
  ST.enviando = true;
  ST.aviso = "";
  pintar(raiz);
  try {
    const kind = kindDoJob();
    const dados = { kind, opcoes: opcoesDoJob() };
    dados.arquivo = (await enviarArquivo(ST.arquivo)).id;
    const extras = kind === "imagem" ? ["capa"] : kind === "visual" ? ["decoy", "intro", "tail"] : [];
    for (const chave of extras) {
      if (ST.extras[chave]) dados[chave] = (await enviarArquivo(ST.extras[chave])).id;
    }
    const job = await api("cloacker/jobs", { metodo: "POST", corpo: dados });
    ST.saldo = Math.max(0, Number(ST.saldo || 0) - Number(job.custo || 0));
    ST.jobs.unshift(job);
    ST.jobAtual = job.id;
    ST.arquivo = null;
    ST.tipo = "";
    for (const chave of extras) ST.extras[chave] = null;
    acompanhar(raiz, job.id);
  } catch (e) {
    ST.aviso = e.message;
  } finally {
    ST.enviando = false;
    pintar(raiz);
  }
}

function receberArquivo(raiz, file) {
  if (!file) return;
  const tipo = kindDoArquivo(file);
  ST.aviso = "";
  if (!tipo) {
    ST.arquivo = null;
    ST.tipo = "";
    ST.aviso = "Formato não aceito. Use imagem (JPG, PNG), áudio (MP3, WAV) ou vídeo (MP4, MOV).";
    pintar(raiz);
    return;
  }
  if (file.size > ST.limiteMb * 1024 * 1024) {
    ST.aviso = `Arquivo acima de ${ST.limiteMb} MB.`;
    pintar(raiz);
    return;
  }
  ST.arquivo = file;
  ST.tipo = tipo;
  pintar(raiz);
}

function ligar(raiz) {
  raiz.addEventListener("click", async (ev) => {
    const alvo = ev.target.closest("button,a");
    if (!alvo) return;
    if (alvo.dataset.clkNivel) {
      ev.preventDefault();
      aplicarNivel(alvo.dataset.clkNivel);
      pintar(raiz);
      return;
    }
    if (alvo.dataset.clkRecarregar) { ST.carregado = false; carregar(raiz); return; }
    if (alvo.dataset.clkApagar) {
      ev.preventDefault();
      try {
        await api(`cloacker/jobs/${alvo.dataset.clkApagar}`, { metodo: "DELETE" });
        ST.jobs = ST.jobs.filter((j) => j.id !== alvo.dataset.clkApagar);
        if (ST.jobAtual === alvo.dataset.clkApagar) ST.jobAtual = null;
        pintar(raiz);
      } catch (e) { ST.aviso = e.message; pintar(raiz); }
      return;
    }
    if (alvo.dataset.clkReusar) {
      ST.jobAtual = alvo.dataset.clkReusar;
      pintar(raiz);
    }
  });

  raiz.addEventListener("change", (ev) => {
    const alvo = ev.target;
    if (alvo.matches("[data-clk-file]")) {
      const chave = alvo.dataset.clkFile;
      const file = alvo.files?.[0] || null;
      if (chave === "unico") receberArquivo(raiz, file);
      else { ST.extras[chave] = file; pintar(raiz); }
      return;
    }
    if (alvo.matches("[data-clk-modo]")) {
      ST.modoVideo = alvo.value;
      ST.opcoes.visual.audioCloak = alvo.value === "visualAudio";
      pintar(raiz);
      return;
    }
    if (alvo.matches("[data-clk-opt-check]")) {
      const [kind, campo] = alvo.dataset.clkOptCheck.split(".");
      ST.opcoes[kind][campo] = alvo.checked;
      pintar(raiz);
      return;
    }
    if (alvo.matches("[data-clk-opt]")) {
      const [kind, campo] = alvo.dataset.clkOpt.split(".");
      ST.opcoes[kind][campo] = alvo.value;
      if (campo === "categoria") ST.opcoes[kind].script = "";
      pintar(raiz);
    }
  });

  raiz.addEventListener("input", (ev) => {
    const alvo = ev.target;
    if (alvo.matches("[data-clk-opt-range]")) {
      const [kind, campo] = alvo.dataset.clkOptRange.split(".");
      ST.opcoes[kind][campo] = Number(alvo.value);
      if (["strength", "zoom", "rgbShift", "jitter", "decoyOpacity", "introDuration", "tailDuration"].includes(campo)) ST.nivel = "custom";
      const chave = campo === "decoyOpacity" ? "decoy" : campo === "rgbShift" ? "rgb" : campo === "strength" ? "forca" : campo;
      const saida = raiz.querySelector(`[data-clk-saida="${chave}"]`);
      if (saida) saida.textContent = campo === "decoyOpacity" ? Math.round(Number(alvo.value) * 100) + "%" : campo === "rgbShift" ? alvo.value + " px" : campo === "zoom" ? Number(alvo.value).toFixed(3) : alvo.value;
    }
    if (alvo.matches("[data-clk-opt-num]")) {
      const [kind, campo] = alvo.dataset.clkOptNum.split(".");
      ST.opcoes[kind][campo] = Number(alvo.value);
    }
    if (alvo.matches("[data-clk-opt]") && alvo.tagName === "TEXTAREA") {
      const [kind, campo] = alvo.dataset.clkOpt.split(".");
      ST.opcoes[kind][campo] = alvo.value;
    }
  });

  raiz.addEventListener("submit", async (ev) => {
    if (!ev.target.matches("[data-clk-form]")) return;
    ev.preventDefault();
    try { await enviarJob(raiz); } catch (e) { ST.aviso = e.message; pintar(raiz); }
  });

  // arrastar e soltar (desktop)
  raiz.addEventListener("dragover", (ev) => {
    if (!ev.target.closest("[data-clk-drop]")) return;
    ev.preventDefault();
    ev.target.closest("[data-clk-drop]").classList.add("sobre");
  });
  raiz.addEventListener("dragleave", (ev) => {
    const zona = ev.target.closest("[data-clk-drop]");
    if (zona) zona.classList.remove("sobre");
  });
  raiz.addEventListener("drop", (ev) => {
    const zona = ev.target.closest("[data-clk-drop]");
    if (!zona) return;
    ev.preventDefault();
    zona.classList.remove("sobre");
    receberArquivo(raiz, ev.dataTransfer?.files?.[0] || null);
  });
}

export function montarCloacker(tela) {
  const raiz = tela?.querySelector?.("#clkRaiz") || document.getElementById("clkRaiz");
  if (!raiz) return;
  if (raiz.dataset.clkMontado !== "1") {
    raiz.dataset.clkMontado = "1";
    ligar(raiz);
  }
  if (!ST.carregado && !ST.carregando) carregar(raiz);
  else pintar(raiz);
  if (ST.jobAtual) {
    const atual = ST.jobs.find((j) => j.id === ST.jobAtual);
    if (atual && ["na_fila", "processando"].includes(atual.status)) acompanhar(raiz, ST.jobAtual);
  }
}
