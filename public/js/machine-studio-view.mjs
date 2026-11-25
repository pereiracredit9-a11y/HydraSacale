// Machine Studio — tela de workflows de vídeo IA (fal.ai).
// Recria os fluxos da NEIA: Motion Clone, Motion Transfer, Upscale.
// Padrão do projeto: vMachine(S,esc) devolve HTML; instalarMachine(...) liga os eventos (delegados).
// Classes reais do design system usadas aqui: .btn / .btn.prim / .btn.sm, .cartao, .rotulo.
// Tudo que é específico da tela vive em classes .ms-* próprias, definidas em /css/machine-studio.css,
// escopadas no wrapper <div class="ms-pagina"> que esta tela sempre devolve (sem depender de nenhum
// id="machine" — o contêiner real da SPA é #tela[data-aba="machine"], sem id próprio por tela).

const chave = (S) => [S.loginUsuario?.id || "local", S.integracaoId || "local", S.contaId || "local"].join("/");
const st = (S) => {
  if (S.machine?.chave !== chave(S)) S.machine = { chave: chave(S), cfg: null, carregando: false, erro: "", jobs: {}, arquivos: {}, admin: false };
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

export function vMachine(S, esc) {
  const u = st(S);
  if (u.carregando && !u.cfg) return `<div class="ms-pagina">${cabecalho("")}<p class="ms-status"><span class="ms-dot"></span>Carregando…</p></div>`;
  if (u.erro && !u.cfg) return `<div class="ms-pagina">${cabecalho("")}<p class="ms-aviso ruim">${esc(u.erro)}</p><button class="btn sm" data-ms="recarregar">Tentar de novo</button></div>`;

  const cfg = u.cfg || { configurado: false, workflows: {}, modelos: {} };
  const configurado = cfg.configurado;
  const cards = WF_ORDEM.map((id) => {
    const w = cfg.workflows?.[id]; if (!w) return "";
    const job = u.jobs[id] || {};
    const arq = u.arquivos[id] || {};
    const rodando = job.status && job.status !== "COMPLETED" && job.status !== "ERRO";
    const dropImg = w.precisa.includes("imagem") ? `
      <label class="ms-drop ${arq.imagem ? "tem" : ""}" data-ms-drop="${id}:imagem">
        ${arq.imagemPreview ? `<img class="ms-mini" src="${arq.imagemPreview}" alt="">` : `<span class="ms-ico ms-ico-sm">${ICONE["motion-clone"]}</span>`}
        <span>${arq.imagem ? esc(arq.nomeImagem || "Imagem pronta") : "Imagem do personagem (foto)"}</span>
        <input type="file" accept="image/png,image/jpeg,image/webp" data-ms-file="${id}:imagem">
      </label>` : "";
    const dropVid = w.precisa.includes("video") ? `
      <label class="ms-drop ${arq.video ? "tem" : ""}" data-ms-drop="${id}:video">
        <span class="ms-ico ms-ico-sm">${ICONE_VIDEO}</span>
        <span>${arq.video ? esc(arq.nomeVideo || "Vídeo pronto") : (id === "upscale" ? "Vídeo para aumentar" : "Vídeo de referência (movimento)")}</span>
        <input type="file" accept="video/mp4,video/quicktime,video/webm" data-ms-file="${id}:video">
      </label>` : "";
    const res = w.resolucoes?.length ? `<label class="ms-row ms-campo-res">Resolução
      <select class="ms-res" data-ms-res="${id}">${w.resolucoes.map((r) => `<option ${((u.res?.[id] || w.resolucaoPadrao) === r) ? "selected" : ""}>${r}</option>`).join("")}</select></label>` : "";
    const saida = job.video ? `<div class="ms-saida"><video src="${job.video}" controls playsinline></video></div>
      <a class="btn sm" href="${job.video}" download="${id}.mp4" target="_blank" rel="noopener">Baixar vídeo</a>` : "";
    const statusTxt = job.erro ? `<span class="ms-no">${esc(job.erro)}</span>`
      : rodando ? `<span class="ms-dot"></span>${esc(rotuloStatus(job.status, job.fila))}`
        : job.video ? `<span class="ms-ok">Pronto</span>` : "";
    return `<article class="cartao ms-card" data-ms-card="${id}">
      <div class="ms-row"><span class="ms-ico">${ICONE[id] || ""}</span><h3>${esc(w.nome)}</h3></div>
      <p class="ms-desc">${esc(w.descricao)}</p>
      ${dropImg}${dropVid}${res}
      <div class="ms-row"><button class="btn prim" data-ms="rodar" data-wf="${id}" ${rodando || !configurado ? "disabled" : ""}>${rodando ? "Processando…" : configurado ? "Gerar" : "Gerar (em breve)"}</button></div>
      <div class="ms-status">${statusTxt}</div>
      ${saida}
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
      render();
    } catch (err) { aviso(err.message, true); }
  });
  document.addEventListener("change", (e) => { const s = e.target.closest?.("[data-ms-res]"); if (!s) return; const u = get(); (u.res ||= {})[s.dataset.msRes] = s.value; });

  document.addEventListener("click", async (e) => {
    const b = e.target.closest?.("[data-ms]"); if (!b) return;
    const u = get(), acao = b.dataset.ms;
    if (acao === "recarregar") return carregarMachine(S, api, render);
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
