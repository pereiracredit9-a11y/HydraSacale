// Camada de conversão da página pública do Hydra Priv.
// Princípio: pressão honesta. Nenhum número inventado, nenhuma contagem de pessoas falsa.
// A urgência vem do relógio real desta sessão (sessionStorage), o preço e o desconto vêm da
// configuração publicada (o servidor recalcula) e o portão de conteúdo só abre quando o
// servidor confirma o pagamento do pedido (rota de entrega / status do pagamento).
import {temGateway} from "./bio-plan-payment.mjs";
import {filtroDePortao} from "./bio-blur.mjs";

const LIMITE_TENTATIVAS = 3;
const JANELA_MAX_MINUTOS = 180;
const INTERVALO_RELOGIO = 1000;
const INTERVALO_PAGAMENTO = 5000;
const ESPERA_MAX_PAGAMENTO = 15 * 60 * 1000;
const COOLDOWN_CHECKOUT = 20000;
const CAMPOS_UTM = ["source", "medium", "campaign", "term", "content"];

// Variantes do teste A/B. O texto nunca promete desconto que não exista na configuração.
export const VARIANTES = [
  {id: "a", rotulo: "A · acesso direto", chamada: "seu conteúdo está a um pagamento de distância", cta: "Liberar meu acesso"},
  {id: "b", rotulo: "B · tempo real", chamada: "a condição desta sessão está correndo", cta: "Garantir antes do fim"},
  {id: "c", rotulo: "C · condição da sessão", chamada: "sua condição desta sessão", cta: "Pagar e liberar"},
];

export function escapar(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
}

export function formatarBRL(centavos) {
  return (Math.max(0, Number(centavos) || 0) / 100).toLocaleString("pt-BR", {style: "currency", currency: "BRL"});
}

export function formatarTempo(ms) {
  const total = Math.max(0, Math.ceil((Number(ms) || 0) / 1000)), m = Math.floor(total / 60), s = total % 60;
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

// FNV-1a de 32 bits: determinístico entre recargas e sem depender de crypto.
export function hashVisita(texto) {
  let h = 2166136261 >>> 0;
  const s = String(texto ?? "");
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

export function varianteDe(visitante) {
  return VARIANTES[hashVisita(visitante) % VARIANTES.length];
}

// O painel compara as variantes a partir daqui (mesmo módulo, sem duplicar textos).
export function resumoVariantes() {
  return VARIANTES.map(v => ({id: v.id, rotulo: v.rotulo, cta: v.cta}));
}

export function descontoValido(valor) {
  const n = Math.round(Number(valor) || 0);
  return n >= 1 ? Math.min(90, n) : 0;
}

// Mesma conta do servidor (lib/bio-bumps.mjs e lib/payments.mjs): o valor exibido é o cobrado.
export function valorComDesconto(centavos, desconto) {
  const base = Math.max(1, Math.round(Number(centavos) || 0)), d = descontoValido(desconto);
  return Math.max(1, Math.round(base * (100 - d) / 100));
}

// Janela da oferta: começa na primeira visita da sessão e não reinicia a cada render.
export function janelaDeOferta({slug = "", minutos = 10, sessao = null, agora = () => Date.now()} = {}) {
  const duracao = Math.max(1, Math.min(JANELA_MAX_MINUTOS, Math.round(Number(minutos) || 10))) * 60000;
  const chave = "bio-janela-oferta/" + slug;
  const ler = () => { try { const v = Number(sessao?.getItem(chave)); return Number.isFinite(v) && v > 0 ? v : 0; } catch { return 0; } };
  const gravar = v => { try { sessao?.setItem(chave, String(v)); } catch {} };
  let inicio = ler();
  if (!inicio) { inicio = agora(); gravar(inicio); }
  const fim = inicio + duracao;
  const restante = agoraMs => { const t = Number.isFinite(agoraMs) ? agoraMs : agora(); return Math.max(0, Math.min(duracao, fim - t)); };
  return {
    chave, duracao, inicio, fim,
    restante,
    decorrido: agoraMs => duracao - restante(agoraMs),
    fracao: agoraMs => (duracao - restante(agoraMs)) / duracao,
    expirada: agoraMs => restante(agoraMs) <= 0,
    texto: agoraMs => formatarTempo(restante(agoraMs)),
    prazo: () => new Date(fim).toISOString(),
  };
}

// Cadeia de downsell: cada passo usa só oferta realmente configurada e um endpoint que
// aplica exatamente aquele desconto. Sem gateway não há cobrança automática por downsell,
// então a página estática fica apenas com o cupom da oferta de saída.
export function planejarCadeia(config = {}, opcoes = {}) {
  const gateway = opcoes.gateway === true;
  const ativos = (config.botoes || []).filter(b => b && b.ativo !== false && Number(b.centavos) >= 100);
  const achar = id => ativos.find(b => b.id === id) || null;
  const passos = [];
  if (gateway) {
    const down = config.downsell || {}, desc = descontoValido(down.desconto), plano = down.ativa === true ? achar(down.botaoId) : null;
    if (plano && desc > 0) passos.push({
      tipo: "oferta-menor", acao: "downsell", botaoId: plano.id, titulo: String(plano.titulo || ""),
      original: Number(plano.centavos), centavos: valorComDesconto(plano.centavos, desc), desconto: desc,
    });
  }
  const saida = config.saida || {}, descSaida = descontoValido(saida.desconto), planoSaida = saida.ativa === true ? achar(saida.botaoId) : null;
  if (planoSaida && descSaida > 0) {
    const anterior = passos[0];
    const repetido = anterior && anterior.botaoId === planoSaida.id && anterior.desconto === descSaida;
    if (!repetido) passos.push({
      tipo: "cupom-final", acao: "oferta", botaoId: planoSaida.id, titulo: String(planoSaida.titulo || ""),
      original: Number(planoSaida.centavos), centavos: valorComDesconto(planoSaida.centavos, descSaida), desconto: descSaida,
    });
  }
  passos.push({tipo: "liberar"});
  return passos.slice(0, LIMITE_TENTATIVAS);
}

export function passoDaTentativa(passos, tentativa) {
  const lista = Array.isArray(passos) && passos.length ? passos : [{tipo: "liberar"}];
  const n = Math.max(1, Math.min(LIMITE_TENTATIVAS, Math.round(Number(tentativa) || 1)));
  if (n >= LIMITE_TENTATIVAS) return lista[lista.length - 1];
  return lista[Math.min(n - 1, lista.length - 1)];
}

export function liberaSaida(passo) { return !passo || passo.tipo === "liberar"; }

export function tentativasDaSessao(sessao, slug) {
  try { const n = Number(sessao?.getItem("bio-tentativas-saida/" + slug)); return Number.isFinite(n) && n > 0 ? Math.min(LIMITE_TENTATIVAS, Math.round(n)) : 0; } catch { return 0; }
}

export function registrarTentativa(sessao, slug) {
  const n = Math.min(LIMITE_TENTATIVAS, tentativasDaSessao(sessao, slug) + 1);
  try { sessao?.setItem("bio-tentativas-saida/" + slug, String(n)); } catch {}
  return n;
}

function lerUtm(search) {
  const out = {};
  let params;
  try { params = new URLSearchParams(String(search || "")); } catch { return out; }
  for (const k of CAMPOS_UTM) { const v = params.get("utm_" + k); if (v) out[k] = String(v).replace(/\s+/g, " ").trim().slice(0, 40); }
  return out;
}

// Contexto real do visitante. Campo vazio continua vazio: nada é inventado.
export function contextoDeVisita({dados = {}, doc = null, win = null, sessao = null} = {}) {
  const limpar = v => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  const ler = chave => { try { return sessao?.getItem(chave) || ""; } catch { return ""; } };
  const externo = win && win.__bioConvContexto && typeof win.__bioConvContexto === "object" ? win.__bioConvContexto : {};
  const regiao = dados.regiao && typeof dados.regiao === "object" ? dados.regiao : (dados.visita?.regiao || {});
  const campo = doc?.getElementById?.("bioPreNome");
  const nome = limpar(campo?.value || ler("bio-lead-nome/" + dados.slug) || externo.nome || dados.lead?.nome);
  const cidade = limpar(externo.cidade || regiao.cidade || ler("bio-cidade/" + dados.slug));
  const uf = limpar(externo.regiao || regiao.regiao || regiao.estado);
  const largura = Number(win?.innerWidth);
  const ua = String(win?.navigator?.userAgent || "");
  const celular = Number.isFinite(largura) && largura > 0 ? largura <= 640 : /Mobi|Android|iPhone|iPad|iPod/i.test(ua);
  return {
    nome, cidade, regiao: uf,
    dispositivo: win ? (celular ? "celular" : "computador") : "",
    utm: lerUtm(win?.location?.search),
    visitante: limpar(ler("bio-visita/" + dados.slug)),
  };
}

function capitalizar(texto) { const s = String(texto || ""); return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

export function textoDaOferta({variante, contexto = {}, restanteMs = 0, desconto = 0, plano = ""} = {}) {
  const v = (typeof variante === "string" ? VARIANTES.find(x => x.id === variante) : variante) || VARIANTES[0];
  const nome = String(contexto.nome || "").trim();
  const tempo = formatarTempo(restanteMs);
  const expirada = !(Number(restanteMs) > 0);
  const base = v.id === "b" && !expirada ? `faltam ${tempo}` : v.chamada;
  const titulo = nome ? `${nome}, ${base}` : capitalizar(base);
  const detalhe = [];
  if (contexto.dispositivo === "celular") detalhe.push("Sessão no celular");
  else if (contexto.dispositivo === "computador") detalhe.push("Sessão no computador");
  const lugar = [contexto.cidade, contexto.regiao].filter(Boolean).join(" · ");
  if (lugar) detalhe.push(lugar);
  const utm = contexto.utm || {};
  if (utm.source) detalhe.push("Você chegou por " + utm.source);
  if (utm.campaign) detalhe.push("Campanha " + utm.campaign);
  const pct = descontoValido(desconto);
  let texto;
  if (v.id === "b" && !expirada) texto = `Esta condição termina em ${tempo}. O relógio começou quando você abriu esta página.`;
  else if (v.id === "c") texto = (pct > 0 ? `O desconto de ${pct}% já está aplicado no valor abaixo. ` : "") + "O valor é o configurado para esta página.";
  else texto = "A prévia fica desfocada e o acesso abre quando o pagamento é confirmado.";
  const cta = contexto.dispositivo === "celular" ? v.cta + " aqui" : v.cta;
  return {id: v.id, rotulo: v.rotulo, titulo, texto, cta, detalhe, desconto: pct, plano: String(plano || "")};
}

// Portão de pagamento: a decisão de liberar é sempre do servidor. Sem pedido pago,
// `liberado()` continua falso — tentar sair, fechar a aba ou re-render não libera nada.
export function criarPortaoDePagamento({slug = "", sessao = null, confirmar = null, agora = () => Date.now()} = {}) {
  const chave = "bio-liberado/" + slug;
  let estado = null;
  try {
    const bruto = JSON.parse(sessao?.getItem(chave) || "null");
    if (bruto && typeof bruto.pedido === "string" && bruto.pago === true) estado = bruto;
  } catch {}
  const gravar = valor => { try { if (valor) sessao?.setItem(chave, JSON.stringify(valor)); else sessao?.removeItem(chave); } catch {} };
  const liberado = () => estado?.pago === true;
  async function verificar(pedido, acesso) {
    if (typeof confirmar !== "function") return {pago: false, motivo: "sem-confirmacao"};
    try { return await confirmar({pedido, acesso}) || {pago: false}; } catch { return {pago: false, motivo: "falha"}; }
  }
  return {
    chave, liberado,
    pedido: () => (estado ? {pedido: estado.pedido, acesso: estado.acesso || ""} : null),
    async confirmarPedido(detalhe) {
      const id = String(detalhe?.pedido || "");
      if (!id) return {liberado: false, motivo: "sem-pedido"};
      const acesso = String(detalhe?.acesso || "");
      const r = await verificar(id, acesso);
      if (!r.pago) return {liberado: false, motivo: r.motivo || "nao-confirmado"};
      estado = {pedido: id, acesso, pago: true, em: agora()};
      gravar(estado);
      return {liberado: true};
    },
    async revisar() {
      if (!estado?.pedido) return false;
      const r = await verificar(estado.pedido, estado.acesso || "");
      if (!r.pago) { estado = null; gravar(null); return false; }
      return true;
    },
    limpar() { estado = null; gravar(null); },
  };
}

// Compatibilidade com a versão curta da camada (mesmos nomes exportados): variante em índice.
export function varianteConversao(visitante, slug = "") {
  return hashVisita(String(slug) + "|" + String(visitante || "")) % VARIANTES.length;
}
export function janelaOferta(slug, minutos, {win = globalThis, agora = Date.now} = {}) {
  const j = janelaDeOferta({slug, minutos, sessao: {getItem: k => { try { return win?.sessionStorage?.getItem(k) ?? null; } catch { return null; } }, setItem: (k, v) => { try { win?.sessionStorage?.setItem(k, v); } catch {} }}, agora});
  return {chave: j.chave, fim: j.fim, restante: () => j.restante(), expirou: () => j.expirada()};
}
export function planoDownsell(planos, centavos) {
  const atual = Number(centavos) || 0;
  return (planos || []).filter(p => p && p.ativo !== false && Number(p.centavos) > 0 && Number(p.centavos) < atual).sort((a, b) => Number(b.centavos) - Number(a.centavos))[0] || null;
}
export const formatarRestante = formatarTempo;

function armazem(win) {
  const real = win?.sessionStorage;
  return {
    getItem: chave => { try { return real?.getItem(chave) ?? null; } catch { return null; } },
    setItem: (chave, valor) => { try { real?.setItem(chave, String(valor)); } catch {} },
    removeItem: chave => { try { real?.removeItem(chave); } catch {} },
  };
}

function garantirVisitante(slug, sessao, win) {
  const chave = "bio-visita/" + slug;
  let atual = "";
  try { atual = sessao.getItem(chave) || ""; } catch {}
  if (/^[0-9a-f-]{36}$/i.test(atual)) return atual;
  const novo = win?.crypto?.randomUUID?.() || globalThis.crypto?.randomUUID?.() || ("v-" + Date.now() + "-" + Math.random().toString(16).slice(2));
  try { sessao.setItem(chave, novo); } catch {}
  return novo;
}

function varianteDaVisita(slug, sessao, visitante) {
  const chave = "bio-variante/" + slug;
  let salva = "";
  try { salva = sessao.getItem(chave) || ""; } catch {}
  const achada = VARIANTES.find(v => v.id === salva);
  if (achada) return achada;
  const escolhida = varianteDe(visitante);
  try { sessao.setItem(chave, escolhida.id); } catch {}
  return escolhida;
}

function confirmarNoServidor(base, win) {
  return async ({pedido, acesso}) => {
    if (!pedido) return {pago: false, motivo: "sem-pedido"};
    try {
      const r = await win.fetch(base + "entrega", {method: "POST", headers: {"Content-Type": "application/json", "x-estudio": "1"}, body: JSON.stringify({pedido, acesso})});
      const j = await r.json().catch(() => ({}));
      return {pago: r.ok, motivo: j?.erro || ""};
    } catch { return {pago: false, motivo: "rede"}; }
  };
}

// Inicialização na página pública. Devolve um controlador (usado nos testes e no painel).
export function iniciarConversaoBio(d = {}, opcoes = {}) {
  const win = opcoes.win || globalThis.window, doc = opcoes.doc || globalThis.document;
  if (!win || !doc || !d || typeof d !== "object" || !d.slug) return null;
  if (d.preview || d.teste) return null;
  if (win.__bioConversaoIniciada === d.slug && win.__bioConversaoEstado) return win.__bioConversaoEstado;

  const agora = opcoes.agora || (() => Date.now());
  const sessao = opcoes.sessao || armazem(win);
  const base = "/api/bio-publica/" + encodeURIComponent(d.slug) + "/";
  const visitante = garantirVisitante(d.slug, sessao, win);
  const variante = varianteDaVisita(d.slug, sessao, visitante);
  const contexto = contextoDeVisita({dados: d, doc, win, sessao});
  const minutos = Number(d.saida?.minutos || d.conversao?.minutos || 10);
  const janela = janelaDeOferta({slug: d.slug, minutos, sessao, agora});
  const gateway = temGateway(d);
  const passos = planejarCadeia(d, {gateway});
  const ofertas = passos.filter(p => p.tipo !== "liberar");
  const ativos = (d.botoes || []).filter(b => b && b.ativo !== false && Number(b.centavos) >= 100);
  const principal = ativos.find(b => b.id === d.saida?.botaoId) || ativos[0] || null;
  const portao = criarPortaoDePagamento({slug: d.slug, sessao, confirmar: opcoes.confirmar || confirmarNoServidor(base, win), agora});
  const estado = {slug: d.slug, variante, contexto, passos, janela, portao, liberadaSaida: false, destruida: false, tentativas: tentativasDaSessao(sessao, d.slug)};
  let registrada = false, ultimoCheckout = 0, explorou = false, temporizador = null, relogio = null, pagamento = null;
  let dialog = null, passoAtual = null, pixGerado = null;
  const ouvintes = [];   // permanentes (pagamento, portão)
  const gatilhos = [];    // só da saída; podem ser desligados sem parar o portão

  win.bioVariantesOferta = resumoVariantes();

  function ouvir(alvo, tipo, fn, opcoesAlvo, lista = ouvintes) {
    if (!alvo?.addEventListener) return;
    alvo.addEventListener(tipo, fn, opcoesAlvo);
    lista.push(() => alvo.removeEventListener(tipo, fn, opcoesAlvo));
  }
  function registrarVariante() {
    if (registrada) return;
    registrada = true;
    const detalhe = {variante: variante.id};
    try { if (typeof win.bioEvento === "function") win.bioEvento("checkout", "oferta-saida", detalhe); } catch {}
    try { doc.dispatchEvent(new (win.CustomEvent || CustomEvent)("bio-variante", {detail: detalhe})); } catch {}
  }
  // Os cartões de plano da página usam data-bio-pix (e o botão da oferta antiga,
  // #bioGerarOferta). O clique é delegado pelos módulos de checkout já existentes.
  function clicarPlano(id) {
    const alvos = [...(doc.querySelectorAll?.("[data-bio-pix],[data-bio-alvo]") || [])];
    const alvo = alvos.find(el => id && (el.dataset?.bioPix === id || el.dataset?.bioAlvo === id)) || alvos[0];
    if (alvo) { alvo.click(); return true; }
    const secao = doc.querySelector?.(".bio-planos");
    if (secao?.scrollIntoView) secao.scrollIntoView({behavior: "smooth", block: "center"});
    return false;
  }
  async function postar(acao, corpo) {
    const r = await win.fetch(base + acao, {method: "POST", headers: {"Content-Type": "application/json", "x-estudio": "1"}, body: JSON.stringify(corpo)});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(j?.erro || "Não foi possível gerar o Pix agora.");
    return j;
  }
  function requestIdDe(acao) {
    const chave = "bio-pedido/" + d.slug + "/conversao-" + acao;
    let id = "";
    try { id = sessao.getItem(chave) || ""; } catch {}
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      id = win?.crypto?.randomUUID?.() || globalThis.crypto?.randomUUID?.() || "";
      try { if (id) sessao.setItem(chave, id); } catch {}
    }
    return id;
  }
  function desenharQR(container, codigo) {
    if (!container || !codigo) return;
    try {
      const q = win.qrcode || globalThis.qrcode;
      if (typeof q !== "function") return;
      const qr = q(0, "M"); qr.addData(codigo); qr.make();
      container.innerHTML = qr.createSvgTag({cellSize: 4, margin: 16, scalable: true});
    } catch {}
  }

  // ---- portão de conteúdo pago -------------------------------------------------
  let portaoUi = null;
  function montarPortao() {
    const alvo = doc.querySelector?.("[data-bio-conteudo-pago]") || doc.querySelector?.(".bio-feed-previas");
    if (!alvo || !alvo.children?.length) return null;
    const area = doc.createElement("div");
    area.className = "bio-portao-area";
    alvo.parentNode?.insertBefore(area, alvo);
    area.append(alvo);
    const cartao = doc.createElement("section");
    cartao.className = "bio-portao";
    cartao.setAttribute("role", "region");
    cartao.setAttribute("aria-label", "Conteúdo bloqueado até o pagamento");
    const preco = principal ? formatarBRL(principal.centavos) : "";
    const detalhe = textoDaOferta({variante, contexto, restanteMs: janela.restante(), desconto: d.saida?.desconto, plano: principal?.titulo}).detalhe;
    cartao.innerHTML = `<div class="bio-portao-cartao">
      <span class="bio-portao-rotulo">CONTEÚDO PROTEGIDO</span>
      <h2 class="bio-portao-titulo" data-bio-portao-titulo></h2>
      <p class="bio-portao-texto">A prévia acima continua desfocada até o pagamento ser confirmado pelo servidor. Nada abre antes disso.</p>
      ${detalhe.length ? `<p class="bio-portao-detalhe">${detalhe.map(escapar).join(" · ")}</p>` : ""}
      <div class="bio-portao-urgencia" data-bio-portao-urgencia hidden>
        <div class="bio-portao-barra" role="progressbar" aria-label="Tempo da condição desta sessão" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-bio-portao-barra><i data-bio-portao-preenchido></i></div>
        <span class="bio-portao-relogio" data-bio-portao-relogio></span>
      </div>
      <button type="button" class="bio-portao-cta" data-bio-portao-cta>${escapar(preco ? "Liberar por " + preco : "Ver os planos")}</button>
      <p class="bio-portao-status" role="status" data-bio-portao-status></p>
      <small class="bio-portao-nota">A liberação é automática quando o gateway confirma o pagamento.</small>
    </div>`;
    area.append(cartao);
    cartao.querySelector("[data-bio-portao-titulo]").textContent = `${contexto.nome ? contexto.nome + ", " : ""}este conteúdo abre depois do pagamento`;
    const travado = filtroDePortao(85);
    alvo.classList.add("bio-portao-travada");
    alvo.style.filter = travado.filter;
    alvo.style.transform = travado.escala && travado.escala !== 1 ? `scale(${travado.escala})` : "";
    alvo.setAttribute("inert", "");
    alvo.setAttribute("aria-hidden", "true");
    // A mídia travada não vira download nem arraste, mesmo com a proteção global desligada.
    alvo.querySelectorAll?.("img,video").forEach(n => {
      n.draggable = false;
      if (n.tagName === "VIDEO") n.setAttribute("controlsList", "nodownload noremoteplayback");
    });
    const cta = cartao.querySelector("[data-bio-portao-cta]");
    cta.addEventListener("click", () => clicarPlano(principal?.id));
    const urgencia = cartao.querySelector("[data-bio-portao-urgencia]");
    const barra = cartao.querySelector("[data-bio-portao-barra]");
    const preenchido = cartao.querySelector("[data-bio-portao-preenchido]");
    const relogioPortao = cartao.querySelector("[data-bio-portao-relogio]");
    const temCondicao = d.saida?.ativa === true && descontoValido(d.saida?.desconto) > 0;
    let timerPortao = null;
    function pintar() {
      if (!temCondicao) return;
      const restante = janela.restante();
      if (restante <= 0) {
        urgencia.hidden = true;
        if (timerPortao) { win.clearInterval(timerPortao); timerPortao = null; }
        return;
      }
      urgencia.hidden = false;
      const pct = Math.round(janela.fracao() * 100);
      barra.setAttribute("aria-valuenow", String(pct));
      preenchido.style.width = pct + "%";
      relogioPortao.textContent = janela.texto() + " restantes desta condição";
    }
    if (temCondicao) {
      pintar();
      if (!janela.expirada()) timerPortao = win.setInterval(pintar, INTERVALO_RELOGIO);
    }
    return {
      atualizar: pintar,
      destravar(aviso) {
        if (timerPortao) { win.clearInterval(timerPortao); timerPortao = null; }
        try { alvo.style.filter = ""; alvo.style.transform = ""; } catch {}
        alvo.classList.remove("bio-portao-travada");
        alvo.removeAttribute("inert");
        alvo.removeAttribute("aria-hidden");
        cartao.remove();
        const avisoLiberado = doc.createElement("p");
        avisoLiberado.className = "bio-portao-liberado";
        avisoLiberado.setAttribute("role", "status");
        avisoLiberado.textContent = aviso || "Pagamento confirmado. Conteúdo liberado.";
        area.append(avisoLiberado);
      },
    };
  }
  function destravar(aviso) {
    if (!portaoUi) return;
    portaoUi.destravar(aviso);
    portaoUi = null;
    pararRelogio();
    if (dialog?.open) dialog.close();
    try { doc.dispatchEvent(new (win.CustomEvent || CustomEvent)("bio-conteudo-liberado", {detail: {slug: d.slug}})); } catch {}
  }
  function iniciarPortao() {
    if (!gateway) return;                       // sem confirmação automática não existe portão honesto
    portaoUi = montarPortao();
    if (!portaoUi) return;
    registrarVariante();
    const salvo = portao.pedido();
    if (salvo?.pedido) {
      // Mesmo com um pedido salvo no navegador, quem libera é o servidor.
      const aviso = doc.querySelector?.("[data-bio-portao-status]");
      if (aviso) aviso.textContent = "Confirmando o seu pagamento…";
      portao.revisar().then(ok => { if (ok) destravar("Pagamento confirmado. Conteúdo liberado."); else if (aviso) aviso.textContent = ""; }).catch(() => {});
    }
    ouvir(doc, "bio-pago", async ev => {
      const detalhe = ev?.detail || {};
      if (!detalhe.pedido) return;
      const r = await portao.confirmarPedido(detalhe).catch(() => ({liberado: false}));
      if (r.liberado) destravar("Pagamento confirmado. Conteúdo liberado.");
      else {
        const aviso = doc.querySelector?.("[data-bio-portao-status]");
        if (aviso) aviso.textContent = "O pagamento ainda não foi confirmado pelo servidor.";
      }
    });
  }

  // ---- diálogo da oferta de saída ---------------------------------------------
  function getDialog() {
    if (dialog) return dialog;
    dialog = doc.createElement("dialog");
    dialog.id = "bioConvOferta";
    dialog.className = "bio-conv-dialog";
    dialog.setAttribute("data-bio-conv-dialog", "");
    dialog.setAttribute("aria-labelledby", "bioConvTitulo");
    dialog.setAttribute("aria-describedby", "bioConvTexto");
    dialog.innerHTML = `<button type="button" class="bio-conv-fechar" data-bio-conv-fechar aria-label="Fechar oferta">×</button>
      <p class="bio-conv-rotulo" data-bio-conv-rotulo></p>
      <h2 id="bioConvTitulo" class="bio-conv-titulo" data-bio-conv-titulo></h2>
      <p id="bioConvTexto" class="bio-conv-texto" data-bio-conv-texto></p>
      <p class="bio-conv-detalhe" data-bio-conv-detalhe></p>
      <div class="bio-conv-urgencia" data-bio-conv-urgencia hidden>
        <div class="bio-conv-barra" role="progressbar" aria-label="Tempo da oferta" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-bio-conv-barra><i data-bio-conv-preenchido></i></div>
        <span class="bio-conv-relogio" data-bio-conv-relogio></span>
      </div>
      <p class="bio-conv-preco" data-bio-conv-preco></p>
      <button type="button" class="bio-conv-cta" data-bio-conv-cta></button>
      <div class="bio-conv-pix" data-bio-conv-pix hidden>
        <div class="bio-conv-qr" data-bio-conv-qr></div>
        <label class="bio-conv-rotulo-campo" for="bioConvCodigo">Pix copia e cola</label>
        <textarea id="bioConvCodigo" class="bio-conv-codigo" data-bio-conv-codigo readonly rows="3"></textarea>
        <button type="button" class="bio-conv-copiar" data-bio-conv-copiar>Copiar código Pix</button>
      </div>
      <p class="bio-conv-status" role="status" data-bio-conv-status></p>
      <button type="button" class="bio-conv-sair" data-bio-conv-sair>Agora não</button>
      <small class="bio-conv-nota">Confirme o recebedor e o valor no seu banco. O conteúdo abre quando o pagamento for confirmado.</small>`;
    doc.body.append(dialog);
    const by = sel => dialog.querySelector(sel);
    by("[data-bio-conv-fechar]").addEventListener("click", () => dialog.close());
    by("[data-bio-conv-sair]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", ev => { if (ev.target === dialog) dialog.close(); });
    dialog.addEventListener("close", () => { pararRelogio(); passoAtual = null; });
    by("[data-bio-conv-cta]").addEventListener("click", () => aplicarPasso(passoAtual));
    by("[data-bio-conv-copiar]").addEventListener("click", async () => {
      const campo = by("[data-bio-conv-codigo]");
      if (!campo?.value) return;
      try {
        await win.navigator.clipboard.writeText(campo.value);
        by("[data-bio-conv-status]").textContent = "Código copiado.";
        doc.dispatchEvent(new (win.CustomEvent || CustomEvent)("bio-pix-evento", {detail: {acao: "copiado", plano: "oferta"}}));
      } catch { campo.focus(); campo.select?.(); }
    });
    // Foco preso: o <dialog> nativo já isola a página; o Tab cíclico cobre navegadores antigos.
    dialog.addEventListener("keydown", ev => {
      if (ev.key !== "Tab") return;
      const foco = [...dialog.querySelectorAll("button:not([disabled]),textarea,[href],input,select")].filter(el => !el.hidden && !el.closest("[hidden]"));
      if (!foco.length) return;
      const i = foco.indexOf(doc.activeElement);
      if (ev.shiftKey && i <= 0) { ev.preventDefault(); foco[foco.length - 1].focus(); }
      else if (!ev.shiftKey && i === foco.length - 1) { ev.preventDefault(); foco[0].focus(); }
    });
    return dialog;
  }
  function pararRelogio() { if (relogio) { win.clearInterval(relogio); relogio = null; } }
  function pararPagamento() { if (pagamento) { win.clearInterval(pagamento); pagamento = null; } }
  function ligarRelogio() {
    pararRelogio();
    if (!dialog) return;
    const barra = dialog.querySelector("[data-bio-conv-barra]");
    const preenchido = dialog.querySelector("[data-bio-conv-preenchido]");
    const relogioTexto = dialog.querySelector("[data-bio-conv-relogio]");
    const urgencia = dialog.querySelector("[data-bio-conv-urgencia]");
    const pintar = () => {
      const restante = janela.restante();
      if (restante <= 0) {
        urgencia.hidden = true;
        pararRelogio();
        if (!pixGerado) renderizarPasso(passoAtual, {expirada: true});
        return;
      }
      urgencia.hidden = false;
      const pct = Math.round(janela.fracao() * 100);
      barra.setAttribute("aria-valuenow", String(pct));
      preenchido.style.width = pct + "%";
      relogioTexto.textContent = janela.texto() + " restantes";
    };
    pintar();
    if (!janela.expirada()) relogio = win.setInterval(pintar, INTERVALO_RELOGIO);
  }
  function renderizarPasso(passo, {expirada = false} = {}) {
    if (!passo || !dialog) return;
    const by = sel => dialog.querySelector(sel);
    const expiradaAgora = expirada || janela.expirada();
    const desconto = expiradaAgora ? 0 : passo.desconto;
    const valor = expiradaAgora ? passo.original : passo.centavos;
    const texto = textoDaOferta({variante, contexto, restanteMs: expiradaAgora ? 0 : janela.restante(), desconto, plano: passo.titulo});
    by("[data-bio-conv-rotulo]").textContent = passo.tipo === "cupom-final" ? "ÚLTIMA CONDIÇÃO DESTA SESSÃO" : "OFERTA DESTA SESSÃO";
    by("[data-bio-conv-titulo]").textContent = texto.titulo;
    by("[data-bio-conv-texto]").textContent = expiradaAgora
      ? "A janela desta oferta terminou. O valor abaixo é o preço configurado, sem desconto."
      : texto.texto;
    const detalhe = by("[data-bio-conv-detalhe]");
    detalhe.textContent = texto.detalhe.join(" · ");
    detalhe.hidden = !texto.detalhe.length;
    by("[data-bio-conv-preco]").textContent = desconto > 0
      ? `De ${formatarBRL(passo.original)} por ${formatarBRL(valor)}`
      : formatarBRL(valor);
    const cta = by("[data-bio-conv-cta]");
    cta.textContent = expiradaAgora ? "Continuar para o pagamento" : texto.cta;
    cta.hidden = false;
    by("[data-bio-conv-pix]").hidden = !pixGerado;
    if (!pixGerado) by("[data-bio-conv-status]").textContent = "";
    by("[data-bio-conv-urgencia]").hidden = janela.expirada();
  }
  function mostrarPasso(passo) {
    const dlg = getDialog();
    passoAtual = passo;
    pixGerado = null;
    renderizarPasso(passo);
    ligarRelogio();
    if (!dlg.open) { try { dlg.showModal(); } catch { dlg.setAttribute("open", ""); } }
    registrarVariante();
  }
  async function aplicarPasso(passo) {
    if (!passo) return;
    const by = sel => dialog?.querySelector(sel);
    if (janela.expirada()) { dialog?.close(); clicarPlano(passo.botaoId); return; }
    const cta = by("[data-bio-conv-cta]");
    if (!cta || cta.disabled) return;
    cta.disabled = true;
    by("[data-bio-conv-status]").textContent = "Preparando o seu Pix…";
    try {
      const requestId = requestIdDe(passo.acao);
      const corpo = {visitante, ...(requestId ? {requestId} : {})};
      const j = await postar(passo.acao, corpo);
      pixGerado = j;
      by("[data-bio-conv-preco]").textContent = j.original && j.original > j.centavos
        ? `De ${formatarBRL(j.original)} por ${formatarBRL(j.centavos)}`
        : formatarBRL(j.centavos ?? passo.centavos);
      by("[data-bio-conv-codigo]").value = j.codigo || "";
      desenharQR(by("[data-bio-conv-qr]"), j.codigo);
      by("[data-bio-conv-pix]").hidden = false;
      cta.hidden = true;
      const automatico = !!(j.pedido && j.acesso);
      by("[data-bio-conv-status]").textContent = automatico
        ? "Pix pronto. Confira o recebedor e o valor no seu banco. A liberação é automática após a confirmação."
        : "Pix pronto. Confira o recebedor e o valor no seu banco. A liberação acontece quando o recebedor confirmar o pagamento.";
      try { doc.dispatchEvent(new (win.CustomEvent || CustomEvent)("bio-pix-evento", {detail: {acao: "gerado", plano: "oferta"}})); } catch {}
      acompanharPagamento(j);
    } catch (e) {
      by("[data-bio-conv-status]").textContent = e?.message || "Não foi possível gerar o Pix agora.";
    } finally { cta.disabled = false; }
  }
  function acompanharPagamento(j) {
    if (!j?.pedido || !j?.acesso) return; // Pix estático/cupom não tem status automático
    pararPagamento();
    const inicio = agora();
    pagamento = win.setInterval(async () => {
      if (estado.destruida || agora() - inicio > ESPERA_MAX_PAGAMENTO) { pararPagamento(); return; }
      try {
        const r = await postar("pagamento-status", {pedido: j.pedido, acesso: j.acesso});
        if (r.status === "paid") {
          pararPagamento();
          const Evento = win.CustomEvent || CustomEvent;
          doc.dispatchEvent(new Evento("bio-pago", {detail: {pedido: j.pedido, acesso: j.acesso}}));
        }
      } catch { /* segue tentando até o limite */ }
    }, INTERVALO_PAGAMENTO);
  }

  // ---- gatilhos de saída -------------------------------------------------------
  function permitir() {
    if (estado.destruida || estado.liberadaSaida) return false;
    if (!ofertas.length) return false;
    if (portao.liberado()) return false;
    if (dialog?.open) return false;
    if (doc.querySelector?.("dialog[open]")) return false;
    if (agora() - ultimoCheckout < COOLDOWN_CHECKOUT) return false;
    return true;
  }
  function tentarSaida() {
    if (!permitir()) return;
    const tentativa = registrarTentativa(sessao, d.slug);
    estado.tentativas = tentativa;
    const passo = passoDaTentativa(passos, tentativa);
    if (liberaSaida(passo)) { liberarSaida(); return; }
    mostrarPasso(passo);
  }
  function liberarSaida() {
    estado.liberadaSaida = true;
    desinstalarGatilhos();
  }
  function desinstalarGatilhos() {
    if (temporizador) { win.clearTimeout(temporizador); temporizador = null; }
    for (const remover of gatilhos) { try { remover(); } catch {} }
    gatilhos.length = 0;
  }
  const aoSairJanela = ev => {
    if (win.innerWidth > 640 && ev.clientY <= 0 && !ev.relatedTarget) tentarSaida();
  };
  const aoRolar = () => {
    if (win.innerWidth > 640) return;
    if (win.scrollY > Math.max(160, win.innerHeight * 0.4)) explorou = true;
    if (explorou && win.scrollY < 60) tentarSaida();
  };
  const aoClicarPlano = ev => {
    if (!ev?.target?.closest?.("[data-bio-alvo],[data-bio-pix]")) return;
    ultimoCheckout = agora();
  };
  function instalarGatilhos() {
    if (!ofertas.length || estado.liberadaSaida) return;
    const gatilho = ["saida", "tempo", "ambos"].includes(d.saida?.gatilho) ? d.saida.gatilho : "saida";
    ouvir(doc, "click", aoClicarPlano, true, gatilhos);
    if (gatilho !== "tempo") {
      ouvir(doc, "mouseout", aoSairJanela, undefined, gatilhos);
      ouvir(win, "scroll", aoRolar, {passive: true}, gatilhos);
    }
    if (gatilho === "tempo" || gatilho === "ambos") {
      temporizador = win.setTimeout(() => { temporizador = null; tentarSaida(); }, Math.max(5, Number(d.saida?.atrasoSeg) || 60) * 1000);
    }
    try { win.__bioConversaoAtiva = true; } catch {}
  }

  iniciarPortao();
  instalarGatilhos();

  const controlador = {
    slug: d.slug, variante, contexto, janela, passos, portao,
    estado,
    abrirOferta: () => tentarSaida(),
    destravar: () => destravar("Pagamento confirmado. Conteúdo liberado."),
    destruir() {
      estado.destruida = true;
      desinstalarGatilhos();
      for (const remover of ouvintes) { try { remover(); } catch {} }
      ouvintes.length = 0;
      pararRelogio();
      pararPagamento();
      if (temporizador) { win.clearTimeout(temporizador); temporizador = null; }
      if (dialog?.open) dialog.close();
      try { delete win.__bioConversaoIniciada; delete win.__bioConversaoEstado; delete win.__bioConversaoAtiva; } catch {}
    },
  };
  win.__bioConversaoEstado = controlador;
  win.__bioConversaoIniciada = d.slug;
  return controlador;
}

// Nome chamado pelo carregador da página pública (public/js/bio-public.mjs).
export const iniciarConversao = iniciarConversaoBio;
