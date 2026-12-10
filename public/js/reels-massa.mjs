// Postador em massa: um vídeo ou foto entra em várias contas do Instagram,
// com ritmo próprio, legenda variada e Reels de teste alternando com normais.
// O envio usa o mesmo caminho da importação de perfil (rascunho → mídia →
// finalizar → agendar), com a conta trocada pelos cabeçalhos x-estudio-*.
import { seletor, instalarSeletores } from "./seletor.mjs?v=1";
import { uploadDireto, tipoArquivo } from "./media-upload.mjs";
import { variarLegenda } from "./caption-variations.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const HASHTAGS_RAPIDAS = ["#viral", "#reels", "#explore", "#dicas", "#marketing", "#sucesso", "#forYou"];
const ENFEITES = ["✨", "🔥", "💫", "🎯", "🚀", "👀", "💥", "📲"];
const FORMATOS = {
  reels: { titulo: "Reels", texto: "Vídeo vertical no feed e na aba Reels." },
  feed: { titulo: "Feed", texto: "Foto ou vídeo na grade do perfil." },
  story: { titulo: "Story + link", texto: "Figurinha de link personalizada pelo Companion." },
};

export function novoLote() {
  return {
    formato: "reels",
    selecionadas: null,
    arquivo: null,
    urlLocal: "",
    metadados: null,
    legenda: "",
    hashtags: "",
    variar: true,
    teste: "normal",
    graduacao: "MANUAL",
    intervalo: 120,
    modo: "agora",
    inicio: "",
    resultado: null,
    erro: "",
    progresso: "",
    publicando: false,
  };
}

export function loteDe(S) {
  const chave = S.loginUsuario?.id || "local";
  if (!S.reelsMassa || S.reelsMassa.chave !== chave) S.reelsMassa = { chave, ...novoLote() };
  return S.reelsMassa;
}

// Todas as contas de Instagram conectadas, no formato que os cabeçalhos pedem.
export function contasInstagram(S) {
  return (S.integracoes || []).flatMap((i) =>
    (i.contas || [])
      .filter((c) => String(c.rede).toLowerCase() === "instagram" && (c.ativa ?? c.ativo ?? true) && !c.precisaReconectar)
      .map((c) => ({ integracao: i.id, conta: c.id, usuario: c.usuario || "conta", foto: c.foto || "", integracaoNome: i.nome || i.tipo || "" }))
  );
}

export function contasDoLote(l, S) {
  const todas = contasInstagram(S);
  const marcadas = new Set(l.selecionadas || []);
  return todas.filter((c) => marcadas.has(`${c.integracao}/${c.conta}`));
}

// Normal · Teste · Alternar: no modo alternado, metade das contas recebe Reel de teste.
export function trialDaConta(modo, indice) {
  if (modo === "teste") return true;
  if (modo === "alternar") return indice % 2 === 0;
  return false;
}

export function quantosTeste(modo, total) {
  let n = 0;
  for (let i = 0; i < total; i++) if (trialDaConta(modo, i)) n++;
  return n;
}

// Legenda do lote com hashtags e, se pedido, variação por conta. Contas
// diferentes nunca recebem o texto idêntico: quando o spintax cair no mesmo
// trecho, a conta seguinte ganha um enfeite próprio.
export function legendaDoLote(l, indice, usuario = "") {
  const base = [String(l.legenda || "").trim(), String(l.hashtags || "").trim()].filter(Boolean).join("\n\n");
  if (!base) return "";
  if (!l.variar) return base;
  const usados = new Set();
  for (let i = 0; i <= Math.max(0, Number(indice) || 0); i++) {
    let texto = variarLegenda(base, { spintax: true, seed: `reels-massa/${i}/${base.length}` });
    if (i > 0 && usados.has(texto)) texto = `${texto} ${ENFEITES[i % ENFEITES.length]}`;
    if (i === Number(indice)) return texto;
    usados.add(texto);
  }
  return base;
}

const dois = (n) => String(n).padStart(2, "0");
export function quandoDoLote(inicioLocal, indice, intervalo) {
  const ms = Date.parse(String(inicioLocal || "").slice(0, 16));
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms + Math.max(0, Number(intervalo) || 0) * 1000 * indice);
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}T${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

const tempoLegivel = (s) => {
  if (s === 0) return "Imediato";
  if (s % 60 === 0) return `${s / 60} min`;
  return `${s} s`;
};

function cartao(corpo, { id = "", classes = "" } = {}) {
  return `<section class="cartao rem-secao ${classes}"${id ? ` id="${id}"` : ""}>${corpo}</section>`;
}

function topo(numero, titulo, descricao) {
  return `<header class="rem-secao-topo"><span class="rem-num">${numero}</span><div><h2>${titulo}</h2><p>${descricao}</p></div></header>`;
}

function blocoMidia(l, esc) {
  const video = l.arquivo ? tipoArquivo(l.arquivo).startsWith("video/") : false;
  return cartao(
    `${topo("01", "Mídia do lote", "Um arquivo entra em todas as contas selecionadas. MP4, MOV, JPG ou PNG até 400 MB.")}
    ${l.arquivo
      ? `<div class="rem-midia">
          <div class="rem-midia-previa">${video ? `<video src="${esc(l.urlLocal)}" controls playsinline preload="metadata"></video>` : `<img src="${esc(l.urlLocal)}" alt="Prévia de ${esc(l.arquivo.name)}">`}<span class="rem-midia-tipo">${video ? "Vídeo" : "Foto"}</span></div>
          <div class="rem-midia-info"><b>${esc(l.arquivo.name)}</b><small>${(l.arquivo.size / 1024 / 1024).toFixed(1)} MB · ${video ? "vertical 9:16 rende mais" : "feed aceita 4:5 a 1,91:1"}</small>
            <div class="rem-linha"><button class="btn sm" data-rem="trocar">Trocar arquivo</button><button class="btn sm perigo" data-rem="limpar">Remover</button></div></div>
        </div>`
      : `<label class="rem-drop" for="remArquivo"><span class="rem-drop-ico">＋</span><b>Escolher o arquivo do lote</b><small>O mesmo arquivo vai para cada conta, sem recortar nem recomprimir no navegador.</small></label>`}
    <input type="file" id="remArquivo" accept="video/mp4,video/quicktime,image/jpeg,image/png" hidden>`
  );
}

function blocoFormato(l) {
  return cartao(
    `${topo("02", "Formato da publicação", "Reels, feed ou Story com link personalizado.")}
    <div class="rem-seg rem-seg--formato" role="group" aria-label="Formato">
      ${Object.entries(FORMATOS).map(([k, f]) => `<button type="button" class="rem-seg-item${l.formato === k ? " ativo" : ""}" data-rem="formato" data-f="${k}" aria-pressed="${l.formato === k}"><b>${f.titulo}</b><small>${f.texto}</small></button>`).join("")}
    </div>
    ${l.formato === "story" ? `<div class="rem-nota"><b>O Story com link sai com figurinha de verdade.</b><p>O link vira sticker personalizado (texto, cor, escala e posição) desenhado pelo Companion. Monte e agende na tela própria.</p><a class="btn prim sm" href="#storylink">Abrir Story com link →</a></div>` : ""}`
  );
}

function blocoLegenda(l) {
  return cartao(
    `${topo("03", "Legenda e hashtags", "Escreva uma vez. Com a variação ligada, cada conta recebe um texto diferente.")}
    <div class="rem-campo"><span>Legenda</span><textarea id="remLegenda" rows="5" maxlength="2200" placeholder="Escreva a legenda do lote. Use {Olá|Oi} para o spintax escolher por conta.">${esc(l.legenda)}</textarea></div>
    <div class="rem-hashtags"><span class="rem-rotulo">Hashtags rápidas</span><div class="rem-chips">${HASHTAGS_RAPIDAS.map((h) => `<button type="button" class="rem-chip" data-rem="tag" data-tag="${esc(h)}">${esc(h)}</button>`).join("")}</div></div>
    <div class="rem-campo"><span>Hashtags do lote</span><input id="remHashtags" maxlength="500" value="${esc(l.hashtags)}" placeholder="#seunicho #conteudo" /></div>
    <label class="rem-switch"><input type="checkbox" id="remVariar"${l.variar ? " checked" : ""} /><span><b>Variar legenda e hashtags entre as contas</b><small>Spintax {A|B} com escolha estável. Se o texto continuaria igual, ganha um enfeite próprio.</small></span></label>`
  );
}

function blocoRitmo(l) {
  const pct = (Number(l.intervalo) || 0) / 240 * 100;
  return cartao(
    `${topo("04", "Ritmo entre contas", "Cada conta entra na sua vez. Nada sai em rajada.")}
    <div class="rem-ritmo-topo"><b data-rem-intervalo>${esc(tempoLegivel(Number(l.intervalo) || 0))}</b><small>${l.intervalo >= 120 ? "Anti-blast recomendado" : l.intervalo === 0 ? "Todas de uma vez" : "Ritmo curto"}</small></div>
    <input type="range" id="remIntervalo" min="0" max="240" step="15" value="${Number(l.intervalo) || 0}" style="--rem-pct:${pct}%" aria-label="Intervalo entre contas em segundos" />
    <div class="rem-presets">${[0, 30, 60, 120, 240].map((s) => `<button type="button" class="rem-preset${Number(l.intervalo) === s ? " ativo" : ""}" data-rem="intervalo" data-s="${s}">${s === 0 ? "Agora" : s === 120 ? "120s · recomendado" : `${s}s`}</button>`).join("")}</div>
    <div class="rem-nota rem-nota--leve"><b>Blindagem do lote</b><p>Legenda própria por conta e um envio por vez. Reels de teste só saem em vídeo único, no feed.</p></div>`
  );
}

function blocoTeste(l) {
  return cartao(
    `${topo("05", "Teste ou normal", "Alterne Reels de teste e normais na mesma campanha.")}
    <div class="rem-seg" role="group" aria-label="Como publicar os Reels">
      ${[["normal", "Normal", "Vai para seguidores e explorar."], ["teste", "Teste", "Público inicial de não seguidores."], ["alternar", "Alternar", "Uma conta de teste, uma normal."]]
        .map(([v, t, s]) => `<button type="button" class="rem-seg-item${l.teste === v ? " ativo" : ""}" data-rem="teste" data-v="${v}" aria-pressed="${l.teste === v}"><b>${t}</b><small>${s}</small></button>`)
        .join("")}
    </div>
    <div class="rem-campo"><span>Compartilhar o teste com seguidores</span>${seletor({
      nome: "remGraduacao",
      valor: l.graduacao,
      opcoes: [
        { v: "MANUAL", t: "Só quando eu decidir", sub: "O teste fica privado até você liberar no Instagram" },
        { v: "SS_PERFORMANCE", t: "O Instagram decide pelo desempenho", sub: "Se performar bem, o próprio Instagram mostra aos seguidores" },
      ],
    })}</div>
    <p class="ajuda">A disponibilidade depende da conta e da aprovação do Instagram. Um teste recusado não vira Reel normal sozinho.</p>`
  );
}

function blocoContas(l, S) {
  const contas = contasInstagram(S);
  const marcadas = new Set(l.selecionadas || []);
  const selecionadas = contas.filter((c) => marcadas.has(`${c.integracao}/${c.conta}`)).length;
  return cartao(
    `${topo("06", "Selecionar contas", `${selecionadas} de ${contas.length} conta(s) marcada(s).`)}
    ${contas.length
      ? `<div class="rem-contas-topo"><button type="button" class="btn sm" data-rem="todas">Marcar todas</button><button type="button" class="btn sm" data-rem="nenhuma">Limpar</button></div>
        <div class="rem-contas">${contas.map((c) => {
          const chave = `${c.integracao}/${c.conta}`;
          const i = [...contas].indexOf(c);
          const teste = marcadas.has(chave) && trialDaConta(l.teste, i);
          return `<label class="rem-conta${marcadas.has(chave) ? " ativa" : ""}"><input type="checkbox" data-rem-conta value="${esc(chave)}"${marcadas.has(chave) ? " checked" : ""} /><span class="rem-av">${c.foto ? `<img src="${esc(c.foto)}" alt="">` : esc(String(c.usuario).slice(0, 1).toUpperCase())}</span><span class="rem-conta-texto"><b>@${esc(c.usuario)}</b><small>${esc(c.integracaoNome || "Instagram conectado")}${teste ? " · Reel de teste" : ""}</small></span></label>`;
        }).join("")}</div>`
      : `<div class="rem-vazio"><b>Nenhuma conta ativa disponível.</b><p>Conecte um Instagram em Integrações para o postador encontrar as contas.</p><a class="btn prim sm" href="#integracoes">Conectar uma conta →</a></div>`}`
  );
}

function resumo(l, S) {
  const contas = contasDoLote(l, S);
  const teste = quantosTeste(l.teste, contas.length);
  const normais = contas.length - teste;
  return `<aside class="rem-lateral">
    <div class="rem-lateral-cena" aria-hidden="true"><span data-maturador-bot="hero"></span></div>
    <span class="eyebrow">Resumo do lote</span>
    <h2>${contas.length ? `${contas.length} conta${contas.length === 1 ? "" : "s"} na fila.` : "Escolha as contas."}</h2>
    <p>${l.formato === "story" ? "O Story com link tem tela própria, com figurinha personalizada." : l.formato === "reels" ? "Reels saem um por conta, no ritmo escolhido." : "A foto entra no feed de cada conta selecionada."}</p>
    <dl class="rem-resumo">
      <div><dt>Formato</dt><dd>${FORMATOS[l.formato]?.titulo || "Reels"}</dd></div>
      <div><dt>Reels de teste</dt><dd>${teste}</dd></div>
      <div><dt>Reels normais</dt><dd>${normais}</dd></div>
      <div><dt>Intervalo</dt><dd>${tempoLegivel(Number(l.intervalo) || 0)}</dd></div>
      <div><dt>Início</dt><dd>${l.modo === "agora" ? "Ao publicar" : esc((l.inicio || "").replace("T", " ") || "—")}</dd></div>
    </dl>
    <div class="rem-modo" role="group" aria-label="Quando publicar">
      <button type="button" class="${l.modo === "agora" ? "ativo" : ""}" data-rem="modo" data-m="agora" aria-pressed="${l.modo === "agora"}">Publicar agora</button>
      <button type="button" class="${l.modo === "agendar" ? "ativo" : ""}" data-rem="modo" data-m="agendar" aria-pressed="${l.modo === "agendar"}">Agendar</button>
    </div>
    ${l.modo === "agendar" ? `<label class="rem-campo rem-campo--inicio"><span>Primeira publicação</span><input type="datetime-local" id="remInicio" value="${esc(l.inicio || "")}" /></label>` : ""}
    ${l.erro ? `<p class="rem-erro" role="alert">${esc(l.erro)}</p>` : ""}
    ${l.progresso ? `<p class="rem-progresso" role="status">${esc(l.progresso)}</p>` : ""}
    ${l.resultado ? `<div class="rem-resultado" role="status"><b>${l.resultado.ok.length} enviada(s) · ${l.resultado.falhas.length} com erro</b>${l.resultado.ok.slice(0, 4).map((x) => `<small>${esc(x)}</small>`).join("")}${l.resultado.falhas.slice(0, 4).map((x) => `<small class="erro">${esc(x)}</small>`).join("")}</div>` : ""}
    <button type="button" class="btn prim rem-publicar" data-rem="publicar"${l.publicando ? " disabled" : ""}>${l.publicando ? "Publicando…" : l.formato === "story" ? "Abrir Story com link" : l.modo === "agora" ? "Publicar o lote" : "Agendar o lote"}</button>
    <small class="rem-rodape-dica">${l.formato === "story" ? "O Story com link é montado no Companion." : "Cada conta recebe a sua cópia; nada sai em rajada."}</small>
  </aside>`;
}

export function vReelsMassa(S) {
  const l = loteDe(S);
  if (!Array.isArray(l.selecionadas)) l.selecionadas = contasInstagram(S).map((c) => `${c.integracao}/${c.conta}`);
  return `<div class="rem" data-reels-massa>
    <header class="rem-cabeca">
      <div class="rem-cabeca-texto">
        <span class="eyebrow">Publicar · postador em massa</span>
        <h1>Reels em massa<span>.</span></h1>
        <p>Um arquivo, várias contas. Escolha o formato, o ritmo e alterne Reels de teste com normais na mesma campanha.</p>
        <div class="rem-cabeca-chips"><span>Reels</span><span>Feed</span><span>Story + link</span><span>Teste ↔ normal</span></div>
      </div>
      <div class="rem-cabeca-cena" aria-hidden="true"><span data-maturador-bot="hero"></span></div>
    </header>
    <div class="rem-grade">
      <div class="rem-palco">
        ${blocoMidia(l, esc)}
        ${blocoFormato(l)}
        ${blocoLegenda(l)}
        ${blocoRitmo(l)}
        ${blocoTeste(l)}
        ${blocoContas(l, S)}
      </div>
      ${resumo(l, S)}
    </div>
  </div>`;
}

function lerDom(S) {
  const l = loteDe(S);
  const raiz = document.querySelector("[data-reels-massa]");
  if (!raiz) return l;
  const legenda = raiz.querySelector("#remLegenda");
  if (legenda) l.legenda = legenda.value;
  const tags = raiz.querySelector("#remHashtags");
  if (tags) l.hashtags = tags.value;
  const variar = raiz.querySelector("#remVariar");
  if (variar) l.variar = variar.checked;
  const intervalo = raiz.querySelector("#remIntervalo");
  if (intervalo) l.intervalo = Number(intervalo.value) || 0;
  const inicio = raiz.querySelector("#remInicio");
  if (inicio) l.inicio = inicio.value;
  const contas = [...raiz.querySelectorAll("[data-rem-conta]")].filter((c) => c.checked).map((c) => c.value);
  l.selecionadas = contas;
  return l;
}

function pintarResumo(S) {
  const l = loteDe(S);
  const alvo = document.querySelector("[data-reels-massa] .rem-lateral");
  if (alvo) alvo.outerHTML = resumo(l, S);
}

export function montarReelsMassa(S, api, render, aviso) {
  const l = loteDe(S);
  H.api = api;
  instalarSeletores();
  const raiz = document.querySelector("[data-reels-massa]");
  if (raiz && raiz !== H.raiz) {
    H.raiz = raiz;
    raiz.addEventListener("click", async (evento) => {
      const alvo = evento.target.closest("[data-rem]");
      if (!alvo || !raiz.contains(alvo)) return;
      const acao = alvo.dataset.rem;
      lerDom(S);
      if (acao === "formato") { l.formato = alvo.dataset.f || "reels"; l.resultado = null; render(); return; }
      if (acao === "teste") { l.teste = ["normal", "teste", "alternar"].includes(alvo.dataset.v) ? alvo.dataset.v : "normal"; render(); return; }
      if (acao === "modo") { l.modo = alvo.dataset.m === "agendar" ? "agendar" : "agora"; render(); return; }
      if (acao === "intervalo") { l.intervalo = Number(alvo.dataset.s) || 0; render(); return; }
      if (acao === "tag") {
        const campo = raiz.querySelector("#remHashtags");
        const tag = alvo.dataset.tag || "";
        if (campo) {
          const atual = campo.value.trim();
          if (!atual.split(/\s+/).includes(tag)) campo.value = atual ? `${atual} ${tag}` : tag;
          l.hashtags = campo.value;
          campo.focus();
        }
        return;
      }
      if (acao === "todas" || acao === "nenhuma") {
        raiz.querySelectorAll("[data-rem-conta]").forEach((c) => {
          c.checked = acao === "todas";
          c.closest(".rem-conta")?.classList.toggle("ativa", c.checked);
        });
        l.selecionadas = acao === "todas" ? contasInstagram(S).map((c) => `${c.integracao}/${c.conta}`) : [];
        pintarResumo(S);
        atualizarContagem(raiz, l);
        return;
      }
      if (acao === "limpar" || acao === "trocar") {
        if (l.urlLocal) URL.revokeObjectURL(l.urlLocal);
        l.arquivo = null; l.urlLocal = ""; l.metadados = null; l.resultado = null;
        render();
        if (acao === "trocar") document.getElementById("remArquivo")?.click();
        return;
      }
      if (acao === "publicar") {
        if (l.formato === "story") { location.hash = "#storylink"; return; }
        try { await publicarLote(S, api, { aviso, render }); }
        catch (e) { l.erro = e.message; aviso?.(e.message, true); render(); }
      }
    });
    raiz.addEventListener("input", (evento) => {
      const t = evento.target;
      if (t.id === "remIntervalo") {
        l.intervalo = Number(t.value) || 0;
        const saida = raiz.querySelector("[data-rem-intervalo]");
        if (saida) saida.textContent = tempoLegivel(l.intervalo);
        t.style.setProperty("--rem-pct", `${l.intervalo / 240 * 100}%`);
        return;
      }
      if (t.id === "remLegenda") { l.legenda = t.value; return; }
      if (t.id === "remHashtags") { l.hashtags = t.value; return; }
      if (t.id === "remInicio") { l.inicio = t.value; return; }
    });
    raiz.addEventListener("change", (evento) => {
      const t = evento.target;
      if (t.id === "remArquivo") {
        const f = t.files?.[0];
        if (!f) return;
        if (f.size > 400 * 1024 ** 2) { aviso?.("O arquivo passa de 400 MB. Compacte antes.", true); return; }
        if (!tipoArquivo(f).match(/^(video|image)\//)) { aviso?.("Escolha um vídeo MP4/MOV ou uma foto JPG/PNG.", true); return; }
        if (l.urlLocal) URL.revokeObjectURL(l.urlLocal);
        l.arquivo = f; l.urlLocal = URL.createObjectURL(f); l.metadados = null; l.resultado = null; l.erro = "";
        render();
        return;
      }
      if (t.matches("[data-rem-conta]")) {
        lerDom(S);
        const cartaoContas = t.closest(".rem-conta");
        cartaoContas?.classList.toggle("ativa", t.checked);
        pintarResumo(S);
        atualizarContagem(raiz, l);
        return;
      }
      if (t.name === "remGraduacao") { l.graduacao = t.value === "SS_PERFORMANCE" ? "SS_PERFORMANCE" : "MANUAL"; return; }
      if (t.id === "remVariar") { l.variar = t.checked; return; }
    });
  }
  if (!l.selecionadas) l.selecionadas = contasInstagram(S).map((c) => `${c.integracao}/${c.conta}`);
}

function atualizarContagem(raiz, l) {
  const titulo = raiz.querySelector(".rem-secao:last-child .rem-secao-topo p");
  if (!titulo) return;
  const total = raiz.querySelectorAll("[data-rem-conta]").length;
  const marcadas = raiz.querySelectorAll("[data-rem-conta]:checked").length;
  titulo.textContent = `${marcadas} de ${total} conta(s) marcada(s).`;
}

// Envia o lote inteiro: um rascunho por conta, a mídia uma vez por conta e a
// agenda calculada pelo intervalo. Falha em uma conta não impede as outras.
export async function publicarLote(S, api, { aviso = () => {}, render = () => {} } = {}) {
  const l = loteDe(S);
  if (l.publicando) return;
  lerDom(S);
  l.erro = ""; l.resultado = null;
  const contas = contasDoLote(l, S);
  if (!l.arquivo) throw Error("Escolha o vídeo ou a foto do lote.");
  if (!contas.length) throw Error("Marque pelo menos uma conta para publicar.");
  const legenda = legendaDoLote(l, 0, contas[0].usuario);
  if (!legenda) throw Error("Escreva a legenda ou as hashtags do lote.");
  const video = tipoArquivo(l.arquivo).startsWith("video/");
  if (l.formato === "reels" && !video) throw Error("Reels em massa precisa de um vídeo MP4 ou MOV.");
  if (l.teste !== "normal" && !video) throw Error("Reel de teste aceita somente vídeo.");
  if (l.modo === "agendar") {
    if (!l.inicio) throw Error("Escolha a data e a hora da primeira publicação.");
    const ms = Date.parse(l.inicio.slice(0, 16));
    if (!Number.isFinite(ms) || ms < Date.now() + 5 * 60000) throw Error("Escolha um horário pelo menos 5 minutos à frente.");
  }

  l.publicando = true; l.erro = ""; render();
  const stamp = Date.now();
  const impressao = `${l.arquivo.name}|${l.arquivo.size}|${l.arquivo.lastModified}`;
  const ok = [], falhas = [];
  try {
    for (const [i, conta] of contas.entries()) {
      const cabecalhos = { "x-estudio-integracao": conta.integracao, "x-estudio-conta": conta.conta };
      const send = (caminho, opcoes = {}) => api(caminho, { ...opcoes, cabecalhos: { ...opcoes.cabecalhos, ...cabecalhos } });
      const trial = trialDaConta(l.teste, i);
      const texto = legendaDoLote(l, i, conta.usuario);
      l.progresso = `@${conta.usuario} · ${i + 1} de ${contas.length}: preparando…`;
      render();
      try {
        const tipo = l.formato === "feed" ? (video ? "video" : "foto") : "reels";
        const rascunho = await send("importacao-perfil/rascunho", { metodo: "POST", corpo: {
          fonte: "reels-massa",
          origemId: `${impressao}-${stamp}-${i}`,
          tipo,
          legenda: texto,
          quantidade: 1,
          instagram: { trial, graduationStrategy: l.graduacao },
        } });
        l.progresso = `@${conta.usuario} · ${i + 1} de ${contas.length}: enviando a mídia…`;
        render();
        const midias = [];
        if (S.estado?.uploadDireto) {
          const remota = await uploadDireto({ arquivo: l.arquivo, nome: l.arquivo.name, urlLocal: l.urlLocal, metadados: l.metadados || undefined }, send, (pct) => {
            l.progresso = `@${conta.usuario} · ${i + 1} de ${contas.length}: ${pct}%`;
            render();
          });
          midias.push(remota);
          await send(`importacao-perfil/${rascunho.id}/finalizar`, { metodo: "POST", corpo: { midias } });
        } else {
          await send(`importacao-perfil/${rascunho.id}/midia?indice=0`, { metodo: "POST", bruto: await l.arquivo.arrayBuffer(), tipo: tipoArquivo(l.arquivo) });
          await send(`importacao-perfil/${rascunho.id}/finalizar`, { metodo: "POST", corpo: {} });
        }
        l.progresso = `@${conta.usuario} · ${i + 1} de ${contas.length}: ${l.modo === "agora" ? "publicando…" : "agendando…"}`;
        render();
        const quando = l.modo === "agora" ? null : quandoDoLote(l.inicio, i, l.intervalo);
        await send(`itens/${rascunho.id}/agendar`, { metodo: "POST", corpo: l.modo === "agora" ? { agora: true, clonar: false } : { quando, agora: false, clonar: false } });
        ok.push(`@${conta.usuario} · ${trial ? "teste" : "normal"}${quando ? ` · ${quando.replace("T", " ")}` : " · agora"}`);
      } catch (e) {
        falhas.push(`@${conta.usuario}: ${e.message}`);
      }
      render();
    }
  } finally {
    l.publicando = false;
    l.progresso = "";
    l.resultado = { ok, falhas };
    if (ok.length) aviso?.(`${ok.length} publicação(ões) enviada(s).`);
    if (falhas.length) aviso?.(`${falhas.length} conta(s) com erro: ${falhas[0]}`, true);
    render();
  }
  return { ok, falhas };
}

const H = { api: null, raiz: null };
