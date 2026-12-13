// Pilha de fotos das contas de uma campanha: mostra até 4 rostos e o resto em "+N".
// As chaves são "integracao/conta"; contas sem foto caem nas iniciais.
export function pilhaContas(chaves = [], contas = [], esc = (v) => String(v ?? "")) {
  const itens = (chaves || []).map((k) => {
    const c = (contas || []).find((x) => `${x.integracao}/${x.conta}` === k);
    const usuario = String(c?.usuario || c?.nome || String(k).split("/").pop() || "").replace(/^@/, "");
    return { chave: k, usuario, foto: c?.foto || "" };
  });
  if (!itens.length) return "";
  const visiveis = itens.slice(0, 4);
  const resto = itens.length - visiveis.length;
  const titulo = itens.map((i) => "@" + i.usuario).join(", ");
  return (
    `<div class="lb-pilha" title="${esc(titulo)}" aria-label="${esc(titulo)}">` +
    visiveis
      .map((i) =>
        `<span class="lb-pilha-rosto">${
          i.foto
            ? `<img src="${esc(i.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`
            : `<b>${esc((i.usuario || "?").slice(0, 2).toUpperCase())}</b>`
        }</span>`
      )
      .join("") +
    (resto > 0 ? `<span class="lb-pilha-mais" title="${esc(titulo)}">+${resto}</span>` : "") +
    `</div>`
  );
}
