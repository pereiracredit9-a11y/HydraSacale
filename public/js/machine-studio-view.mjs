// Machine Studio — tela de workflows de vídeo IA (fal.ai).
// Recria os fluxos da NEIA: Motion Clone, Motion Transfer, Upscale.
// Padrão do projeto: vMachine(S,esc) devolve HTML; instalarMachine(...) liga os eventos (delegados).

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

export async function carregarMachine(S, api, render) {
  const u = st(S);
  if (u.carregando) return;
  u.carregando = true; u.erro = "";
  try { const d = await api("machine-studio/config"); if (st(S) === u) u.cfg = d; }
  catch (e) { if (st(S) === u) u.erro = e.message; }
  finally { u.carregando = false; if (S.aba === "machine") render(); }
}

function estiloMachine() {
  return `<style id="machineCss">
  #machine .ms-grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));margin-top:14px}
  #machine .ms-card{background:var(--cartao,#161a24);border:1px solid var(--borda,#263042);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:12px}
  #machine .ms-ico{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:color-mix(in srgb,var(--marca,#e11d48) 18%,transparent);color:var(--marca,#e11d48)}
  #machine .ms-ico svg{width:22px;height:22px}
  #machine .ms-card h3{margin:0;font-size:1.05rem}
  #machine .ms-card .ms-desc{color:var(--suave,#94a3b8);font-size:.85rem;line-height:1.35;margin:0}
  #machine .ms-drop{display:flex;align-items:center;gap:10px;border:1px dashed var(--borda,#334155);border-radius:12px;padding:10px 12px;cursor:pointer;font-size:.85rem}
  #machine .ms-drop input{display:none}
  #machine .ms-drop.tem{border-style:solid;border-color:var(--marca,#e11d48)}
  #machine .ms-drop .ms-mini{width:38px;height:38px;border-radius:8px;object-fit:cover;background:#0b0e14;flex:0 0 auto}
  #machine .ms-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  #machine select.ms-res,#machine .ms-cfg input{background:#0b0e14;border:1px solid var(--borda,#334155);border-radius:10px;color:inherit;padding:8px 10px;font:inherit}
  #machine .ms-cfg input{width:100%}
  #machine .ms-saida{border-radius:12px;overflow:hidden;background:#0b0e14;border:1px solid var(--borda,#263042)}
  #machine .ms-saida video{width:100%;display:block}
  #machine .ms-status{font-size:.82rem;color:var(--suave,#94a3b8);display:flex;align-items:center;gap:8px;min-height:18px}
  #machine .ms-dot{width:8px;height:8px;border-radius:50%;background:var(--marca,#e11d48);animation:msPulse 1s infinite}
  @keyframes msPulse{0%,100%{opacity:.35}50%{opacity:1}}
  #machine .ms-config{background:var(--cartao,#161a24);border:1px solid var(--borda,#263042);border-radius:16px;padding:18px;margin-top:18px}
  #machine .ms-config h3{margin:0 0 4px}
  #machine .ms-config label{display:block;font-size:.8rem;color:var(--suave,#94a3b8);margin:12px 0 4px}
  #machine .ms-badge{font-size:.72rem;padding:3px 9px;border-radius:999px;border:1px solid currentColor}
  #machine .ms-ok{color:#22c55e}#machine .ms-no{color:#f59e0b}
  #machine .ms-passo{background:#0b0e14;border:1px solid var(--borda,#263042);border-radius:12px;padding:14px 16px;margin-top:14px;font-size:.86rem;line-height:1.5}
  #machine .ms-passo code{background:#161a24;padding:1px 6px;border-radius:6px}
  </style>`;
}

export function vMachine(S, esc) {
  const u = st(S);
  if (u.carregando && !u.cfg) return `<header class="topo"><h1>Machine Studio</h1></header><p class="ms-status"><span class="ms-dot"></span>Carregando…</p>`;
  if (u.erro && !u.cfg) return `<header class="topo"><h1>Machine Studio</h1></header><p class="aviso ruim">${esc(u.erro)}</p><button class="botao" data-ms="recarregar">Tentar de novo</button>`;

  const cfg = u.cfg || { configurado: false, workflows: {}, modelos: {} };
  const configurado = cfg.configurado;
  const cards = WF_ORDEM.map((id) => {
    const w = cfg.workflows?.[id]; if (!w) return "";
    const job = u.jobs[id] || {};
    const arq = u.arquivos[id] || {};
    const rodando = job.status && job.status !== "COMPLETED" && job.status !== "ERRO";
    const dropImg = w.precisa.includes("imagem") ? `
      <label class="ms-drop ${arq.imagem ? "tem" : ""}" data-ms-drop="${id}:imagem">
        ${arq.imagemPreview ? `<img class="ms-mini" src="${arq.imagemPreview}" alt="">` : `<span class="ms-ico" style="width:38px;height:38px">${ICONE["motion-clone"]}</span>`}
        <span>${arq.imagem ? esc(arq.nomeImagem || "Imagem pronta") : "Imagem do personagem (foto)"}</span>
        <input type="file" accept="image/png,image/jpeg,image/webp" data-ms-file="${id}:imagem">
      </label>` : "";
    const dropVid = w.precisa.includes("video") ? `
      <label class="ms-drop ${arq.video ? "tem" : ""}" data-ms-drop="${id}:video">
        <span class="ms-ico" style="width:38px;height:38px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="14" height="14" rx="2"/><path d="m17 9 4-2v10l-4-2"/></svg></span>
        <span>${arq.video ? esc(arq.nomeVideo || "Vídeo pronto") : (id === "upscale" ? "Vídeo para aumentar" : "Vídeo de referência (movimento)")}</span>
        <input type="file" accept="video/mp4,video/quicktime,video/webm" data-ms-file="${id}:video">
      </label>` : "";
    const res = w.resolucoes?.length ? `<label class="ms-row" style="font-size:.8rem;color:var(--suave,#94a3b8)">Resolução
      <select class="ms-res" data-ms-res="${id}">${w.resolucoes.map((r) => `<option ${((u.res?.[id] || w.resolucaoPadrao) === r) ? "selected" : ""}>${r}</option>`).join("")}</select></label>` : "";
    const saida = job.video ? `<div class="ms-saida"><video src="${job.video}" controls playsinline></video></div>
      <a class="botao" href="${job.video}" download="${id}.mp4" target="_blank" rel="noopener">Baixar vídeo</a>` : "";
    const statusTxt = job.erro ? `<span class="ms-no">${esc(job.erro)}</span>`
      : rodando ? `<span class="ms-dot"></span>${esc(rotuloStatus(job.status, job.fila))}`
        : job.video ? `<span class="ms-ok">Pronto</span>` : "";
    return `<article class="ms-card" data-ms-card="${id}">
      <div class="ms-row"><span class="ms-ico">${ICONE[id] || ""}</span><h3>${esc(w.nome)}</h3></div>
      <p class="ms-desc">${esc(w.descricao)}</p>
      ${dropImg}${dropVid}${res}
      <div class="ms-row"><button class="botao primario" data-ms="rodar" data-wf="${id}" ${rodando || !configurado ? "disabled" : ""}>${rodando ? "Processando…" : "Gerar"}</button></div>
      <div class="ms-status">${statusTxt}</div>
      ${saida}
    </article>`;
  }).join("");

  const aviso = configurado ? "" : `<p class="aviso ${S.admin ? "" : "ruim"}">${S.admin ? "Configure a chave do fal abaixo para liberar os workflows." : "Os workflows ainda não foram liberados pelo administrador."}</p>`;

  return `
    <header class="topo"><div><h1>Machine Studio</h1><p class="sub">Workflows de vídeo com IA — imagem + vídeo viram um vídeo novo.</p></div>
      <button class="botao" data-ms="recarregar">Atualizar</button></header>
    ${aviso}
    <div class="ms-grid">${cards}</div>
    ${S.admin ? vConfigAdmin(cfg, esc) : ""}`;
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
  return `<section class="ms-config ms-cfg">
    <div class="ms-row" style="justify-content:space-between"><h3>Configuração (admin)</h3>${badge}</div>
    <p class="ms-desc">Só você (admin) vê isto. A chave é guardada cifrada no servidor e nunca aparece pra turma.</p>
    <label>Chave da API do fal</label>
    <input type="password" data-ms-cfg="falkey" placeholder="${cfg.configurado ? "•••••••• (já configurada — digite para trocar)" : "cole a chave do fal aqui"}" autocomplete="off">
    ${linhas}
    <div class="ms-row" style="margin-top:14px"><button class="botao primario" data-ms="salvar-cfg">Salvar configuração</button>
      <a class="botao" href="/docs/machine-studio-setup.md" target="_blank" rel="noopener">Passo a passo</a></div>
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
