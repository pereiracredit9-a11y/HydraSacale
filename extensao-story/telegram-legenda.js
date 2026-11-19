/* Limpeza de legendas na transferência de mídias: copia a legenda original e remove só o que a pessoa escolher
 * (menções, links, telefones, e-mails, valores) ou mantém só o título. Código puro: sem rede e sem acesso à página.
 * Roda no popup (prévia) e na página do Telegram Web (envio). */
(() => {
  // Palavras que sobram numa linha de contato/preço depois da remoção ("Chama no WhatsApp:", "Valor:"). Se a linha mudou e só
  // restaram elas, a linha inteira sai.
  const STOP = new Set(("chama chame chamar fale fala falar contato contatos whats whatsapp zap zapzap telegram tg direct dm inbox privado pv link links " +
    "insta instagram siga seguir me no na em com pelo pela o a os as e ou de do da para pra por aqui agora clique clica acesse acessa entre entra " +
    "valor valores preço preco precos preços pix apenas so só somente partir reais real tudo grupo vip canal site loja pedido pedidos encomenda " +
    "encomendas atendimento chamar chama ligue liga ligar tel telefone celular cel numero número email e-mail mail " +
    "comprar compre compra garanta garantir adquira adquirir assine assinar acessar acesse veja ver saiba saber mais info infos informações informacoes").split(" "));
  const RE = {
    emails: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
    links: /(?:https?:\/\/|www\.)[^\s<>()]+|\b(?:t\.me|wa\.me|bit\.ly|ig\.me|linktr\.ee|instagram\.com|tiktok\.com|youtu\.be|youtube\.com)\/[^\s<>()]*|\b[a-z0-9-]+\.(?:com|net|org|me|link|app|site|shop|store)(?:\.br)?(?:\/[^\s<>()]*)?/gi,
    valores: /R\$\s*\d[\d.,]*(?:\s*(?:mil|k))?|\b\d[\d.,]*\s*(?:reais|real|contos?|pilas?)\b|\b(?:por|de|a)\s+(?:apenas\s+|só\s+|somente\s+)?\d[\d.,]*\s*(?:no\s+)?pix\b/gi,
    telefones: /(?:\+?\d{1,3}[\s.-]?)?\(?\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g,
    mencoes: /(?<![\w@])@\w[\w.]+\w/g,
  };
  const ORDEM = ["emails", "links", "valores", "telefones", "mencoes"];
  const ENT = {
    mencoes: ["messageEntityMention", "messageEntityMentionName", "inputMessageEntityMentionName"],
    links: ["messageEntityUrl", "messageEntityTextUrl"], emails: ["messageEntityEmail"], telefones: ["messageEntityPhone"],
  };
  const OPCOES_PADRAO = Object.freeze({ mencoes: true, links: true, telefones: true, emails: true, valores: true, soTitulo: false });
  // Só vale o que foi marcado de forma explícita: opção ausente = desligada. (OPCOES_PADRAO é só a sugestão inicial da tela.)
  const normalizarOpcoes = (o) => {
    const r = {}; for (const k of Object.keys(OPCOES_PADRAO)) r[k] = o?.[k] === true;
    // "Trocar menções pela minha": só vale com um @usuario válido; em branco/inválido, as menções são apenas removidas.
    const m = String(o?.minhaMencao ?? "").trim().replace(/^@/, ""); r.minhaMencao = r.mencoes && /^[A-Za-z0-9_]{3,32}$/.test(m) ? "@" + m : "";
    return r;
  };

  function limpar(texto, entidades = [], opcoes = {}) {
    const o = normalizarOpcoes(opcoes);
    let t = String(texto ?? "").replace(/\r\n?/g, "\n");
    // 1) trechos marcados pelo próprio Telegram (menção por nome, link escondido atrás de uma palavra, etc.)
    const cortes = [];
    for (const e of Array.isArray(entidades) ? entidades : []) {
      const off = Number(e?.offset), len = Number(e?.length); if (!Number.isFinite(off) || !Number.isFinite(len) || len <= 0) continue;
      if (Object.keys(ENT).some((k) => o[k] && ENT[k].includes(e._))) cortes.push([off, off + len, o.minhaMencao && ENT.mencoes.includes(e._)]);
    }
    cortes.sort((a, b) => b[0] - a[0]); let limite = Infinity;
    // \u0001 = trecho removido; \u0002 = menção trocada pela sua (conta como conteúdo, não derruba a linha)
    for (const [a, b, troca] of cortes) { if (b > limite) continue; t = t.slice(0, a) + (troca ? "\u0002" : "\u0001") + t.slice(b); limite = a; }
    // 2) o que aparece escrito no texto
    const linhas = t.split("\n").map((original) => {
      let l = original; for (const k of ORDEM) if (o[k]) l = l.replace(RE[k], k === "mencoes" && o.minhaMencao ? "\u0002" : "\u0001");
      const mudou = l.includes("\u0001"), manteve = l.includes("\u0002"); l = l.replace(/\u0001/g, " ").replace(/[ \t]{2,}/g, " ");
      if (mudou && !manteve) { const resto = l.toLowerCase().match(/[a-zà-ÿ]+/g) || []; if (resto.every((w) => STOP.has(w))) return null; }
      if (mudou && !manteve) l = l.replace(/(?:\s+(?:e|ou|no|na|em|com|de|do|da|para|pra|por|via|até|ate))+[\s|:•·,;–—-]*$/iu, ""); // sobras ("Pack novo e" -> "Pack novo")
      return l.replace(/[\s|:•·,;–—-]+$/u, "").replace(/^[\s|•·,;–—-]+/u, "").trim();
    });
    let saida = linhas.filter((l) => l !== null).join("\n").replace(/\n{3,}/g, "\n\n").trim();
    if (o.minhaMencao) { // várias menções seguidas viram uma só
      saida = saida.replace(/\u0002(?:[\s,;|·•–—-]*\u0002)+/g, "\u0002").replace(/\u0002/g, o.minhaMencao);
    }
    if (o.soTitulo) saida = saida.split("\n").map((l) => l.trim()).find(Boolean) || "";
    return saida;
  }

  const cortar = (s, n) => { if (s.length <= n) return s; const c = s.slice(0, Math.max(0, n)), i = c.lastIndexOf(" "); return (i > n * 0.6 ? c.slice(0, i) : c).trim(); };
  // Legenda final = original limpa + texto fixo opcional no fim, dentro do limite de 1024 caracteres do Telegram.
  function montar(original, entidades, opcoes, fixo = "", max = 1024) {
    const extra = String(fixo ?? "").trim(), reserva = extra ? extra.length + 2 : 0;
    const base = cortar(limpar(original, entidades, opcoes), max - reserva);
    return [base, extra].filter(Boolean).join("\n\n").slice(0, max);
  }

  globalThis.EstudioLegenda = Object.freeze({ limpar, montar, normalizarOpcoes, OPCOES_PADRAO });
})();
