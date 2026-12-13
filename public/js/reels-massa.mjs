// Biblioteca: um ZIP (ou uma pasta) entra, o Estúdio reconhece o formato de cada
// mídia, separa as legendas e distribui tudo entre as contas no ritmo escolhido.
// A publicação usa o mesmo caminho da importação de perfil (rascunho → mídia →
// finalizar → agendar), com a conta trocada pelos cabeçalhos x-estudio-*.
import { importarBiblioteca } from "./library-model.mjs?v=ultimo2";
import { organizarPosts } from "./library-plans.mjs?v=4.192.0-conta3";
import { montarPlano, executarPlano, chaveDestino } from "./profile-batch.mjs";
import { casarDesempenho, escolherMelhores } from "./library-repost.mjs?v=4.191.0";
import { variarLegenda } from "./caption-variations.mjs";
import { mascote, cenaHeroi } from "./mascote.mjs?v=4.191.0";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dois = (n) => String(n).padStart(2, "0");
const localISO = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}T${dois(d.getHours())}:${dois(d.getMinutes())}`;
const dataCurta = (iso) => {
  const [dia, hora] = String(iso || "").split("T");
  if (!dia) return "—";
  const [a, m, d] = dia.split("-");
  return `${d}/${m}/${a}${hora ? ` · ${hora}` : ""}`;
};
const tempoLegivel = (min) => {
  const n = Number(min) || 0;
  if (n === 0) return "Mesmo minuto";
  if (n % 1440 === 0) return `${n / 1440} dia${n > 1440 ? "s" : ""}`;
  if (n % 60 === 0) return `${n / 60} h`;
  return `${n} min`;
};

export const HASHTAGS_RAPIDAS = ["#viral", "#reels", "#explore", "#dicas", "#marketing", "#sucesso", "#forYou"];
export const DURACOES = [3, 7, 14, 30];
const FORMATOS = {
  reel: { titulo: "Reel", curto: "Reel", cor: "reel" },
  foto: { titulo: "Foto", curto: "Foto", cor: "foto" },
  carrossel: { titulo: "Carrossel", curto: "Carrossel", cor: "carrossel" },
  story: { titulo: "Story", curto: "Story", cor: "story" },
};
const FINS = {
  finalizar: { titulo: "Finalizar a campanha", texto: "Para quando o acervo terminar." },
  repetir: { titulo: "Repetir o conteúdo", texto: "Recomeça o acervo para preencher todos os dias." },
  melhores: { titulo: "Repostar os melhores", texto: "No fim, repete as publicações com mais views." },
};
const ORDENS = [
  ["original", "Como veio", "Mantém a ordem exata do ZIP."],
  ["alternado", "Uma foto, um vídeo", "Alterna os formatos para o feed respirar."],
  ["embaralhar", "Embaralhado", "Mistura tudo em ordem aleatória."],
];
const ENTRE_CONTAS = [0, 1, 2, 5, 10];
const RITMOS = [30, 60, 120, 240];

export function novoLote() {
  return {
    fonte: null,
    fonteId: "",
    posts: [],
    ordemOriginal: null,
    avisos: [],
    importando: false,
    destinos: null,
    ordem: "original",
    duracao: 7,
    fim: "finalizar",
    ritmo: 60,
    entre: 2,
    modo: "agora",
    inicio: "",
    teste: "normal",
    graduacao: "MANUAL",
    legendaPadrao: "",
    hashtags: "",
    variar: true,
    melhores: [],
    melhorStatus: "",
    buscando: false,
    editando: "",
    editLegenda: "",
    editVariacoes: "",
    pagina: 0,
    etapa: "setup",
    verTodos: false,
    camuflar: "leve",
    camuflados: {},
    camuflando: "",
    uris: {},
    publicando: false,
    progresso: "",
    erro: "",
    resultado: null,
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
      .map((c) => ({ integracao: i.id, conta: c.id, usuario: c.usuario || "conta", foto: c.foto || "", fuso: c.fuso || "", integracaoNome: i.nome || i.tipo || "", rede: "instagram" }))
  );
}

// Para a tela: as que estão fora também aparecem, com o motivo, para não sumirem sem explicação.
export function todasContasInstagram(S) {
  const ativas = contasInstagram(S);
  const chaves = new Set(ativas.map((c) => `${c.integracao}/${c.conta}`));
  const fora = (S.integracoes || []).flatMap((i) =>
    (i.contas || [])
      .filter((c) => String(c.rede).toLowerCase() === "instagram" && !chaves.has(`${i.id}/${c.id}`))
      .map((c) => ({ integracao: i.id, conta: c.id, usuario: c.usuario || "conta", foto: c.foto || "", integracaoNome: i.nome || i.tipo || "", motivo: c.precisaReconectar ? "precisa reconectar" : "conta desativada" }))
  );
  return { ativas, fora };
}

export function contasDoLote(l, S) {
  const todas = contasInstagram(S);
  const marcadas = new Set(l.destinos || []);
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

// Legenda do lote (compatibilidade): junta hashtags e varia por conta.
export function legendaDoLote(l, indice, usuario = "") {
  const base = [String(l.legenda || "").trim(), String(l.hashtags || "").trim()].filter(Boolean).join("\n\n");
  if (!base) return "";
  if (!l.variar) return base;
  const usados = new Set();
  for (let i = 0; i <= Math.max(0, Number(indice) || 0); i++) {
    let texto = variarLegenda(base, { spintax: true, seed: `reels-massa/${i}/${base.length}` });
    if (i > 0 && usados.has(texto)) texto = `${texto} ${["✨", "🔥", "💫", "🎯", "🚀", "👀", "💥", "📲"][i % 8]}`;
    if (i === Number(indice)) return texto;
    usados.add(texto);
  }
  return base;
}

export function quandoDoLote(inicioLocal, indice, intervalo) {
  const ms = Date.parse(String(inicioLocal || "").slice(0, 16));
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms + Math.max(0, Number(intervalo) || 0) * 1000 * indice);
  return localISO(d);
}

// ---------- leitura do acervo ----------
const tipoDeMidia = (nome) => (/\.(mp4|mov|m4v)$/i.test(nome) ? "video/mp4" : /\.png$/i.test(nome) ? "image/png" : "image/jpeg");

export function formatoDoPost(p) {
  if (p?.tipo === "story") return "story";
  const midias = p?.midias || [];
  if (midias.length > 1) return "carrossel";
  return /^video\//.test(midias[0]?.tipo || tipoDeMidia(String(midias[0]?.path || midias[0] || ""))) ? "reel" : "foto";
}

export function contarFormatos(posts) {
  const c = { reel: 0, foto: 0, carrossel: 0, story: 0 };
  for (const p of posts || []) c[formatoDoPost(p)]++;
  return c;
}

// O fim da campanha decide o tamanho da sequência de cada conta.
export function sequenciaDoFim(posts, { duracao = 7, fim = "finalizar", melhores = [] } = {}) {
  const D = Math.max(1, Number(duracao) || 7);
  const base = (posts || []).filter((p) => p.selecionado !== false);
  if (!base.length) return [];
  if (fim === "repetir" && base.length < D) return Array.from({ length: D }, (_, k) => base[k % base.length]);
  if (fim === "melhores") {
    const ids = new Set(melhores || []);
    const top = base.filter((p) => ids.has(p.id));
    const extra = top.length ? top : base.slice(-Math.max(1, Math.ceil(base.length * 0.2)));
    return [...base, ...extra];
  }
  return [...base];
}

function contagemPorDia(lista, D) {
  const contagem = new Map();
  if (!lista.length) return contagem;
  lista.forEach((_, k) => {
    const dia = Math.floor((k * D) / lista.length);
    contagem.set(dia, (contagem.get(dia) || 0) + 1);
  });
  return contagem;
}

export function horariosDaConta(lista, duracao, inicio, ritmo, entre, indiceConta = 0) {
  const D = Math.max(1, Number(duracao) || 7);
  const base = inicio instanceof Date ? inicio : new Date(inicio);
  const contagem = new Map();
  return lista.map((_, k) => {
    const dia = Math.floor((k * D) / lista.length);
    const pos = contagem.get(dia) || 0;
    contagem.set(dia, pos + 1);
    const d = new Date(+base);
    d.setDate(d.getDate() + dia);
    d.setMinutes(d.getMinutes() + pos * Number(ritmo || 0) + indiceConta * Number(entre || 0));
    return localISO(d);
  });
}

// Plano da campanha: quantos posts por dia, por conta e no fim do período.
// Não envia nada; serve para a tela e para montar o envio.
export function planejarBiblioteca(posts, contas, { duracao = 7, inicio = "", ritmoMin = 60, entre = 2, fim = "finalizar", melhores = [], agora = new Date() } = {}) {
  const erros = [];
  const avisos = [];
  const D = DURACOES.includes(Number(duracao)) ? Number(duracao) : Math.max(1, Math.min(365, Number(duracao) || 7));
  const lista = sequenciaDoFim(posts, { duracao: D, fim, melhores });
  const total = lista.length * (contas || []).length;
  if (!lista.length) erros.push("Marque pelo menos uma publicação do acervo.");
  if (!(contas || []).length) erros.push("Marque pelo menos uma conta para publicar.");
  if (Number(ritmoMin) < 1) erros.push("O intervalo entre posts precisa ser de pelo menos 1 minuto.");
  if (total > 20000) erros.push("São mais de 20.000 publicações. Divida o acervo em campanhas menores.");
  else if (total > 5000) avisos.push("Campanha longa: " + total + " publicações. O envio pode levar algumas horas.");

  const base = inicio ? new Date(String(inicio).slice(0, 16)) : new Date(+agora + 10 * 60000);
  if (!Number.isFinite(+base)) erros.push("Escolha uma data e hora válidas para o início.");
  else if (+base < +agora + 5 * 60000) erros.push("Escolha um horário pelo menos 5 minutos à frente.");

  const contagem = contagemPorDia(lista, D);
  const porDiaConta = Math.max(0, ...contagem.values());
  const dias = lista.length ? Math.floor(((lista.length - 1) * D) / lista.length) + 1 : 0;
  const porDia = porDiaConta * (contas || []).length;
  const media = dias ? Math.round((total / dias) * 10) / 10 : 0;
  const ultimoSlot = (contagem.get(dias - 1) || 1) - 1;
  const ultimaData = new Date(+base);
  ultimaData.setDate(ultimaData.getDate() + Math.max(0, dias - 1));
  ultimaData.setMinutes(ultimaData.getMinutes() + ultimoSlot * Number(ritmoMin || 0) + Math.max(0, (contas || []).length - 1) * Number(entre || 0));

  const janelaMin = Math.max(0, porDiaConta - 1) * Number(ritmoMin || 0) + Math.max(0, (contas || []).length - 1) * Number(entre || 0);
  if (janelaMin >= 20 * 60) avisos.push("Com esse ritmo, a última conta do dia passa da meia-noite. Reduza o intervalo ou o número de contas.");
  if (fim === "melhores" && !(melhores || []).length) avisos.push("Ainda não buscamos as views. No fim, repetimos os últimos 20% do acervo.");

  const semana = Array.from({ length: 7 }, (_, d) => {
    const dia = new Date(+base);
    dia.setDate(dia.getDate() + d);
    return { dia: localISO(dia).slice(0, 10), total: (contagem.get(d) || 0) * (contas || []).length };
  });

  const porConta = (contas || []).map((c) => ({ key: chaveDestino(c), usuario: c.usuario, total: lista.length, porDia: porDiaConta }));

  // Agenda dia a dia da primeira conta: é o que a tela de revisão mostra em cada prévia.
  const horarios = Number.isFinite(+base) && lista.length ? horariosDaConta(lista, D, base, ritmoMin, entre, 0) : [];
  const itens = lista.map((p, k) => ({
    post: p,
    dia: Math.floor((k * D) / lista.length),
    quando: horarios[k] || "",
    contas: (contas || []).length,
  }));
  const diasLista = Array.from({ length: dias }, (_, d) => {
    const data = new Date(+base);
    data.setDate(data.getDate() + d);
    return { dia: d, data: localISO(data).slice(0, 10), itens: itens.filter((i) => i.dia === d) };
  });

  return {
    lista,
    itens,
    diasLista,
    total,
    porDia,
    porDiaConta,
    media,
    dias,
    semana,
    porConta,
    primeira: Number.isFinite(+base) ? localISO(base) : "",
    ultima: Number.isFinite(+base) && lista.length ? localISO(ultimaData) : "",
    duracao: D,
    erros,
    avisos,
  };
}

export function legendaFinal(l, p, indiceConta = 0, ocorrencia = 0) {
  const principal = String(p.legenda || "").trim();
  const base = principal || String(l.legendaPadrao || "").trim();
  const opcoes = [base, ...(p.variacoes || []).map((t) => String(t || "").trim())].filter(Boolean);
  const texto = opcoes.length ? opcoes[(indiceConta + ocorrencia) % opcoes.length] : "";
  const completo = [texto, String(l.hashtags || "").trim()].filter(Boolean).join("\n\n");
  if (!completo) return "";
  return l.variar === false ? completo : variarLegenda(completo, { spintax: true, seed: `biblioteca/${p.id}/${indiceConta}/${ocorrencia}` });
}

// ---------- tela ----------
const cartao = (corpo, { id = "", classes = "" } = {}) => `<section class="cartao rem-secao bib-secao ${classes}"${id ? ` id="${id}"` : ""}>${corpo}</section>`;
const topo = (numero, titulo, descricao, quem = "", cor = "") =>
  `<header class="rem-secao-topo bib-topo-secao"${cor ? ` data-cor="${cor}"` : ""}><span class="rem-num">${numero}</span><div><h2>${titulo}</h2><p>${descricao}</p></div>${quem ? `<span class="bib-bot" aria-hidden="true">${mascote(quem, 40)}</span>` : ""}</header>`;
const chip = (rotulo, valor, classe = "") => `<span class="bib-chip ${classe}"><b>${valor}</b>${rotulo}</span>`;

function blocoImportar(l) {
  if (l.posts.length) return "";
  return cartao(
    `${topo("01", "Acervo", "Jogue o ZIP do perfil — o mesmo que você extrai — ou as mídias soltas. O Estúdio reconhece cada formato sozinho.", "colecao", "roxo")}
    <label class="bib-drop" data-bib-drop tabindex="0" for="bibArquivo">
      <span class="bib-drop-cena" aria-hidden="true">${mascote("upload", 96)}${mascote("colecao", 62, "hb-par")}</span>
      <b>Arraste o ZIP do perfil aqui</b>
      <small>Reels, fotos, carrosséis e Stories entram juntos. Legendas em TXT e o manifesto <code>perfil-estudio.json</code> são lidos automaticamente. Até 2 GB por ZIP.</small>
      <span class="btn prim">＋ Escolher o ZIP ou as mídias</span>
    </label>
    <input type="file" id="bibArquivo" accept=".zip,image/jpeg,image/png,video/mp4,video/quicktime" multiple hidden>
    ${l.importando ? `<p class="bib-status" role="status"><span class="bib-giro" aria-hidden="true"></span>Lendo o acervo e separando as legendas…</p>` : ""}
    ${l.avisos.length ? `<div class="bib-aviso">${l.avisos.slice(0, 4).map((a) => `<p>${esc(a)}</p>`).join("")}</div>` : ""}`
  );
}

function blocoConteudo(l) {
  const total = l.posts.length;
  const marcados = l.posts.filter((p) => p.selecionado !== false).length;
  const f = contarFormatos(l.posts);
  const paginas = Math.max(1, Math.ceil(total / 24));
  l.pagina = Math.min(Math.max(0, Number(l.pagina) || 0), paginas - 1);
  const inicio = l.pagina * 24;
  const visiveis = l.posts.slice(inicio, inicio + 24);
  const editando = l.editando && l.posts.find((p) => p.id === l.editando);
  return cartao(
    `${topo("01", "Acervo", `${marcados} de ${total} selecionada(s). Toque numa prévia para revisar a legenda de cada publicação.`, "colecao", "roxo")}
    <div class="bib-topo">
      <div class="bib-chips">
        ${chip("selecionadas", marcados, "forte")}
        ${chip("reels", f.reel)}
        ${chip("fotos", f.foto)}
        ${chip("carrosséis", f.carrossel)}
        ${chip("stories", f.story)}
      </div>
      <div class="bib-topo-acoes">
        <button type="button" class="btn sm" data-bib="selecionar-tudo">Selecionar tudo</button>
        <button type="button" class="btn sm" data-bib="selecionar-nenhuma">Limpar seleção</button>
        <button type="button" class="btn sm" data-bib="importar">Trocar acervo</button>
        <button type="button" class="btn sm perigo" data-bib="limpar">Remover</button>
      </div>
    </div>
    ${l.importando ? `<p class="bib-status" role="status"><span class="bib-giro" aria-hidden="true"></span>Lendo o acervo…</p>` : ""}
    ${l.avisos.length ? `<details class="bib-avisos"><summary>${l.avisos.length} aviso(s) da importação</summary>${l.avisos.map((a) => `<p>${esc(a)}</p>`).join("")}</details>` : ""}
    ${editando ? editorDeLegenda(editando) : ""}
    <div class="bib-grade">
      ${visiveis
        .map((p) => {
          const i = l.posts.indexOf(p);
          const formato = formatoDoPost(p);
          const primeira = p.midias[0];
          const url = primeira ? l.uris[primeira.path] : "";
          const video = /^video\//.test(primeira?.tipo || "");
          const legenda = String(p.legenda || "").trim() || String(l.legendaPadrao || "").trim();
          return `<article class="bib-post ${p.selecionado === false ? "is-off" : ""}">
            <label class="bib-check"><input type="checkbox" data-bib-post="${i}" ${p.selecionado === false ? "" : "checked"}><span aria-hidden="true">✓</span></label>
            <span class="bib-formato bib-f-${formato}">${FORMATOS[formato]?.curto || "Post"}${p.midias.length > 1 ? " · " + p.midias.length : ""}</span>
            <button type="button" class="bib-prev-btn" data-bib="editar" data-id="${esc(p.id)}" aria-label="Revisar a legenda de ${esc(p.nome || p.id)}">
              <span class="bib-prev" ${primeira ? `data-bib-midia="${esc(primeira.path)}" data-bib-tipo="${esc(primeira.tipo)}"` : ""}>${url ? midiaTag(url, primeira.tipo) : `<span class="bib-prev-espera">${mascote("media", 40)}</span>`}</span>
              ${p.midias.length > 1 ? `<span class="bib-mais">+${p.midias.length - 1}</span>` : ""}
              ${video ? `<span class="bib-play" aria-hidden="true">▷</span>` : ""}
            </button>
            <div class="bib-post-info">
              <b title="${esc(p.nome || p.id)}">${esc(p.nome || p.id)}</b>
              <p>${legenda ? esc(legenda.split("\n")[0]).slice(0, 90) : "<em>Sem legenda</em>"}</p>
              <div class="bib-post-rodape">
                <span class="bib-var">${(p.variacoes || []).length ? `${p.variacoes.length + 1} legendas` : "1 legenda"}</span>
                <button type="button" class="bib-link" data-bib="editar" data-id="${esc(p.id)}">Revisar</button>
              </div>
            </div>
          </article>`;
        })
        .join("")}
    </div>
    ${paginas > 1 ? `<div class="bib-pag">${`<button type="button" class="btn sm" data-bib="pagina" data-p="${l.pagina - 1}" ${l.pagina === 0 ? "disabled" : ""}>← Anterior</button><span>Página ${l.pagina + 1} de ${paginas}</span><button type="button" class="btn sm" data-bib="pagina" data-p="${l.pagina + 1}" ${l.pagina + 1 >= paginas ? "disabled" : ""}>Próxima →</button>`}</div>` : ""}
    <div class="bib-legenda-global">
      <div class="bib-campo"><span>Legenda para os posts sem legenda</span><textarea id="bibLegendaPadrao" rows="3" maxlength="2200" placeholder="Opcional. Cada post mantém a própria legenda; este texto só entra quando o arquivo não trouxe nenhuma.">${esc(l.legendaPadrao)}</textarea></div>
      <div class="bib-campo"><span>Hashtags da campanha</span><input id="bibHashtags" maxlength="500" value="${esc(l.hashtags)}" placeholder="#seunicho #conteudo" /></div>
      <div class="bib-hashtags"><span class="bib-rotulo">Hashtags rápidas</span><div class="bib-chips-tag">${HASHTAGS_RAPIDAS.map((h) => `<button type="button" class="bib-tag" data-bib="tag" data-tag="${esc(h)}">${esc(h)}</button>`).join("")}</div></div>
      <label class="bib-switch"><input type="checkbox" id="bibVariar" ${l.variar ? "checked" : ""} /><span><b>Variar a legenda entre as contas</b><small>Spintax {A|B} com escolha estável. Contas diferentes nunca recebem o texto idêntico.</small></span></label>
    </div>`
  );
}

function editorDeLegenda(p) {
  const variacoes = (p.variacoes || []).join("\n---\n");
  const total = String(p.legenda || "").length;
  return `<section class="bib-editor" aria-label="Editar legenda">
    <header><span class="bib-eyebrow">REVISANDO</span><b>${esc(p.nome || p.id)}</b><button type="button" class="bib-fechar" data-bib="fechar-editor" aria-label="Fechar">×</button></header>
    <label class="bib-campo"><span>Legenda principal</span><textarea id="bibEditLegenda" rows="5" maxlength="2200">${esc(p.legenda)}</textarea><small data-bib-contador>${total} / 2.200 caracteres</small></label>
    <label class="bib-campo"><span>Outras legendas <em>opcional</em></span><textarea id="bibEditVariacoes" rows="4" placeholder="Uma legenda por bloco, separadas por três traços: ---">${esc(variacoes)}</textarea><small>Com duas ou mais legendas, as contas se revezam entre elas.</small></label>
    <footer><span>${p.midias.length} mídia(s) · ${FORMATOS[formatoDoPost(p)]?.titulo || "Post"}</span><button type="button" class="btn prim" data-bib="salvar-editor">Salvar legenda</button></footer>
  </section>`;
}

function blocoOrdem(l) {
  return cartao(
    `${topo("02", "Como postar", "A ordem em que o acervo entra nas contas.", "posts", "azul")}
    <div class="bib-ordens" role="group" aria-label="Ordem do acervo">
      ${ORDENS.map(([v, t, s]) => `<button type="button" class="bib-ordem${l.ordem === v ? " ativo" : ""}" data-bib="ordem" data-v="${v}" aria-pressed="${l.ordem === v}"><b>${t}</b><small>${s}</small></button>`).join("")}
    </div>
    <div class="bib-nota"><b>As contas postam a mesma sequência, cada uma na sua vez.</b><p>Elas entram escalonadas alguns minutos para o mesmo conteúdo não sair no mesmo minuto em todos os perfis.</p></div>`
  );
}

function blocoDuracao(l, resumo) {
  return cartao(
    `${topo("03", "Duração e fim", "Quanto tempo a campanha dura e o que acontece quando o acervo acaba.", "campanha", "ouro")}
    <div class="bib-opcoes-rotulo">A campanha vai durar</div>
    <div class="bib-duracoes" role="group" aria-label="Duração da campanha">
      ${DURACOES.map((d) => `<button type="button" class="bib-duracao${Number(l.duracao) === d ? " ativo" : ""}" data-bib="duracao" data-d="${d}" aria-pressed="${Number(l.duracao) === d}"><b>${d}</b><span>dias</span></button>`).join("")}
    </div>
    <div class="bib-opcoes-rotulo">Quando o conteúdo acabar</div>
    <div class="bib-fins" role="group" aria-label="Fim da campanha">
      ${Object.entries(FINS).map(([v, f]) => `<button type="button" class="bib-fim${l.fim === v ? " ativo" : ""}" data-bib="fim" data-v="${v}" aria-pressed="${l.fim === v}"><b>${f.titulo}</b><small>${f.texto}</small></button>`).join("")}
    </div>
    ${l.fim === "melhores" ? `<div class="bib-melhores"><p>${l.melhorStatus ? esc(l.melhorStatus) : "Buscamos as views dos últimos 30 dias para escolher o que repetir."}</p><button type="button" class="btn sm" data-bib="melhores" ${l.buscando ? "disabled" : ""}>${l.buscando ? "Buscando views…" : "Buscar os melhores"}</button></div>` : ""}
    ${resumo && !resumo.erros.length ? `<p class="bib-resumo-linha">${resumo.total} publicações no total · <b>${resumo.porDia} por dia</b> somando as contas · termina em ${dataCurta(resumo.ultima)}</p>` : ""}`
  );
}

function blocoRitmo(l) {
  return cartao(
    `${topo("04", "Ritmo", "O espaço entre as contas e entre os posts da mesma conta.", "tracker", "agua")}
    <div class="bib-opcoes-rotulo">Intervalo entre contas</div>
    <div class="bib-ritmos" role="group" aria-label="Intervalo entre contas">
      ${ENTRE_CONTAS.map((m) => `<button type="button" class="bib-ritmo${Number(l.entre) === m ? " ativo" : ""}" data-bib="entre" data-v="${m}" aria-pressed="${Number(l.entre) === m}">${m === 0 ? "Mesmo minuto" : `${m} min`}</button>`).join("")}
    </div>
    <div class="bib-opcoes-rotulo">Intervalo entre posts da mesma conta</div>
    <div class="bib-ritmos" role="group" aria-label="Intervalo entre posts">
      ${RITMOS.map((m) => `<button type="button" class="bib-ritmo${Number(l.ritmo) === m ? " ativo" : ""}" data-bib="ritmo" data-v="${m}" aria-pressed="${Number(l.ritmo) === m}">${tempoLegivel(m)}</button>`).join("")}
    </div>
    <div class="bib-nota bib-nota--leve"><b>Uma sequência por conta.</b><p>Cada conta recebe o acervo completo na própria agenda. O envio é um post por vez, com a mídia preparada fora do Instagram.</p></div>`
  );
}

function blocoTeste(l) {
  return cartao(
    `${topo("05", "Teste ou normal", "O Reel de teste começa fora dos seguidores e mede o interesse antes de abrir.", "reel", "vermelho")}
    <div class="bib-teste" role="group" aria-label="Como publicar os Reels">
      ${[["normal", "Normal", "Vai para seguidores e Explorar."], ["teste", "Teste", "Público inicial de não seguidores."], ["alternar", "Alternar", "Uma conta de teste, uma normal."]]
        .map(([v, t, s]) => `<button type="button" class="bib-teste-item${l.teste === v ? " ativo" : ""}" data-bib="teste" data-v="${v}" aria-pressed="${l.teste === v}"><b>${t}</b><small>${s}</small></button>`)
        .join("")}
    </div>
    <div class="bib-teste-graduacao">
      <span class="bib-opcoes-rotulo">Compartilhar o teste com seguidores</span>
      <div class="bib-ritmos">
        <button type="button" class="bib-ritmo${l.graduacao !== "SS_PERFORMANCE" ? " ativo" : ""}" data-bib="graduacao" data-v="MANUAL">Só quando eu decidir</button>
        <button type="button" class="bib-ritmo${l.graduacao === "SS_PERFORMANCE" ? " ativo" : ""}" data-bib="graduacao" data-v="SS_PERFORMANCE">O Instagram decide pelo desempenho</button>
      </div>
    </div>
    <p class="ajuda">A disponibilidade depende da conta e da aprovação do Instagram. Um teste recusado não vira Reel normal sozinho.</p>`
  );
}

function blocoCamuflagem(l) {
  const videos = l.posts.filter((p) => p.selecionado !== false && p.midias.some((m) => /^video\//.test(m.tipo))).length;
  const niveis = [
    ["off", "Sem camuflagem", "Sobe o arquivo exatamente como saiu do ZIP."],
    ["leve", "Leve", "Zoom de 3%, ruído fino e áudio micro-ajustado. Nada aparece na tela."],
    ["media", "Média", "Zoom, ruído, cor e um selo pixelado discreto no canto."],
    ["forte", "Forte", "Tudo da média, espelhado e com o selo maior."],
  ];
  return cartao(
    `${topo("06", "Camuflagem dos vídeos", `${videos} vídeo(s) selecionado(s) passam pelo filtro antes de subir.`, "media", "rosa")}
    <div class="bib-camufla" role="group" aria-label="Camuflagem dos vídeos">
      ${niveis.map(([v, t, s]) => `<button type="button" class="bib-camufla-item${l.camuflar === v ? " ativo" : ""}" data-bib="camuflar" data-v="${v}" aria-pressed="${l.camuflar === v}"><b>${t}</b><small>${s}</small></button>`).join("")}
    </div>
    <div class="bib-nota bib-nota--leve"><b>O conteúdo continua visível e nítido.</b><p>Cada vídeo é recodificado com o filtro escolhido — o suficiente para o arquivo não bater com o original, mantendo a imagem limpa para quem assiste.</p></div>`
  );
}

function blocoContas(l, S) {
  const { ativas, fora } = todasContasInstagram(S);
  const marcadas = new Set(l.destinos || []);
  const selecionadas = ativas.filter((c) => marcadas.has(`${c.integracao}/${c.conta}`));
  return cartao(
    `${topo("06", "Todas as contas", `${selecionadas.length} de ${ativas.length} conta(s) marcada(s). Cada uma recebe a sequência completa.`, "contas", "laranja")}
    ${ativas.length
      ? `<div class="bib-contas-topo"><button type="button" class="btn sm" data-bib="contas-todas">Marcar todas</button><button type="button" class="btn sm" data-bib="contas-nenhuma">Limpar</button></div>
        <div class="rem-contas bib-contas">${ativas
          .map((c, i) => {
            const chave = `${c.integracao}/${c.conta}`;
            const teste = marcadas.has(chave) && trialDaConta(l.teste, i);
            return `<label class="rem-conta${marcadas.has(chave) ? " ativa" : ""}"><input type="checkbox" data-bib-conta value="${esc(chave)}"${marcadas.has(chave) ? " checked" : ""} /><span class="rem-av">${c.foto ? `<img src="${esc(c.foto)}" alt="">` : esc(String(c.usuario).slice(0, 1).toUpperCase())}</span><span class="rem-conta-texto"><b>@${esc(c.usuario)}</b><small>${esc(c.integracaoNome || "Instagram conectado")}${teste ? " · Reel de teste" : ""}</small></span></label>`;
          })
          .join("")}</div>
        ${fora.length ? `<p class="bib-fora">${fora.length} conta(s) fora da campanha: ${fora.map((c) => `@${esc(c.usuario)} (${esc(c.motivo)})`).join(" · ")}</p>` : ""}`
      : `<div class="rem-vazio"><b>Nenhuma conta ativa disponível.</b><p>Conecte um Instagram em Integrações para a Biblioteca encontrar as contas.</p><a class="btn prim sm" href="#integracoes">Conectar uma conta →</a></div>`}`
  );
}

function planoDe(l, S) {
  const contas = contasDoLote(l, S);
  const posts = l.posts.filter((p) => p.selecionado !== false);
  try {
    const r = planejarBiblioteca(posts, contas, { duracao: l.duracao, inicio: l.modo === "agora" ? "" : l.inicio, ritmoMin: l.ritmo, entre: l.entre, fim: l.fim, melhores: l.melhores });
    return { r, contas, posts, pronto: !!posts.length && !!contas.length && !r.erros.length };
  } catch (e) {
    return { r: { erros: [e.message], avisos: [], total: 0, porDia: 0, porDiaConta: 0, media: 0, dias: 0, porConta: [], semana: [], itens: [], diasLista: [], primeira: "", ultima: "" }, contas, posts, pronto: false };
  }
}

// Barra fixa do rodapé da montagem: o resumo de verdade fica na tela seguinte.
function barraProximo(l, { r, contas, posts, pronto }) {
  const falta = !posts.length ? "Jogue o ZIP do acervo" : !contas.length ? "Marque as contas" : (r.erros[0] || "");
  return `<div class="bib-prox">
    <div class="bib-prox-info">
      <span class="eyebrow">Campanha</span>
      <b>${posts.length} conteúdo${posts.length === 1 ? "" : "s"} · ${contas.length} conta${contas.length === 1 ? "" : "s"} · ${r.dias} dia${r.dias === 1 ? "" : "s"}</b>
      <small>${pronto ? `${r.total} publicações até ${dataCurta(r.ultima)}` : esc(falta)}</small>
    </div>
    <button type="button" class="btn prim bib-prox-btn" data-bib="proximo" ${pronto ? "" : "disabled"}>Próximo: revisar a campanha →</button>
  </div>`;
}

// ---------- tela de revisão ----------
function cartaoRev(corpo, cor) {
  return `<section class="bib-painel" style="--bib-cor:${cor}">${corpo}</section>`;
}

function itemRev(item, l) {
  const p = item.post;
  const formato = formatoDoPost(p);
  const primeira = p.midias[0];
  const url = primeira ? l.uris[primeira.path] : "";
  const video = /^video\//.test(primeira?.tipo || "");
  const legenda = String(p.legenda || "").trim() || String(l.legendaPadrao || "").trim();
  const hora = item.quando ? String(item.quando).split("T")[1] : "—";
  return `<article class="bib-cartao">
    <div class="bib-cartao-midia" ${primeira ? `data-bib-midia="${esc(primeira.path)}" data-bib-tipo="${esc(primeira.tipo)}" data-bib-controles="1"` : ""}>
      ${url ? midiaTag(url, primeira?.tipo, true) : `<span class="bib-prev-espera">${mascote("media", 32)}</span>`}
      <span class="bib-cartao-formato bib-f-${formato}">${FORMATOS[formato]?.curto || "Post"}</span>
      <span class="bib-cartao-hora">${esc(hora)}</span>
      ${p.midias.length > 1 ? `<span class="bib-cartao-mais">+${p.midias.length - 1}</span>` : ""}
      ${video ? `<span class="bib-cartao-play" aria-hidden="true">▷</span>` : ""}
    </div>
    <div class="bib-cartao-legenda">
      <b>${esc(p.nome || p.id)}</b>
      <p>${legenda ? esc(legenda) : "<em>Sem legenda</em>"}</p>
      ${item.contas > 1 ? `<small>${item.contas} contas</small>` : ""}
    </div>
  </article>`;
}

function telaRevisao(l, S) {
  const { r, contas, posts, pronto } = planoDe(l, S);
  const maior = Math.max(1, ...r.semana.map((d) => d.total));
  const todos = r.diasLista.filter((d) => d.itens.length);
  const dias = l.verTodos ? todos : todos.slice(0, 4);
  const mostrando = dias.reduce((n, d) => n + d.itens.length, 0);
  const contagem = contarFormatos(posts);
  const testes = quantosTeste(l.teste, contas.length);
  return `<div class="rem bib bib-rev" data-reels-massa>
    <button type="button" class="bib-voltar" data-bib="voltar">← Ajustar a campanha</button>
    <header class="bib-rev-cabeca">
      <div>
        <span class="eyebrow">Revisão · tudo pronto</span>
        <h1>Campanha<span>.</span></h1>
        <p>${posts.length} conteúdo${posts.length === 1 ? "" : "s"} na Biblioteca, ${contas.length} conta${contas.length === 1 ? "" : "s"} marcada${contas.length === 1 ? "" : "s"}, ${r.dias} dia${r.dias === 1 ? "" : "s"} de calendário. Confira a agenda antes de soltar.</p>
      </div>
      <div class="bib-rev-cena" aria-hidden="true">${cenaHeroi("campanha", "contas", pronto ? "Tudo no lugar." : "Falta um detalhe.")}</div>
    </header>

    ${cartaoRev(
      `<div class="bib-hero">
        <div class="bib-hero-fala">
          <span class="eyebrow">Resumo da campanha</span>
          <h2>${r.total}<small>publicações</small></h2>
          <p>${posts.length} conteúdo${posts.length === 1 ? "" : "s"} em ${contas.length} conta${contas.length === 1 ? "" : "s"}, ${r.porDia} post${r.porDia === 1 ? "" : "s"} por dia somando todos os perfis.</p>
          <div class="bib-hero-bots" aria-hidden="true">${mascote("campanha", 74, "hb-grande")}${mascote("views", 52, "hb-par")}${mascote("contas", 40, "hb-par")}</div>
        </div>
        <div class="bib-hero-num">
          <div style="--tile:#9b86ff"><span class="bib-tile-bot">${mascote("posts", 26)}</span><b>${r.porDia}</b><span>posts por dia<small>somando as contas</small></span></div>
          <div style="--tile:#5b9dff"><span class="bib-tile-bot">${mascote("colecao", 26)}</span><b>${r.total}</b><span>no total<small>até o fim do período</small></span></div>
          <div style="--tile:#2bb24c"><span class="bib-tile-bot">${mascote("contas", 26)}</span><b>${r.porDiaConta}</b><span>por conta/dia<small>${r.dias} dias</small></span></div>
          <div style="--tile:#ff8a41"><span class="bib-tile-bot">${mascote("reel", 26)}</span><b>${contagem.reel + contagem.foto + contagem.carrossel}</b><span>no feed<small>${contagem.story} stories</small></span></div>
        </div>
        <div class="bib-hero-grafico">
          <div class="bib-hero-grafico-topo"><span>Primeiros sete dias</span><b>${r.total} posts</b></div>
          <div class="bib-semana" aria-label="Primeiros sete dias">${r.semana.map((d) => `<div><i style="height:${Math.round((d.total / maior) * 100)}%"></i><b>${d.total}</b><span>${d.dia.slice(8)}/${d.dia.slice(5, 7)}</span></div>`).join("")}</div>
          <div class="bib-hero-datas">
            <p><span>Primeira publicação</span><b>${dataCurta(r.primeira)}</b></p>
            <p><span>Última publicação</span><b>${dataCurta(r.ultima)}</b></p>
            <p><span>Ritmo</span><b>${tempoLegivel(l.ritmo)} entre posts · ${l.entre} min entre contas</b></p>
            <p><span>Modo</span><b>${l.teste === "normal" ? "Normal" : l.teste === "teste" ? "Reel de teste" : "Alternando teste e normal"}${testes ? ` · ${testes} conta(s) em teste` : ""}</b></p>
          </div>
        </div>
      </div>`,
      "#9b86ff"
    )}

    <div class="bib-rev-grade">
      ${cartaoRev(
        `<header class="bib-painel-topo"><div><span class="eyebrow">Agenda</span><h2>O que sai em cada dia</h2></div><span class="bib-bot">${mascote("tracker", 40)}</span></header>
        <div class="bib-dias">
          ${dias
            .map(
              (d) => `<div class="bib-dia">
              <div class="bib-dia-topo"><b>${d.data.slice(8)}/${d.data.slice(5, 7)}</b><span>${d.itens.length} post${d.itens.length === 1 ? "" : "s"} por conta · ${d.itens.length * contas.length} no total</span></div>
              <div class="bib-dia-lista">${d.itens.slice(0, 24).map((i) => itemRev(i, l)).join("")}${d.itens.length > 24 ? `<p class="bib-resto">+${d.itens.length - 24} publicação(ões) neste dia</p>` : ""}</div>
            </div>`
            )
            .join("")}
        </div>
        ${dias.length < todos.length ? `<button type="button" class="btn sm bib-vermais" data-bib="ver-todos">Ver os ${todos.length} dias →</button>` : ""}
        <p class="bib-rodape-nota">Prévias de ${mostrando} publicação(ões) da primeira conta. As outras contas recebem a mesma sequência, ${l.entre === 0 ? "no mesmo minuto" : `${l.entre} min depois`}.</p>`,
        "#5b9dff"
      )}

      <div class="bib-rev-col">
        ${cartaoRev(
          `<header class="bib-painel-topo"><div><span class="eyebrow">Contas</span><h2>Quem publica</h2></div><span class="bib-bot">${mascote("contas", 40)}</span></header>
          <div class="bib-rev-contas">${contas
            .map((c, i) => `<div class="bib-rev-conta"><span class="rem-av">${c.foto ? `<img src="${esc(c.foto)}" alt="">` : esc(String(c.usuario).slice(0, 1).toUpperCase())}</span><span><b>@${esc(c.usuario)}</b><small>${trialDaConta(l.teste, i) ? "Reel de teste" : "Publicação normal"} · ${r.porDiaConta} posts/dia</small></span><em>${r.total / Math.max(1, contas.length)}</em></div>`)
            .join("")}</div>`,
          "#ff8a41"
        )}
        ${cartaoRev(
          `<header class="bib-painel-topo"><div><span class="eyebrow">Acervo</span><h2>Formatos na fila</h2></div><span class="bib-bot">${mascote("colecao", 40)}</span></header>
          <div class="bib-rev-formatos">
            ${Object.entries(contagem)
              .filter(([, n]) => n)
              .map(([f, n]) => `<div><i class="bib-ponto bib-f-${f}"></i><b>${n}</b><span>${FORMATOS[f].titulo}${n > 1 ? "s" : ""}</span></div>`)
              .join("")}
          </div>
          <dl class="bib-rev-lista">
            <div><dt>Ordem</dt><dd>${ORDENS.find((o) => o[0] === l.ordem)?.[1] || "Como veio"}</dd></div>
            <div><dt>Fim da campanha</dt><dd>${FINS[l.fim]?.titulo || "Finalizar"}</dd></div>
            <div><dt>Legendas</dt><dd>${l.variar ? "Variando por conta" : "Iguais em todas as contas"}</dd></div>
            <div><dt>Camuflagem</dt><dd>${({ off: "Sem camuflagem", leve: "Leve", media: "Média", forte: "Forte" })[l.camuflar] || "Leve"}</dd></div>
            <div><dt>Hashtags</dt><dd>${l.hashtags ? esc(l.hashtags) : "Nenhuma"}</dd></div>
          </dl>`,
          "#9b86ff"
        )}
        ${cartaoRev(
          `<header class="bib-painel-topo"><div><span class="eyebrow">Envio</span><h2>Começar</h2></div><span class="bib-bot">${mascote("upload", 40)}</span></header>
          <div class="rem-modo" role="group" aria-label="Quando começar">
            <button type="button" class="${l.modo === "agora" ? "ativo" : ""}" data-bib="modo" data-m="agora" aria-pressed="${l.modo === "agora"}">Começar agora</button>
            <button type="button" class="${l.modo === "agendar" ? "ativo" : ""}" data-bib="modo" data-m="agendar" aria-pressed="${l.modo === "agendar"}">Escolher data</button>
          </div>
          ${l.modo === "agendar" ? `<label class="bib-campo bib-campo--inicio"><span>Primeira publicação</span><input type="datetime-local" id="bibInicio" value="${esc(l.inicio || "")}" /></label>` : `<p class="bib-dica">O primeiro post sai em alguns minutos; os outros já entram agendados.</p>`}
          ${r.erros.map((e) => `<p class="rem-erro" role="alert">${esc(e)}</p>`).join("")}
          ${r.avisos.length ? `<p class="bib-aviso-linha" role="status">${esc(r.avisos[0])}</p>` : ""}
          ${l.erro ? `<p class="rem-erro" role="alert">${esc(l.erro)}</p>` : ""}
          ${l.progresso ? `<div class="bib-progresso" role="status"><span data-bib-progresso>${esc(l.progresso)}</span><i class="bib-barra"><b data-bib-barra style="width:${pctDoProgresso(l.progresso)}%"></b></i></div>` : ""}
          ${l.resultado ? `<div class="rem-resultado" role="status"><b>${l.resultado.ok} publicada(s) · ${l.resultado.erros?.length || 0} com erro</b>${(l.resultado.erros || []).slice(0, 4).map((x) => `<small class="erro">${esc(x)}</small>`).join("")}${(l.resultado.indisponiveis || []).slice(0, 3).map((x) => `<small class="erro">${esc(x)}</small>`).join("")}</div>` : ""}
          <button type="button" class="btn prim bib-soltar" data-bib="publicar" ${l.publicando || !pronto ? "disabled" : ""}>${l.publicando ? "Programando…" : l.modo === "agora" ? "Começar a campanha" : "Agendar a campanha"}</button>
          <small class="rem-rodape-dica">Mantenha esta aba aberta até o envio terminar. As publicações ficam agendadas no servidor.</small>`,
          "#2bb24c"
        )}
      </div>
    </div>
  </div>`;
}

export function vReelsMassa(S) {
  const l = loteDe(S);
  const todas = contasInstagram(S).map((c) => `${c.integracao}/${c.conta}`);
  if (!Array.isArray(l.destinos)) l.destinos = todas;
  if (!l.ordemOriginal && l.posts.length) l.ordemOriginal = [...l.posts];
  const plano = planoDe(l, S);
  const resumo = plano.r;
  if (l.posts.length && l.etapa === "revisao") return telaRevisao(l, S);
  return `<div class="rem bib" data-reels-massa>
    <header class="rem-cabeca bib-cabeca">
      <div class="rem-cabeca-texto">
        <span class="eyebrow">Publicar · acervo completo</span>
        <h1>Biblioteca<span>.</span></h1>
        <p>Jogue o ZIP do perfil e o Estúdio faz o resto: reconhece Reels, fotos, carrosséis e Stories, separa as legendas e distribui tudo entre as contas no ritmo que você escolher.</p>
        <div class="rem-cabeca-chips"><span>ZIP do perfil</span><span>Reels</span><span>Fotos</span><span>Carrosséis</span><span>Stories</span><span>Várias legendas</span></div>
      </div>
      <div class="rem-cabeca-cena" aria-hidden="true">${cenaHeroi("colecao", "upload", "Joga o ZIP aqui.")}</div>
    </header>
    <div class="bib-palco">
      ${blocoImportar(l)}
      ${l.posts.length ? blocoConteudo(l) : ""}
      <div class="bib-duplas">
        ${blocoOrdem(l)}
        ${blocoDuracao(l, resumo)}
        ${blocoRitmo(l)}
        ${blocoTeste(l)}
      </div>
      ${l.posts.length ? blocoCamuflagem(l) : ""}
      ${blocoContas(l, S)}
    </div>
    ${l.posts.length ? barraProximo(l, plano) : ""}
  </div>`;
}

function midiaTag(url, tipo, controles = false) {
  return /^video\//.test(tipo || "")
    ? `<video src="${esc(url)}" muted playsinline preload="metadata"${controles ? " controls" : ""}></video>`
    : `<img src="${esc(url)}" alt="" loading="lazy">`;
}

const pctDoProgresso = (texto) => {
  const m = String(texto || "").match(/^(\d+)\/(\d+)/);
  if (!m) return 8;
  return Math.max(3, Math.min(100, Math.round((Number(m[1]) / Math.max(1, Number(m[2]))) * 100)));
};


// ---------- interação ----------
function lerArquivos(l, files) {
  return Array.from(files || []).filter((f) => /\.(zip|jpe?g|png|mp4|mov|m4v)$/i.test(f.name));
}

async function importarAcervo(l, files, render) {
  const aceitos = lerArquivos(l, files);
  if (!aceitos.length) {
    l.erro = "Use o ZIP do perfil ou arquivos JPG, PNG, MP4 e MOV.";
    render();
    return;
  }
  if (l.importando) return;
  l.importando = true;
  l.erro = "";
  l.avisos = [];
  render();
  try {
    const d = await importarBiblioteca(aceitos);
    for (const url of Object.values(l.uris || {})) {
      try {
        URL.revokeObjectURL(url);
      } catch {}
    }
    l.uris = {};
    l.fonte = d;
    l.fonteId = `biblioteca-${Date.now().toString(36)}`;
    l.posts = (d.posts || []).map((p, i) => {
      const base = String((p.midias || [])[0] || "").split("/").pop().replace(/\.[^.]+$/, "");
      return {
      id: "post-" + (i + 1),
      nome: base || "Post " + (i + 1),
      tipo: p.tipo === "story" ? "story" : "post",
      legenda: String(p.legenda || ""),
      variacoes: Array.isArray(p.variacoes) ? p.variacoes.slice(0, 20) : [],
      midias: (p.midias || []).map((path) => ({ path, nome: String(path).split("/").pop(), tipo: tipoDeMidia(String(path)) })),
      selecionado: p.incompleto ? false : true,
      incompleto: !!p.incompleto,
      data: p.data,
      };
    });
    l.ordemOriginal = [...l.posts];
    l.avisos = d.avisos || [];
    l.camuflados = {};
    l.pagina = 0;
    l.editando = "";
    l.melhores = [];
    l.melhorStatus = "";
    l.resultado = null;
    l.erro = "";
  } catch (e) {
    l.erro = e.message;
  } finally {
    l.importando = false;
    render();
  }
}

function reordenar(l, modo) {
  const base = l.ordemOriginal || l.posts;
  l.ordem = modo;
  l.posts = modo === "original" ? [...base] : organizarPosts([...base], modo === "alternado" ? "misturar" : modo);
  l.pagina = 0;
}

async function buscarMelhores(l, api, render) {
  if (l.buscando) return;
  l.buscando = true;
  l.melhorStatus = "";
  render();
  try {
    const { contas = [] } = await api("dashboard/contas");
    const fila = contas.filter((c) => String(c.rede).toLowerCase() === "instagram");
    const publicados = [];
    let falhas = 0;
    await Promise.all(
      [0, 1].map(async () => {
        for (let c = fila.shift(); c; c = fila.shift()) {
          try {
            const d = await api("dashboard/conta", { metodo: "POST", corpo: { integracao: c.integracao, conta: c.conta, periodo: "30d" } });
            if (d.erro) falhas++;
            publicados.push(...(d.posts || []));
          } catch {
            falhas++;
          }
        }
      })
    );
    const casados = casarDesempenho(l.posts.filter((p) => p.selecionado !== false), publicados);
    const top = escolherMelhores(casados, "top", Math.max(1, Math.ceil(l.posts.length * 0.1)));
    l.melhores = top.map((x) => x.id);
    l.melhorStatus = !casados.length
      ? "Nenhuma publicação deste acervo apareceu nos últimos 30 dias. No fim, repetimos os últimos 20% do acervo." + (falhas ? ` ${falhas} conta(s) não responderam.` : "")
      : !top.length
        ? "Nenhuma publicação passou do corte. Repetimos os últimos 20% do acervo."
        : `${top.length} publicação(ões) marcada(s) para repetir no fim.${falhas ? ` ${falhas} conta(s) não responderam.` : ""}`;
  } catch (e) {
    l.melhorStatus = "Não consegui buscar as views: " + e.message;
  } finally {
    l.buscando = false;
    render();
  }
}

function atualizarProgresso(l) {
  const el = document.querySelector("[data-bib-progresso]");
  if (el) el.textContent = l.progresso;
  const barra = document.querySelector("[data-bib-barra]");
  if (barra) barra.style.width = pctDoProgresso(l.progresso) + "%";
}

export function montarReelsMassa(S, api, render, aviso) {
  const l = loteDe(S);
  H.api = api;
  const raiz = document.querySelector("[data-reels-massa]");
  if (raiz) hidratar(l, raiz);
  if (!raiz || raiz === H.raiz) return;
  H.raiz = raiz;

  const recarregar = () => render();

  raiz.addEventListener("click", async (evento) => {
    const alvo = evento.target.closest("[data-bib]");
    if (!alvo || !raiz.contains(alvo)) return;
    const acao = alvo.dataset.bib;
    if (acao === "importar") {
      raiz.querySelector("#bibArquivo")?.click();
      return;
    }
    if (acao === "proximo") {
      l.etapa = "revisao";
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (acao === "voltar") {
      l.etapa = "setup";
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (acao === "ver-todos") {
      l.verTodos = true;
      render();
      return;
    }
    if (acao === "camuflar") {
      l.camuflar = ["off", "leve", "media", "forte"].includes(alvo.dataset.v) ? alvo.dataset.v : "leve";
      l.camuflados = {};
      render();
      return;
    }
    if (acao === "limpar") {
      for (const url of Object.values(l.uris || {})) {
        try {
          URL.revokeObjectURL(url);
        } catch {}
      }
      Object.assign(l, novoLote(), { chave: l.chave, destinos: contasInstagram(S).map((c) => `${c.integracao}/${c.conta}`) });
      render();
      return;
    }
    if (acao === "tag") {
      const campo = raiz.querySelector("#bibHashtags");
      const tag = alvo.dataset.tag || "";
      if (campo) {
        const atual = campo.value.trim();
        if (!atual.split(/\s+/).includes(tag)) campo.value = atual ? `${atual} ${tag}` : tag;
        l.hashtags = campo.value;
        campo.focus();
      }
      return;
    }
    if (acao === "editar") {
      const p = l.posts.find((x) => x.id === alvo.dataset.id);
      if (!p) return;
      l.editando = p.id;
      l.editLegenda = p.legenda;
      l.editVariacoes = (p.variacoes || []).join("\n---\n");
      render();
      setTimeout(() => raiz.querySelector("#bibEditLegenda")?.focus(), 30);
      return;
    }
    if (acao === "fechar-editor") {
      l.editando = "";
      render();
      return;
    }
    if (acao === "salvar-editor") {
      const p = l.posts.find((x) => x.id === l.editando);
      if (p) {
        p.legenda = l.editLegenda;
        p.variacoes = String(l.editVariacoes || "")
          .split(/\n\s*---\s*\n/)
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 20);
      }
      l.editando = "";
      render();
      return;
    }
    if (acao === "selecionar-tudo" || acao === "selecionar-nenhuma") {
      l.posts.forEach((p) => (p.selecionado = acao === "selecionar-tudo"));
      render();
      return;
    }
    if (acao === "ordem") {
      reordenar(l, alvo.dataset.v || "original");
      render();
      return;
    }
    if (acao === "duracao") {
      l.duracao = Number(alvo.dataset.d) || 7;
      render();
      return;
    }
    if (acao === "fim") {
      l.fim = FINS[alvo.dataset.v] ? alvo.dataset.v : "finalizar";
      render();
      return;
    }
    if (acao === "ritmo") {
      l.ritmo = Number(alvo.dataset.v) || 60;
      render();
      return;
    }
    if (acao === "entre") {
      l.entre = Number(alvo.dataset.v) || 0;
      render();
      return;
    }
    if (acao === "modo") {
      l.modo = alvo.dataset.m === "agendar" ? "agendar" : "agora";
      render();
      return;
    }
    if (acao === "teste") {
      l.teste = ["normal", "teste", "alternar"].includes(alvo.dataset.v) ? alvo.dataset.v : "normal";
      render();
      return;
    }
    if (acao === "graduacao") {
      l.graduacao = alvo.dataset.v === "SS_PERFORMANCE" ? "SS_PERFORMANCE" : "MANUAL";
      render();
      return;
    }
    if (acao === "contas-todas" || acao === "contas-nenhuma") {
      l.destinos = acao === "contas-todas" ? contasInstagram(S).map((c) => `${c.integracao}/${c.conta}`) : [];
      render();
      return;
    }
    if (acao === "pagina") {
      l.pagina = Math.max(0, Number(alvo.dataset.p) || 0);
      render();
      return;
    }
    if (acao === "melhores") {
      await buscarMelhores(l, api, render);
      return;
    }
    if (acao === "publicar") {
      try {
        await publicarLote(S, api, { aviso, render });
      } catch (e) {
        l.erro = e.message;
        aviso?.(e.message, true);
        render();
      }
    }
  });

  raiz.addEventListener("input", (evento) => {
    const t = evento.target;
    if (t.id === "bibLegendaPadrao") l.legendaPadrao = t.value;
    else if (t.id === "bibHashtags") l.hashtags = t.value;
    else if (t.id === "bibInicio") l.inicio = t.value;
    else if (t.id === "bibEditLegenda") {
      l.editLegenda = t.value;
      const c = raiz.querySelector("[data-bib-contador]");
      if (c) c.textContent = `${t.value.length} / 2.200 caracteres`;
      const previa = raiz.querySelector("[data-bib-caption-preview]");
      if (previa) previa.textContent = t.value;
    } else if (t.id === "bibEditVariacoes") l.editVariacoes = t.value;
  });

  raiz.addEventListener("change", async (evento) => {
    const t = evento.target;
    if (t.id === "bibArquivo") {
      if (t.files?.length) await importarAcervo(l, t.files, render);
      return;
    }
    if (t.matches("[data-bib-post]")) {
      const i = Number(t.dataset.bibPost);
      if (l.posts[i]) l.posts[i].selecionado = t.checked;
      t.closest(".bib-post")?.classList.toggle("is-off", !t.checked);
      render();
      return;
    }
    if (t.matches("[data-bib-conta]")) {
      const chave = t.value;
      const atual = new Set(l.destinos || []);
      if (t.checked) atual.add(chave);
      else atual.delete(chave);
      l.destinos = [...atual];
      t.closest(".rem-conta")?.classList.toggle("ativa", t.checked);
      render();
      return;
    }
    if (t.id === "bibVariar") l.variar = t.checked;
  });

  raiz.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape" && l.editando) {
      l.editando = "";
      render();
    }
  });

  raiz.addEventListener("dragover", (evento) => {
    if (evento.target.closest("[data-bib-drop]")) {
      evento.preventDefault();
      evento.dataTransfer.dropEffect = "copy";
    }
  });
  raiz.addEventListener("drop", (evento) => {
    if (!evento.target.closest("[data-bib-drop]")) return;
    evento.preventDefault();
    if (!l.importando && evento.dataTransfer.files.length) void importarAcervo(l, evento.dataTransfer.files, render);
  });
}

function hidratar(l, raiz) {
  if (!l.fonte?.abrir) return;
  const alvos = [...raiz.querySelectorAll("[data-bib-midia]")].filter((el) => !el.dataset.pronto);
  if (!alvos.length) return;
  let i = 0;
  const proximo = async () => {
    while (i < alvos.length) {
      const el = alvos[i++];
      const path = el.dataset.bibMidia;
      const tipo = el.dataset.bibTipo || "";
      try {
        let url = l.uris[path];
        if (!url) {
          const f = await l.fonte.abrir(path);
          url = URL.createObjectURL(f);
          l.uris[path] = url;
        }
        el.innerHTML = midiaTag(url, tipo, el.dataset.bibControles === "1");
        el.dataset.pronto = "1";
      } catch {
        el.innerHTML = `<span class="bib-falha">Sem prévia</span>`;
        el.dataset.pronto = "1";
      }
    }
  };
  Promise.all([0, 1, 2, 3].map(proximo)).catch(() => {});
}

// ---------- camuflagem ----------
// O arquivo do ZIP vira outro arquivo antes de subir. Fica em cache por caminho,
// porque a mesma mídia pode ir para várias contas.
async function abrirCamuflado(l, nome) {
  const original = await l.fonte.abrir(nome);
  const video = /\.(mp4|mov|m4v)$/i.test(String(nome));
  if (l.camuflar === "off" || !video) return original;
  const pronto = l.camuflados?.[nome];
  if (pronto) return pronto;
  const arquivo = String(nome).split("/").pop();
  l.progresso = `Camuflando ${arquivo}…`;
  atualizarProgresso(l);
  const r = await fetch(`/api/midia/camuflar?nivel=${encodeURIComponent(l.camuflar)}&nome=${encodeURIComponent(arquivo)}`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": original.type || "video/mp4", "x-estudio": "1" },
    body: original,
  });
  if (!r.ok) {
    const texto = await r.text().catch(() => "");
    let mensagem = texto;
    try {
      mensagem = JSON.parse(texto).erro || texto;
    } catch {}
    throw Error(`Não consegui camuflar ${arquivo}: ${mensagem || r.status}`);
  }
  const blob = await r.blob();
  if (!blob.size || blob.size < 1024 || !/^video\//.test(blob.type)) throw Error(`A camuflagem de ${arquivo} voltou vazia.`);
  const novo = new File([blob], `${arquivo.replace(/\.[^.]+$/, "")}.mp4`, { type: "video/mp4" });
  l.camuflados = l.camuflados || {};
  l.camuflados[nome] = novo;
  return novo;
}

// ---------- envio ----------
export async function publicarLote(S, api, { aviso = () => {}, render = () => {} } = {}) {
  const l = loteDe(S);
  if (l.publicando) return;
  const contas = contasDoLote(l, S);
  const posts = l.posts.filter((p) => p.selecionado !== false && !p.incompleto);
  if (!l.fonte || !l.posts.length) throw Error("Importe o ZIP do perfil primeiro.");
  if (!posts.length) throw Error("Marque pelo menos uma publicação do acervo.");
  if (!contas.length) throw Error("Marque pelo menos uma conta para publicar.");
  if (l.fim === "melhores" && !l.melhores.length) {
    try {
      await buscarMelhores(l, api, render);
    } catch {}
  }
  const opcoes = { duracao: l.duracao, inicio: l.modo === "agora" ? "" : l.inicio, ritmoMin: l.ritmo, entre: l.entre, fim: l.fim, melhores: l.melhores };
  const r = planejarBiblioteca(posts, contas, opcoes);
  if (r.erros.length) throw Error(r.erros[0]);
  const base = new Date(r.inicio);
  l.publicando = true;
  l.erro = "";
  l.resultado = null;
  l.progresso = "Conferindo as contas…";
  render();

  const configs = new Map();
  const indisponiveis = [];
  const alvos = [];
  try {
    for (const conta of contas) {
      try {
        const cfg = await api("estado", { cabecalhos: { "x-estudio-integracao": conta.integracao, "x-estudio-conta": conta.conta } });
        if (!cfg?.agora) throw Error("sem resposta do servidor");
        configs.set(`${conta.integracao}/${conta.conta}`, cfg);
        alvos.push(conta);
      } catch (e) {
        indisponiveis.push(`@${conta.usuario}: ${e.message}`);
      }
    }
    if (!alvos.length) throw Error("Nenhuma conta respondeu. Recarregue a página e tente de novo.");

    const plano = [];
    for (const [ci, conta] of alvos.entries()) {
      const key = `${conta.integracao}/${conta.conta}`;
      const tempos = horariosDaConta(r.lista, r.duracao, base, l.ritmo, l.entre, ci);
      const d = {
        perfil: { usuario: l.fonteId || "biblioteca" },
        posts: r.lista.map((p, k) => ({
          id: `${p.id}-${k}`,
          tipo: p.tipo || "post",
          legenda: legendaFinal(l, p, ci, k),
          midias: p.midias.map((m) => m.path),
          selecionado: true,
          ...(p.data ? { data: p.data } : {}),
        })),
        abrir: (nome) => abrirCamuflado(l, nome),
      };
      const itens = montarPlano([d], alvos, { 0: [key] }, { modo: "agendar", inicio: tempos[0], intervalo: Math.max(1, Number(l.ritmo) || 60), limpar: true, aparelho: "iphone", legendas: { spintax: false } });
      itens.forEach((x, n) => {
        x.quando = tempos[n];
        x.config = configs.get(key);
        x.trial = trialDaConta(l.teste, contas.indexOf(conta));
        x.graduacao = l.graduacao;
      });
      plano.push(...itens);
    }

    let ok = 0;
    const erros = [];
    l.progresso = `0/${plano.length}: preparando o envio…`;
    atualizarProgresso(l);
    await executarPlano(plano, api, {
      confere: () => true,
      paralelo: Math.min(3, alvos.length),
      lote: 4,
      midiasPorLote: 8,
      progresso: (t) => {
        l.progresso = t;
        atualizarProgresso(l);
      },
      andamento: (e) => {
        if (["enviado", "existente"].includes(e.resultado)) ok++;
        else if (["erro", "incerto"].includes(e.resultado)) erros.push(`@${e.conta}: ${e.mensagem || e.etapa}`);
        atualizarProgresso(l);
      },
    });
    l.resultado = { ok, erros: [...new Set(erros)].slice(0, 10), indisponiveis };
    if (ok) aviso?.(`${ok} publicação(ões) programada(s).`);
    if (erros.length) aviso?.(`${erros.length} falha(s): ${erros[0]}`, true);
  } catch (e) {
    l.erro = e.message;
    l.resultado = { ok: 0, erros: [e.message], indisponiveis };
    aviso?.(e.message, true);
  } finally {
    l.publicando = false;
    l.progresso = "";
    render();
  }
}

const H = { api: null, raiz: null };
