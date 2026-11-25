// Machine Studio — tela de workflows de vídeo IA (fal.ai).
// Recria os fluxos da NEIA: Motion Clone, Motion Transfer, Upscale.
// Padrão do projeto: vMachine(S,esc) devolve HTML; instalarMachine(...) liga os eventos (delegados).
// Classes reais do design system usadas aqui: .btn / .btn.prim / .btn.sm, .cartao, .rotulo.
// Tudo que é específico da tela vive em classes .ms-* próprias, definidas em /css/machine-studio.css,
// escopadas no wrapper <div class="ms-pagina"> que esta tela sempre devolve (sem depender de nenhum
// id="machine" — o contêiner real da SPA é #tela[data-aba="machine"], sem id próprio por tela).

const chave = (S) => [S.loginUsuario?.id || "local", S.integracaoId || "local", S.contaId || "local"].join("/");
const st = (S) => {
  if (S.machine?.chave !== chave(S)) S.machine = { chave: chave(S), cfg: null, carregando: false, erro: "", jobs: {}, arquivos: {}, admin: false, aberto: null, zoom: 1 };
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

// ---- Tela em nós (nosso desenho): entradas → processamento → resultado, ligados por linhas ----
// Posições fixas no "palco" de 920 × 520. Abaixo de 900 px de largura os nós empilham e as linhas somem (ver CSS).
const PALCO = { w: 920, h: 520 };
function layoutNos(entradas) {
  const col = 250, altIn = entradas.length === 1 ? 300 : 232;
  const ins = entradas.map((campo, k) => ({ campo, x: 10, y: entradas.length === 1 ? 110 : 18 + k * (altIn + 18), w: col, h: altIn }));
  const proc = { x: 340, y: 130, w: 250, h: 260 }, res = { x: 660, y: 60, w: 250, h: 400 };
  const ligacoes = [
    ...ins.map((n) => ({ de: [n.x + n.w, n.y + n.h / 2], para: [proc.x, proc.y + proc.h / 2] })),
    { de: [proc.x + proc.w, proc.y + proc.h / 2], para: [res.x, res.y + res.h / 2] },
  ];
  return { ins, proc, res, ligacoes };
}
const curva = ({ de, para }) => { const dx = Math.max(40, (para[0] - de[0]) / 2); return `M${de[0]} ${de[1]} C${de[0] + dx} ${de[1]} ${para[0] - dx} ${para[1]} ${para[0]} ${para[1]}`; };

// miniatura da galeria: o mesmo desenho, bem pequeno
function miniGrafo(w) {
  const entradas = w.precisa.map((x) => x === "imagem" ? "imagem" : "video"), L = layoutNos(entradas), esc1 = (n) => `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="14"/>`;
  return `<svg class="ms-mini-grafo" viewBox="0 0 ${PALCO.w} ${PALCO.h}" aria-hidden="true" focusable="false">${L.ligacoes.map((l) => `<path d="${curva(l)}"/>`).join("")}${L.ins.map(esc1).join("")}${esc1(L.proc)}${esc1(L.res)}</svg>`;
}

function noEntrada(id, campo, n, arq, esc) {
  const ehImg = campo === "imagem", tem = !!arq[campo];
  const titulo = ehImg ? "Imagem do personagem" : (id === "upscale" ? "Vídeo para aumentar" : "Vídeo de referência (movimento)");
  const previa = ehImg ? (arq.imagemPreview ? `<img class="ms-no-midia" src="${arq.imagemPreview}" alt="">` : "")
    : (arq.videoUrl ? `<video class="ms-no-midia" src="${arq.videoUrl}" controls muted playsinline></video>` : "");
  return `<div class="ms-no ms-no-in" style="left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px">
    <div class="ms-no-topo"><span class="ms-no-tipo">${ehImg ? "IMAGEM" : "VÍDEO"}</span><b>${esc(titulo)}</b></div>
    <div class="ms-no-corpo">${previa || `<span class="ms-no-vazio">${ehImg ? "Sem imagem ainda" : "Sem vídeo ainda"}</span>`}</div>
    <label class="ms-drop ${tem ? "tem" : ""}" data-ms-drop="${id}:${campo}">
      <span class="ms-ico ms-ico-sm">${ehImg ? ICONE["motion-clone"] : ICONE_VIDEO}</span>
      <span>${tem ? esc((ehImg ? arq.nomeImagem : arq.nomeVideo) || "Arquivo pronto") : "Escolher arquivo"}</span>
      <input type="file" accept="${ehImg ? "image/png,image/jpeg,image/webp" : "video/mp4,video/quicktime,video/webm"}" data-ms-file="${id}:${campo}">
    </label>
  </div>`;
}

function vCanvas(S, u, cfg, id, esc) {
  const w = cfg.workflows[id], job = u.jobs[id] || {}, arq = u.arquivos[id] || {}, configurado = cfg.configurado;
  const rodando = job.status && job.status !== "COMPLETED" && job.status !== "ERRO";
  const entradas = w.precisa.map((x) => x === "imagem" ? "imagem" : "video"), L = layoutNos(entradas), z = u.zoom || 1;
  const faltando = (w.precisa.includes("imagem") && !arq.imagem) ? "Envie a imagem do personagem" : (w.precisa.includes("video") && !arq.video) ? "Envie o vídeo" : "";
  const res = w.resolucoes?.length ? `<label class="ms-campo-res">Resolução
      <select class="ms-res" data-ms-res="${id}">${w.resolucoes.map((r) => `<option ${((u.res?.[id] || w.resolucaoPadrao) === r) ? "selected" : ""}>${r}</option>`).join("")}</select></label>` : "";
  const statusTxt = job.erro ? `<span class="ms-no-erro">${esc(job.erro)}</span>`
    : rodando ? `<span class="ms-dot"></span>${esc(rotuloStatus(job.status, job.fila))}`
      : job.video ? `<span class="ms-ok">Pronto</span>` : (faltando ? esc(faltando) : "Tudo pronto para gerar");
  const botao = `<button class="btn prim ms-gerar" data-ms="rodar" data-wf="${id}" ${rodando || !configurado ? "disabled" : ""}>${rodando ? "Processando…" : configurado ? "Gerar" : "Gerar (em breve)"}</button>`;
  const saida = job.video
    ? `<video class="ms-no-midia" src="${job.video}" controls playsinline></video>`
    : `<span class="ms-no-vazio">${rodando ? "Gerando…" : "O resultado aparece aqui"}</span>`;
  return `<div class="ms-pagina ms-pagina-canvas">
    <header class="ms-barra">
      <button class="btn sm" data-ms="voltar">← Workflows</button>
      <div class="ms-barra-tit"><span class="ms-ico ms-ico-sm">${ICONE[id] || ""}</span><div><h1>${esc(w.nome)}</h1><small>${esc(w.descricao)}</small></div></div>
      <div class="ms-zoom" role="group" aria-label="Zoom da tela">
        <button class="btn sm" data-ms="zoom" data-d="-1" aria-label="Diminuir">−</button><span>${Math.round(z * 100)}%</span><button class="btn sm" data-ms="zoom" data-d="1" aria-label="Aumentar">+</button><button class="btn sm" data-ms="zoom" data-d="0" aria-label="Ajustar">Ajustar</button>
      </div>
    </header>
    ${configurado ? "" : `<p class="ms-aviso">${S.ehAdmin ? "Configure a chave do fal abaixo para liberar a geração." : "Você já pode montar tudo e conferir. O botão Gerar será liberado assim que o Machine Studio for configurado."}</p>`}
    <section class="ms-viewport" style="height:${Math.round(PALCO.h * z)}px">
      <div class="ms-palco" style="width:${PALCO.w}px;height:${PALCO.h}px;transform:scale(${z})">
        <svg class="ms-linhas" viewBox="0 0 ${PALCO.w} ${PALCO.h}" width="${PALCO.w}" height="${PALCO.h}" aria-hidden="true" focusable="false">${L.ligacoes.map((l) => `<path class="${rodando ? "ativa" : ""}" d="${curva(l)}"/>`).join("")}</svg>
        ${L.ins.map((n) => noEntrada(id, n.campo, n, arq, esc)).join("")}
        <div class="ms-no ms-no-proc" style="left:${L.proc.x}px;top:${L.proc.y}px;width:${L.proc.w}px;height:${L.proc.h}px">
          <div class="ms-no-topo"><span class="ms-no-tipo">PROCESSAR</span><b>${esc(w.nome)}</b></div>
          <div class="ms-no-corpo ms-no-config">${res}<p class="ms-no-dica">${w.precisa.length > 1 ? "Liga a imagem ao movimento do vídeo." : "Aumenta a resolução e a nitidez."}</p></div>
          <div class="ms-no-rodape">${botao}<div class="ms-status">${statusTxt}</div></div>
        </div>
        <div class="ms-no ms-no-out" style="left:${L.res.x}px;top:${L.res.y}px;width:${L.res.w}px;height:${L.res.h}px">
          <div class="ms-no-topo"><span class="ms-no-tipo">RESULTADO</span><b>Vídeo gerado</b></div>
          <div class="ms-no-corpo">${saida}</div>
          ${job.video ? `<a class="btn sm ms-baixar" href="${job.video}" download="${id}.mp4" target="_blank" rel="noopener">Baixar vídeo</a>` : ""}
        </div>
      </div>
    </section>
    ${S.ehAdmin ? vConfigAdmin(cfg, esc) : ""}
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

  // Seleção de arquivos (imagem/vídeo) → data URI
  document.addEventListener("change", async (e) => {
    const inp = e.target.closest?.("[data-ms-file]"); if (!inp) return;
    const u = get(), [id, campo] = inp.dataset.msFile.split(":"), file = inp.files?.[0]; if (!file) return;
    const limite = campo === "imagem" ? 12 : 90;
    if (file.size > limite * 1024 ** 2) { aviso(`${campo === "imagem" ? "A imagem" : "O vídeo"} precisa ter até ${limite} MB.`, true); inp.value = ""; return; }
    u.arquivos[id] ||= {};
    try {
      const data = await lerArquivo(file);
      u.arquivos[id][campo] = data;
      u.arquivos[id][campo === "imagem" ? "nomeImagem" : "nomeVideo"] = file.name;
      if (campo === "imagem") u.arquivos[id].imagemPreview = data;
      else { if (u.arquivos[id].videoUrl) URL.revokeObjectURL(u.arquivos[id].videoUrl); u.arquivos[id].videoUrl = URL.createObjectURL(file); } // prévia leve (blob), sem repetir o vídeo inteiro no HTML
      render();
    } catch (err) { aviso(err.message, true); }
  });
  document.addEventListener("change", (e) => { const s = e.target.closest?.("[data-ms-res]"); if (!s) return; const u = get(); (u.res ||= {})[s.dataset.msRes] = s.value; });

  document.addEventListener("click", async (e) => {
    const b = e.target.closest?.("[data-ms]"); if (!b) return;
    const u = get(), acao = b.dataset.ms;
    if (acao === "recarregar") return carregarMachine(S, api, render);
    if (acao === "abrir") { u.aberto = b.dataset.wf; u.zoom = 1; render(); window.scrollTo?.({ top: 0 }); return; }
    if (acao === "voltar") { u.aberto = null; render(); return; }
    if (acao === "zoom") { const d = Number(b.dataset.d); u.zoom = d === 0 ? 1 : Math.min(1.4, Math.max(0.5, Math.round(((u.zoom || 1) + d * 0.1) * 10) / 10)); render(); return; }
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
