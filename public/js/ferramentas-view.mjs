import {mascote} from "./mascote.mjs?v=4.191.1";
// Ferramentas: biblioteca de prompts de imagem. Cada cartão traz a foto de referência,
// o prompt completo e o botão de copiar; as categorias filtram o catálogo inteiro.
// O catálogo vive em /biblioteca-prompts.json e as capas no bucket público
// biblioteca-prompts do Supabase (arquivo <id>.webp, 640x800).
export const BASE_FOTOS = "https://eanjhddndyumninadcbt.supabase.co/storage/v1/object/public/biblioteca-prompts/";
export const POR_PAGINA = 24;
export const fotoDoPrompt = (id) => `${BASE_FOTOS}${encodeURIComponent(id)}.webp`;

const ETAPAS = [
  ["Escolha o prompt", "Filtre pela categoria ou busque por palavra e abra o cartão da foto que você quer entregar."],
  ["Copie o prompt", "Toque em Copiar prompt. O texto inteiro vai para a área de transferência, pronto para colar no seu modelo."],
  ["Anexe a referência", "Quando o prompt pedir REFERENCE IMAGE, anexe uma foto de rosto ou de produto nítida e bem iluminada."],
];

// Capa que não carrega não vira quadrado quebrado: o bonequinho do Estúdio entra no lugar.
if (typeof document !== "undefined")
  document.addEventListener(
    "error",
    (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || !img.classList.contains("ft-foto")) return;
      img.closest(".ft-capa")?.classList.add("ft-sem-foto");
      img.remove();
    },
    true
  );

// Filtro usado pela tela e pelos testes: categoria (ou "todas") + busca sem caixa.
export function filtrarPrompts(itens, cat, busca) {
  const q = String(busca || "").trim().toLowerCase();
  return (itens || []).filter((p) => {
    if (cat && cat !== "todas" && p.cat !== cat) return false;
    if (!q) return true;
    return String(p.texto || "").toLowerCase().includes(q) || String(p.cat || "").toLowerCase().includes(q);
  });
}

function iconeCopiar() {
  return '<span class="ft-copiar-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6.5A2.5 2.5 0 0 0 4 5.5v6A2.5 2.5 0 0 0 6.5 14"/></svg></span>';
}

function cartao(p, esc, etiqueta) {
  return `<article class="ft-card" data-prompt="${esc(p.texto)}" data-id="${esc(p.id)}">
    <div class="ft-capa">
      ${mascote("acervo", 84, "ft-capa-bot")}
      <img class="ft-foto" src="${fotoDoPrompt(p.id)}" alt="Prévia do prompt ${esc(etiqueta)}" loading="lazy" decoding="async" width="640" height="800">
      <span class="ft-selo-cat">${esc(etiqueta)}</span>
    </div>
    <div class="ft-corpo">
      <span class="ft-cat">${esc(etiqueta)}</span>
      <pre class="ft-texto">${esc(p.texto)}</pre>
      <button type="button" class="btn prim ft-copiar" data-acao="copiarPrompt">${iconeCopiar()}Copiar prompt</button>
    </div>
  </article>`;
}

function topo(total, qtdCats, esc) {
  const selos = [
    total ? `${total} prompts` : "551 prompts",
    qtdCats ? `${qtdCats} categorias` : "2 categorias",
    "Gemini · ChatGPT · Nano Banana · Flux",
  ];
  return `<header class="ft-topo">
    <div class="ft-topo-txt">
      <span class="ft-eyebrow">FERRAMENTAS / BIBLIOTECA DE PROMPTS</span>
      <h1>Prompt bom é <em>atalho</em>.</h1>
      <p>Cada cartão traz a foto de referência, o prompt completo e o botão de copiar. Escolha a categoria, copie e cole no seu modelo de imagem — luz, lente, pose e composição já vêm escritos.</p>
      <div class="ft-acoes">${selos.map((s) => `<span class="ft-selo">${s}</span>`).join("")}</div>
    </div>
    <div class="ft-cena" aria-hidden="true">${mascote("ideia", 100, "ft-bot-grande")}${mascote("acervo", 64, "ft-bot-par")}<span class="ft-fala">Copie, cole, gere.</span></div>
  </header>

  <section class="ft-como" aria-label="Como usar um prompt">
    ${ETAPAS.map(([t, d], i) => `<div class="ft-passo"><span class="ft-passo-n">0${i + 1}</span><div><b>${t}</b><p>${esc(d)}</p></div></div>`).join("")}
  </section>`;
}

const ETAPAS_WF = [
  ["Escolha o workflow", "Cada cartão é um fluxo do ComfyUI/RunningHub pronto: veja os nós e o tamanho antes de baixar."],
  ["Copie ou baixe", "Copie o JSON para a área de transferência ou baixe o arquivo. O conteúdo vai inteiro, sem alterações."],
  ["Importe e rode", "Abra no ComfyUI ou importe no RunningHub, conecte os modelos e os custom nodes citados nas notas do fluxo."],
];

const SUBABAS = [
  ["prompts", "Prompt de IA +18"],
  ["workflows", "Workflows"],
];

function abasFerramentas(atual, nPrompts, nWf, esc) {
  return `<nav class="ft-subabas" aria-label="Seções de Ferramentas"><button type="button" class="ft-voltar" data-acao="ftAba" data-ft-aba="inicio" title="Voltar às opções" aria-label="Voltar às opções">←</button>${SUBABAS.map(([id, nome]) => {
    const n = id === "prompts" ? nPrompts : nWf;
    return `<button type="button" class="ft-subaba" data-acao="ftAba" data-ft-aba="${id}" aria-pressed="${atual === id}">${esc(nome)}${n ? ` <b>${n}</b>` : ""}</button>`;
  }).join("")}</nav>`;
}

function topoEscolha(nPrompts, nWf, esc) {
  const selos = [`${nPrompts} prompts`, `${nWf} workflows`, "Escolha uma opção para abrir"];
  return `<header class="ft-topo">
    <div class="ft-topo-txt">
      <span class="ft-eyebrow">FERRAMENTAS</span>
      <h1>Escolha o que <em>abrir</em>.</h1>
      <p>Prompt de IA +18 ou Workflows: os dois ficam fechados até você tocar em um. Ao abrir, só a opção escolhida é carregada.</p>
      <div class="ft-acoes">${selos.map((s) => `<span class="ft-selo">${s}</span>`).join("")}</div>
    </div>
    <div class="ft-cena" aria-hidden="true">${mascote("ideia", 100, "ft-bot-grande")}${mascote("acervo", 64, "ft-bot-par")}<span class="ft-fala">Escolha, abra, use.</span></div>
  </header>`;
}

function topoWorkflows(total, esc) {
  const selos = [
    total ? `${total} workflows` : "8 workflows",
    "ComfyUI · RunningHub",
    "JSON original",
  ];
  return `<header class="ft-topo">
    <div class="ft-topo-txt">
      <span class="ft-eyebrow">FERRAMENTAS / WORKFLOWS</span>
      <h1>Fluxo pronto é <em>atalho</em>.</h1>
      <p>Workflows em JSON prontos para copiar ou baixar e importar no seu ambiente. Cada cartão diz quantos nós o fluxo tem e o que ele entrega.</p>
      <div class="ft-acoes">${selos.map((s) => `<span class="ft-selo">${s}</span>`).join("")}</div>
    </div>
    <div class="ft-cena" aria-hidden="true">${mascote("ideia", 100, "ft-bot-grande")}${mascote("acervo", 64, "ft-bot-par")}<span class="ft-fala">Copie, importe, rode.</span></div>
  </header>

  <section class="ft-como" aria-label="Como usar um workflow">
    ${ETAPAS_WF.map(([t, d], i) => `<div class="ft-passo"><span class="ft-passo-n">0${i + 1}</span><div><b>${esc(t)}</b><p>${esc(d)}</p></div></div>`).join("")}
  </section>`;
}

function cartaoWorkflow(w, esc) {
  const arquivo = String(w.arquivo || "").replace(/^\/+/, "");
  const href = "/" + arquivo.split("/").map(encodeURIComponent).join("/");
  const nomeArquivo = arquivo.split("/").pop() || "workflow.json";
  const tamanho = Number(w.bytes) > 0 ? `${(Number(w.bytes) / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} KB` : "";
  const meta = ["ComfyUI", w.nodes ? `${Number(w.nodes)} nós` : "", tamanho].filter(Boolean).join(" · ");
  const iconeBaixar = '<span class="ft-copiar-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v10"/><path d="m8 10 4 4 4-4"/><path d="M5 19h14"/></svg></span>';
  return `<article class="wf-card" data-workflow="${esc(w.id)}">
    <div class="wf-topo">
      <span class="wf-selo" data-cat="${esc(w.cat || "")}">${esc(w.cat || "Workflow")}</span>
      <span class="wf-meta">${esc(meta)}</span>
    </div>
    <div class="wf-corpo">
      <h3>${esc(w.nome || w.id)}</h3>
      <p>${esc(w.descricao || "")}</p>
    </div>
    <div class="wf-acoes">
      <button type="button" class="btn prim wf-copiar" data-acao="copiarWorkflow" data-arquivo="${esc(arquivo)}">${iconeCopiar()}Copiar workflow</button>
      <a class="btn wf-baixar" href="${esc(href)}" download="${esc(nomeArquivo)}">${iconeBaixar}Baixar JSON</a>
    </div>
  </article>`;
}

export function vFerramentas(S, esc) {
  const bib = S.ftBib;
  const wf = S.ftWf;
  const sub = S.ftAba === "workflows" ? "workflows" : S.ftAba === "prompts" ? "prompts" : "inicio";
  const totalPrompts = bib && Array.isArray(bib.itens) ? bib.itens.length : 551;
  const totalWf = wf && Array.isArray(wf.itens) ? wf.itens.length : 8;

  if (sub === "inicio")
    return `<div class="ft">
      ${topoEscolha(totalPrompts, totalWf, esc)}
      <section class="ft-opcoes" aria-label="Opções de Ferramentas">
        <button type="button" class="ft-opcao" data-acao="ftAba" data-ft-aba="prompts">
          <span class="ft-opcao-selo">PROMPTS · IA +18</span>
          <h2>Prompt de IA +18</h2>
          <p>${totalPrompts} prompts com foto de referência, categorias Influencer de I A e +18, busca por palavra e botão de copiar o texto completo.</p>
          <span class="ft-opcao-rodape"><b>${totalPrompts} prompts</b><span>Abrir prompts →</span></span>
        </button>
        <button type="button" class="ft-opcao" data-acao="ftAba" data-ft-aba="workflows">
          <span class="ft-opcao-selo">FLUXOS · COMFYUI</span>
          <h2>Workflows</h2>
          <p>${totalWf} workflows em JSON prontos para copiar ou baixar e importar no ComfyUI/RunningHub: Face Swap, +18, preview e vídeo.</p>
          <span class="ft-opcao-rodape"><b>${totalWf} workflows</b><span>Abrir workflows →</span></span>
        </button>
      </section>
      <p class="ft-nota">Nada é aberto nem carregado até você escolher uma opção.</p>
    </div>`;

  const abas = abasFerramentas(sub, totalPrompts, totalWf, esc);

  if (sub === "workflows") {
    if (!wf || wf.carregando)
      return `<div class="ft">
        ${topoWorkflows(0, esc)}
        ${abas}
        <section class="ft-estado" role="status" aria-live="polite">
          <span class="ft-spin" aria-hidden="true"></span>
          <div><b>Carregando os workflows…</b><p>Abrindo a lista de fluxos em JSON.</p></div>
        </section>
      </div>`;

    if (wf.erro)
      return `<div class="ft">
        ${topoWorkflows(0, esc)}
        ${abas}
        <section class="ft-estado ft-erro" role="alert">
          <div><b>Não foi possível abrir os workflows.</b><p>${esc(wf.erro)}</p></div>
          <button type="button" class="btn prim" data-acao="wfRecarregar">Tentar de novo</button>
        </section>
      </div>`;

    const workflows = Array.isArray(wf.itens) ? wf.itens : [];
    return `<div class="ft">
      ${topoWorkflows(workflows.length, esc)}
      ${abas}
      <p class="ft-contagem" role="status">Mostrando ${workflows.length} de ${workflows.length} workflows</p>
      <div class="wf-grade">${workflows.map((w) => cartaoWorkflow(w, esc)).join("")}</div>
      <p class="ft-nota">Os arquivos vão completos: o botão Copiar workflow põe o JSON inteiro na área de transferência e Baixar JSON salva o arquivo original. Modelos e custom nodes rodam no seu ComfyUI ou RunningHub.</p>
    </div>`;
  }

  if (!bib || bib.carregando)
    return `<div class="ft">
      ${topo(0, 0, esc)}
      ${abas}
      <section class="ft-estado" role="status" aria-live="polite">
        <span class="ft-spin" aria-hidden="true"></span>
        <div><b>Carregando a biblioteca…</b><p>Abrindo o catálogo de prompts e as prévias.</p></div>
      </section>
    </div>`;

  if (bib.erro)
    return `<div class="ft">
      ${topo(0, 0, esc)}
      ${abas}
      <section class="ft-estado ft-erro" role="alert">
        <div><b>Não foi possível abrir a biblioteca de prompts.</b><p>${esc(bib.erro)}</p></div>
        <button type="button" class="btn prim" data-acao="ftRecarregar">Tentar de novo</button>
      </section>
    </div>`;

  const itens = Array.isArray(bib.itens) ? bib.itens : [];
  const cats = Array.isArray(bib.cats) && bib.cats.length
    ? bib.cats
    : [...new Set(itens.map((p) => p.cat))].map((c) => ({ id: c, nome: c, n: itens.filter((p) => p.cat === c).length }));
  const nomes = Object.fromEntries(cats.map((c) => [c.id, c.nome || c.id]));
  const cat = cats.some((c) => c.id === S.ftCat) ? S.ftCat : "todas";
  const busca = String(S.ftBusca || "").trim();
  const filtrados = filtrarPrompts(itens, cat, busca);
  const limite = Math.max(POR_PAGINA, Number(S.ftLimite) || POR_PAGINA);
  const visiveis = filtrados.slice(0, limite);
  const restantes = filtrados.length - visiveis.length;

  const chips = [{ id: "todas", nome: "Todas", n: itens.length }, ...cats]
    .map((c) => `<button type="button" class="ft-cat-btn" data-acao="ftCategoria" data-cat="${esc(c.id)}" aria-pressed="${cat === c.id}">${esc(c.nome)} <b>${c.n}</b></button>`)
    .join("");

  const grade = visiveis.length
    ? `<div class="ft-grade">${visiveis.map((p) => cartao(p, esc, nomes[p.cat] || p.cat)).join("")}</div>`
    : `<section class="ft-estado ft-vazio"><div><b>Nenhum prompt encontrado.</b><p>${busca ? `Nada para “${esc(busca)}”${cat !== "todas" ? ` em ${esc(nomes[cat] || cat)}` : ""}.` : "Essa categoria ainda está vazia."}</p></div>${busca ? '<button type="button" class="btn prim" data-acao="ftLimparBusca">Limpar busca</button>' : ""}</section>`;

  const rotulo = filtrados.length === 1 ? "1 prompt" : `${filtrados.length} prompts`;
  const contagem = `Mostrando ${visiveis.length} de ${rotulo}${busca ? ` para “${esc(busca)}”` : ""}${cat !== "todas" ? ` em ${esc(nomes[cat] || cat)}` : ""}`;

  return `<div class="ft">
    ${topo(itens.length, cats.length, esc)}
    ${abas}
    <div class="ft-filtros">
      <label class="ft-campo">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.2 4.2"/></svg>
        <input id="ftBusca" type="search" value="${esc(busca)}" placeholder="Buscar no prompt ou na categoria" aria-label="Buscar prompt" maxlength="120" autocomplete="off" spellcheck="false">
      </label>
      <button type="button" class="btn prim ft-buscar-btn" data-acao="ftBuscar">Buscar</button>
      ${busca ? '<button type="button" class="ft-limpar" data-acao="ftLimparBusca">Limpar</button>' : ""}
    </div>

    <nav class="ft-cats" aria-label="Categorias de prompt">${chips}</nav>
    <p class="ft-contagem" role="status">${contagem}</p>

    ${grade}
    ${restantes > 0 ? `<div class="ft-mais-wrap"><button type="button" class="ft-mais" data-acao="ftMais">Carregar mais <b>+${Math.min(POR_PAGINA, restantes)}</b></button><span>${restantes} ainda por mostrar</span></div>` : ""}
    <p class="ft-nota">A prévia mostra o tipo de imagem que o prompt entrega; o resultado muda com o modelo e com a foto de referência que você anexar.</p>
  </div>`;
}
