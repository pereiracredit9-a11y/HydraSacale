/* Planejamento local. Não contém chamadas de rede nem arquivos de mídia. */
(() => {
  "use strict";
  const fail = (s) => { throw new Error(s); };
  const id = (v) => /^\d{1,20}$/.test(String(v)) ? String(v) : fail("Identificador de mídia inválido.");
  const peer = (p) => {
    if (!p || !/^-\d{1,20}$/.test(String(p.id)) || !String(p.nome || "").trim()) fail("Abra um grupo ou canal e aguarde as mensagens carregarem.");
    return { id: String(p.id), nome: String(p.nome).trim().slice(0, 160), contexto: String(p.contexto || "").slice(0, 100) };
  };
  const fresh = () => ({ v: 1, origem: null, destino: null, itens: [], confirmados: [], lote: null, busca: "não iniciada", filtro: "ambos", quantidade: "", atualizado: Date.now() });
  function restore(raw) {
    const s = fresh(); if (!raw) return s;
    if (raw.v !== 1) fail("O histórico da transferência tem uma versão desconhecida. Confira o destino antes de recomeçar.");
    try {
      s.origem = raw.origem ? peer(raw.origem) : null; s.destino = raw.destino ? peer(raw.destino) : null;
      s.itens = unique(raw.itens || []); const conhecidos = new Set(s.itens.map((i) => i.id));
      s.confirmados = [...new Set((raw.confirmados || []).map(id))].filter((i) => conhecidos.has(i));
      s.filtro = ["imagem", "video", "ambos"].includes(raw.filtro) ? raw.filtro : "ambos";
      s.quantidade = String(raw.quantidade || ""); s.busca = String(raw.busca || "pausada").slice(0, 100);
      if (raw.lote?.ids?.length) s.lote = { ids: [...new Set(raw.lote.ids.map(id))].filter((i) => conhecidos.has(i)), fase: "conferir", completo: raw.lote.completo === true, selecionadas: Math.max(0, Number(raw.lote.selecionadas) || 0), criado: Number(raw.lote.criado) || Date.now() };
      if (!s.lote?.ids.length) s.lote = null;
      return s;
    } catch { fail("O histórico local está incompleto. Confira o destino antes de recomeçar para não repetir mídias."); }
  }
  function unique(itens) {
    const vistos = new Map();
    for (const i of itens) if (i && ["imagem", "video"].includes(i.tipo)) vistos.set(id(i.id), { id: id(i.id), tipo: i.tipo });
    return [...vistos.values()];
  }
  function merge(s, itens) { s.itens = unique([...s.itens, ...itens]); return s; }
  function assertOrigin(s, atual) {
    const p = peer(atual);
    if (!s.origem || p.id !== s.origem.id || p.contexto !== s.origem.contexto) fail("Volte ao grupo de origem e à mesma conta do Telegram antes de continuar.");
  }
  function eligible(s) {
    const list = s.itens.filter((i) => s.filtro === "ambos" || i.tipo === s.filtro).sort((a, b) => BigInt(a.id) < BigInt(b.id) ? -1 : BigInt(a.id) > BigInt(b.id) ? 1 : 0);
    if (!String(s.quantidade).trim()) return list;
    const n = Number(s.quantidade);
    if (!Number.isSafeInteger(n) || n < 1) fail("Digite uma quantidade inteira maior que zero, ou deixe em branco para todas.");
    return list.slice(0, n);
  }
  function next(s, tamanho = 80) {
    if (s.lote) fail("Confira o lote anterior antes de preparar outro. Um envio incerto não será repetido.");
    if (!s.origem || !s.destino || s.origem.id === s.destino.id || s.origem.contexto !== s.destino.contexto) fail("Escolha grupos diferentes de origem e destino na mesma conta.");
    const enviados = new Set(s.confirmados);
    return eligible(s).filter((i) => !enviados.has(i.id)).slice(0, Math.max(1, Math.min(80, tamanho)));
  }
  function stage(s, ids) {
    if (s.lote) fail("Há um lote aguardando conferência.");
    const permitidos = new Set(next(s).map((i) => i.id));
    const lista = [...new Set(ids.map(id))];
    if (!lista.length || lista.some((i) => !permitidos.has(i))) fail("Lote divergente do plano de transferência.");
    s.lote = { ids: lista, fase: "preparando", completo: false, selecionadas: 0, criado: Date.now() }; return s.lote;
  }
  function resolve(s, enviado) {
    if (!s.lote) fail("Não há lote para conferir.");
    if (enviado && !s.lote.completo) fail("A seleção deste lote ficou incompleta. Não o marque inteiro como recebido.");
    if (enviado) s.confirmados = [...new Set([...s.confirmados, ...s.lote.ids])];
    s.lote = null;
  }
  function stats(s) {
    const escolhidas = eligible(s), ids = new Set(escolhidas.map((i) => i.id));
    const confirmadas = s.confirmados.filter((i) => ids.has(i)).length;
    return { imagens: s.itens.filter((i) => i.tipo === "imagem").length, videos: s.itens.filter((i) => i.tipo === "video").length, encontradas: s.itens.length, escolhidas: escolhidas.length, confirmadas, pendentes: escolhidas.length - confirmadas };
  }
  globalThis.EstudioTelegramMidias = Object.freeze({ fresh, restore, peer, merge, assertOrigin, eligible, next, stage, resolve, stats });
})();
