// Criador guiado: Proxy → Perfil (ZIP) → Story → Rotina → Revisão.
// A receita mora no servidor (workspace) e as mídias no IndexedDB deste navegador.
// O botão final entrega tudo ao Companion, que cria as contas no Chrome.
import { pedirMaturador } from "./companion-request.mjs";
import { pedirCompanion } from "./story-editor.mjs";
import { convidarConforme, limparConvites } from "./convite-testador.mjs";
import { seletor, instalarSeletores } from "./seletor.mjs?v=3";
import { PAISES, NOME_DO_PAIS, rotaDoPais } from "./paises.mjs?v=1";
import { lerMidias, salvarMidias, prepararAvatar, prepararStory, lerZipPerfil, PACOTE_VAZIO, LIMITES_MIDIA } from "./criador-midia.mjs?v=4";
// Criações simultâneas com uma única extensão: o auxiliar local abre um Chrome só
// dele e dá um contêiner isolado (cookie jar próprio) para cada conta.
import { atualizarProgressoLocal, jobDaFila } from "./maturador-local.mjs?v=2";
import { responderSiriusLocal } from "./maturador-sirius-local.mjs";
import { PROVEDORES, NOME_PROVEDOR, precoDo, totalDo, reais, lerProvedores, comprarNumero, codigoDoNumero } from "./criador-provedores.mjs?v=2";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const PASSOS = [
  ["proxy", "Proxy", "Saída, aparelho e lote"],
  ["perfil", "Perfil", "Identidade e avatares"],
  ["story", "Story", "Foto, figurinha e link"],
  ["rotina", "Rotina", "O que a conta faz depois"],
  ["lote", "Revisão", "Conferir e executar"],
];

// Cor de cada etapa: é o que marca a aberta no meio dos cartões (e pinta o bot).
const CORES_PASSO = { proxy: "#ffc93c", perfil: "#2f80f5", story: "#e547c4", rotina: "#f29100", lote: "#7c5cff" };

// Quantas criações ao mesmo tempo. Acima de 5 quem abre as janelas é o auxiliar
// local (um Chrome por conta no seu computador), não o Companion.
const MAX_PARALELO = 50;
const AUXILIAR_ZIP = "/HydraScale-Maturador-Local-4.196.0.zip";
// Protocolo da ponte do auxiliar: a fila nova exige esta versão (cloaker + proxy).
const PONTE_AUXILIAR = "1.1.6";

function estLocal() {
  return (H.local ??= { conectado: false, desatualizado: false, mensagem: "", fila: null, consultando: false });
}

// Pergunta ao auxiliar (via extensão) se está conectado e como anda a fila.
async function consultarAuxiliar() {
  const l = estLocal();
  if (l.consultando) return l;
  l.consultando = true;
  try {
    const r = await pedirMaturador("ESTUDIO_MAT_LOCAL_STATUS", { ownerKey: H.owner || "" }, 10000);
    l.conectado = r?.ok !== false;
    l.fila = r?.fila || null;
    // O auxiliar antigo não abre com cloaker nem proxy; a tela pede o download novo.
    l.desatualizado = l.conectado && r?.ponte !== PONTE_AUXILIAR;
    l.mensagem = l.desatualizado
      ? "Auxiliar desatualizado: baixe o auxiliar novo aqui em cima para ele abrir com cloaker e proxy."
      : r?.nota || "";
  } catch (e) {
    l.conectado = false;
    l.mensagem = e.message;
  } finally {
    l.consultando = false;
  }
  return l;
}

// Kit de figurinhas em PNG, no mesmo desenho do kit original (pílula branca com
// anel cinza, link azul, texto Bebas Neue e emoji Apple). As "en" repetem o
// modelo com texto em inglês; a última desenha a pílula com o texto do usuário.
const STICKERS = [
  { id: "sticker_1", titulo: "SEGREDINHO", texto: "SEGREDINHO", arquivo: "/img/stickers/sticker_1.png" },
  { id: "sticker_2", titulo: "POSTEI TUDO AQUI", texto: "POSTEI TUDO AQUI", arquivo: "/img/stickers/sticker_2.png" },
  { id: "sticker_3", titulo: "VEM ME VER", texto: "VEM ME VER", arquivo: "/img/stickers/sticker_3.png" },
  { id: "sticker_4", titulo: "PRESENTINHO", texto: "PRESENTINHO", arquivo: "/img/stickers/sticker_4.png" },
  { id: "sticker_5", titulo: "NÃO ESPALHA", texto: "NÃO ESPALHA", arquivo: "/img/stickers/sticker_5.png" },
  { id: "sticker_6", titulo: "SÓ PRA VOCÊ", texto: "SÓ PRA VOCÊ", arquivo: "/img/stickers/sticker_6.png" },
  { id: "sticker_7", titulo: "CAI DENTRO", texto: "CAI DENTRO", arquivo: "/img/stickers/sticker_7.png" },
  { id: "sticker_8", titulo: "TÁ QUENTE", texto: "TÁ QUENTE", arquivo: "/img/stickers/sticker_8.png" },
  { id: "sticker_9", titulo: "ME CHAMA", texto: "ME CHAMA", arquivo: "/img/stickers/sticker_9.png" },
  { id: "sticker_10", titulo: "ACABEI DE POSTAR", texto: "ACABEI DE POSTAR", arquivo: "/img/stickers/sticker_10.png" },
  { id: "sticker_en_1", titulo: "SECRET LINK", texto: "SECRET LINK", idioma: "en", arquivo: "/img/stickers/sticker_en_1.png" },
  { id: "sticker_en_2", titulo: "MY LAST POST", texto: "MY LAST POST", idioma: "en", arquivo: "/img/stickers/sticker_en_2.png" },
  { id: "sticker_en_3", titulo: "COME SEE ME", texto: "COME SEE ME", idioma: "en", arquivo: "/img/stickers/sticker_en_3.png" },
  { id: "sticker_en_4", titulo: "FREE GIFT", texto: "FREE GIFT", idioma: "en", arquivo: "/img/stickers/sticker_en_4.png" },
  { id: "sticker_en_5", titulo: "DON'T SHARE", texto: "DON'T SHARE", idioma: "en", arquivo: "/img/stickers/sticker_en_5.png" },
  { id: "sticker_en_6", titulo: "CLICK HERE", texto: "CLICK HERE", idioma: "en", arquivo: "/img/stickers/sticker_en_6.png" },
  { id: "sticker_custom", titulo: "Seu texto", texto: "", idioma: "custom", arquivo: null },
];

// Caminho do desenho de cada figurinha (PNG do kit). O texto livre
// (sticker_custom) é desenhado na hora, então não tem arquivo.
function arquivoDoSticker(id) {
  const kit = STICKERS.find((k) => k.id === id);
  if (kit) return kit.arquivo === null ? "" : kit.arquivo || `/img/stickers/${kit.id}.png`;
  return `/img/stickers/${String(id || "").replace(/[^a-z0-9_]/gi, "")}.png`;
}

const SUGESTOES = ["SEGREDINHO 😘", "POSTEI TUDO AQUI", "VEM ME VER 😍", "MELHOR AQUI", "NÃO ESPERA", "LIBERADO HOJE"];

const DISPOSITIVOS = [
  ["ios", "Celular iOS", "iPhone 15 · perfil de aparelho Apple"],
  ["macbook", "MacBook", "Apple MacBook Pro · sessão de desktop"],
  ["android", "Android", "Galaxy S24 · perfil de aparelho Samsung"],
];

const ROTINAS = [
  ["criar", "Só criar", "Cadastro, foto, bio e Story. Nada além."],
  ["leve", "Aquecer", "Navegar 5 min, 2 curtidas e 1 salvamento."],
  ["ativa", "Aquecer forte", "Navegar, curtir, salvar e seguir os perfis da lista."],
  ["personalizada", "Personalizar", "Você escolhe cada ação abaixo."],
];

const H = {
  carregando: true,
  erro: "",
  mensagem: "",
  ocupado: "",
  passo: "proxy",
  receita: null,
  proxies: [],
  plano: null,
  emails: "",
  senha: "",
  conectados: false,
  job: null,
  // Sessão do Facebook do administrador guardada no servidor (convite de testador).
  convite: {conectado: false, podeConvidar: false, appId: "", admin: false, em: 0, validoEm: 0},
  convites: new Set(),
  // Foto que a prévia do Story está mostrando (não é a capa do lote).
  previaIndice: 0,
  // Campanhas da Biblioteca que podem receber as contas criadas.
  campanhas: [],
  raiz: null,
  api: null,
  aviso: null,
  midia: structuredClone(PACOTE_VAZIO),
  importando: "",
  arrastando: "",
  navegador: null,
  arraste: null,
  terminal: { linhas: [], ativo: false, pausado: false, ultimaNota: "", conta: -1, falhas: 0, timer: 0 },
  // Cancelar pede um segundo clique (sem diálogo nativo): o botão vira "Confirmar cancelamento".
  confirmarCancelar: false,
  // Versão do Companion que respondeu: comandos novos só rodam nela.
  extensaoVersao: "",
  // `trocas` guarda quantos números já foram recomprados por conta (job:índice):
  // o fornecedor refundar não pode virar compra infinita.
  sms: { comprando: false, erro: "", pedido: "", consultadoEm: 0, encerrado: "", codigos: new Set(), trocas: {}, trocando: "" },
  // Último link cloakado resolvido para o Story: fica na tela e sobrevive a fechar a aba.
  cloak: null,
  cloakGerando: false,
  cloakErro: "",
  // Etapas que já foram conferidas: ficam marcadas e não somem ao trocar de tela.
  feitos: new Set(),
  // Preço e estoque do provedor do código (SMS Bear, e-mail do Hydra).
  provedores: null,
  provedoresCarregando: false,
};

const ROTULO_MODO = { pool: "Automático pelo pool", fixo: "Proxy fixa", direto: "Sem proxy (direto)" };
const HYDRA = /^[a-z0-9.+_-]+@(?:mail|email|yandex|icloud)\.com$/;
const ORDEM = ["proxy", "perfil", "story", "rotina", "lote"];

// ── Estado que sobrevive a fechar a aba ─────────────────────────────────
// A receita já mora no servidor; aqui ficam a lista do lote, a etapa aberta e as
// etapas conferidas. A senha do Instagram fica só nesta sessão do navegador.
function chaveDoEstado() {
  return `criador-estado:${H.owner || "local"}`;
}

// Comparação de link para saber se o cloak salvo ainda vale para o destino atual.
function normalUrl(u) {
  return String(u || "").trim().replace(/#.*$/, "").replace(/\/+$/, "").toLowerCase();
}

// Link cloakado que corresponde ao destino que está na tela, se houver.
function cloakDoLink(link) {
  const destino = normalUrl(link);
  return destino && H.cloak && normalUrl(H.cloak.destino) === destino ? H.cloak : null;
}

let estadoTimer = 0;
function guardarEstado() {
  clearTimeout(estadoTimer);
  estadoTimer = setTimeout(() => {
    try {
      globalThis.localStorage?.setItem(
        chaveDoEstado(),
        JSON.stringify({
          passo: H.passo,
          emails: H.emails,
          conectados: H.conectados,
          feitos: [...(H.feitos || [])],
          cloak: H.cloak || null,
          em: Date.now(),
        })
      );
    } catch {
      /* navegador sem armazenamento: a tela segue sem persistir */
    }
  }, 250);
}

function lerEstado() {
  try {
    const bruto = globalThis.localStorage?.getItem(chaveDoEstado());
    const salvo = bruto ? JSON.parse(bruto) : null;
    if (salvo) {
      if (ORDEM.includes(salvo.passo)) H.passo = salvo.passo;
      if (typeof salvo.emails === "string") H.emails = salvo.emails;
      H.conectados = salvo.conectados === true;
      H.feitos = new Set((Array.isArray(salvo.feitos) ? salvo.feitos : []).filter((p) => ORDEM.includes(p)));
      if (salvo.cloak && typeof salvo.cloak.url === "string" && salvo.cloak.url) H.cloak = salvo.cloak;
    }
    const senha = globalThis.sessionStorage?.getItem(`${chaveDoEstado()}:senha`);
    if (senha) H.senha = senha;
  } catch {
    /* estado antigo ou corrompido: segue com o padrão */
  }
}

function guardarSenha() {
  try {
    const chave = `${chaveDoEstado()}:senha`;
    if (H.senha) globalThis.sessionStorage?.setItem(chave, H.senha);
    else globalThis.sessionStorage?.removeItem(chave);
  } catch {
    /* ignora */
  }
}

// O lote só pode começar com o plano montado e a senha do Instagram escolhida.
function lotePronto() {
  return !!(H.plano && H.plano.contas?.length && String(H.senha || "").length >= 8);
}

// Número comprado no SMS Bear (55 + DDD + número). A lista aceita número no lugar do e-mail.
const NUMERO_SMS = /^55\d{10,11}$/;
const ehNumeroLinha = (valor) => NUMERO_SMS.test(String(valor ?? "").replace(/\D/g, ""));

// Preço e estoque do fornecedor escolhido. Falha de rede não derruba a tela: mostra "—".
async function consultarProvedores() {
  if (H.provedoresCarregando) return H.provedores;
  H.provedoresCarregando = true;
  pintar();
  try {
    H.provedores = await lerProvedores(H.api);
  } catch (e) {
    H.provedores = H.provedores || null;
  } finally {
    H.provedoresCarregando = false;
    pintar();
  }
  return H.provedores;
}

// @ sugerido para as contas compradas: nome do perfil + três números.
function baseUsuarioDoPerfil(nome) {
  return String(nome ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 20);
}

// Final do @ gerado pelo painel, em sequência: 01, 02… ou a, b…
// Uma conta sozinha com o mesmo nome não leva final; duas ou mais, todas levam.
function finalDoUsuario(ordem) {
  const estilo = H.receita?.lote?.sufixo === "letras" ? "letras" : "numeros";
  const n = Math.max(1, Number(ordem) || 1);
  if (estilo === "letras") {
    let texto = "";
    let k = n;
    while (k > 0) {
      k -= 1;
      texto = String.fromCharCode(97 + (k % 26)) + texto;
      k = Math.floor(k / 26);
    }
    return texto;
  }
  return String(n).padStart(2, "0");
}

// ── Mídia ────────────────────────────────────────────────────────────────
function avatares() { return Array.isArray(H.midia.avatares) ? H.midia.avatares : []; }
function stories() { return Array.isArray(H.midia.stories) ? H.midia.stories : []; }
function capaAvatar() { return Math.min(Math.max(0, Number(H.midia.capaAvatar) || 0), Math.max(0, avatares().length - 1)); }
function capaStory() { return Math.min(Math.max(0, Number(H.midia.capaStory) || 0), Math.max(0, stories().length - 1)); }
function variacoesPerfil() {
  return Math.max(1, avatares().length) * Math.max(1, stories().length) * Math.max(1, (H.midia.perfis || []).length);
}

async function gravarMidia(pacote) {
  H.midia = { ...H.midia, ...pacote };
  try { await salvarMidias(H.midia); } catch { /* memória segue */ }
  sincronizarReceita();
  await salvarReceita(H.aviso, true);
}

function sincronizarReceita() {
  if (!H.receita) return;
  H.receita.midia = {
    zip: String(H.midia.zip || "").slice(0, 120),
    perfis: (H.midia.perfis || []).length,
    avatares: avatares().length,
    stories: stories().length,
    videos: Number(H.midia.videos) || 0,
  };
}

async function carregarMidias() {
  H.midia = await lerMidias();
  sincronizarReceita();
}

async function importarZip(files, aviso) {
  const lista = Array.from(files || []);
  if (!lista.length) return;
  H.importando = "Lendo o ZIP do perfil…";
  pintar();
  try {
    const pacote = await lerZipPerfil(lista, H.receita.proxy.dispositivo, (texto) => {
      H.importando = texto;
      const alvo = document.querySelector("[data-importando]");
      if (alvo) alvo.textContent = texto;
    });
    H.midia = { ...H.midia, ...pacote, capaAvatar: 0, capaStory: 0 };
    H.previaIndice = 0;
    // O primeiro perfil do ZIP define nome, bio e categoria — mas nunca passa por cima
    // do que já foi digitado na tela: importar o ZIP depois de escrever o nome não troca
    // o nome, e o @ do lote continua saindo do que o dono configurou.
    const primeiro = (pacote.perfis || [])[0];
    const vazio = (v) => !String(v ?? "").trim();
    const doZip = [];
    if (primeiro) {
      if (vazio(H.receita.perfil.nome) && primeiro.nome) {
        H.receita.perfil.nome = primeiro.nome;
        doZip.push("nome");
      }
      if (vazio(H.receita.perfil.bio) && primeiro.bio) {
        H.receita.perfil.bio = primeiro.bio;
        doZip.push("bio");
      }
      if (vazio(H.receita.perfil.categoria) && primeiro.categoria) {
        H.receita.perfil.categoria = primeiro.categoria;
        doZip.push("categoria");
      }
    }
    // Repinta ANTES de gravar: salvarReceita lê os campos da tela, então o nome,
    // a bio e a categoria do ZIP precisam já estar neles. Gravando antes, a receita
    // antiga voltava por cima e o perfil do ZIP desaparecia da tela.
    pintar();
    await gravarMidia(H.midia);
    await salvarReceita(aviso).catch(() => {});
    const achou = doZip;
    const mantidos = [
      primeiro?.nome && !doZip.includes("nome") ? "nome" : "",
      primeiro?.bio && !doZip.includes("bio") ? "bio" : "",
      primeiro?.categoria && !doZip.includes("categoria") ? "categoria" : "",
    ].filter(Boolean);
    H.mensagem = `ZIP lido: ${pacote.perfis.length} perfil(is), ${pacote.avatares.length} avatar(es), ${pacote.stories.length} story(ies).${achou.length ? ` Puxei ${achou.join(", ")} do perfil.` : primeiro ? " O ZIP não trouxe nome nem bio." : ""}${mantidos.length ? ` Mantive o que você já tinha escrito (${mantidos.join(", ")}).` : ""}`;
    aviso?.(H.mensagem);
  } catch (e) {
    H.mensagem = e.message;
    aviso?.(e.message, true);
  } finally {
    H.importando = "";
    pintar();
  }
}

async function adicionarArquivos(files, tipo, aviso) {
  const lista = Array.from(files || []);
  if (!lista.length) return;
  const limite = tipo === "avatar" ? LIMITES_MIDIA.MAX_AVATARES : LIMITES_MIDIA.MAX_STORIES;
  H.importando = tipo === "avatar" ? "Preparando avatares…" : "Preparando fotos do Story…";
  pintar();
  try {
    let n = tipo === "avatar" ? avatares().length : stories().length;
    for (const arquivo of lista) {
      if (n >= limite) break;
      H.importando = `Preparando ${tipo === "avatar" ? "avatar" : "Story"} ${n + 1}/${limite}… (metadados limpos)`;
      const alvo = document.querySelector("[data-importando]");
      if (alvo) alvo.textContent = H.importando;
      const url = tipo === "avatar" ? await prepararAvatar(arquivo, H.receita.proxy.dispositivo) : await prepararStory(arquivo, H.receita.proxy.dispositivo);
      H.midia[tipo === "avatar" ? "avatares" : "stories"] = [...(tipo === "avatar" ? avatares() : stories()), url];
      if (/^(video\/|.*\.(mp4|mov)$)/i.test(arquivo.type || arquivo.name || "")) H.midia.videos = (Number(H.midia.videos) || 0) + 1;
      n += 1;
    }
    await gravarMidia(H.midia);
  } catch (e) {
    H.mensagem = e.message;
    aviso?.(e.message, true);
  } finally {
    H.importando = "";
    pintar();
  }
}

// ── Peças de tela ────────────────────────────────────────────────────────
function resumoPool() {
  const lista = Array.isArray(H.proxies) ? H.proxies : [];
  const ativas = lista.filter((p) => p.status === "ativa");
  const comVaga = ativas.filter((p) => (p.ocupacao ?? 0) < (p.maxContas ?? 0));
  return { total: lista.length, ativas: ativas.length, comVaga: comVaga.length, vagas: comVaga.reduce((n, p) => n + ((p.maxContas ?? 0) - (p.ocupacao ?? 0)), 0) };
}

function opcoesProxy(selecionado) {
  const lista = (H.proxies || []).filter((p) => p.status === "ativa");
  if (!lista.length) return [];
  return lista.map((p) => {
    const cheio = (p.ocupacao ?? 0) >= (p.maxContas ?? 0);
    return {
      v: p.id,
      t: p.nome,
      sub: `${p.endereco} · ${p.ocupacao ?? 0}/${p.maxContas ?? 0}${cheio ? " · cheia" : ""}`,
      desabilitado: cheio,
    };
  });
}

function campo(nome, rotulo, valor, opcoes = {}) {
  const { tipo = "text", placeholder = "", dica = "", limite = 200, min = "", max = "" } = opcoes;
  return `<label class="campo"><span>${esc(rotulo)}</span>
    <input name="${nome}" type="${tipo}" value="${esc(valor ?? "")}" placeholder="${esc(placeholder)}" maxlength="${limite}"${min !== "" ? ` min="${min}"` : ""}${max !== "" ? ` max="${max}"` : ""} autocomplete="off" />
    ${dica ? `<small class="dica">${esc(dica)}</small>` : ""}</label>`;
}

function chips(nome, opcoes, atual, acao) {
  return `<div class="chips-linha">${opcoes
    .map(
      ([v, t, sub]) => `<button type="button" class="chip-opcao${String(atual) === String(v) ? " ativa" : ""}" data-acao="${acao}" data-valor="${esc(v)}" title="${esc(sub || "")}"><b>${esc(t)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</button>`
    )
    .join("")}</div>`;
}

// Aceite de cada moldura. O input escondido vive dentro do dropzone: é ele que
// abre o seletor do sistema (sem input, clicar na moldura não fazia nada).
const ACEITA = {
  zip: ".zip,application/zip,application/json,text/plain,image/jpeg,image/png",
  avatar: "image/jpeg,image/png,image/webp,video/mp4,video/quicktime",
  story: "image/jpeg,image/png,image/webp,video/mp4,video/quicktime",
};

// Dropzone igual ao do Post Easy: uma moldura tracejada, prévia e contador.
function dropzone({ tipo, titulo, nota, previa, contador, extra = "" }) {
  const aberto = H.arrastando === tipo;
  return `<div class="dropzone${aberto ? " sobre" : ""}" data-drop="${tipo}" role="button" tabindex="0" data-acao="abrirArquivo" data-tipo="${tipo}" aria-label="${esc(titulo)}">
    ${previa ? `<img class="dz-previa" src="${esc(previa)}" alt="" />` : `<span class="dz-icone" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 16V4M7.5 9.5 12 5l4.5 4.5"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg></span>`}
    <div class="dz-texto"><b>${esc(titulo)}</b><small>${esc(nota)}</small></div>
    ${contador ? `<span class="dz-contador">${esc(contador)}</span>` : ""}
    ${extra}
    <input type="file" hidden multiple data-arquivo="${tipo}" accept="${esc(ACEITA[tipo] || "")}" />
  </div>`;
}

function gradeMidia(kind) {
  const lista = kind === "avatar" ? avatares() : stories();
  if (!lista.length) return "";
  const capa = kind === "avatar" ? capaAvatar() : capaStory();
  return `<div class="midia-grade">${lista
    .map(
      (url, i) => `<figure class="midia${i === capa ? " capa" : ""}">
      <button type="button" class="midia-corpo" data-acao="capaMidia" data-tipo="${kind}" data-indice="${i}" title="${i === capa ? "Capa do lote" : "Usar como capa"}">
        <img src="${esc(url)}" alt="" loading="lazy" />
        ${i === capa ? `<span class="midia-selo">capa</span>` : ""}
      </button>
      <button type="button" class="midia-x" data-acao="removerMidia" data-tipo="${kind}" data-indice="${i}" title="Remover">✕</button>
    </figure>`
    )
    .join("")}</div>`;
}

function cartaoMidia({ kind, titulo, nota, dica }) {
  const lista = kind === "avatar" ? avatares() : stories();
  const capa = kind === "avatar" ? capaAvatar() : capaStory();
  const lim = kind === "avatar" ? LIMITES_MIDIA.MAX_AVATARES : LIMITES_MIDIA.MAX_STORIES;
  return `<div class="midia-cartao">
    <div class="midia-topo"><span class="eyebrow">${esc(titulo)}</span><b>${lista.length} de ${lim}${lista.length ? " · alterna por conta" : ""}</b></div>
    ${dropzone({
      tipo: kind,
      titulo: kind === "avatar" ? "Escolher fotos de perfil" : "Escolher fotos do Story",
      nota: kind === "avatar" ? "JPG, PNG, WEBP ou vídeo (MP4/MOV). O vídeo vira capa quadrada." : "JPG, PNG, WEBP ou vídeo (MP4/MOV). O vídeo vira capa 9:16.",
      previa: lista[capa] || "",
      contador: lista.length ? `(${lista.length} SELECIONADA${lista.length > 1 ? "S" : ""})` : "",
    })}
    ${gradeMidia(kind)}
    <p class="ajuda midia-dica">${esc(dica)}</p>
  </div>`;
}

const APARELHO_CENA = {
  ios: { rotulo: "iPhone 15 Pro", so: "iOS 17.5.1", tela: "430 × 932", densidade: "3x", navegador: "Safari móvel", classe: "ios" },
  macbook: { rotulo: "MacBook Pro", so: "macOS 14.5", tela: "1512 × 982", densidade: "2x", navegador: "Chrome 126", classe: "macbook" },
  android: { rotulo: "Galaxy S24", so: "Android 14", tela: "412 × 915", densidade: "2.6x", navegador: "Chrome móvel", classe: "android" },
};

// "Dash do celular": mostra o aparelho que a conta vai apresentar — tela, SO,
// navegador e o hash fixo que cada conta carrega.
function cenaAparelho(id, usuario = "nova.conta") {
  const a = APARELHO_CENA[id] || APARELHO_CENA.ios;
  const semente = String(usuario || "conta").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "conta";
  const exemplo = `${a.classe}-${semente}-${String((semente.length * 7919) % 9000 + 1000)}`;
  const arroba = String(usuario || "nova.conta").replace(/^@/, "") || "nova.conta";
  return `<div class="aparelho-cena ${a.classe}">
    <span class="aparelho-glow" aria-hidden="true"></span>
    <div class="aparelho-moldura">
      <span class="aparelho-botao silencioso" aria-hidden="true"></span>
      <span class="aparelho-botao volume" aria-hidden="true"></span>
      <span class="aparelho-botao power" aria-hidden="true"></span>
      <div class="aparelho-tela">
        <span class="aparelho-notch" aria-hidden="true"></span>
        <div class="aparelho-barra"><span>9:41</span><span aria-hidden="true">▮▮▮ ⌁</span></div>
        <div class="aparelho-app">
          <span class="aparelho-avatar" aria-hidden="true"></span>
          <span class="aparelho-app-texto"><b>@${esc(arroba)}</b><small>${esc(a.rotulo)} · ${esc(a.so)}</small></span>
        </div>
        <div class="aparelho-hash"><span>X-IG-Device-ID</span><code>${esc(exemplo)}</code></div>
        <span class="aparelho-home" aria-hidden="true"></span>
      </div>
    </div>
    <ul class="aparelho-dados">
      <li><span>Tela</span><b>${esc(a.tela)}</b></li>
      <li><span>Densidade</span><b>${esc(a.densidade)}</b></li>
      <li><span>Navegador</span><b>${esc(a.navegador)}</b></li>
      <li><span>Hash</span><b>fixo por conta</b></li>
    </ul>
  </div>`;
}

// Navegador anti-detect escolhido (Dolphin/AdsPower/Companion), só leitura aqui.
function faixaNavegador() {
  const n = H.navegador;
  if (!n) return "";
  const rotulo = n.motor === "dolphin" ? "Dolphin Anty" : n.motor === "adspower" ? "AdsPower" : "Companion (Chrome)";
  return `<div class="navegador-faixa">
    <div><span class="eyebrow">Navegador da operação</span><b>${esc(rotulo)}</b>
      <small>${n.motor === "companion" ? "A conta nasce na aba do seu Chrome, com a extensão." : "Perfil com proxy, fingerprint e extensão injetada."}</small></div>
    <div class="navegador-faixa-lado">
      <span class="selo ${n.conectado ? "selo-ok" : "selo-erro"}">${n.conectado ? "Conectado" : "Sem conexão"}</span>
      <span class="tag-p">${n.extensao ? "extensão" : "sem extensão"}</span>
      <span class="tag-p">${n.cloaker ? "cloaker ligado" : "cloaker desligado"}</span>
      <a class="btn fant sm" href="#navegadores">Configurar</a>
    </div>
  </div>`;
}

// ── Passo 1 · Proxy ──────────────────────────────────────────────────────
// Cartão de um provedor: nome, preço certo e estoque agora. É a escolha de quem
// entrega o código do cadastro (número SMS ou e-mail comprado).
function cartaoProvedor(r, p) {
  const dados = H.provedores;
  const ativo = r.lote.provedor === p.id;
  const preco = precoDo(p.id, dados);
  const bear = p.id === "smsbear" ? dados?.smsbear : null;
  const hydra = p.id === "sms" ? dados?.hydraEmail : null;
  const linha = [];
  if (p.id === "gmail") {
    linha.push(`<b>sem custo</b><small>o código chega na caixa que você já tem</small>`);
  } else if (bear) {
    if (!bear.configurado) linha.push(`<b class="sem-preco">token do SMS Bear não configurado</b><small>aba Hydra SMS · configuração do servidor</small>`);
    else {
      linha.push(`<b>${preco === null ? "consultando…" : `${reais(preco)} <em>por número</em>`}</b>`);
      linha.push(
        `<small>${bear.estoque === null ? "estoque indisponível" : `<b class="estoque">${bear.estoque.toLocaleString("pt-BR")}</b> em estoque`} · saldo do SMS Bear ${bear.saldo === null ? "—" : reais(bear.saldo)}</small>`
      );
    }
  } else if (hydra) {
    if (!hydra.configurado) linha.push(`<b class="sem-preco">Hydra SMS não configurado</b><small>defina o token no servidor</small>`);
    else if (!hydra.disponivel) linha.push(`<b class="sem-preco">sem e-mail disponível agora</b><small>tente de novo em instantes</small>`);
    else linha.push(`<b>${preco === null ? "—" : `${reais(preco)} <em>por e-mail</em>`}</b><small>mail.com · código pela API</small>`);
  }
  const indisponivel = (p.id === "smsbear" && bear && (!bear.configurado || preco === null)) || (p.id === "sms" && hydra && (!hydra.configurado || !hydra.disponivel));
  return `<label class="provedor${ativo ? " ativo" : ""}">
      <input type="radio" name="provedorCodigo" value="${p.id}"${ativo ? " checked" : ""} data-acao="provedor" data-valor="${p.id}"${indisponivel ? " disabled" : ""} />
      <span class="provedor-icone" data-tipo="${p.id}" aria-hidden="true">${p.id === "smsbear" ? "SMS" : p.id === "sms" ? "@" : "OK"}</span>
      <span class="provedor-texto"><b>${esc(p.nome)}</b><small>${esc(p.resumo)}</small>${linha.join("")}</span>
    </label>`;
}

function blocoProvedor(r) {
  const quantidade = Number(r.lote.quantidade) || 0;
  const total = totalDo(r.lote.provedor, H.provedores, quantidade);
  const detalhe = H.provedoresCarregando
    ? "Consultando preço e estoque no fornecedor…"
    : r.lote.provedor === "gmail"
      ? "Cada conta usa um e-mail seu: a caixa precisa estar conectada neste Chrome ou a senha informada na revisão."
      : r.lote.provedor === "smsbear"
        ? "O número entra na lista no lugar do e-mail; o Instagram manda o código por SMS e o painel entrega ao Companion sozinho."
        : "O e-mail comprado entra na lista e o código chega pela API do Hydra SMS.";
  return `<div class="provedor-bloco">
    <div class="provedor-topo">
      <div><span class="eyebrow">Quem entrega o código</span><h3>Provedor do cadastro</h3></div>
      <div class="provedor-topo-lado">
        ${quantidade && total !== null ? `<span class="selo selo-ok">${quantidade} × ${reais(precoDo(r.lote.provedor, H.provedores))} = ${reais(total)}</span>` : ""}
        <button type="button" class="botao-fantasma" data-acao="atualizarProvedores"${H.provedoresCarregando ? " disabled" : ""}>${H.provedoresCarregando ? "Consultando…" : "Atualizar preço e estoque"}</button>
      </div>
    </div>
    <div class="provedor-grade">${PROVEDORES.map((p) => cartaoProvedor(r, p)).join("")}</div>
    <p class="ajuda">${esc(detalhe)}</p>
  </div>`;
}

// Contas já conectadas no cofre do Companion (criadas e aquecidas fora daqui).
function cofreLista() {
  if (H.cofreContas === undefined) {
    H.cofreContas = null;
    pedirCompanion("ESTUDIO_STORY_COFRE_LISTAR", "ESTUDIO_STORY_COFRE_RESULT", {}, 6000)
      .then((r) => { H.cofreContas = (r?.contas || []).map((c) => c.usuario).filter(Boolean); })
      .catch(() => { H.cofreContas = []; })
      .finally(() => { if (H.origemConta === "existente") pintar(); });
  }
  if (H.cofreContas === null) return '<p class="ajuda">Lendo o cofre.</p>';
  if (!H.cofreContas.length) return '<p class="ajuda">Nenhuma conta conectada ainda. Conecte a sessão da conta no Cofre (precisa do Companion instalado).</p>';
  return `<ul class="sr-lista">${H.cofreContas.map((u) => `<li class="sr-item"><div class="sr-id"><b>@${esc(u)}</b><small>Conectada · publica sem aba do Instagram</small></div><span class="sr-chip ok">Pronta</span></li>`).join("")}</ul>`;
}
function passoProxy(r) {
  const p = resumoPool();
  const modo = r.proxy.modo;
  const quantidade = Number(r.lote.quantidade) || 0;
  const usuarioExemplo = usuarioProvisorio(r.perfil);
  const jaCriada = H.origemConta === "existente";
  const escolhaOrigem = `<div class="modos-proxy" role="radiogroup" aria-label="Origem da conta">
      <label class="modo${!jaCriada ? " ativo" : ""}"><input type="radio" name="origemConta" value="nova"${!jaCriada ? " checked" : ""} /><b>Criar conta nova</b><small>O Companion cria e matura a conta com proxy e aparelho fixos.</small></label>
      <label class="modo${jaCriada ? " ativo" : ""}"><input type="radio" name="origemConta" value="existente"${jaCriada ? " checked" : ""} /><b>Conta já criada</b><small>Criou e aqueceu no celular? Conecte a sessão no cofre e use só para agendar post, story, trocar foto e prospectar.</small></label>
    </div>
    ${jaCriada ? `<div class="cartao mini"><b>Conecte a conta que você já aquece</b>
      <p class="ajuda">Sem proxy nem lote aqui: a conta entra pelo Cofre (sessão do Instagram) e passa a valer em todas as ferramentas.</p>
      ${cofreLista()}<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><a class="btn prim sm" href="#cofre">Conectar outra conta no Cofre</a><a class="btn sm" href="#storylink">Story com link</a><a class="btn sm" href="#reels-massa">Agendar posts e reels</a><a class="btn sm" href="#prospeccao">Prospecção por DM</a></div></div>` : ""}`;
  if (jaCriada) return `<section class="passo-criador">${escolhaOrigem}</section>`;
  return `<section class="passo-criador">
    ${escolhaOrigem}
    <div class="sem-topo"><div><span class="eyebrow">01 / Saída</span><h2>Proxy, aparelho e lote</h2>
      <p class="ajuda">Cada conta nasce e trabalha no mesmo IP. O pool reserva uma vaga por conta e devolve quando você liberar o lote.</p></div>
      <span class="selo ${p.comVaga ? "selo-ok" : "selo-erro"}">${p.comVaga} com vaga · ${p.vagas} livres</span></div>

    <div class="modos-proxy">
      ${["pool", "fixo", "direto"]
        .map(
          (m) => `<label class="modo${modo === m ? " ativo" : ""}">
            <input type="radio" name="proxyModo" value="${m}"${modo === m ? " checked" : ""} />
            <b>${esc(ROTULO_MODO[m])}</b>
            <small>${m === "pool" ? "Escolhe a proxy com mais vaga e avisa quando o pool encher." : m === "fixo" ? "Todas as contas saem pela mesma proxy escolhida." : "A conta sai sem proxy, direto pela sua conexão."}</small>
          </label>`
        )
        .join("")}
    </div>

    ${modo === "fixo" ? `<div class="campo"><span>Proxy fixa</span>${seletor({ nome: "proxyId", valor: r.proxy.proxyId, opcoes: opcoesProxy(r.proxy.proxyId), vazio: "Nenhuma proxy ativa no pool" })}</div>` : ""}
    ${modo === "pool" && !p.total ? `<p class="aviso-proxy">O pool está vazio. Cadastre uma proxy na aba Proxies ou use o modo sem proxy.</p>` : ""}

    <div class="aparelho-grade">
      <div class="campo"><span>Aparelho / hash do dispositivo</span>
        ${chips("dispositivo", DISPOSITIVOS, r.proxy.dispositivo, "dispositivo")}
        <small class="dica">Define o hash fixo que cada conta apresenta ao Instagram e a etiqueta de aparelho usada nas fotos e nos vídeos.</small>
      </div>
      ${cenaAparelho(r.proxy.dispositivo, usuarioExemplo)}
    </div>

    ${faixaNavegador()}

    <div class="grade-criador-2">
      <label class="campo"><span>Quantidade de contas</span>
        <input name="quantidade" type="number" min="0" max="50" value="${quantidade || ""}" placeholder="automático" />
        <small class="dica">Opcional. Serve para conferir o lote na revisão e comprar os números do SMS Bear.</small></label>
      <div class="campo"><span>Custo deste lote</span>
        <div class="custo-provedor"><b>${quantidade && totalDo(r.lote.provedor, H.provedores, quantidade) !== null ? reais(totalDo(r.lote.provedor, H.provedores, quantidade)) : "—"}</b>
          <small>${esc(NOME_PROVEDOR[r.lote.provedor] || "—")}${quantidade ? ` · ${quantidade} conta(s)` : " · informe a quantidade"}</small></div>
      </div>
    </div>

    ${blocoProvedor(r)}

    ${simultaneas(r)}

    <div class="linha-acoes"><button class="btn fant sm" data-acao="atualizarPool">Atualizar pool</button>
      <a class="btn fant sm" href="#proxies">Abrir Proxies</a></div>
  </section>`;
}

// Quantas criações rodam ao mesmo tempo. O Companion faz uma por vez no mesmo Chrome
// (a extensão recusa uma segunda preparação); 2+ só faz sentido com janelas do
// navegador anti-detect, uma por fila.
function motorDoNavegador() {
  const motor = H.navegador?.motor || "companion";
  return {
    motor,
    rotulo: motor === "dolphin" ? "Dolphin Anty" : motor === "adspower" ? "AdsPower" : "Companion",
    antiDetect: motor === "dolphin" || motor === "adspower",
  };
}

function simultaneas(r) {
  const n = Math.min(MAX_PARALELO, Math.max(1, Number(r.lote.paralelo) || 1));
  const { rotulo, antiDetect } = motorDoNavegador();
  const l = estLocal();
  // Com o auxiliar conectado, a tela abre quantas janelas quiser; sem ele, o
  // Companion continua com uma criação por vez.
  const bloqueado = n > 1 && !antiDetect && !l.conectado;
  const texto =
    n === 1
      ? "Uma criação por vez. A fila anda conta a conta na janela do Companion."
      : `${n} criações lado a lado, cada uma na sua janela — ${n} números em paralelo ou 1 número em fila sincronizada.`;
  return `<div class="simultaneas${n > 1 ? " ativa" : ""}">
    <div class="simultaneas-topo">
      <span class="simultaneas-raio" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12l1-8.5Z"/></svg></span>
      <b>Criações simultâneas</b>
      <span class="selo ${bloqueado ? "selo-erro" : n > 1 ? "selo-ok" : ""}">${n}× · ${n > 1 && l.conectado ? "Auxiliar" : rotulo}</span>
    </div>
    <div class="simultaneas-chips">${[1, 2, 3, 4, 5]
      .map(
        (v) => `<button type="button" class="simultaneas-chip${v === n ? " ativa" : ""}" data-acao="paralelo" data-valor="${v}" aria-pressed="${v === n}">
          <b>${v}×</b><small>${v === 1 ? "fila" : "janelas"}</small></button>`
      )
      .join("")}
      <label class="simultaneas-livre${n > 5 ? " ativa" : ""}" title="Quantas janelas o auxiliar local abre por vez">
        <span>quantas quiser</span>
        <input type="number" name="paraleloLivre" min="1" max="${MAX_PARALELO}" value="${n}" inputmode="numeric" aria-label="Criações ao mesmo tempo" />
        <small>×</small>
      </label>
    </div>
    <p class="ajuda">${esc(texto)}</p>
    <div class="auxiliar-local">
      <div class="auxiliar-local-topo"><b>Auxiliar local</b>
        <span class="selo ${l.conectado ? (l.desatualizado ? "selo-erro" : "selo-ok") : "selo-erro"}">${l.conectado ? (l.desatualizado ? "atualize" : "conectado") : "desconectado"}</span></div>
      <p class="ajuda">Abre uma janela por conta no seu computador — até ${MAX_PARALELO} por vez, sem precisar do Dolphin. O auxiliar aplica o cloaker (impressão digital do aparelho) e sai pelo proxy reservado de cada conta. Instale a extensão, abra o auxiliar e cole o código que aparece na janela.</p>
      <div class="auxiliar-local-linha">
        <a class="botao-fantasma" href="${AUXILIAR_ZIP}" download>Baixar auxiliar</a>
        <input name="auxiliarCodigo" inputmode="numeric" maxlength="8" placeholder="código de 8 dígitos" aria-label="Código do auxiliar" autocomplete="off" />
        <button type="button" class="botao-fantasma" data-acao="auxiliarConectar">Conectar</button>
        <button type="button" class="botao-fantasma" data-acao="auxiliarEstado">Atualizar status</button>
      </div>
      ${l.mensagem ? `<p class="auxiliar-local-msg">${esc(l.mensagem)}</p>` : ""}
      ${l.fila ? `<p class="auxiliar-local-msg">Fila ${esc(String(l.fila.status || ""))} · ${(l.fila.itens || []).filter((i) => ["concluido", "concluido-com-erros", "cancelado"].includes(i.status)).length}/${(l.fila.itens || []).length} conta(s)</p>` : ""}
    </div>
    ${
      bloqueado
        ? `<p class="aviso-proxy">Com o ${esc(rotulo)} esta tela roda uma criação por vez: a extensão recusa uma segunda preparação no mesmo Chrome. Conecte o <b>auxiliar local</b> acima para ${n} janelas ao mesmo tempo, ou ligue o <a href="#navegadores">Dolphin Anty / AdsPower</a>.</p>`
        : ""
    }
  </div>`;
}

// Usuário provisório do perfil: o nome digitado manda; o @ do ZIP só entra sem nome.
function usuarioProvisorio(pf) {
  const base = String(pf.nome || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 24);
  if (base) return base;
  return (H.midia.perfis || [])[0]?.usuario || "nova.conta";
}

// Bio com o spintax resolvido na primeira opção — é assim que a conta nasce.
function bioVisivel(bio) {
  return String(bio || "").replace(/\{([^{}]*)\}/g, (_, grupo) => grupo.split("|")[0]);
}

// Prévia no formato do Instagram: foto, nome, @, categoria, bio, link e a grade
// com as miniaturas do feed que vieram no ZIP.
function previaInstagram(pf) {
  const foto = avatares()[capaAvatar()] || pf.foto || "";
  const usuario = usuarioProvisorio(pf);
  const nome = String(pf.nome || "Nome da conta").trim() || "Nome da conta";
  const bio = bioVisivel(pf.bio).trim();
  const categoria = pf.profissional ? pf.categoria || "Criador de conteúdo" : "";
  const feed = (H.midia.posts || []).slice(0, 9);
  const grade = feed.length
    ? feed.map((src) => `<img class="ig-post" src="${esc(src)}" alt="" />`).join("")
    : [1, 2, 3].map((i) => `<span class="ig-post">${i}</span>`).join("");
  return `<div class="ig-perfil">
    <div class="ig-topo"><span class="ig-voltar" aria-hidden="true">‹</span><b>${esc(usuario)}</b><span class="ig-menu" aria-hidden="true">⋯</span></div>
    <div class="ig-cabeca">
      ${foto ? `<img class="ig-avatar" src="${esc(foto)}" alt="" />` : `<span class="ig-avatar ig-vazio" aria-hidden="true">${esc((nome[0] || "?").toUpperCase())}</span>`}
      <ul class="ig-numeros"><li><b>${feed.length}</b><span>posts</span></li><li><b>0</b><span>seguidores</span></li><li><b>0</b><span>seguindo</span></li></ul>
    </div>
    <div class="ig-dados">
      <b class="ig-nome">${esc(nome)}</b>
      ${categoria ? `<span class="ig-categoria">${esc(categoria)}</span>` : ""}
      ${bio ? `<p class="ig-bio">${esc(bio).replace(/\n/g, "<br />")}</p>` : `<p class="ig-bio ig-vazio-texto">Sem bio ainda.</p>`}
      ${pf.link ? `<a class="ig-link" href="${esc(pf.link)}" target="_blank" rel="noopener">${esc(pf.link.replace(/^https?:\/\//, ""))}</a>` : ""}
    </div>
    <div class="ig-acoes"><span>Editar perfil</span><span>Compartilhar perfil</span></div>
    <div class="ig-grade" aria-hidden="true">${grade}</div>
  </div>`;
}

// A prévia acompanha o formulário: digitar nome, bio, categoria ou link repinta só
// o cartão do Instagram, sem recriar os campos (o cursor não salta de lugar).
function atualizarPreviaPerfil() {
  const alvo = document.querySelector("[data-ig-previa]");
  if (!alvo || !H.receita) return;
  alvo.innerHTML = previaInstagram(lerReceitaDom().perfil);
}

// ── Passo 2 · Perfil ─────────────────────────────────────────────────────
function passoPerfil(r) {
  const pf = r.perfil;
  const perfisZip = H.midia.perfis || [];
  return `<section class="passo-criador">
    <div class="sem-topo"><div><span class="eyebrow">02 / Perfil</span><h2>Perfil que nasce pronto</h2>
      <p class="ajuda">Preencha à mão ou importe o ZIP da extensão. O ZIP puxa foto, nome, @, bio, categoria profissional e todo o acervo do feed.</p></div>
      <span class="selo ${H.midia.zip ? "selo-ok" : ""}">${H.midia.zip ? `${perfisZip.length} perfil(is) no ZIP` : "Sem ZIP"}</span></div>

    <div class="zip-caixa">
      ${dropzone({
        tipo: "zip",
        titulo: H.midia.zip || "Arraste o ZIP do perfil aqui",
        nota: "Um ZIP (ou a pasta inteira). Puxa identidade, avatares e fotos de Story.",
        previa: avatares()[capaAvatar()] || "",
        contador: H.midia.zip ? `${avatares().length} avatar(es) · ${stories().length} story(ies)` : "",
        extra: `<input type="file" hidden data-arquivo="pasta" webkitdirectory directory multiple />`,
      })}
      <div class="zip-acoes">
        <button class="btn prim sm" data-acao="abrirArquivo" data-tipo="zip">Escolher ZIP</button>
        <button class="btn fant sm" data-acao="abrirArquivo" data-tipo="pasta">Escolher pasta</button>
        ${H.midia.zip ? `<span class="zip-nome">${esc(H.midia.zip)}</span>` : `<span class="ajuda">Manifesto do Estúdio ou export do Instaloader.</span>`}
      </div>
      <p class="ajuda" data-importando>${esc(H.importando)}</p>
    </div>

    <div class="perfil-grade">
      <div class="perfil-form">
        <div class="grade-criador-2">
          ${campo("nome", "Nome no cadastro", pf.nome, { limite: 80, placeholder: "Lucas Martins", dica: "É o nome que vai no formulário do Instagram." })}
          ${campo("categoria", "Categoria profissional", pf.categoria, { limite: 80, placeholder: "Blog pessoal" })}
        </div>
        <label class="campo campo-linha"><input name="profissional" type="checkbox"${pf.profissional ? " checked" : ""} /><span>Deixar como conta profissional</span></label>
        ${
          pf.profissional
            ? `<div class="campo"><span>Tipo de conta</span>${seletor({
                nome: "tipo",
                valor: pf.tipo,
                opcoes: [
                  { v: "creator", t: "Criador de conteúdo", sub: "Perfil pessoal com ferramentas de criador" },
                  { v: "business", t: "Empresa", sub: "Para marcas e negócios" },
                ],
              })}</div>`
            : ""
        }
        <label class="campo"><span>Bio (aceita {a|b|c})</span>
          <textarea name="bio" rows="3" maxlength="150" placeholder="{🚀 Empreendedor digital|🎯 Criador de conteúdo}">${esc(pf.bio)}</textarea>
          <small class="dica">Até 150 caracteres. Cada conta do lote recebe uma variação do spintax.</small></label>
        ${campo("linkBio", "Link da bio", pf.link, { limite: 500, placeholder: "https://… (opcional)" })}
      </div>
      <aside class="perfil-cena">
        <span class="eyebrow">Prévia do perfil</span>
        <div data-ig-previa>${previaInstagram(pf)}</div>
        <small class="ajuda">É assim que o perfil aparece no Instagram depois do cadastro.</small>
      </aside>
    </div>

    ${cartaoMidia({ kind: "avatar", titulo: "Fotos de perfil (avatar)", nota: "", dica: `A primeira é a capa; as contas recebem uma por vez (${avatares().length || "nenhuma"} no acervo). Tudo re-codificado em JPEG 400×400.` })}
  </section>`;
}

// ── Passo 3 · Story ──────────────────────────────────────────────────────
// Caixa do link cloakado: mostra o endereço que vai ao ar e permite criá-lo antes do lote.
function caixaCloak(s) {
  const pronto = cloakDoLink(s.link);
  const destino = String(s.link || "").trim();
  return `<div class="sms-caixa cloak-caixa">
    <div>
      <b>${pronto ? "O Story vai com este link" : "O cloaker cria o link sozinho no início do lote"}</b>
      <small class="mono">${esc(pronto ? pronto.url : destino ? "endereço /r/… do redirecionador" : "cole o link de destino acima")}</small>
    </div>
    ${pronto ? `<a class="btn fant sm" href="${esc(pronto.url)}" target="_blank" rel="noopener">Abrir</a>` : ""}
    <button type="button" class="btn ${pronto ? "fant" : "prim"} sm" data-acao="gerarCloak"${H.cloakGerando ? " disabled" : ""}>${H.cloakGerando ? "Gerando…" : pronto ? "Atualizar link" : "Gerar agora"}</button>
    ${H.cloakErro ? `<p class="aviso-proxy">${esc(H.cloakErro)}</p>` : ""}
  </div>`;
}

// Repinta só a caixa do cloak enquanto o link é digitado — sem tirar o foco do campo.
function atualizarCaixaCloak() {
  const caixa = H.raiz?.querySelector?.(".cloak-caixa") || document.querySelector(".cloak-caixa");
  if (!caixa || !H.receita?.story) return;
  const html = caixaCloak(H.receita.story).trim();
  const modelo = document.createElement("template");
  modelo.innerHTML = html;
  const nova = modelo.content.firstElementChild;
  if (nova) caixa.replaceWith(nova);
}

function passoStory(r) {
  const s = r.story;
  const f = s.figurinha || {};
  const posicao = f.livre ? "livre" : ["topo", "meio", "base"].find((p) => Math.abs(Y_POSICAO[p] - Number(f.y)) <= 6) || "base";
  return `<section class="passo-criador passo-story">
    <div class="sem-topo"><div><span class="eyebrow">03 / Story</span><h2>Story com link, figurinha e destaque</h2>
      <p class="ajuda">Escolha as fotos do Story aqui, a figurinha pronta, o link e o título do destaque. A prévia é a mesma composição que vai ao ar.</p></div>
      <span class="selo ${s.usar ? "selo-ok" : ""}">${s.usar ? "Story ligado" : "Story desligado"}</span></div>

    <label class="campo campo-linha"><input name="usarStory" type="checkbox"${s.usar ? " checked" : ""} /><span>Publicar Story nesta criação</span></label>
    ${
      s.usar
        ? `${cartaoMidia({ kind: "story", titulo: "Fotos do Story", nota: "", dica: `A primeira é a capa; as contas alternam entre elas${stories().length ? ` (${stories().length} no acervo)` : ""}. Sem foto, o Story sai com fundo preto.` })}

          <div class="story-grade">
            <div class="story-controles">
              <div class="grade-criador-2">
                ${campo("linkStory", "Link de destino (Story)", s.link, { limite: 500, placeholder: "https://t.me/seu_bot", dica: "O Instagram exige https:// para o sticker de link." })}
                ${campo("textoStory", "Texto da figurinha do link", s.texto, { limite: 30, placeholder: "CLIQUE AQUI", dica: "Até 30 caracteres. O Companion desenha a pílula com este texto." })}
              </div>

              <label class="campo campo-linha"><input name="cloakerLink" type="checkbox"${s.cloaker ? " checked" : ""} /><span>Passar o link pelo cloaker</span></label>
              <small class="dica">Ligado por padrão: o Story aponta para o redirecionador da Hydra Priv (/r/…) e o link é criado na hora, já com o cloaker marcado, se ainda não existir lá. Desligue só se quiser mandar o destino cru.</small>
              ${s.cloaker ? caixaCloak(s) : ""}
              <small class="dica">${s.link && !r.perfil.profissional
                ? "⚠ A conta está marcada como pessoal. O Instagram só libera o sticker de link em conta profissional e costuma descartar o Story: marque “Deixar como conta profissional” no passo Perfil."
                : "O sticker de link exige conta profissional — o Criador já cria a conta como profissional por padrão."}</small>

              <div class="sugestoes">
                <span class="ajuda">Sugestões prontas — clique para usar, clique de novo para voltar:</span>
                <div class="sugestoes-linha">${SUGESTOES.map(
                  (t) => `<button type="button" class="pilula-figurinha${s.texto === t ? " ativa" : ""}" data-acao="sugestao" data-texto="${esc(t)}">${esc(t)}</button>`
                ).join("")}</div>
              </div>

              <div class="sticker-bloco">
                <span class="ajuda">Figurinha pronta (entra na imagem; o link continua clicável):</span>
                <div class="sticker-linha">${STICKERS.map((k) => {
                  const ativa = s.sticker === k.id;
                  const desenho = arquivoDoSticker(k.id);
                  return `<button type="button" class="sticker-preset${ativa ? " ativa" : ""}${k.id === "sticker_custom" ? " sticker-preset-texto" : ""}" data-acao="sticker" data-sticker="${k.id}" aria-pressed="${ativa}" title="${esc(k.titulo)}">
                    ${desenho ? `<img src="${esc(desenho)}" alt="${esc(k.titulo)}" loading="lazy" />` : `<span class="sticker-tile-texto">${esc((s.texto || "SEU TEXTO").toUpperCase().slice(0, 24))}</span>`}
                  </button>`;
                }).join("")}</div>
                <small class="dica">${s.sticker ? `Selecionada: ${esc(STICKERS.find((k) => k.id === s.sticker)?.titulo || s.sticker)}` : "Nenhuma figurinha: o Companion desenha a pílula do link."}</small>
              </div>

              <div class="figurinha-foto">
                <div class="figurinha-foto-topo"><b>Figurinha por foto</b><span class="contador" data-previa-contador>1/${stories().length || 1}</span></div>
                <p class="ajuda">A prévia passa sozinha pelas fotos do ZIP. O que você escolher aqui vale só para a foto que está na tela.</p>
                <div class="grade-criador-2">
                  <div class="campo"><span>Figurinha desta foto</span>
                    ${seletor({
                      nome: "stickerFoto",
                      valor: figurinhasPorFoto()[Math.min(H.previaIndice || 0, Math.max(0, stories().length - 1))]?.sticker || "",
                      opcoes: [{ v: "", t: "Usar a figurinha geral" }, ...STICKERS.map((k) => ({ v: k.id, t: k.titulo }))],
                    })}
                  </div>
                  <label class="campo"><span>Texto desta foto</span>
                    <input name="textoFoto" maxlength="30" placeholder="usa o texto geral" />
                  </label>
                </div>
                <div class="chips-linha">
                  <button type="button" class="botao-fantasma" data-acao="figurinhaTodas">Aplicar esta figurinha em todas</button>
                  <button type="button" class="botao-fantasma" data-acao="figurinhaLimpar">Voltar à figurinha geral</button>
                </div>
              </div>

              <div class="story-pessoal">
                <div class="campo">
                  <span>Cor da figurinha</span>
                  <div class="cor-linha">
                    <input type="color" name="corFigurinha" value="${esc(f.cor || "#ffffff")}" aria-label="Cor da figurinha" />
                    ${["#ffffff", "#111827", "#ffd166", "#ff4d6d", "#7c5cff", "#22d3a7"]
                      .map((cor) => `<button type="button" class="cor-chip${String(f.cor).toLowerCase() === cor ? " ativa" : ""}" style="--c:${cor}" data-acao="cor" data-campo="corFigurinha" data-cor="${cor}" aria-label="Usar ${cor}"></button>`)
                      .join("")}
                  </div>
                </div>
                <div class="campo">
                  <span>Cor do texto</span>
                  <div class="cor-linha">
                    <input type="color" name="corTexto" value="${esc(f.corTexto || "#111827")}" aria-label="Cor do texto" />
                    ${["#111827", "#ffffff", "#0b3d2e", "#4a044e"]
                      .map((cor) => `<button type="button" class="cor-chip${String(f.corTexto).toLowerCase() === cor ? " ativa" : ""}" style="--c:${cor}" data-acao="cor" data-campo="corTexto" data-cor="${cor}" aria-label="Usar ${cor}"></button>`)
                      .join("")}
                  </div>
                </div>
                <label class="campo"><span>Escala · <b data-saida-escopo>${Number(f.escala) || 100}%</b></span>
                  <input type="range" name="escalaFigurinha" min="70" max="160" step="5" value="${Number(f.escala) || 100}" /></label>
                <div class="campo"><span>Posição</span>
                  ${seletor({
                    nome: "posicaoStory",
                    valor: posicao,
                    opcoes: [
                      { v: "topo", t: "Topo do Story", sub: "Logo abaixo do topo" },
                      { v: "meio", t: "Meio", sub: "Centro da tela" },
                      { v: "base", t: "Base", sub: "Perto dos botões" },
                      { v: "livre", t: "Livre", sub: "Onde você arrastar na prévia" },
                    ],
                  })}</div>
                ${campo("mencaoStory", "Marcar alguém (opcional)", s.mencao ? `@${s.mencao}` : "", { limite: 31, placeholder: "@parceiro", dica: "Só o @usuário — o Companion desenha a menção no Story." })}
                <div class="mencao-figurinha${s.mencao ? "" : " vazia"}" data-mencao-preview aria-live="polite">
                  <span class="mencao-figurinha-pilula">${esc(s.mencao ? `@${s.mencao}` : "@parceiro")}</span>
                  <small>${s.mencao ? "É assim que a menção aparece no Story." : "A menção aparece no Story assim que você digitar o @."}</small>
                </div>
              </div>
            </div>

            <aside class="story-palco">
              <div class="story-tela"><canvas data-story-preview width="1080" height="1920" aria-label="Prévia do Story com a figurinha"></canvas></div>
              <div class="story-tela-legenda"><b>Prévia real</b><small>Passa sozinha pelas fotos. Arraste a figurinha para mover — mesma geometria que o Companion usa para publicar.</small>
                <div class="previa-passos">
                  <button type="button" class="botao-fantasma" data-acao="previaAnterior" aria-label="Foto anterior">‹</button>
                  <span class="previa-contador" data-previa-contador>1/${stories().length || 1}</span>
                  <button type="button" class="botao-fantasma" data-acao="previaProxima" aria-label="Próxima foto">›</button>
                  <button type="button" class="botao-fantasma" data-acao="previaPlay" aria-pressed="true" data-previa-play>Passando automático</button>
                </div>
              </div>
            </aside>
          </div>

          <div class="story-extra">
            <div class="grade-criador-2">
              <label class="campo"><span>Aquecimento antes do Story</span><input name="esperaStory" type="number" min="0" max="60" value="${Number(s.espera ?? 20)}" /><small class="dica">Minutos de espera depois do cadastro. Padrão 20; 0 publica na hora. Conta nova publicando rápido é a maior causa de Story descartado e de conta suspensa.</small></label>
              <div class="travado"><span class="travado-ponto" aria-hidden="true"></span><div><b>Por que esperar</b><small>O Instagram aceita o Story e o joga fora quando a conta acabou de nascer. A espera roda sozinha e o destaque continua sendo criado.</small></div></div>
            </div>
            <label class="campo campo-linha"><input name="destaque" type="checkbox"${s.destaque ? " checked" : ""} /><span>Todo Story com link vira destaque</span></label>
            ${s.destaque ? campo("tituloDestaque", "Título do destaque (highlight)", s.titulo, { limite: 16, placeholder: "PRA VOCE 😘" }) : ""}
            <div class="campo"><span>Link nativo do Instagram no Story</span>
              ${chips(
                "linkNativo",
                [
                  ["auto", "Automático", "conta nova: só o desenho"],
                  ["sempre", "Sempre", "sticker nativo em toda conta"],
                  ["nunca", "Nunca", "só o desenho"],
                ],
                s.linkNativo || "auto",
                "linkNativo"
              )}
              <small class="dica">O desenho do botão vai sempre na imagem. O sticker nativo (o toque que abre o link) é o que mais chama atenção do Instagram em conta recém-criada: no automático ele só entra em conta já aquecida.</small>
            </div>

            <label class="campo campo-linha"><input name="repetirStory" type="checkbox"${s.repetir ? " checked" : ""} /><span>Repetir este Story nas contas a cada 24 horas</span></label>
            ${
              s.repetir
                ? `<div class="grade-criador-2">
                    <label class="campo"><span>Intervalo da repetição</span><input name="repetirHoras" type="number" min="1" max="168" value="${Number(s.repetirHoras) || 24}" /><small class="dica">Padrão 24 horas. Cada conta republica a mesma composição no intervalo escolhido.</small></label>
                    <div class="travado"><span class="travado-ponto" aria-hidden="true"></span><div><b>Vale para todas as contas do lote</b><small>A repetição anda junto com a rotina do Companion e para quando o lote for encerrado.</small></div></div>
                  </div>`
                : ""
            }
          </div>`
        : `<p class="ajuda">Sem Story a conta nasce só com foto, bio e conta profissional.</p>`
    }
  </section>`;
}

// ── Passo 4 · Rotina ─────────────────────────────────────────────────────
function passoRotina(r) {
  const rt = r.rotina;
  const campanha = (H.campanhas || []).find((c) => c.id === r.lote.campanha);
  const regioes = [
    { v: "global", t: "Global", sub: "Sem país definido" },
    ...PAISES.map(([iso, nome]) => ({ v: iso.toLowerCase(), t: nome, sub: iso, iso })),
  ];
  return `<section class="passo-criador">
    <div class="sem-topo"><div><span class="eyebrow">04 / Rotina</span><h2>O que a conta faz depois do cadastro</h2>
      <p class="ajuda">Escolha uma rotina pronta e ajuste só a agenda: quanto tempo a conta fica ativa e o intervalo entre uma conta e a próxima.</p></div>
      <span class="selo">${Number(r.lote.minutos) || 5} min por conta · ${Number(r.lote.intervalo) || 5}s de intervalo</span></div>

    <div class="rotina-presets">${ROTINAS.map(
      ([id, titulo, nota]) => `<button type="button" class="rotina-cartao${rt.preset === id ? " ativa" : ""}" data-acao="presetRotina" data-preset="${id}" aria-pressed="${rt.preset === id}">
        <b>${esc(titulo)}</b><small>${esc(nota)}</small><i class="rotina-bot" aria-hidden="true"></i></button>`
    ).join("")}</div>

    <div class="rotina-caixa">
      <div class="rotina-caixa-topo"><b>Agenda das contas</b><small>Vale para o lote inteiro: cada conta entra na sua vez e cumpre a própria rotina.</small></div>
      <div class="grade-criador-3">
        <label class="campo"><span>Duração da rotina</span>
          <input name="minutos" type="number" min="1" max="30" value="${Number(r.lote.minutos) || 5}" />
          <small class="dica">1 a 30 minutos por conta.</small></label>
        <label class="campo"><span>Intervalo entre contas</span>
          <input name="intervalo" type="number" min="2" max="60" value="${Number(r.lote.intervalo) || 5}" />
          <small class="dica">Diferença em segundos de uma conta para a próxima.</small></label>
        <label class="campo"><span>Curtidas por conta</span>
          <input name="limiteCurtidas" type="number" min="1" max="5" value="${Number(rt.limiteCurtidas) || 3}" />
          <small class="dica">1 a 5, quando curtir estiver ligado.</small></label>
      </div>
    </div>

    <div class="rotina-caixa">
      <div class="rotina-caixa-topo"><b>Navegação</b><small>Por onde a conta anda depois do cadastro.</small></div>
      <label class="chave"><input name="navegar" type="checkbox"${rt.navegar ? " checked" : ""} /><span class="chave-trilho" aria-hidden="true"></span><span class="chave-texto"><b>Navegar pelo Instagram</b><small>Curtir, salvar e seguir usam esta navegação.</small></span></label>
      ${
        rt.navegar
          ? `<div class="chips-linha">${[["feed", "Feed"], ["explorar", "Explorar"], ["reels", "Reels"]]
              .map(([v, t]) => `<button type="button" class="pilula-figurinha${rt.destino === v ? " ativa" : ""}" data-acao="destino" data-destino="${v}" aria-pressed="${rt.destino === v}">${t}</button>`)
              .join("")}</div>
            <div class="grade-criador-2">
              <div class="campo"><span>País da navegação</span>${seletor({ nome: "regiao", valor: rt.regiao, opcoes: regioes })}<small class="dica">Em Explorar, o país escolhe as etiquetas que a conta visita.</small></div>
              <div class="travado"><span class="travado-ponto" aria-hidden="true"></span><div><b>${rt.regiao && rt.regiao !== "global" ? esc(NOME_DO_PAIS[String(rt.regiao).toUpperCase()] || rt.regiao) : "Global"}</b><small>${rt.destino === "explorar" ? `Rota: ${esc(rotaDoPais(rt.regiao))}` : "Troque para Explorar para usar o país."}</small></div></div>
            </div>`
          : ""
      }
    </div>

    <div class="rotina-caixa">
      <div class="rotina-caixa-topo"><b>Ações na conta</b><small>Ligue só o que faz sentido para este lote.</small></div>
      <div class="rotina-chaves">
        <label class="chave"><input name="curtir" type="checkbox"${rt.curtir ? " checked" : ""} /><span class="chave-trilho" aria-hidden="true"></span><span class="chave-texto"><b>Curtir posts do feed</b><small>Até ${Number(rt.limiteCurtidas) || 3} por conta.</small></span></label>
        <label class="chave"><input name="salvarPosts" type="checkbox"${rt.salvarPosts ? " checked" : ""} /><span class="chave-trilho" aria-hidden="true"></span><span class="chave-texto"><b>Salvar posts</b><small>Guardar publicações no acervo da conta.</small></span></label>
        <label class="chave"><input name="seguir" type="checkbox"${rt.seguir ? " checked" : ""} /><span class="chave-trilho" aria-hidden="true"></span><span class="chave-texto"><b>Seguir perfis escolhidos</b><small>Usa a lista abaixo.</small></span></label>
        <label class="chave"><input name="dm" type="checkbox"${rt.dm ? " checked" : ""} /><span class="chave-trilho" aria-hidden="true"></span><span class="chave-texto"><b>Mensagem para a própria conta</b><small>Deixa uma mensagem na caixa da conta.</small></span></label>
      </div>
      ${rt.seguir ? `<label class="campo"><span>Perfis para seguir (um por linha ou separados por vírgula)</span>
        <textarea name="perfisSeguir" rows="3" class="mono" placeholder="@perfil1, @perfil2">${esc(rt.perfisSeguir)}</textarea></label>` : ""}
      ${rt.dm ? `<label class="campo"><span>Texto da mensagem</span>
        <textarea name="dmTexto" rows="2" maxlength="400">${esc(rt.dmTexto)}</textarea></label>` : ""}
    </div>

    <div class="rotina-caixa">
      <div class="rotina-caixa-topo"><b>Campanha desta conta</b><small>Quando o cadastro e a conexão com a API terminarem, a conta entra nesta campanha e começa a publicar sozinha.</small></div>
      <div class="grade-criador-2">
        <div class="campo"><span>Campanha da Biblioteca</span>
          ${seletor({
            nome: "campanha",
            valor: r.lote.campanha,
            vazio: "Nenhuma campanha agora",
            opcoes: [
              { v: "", t: "Nenhuma campanha agora", sub: "A conta nasce sem fila de publicação" },
              ...(H.campanhas || []).map((c) => ({ v: c.id, t: c.nome, sub: `${Number(c.posts) || 0} post(s) · ${Number(c.contas) || 0} conta(s)` })),
            ],
          })}
          <small class="dica">${campanha
            ? `“${esc(campanha.nome)}” já está em andamento: a conta criada entra nela ao conectar.`
            : (H.campanhas || []).length
              ? "Só aparecem campanhas já enviadas (agendadas ou em andamento)."
              : "Nenhuma campanha em andamento na Biblioteca — crie e envie uma para atribuir aqui."}</small>
        </div>
        <div class="travado"><span class="travado-ponto" aria-hidden="true"></span><div><b>Início automático</b><small>O painel acompanha a conexão da conta e chama a campanha sem você abrir a Biblioteca.</small></div></div>
      </div>
    </div>

    <div class="api-oficial">
      <label class="chave"><input name="testador" type="checkbox"${rt.testador !== false ? " checked" : ""} /><span class="chave-trilho" aria-hidden="true"></span><span class="chave-texto"><b>Aceitar convite de testador e conectar a API oficial</b><small>O aceite roda no fim da rotina, na própria sessão da conta.</small></span></label>
      <p class="ajuda">O convite é enviado pelo <b>servidor</b>, com a sessão do Facebook do dono do app — quem cria a conta não precisa de acesso a ela. No fim da rotina, o Companion aceita o convite e autoriza a API oficial na própria sessão da conta.</p>
      <div class="api-oficial-linha">
        <span class="selo${H.convite.podeConvidar ? " selo-ok" : ""}">${H.convite.podeConvidar ? `convite automático · app ${esc(H.convite.appId)}` : "convite automático desligado"}</span>
        <button type="button" class="botao-fantasma" data-acao="copiarHandles">Copiar @ do lote</button>
        ${H.convite.podeConvidar ? `<button type="button" class="botao-fantasma" data-acao="convidarPendentes">Convidar pendentes</button>` : ""}
      </div>
      <p class="ajuda">${H.convite.podeConvidar
        ? `As contas do lote são convidadas logo depois do cadastro${H.convite.validoEm ? " · sessão testada" : ""}.`
        : "Sem a sessão do administrador no servidor, as contas só aceitam o convite quando ele já existir. O administrador conecta em uma vez, abaixo."}</p>
      ${H.convite.admin ? `<details class="api-oficial-admin">
        <summary>Sessão do Facebook do administrador</summary>
        <p class="ajuda">Abra <b>developers.facebook.com</b> logado como administrador do app, copie o <b>Cookie</b> de qualquer requisição (DevTools → Network → Copy → Copy as cURL, ou Application → Cookies) e cole aqui. Fica cifrado no servidor e nunca volta para a tela.</p>
        <label class="campo"><span>Cookie de developers.facebook.com</span>
          <textarea id="cookiesMeta" rows="3" class="mono" placeholder="c_user=…; xs=…; datr=…" spellcheck="false"></textarea></label>
        <div class="api-oficial-linha">
          <button type="button" class="botao-fantasma" data-acao="salvarConvite">Salvar sessão</button>
          <button type="button" class="botao-fantasma" data-acao="testarConvite"${H.convite.conectado ? "" : " disabled"}>Testar</button>
          <button type="button" class="botao-fantasma" data-acao="limparConvite"${H.convite.conectado ? "" : " disabled"}>Remover</button>
          <small class="dica">${H.convite.em ? `salva ${new Date(H.convite.em).toLocaleString("pt-BR")}` : "nenhuma sessão salva"}</small>
        </div>
      </details>` : ""}
    </div>
  </section>`;
}

// ── Passo 5 · Revisão ────────────────────────────────────────────────────
function passoLote(r) {
  const linhas = lerLinhas();
  const quantidade = Number(r.lote.quantidade) || 0;
  const modo = r.proxy.modo;
  const sms = r.lote.provedor === "sms";
  const smsBear = r.lote.provedor === "smsbear";
  const numeros = linhas.filter((l) => ehNumeroLinha(l.email)).length;
  const alvo = Math.max(1, (quantidade || linhas.length) - numeros);
  const preco = precoDo("smsbear", H.provedores);
  const pronto = lotePronto();
  const cloakStory = r.story.usar ? cloakDoLink(r.story.link) : null;
  const ajuda = smsBear
    ? "O número comprado entra na lista no lugar do e-mail e o código do Instagram chega por SMS: o painel busca a compra e entrega ao Companion sozinho."
    : sms
      ? "Os e-mails comprados no Hydra SMS entram na lista e o código chega pela API."
      : "Um e-mail por linha. Com a caixa conectada neste Chrome, basta <code>email;@usuario</code>.";
  return `<section class="passo-criador">
    <div class="sem-topo"><div><span class="eyebrow">05 / Revisão</span><h2>Conferir e executar</h2>
      <p class="ajuda">${ajuda}</p></div>
      <span class="selo selo-ok">${linhas.length} conta(s)</span></div>

    <div class="revisao-resumo">
      <div class="cartao mini"><span class="eyebrow">Contas</span><b>${quantidade || linhas.length || 0}</b><small>${linhas.length} linha(s) na lista${smsBear ? ` · ${numeros} número(s)` : ""}</small></div>
      <div class="cartao mini"><span class="eyebrow">Proxy</span><b>${modo === "pool" ? "Pool" : modo === "fixo" ? "Fixa" : "Direto"}</b><small>${modo === "pool" ? `${resumoPool().comVaga} com vaga` : modo === "fixo" ? "uma para o lote" : "IP do servidor"}</small></div>
      <div class="cartao mini"><span class="eyebrow">Provedor</span><b>${esc(NOME_PROVEDOR[r.lote.provedor] || "—")}</b><small>${r.lote.provedor === "gmail" ? "caixa conectada ou senha" : `${preco === null ? "preço indisponível" : reais(preco)} por conta`}</small></div>
      <div class="cartao mini"><span class="eyebrow">Simultâneas</span><b>${Number(r.lote.paralelo) || 1}×</b><small>${(Number(r.lote.paralelo) || 1) === 1 ? "uma criação por vez" : "janelas lado a lado"}</small></div>
      <div class="cartao mini"><span class="eyebrow">API oficial</span><b>${r.rotina.testador !== false ? "Auto" : "Off"}</b><small>${r.rotina.testador !== false ? (H.convite.podeConvidar ? "convite no cadastro + aceite no fim" : "aceite no fim · convite manual") : "sem convite de testador"}</small></div>
      <div class="cartao mini"><span class="eyebrow">Campanha</span><b>${r.lote.campanha ? "Sim" : "—"}</b><small>${r.lote.campanha ? esc(r.lote.campanhaNome || "campanha em andamento") : "nasce sem fila de publicação"}</small></div>
      <div class="cartao mini"><span class="eyebrow">Variações</span><b>${variacoesPerfil()}</b><small>${avatares().length} avatar · ${stories().length} story · ${(H.midia.perfis || []).length || 1} perfil</small></div>
    </div>

    ${r.story.usar
      ? `<p class="ajuda revisao-story">Story vai com ${cloakStory
        ? `o link cloakado <span class="mono">${esc(cloakStory.url)}</span>`
        : r.story.cloaker
          ? "o link do redirecionador (criado com cloaker no início do lote)"
          : `o link direto <span class="mono">${esc(r.story.link)}</span>`}.</p>`
      : ""}

    ${
      smsBear
        ? `<div class="sms-caixa">
            <div><b>Números do SMS Bear</b><small>${numeros} número(s) na lista · ${preco === null ? "preço indisponível agora" : `${reais(preco)} por número`}${H.provedores?.smsbear?.estoque !== null && H.provedores?.smsbear?.estoque !== undefined ? ` · ${Number(H.provedores.smsbear.estoque).toLocaleString("pt-BR")} em estoque` : ""}${H.provedores?.smsbear?.saldo !== null && H.provedores?.smsbear?.saldo !== undefined ? ` · saldo ${reais(H.provedores.smsbear.saldo)}` : ""}</small></div>
            <button class="btn prim sm" data-acao="comprarNumeros"${H.sms.comprando || preco === null ? " disabled" : ""}>${H.sms.comprando ? "Comprando…" : `Comprar ${alvo} número(s)${preco === null ? "" : ` · ${reais(preco * alvo)}`}`}</button>
            ${H.sms.erro ? `<p class="aviso-proxy">${esc(H.sms.erro)}</p>` : ""}
          </div>`
        : sms
          ? `<div class="sms-caixa">
              <div><b>E-mails do Hydra SMS</b><small>Cada compra entra na lista como e-mail comprado (código pela API, sem caixa de entrada).</small></div>
              <button class="btn prim sm" data-acao="comprarSms"${H.sms.comprando ? " disabled" : ""}>${H.sms.comprando ? "Comprando…" : "Comprar 1 e-mail"}</button>
              ${H.sms.erro ? `<p class="aviso-proxy">${esc(H.sms.erro)}</p>` : ""}
            </div>`
          : ""
    }

    <label class="campo"><span>Contas do lote</span>
      <textarea name="emails" rows="6" class="mono" placeholder="${smsBear ? "5516988350139;@usuario_final&#10;5516988350140;@outro_usuario" : "conta1@gmail.com;senhaDoEmail;@usuario_final&#10;conta2@mail.com"}">${esc(H.emails)}</textarea></label>
    <label class="campo campo-linha"><input name="conectados" type="checkbox"${H.conectados ? " checked" : ""} /><span>Os e-mails já estão conectados neste Chrome (dispensa a senha do e-mail)</span></label>
    <div class="campo"><span>Final do @ quando o nome se repete</span>
      ${chips(
        "sufixo",
        [
          ["numeros", "Números", "valdirsamucyck01, 02…"],
          ["letras", "Letras", "valdirsamucycka, b…"],
        ],
        r.lote.sufixo === "letras" ? "letras" : "numeros",
        "sufixo"
      )}
      <small class="dica">O nome no cadastro fica exatamente como você escreveu. Só o @ gerado ganha o final, e só quando duas contas usam o mesmo nome. O @ digitado na lista nunca muda.</small>
    </div>
    <div class="grade-criador-2">
      ${campo("senha", "Senha do Instagram", H.senha, { tipo: "password", limite: 200, dica: "De 8 a 200 caracteres, igual para o lote.", min: 8 })}
      <div class="campo"><span>Padrão de nascimento</span><div class="travado"><span class="travado-ponto" aria-hidden="true"></span><div><b>18+ garantido</b><small>Cada conta recebe uma data entre 19 e 46 anos, fixa no job.</small></div></div></div>
    </div>

    <div class="plano-criador">
      <div class="linha-acoes">
        <button class="btn prim" data-acao="montarPlano">Revisar plano do lote</button>
        ${H.plano ? `<button class="btn fant" data-acao="liberarLote">Liberar vagas</button>` : ""}
      </div>
      ${H.plano ? planoDoLote(H.plano) : ""}
    </div>

    <div class="terminal" data-terminal aria-live="polite">
      <div class="terminal-topo"><span class="terminal-luz" aria-hidden="true"></span><b>Execução</b><small>${rotuloDoTerminal()}</small></div>
      <div class="terminal-corpo" data-terminal-corpo>${H.terminal.linhas.map(linhaTerminal).join("") || `<div class="terminal-linha"><span class="terminal-hora">--:--:--</span><span class="terminal-tipo info">info:</span><span>Pronto para iniciar. Revise o plano e clique em Iniciar.</span></div>`}</div>
    </div>

    <div class="linha-acoes">
      <button class="btn prim" data-acao="iniciar"${pronto ? "" : " disabled"}>Iniciar em uma tacada</button>
      ${H.terminal.ativo ? `<button class="btn fant" data-acao="pararLote">Parar</button><button class="btn fant perigo" data-acao="cancelarLote">${H.confirmarCancelar ? "Confirmar cancelamento" : "Cancelar"}</button>` : ""}
      ${!H.terminal.ativo && H.terminal.pausado ? `<button class="btn prim" data-acao="continuarLote">Continuar de onde parou</button>` : ""}
      <span class="ajuda" data-aviso-criador>${esc(H.mensagem)}</span>
    </div>
  </section>`;
}

function planoDoLote(plano) {
  const r = plano.resumo || {};
  return `<div class="plano-caixa">
    <div class="proxy-resumo">
      <div class="cartao mini"><span class="eyebrow">Contas</span><b>${plano.quantidade}</b><small>lote ${esc(plano.lote)}</small></div>
      <div class="cartao mini"><span class="eyebrow">Com proxy</span><b>${r.comProxy ?? 0}</b><small>vagas reservadas</small></div>
      <div class="cartao mini"><span class="eyebrow">Com story</span><b>${r.comStory ?? 0}</b><small>figurinha + link</small></div>
      <div class="cartao mini"><span class="eyebrow">Com destaque</span><b>${r.comDestaque ?? 0}</b><small>highlight criado</small></div>
    </div>
    ${(plano.avisos || []).length ? `<ul class="avisos-lote">${plano.avisos.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}
    <div class="tabela-plano">
      <div class="linha-plano cabeca"><span>#</span><span>Conta</span><span>Proxy</span><span>Story</span></div>
      ${plano.contas
        .map(
          (c) => `<div class="linha-plano"><span>${c.indice}</span>
            <span class="plano-conta"><b>@${esc(c.username)}</b><small>${esc(c.email)}</small></span>
            <span>${c.proxy ? esc(c.proxy) : "<i>sem proxy</i>"}</span>
            <span>${c.story ? (c.destaque ? "story + destaque" : "story") : "—"}</span></div>`
        )
        .join("")}
    </div>
  </div>`;
}

function linhaTerminal(l) {
  return `<div class="terminal-linha"><span class="terminal-hora">${esc(l.hora)}</span><span class="terminal-tipo ${esc(l.tipo)}">${esc(l.tipo)}:</span><span>${esc(l.texto)}</span></div>`;
}

function logar(tipo, texto) {
  const agora = new Date();
  const hora = [agora.getHours(), agora.getMinutes(), agora.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
  const linhas = H.terminal.linhas;
  if (linhas.length && linhas[linhas.length - 1].texto === texto) return;
  linhas.push({ hora, tipo, texto });
  if (linhas.length > 120) linhas.splice(0, linhas.length - 120);
  const corpo = document.querySelector("[data-terminal-corpo]");
  if (corpo) {
    corpo.insertAdjacentHTML("beforeend", linhaTerminal(linhas[linhas.length - 1]));
    corpo.scrollTop = corpo.scrollHeight;
  }
}

// ── Cena ─────────────────────────────────────────────────────────────────
let embutidoAgora = false;

function conf() {
  if (H.carregando) return `<div class="carregando"><p>Lendo a receita do criador…</p></div>`;
  if (H.erro) return `<div class="vazio"><h3>Não consegui abrir o criador</h3><p>${esc(H.erro)}</p><button class="btn prim" data-acao="recarregar">Tentar de novo</button></div>`;
  const r = H.receita;
  if (!r || !ORDEM.includes(H.passo)) H.passo = "proxy";
  let conteudo = "";
  try {
    conteudo = { proxy: passoProxy, perfil: passoPerfil, story: passoStory, rotina: passoRotina, lote: passoLote }[H.passo](r);
  } catch (e) {
    // Um erro de render numa etapa não pode deixar o palco em branco (o clique
    // parecia "não funcionar"): mostra o motivo e o botão de voltar.
    console.error("[criador]", H.passo, e);
    conteudo = `<section class="passo-criador"><div class="vazio"><h3>Não consegui montar a etapa ${esc(H.passo)}</h3><p>${esc(e.message)}</p><button class="btn prim" data-passo="proxy">Voltar ao início</button></div></section>`;
  }
  // A etapa pinta os próprios controles com a cor dela (é o "tema" daquela tela):
  // proxy amarelo, story rosa, rotina laranja... Assim o selecionado nunca fica cinza.
  const corEtapa = CORES_PASSO[H.passo] || "var(--marca)";
  const corpo = `<div class="criador-conteudo" style="--cor-etapa:${corEtapa}">${conteudo}</div>`;
  if (embutidoAgora) return corpo;
  const indice = Math.max(0, ORDEM.indexOf(H.passo));
  const ultimo = indice === ORDEM.length - 1;
  const feitos = H.feitos || new Set();
  // Barra fixa: a etapa se confirma e avança sem precisar procurar o botão lá
  // embaixo. No fim da trilha ela vira o botão de iniciar o lote.
  const barra = `<div class="criador-barra" data-criador-barra>
    <button type="button" class="btn fant" data-acao="passoAnterior"${indice <= 0 ? " disabled" : ""}>Voltar</button>
    <span class="criador-barra-nota">Etapa ${indice + 1} de ${ORDEM.length} · ${esc(PASSOS[indice][1])}${
      feitos.has(H.passo) ? " · conferida" : ""
    }</span>
    ${
      ultimo
        ? `<button type="button" class="btn prim" data-acao="iniciar"${lotePronto() ? "" : " disabled"}>Iniciar em uma tacada</button>`
        : `<button type="button" class="btn prim" data-acao="proximoPasso">Próxima etapa</button>`
    }
  </div>`;
  return `<nav class="passos-criador" aria-label="Etapas do criador">${PASSOS.map(
    ([id, titulo, sub], i) => {
      const atual = H.passo === id;
      const feito = feitos.has(id) && !atual;
      return `<button class="passo${atual ? " atual" : ""}${feito ? " feito" : ""}" data-passo="${id}" style="--cor:${CORES_PASSO[id] || "var(--marca)"}"${atual ? ' aria-current="step"' : ""}>
      <span class="passo-num" aria-hidden="true">${feito ? "✓" : String(i + 1).padStart(2, "0")}</span>
      <span class="passo-txt"><b>${esc(titulo)}</b><small>${esc(feito ? "conferida" : sub)}</small></span>
      <i class="passo-bot" aria-hidden="true"></i></button>`;
    }
  ).join("")}</nav>${corpo}${barra}`;
}

export function vCriador({ embutido = false } = {}) {
  embutidoAgora = embutido;
  return `<div class="criador-tela${embutido ? " criador-embutido" : ""}" data-criador>
    ${
      embutido
        ? ""
        : `<div class="sem-topo">
      <div><span class="eyebrow">Criação</span><h1>Criador de contas</h1>
        <p class="ajuda">Proxy, perfil e Story na mesma receita. Um lote, uma tacada — as vagas de proxy são reservadas antes de começar.</p></div>
    </div>`
    }
    <div data-criador-conteudo>${conf()}</div>
  </div>`;
}

function marcarEtapaDoHero() {
  for (const botao of document.querySelectorAll("[data-passo-hero]")) {
    const ativo = botao.dataset.passoHero === H.passo;
    botao.classList.toggle("atual", ativo);
    if (ativo) botao.setAttribute("aria-current", "step");
    else botao.removeAttribute("aria-current");
  }
  const indice = ORDEM.indexOf(H.passo);
  const anterior = document.querySelector("[data-passo-anterior]");
  if (anterior) anterior.disabled = indice <= 0;
  const proximo = document.querySelector("[data-passo-proximo]");
  if (proximo) {
    proximo.hidden = indice === ORDEM.length - 1;
    proximo.textContent = indice === ORDEM.length - 2 ? "Ir para a revisão" : "Continuar";
  }
}

function pintar() {
  const alvo = document.querySelector("[data-criador-conteudo]");
  if (alvo) alvo.innerHTML = conf();
  marcarEtapaDoHero();
  atualizarLateral();
  sincronizarFigurinhaFoto();
  if (document.querySelector("[data-story-preview]")) tocarPrevia();
  else pararPrevia();
  agendarPrevia();
  guardarEstado();
}

const Y_POSICAO = { topo: 18, meio: 50, base: 86 };
function posicaoDe(y) {
  const alvo = Number(y);
  if (!Number.isFinite(alvo)) return "base";
  return ["topo", "meio", "base"].reduce((melhor, p) => (Math.abs(Y_POSICAO[p] - alvo) < Math.abs(Y_POSICAO[melhor] - alvo) ? p : melhor), "base");
}

function lerReceitaDom() {
  const q = (n) => document.querySelector(`[data-criador] [name="${n}"]`);
  const existe = (n) => !!q(n);
  // Campo ausente (outra etapa aberta) mantém o valor salvo: salvar não apaga.
  const v = (n, padrao = "") => (existe(n) ? (q(n).value ?? "").trim() : padrao);
  const bruto = (n, padrao = "") => (existe(n) ? (q(n).value ?? "") : padrao);
  const m = (n, padrao = false) => (existe(n) ? q(n).checked === true : padrao);
  const base = H.receita;
  const baseStory = base.story || {};
  const baseFig = baseStory.figurinha || {};
  const baseRotina = base.rotina || {};
  const posicao = v("posicaoStory") || posicaoDe(baseFig.y);
  return {
    proxy: {
      modo: document.querySelector('[data-criador] [name="proxyModo"]:checked')?.value || base.proxy.modo,
      proxyId: v("proxyId", base.proxy.proxyId),
      dispositivo: base.proxy.dispositivo,
      limparMetadados: true,
    },
    perfil: {
      nome: v("nome", base.perfil.nome) || base.perfil.nome,
      profissional: m("profissional", base.perfil.profissional),
      tipo: v("tipo", base.perfil.tipo) || base.perfil.tipo,
      categoria: v("categoria", base.perfil.categoria) || base.perfil.categoria,
      bio: bruto("bio", base.perfil.bio),
      link: v("linkBio", base.perfil.link),
      foto: base.perfil.foto,
      avatares: [...(base.perfil.avatares || [])],
      alternar: avatares().length > 1,
    },
    story: {
      usar: m("usarStory", baseStory.usar),
      link: v("linkStory", baseStory.link),
      texto: v("textoStory", baseStory.texto) || "",
      destaque: m("destaque", baseStory.destaque),
      titulo: v("tituloDestaque", baseStory.titulo) || baseStory.titulo || "VIP",
      cloaker: m("cloakerLink", baseStory.cloaker),
      repetir: m("repetirStory", baseStory.repetir),
      repetirHoras: Number(v("repetirHoras", baseStory.repetirHoras)) || Number(baseStory.repetirHoras) || 24,
      espera: v("esperaStory", baseStory.espera ?? 20) === "" ? 0 : Math.min(60, Math.max(0, Math.round(Number(v("esperaStory", baseStory.espera ?? 20)) || 0))),
      linkNativo: baseStory.linkNativo || "auto",
      foto: baseStory.foto,
      fotos: [...(baseStory.fotos || [])],
      sticker: baseStory.sticker || "",
      tipo: baseStory.tipo || "pilula",
      figurinha: {
        cor: v("corFigurinha", baseFig.cor) || "#ffffff",
        corTexto: v("corTexto", baseFig.corTexto) || "#111827",
        escala: Number(v("escalaFigurinha", baseFig.escala)) || Number(baseFig.escala) || 100,
        x: posicao === "livre" ? Number(baseFig.x) || 50 : 50,
        y: posicao === "livre" ? Number(baseFig.y) || 72 : Y_POSICAO[posicao] ?? 72,
        livre: posicao === "livre",
      },
      mencao: v("mencaoStory", baseStory.mencao ? `@${baseStory.mencao}` : "").replace(/^@/, "").toLowerCase(),
      alternar: stories().length > 1,
    },
    rotina: {
      preset: baseRotina.preset,
      navegar: m("navegar", baseRotina.navegar),
      curtir: m("curtir", baseRotina.curtir),
      salvarPosts: m("salvarPosts", baseRotina.salvarPosts),
      seguir: m("seguir", baseRotina.seguir),
      dm: m("dm", baseRotina.dm),
      dmTexto: bruto("dmTexto", baseRotina.dmTexto),
      perfisSeguir: bruto("perfisSeguir", baseRotina.perfisSeguir),
      destino: v("destino", baseRotina.destino) || baseRotina.destino,
      regiao: v("regiao", baseRotina.regiao) || baseRotina.regiao,
      limiteCurtidas: Number(v("limiteCurtidas", baseRotina.limiteCurtidas)) || baseRotina.limiteCurtidas,
      limiteSalvos: baseRotina.limiteSalvos,
      testador: m("testador", baseRotina.testador !== false),
      // O link da API nunca vem do DOM: quem gera é o servidor, na hora do Start.
      oauthInstagram: baseRotina.oauthInstagram || "",
    },
    lote: {
      intervalo: Number(v("intervalo", base.lote.intervalo)) || base.lote.intervalo,
      minutos: Number(v("minutos", base.lote.minutos)) || base.lote.minutos,
      provedor: base.lote.provedor,
      // Criações simultâneas: o chip grava direto na receita, não há input na tela.
      paralelo: Math.min(5, Math.max(1, Number(base.lote.paralelo) || 1)),
      quantidade: existe("quantidade") ? Number(q("quantidade").value) || 0 : Number(base.lote.quantidade) || 0,
      // Campanha em andamento que recebe a conta assim que ela conectar na API.
      campanha: v("campanha", base.lote.campanha) || "",
      campanhaNome: (H.campanhas || []).find((c) => c.id === (v("campanha", base.lote.campanha) || ""))?.nome || base.lote.campanhaNome || "",
      // Final do @ gerado: números (01, 02…) ou uma letra (a, b…). O @ digitado manda.
      sufixo: base.lote.sufixo === "letras" ? "letras" : "numeros",
    },
    midia: H.receita.midia,
  };
}

async function carregar() {
  H.carregando = true;
  H.erro = "";
  pintar();
  try {
    const [rec, pool, bib] = await Promise.allSettled([H.api("criador"), H.api("proxies"), H.api("biblioteca")]);
    if (rec.status === "rejected") throw rec.reason;
    H.receita = rec.value.receita;
    H.navegador = rec.value.navegador || null;
    H.convite = rec.value.convite || H.convite;
    H.proxies = Array.isArray(pool.value?.proxies) ? pool.value.proxies : [];
    // A Rotina só oferece campanha já enviada: rascunho não tem fila para receber a conta.
    H.campanhas = (bib.value?.campanhas || [])
      .filter((c) => ["agendada", "parcial"].includes(c.status))
      .map((c) => ({ id: c.id, nome: c.nome, posts: (c.posts || []).length, contas: (c.destinos || []).length }));
    await carregarMidias();
    consultarProvedores().catch(() => {});
    // Um lote que já estava rodando volta para a tela: fechar a aba não perde nada.
    retomarJob().catch(() => {});
  } catch (e) {
    H.erro = e.message;
  } finally {
    H.carregando = false;
    pintar();
  }
}

async function salvarReceita(aviso, silencioso = true) {
  try {
    const r = await H.api("criador", { metodo: "PUT", corpo: lerReceitaDom() });
    const midia = H.midia;
    H.receita = r.receita;
    H.midia = midia;
    if (!silencioso) H.mensagem = "Receita salva.";
    return true;
  } catch (e) {
    H.mensagem = e.message;
    if (!silencioso) aviso?.(e.message);
    return false;
  }
}

// `email;@usuario` com a caixa conectada; `email;senha;@usuario` sem ela.
function lerLinhas() {
  return H.emails
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .filter(Boolean)
    .map((linha) => {
      const partes = linha.split(/[;\t]/).map((x) => x.trim());
      const email = (partes[0] || "").toLowerCase();
      // Número do SMS Bear e e-mail comprado não pedem senha: o código vem pela API.
      if (H.conectados || HYDRA.test(email) || ehNumeroLinha(email)) return { email, senha: "", username: (partes[1] || "").replace(/^@/, "").toLowerCase() };
      return { email, senha: partes[1] || "", username: (partes[2] || "").replace(/^@/, "").toLowerCase() };
    });
}

// ── Composição do Story (mesma geometria do Companion) ───────────────────
function imagemJpeg(url, largura, altura) {
  return (async () => {
    const resp = await fetch(`/api/criador/imagem?url=${encodeURIComponent(url)}`, { headers: { "x-estudio": "1" } });
    if (!resp.ok) {
      let msg = "Não consegui baixar a foto escolhida.";
      try {
        msg = (await resp.json()).erro || msg;
      } catch {}
      throw Error(msg);
    }
    const bmp = await createImageBitmap(await resp.blob());
    const tela = document.createElement("canvas");
    tela.width = largura;
    tela.height = altura;
    const ctx = tela.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    const escala = Math.max(largura / bmp.width, altura / bmp.height);
    const w = bmp.width * escala;
    const h = bmp.height * escala;
    ctx.drawImage(bmp, (largura - w) / 2, (altura - h) / 2, w, h);
    bmp.close?.();
    return tela.toDataURL("image/jpeg", 0.9);
  })();
}

function imagemPreta() {
  const tela = document.createElement("canvas");
  tela.width = 1080;
  tela.height = 1920;
  const ctx = tela.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 1080, 1920);
  return tela.toDataURL("image/jpeg", 0.85);
}

const bitmaps = new Map();
function bitmapDe(url) {
  if (bitmaps.has(url)) return bitmaps.get(url);
  const pedido = new Promise((ok, erro) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => ok(img);
    img.onerror = () => erro(Error("foto indisponível"));
    img.src = url;
  });
  bitmaps.set(url, pedido);
  pedido.catch(() => bitmaps.delete(url));
  return pedido;
}

async function bitmapRemoto(url) {
  const resp = await fetch(`/api/criador/imagem?url=${encodeURIComponent(url)}`, { headers: { "x-estudio": "1" } });
  if (!resp.ok) throw Error("foto indisponível");
  return await createImageBitmap(await resp.blob());
}

async function bitmapDaBase(url) {
  if (/^data:/.test(url)) return bitmapDe(url);
  return bitmapRemoto(url);
}

// Pílula branca com o link azul e o texto do usuário — o mesmo desenho das
// figurinhas do kit (canvas 1080×208, anel cinza, Bebas Neue), com qualquer texto.
const AZUL_FIGURINHA = "#008bfc";
let fonteFigurinha = null;
function carregarFonteFigurinha() {
  if (!fonteFigurinha) {
    fonteFigurinha = new FontFace("BebasFigurinha", "url(/fonts/bebas-neue.woff2)")
      .load()
      .then((face) => {
        document.fonts.add(face);
        return true;
      })
      .catch(() => false);
  }
  return fonteFigurinha;
}

async function pilulaDoTexto(texto) {
  const larguraTela = 1080;
  const alturaTela = 208;
  const pilula = 150;
  const anel = 7;
  const icone = 121;
  const gapIcone = 38;
  const padEsq = 21;
  const padDir = 40;
  const limite = 600;

  const tela = document.createElement("canvas");
  tela.width = larguraTela;
  tela.height = alturaTela;
  const c = tela.getContext("2d");
  await carregarFonteFigurinha();

  const conteudo = String(texto || "").trim().toUpperCase().slice(0, 30) || "SEU TEXTO";
  let fonte = 126;
  const fonteCanvas = () => (c.font = `${fonte}px BebasFigurinha, "Bebas Neue", Inter, sans-serif`);
  fonteCanvas();
  let larguraTexto = c.measureText(conteudo).width;
  if (larguraTexto > limite) {
    fonte = (fonte * limite) / larguraTexto;
    fonteCanvas();
    larguraTexto = c.measureText(conteudo).width;
  }

  const largura = padEsq + icone + gapIcone + larguraTexto + padDir;
  const x0 = (larguraTela - largura) / 2;
  const y0 = (alturaTela - pilula) / 2;

  // Anel cinza com sombra, depois a pílula branca — igual ao PNG do kit.
  c.save();
  c.shadowColor = "rgba(0,0,0,.34)";
  c.shadowBlur = 12;
  c.shadowOffsetY = 7;
  c.fillStyle = "#a9a8a7";
  c.beginPath();
  c.roundRect(x0 - anel, y0 - anel, largura + anel * 2, pilula + anel * 2, 46);
  c.fill();
  c.restore();
  c.fillStyle = "#fdfdfd";
  c.beginPath();
  c.roundRect(x0, y0, largura, pilula, 40);
  c.fill();

  try {
    const img = await bitmapDe("/img/stickers/icone-link.png");
    c.drawImage(img, x0 + padEsq, alturaTela / 2 - icone / 2, icone, icone);
  } catch {
    /* sem o ícone, a pílula continua legível */
  }

  const cap = c.measureText("H").actualBoundingBoxAscent;
  const tx = x0 + padEsq + icone + gapIcone;
  const ty = alturaTela / 2 + cap / 2;
  c.fillStyle = AZUL_FIGURINHA;
  c.strokeStyle = AZUL_FIGURINHA;
  c.lineWidth = Math.max(1.2, fonte * 0.02);
  c.lineJoin = "round";
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  c.strokeText(conteudo, tx, ty);
  c.fillText(conteudo, tx, ty);
  return tela;
}

// Menção do Story: pílula branca logo acima da figurinha — igual ao que o
// Companion publica, só que desenhada aqui para a prévia mostrar na hora.
function desenharMencao(ctx, s, referencia) {
  const usuario = `@${String(s.mencao || "").trim().replace(/^@/, "")}`;
  if (usuario === "@") return null;
  const escala = (Number(s.figurinha?.escala) || 100) / 100;
  ctx.font = `700 ${42 * escala}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const largura = Math.min(940, ctx.measureText(usuario).width + 84 * escala);
  const altura = 100 * escala;
  const centroY = referencia?.y ?? (Number(s.figurinha?.y) || 72) * 19.2;
  const acima = (referencia?.altura ?? 136 * escala) / 2 + 28 * escala;
  const y = Math.max(altura / 2 + 8, Math.min(1920 - altura / 2, centroY - acima - altura / 2));
  const x = 540;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(x - largura / 2, y - altura / 2, largura, altura, 26 * escala);
  ctx.fill();
  ctx.fillStyle = "#111827";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(usuario, x, y, largura - 60 * escala);
  return { x: x / 1080, y: y / 1920, width: largura / 1080, height: altura / 1920 };
}

// Chip que mostra, no formulário, como a menção vai sair no Story.
function atualizarMencaoNaTela(valor) {
  const caixa = document.querySelector("[data-mencao-preview]");
  if (!caixa) return;
  const usuario = String(valor || "").trim().replace(/^@/, "").toLowerCase();
  caixa.classList.toggle("vazia", !usuario);
  const pilula = caixa.querySelector(".mencao-figurinha-pilula");
  if (pilula) pilula.textContent = `@${usuario || "parceiro"}`;
  const nota = caixa.querySelector("small");
  if (nota) {
    nota.textContent = usuario
      ? "É assim que a menção aparece no Story."
      : "A menção aparece no Story assim que você digitar o @.";
  }
}

function desenharFigurinha(ctx, s) {
  const f = s.figurinha || {};
  const escala = (Number(f.escala) || 100) / 100;
  const altura = 150 * escala;
  const texto = String(s.texto || "").trim().toUpperCase();
  ctx.font = `800 ${46 * escala}px Inter, system-ui, -apple-system, "Segoe UI", sans-serif`;
  const larguraTexto = ctx.measureText(texto).width;
  const largura = Math.min(980, larguraTexto + 210 * escala);
  const x = Math.max(largura / 2, Math.min(1080 - largura / 2, (Number(f.x) || 50) * 10.8));
  const y = Math.max(altura / 2, Math.min(1920 - altura / 2, (Number(f.y) || 68) * 19.2));
  // Pílula branca com sombra: mesma linguagem do sticker de link do Instagram.
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.42)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 11;
  ctx.fillStyle = f.cor || "#ffffff";
  ctx.beginPath();
  ctx.roundRect(x - largura / 2, y - altura / 2, largura, altura, altura / 2);
  ctx.fill();
  ctx.restore();
  // Selo azul com o elo da corrente.
  const raio = altura * 0.34;
  const cx = x - largura / 2 + 32 * escala + raio;
  ctx.fillStyle = "#2f6bff";
  ctx.beginPath();
  ctx.arc(cx, y, raio, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(3, 7 * escala);
  ctx.lineCap = "round";
  const elo = raio * 0.52;
  for (const lado of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + lado * elo * 0.5, y);
    ctx.rotate(-Math.PI / 4);
    ctx.beginPath();
    ctx.roundRect(-elo * 0.62, -elo * 0.32, elo * 1.24, elo * 0.64, elo * 0.32);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = f.corTexto || "#111827";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const tx = cx + raio + 28 * escala;
  ctx.fillText(texto, tx, y, Math.max(1, x + largura / 2 - 32 * escala - tx));
  if (s.mencao) desenharMencao(ctx, s, { y, altura });
}

// Devolve o retângulo normalizado da figurinha (o mesmo que vira o hotspot clicável).
async function desenharSticker(ctx, sticker, s) {
  if (!sticker) return null;
  const f = s.figurinha || {};
  const escala = (Number(f.escala) || 100) / 100;
  const largura = Math.min(900, 620 * escala);
  try {
    const img = sticker === "sticker_custom" ? await pilulaDoTexto(s.texto) : await bitmapDe(arquivoDoSticker(sticker));
    const altura = (img.height / img.width) * largura;
    const x = Math.max(largura / 2, Math.min(1080 - largura / 2, (Number(f.x) || 50) * 10.8));
    const y = Math.max(altura / 2, Math.min(1920 - altura / 2, (Number(f.y) || 68) * 19.2));
    // Sombra suave: a figurinha ganha corpo e não some em foto clara nem parece colada.
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.42)";
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
    ctx.drawImage(img, x - largura / 2, y - altura / 2, largura, altura);
    ctx.restore();
    return { x: x / 1080, y: y / 1920, width: largura / 1080, height: altura / 1920 };
  } catch {
    return null;
  }
}

let previaToken = 0;
let previaTimer = 0;
async function desenharPrevia() {
  const tela = document.querySelector("[data-story-preview]");
  if (!tela || !H.receita) return;
  const token = ++previaToken;
  const ctx = tela.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 1080, 1920);
  const foto = stories()[Math.min(H.previaIndice || 0, Math.max(0, stories().length - 1))] || H.receita.story.foto;
  if (foto) {
    try {
      const bmp = await bitmapDaBase(foto);
      if (token !== previaToken) return;
      const escala = Math.max(1080 / bmp.width, 1920 / bmp.height);
      const w = bmp.width * escala;
      const h = bmp.height * escala;
      ctx.drawImage(bmp, (1080 - w) / 2, (1920 - h) / 2, w, h);
    } catch {
      /* fundo preto continua */
    }
  }
  if (token !== previaToken) return;
  const s = cfgDaFoto(Math.min(H.previaIndice || 0, Math.max(0, stories().length - 1)));
  const png = await desenharSticker(ctx, s.sticker, s);
  if (!png) desenharFigurinha(ctx, s);
  // Com figurinha PNG/texto livre a imagem composta não leva a menção (o Companion
  // desenha a dele); na prévia ela aparece para conferir o @.
  else if (s.mencao) desenharMencao(ctx, s, { y: png.y * 1920, altura: png.height * 1920 });
}
function storyDoDom() {
  const q = (n) => document.querySelector(`[data-criador] [name="${n}"]`);
  const tem = (n) => !!q(n);
  const v = (n, padrao = "") => (tem(n) ? (q(n).value ?? "").trim() : padrao);
  const base = H.receita?.story || {};
  const baseFig = base.figurinha || {};
  // O select é só um atalho: em "livre", quem manda é o x/y que o arraste escreveu
  // na receita — é o que mantém a prévia e o Story na mesma posição.
  const posicao = String(v("posicaoStory") || (baseFig.livre ? "livre" : posicaoDe(baseFig.y)));
  return {
    texto: v("textoStory", base.texto) || base.texto,
    mencao: v("mencaoStory", base.mencao ? `@${base.mencao}` : "").replace(/^@/, "").toLowerCase(),
    figurinha: {
      cor: v("corFigurinha", baseFig.cor) || baseFig.cor || "#ffffff",
      corTexto: v("corTexto", baseFig.corTexto) || baseFig.corTexto || "#111827",
      escala: Number(v("escalaFigurinha", baseFig.escala)) || Number(baseFig.escala) || 100,
      x: posicao === "livre" ? Number(baseFig.x) || 50 : 50,
      y: posicao === "livre" ? Number(baseFig.y) || 72 : Y_POSICAO[posicao] ?? baseFig.y ?? 72,
    },
  };
}
function agendarPrevia() {
  clearTimeout(previaTimer);
  previaTimer = setTimeout(() => desenharPrevia(), 120);
}

// Figurinha por foto: cada Story pode usar um PNG/texto próprio; vazio herda a geral.
function figurinhasPorFoto() {
  const lista = H.receita?.story?.figurinhas;
  return Array.isArray(lista) ? lista : [];
}

function cfgDaFoto(indice) {
  const cfg = storyDoDom();
  const item = figurinhasPorFoto()[indice] || {};
  return {
    ...cfg,
    texto: item.texto || cfg.texto,
    sticker: item.sticker || H.receita?.story?.sticker || "",
  };
}

function definirFigurinhaFoto(campo, valor) {
  if (!H.receita) return;
  const lista = Array.isArray(H.receita.story.figurinhas) ? [...H.receita.story.figurinhas] : [];
  const indice = Math.min(H.previaIndice || 0, Math.max(0, stories().length - 1));
  const atual = { ...(lista[indice] || {}) };
  if (valor) atual[campo] = valor;
  else delete atual[campo];
  lista[indice] = atual;
  H.receita.story.figurinhas = lista;
}

// Contador e os dois campos da foto que está na prévia acompanham o índice.
function sincronizarFigurinhaFoto() {
  const total = Math.max(1, stories().length);
  const indice = Math.min(Math.max(0, H.previaIndice || 0), total - 1);
  for (const el of document.querySelectorAll("[data-previa-contador]")) el.textContent = `${indice + 1}/${total}`;
  const item = figurinhasPorFoto()[indice] || {};
  const sel = document.querySelector('[data-criador] [data-sel] input[name="stickerFoto"]');
  if (sel && sel.value !== (item.sticker || "")) {
    // Sincroniza sem disparar "change": quem manda no estado é a receita.
    const raiz = sel.closest("[data-sel]");
    const opcao = raiz?.querySelector(`.sel-opcao[data-v="${item.sticker || ""}"]`);
    if (opcao && raiz) {
      for (const o of raiz.querySelectorAll(".sel-opcao")) o.setAttribute("aria-selected", String(o === opcao));
      sel.value = item.sticker || "";
      const rotulo = raiz.querySelector(".sel-rotulo");
      if (rotulo) rotulo.textContent = opcao.querySelector(".sel-texto b")?.textContent || opcao.textContent.trim();
    }
  }
  const txt = document.querySelector('[data-criador] [name="textoFoto"]');
  if (txt && document.activeElement !== txt && txt.value !== (item.texto || "")) txt.value = item.texto || "";
}

function irParaFoto(indice) {
  const total = stories().length;
  if (!total) return;
  H.previaIndice = ((indice % total) + total) % total;
  sincronizarFigurinhaFoto();
  agendarPrevia();
}

// A prévia passa sozinha pelas fotos do ZIP (2,8 s cada). Segue rodando ao trocar de
// etapa? Não: some o canvas, o laço se encerra sozinho e o botão volta ao normal.
let previaAuto = 0;
let previaRodando = false;
function pararPrevia() {
  previaRodando = false;
  clearInterval(previaAuto);
  const botao = document.querySelector("[data-previa-play]");
  if (botao) {
    botao.setAttribute("aria-pressed", "false");
    botao.textContent = "Retomar automático";
  }
}
function tocarPrevia() {
  if (previaRodando || !document.querySelector("[data-story-preview]") || stories().length < 2) return;
  previaRodando = true;
  clearInterval(previaAuto);
  previaAuto = setInterval(() => {
    if (!document.querySelector("[data-story-preview]")) return pararPrevia();
    irParaFoto((Math.min(H.previaIndice || 0, stories().length - 1) + 1) % stories().length);
  }, 2800);
  const botao = document.querySelector("[data-previa-play]");
  if (botao) {
    botao.setAttribute("aria-pressed", "true");
    botao.textContent = "Passando automático";
  }
}

// Lateral do Maturador: o resumo acompanha o que está sendo montado.
function atualizarLateral() {
  const set = (chave, valor) => {
    for (const el of document.querySelectorAll(`[data-resumo="${chave}"]`)) el.textContent = valor;
  };
  if (!H.receita) return;
  const pool = resumoPool();
  const story = H.receita.story;
  const modo = H.receita.proxy.modo;
  set("contas", String(Number(H.receita.lote.quantidade) || lerLinhas().length));
  set("proxies", modo === "pool" ? `Pool · ${pool.comVaga} com vaga` : modo === "fixo" ? "Proxy fixa" : "Sem proxy");
  set("story", story.usar ? (stories().length ? `${stories().length} foto(s)` : "fundo preto") : "Desligado");
  set("destaque", story.usar && story.destaque ? story.titulo : "—");
  set("figurinha", story.usar ? story.texto : "—");
  set("variacoes", String(variacoesPerfil()));
  set("rotina", H.receita.rotina.preset);
  set("simultaneas", `${Number(H.receita.lote.paralelo) || 1}×`);
}

function contasParaEnvio(plano) {
  const linhas = lerLinhas();
  return plano.contas.map((c) => {
    const linha = linhas.find((l) => l.email === c.email) || {};
    const hydra = HYDRA.test(c.email);
    const numero = ehNumeroLinha(c.email);
    return {
      email: c.email,
      username: c.username,
      senha: hydra || numero || H.conectados ? "" : linha.senha || "",
      ...(hydra || numero || H.conectados ? { pulaLogin: true } : {}),
      // Número do SMS Bear: o auxiliar abre o cadastro com ele e pede o código ao painel.
      ...(numero || c.sms ? { numero: c.numero || c.email, sms: true } : {}),
      // A proxy reservada no plano viaja por id; a tela só recebe a URL na hora de
      // entregar o lote ao auxiliar local.
      ...(c.proxyId ? { proxyId: c.proxyId } : {}),
    };
  });
}

function girar(lista, capa) {
  if (!lista.length) return [];
  const n = Math.min(Math.max(0, capa | 0), lista.length - 1);
  return [...lista.slice(n), ...lista.slice(0, n)];
}

// A mesma ordem do "girar", mas devolvendo os índices: é o que liga cada foto à
// figurinha que o usuário escolheu só para ela.
function ordemGirando(lista, capa) {
  if (!lista.length) return [];
  const n = Math.min(Math.max(0, capa | 0), lista.length - 1);
  return [...lista.slice(n).map((_, i) => n + i), ...lista.slice(0, n).map((_, i) => i)];
}

async function comporStory(base, story) {
  const tela = document.createElement("canvas");
  tela.width = 1080;
  tela.height = 1920;
  const ctx = tela.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 1080, 1920);
  if (base) {
    const bmp = await bitmapDaBase(base);
    const escala = Math.max(1080 / bmp.width, 1920 / bmp.height);
    const w = bmp.width * escala;
    const h = bmp.height * escala;
    ctx.drawImage(bmp, (1080 - w) / 2, (1920 - h) / 2, w, h);
  }
  const geometria = await desenharSticker(ctx, story.sticker ?? H.receita.story.sticker, story);
  return { url: tela.toDataURL("image/jpeg", 0.9), geometria };
}

// Capa do destaque: JPEG pequeno da foto escolhida, para o highlight não repetir
// a imagem do Story em todas as contas.
async function capaDoDestaque(base) {
  const tela = document.createElement("canvas");
  tela.width = 480;
  tela.height = 854;
  const ctx = tela.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 480, 854);
  try {
    const bmp = await bitmapDaBase(base);
    const escala = Math.max(480 / bmp.width, 854 / bmp.height);
    const w = bmp.width * escala;
    const h = bmp.height * escala;
    ctx.drawImage(bmp, (480 - w) / 2, (854 - h) / 2, w, h);
  } catch {
    /* fundo preto */
  }
  return tela.toDataURL("image/jpeg", 0.82);
}

async function iniciar(aviso) {
  const linhas = lerLinhas();
  if (!H.plano || H.plano.contas.length !== linhas.length) throw Error("Revise o plano deste lote antes de iniciar.");
  if (H.senha.length < 8) throw Error("Informe a senha do Instagram (8 a 200 caracteres).");
  const contas = contasParaEnvio(H.plano);
  const faltando = contas.find((c) => !c.pulaLogin && !c.senha);
  if (faltando) throw Error(`Informe a senha do e-mail de ${faltando.email} (ou marque que a caixa já está conectada).`);
  // Lote novo começa do zero nos controles: sem "continuar" pendente nem cancelar armado.
  H.terminal.pausado = false;
  H.confirmarCancelar = false;
  H.sms.encerrado = "";
  H.sms.trocas = {};

  const receita = H.receita;
  if (receita.story.usar && !receita.story.link) throw Error("Informe o link do Story (https://) antes de iniciar.");

  // Criações simultâneas: uma fila por janela. O Companion não abre duas no mesmo
  // Chrome — quem resolve isso é o auxiliar local, que abre um Chrome por conta.
  // Sem o auxiliar (e sem navegador anti-detect) o lote NÃO trava: ele roda em
  // fila única no Companion. Número do SMS Bear também não exige o auxiliar: o
  // painel consulta a compra e entrega o código ao Companion.
  const paraleloPedido = Math.min(MAX_PARALELO, Math.max(1, Number(receita.lote.paralelo) || 1));
  const navegador = motorDoNavegador();
  const precisaAuxiliar = paraleloPedido > 1 && !navegador.antiDetect;
  const local = precisaAuxiliar ? await consultarAuxiliar() : estLocal();
  const usaAuxiliar = precisaAuxiliar && local.conectado;
  const paralelo = usaAuxiliar || !precisaAuxiliar ? paraleloPedido : 1;
  const semAuxiliar = precisaAuxiliar && !usaAuxiliar;

  if (usaAuxiliar && local.desatualizado) {
    throw Error(
      "O auxiliar conectado é antigo e não abre com cloaker nem proxy. Baixe o auxiliar novo no cartão “Auxiliar local”, encerre o que está aberto e conecte o código novo."
    );
  }

  H.terminal = { linhas: [], ativo: true, ultimaNota: "", conta: -1, falhas: 0, timer: 0 };
  if (semAuxiliar) {
    logar(
      "warn",
      `auxiliar local não conectado: o lote segue uma conta por vez no Companion (${paraleloPedido} ao mesmo tempo pediria o auxiliar)`
    );
  }

  // O auxiliar aplica proxy e cloaker sozinho, mas precisa da URL da proxy reservada
  // para cada conta — o plano só carrega o id, o segredo vem do servidor aqui.
  if (usaAuxiliar && receita.proxy.modo !== "direto") {
    const ids = [...new Set(contas.map((c) => c.proxyId).filter(Boolean))];
    const urls = ids.length
      ? await H.api("criador/proxies", { metodo: "POST", corpo: { ids } })
          .then((r) => r?.urls || {})
          .catch((e) => {
            logar("warn", `proxies do auxiliar: ${e.message}`);
            return {};
          })
      : {};
    let quantas = 0;
    for (const c of contas) {
      if (c.proxyId && urls[c.proxyId]) {
        c.proxy = urls[c.proxyId];
        quantas++;
      }
    }
    logar(
      quantas ? "ok" : "warn",
      quantas
        ? `saída do auxiliar: ${quantas} conta(s) com proxy própria e cloaker do aparelho`
        : "auxiliar sem proxy: o pool não devolveu as reservas deste lote"
    );
  }
  const cfg = storyDoDom();
  logar("info", `receita carregada · ${contas.length} conta(s) · ${receita.proxy.limparMetadados ? "metadados limpos" : ""}`.trim());
  logar(
    "info",
    paralelo > 1
      ? `${paralelo} criações simultâneas ${usaAuxiliar ? "no auxiliar local" : `no ${navegador.rotulo}`} · ${Math.ceil(contas.length / paralelo)} conta(s) por fila`
      : "uma criação por vez · fila do Companion"
  );
  logar("info", receita.proxy.modo === "direto" ? "sem proxy · IP do servidor" : receita.proxy.modo === "fixo" ? "iniciando proxy fixa" : "iniciando proxy do pool");
  logar("info", `aparelho: ${receita.proxy.dispositivo} · hash fixo por conta`);
  pintar();

  // API oficial: o link de autorização nasce no servidor, com state assinado para
  // este usuário, e é usado no fim de cada conta — sem trocar de sessão.
  let oauthInstagram = "";
  if (receita.rotina.testador !== false) {
    logar(H.convite.podeConvidar ? "info" : "warn", H.convite.podeConvidar
      ? `convite de testador automático: o servidor convida cada @ logo após o cadastro`
      : "convite de testador automático desligado: o administrador ainda não conectou a sessão do Facebook no servidor");
    try {
      const r = await H.api("instagram/auth", { metodo: "POST" });
      oauthInstagram = /^https:\/\//i.test(r?.url || "") ? r.url : "";
      logar(oauthInstagram ? "ok" : "warn", oauthInstagram
        ? "API oficial: cada conta aceita o convite de testador e autoriza a conexão no fim da rotina"
        : "API oficial sem link nesta sessão: as contas só aceitam o convite de testador");
    } catch (e) {
      logar("warn", `API oficial não gerou link: ${e.message}`);
    }
  }

  let fotosFeed = girar(avatares(), capaAvatar());
  const ordemStory = ordemGirando(stories(), capaStory());
  let storyFotos = ordemStory.map((indice) => stories()[indice]);
  // Capa do destaque: sempre uma foto diferente da que vai no Story, uma por conta.
  // O Instagram usa a imagem do Story como capa quando nenhuma capa é enviada.
  let capaDestaques = [];
  if (receita.story.usar && receita.story.destaque) {
    const acervo = stories();
    const total = Math.max(1, contas.length);
    for (let i = 0; i < total; i += 1) {
      const base = acervo.length > 1
        ? acervo[(capaStory() + i + 1) % acervo.length]
        : (receita.perfil.foto || acervo[0] || "");
      capaDestaques.push(base ? await capaDoDestaque(base).catch(() => "") : "");
    }
    if (capaDestaques.some(Boolean)) logar("ok", `capa do destaque pronta: ${total} foto(s), uma por conta`);
  }
  let foto = fotosFeed[0] || "";
  if (!foto && receita.perfil.foto) {
    logar("info", "baixando a foto de perfil escolhida");
    foto = await imagemJpeg(receita.perfil.foto, 1080, 1080).catch(() => "");
  }
  if (fotosFeed.length) logar("ok", `avatares prontos: ${fotosFeed.length} (alterna por conta)`);

  let story = null;
  if (receita.story.usar) {
    // Cloaker do Story: ligado, o link do Story é o endereço do redirecionador da
    // Hydra Priv. Desligado (padrão), vai direto para o destino.
    let linkStory = receita.story.link;
    if (receita.story.cloaker) {
      logar("info", "passando o link pelo cloaker do redirecionador");
      pintar();
      const cloak = await H.api("criador/cloaker", { metodo: "POST", corpo: { destino: receita.story.link } });
      linkStory = cloak.url;
      H.cloak = { destino: receita.story.link, url: cloak.url, em: Date.now() };
      guardarEstado();
      logar("ok", cloak.jaEra
        ? `link do redirecionador usado como está: ${cloak.url}`
        : cloak.criado
          ? `destino salvo no redirecionador com cloaker: ${cloak.url}`
          : `link cloakado: ${cloak.url}`);
    }
    logar("info", "compondo o Story (figurinha + link)");
    pintar();
    let geometriaPng = null;
    if (storyFotos.length) {
      const compostos = [];
      for (const [i, indice] of ordemStory.entries()) {
        logar("info", `compondo Story ${i + 1}/${storyFotos.length}`);
        const composto = await comporStory(stories()[indice], cfgDaFoto(indice));
        compostos.push(composto.url);
        geometriaPng = geometriaPng || composto.geometria;
      }
      storyFotos = compostos;
    } else {
      const composto = await comporStory("", cfg);
      storyFotos = [composto.url];
      geometriaPng = composto.geometria;
    }
    story = {
      imageDataUrl: storyFotos[0],
      link: linkStory,
      buttonText: String(cfg.texto || "VER MAIS").slice(0, 30),
      style: { cor: cfg.figurinha.cor, corTexto: cfg.figurinha.corTexto, scale: cfg.figurinha.escala, x: cfg.figurinha.x, y: cfg.figurinha.y },
      mention: cfg.mencao ? { username: cfg.mencao } : null,
      ...(geometriaPng ? { stickerPng: true, geometry: geometriaPng } : {}),
      ...(receita.story.destaque ? { highlight: String(receita.story.titulo || "VIP").slice(0, 16) } : {}),
      // Sticker de link nativo: o Companion decide se entra o toque do Instagram.
      linkNativo: receita.story.linkNativo || "auto",
    };
    logar("ok", `Story pronto: ${storyFotos.length} base(s), ${receita.story.destaque ? `destaque "${receita.story.titulo}"` : "sem destaque"}`);
  }

  const config = {
    modo: "nova",
    username: contas[0].username,
    nome: receita.perfil.nome,
    bio: receita.perfil.bio,
    profissional: receita.perfil.profissional,
    tipo: receita.perfil.tipo,
    categoria: receita.perfil.categoria,
    foto,
    ...(fotosFeed.length ? { fotosFeed, indiceFoto: 0 } : {}),
    ...(story && storyFotos.length ? { storyFotos } : {}),
    ...(capaDestaques.some(Boolean) ? { capaDestaques } : {}),
    dispositivo: receita.proxy.dispositivo,
    limparMetadados: true,
    publicarStory: receita.story.usar,
    confirmarStory: receita.story.usar,
    novoDestaque: receita.story.usar && receita.story.destaque,
    tituloDestaque: receita.story.titulo,
    repetirHoras: receita.story.usar && receita.story.repetir ? Number(receita.story.repetirHoras) || 24 : 0,
    // Aquecimento entre o cadastro e o Story (minutos). 0 desliga.
    esperaStoryMin: receita.story.usar ? Math.min(60, Math.max(0, Math.round(Number(receita.story.espera) || 0))) : 0,
    // Ritmo humano: pausas variáveis e digitação pausada em cada ação da conta.
    ritmoHumano: true,
    paralelo,
    intervalo: receita.lote.intervalo,
    minutos: receita.lote.minutos,
    navegar: receita.rotina.navegar,
    curtir: receita.rotina.curtir,
    salvarPosts: receita.rotina.salvarPosts,
    seguir: receita.rotina.seguir,
    dm: receita.rotina.dm,
    dmTexto: receita.rotina.dmTexto,
    perfisSeguir: receita.rotina.perfisSeguir,
    destino: receita.rotina.destino,
    regiao: receita.rotina.regiao,
    ...(receita.rotina.destino === "explorar" ? { rotaNavegacao: rotaDoPais(receita.rotina.regiao) } : {}),
    limiteCurtidas: receita.rotina.limiteCurtidas,
    limiteSalvos: receita.rotina.limiteSalvos,
    // Convite de testador do app: aceite na sessão da conta + autorização da API.
    aceitarTestador: receita.rotina.testador !== false,
    ...(oauthInstagram ? { oauthInstagram } : {}),
    comentar: false,
    conectarZernio: false,
  };
  if (story) config.story = story;

  logar("info", usaAuxiliar ? "abrindo o auxiliar local e entregando o lote" : "abrindo o Companion e entregando o lote");
  pintar();
  const r = usaAuxiliar
    ? await pedirMaturador(
        "ESTUDIO_MAT_LOCAL_START",
        { ownerKey: H.owner || "", config: { ...config, paralelo }, contas, senha: H.senha, limite: paralelo, confirmarLista: true },
        180000
      )
    : await pedirMaturador("ESTUDIO_MAT_START", { ownerKey: H.owner || "", config, contas, senha: H.senha, confirmarLista: true }, 120000);
  if (r?.ok === false) throw Error(r.nota || "A extensão recusou o lote.");
  H.job = r.job || r.fila || null;
  if (usaAuxiliar) {
    logar("ok", `lote no auxiliar local · ${paralelo} janela(s) · ${contas.length} conta(s)`);
    acompanharLocal();
  } else {
    logar("ok", `lote entregue ao Companion · ${contas.length} conta(s)`);
    if (H.job?.id) {
      logar("info", "acompanhando a criação nesta tela");
      acompanharJob(H.job.id);
    }
  }
  H.mensagem = `Lote entregue ${usaAuxiliar ? "ao auxiliar local" : "ao Companion"}: ${contas.length} conta(s).`;
  aviso?.(H.mensagem);
  sincronizarTerminal();
}

// Terminal vivo: lê o job no Companion a cada 4 s e escreve o que mudou.
// Campanha atribuída na Rotina: quando o lote termina, procura as contas criadas no
// registro de contas conectadas e entrega a campanha a elas pela mesma rotina da
// Biblioteca (as novas recebem o conteúdo inteiro e já começam a publicar). Sem
// conexão, fica o aviso no terminal e nada quebra.
const ESPERAS_CAMPANHA = [0, 30000, 60000, 120000, 240000];

async function vincularCampanha(job, logar) {
  const id = H.receita?.lote?.campanha;
  if (!id) return;
  const nome = H.receita?.lote?.campanhaNome || id;
  const alvos = new Set();
  for (const c of job?.lote?.contas || []) if (c?.username) alvos.add(String(c.username).toLowerCase());
  if (job?.usuarioFinal) alvos.add(String(job.usuarioFinal).toLowerCase());
  if (!alvos.size) return;
  logar("info", `campanha “${nome}”: esperando a conta aparecer conectada na API`);
  let biblioteca;
  try {
    // Mesmo módulo que a Biblioteca já usa: o envio é o mesmo, sem abrir a tela.
    biblioteca = await import("./library-studio.mjs?v=20261212-story5");
  } catch (e) {
    logar("warn", `campanha “${nome}”: a Biblioteca não carregou (${e.message})`);
    return;
  }
  for (const espera of ESPERAS_CAMPANHA) {
    if (espera) await new Promise((ok) => setTimeout(ok, espera));
    let contas;
    try {
      contas = (await H.api("clonador"))?.contas || [];
    } catch (e) {
      logar("warn", `campanha “${nome}”: não consegui ler as contas conectadas (${e.message})`);
      return;
    }
    const chaves = [...new Set(contas
      .filter((c) => c?.rede === "instagram" && alvos.has(String(c.usuario || "").toLowerCase()))
      .map((c) => `${c.integracao}/${c.conta}`))];
    if (!chaves.length) continue;
    try {
      const r = await biblioteca.adicionarContasACampanha(id, chaves);
      if (r?.erro) logar("warn", `campanha “${nome}”: ${r.erro}`);
      else logar("ok", `campanha “${nome}”: ${r.contas} conta(s) entraram, ${r.publicacoes} publicação(ões) agendadas`);
    } catch (e) {
      logar("warn", `campanha “${nome}”: ${e.message}`);
    }
    return;
  }
  logar("warn", `campanha “${nome}”: a conta ainda não apareceu conectada; atribua pela Biblioteca quando conectar`);
}

// Auxiliar local: a fila é dele, então quem conta as contas é o status dele (a
// cada 3 s), não o job do Companion.
function acompanharLocal() {
  clearTimeout(H.terminal.timer);
  clearInterval(H.localTimer);
  let visto = "";
  H.localTimer = setInterval(async () => {
    if (!H.terminal?.ativo) {
      clearInterval(H.localTimer);
      return;
    }
    const l = await consultarAuxiliar().catch(() => null);
    const fila = l?.fila;
    if (!fila?.itens) return;
    const itens = fila.itens;
    const fim = itens.filter((i) => ["concluido", "concluido-com-erros", "cancelado"].includes(i.status)).length;
    const resumo = `${fila.status}:${fim}/${itens.length}`;
    if (resumo === visto) return;
    visto = resumo;
    logar(fim === itens.length && itens.length ? "ok" : "info", `auxiliar · ${fila.status} · ${fim}/${itens.length} conta(s)`);
    if (fim === itens.length && itens.length) {
      clearInterval(H.localTimer);
      H.terminal.ativo = false;
      H.mensagem = `Auxiliar concluiu ${itens.length} conta(s).`;
      pintar();
    }
  }, 3000);
}

// Código que chega por SMS no número do SMS Bear. O painel consulta a compra no
// Hydra SMS e devolve o código ao Instagram — é o que dispensa o auxiliar local
// para criar conta com número.
async function entregarCodigoSms(job) {
  const conta = job?.lote?.contas?.[job.lote.indice];
  // O lote do Companion guarda o número como "email" da conta; o flag sms pode
  // não vir, então o formato do número também vale.
  const numero = String(conta?.numero || (conta?.sms || ehNumeroLinha(conta?.email) ? conta?.email : "") || "").trim();
  // Só quando o Instagram está pedindo o código: fora disso "aguardando" é foto,
  // senha ou verificação, e o SMS não serve para nenhuma delas.
  if (!numero || job.status !== "aguardando" || job.emailPendente !== true) return null;
  const pendente = (job.etapas || []).find((e) => !["concluido", "concluido-com-erros", "cancelado"].includes(e.status));
  if (pendente?.id !== "cadastro") return null;
  // Uma consulta a cada 6 s: o fornecedor é cobrado por consulta.
  const agora = Date.now();
  if (agora - (H.sms.consultadoEm || 0) < 6000) return null;
  H.sms.consultadoEm = agora;
  let r;
  try {
    r = await codigoDoNumero({ api: H.api, numero });
  } catch (e) {
    logar("warn", `SMS do número ${numero}: ${e.message}`);
    return null;
  }
  if (r?.codigo) {
    // O Instagram usa seis dígitos; outro tamanho é código de outro serviço no mesmo número.
    if (!/^\d{6}$/.test(String(r.codigo))) {
      const aviso = `${job.id}:${job.lote.indice}:aviso`;
      if (!H.sms.codigos.has(aviso)) {
        H.sms.codigos.add(aviso);
        logar("warn", `o SMS do número ${numero} não parece ser o código do Instagram (${r.codigo}).`);
      }
      return null;
    }
    const chave = `${job.id}:${job.lote.indice}:${r.codigo}`;
    if (H.sms.codigos.has(chave)) return null;
    H.sms.codigos.add(chave);
    try {
      await pedirMaturador("ESTUDIO_MAT_RESUME", { ownerKey: H.owner || "", jobId: job.id, indice: job.lote.indice, codigo: r.codigo }, 20000);
    } catch (e) {
      // O Companion recusou: mantém a consulta viva e avisa uma vez só.
      const falha = `${chave}:falha`;
      if (!H.sms.codigos.has(falha)) {
        H.sms.codigos.add(falha);
        logar("erro", `código ${r.codigo} recebido no número ${numero}, mas o Companion não aceitou: ${e.message}`);
      }
      H.sms.codigos.delete(chave);
      return null;
    }
    logar("ok", `código do SMS recebido no número ${numero} e entregue ao Instagram`);
    return r.codigo;
  }
  if (r?.encerrado) {
    const chave = `${job.id}:${job.lote.indice}`;
    if (H.sms.encerrado !== chave) H.sms.encerrado = chave;
    // Número refundado/cancelado pelo fornecedor: em vez de esperar para sempre por
    // um SMS que não vem, compra outro e manda o Companion recomeçar o cadastro.
    await trocarNumeroMorto(job, numero, r.nota, chave);
  }
  return null;
}

// Quantos números o painel recompra sozinho para a mesma conta antes de desistir.
const TROCAS_MAX = 3;

// A troca de número é um comando novo do Companion (1.1.6+). Extensão antiga não
// entende o pedido: nesse caso não gasta compra, só avisa que precisa atualizar.
const VERSAO_TROCA = "1.1.6";
function extensaoEntendeTroca() {
  const v = String(H.extensaoVersao || "").trim();
  if (!v) return true; // versão desconhecida: tenta e o erro aparece na tela
  const num = (s) => String(s).split(/[^\d]+/).filter(Boolean).map(Number);
  const [a, b, c] = num(v);
  const [x, y, z] = num(VERSAO_TROCA);
  if (a !== x) return a > x;
  if (b !== y) return b > y;
  return (c || 0) >= (z || 0);
}

// Atualiza a lista do lote: o número antigo sai, o novo entra no mesmo lugar e o
// @ digitado pela pessoa continua intocado.
function trocarNumeroDaLista(antigo, novo) {
  const velho = String(antigo || "").replace(/\D/g, "");
  const linhas = H.emails.split(/\r?\n/).map((linha) => {
    const bruto = linha.trim();
    if (!bruto) return linha;
    const partes = bruto.split(/[;\t]/);
    const campo = String(partes[0] || "").replace(/\D/g, "");
    if (campo !== velho) return linha;
    partes[0] = novo;
    return partes.join(";");
  });
  H.emails = linhas.join("\n");
  const texto = document.querySelector('[name="emails"]');
  if (texto) texto.value = H.emails;
}

// Compra outro número e devolve a conta ao cadastro, sem perder o @ do lote.
async function trocarNumeroMorto(job, antigo, nota, chave) {
  const feitas = Number(H.sms.trocas?.[chave] || 0);
  if (feitas >= TROCAS_MAX) {
    if (H.sms.encerrado !== `${chave}:fim`) {
      H.sms.encerrado = `${chave}:fim`;
      logar("erro", `${nota} Já troquei ${feitas} número(s) nesta conta; confira a fila e compre outro manualmente.`);
    }
    return null;
  }
  // Extensão antiga: sem comprar nada, só pede para atualizar (uma vez por conta).
  if (!extensaoEntendeTroca()) {
    if (H.sms.encerrado !== `${chave}:versao`) {
      H.sms.encerrado = `${chave}:versao`;
      logar("erro", `${nota} Atualize o Companion (1.1.6 ou mais novo) para o painel comprar outro número e recomeçar a conta sozinho.`);
    }
    return null;
  }
  // Uma troca por vez: o acompanhamento lê o job a cada 4 s e não pode comprar em dobro.
  if (H.sms.trocando) return null;
  H.sms.trocando = chave;
  H.sms.trocas[chave] = feitas + 1;
  logar("warn", `${nota} Comprando outro número e recomeçando o cadastro desta conta (${feitas + 1}/${TROCAS_MAX}).`);
  try {
    const novo = await comprarNumero({ api: H.api, chave: crypto.randomUUID() });
    const numero = String(novo?.numero || "").replace(/\D/g, "");
    if (!/^55\d{10,11}$/.test(numero)) throw Error("o fornecedor não devolveu um número válido");
    trocarNumeroDaLista(antigo, numero);
    await pedirMaturador(
      "ESTUDIO_MAT_TROCA_NUMERO",
      { ownerKey: H.owner || "", jobId: job.id, indice: job.lote.indice, numero },
      30000
    );
    // A consulta do código recomeça no número novo; o antigo fica para o relatório.
    H.sms.consultadoEm = 0;
    logar("ok", `número ${numero} comprado e ligado à mesma conta · cadastro recomeçando com ele`);
    return numero;
  } catch (e) {
    logar("erro", `não consegui trocar o número desta conta: ${e.message}`);
    return null;
  } finally {
    H.sms.trocando = "";
  }
}

// Volta na tela com o lote que já estava rodando quando a aba foi fechada.
async function retomarJob() {
  if (H.terminal.ativo) return;
  let r;
  try {
    r = await pedirMaturador("ESTUDIO_MAT_STATUS", { ownerKey: H.owner || "" }, 8000);
  } catch {
    return; // sem Companion nesta aba: a tela segue normal
  }
  const job = r?.job;
  if (r?.versao) H.extensaoVersao = String(r.versao);
  if (!job?.id || ["concluido", "concluido-com-erros", "cancelado"].includes(job.status)) return;
  H.job = job;
  H.terminal.ativo = true;
  H.terminal.ultimaNota = job.nota || "";
  const etapas = job.etapas || [];
  const feitas = etapas.filter((e) => e.status === "concluido").length;
  logar("ok", `retomando o lote que já estava rodando · ${feitas}/${etapas.length} etapa(s) confirmadas`);
  const pendente = etapas.find((e) => e.status !== "concluido");
  if (pendente) logar("info", `seguindo na etapa ${pendente.nome}`);
  if (typeof job.lote?.indice === "number") {
    H.terminal.conta = job.lote.indice;
    const conta = job.lote.contas?.[job.lote.indice];
    if (conta) logar("info", `conta ${job.lote.indice + 1}/${job.lote.total}: @${conta.username}`);
  }
  H.passo = "lote";
  pintar();
  acompanharJob(job.id);
}

// ── Controle da execução: Parar / Continuar / Cancelar ──────────────────
// Fala com o Companion — ou com o auxiliar local, quando é ele quem está com a
// fila. Nada do que já foi feito é desfeito.
async function controlarLote(acao) {
  const noAuxiliar = !!H.local?.conectado && !!H.local?.fila;
  const jobId = H.job?.id || "";
  if (!jobId && !noAuxiliar) throw Error("Não há lote em execução para controlar.");
  const ownerKey = H.owner || "";
  if (noAuxiliar && H.local.fila?.id) {
    await pedirMaturador("ESTUDIO_MAT_LOCAL_CONTROL", { ownerKey, filaId: H.local.fila.id, acao }, 30000);
    return;
  }
  const tipo = acao === "cancelar" ? "ESTUDIO_MAT_CANCEL" : acao === "pausar" ? "ESTUDIO_MAT_PAUSE" : "ESTUDIO_MAT_RESUME";
  await pedirMaturador(tipo, { ownerKey, jobId }, 30000);
}

async function pararLote(aviso) {
  await controlarLote("pausar");
  clearTimeout(H.terminal.timer);
  H.terminal.ativo = false;
  H.terminal.pausado = true;
  H.confirmarCancelar = false;
  logar("warn", "Lote parado. O que já foi feito está salvo; use Continuar para seguir de onde parou.");
  H.mensagem = "Lote parado.";
  aviso?.(H.mensagem);
  pintar();
}

async function continuarLote(aviso) {
  await controlarLote("continuar");
  H.terminal.pausado = false;
  H.terminal.ativo = true;
  H.terminal.ultimaNota = "";
  logar("info", "Retomando o lote da etapa pendente…");
  H.mensagem = "Lote retomado.";
  aviso?.(H.mensagem);
  pintar();
  if (H.job?.id) acompanharJob(H.job.id);
}

async function cancelarLote(aviso) {
  // Cancelar encerra a fila e não volta atrás: o primeiro clique só arma o aviso.
  if (!H.confirmarCancelar) {
    H.confirmarCancelar = true;
    H.mensagem = "Clique em Confirmar cancelamento para encerrar o lote.";
    aviso?.(H.mensagem);
    return pintar();
  }
  await controlarLote("cancelar");
  clearTimeout(H.terminal.timer);
  H.terminal.ativo = false;
  H.terminal.pausado = false;
  H.confirmarCancelar = false;
  logar("warn", "Lote cancelado. As contas já criadas continuam salvas.");
  H.mensagem = "Lote cancelado.";
  aviso?.(H.mensagem);
  pintar();
}

function acompanharJob(jobId) {
  clearTimeout(H.terminal.timer);
  const passo = async () => {
    if (!H.terminal.ativo || H.job?.id !== jobId) return;
    try {
      const r = await pedirMaturador("ESTUDIO_MAT_STATUS", { ownerKey: H.owner || "" }, 10000);
      H.terminal.falhas = 0;
      if (r?.versao) H.extensaoVersao = String(r.versao);
      const job = r.job;
      if (job) {
        if (job.nota && job.nota !== H.terminal.ultimaNota) {
          H.terminal.ultimaNota = job.nota;
          logar(job.nivel === "error" ? "erro" : job.nivel === "warn" ? "warn" : job.nivel === "success" ? "ok" : "info", job.nota);
        }
        if (typeof job.lote?.indice === "number" && job.lote.indice !== H.terminal.conta) {
          H.terminal.conta = job.lote.indice;
          const conta = job.lote.contas?.[job.lote.indice];
          if (conta) logar("info", `criando conta ${job.lote.indice + 1}/${job.lote.total}: @${conta.username}`);
        }
        // Número do SMS Bear: o painel entrega o código, o Companion continua sozinho.
        entregarCodigoSms(job).catch(() => {});
        // Convite de testador: o servidor convida o @ assim que o cadastro confirma.
        if (H.receita?.rotina.testador !== false) {
          const cadastro = job.etapas?.find((e) => e.id === "cadastro");
          convidarConforme(
            [{username: job.usuarioFinal || job.username, cadastroConcluido: cadastro?.status === "concluido"}],
            {api: H.api, logar}
          );
        }
        const encerrado = ["concluido", "concluido-com-erros", "cancelado"].includes(job.status);
        if (encerrado) {
          logar(job.status === "concluido" ? "ok" : "warn", `fila ${job.status}${job.nota ? ` · ${job.nota}` : ""}`);
          H.terminal.ativo = false;
          H.terminal.pausado = false;
          H.confirmarCancelar = false;
          sincronizarTerminal();
          // Campanha da Rotina: entra sozinha assim que a conta conectar na API.
          vincularCampanha(job, logar).catch(() => {});
          return;
        }
      }
    } catch {
      H.terminal.falhas += 1;
      if (H.terminal.falhas >= 3) {
        logar("warn", "Companion não respondeu; acompanhe pela aba Maturador.");
        H.terminal.ativo = false;
        sincronizarTerminal();
        return;
      }
    }
    H.terminal.timer = setTimeout(passo, 4000);
  };
  H.terminal.timer = setTimeout(passo, 2500);
}

function sincronizarTerminal() {
  const corpo = document.querySelector("[data-terminal-corpo]");
  if (corpo) {
    corpo.innerHTML = H.terminal.linhas.map(linhaTerminal).join("");
    corpo.scrollTop = corpo.scrollHeight;
  }
  const topo = document.querySelector("[data-terminal] small");
  if (topo) topo.textContent = rotuloDoTerminal();
}

function rotuloDoTerminal() {
  if (H.terminal.ativo) return "acompanhando o Companion";
  if (H.terminal.pausado) return "parado · progresso salvo";
  return "aguardando o início";
}

// ── Navegação ────────────────────────────────────────────────────────────
let atalhosHero = false;
function moverPasso(delta) {
  const indice = Math.max(0, Math.min(ORDEM.length - 1, ORDEM.indexOf(H.passo) + delta));
  H.passo = ORDEM[indice];
  pintar();
  // Só sobe a tela quando a trilha ficou acima da vista: trocar de etapa não pode
  // jogar o painel inteiro para o topo.
  const trilha = document.querySelector("[data-criador] .passos-criador") || document.querySelector("[data-criador]");
  const caixa = trilha?.getBoundingClientRect?.();
  if (caixa && caixa.top < 0) trilha.scrollIntoView({ block: "start", behavior: "smooth" });
}
function instalarAtalhosDoHero() {
  if (atalhosHero) return;
  atalhosHero = true;
  document.addEventListener("click", (evento) => {
    const atalho = evento.target.closest?.("[data-passo-hero]");
    if (atalho) {
      H.passo = atalho.dataset.passoHero;
      pintar();
      document.querySelector("[data-criador]")?.scrollIntoView?.({ block: "start", behavior: "smooth" });
      return;
    }
    if (evento.target.closest?.("[data-passo-proximo]")) return moverPasso(1);
    if (evento.target.closest?.("[data-passo-anterior]")) return moverPasso(-1);
  });
}

async function comprarEmailSms(aviso) {
  H.sms.comprando = true;
  H.sms.erro = "";
  pintar();
  try {
    const chave = crypto.randomUUID();
    const r = await H.api("hydrasms/email/comprar", { metodo: "POST", corpo: { uso: "cadastro", domain: "mail.com", chave } });
    let pedido = r;
    let email = String(r?.email || "").trim();
    const limite = Date.now() + 90000;
    while (!email && pedido?.id && Date.now() < limite && ["comprando", "aguardando", "pendente"].includes(String(pedido.status || ""))) {
      await new Promise((ok) => setTimeout(ok, 3000));
      pedido = await H.api(`hydrasms/email/pedido/${pedido.id}`);
      email = String(pedido?.email || "").trim();
    }
    if (!email) throw Error(pedido?.mensagem || "O e-mail ainda não chegou. Consulte os pedidos no Hydra SMS.");
    H.emails = `${H.emails.trim()}\n${email}`.trim();
    H.plano = null;
    H.sms.pedido = email;
    H.mensagem = `E-mail comprado: ${email}`;
    aviso?.(H.mensagem);
  } catch (e) {
    H.sms.erro = e.message;
    aviso?.(e.message, true);
  } finally {
    H.sms.comprando = false;
    pintar();
  }
}

// Números do SMS Bear para o lote: uma compra por conta, com chave própria em cada
// pedido. Cada número entra na lista com um @ novo, pronto para o auxiliar.
async function comprarNumeros(aviso) {
  if (H.sms.comprando) return;
  H.sms.comprando = true;
  H.sms.erro = "";
  pintar();
  try {
    if (!H.provedores) H.provedores = await lerProvedores(H.api);
    const quantidade = Number(H.receita?.lote?.quantidade) || 0;
    const linhas = lerLinhas();
    const existentes = linhas.filter((l) => ehNumeroLinha(l.email)).length;
    const alvo = Math.max(1, (quantidade || linhas.length || 1) - existentes);
    const usados = new Set(linhas.map((l) => l.username).filter(Boolean));
    const base = baseUsuarioDoPerfil(H.receita?.perfil?.nome) || "conta";
    // Contas que já usam este nome: o final continua de onde parou (02, 03…).
    const jaNoLote = linhas.filter((l) => l.username && l.username.startsWith(base)).length;
    const totalComBase = jaNoLote + alvo;
    let seq = jaNoLote;
    const novas = [];
    for (let i = 0; i < alvo; i += 1) {
      const r = await comprarNumero({ api: H.api, chave: crypto.randomUUID() });
      let nome;
      if (totalComBase > 1) {
        // Duas ou mais com o mesmo nome: todas levam o final escolhido.
        do {
          seq += 1;
          nome = `${base}${finalDoUsuario(seq)}`;
        } while (usados.has(nome));
      } else {
        nome = base;
        while (usados.has(nome)) nome = `${base}${finalDoUsuario((seq += 1))}`;
      }
      usados.add(nome);
      novas.push(`${r.numero};@${nome}`);
      H.sms.pedido = r.numero;
      pintar();
    }
    H.emails = [H.emails.trim(), ...novas].filter(Boolean).join("\n");
    H.plano = null;
    H.mensagem = `${novas.length} número(s) do SMS Bear: ${novas.map((n) => n.split(";")[0]).join(", ")}`;
    aviso?.(H.mensagem);
  } catch (e) {
    H.sms.erro = e.message;
    aviso?.(e.message, true);
  } finally {
    H.sms.comprando = false;
    pintar();
  }
}

export function montarCriador(S, aviso, api) {
  H.api = api;
  H.aviso = aviso;
  // Contexto do painel para o auxiliar local (mesma chave que a extensão usa).
  H.owner = [S.loginUsuario?.id || "local", S.integracaoId || "local", S.contaId || "local"].join("/");
  // Uma vez por sessão: devolve etapa, lista e etapas conferidas de onde parou.
  if (!H.restaurado) {
    lerEstado();
    H.restaurado = true;
  }
  instalarSeletores();
  instalarAtalhosDoHero();
  const raiz = document.querySelector("[data-criador]");
  if (raiz && raiz !== H.raiz) {
    H.raiz = raiz;

    raiz.addEventListener("click", async (evento) => {
      // O input de arquivo escondido fica dentro da moldura: sem esta guarda o
      // clique nele reabriria o seletor em laço.
      if (evento.target.matches?.('input[type="file"]')) return;
      const passo = evento.target.closest("[data-passo]");
      if (passo) {
        H.passo = passo.dataset.passo;
        pintar();
        return;
      }
      const botao = evento.target.closest("[data-acao]");
      if (!botao || !raiz.contains(botao)) return;
      const acao = botao.dataset.acao;
      try {
        if (acao === "proximoPasso") {
          // A etapa fica marcada como conferida e a próxima abre no lugar.
          H.feitos.add(H.passo);
          guardarEstado();
          moverPasso(1);
          return;
        }
        if (acao === "passoAnterior") return moverPasso(-1);
        if (acao === "gerarCloak") {
          // Cria o link no redirecionador antes do lote: dá para abrir e conferir o
          // endereço que vai no Story sem esperar a primeira conta começar.
          const destino = String(raiz.querySelector('[data-criador] [name="linkStory"]')?.value ?? H.receita?.story?.link ?? "").trim();
          if (!/^(https:\/\/|tg:\/\/)/i.test(destino)) throw Error("Cole o link do Story (https://) para gerar o cloak.");
          H.cloakGerando = true;
          H.cloakErro = "";
          pintar();
          try {
            const cloak = await api("criador/cloaker", { metodo: "POST", corpo: { destino } });
            H.cloak = { destino, url: cloak.url, em: Date.now() };
            logar("ok", cloak.jaEra
              ? `link do redirecionador usado como está: ${cloak.url}`
              : cloak.criado
                ? `destino salvo no redirecionador com cloaker: ${cloak.url}`
                : `link cloakado: ${cloak.url}`);
            aviso?.(`Link cloakado pronto: o Story vai com ${cloak.url}`);
          } catch (e) {
            H.cloakErro = e.message;
            throw e;
          } finally {
            H.cloakGerando = false;
            guardarEstado();
            pintar();
          }
          return;
        }
        if (acao === "recarregar") return await carregar();
        if (acao === "atualizarPool") {
          const pool = await api("proxies");
          H.proxies = Array.isArray(pool?.proxies) ? pool.proxies : [];
          return pintar();
        }
        if (acao === "abrirArquivo") {
          const tipo = botao.dataset.tipo;
          raiz.querySelector(`[data-arquivo="${tipo}"]`)?.click();
          return;
        }
        if (acao === "paralelo") {
          H.receita.lote.paralelo = Math.min(MAX_PARALELO, Math.max(1, Number(botao.dataset.valor) || 1));
          pintar(); // muda na hora; a gravação vai atrás
          salvarReceita(aviso).catch(() => {});
          return;
        }
        if (acao === "auxiliarConectar") {
          const codigo = String(raiz.querySelector('[name="auxiliarCodigo"]')?.value || "").replace(/\D/g, "");
          if (codigo.length < 6) throw Error("Cole o código de 8 dígitos que aparece na janela do auxiliar.");
          await pedirMaturador("ESTUDIO_MAT_LOCAL_PAIR", { codigo }, 40000);
          const l = await consultarAuxiliar();
          l.mensagem = l.conectado ? "Auxiliar conectado. Escolha quantas janelas e inicie." : l.mensagem || "O auxiliar respondeu, mas não confirmou a conexão.";
          aviso(l.mensagem, !l.conectado);
          pintar();
          return;
        }
        if (acao === "auxiliarEstado") {
          const l = await consultarAuxiliar();
          if (!l.mensagem) l.mensagem = l.conectado ? "Auxiliar conectado." : "Auxiliar não conectado.";
          pintar();
          return;
        }
        if (acao === "dispositivo" || acao === "provedor" || acao === "sufixo" || acao === "linkNativo") {
          const campo = acao === "dispositivo" ? "proxy" : acao === "provedor" ? "lote" : "story";
          const chave = acao === "dispositivo" ? "dispositivo" : acao;
          H.receita[campo][chave] = botao.dataset.valor;
          // O final do @ entra no plano: revisar de novo depois de trocar.
          if (acao === "sufixo") H.plano = null;
          pintar(); // muda na hora; a gravação vai atrás
          agendarPrevia();
          salvarReceita(aviso).catch(() => {});
          // O navegador anti-detect usa o mesmo aparelho escolhido aqui.
          if (acao === "dispositivo" && H.navegador) {
            H.navegador.aparelho = botao.dataset.valor;
            api("navegadores", { metodo: "PUT", corpo: { aparelho: botao.dataset.valor } }).catch(() => {});
          }
          return;
        }
        if (acao === "presetRotina") {
          const preset = botao.dataset.preset;
          const r = H.receita.rotina;
          r.preset = preset;
          if (preset === "criar") Object.assign(r, { navegar: false, curtir: false, salvarPosts: false, seguir: false, dm: false });
          if (preset === "leve") Object.assign(r, { navegar: true, curtir: true, salvarPosts: true, seguir: false, dm: false, limiteCurtidas: 2, limiteSalvos: 1 });
          if (preset === "ativa") Object.assign(r, { navegar: true, curtir: true, salvarPosts: true, seguir: true, dm: false, limiteCurtidas: 3, limiteSalvos: 2 });
          // Repinta antes de gravar: a gravação lê as chaves da tela, e elas acabaram
          // de mudar junto com o preset.
          pintar();
          await salvarReceita(aviso);
          return;
        }
        if (acao === "destino") {
          // Feed, Explorar ou Reels: o mesmo campo que o Companion lê.
          H.receita.rotina.destino = botao.dataset.destino;
          pintar();
          await salvarReceita(aviso);
          return;
        }
        if (acao === "salvarConvite") {
          const cookies = document.getElementById("cookiesMeta")?.value || "";
          if (!cookies.trim()) throw Error("Cole o cookie de developers.facebook.com antes de salvar.");
          const r = await H.api("testador", { metodo: "PUT", corpo: { cookies } });
          H.convite = { ...H.convite, ...r };
          const campo = document.getElementById("cookiesMeta");
          if (campo) campo.value = "";
          logar("ok", `sessão do Facebook do administrador salva no servidor · app ${H.convite.appId}`);
          H.mensagem = "Sessão salva: o convite de testador passa a sair sozinho para todas as contas criadas.";
          aviso?.(H.mensagem);
          return pintar();
        }
        if (acao === "testarConvite") {
          const r = await H.api("testador/testar", { metodo: "POST" });
          H.convite = { ...H.convite, conectado: true, podeConvidar: true, validoEm: Date.now() };
          logar("ok", `convite de testador validado · app ${r.appId}`);
          H.mensagem = r.nota || "Sessão do Facebook válida.";
          aviso?.(H.mensagem);
          return pintar();
        }
        if (acao === "limparConvite") {
          await H.api("testador", { metodo: "DELETE" });
          H.convite = { ...H.convite, conectado: false, podeConvidar: false, em: 0, validoEm: 0 };
          logar("warn", "sessão do Facebook removida: convite automático desligado");
          H.mensagem = "Sessão do Facebook removida do servidor.";
          aviso?.(H.mensagem);
          return pintar();
        }
        if (acao === "convidarPendentes") {
          if (!H.convite.podeConvidar) throw Error("O administrador ainda não conectou a sessão do Facebook no servidor.");
          const contas = (H.plano?.contas?.length ? H.plano.contas : lerLinhas())
            .map((c) => ({username: c.username, cadastroConcluido: true}))
            .filter((c) => c.username);
          if (!contas.length) throw Error("Monte o plano do lote antes de convidar.");
          limparConvites();
          convidarConforme(contas, {api: H.api, logar, aviso});
          logar("info", `pedindo ${contas.length} convite(s) de testador ao servidor`);
          return;
        }
        if (acao === "copiarHandles") {
          const lista = [...new Set((H.plano?.contas?.length ? H.plano.contas : lerLinhas())
            .map((c) => String(c.username || "").replace(/^@/, "").trim())
            .filter(Boolean))];
          if (!lista.length) throw Error("Cole a lista de e-mails e @ antes de copiar.");
          const texto = lista.join("\n");
          try {
            await navigator.clipboard.writeText(texto);
          } catch {
            const area = document.createElement("textarea");
            area.value = texto;
            area.style.position = "fixed";
            area.style.opacity = "0";
            document.body.appendChild(area);
            area.select();
            document.execCommand("copy");
            area.remove();
          }
          H.mensagem = `${lista.length} @ na área de transferência — cole em Funções → Testadores do Instagram.`;
          logar("ok", `${lista.length} @ copiado(s) para convidar no Gerenciador de Apps da Meta.`);
          aviso?.(H.mensagem);
          return;
        }
        if (acao === "sugestao") {
          const texto = botao.dataset.texto;
          H.receita.story.texto = H.receita.story.texto === texto ? "" : texto;
          const entrada = raiz.querySelector('[name="textoStory"]');
          if (entrada) entrada.value = H.receita.story.texto;
          pintar();
          agendarPrevia();
          salvarReceita(aviso).catch(() => {});
          return;
        }
        if (acao === "sticker") {
          const id = botao.dataset.sticker;
          const atual = H.receita.story.sticker === id ? "" : id;
          H.receita.story.sticker = atual;
          // A figurinha PNG já traz o texto desenhado: o campo é do link (e do
          // texto livre), então só preenche quando está vazio — nunca apaga o
          // que foi digitado, nem ao escolher "Seu texto".
          const preset = STICKERS.find((k) => k.id === atual);
          const entrada = raiz.querySelector('[name="textoStory"]');
          if (preset && preset.id !== "sticker_custom" && preset.texto && entrada && !entrada.value.trim()) {
            H.receita.story.texto = preset.texto;
            entrada.value = preset.texto;
          }
          // Sempre repinta antes de gravar: a troca de figurinha aparece na hora,
          // mesmo que a receita ainda esteja indo para o servidor.
          pintar();
          agendarPrevia();
          salvarReceita(aviso).catch(() => {});
          return;
        }
        if (acao === "cor") {
          const campoCor = botao.dataset.campo === "corTexto" ? "corTexto" : "cor";
          H.receita.story.figurinha[campoCor] = botao.dataset.cor;
          const entrada = raiz.querySelector(`[name="${botao.dataset.campo}"]`);
          if (entrada) entrada.value = botao.dataset.cor;
          pintar();
          agendarPrevia();
          salvarReceita(aviso).catch(() => {});
          return;
        }
        if (acao === "previaProxima" || acao === "previaAnterior") {
          pararPrevia();
          irParaFoto((H.previaIndice || 0) + (acao === "previaProxima" ? 1 : -1));
          return;
        }
        if (acao === "previaPlay") {
          if (previaRodando) pararPrevia();
          else tocarPrevia();
          return;
        }
        if (acao === "figurinhaTodas") {
          // Leva a escolha da foto atual para a figurinha geral de todas.
          const atual = cfgDaFoto(Math.min(H.previaIndice || 0, Math.max(0, stories().length - 1)));
          H.receita.story.sticker = atual.sticker || "";
          H.receita.story.texto = atual.texto || H.receita.story.texto;
          H.receita.story.figurinhas = [];
          H.previaIndice = 0;
          pintar();
          agendarPrevia();
          salvarReceita(aviso).catch(() => {});
          aviso?.("Figurinha aplicada em todas as fotos.");
          return;
        }
        if (acao === "figurinhaLimpar") {
          const lista = [...(H.receita.story.figurinhas || [])];
          lista[Math.min(H.previaIndice || 0, Math.max(0, stories().length - 1))] = {};
          H.receita.story.figurinhas = lista;
          sincronizarFigurinhaFoto();
          agendarPrevia();
          salvarReceita(aviso).catch(() => {});
          return;
        }
        if (acao === "capaMidia") {
          const tipo = botao.dataset.tipo;
          const indice = Number(botao.dataset.indice);
          if (tipo === "avatar") H.midia.capaAvatar = indice;
          else {
            H.midia.capaStory = indice;
            H.previaIndice = indice;
          }
          await gravarMidia({});
          return pintar();
        }
        if (acao === "removerMidia") {
          const tipo = botao.dataset.tipo;
          const indice = Number(botao.dataset.indice);
          const lista = tipo === "avatar" ? [...avatares()] : [...stories()];
          lista.splice(indice, 1);
          const capa = tipo === "avatar" ? "capaAvatar" : "capaStory";
          H.midia[capa] = Math.max(0, Math.min(Number(H.midia[capa]) || 0, lista.length - 1));
          H.midia[tipo === "avatar" ? "avatares" : "stories"] = lista;
          if (tipo !== "avatar") H.previaIndice = Math.min(H.previaIndice || 0, Math.max(0, lista.length - 1));
          await gravarMidia({});
          return pintar();
        }
        if (acao === "montarPlano") {
          if (!(await salvarReceita(aviso, false))) return;
          const linhas = lerLinhas();
          if (!linhas.length) throw Error("Cole ao menos um e-mail no lote.");
          if (!H.conectados) {
            const semSenha = linhas.find((l) => !HYDRA.test(l.email) && !ehNumeroLinha(l.email) && !l.senha);
            if (semSenha) throw Error(`${semSenha.email}: informe a senha do e-mail ou marque que a caixa já está conectada.`);
          }
          if (H.plano) await api("criador/liberar", { metodo: "POST", corpo: { contas: H.plano.contas.map((c) => c.username) } }).catch(() => {});
          const plano = await api("criador/planejar", { metodo: "POST", corpo: { contas: linhas.map(({ email, username }) => ({ email, username })) } });
          H.plano = plano;
          H.mensagem = plano.avisos.length ? `${plano.quantidade} conta(s) no plano, com avisos.` : `Plano pronto: ${plano.quantidade} conta(s).`;
          logar("ok", `plano pronto · ${plano.quantidade} conta(s)${plano.avisos.length ? ` · ${plano.avisos.length} aviso(s)` : ""}`);
          return pintar();
        }
        if (acao === "liberarLote") {
          const r = await api("criador/liberar", { metodo: "POST", corpo: { contas: (H.plano?.contas || []).map((c) => c.username) } });
          H.plano = null;
          H.mensagem = `${r.liberadas} vaga(s) liberada(s) no pool.`;
          aviso?.(H.mensagem);
          return pintar();
        }
        if (acao === "comprarSms") return await comprarEmailSms(aviso);
        if (acao === "comprarNumeros") return await comprarNumeros(aviso);
        if (acao === "atualizarProvedores") return await consultarProvedores();
        if (acao === "pararLote") return await pararLote(aviso);
        if (acao === "continuarLote") return await continuarLote(aviso);
        if (acao === "cancelarLote") return await cancelarLote(aviso);
        if (acao === "iniciar") {
          H.ocupado = "iniciar";
          pintar();
          try {
            await iniciar(aviso);
          } finally {
            H.ocupado = "";
            pintar();
            sincronizarTerminal();
          }
        }
      } catch (e) {
        H.mensagem = e.message;
        logar("erro", e.message);
        aviso?.(e.message);
        pintar();
      }
    });

    raiz.addEventListener("change", async (evento) => {
      const alvo = evento.target;
      if (alvo.dataset?.arquivo) {
        const tipo = alvo.dataset.arquivo;
        if (tipo === "zip" || tipo === "pasta") await importarZip(alvo.files, aviso);
        else await adicionarArquivos(alvo.files, tipo === "avatar" ? "avatar" : "story", aviso);
        alvo.value = "";
        return;
      }
      if (alvo.name === "conectados") {
        H.conectados = alvo.checked === true;
        guardarEstado();
      }
      if (alvo.name === "paraleloLivre") {
        // Campo livre: qualquer número de janelas entre 1 e o teto do auxiliar.
        const n = Math.min(MAX_PARALELO, Math.max(1, Number(alvo.value) || 1));
        H.receita.lote.paralelo = n;
        pintar();
        salvarReceita(aviso).catch(() => {});
        return;
      }
      if (alvo.name === "stickerFoto" || alvo.name === "textoFoto") {
        pararPrevia();
        definirFigurinhaFoto(alvo.name === "stickerFoto" ? "sticker" : "texto", alvo.value.trim());
        agendarPrevia();
        await salvarReceita(aviso);
        sincronizarFigurinhaFoto();
        return;
      }
      if (alvo.name === "emails" || alvo.name === "senha") return;
      if (alvo.name === "origemConta") { H.origemConta = alvo.value === "existente" ? "existente" : "nova"; if (H.origemConta === "existente") H.cofreContas = undefined; return pintar(); }
      // Região e campanha repintam a tela inteira (o resumo e a rota mudam), mas
      // não invalidam o plano: o lote continua revisado.
      if (alvo.name === "regiao" || alvo.name === "campanha") {
        if (alvo.name === "campanha") {
          H.receita.lote.campanha = alvo.value || "";
          H.receita.lote.campanhaNome = (H.campanhas || []).find((c) => c.id === alvo.value)?.nome || "";
        }
        await salvarReceita(aviso);
        return pintar();
      }
      const recria = ["proxyModo", "usarStory", "destaque", "profissional", "conectados", "seguir", "dm", "curtir", "repetirStory", "cloakerLink"].includes(alvo.name);
      if (recria) H.plano = null;
      if (alvo.name === "posicaoStory" && alvo.value !== "livre" && H.receita) {
        // Trocar o preset abandona o arraste: a posição volta a ser a do select.
        H.receita.story.figurinha.livre = false;
        H.receita.story.figurinha.x = 50;
      }
      if (["textoStory", "linkStory", "corFigurinha", "corTexto", "escalaFigurinha", "posicaoStory", "mencaoStory"].includes(alvo.name)) agendarPrevia();
      await salvarReceita();
      if (recria) pintar();
      else atualizarLateral();
    });

    // Arrastar a figurinha na prévia: pointer events cobrem mouse e toque.
    let arrastandoFigurinha = false;
    const posicaoDoPonteiro = (evento, tela) => {
      const caixa = tela.getBoundingClientRect();
      const x = ((evento.clientX - caixa.left) / Math.max(1, caixa.width)) * 100;
      const y = ((evento.clientY - caixa.top) / Math.max(1, caixa.height)) * 100;
      return { x: Math.min(94, Math.max(6, x)), y: Math.min(96, Math.max(4, y)) };
    };
    raiz.addEventListener("pointerdown", (evento) => {
      const tela = evento.target.closest?.("[data-story-preview]");
      if (!tela || !H.receita) return;
      evento.preventDefault();
      // Arrastar a figurinha manda; o automático espera o botão.
      pararPrevia();
      arrastandoFigurinha = true;
      H.arraste = "figurinha";
      tela.setPointerCapture?.(evento.pointerId);
      tela.classList.add("arrastando");
      const { x, y } = posicaoDoPonteiro(evento, tela);
      H.receita.story.figurinha = { ...(H.receita.story.figurinha || {}), x, y, livre: true };
      const select = raiz.querySelector('[name="posicaoStory"]');
      if (select && select.value !== "livre") select.value = "livre";
      clearTimeout(previaTimer);
      desenharPrevia();
      atualizarLateral();
    });
    raiz.addEventListener("pointermove", (evento) => {
      if (!arrastandoFigurinha) return;
      const tela = evento.target.closest?.("[data-story-preview]") || raiz.querySelector("[data-story-preview]");
      if (!tela || !H.receita) return;
      evento.preventDefault();
      const { x, y } = posicaoDoPonteiro(evento, tela);
      H.receita.story.figurinha.x = x;
      H.receita.story.figurinha.y = y;
      clearTimeout(previaTimer);
      desenharPrevia();
    });
    const soltarFigurinha = () => {
      if (!arrastandoFigurinha) return;
      arrastandoFigurinha = false;
      H.arraste = null;
      raiz.querySelector("[data-story-preview]")?.classList.remove("arrastando");
      salvarReceita(aviso).catch(() => {});
      atualizarLateral();
    };
    raiz.addEventListener("pointerup", soltarFigurinha);
    raiz.addEventListener("pointercancel", soltarFigurinha);

    raiz.addEventListener("input", (evento) => {
      const alvo = evento.target;
      if (alvo.name === "emails") {
        H.emails = alvo.value;
        H.plano = null;
        atualizarLateral();
        guardarEstado();
      }
      if (alvo.name === "senha") {
        H.senha = alvo.value;
        guardarSenha();
      }
      // Perfil: nome, bio, categoria e link aparecem na prévia enquanto digita.
      if (["nome", "bio", "categoria", "linkBio"].includes(alvo.name)) atualizarPreviaPerfil();
      if (alvo.name === "textoFoto") {
        definirFigurinhaFoto("texto", alvo.value.trim());
        agendarPrevia();
      }
      if (["textoStory", "linkStory", "corFigurinha", "corTexto", "escalaFigurinha", "mencaoStory"].includes(alvo.name)) {
        // Digitar guarda no estado na hora: qualquer repintura (clique numa
        // figurinha, troca de etapa) mantém o que está no campo.
        if (H.receita?.story) {
          if (alvo.name === "textoStory") H.receita.story.texto = alvo.value;
          if (alvo.name === "linkStory") {
            H.receita.story.link = alvo.value.trim();
            H.cloakErro = "";
            atualizarCaixaCloak();
          }
          if (alvo.name === "mencaoStory") H.receita.story.mencao = alvo.value.replace(/^@/, "").trim().toLowerCase();
        }
        if (alvo.name === "escalaFigurinha") {
          const saida = document.querySelector("[data-saida-escopo]");
          if (saida) saida.textContent = `${alvo.value}%`;
        }
        if (alvo.name === "mencaoStory") atualizarMencaoNaTela(alvo.value);
        agendarPrevia();
      }
    });

    // Arrastar e soltar nas molduras do ZIP e das fotos.
    const tipos = ["zip", "avatar", "story"];
    for (const tipo of tipos) {
      raiz.addEventListener("dragover", (evento) => {
        const zona = evento.target.closest?.(`[data-drop="${tipo}"]`);
        if (!zona) return;
        evento.preventDefault();
        if (H.arrastando !== tipo) { H.arrastando = tipo; zona.classList.add("sobre"); }
      });
      raiz.addEventListener("dragleave", (evento) => {
        const zona = evento.target.closest?.(`[data-drop="${tipo}"]`);
        if (!zona) return;
        H.arrastando = "";
        zona.classList.remove("sobre");
      });
      raiz.addEventListener("drop", async (evento) => {
        const zona = evento.target.closest?.(`[data-drop="${tipo}"]`);
        if (!zona) return;
        evento.preventDefault();
        H.arrastando = "";
        zona.classList.remove("sobre");
        const files = evento.dataTransfer?.files;
        if (!files?.length) return;
        if (tipo === "zip") await importarZip(files, aviso);
        else await adicionarArquivos(files, tipo, aviso);
      });
    }
  }
  if (H.carregando) carregar();
  else {
    carregarMidias().then(() => pintar());
  }
}
