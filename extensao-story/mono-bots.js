/* Bonequinhos Mono Bots da janela: só decoração. Lê o que já está na tela e reage; não muda nenhuma função.
 * Para reverter: apague mono-*.js/css, o bloco .mb-palco e as três linhas deles em popup.html. */
(() => {
  const dizer = (estado, fala) => ({ estado, fala });
  // Fala da conexão com o Instagram, a partir do que popup.js escreveu e da cor do ponto.
  function sessao({ perfil = "", texto = "", cor = "" }) {
    if (/bloquead/i.test(perfil)) return dizer("travado", "Estou travado: falta ativar a sua chave.");
    if (/verificando/i.test(perfil + texto)) return dizer("espera", "Verificando… estou olhando sua aba do Instagram.");
    if (cor.includes("255, 112, 112")) return dizer("erro", "Não consegui conferir. Veja o motivo e teste de novo.");
    if (cor.includes("54, 206, 145")) return dizer("pronto", perfil.startsWith("@") ? "Pronto! Achei " + perfil + "." : "Pronto! Sua sessão está ativa.");
    if (cor.includes("246, 185, 75")) return dizer("atencao", /não encontrado/i.test(perfil) ? "Não achei o Instagram. Abra uma aba e eu confiro." : "Quase lá: confira a conta no Instagram.");
    return dizer("convite", "Oi! Toque em Testar conexão que eu confiro sua aba.");
  }
  // Fala sobre as linhas de aviso (#status, #status2, #mm-status).
  function aviso(texto = "", erro = false) {
    const t = String(texto).trim();
    if (!t) return null;
    if (erro) return dizer("erro", "Ops, não deu. O motivo está no aviso abaixo.");
    if (/não (foi|consegui|concedida|permitid)|^não |sem resposta/i.test(t)) return dizer("atencao", "Isso não deu certo ainda. Veja o aviso abaixo.");
    if (/…$|^(verificando|preparando|carregando|enviando|conectando|ativando|gravando)/i.test(t)) return dizer("espera", "Trabalhando nisso…");
    if (/\b(pronto|copiado|capturado|limpa|concluído|permitido|permitida)/i.test(t)) return dizer("concluido", "Feito! Os detalhes estão no aviso abaixo.");
    return dizer("info", t);
  }
  // Mesmo elenco do painel (forma, cor e objeto de cada área; cópia de public/js/mono-bots*.mjs).
  const ELENCO = {
    "storylink": ["gota", "#e547c4", '<path d="M10 14a4 4 0 0 0 6 0l3-3a4.2 4.2 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4.2 4.2 0 0 0 6 6l1-1"/>'],
    "clonador": ["trevo", "#22b455", '<rect x="9" y="9" width="12" height="12" rx="3"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/>'],
    "importar-perfil": ["triangulo", "#00a8e8", '<path d="M12 3v11m-4-4 4 4 4-4M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>'],
    "telegram": ["pentagono", "#1d9bf0", '<path d="M21 4 3 11l6 2 2 7 4-5 4 3z"/><path d="m9 13 12-9"/>'],
    "biblioteca": ["pilula", "#5b6cff", '<path d="M4 4h4v16H4zM10 4h4v16h-4zM15.5 5.5l3.8-1 3.7 14.8-3.8 1z"/>'],
    "canvas": ["losango", "#b44cf0", '<circle cx="6" cy="7" r="3"/><circle cx="18" cy="9" r="3"/><circle cx="10" cy="18" r="3"/><path d="m9 7.5 6 1M7 10l2 5M16 11.5 12 16"/>'],
    "cofre": ["quadrado", "#c99a2e", '<rect x="3" y="4" width="18" height="15" rx="3"/><circle cx="12" cy="11.5" r="3.5"/><path d="M12 8V6.5M15.5 11.5H17M7 19v2M17 19v2"/>'],
  };
  const VISTAS = { criador: "storylink", menu: "clonador", instagram: "importar-perfil", funil: "telegram", midias: "biblioteca", shark: "canvas", trava: "cofre" };
  globalThis.EstudioMonoFalas = { sessao, aviso, ELENCO, VISTAS };
  if (typeof document === "undefined") return;

  const desenho = globalThis.EstudioMonoDesenho;
  const CARTOES = { instagram: "importar-perfil", import: "biblioteca", funil: "telegram", shark: "canvas" };
  const DICAS = {
    "#modoBtnCriador": "Conexão e atalhos do dia a dia.", "#modoBtnClonador": "Ferramentas de captura do Tracker.",
    "#verificar": "Eu olho sua aba do Instagram agora.", "#instagramTab": "Escolha qual aba eu devo conferir.",
    "#abrirInstagram": "Abre o Instagram numa aba nova.", "#abrirEstudio": "Bora para o seu Estúdio!", "#importarPerfil": "Baixar um perfil e trazer para cá.",
    '[data-trk="instagram"]': "Guardar fotos, bio e posts em ZIP.", '[data-trk="import"]': "Levar mídias de um grupo para o seu.",
    '[data-trk="funil"]': "Eu anoto o fluxo de um bot.", '[data-trk="shark"]': "Pegar os seus fluxos do painel.",
    "#abrirImportar": "Abre o importador no Estúdio.", "#trackerPerfil": "Escolha os perfis que vamos salvar.",
    "#tgGravar": "Liga ou para a minha anotação.", "#tgTela": "Guardo o que está na tela.", "#tgZip": "Empacoto tudo num ZIP.",
    "#shCopiar": "Copio só o fluxo aberto.", "#shTodos": "Baixo todos os fluxos num arquivo.",
    "#abrirTelegram": "Abre o Telegram Web.", "#abrirShark": "Abre o Shark Bot.", "#mm-conectar": "Vou me ligar à aba do Telegram.",
  };
  const ALVOS = Object.keys(DICAS).join(",");
  const calmo = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  const $ = (id) => document.getElementById(id);
  const visivel = (id) => !!$(id) && !$(id).hidden;
  const lerAviso = (id) => { const e = $(id); return e ? aviso(e.textContent, e.dataset.error === "true") : null; };
  const importa = (a, ...estados) => (a && estados.includes(a.estado) ? a : null);
  const geral = () => importa(lerAviso("status2"), "erro", "atencao", "espera", "concluido");

  function vistaAtual() {
    if (visivel("modoCriador")) return "criador";
    if (visivel("modoMidias")) return "midias";
    return ["instagram", "funil", "shark"].find((v) => visivel("trk-" + v)) || "menu";
  }
  const ESTADOS = {
    criador() {
      const s = sessao({ perfil: $("perfil")?.textContent, texto: $("sessionText")?.textContent, cor: $("sessionDot")?.style.background });
      if (s.estado === "espera" || s.estado === "travado") return s;
      return importa(lerAviso("status"), "erro", "atencao", "espera", "concluido") || s;
    },
    menu: () => geral() || dizer("convite", "Escolha uma ferramenta para começar."),
    instagram: () => geral() || dizer("convite", "Comece pelo perfil que você já conhece."),
    shark: () => geral() || dizer("convite", "Nada pego ainda. Abra um fluxo no Shark Bot."),
    funil() {
      const a = lerAviso("status2"), mensagens = $("fnMsgs")?.textContent || "0";
      const problema = importa(a, "erro", "atencao"); if (problema) return problema;
      if ($("tgGravar")?.classList.contains("gravando")) return dizer("espera", "Gravando! Use o bot que eu vou anotando.");
      const feito = importa(a, "espera", "concluido"); if (feito) return feito;
      if (mensagens !== "0") return dizer("pronto", "Mensagens guardadas: " + mensagens + ". Dá para baixar o ZIP.");
      return dizer("convite", "Um bom fluxo começa pela primeira mensagem. Ligue a gravação.");
    },
    midias() {
      if (visivel("mm-incerto")) return dizer("atencao", "Preciso que você confira a última mídia.");
      const a = lerAviso("mm-status"), n = (id) => $(id)?.textContent || "0";
      if (a?.estado === "erro") return a;
      const parar = document.querySelector('#modoMidias [data-acao="parar"]');
      if (parar && !parar.hidden) return dizer("espera", "Enviando… " + n("mm-enviadas") + " de " + n("mm-escolhidas") + ".");
      const outro = importa(a, "atencao", "espera", "concluido"); if (outro) return outro;
      if (n("mm-carregadas") !== "0") return dizer("pronto", "Mídias carregadas: " + n("mm-carregadas") + ". Pode começar quando quiser.");
      return dizer("convite", "Guarde hoje, use quando quiser. Conecte a aba do Telegram.");
    },
  };

  let palco, dica = "", agendado = false;
  const boneco = (area, tam) => desenho.criarBot(ELENCO[area][0], ELENCO[area][1], tam);
  // O bonequinho é da área (como no painel); o estado aparece no movimento, na borda e no objeto.
  function pintar(alvo, vista, { estado, fala }, texto) {
    const area = VISTAS[vista], p = alvo.querySelector(".mb-fala");
    if (alvo.dataset.area !== area) {
      alvo.dataset.area = area;
      alvo.querySelector(".mb-vaga").replaceChildren(boneco(area, 52));
      alvo.querySelector(".mb-objeto")?.remove();
      alvo.insertAdjacentHTML("beforeend", '<svg class="mb-objeto" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" focusable="false">' + ELENCO[area][2] + "</svg>");
    }
    if (alvo.dataset.estado !== estado) alvo.dataset.estado = estado;
    const novo = texto || fala; if (p.textContent !== novo) p.textContent = novo;
  }
  // Tela de ativação: o bonequinho só acompanha o botão e a mensagem de erro que já existem.
  function trava() {
    const caixa = document.querySelector(".lic-caixa"); if (!caixa) return false;
    let t = caixa.querySelector(".mb-palco");
    if (!t) {
      t = document.createElement("div"); t.className = "mb-palco mb-trava"; t.setAttribute("aria-hidden", "true");
      const vaga = document.createElement("span"); vaga.className = "mb-vaga"; const p = document.createElement("p"); p.className = "mb-fala";
      t.append(vaga, p); caixa.prepend(t);
    }
    const erro = caixa.querySelector(".lic-erro")?.textContent.trim(), ocupado = caixa.querySelector(".lic-botao")?.disabled;
    pintar(t, "trava", ocupado ? dizer("espera", "Conferindo a fechadura…") : erro ? dizer("erro", "Não abriu. Leia o motivo abaixo.") : dizer("convite", "Proteja bem a sua chave. Cole aqui para começar."));
    return true;
  }
  // Os bonequinhos dos cartões só são desenhados quando o Tracker aparece, para não pesar na abertura.
  let comCartoes = false;
  function cartoes() {
    if (comCartoes || !visivel("modoClonador")) return;
    comCartoes = true;
    for (const [nome, area] of Object.entries(CARTOES)) {
      const ico = document.querySelector('[data-trk="' + nome + '"] .trk-ico');
      if (ico) { ico.classList.add("mb-cartao"); ico.append(boneco(area, 38)); }
    }
  }
  function atualizar() {
    agendado = false;
    if (trava()) return; // a tela de ativação cobre o resto: nada mais é desenhado
    cartoes();
    const vista = vistaAtual(), atual = ESTADOS[vista]();
    // A dica do botão apontado nunca esconde espera nem erro.
    pintar(palco, vista, atual, ["espera", "erro"].includes(atual.estado) ? "" : dica);
  }
  const agendar = () => { if (!agendado) { agendado = true; requestAnimationFrame(atualizar); } };
  function pular(e) { if (!e || calmo.matches) return; e.classList.remove("mb-toque"); void e.offsetWidth; e.classList.add("mb-toque"); }

  function iniciar() {
    palco = document.querySelector("body > .mb-palco"); if (!palco || !desenho) return;
    atualizar(); document.body.classList.add("mb-vivo");
    const decoracao = (n) => (n.nodeType === 1 ? n : n.parentElement)?.closest(".mb-palco, .mb-bot");
    new MutationObserver((lista) => { if (lista.some((m) => !decoracao(m.target))) agendar(); })
      .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden", "style", "class", "data-error", "disabled"] });

    let ponteiro = null;
    document.addEventListener("pointermove", (e) => {
      if (calmo.matches) return;
      if (!ponteiro) requestAnimationFrame(() => { if (ponteiro) desenho.seguir(document.body, ponteiro[0], ponteiro[1]); ponteiro = null; });
      ponteiro = [e.clientX, e.clientY];
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => { ponteiro = null; desenho.soltar(document.body); });
    const apontar = (el) => { const alvo = el?.closest?.(ALVOS); const nova = alvo ? DICAS[Object.keys(DICAS).find((s) => alvo.matches(s))] : ""; if (nova !== dica) { dica = nova; agendar(); } };
    document.addEventListener("pointerover", (e) => apontar(e.target), { passive: true });
    document.addEventListener("focusin", (e) => {
      apontar(e.target);
      if (!calmo.matches && e.target.getBoundingClientRect) { const r = e.target.getBoundingClientRect(); desenho.seguir(document.body, r.x + r.width / 2, r.y + r.height / 2); }
    });
    document.addEventListener("focusout", () => { apontar(null); desenho.soltar(document.body); });
    document.addEventListener("click", (e) => { if (e.target.closest?.(ALVOS + ", .mb-palco")) pular(palco); }, { passive: true });
  }
  // mono-carregar.js só traz este arquivo depois da primeira pintura, em tempo ocioso.
  iniciar();
})();
