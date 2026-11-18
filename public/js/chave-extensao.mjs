// Chave pessoal da extensão (Companion): cada conta tem a sua; o administrador gerencia as de todos.
const IC = {
  olho: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  copiar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  chave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3M14 9l2 2"/></svg>',
};
const quando = (v) => { try { return v ? new Date(v).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"; } catch { return "—"; } };

export function vChaveExtensao(S, esc) {
  const l = S.licExt;
  if (l === undefined || l?.carregando) return `<section class="lic-chave" aria-busy="true"><span class="rotulo">SUA CHAVE DA EXTENSÃO</span><p>Carregando…</p></section>`;
  if (l?.erro) return `<section class="lic-chave"><span class="rotulo">SUA CHAVE DA EXTENSÃO</span><p role="alert">${esc(l.erro)}</p><button class="btn sm" data-acao="chaveExtCarregar">Tentar de novo</button></section>`;
  const mostrada = l.ver ? l.chave : l.chave.replace(/^(SEU)-(.{4})-(.{4})-(.{4})-(.{4})$/, "$1-••••-••••-••••-$5");
  const disp = l.dispositivos || [];
  const admin = l.admin ? `<details class="lic-admin"${l.adminAberto ? " open" : ""}><summary data-acao="chaveExtAdminAbrir">Administração das chaves</summary>${!l.painel ? '<p class="lic-vazio">Carregando…</p>' : l.painel.length ? `<ul>${l.painel.map((c) => `<li class="${c.revogada ? "off" : ""}"><div><b>${esc(c.email || "sem e-mail")}</b><small>${esc(c.chave)} · ${c.dispositivos.length}/${c.max} computador(es)${c.revogada ? " · DESATIVADA" : ""}</small>${c.dispositivos.length ? `<small>${c.dispositivos.map((d) => esc(d.nome) + " (" + quando(d.ultimoUso) + ")").join(" · ")}</small>` : ""}</div><div class="lic-ops"><button class="btn sm" data-acao="chaveExtAdmin" data-op="${c.revogada ? "reativar" : "revogar"}" data-id="${esc(c.id)}">${c.revogada ? "Reativar" : "Desativar"}</button><button class="btn sm" data-acao="chaveExtAdmin" data-op="redefinir" data-id="${esc(c.id)}">Liberar computadores</button><input type="number" min="1" max="20" value="${c.max}" id="licLim-${esc(c.id)}" aria-label="Limite de computadores"><button class="btn sm" data-acao="chaveExtAdmin" data-op="limite" data-id="${esc(c.id)}">Salvar limite</button></div></li>`).join("")}</ul>` : '<p class="lic-vazio">Nenhuma chave criada ainda.</p>'}</details>` : "";
  return `<section class="lic-chave" aria-label="Chave da extensão"><div class="lic-topo"><span class="lic-selo">${IC.chave}</span><div><span class="rotulo">SUA CHAVE DA EXTENSÃO</span><p>Cole esta chave no Companion (ícone da extensão no Chrome) para ativá-lo. Ela é pessoal e intransferível.</p></div></div><div class="lic-linha"><code>${esc(mostrada)}</code><button class="btn sm" data-acao="chaveExtVer" aria-label="${l.ver ? "Ocultar" : "Mostrar"} a chave">${IC.olho}</button><button class="btn sm prim" data-acao="chaveExtCopiar">${IC.copiar}Copiar chave</button></div><div class="lic-rodape"><small>Ativa em até ${l.max} computador(es) · ${disp.length} em uso${disp.length ? ": " + disp.map((d) => esc(d.nome) + " (visto " + quando(d.ultimoUso) + ")").join(" · ") : ""}</small><button class="btn sm" data-acao="chaveExtNova" title="Gera outra chave e desativa a atual em todos os computadores">Gerar nova chave</button></div>${l.msg ? `<p class="lic-msg" role="status">${esc(l.msg)}</p>` : ""}${admin}</section>`;
}

export async function carregarChaveExt(S, api, render) {
  S.licExt = { carregando: true }; render();
  try { S.licExt = { ...(await api("extensao-licenca")), ver: false }; } catch (e) { S.licExt = { erro: e.message }; }
  render();
}

// Devolve true quando a ação é desta chave.
export async function acaoChaveExt(a, el, S, api, render, aviso) {
  if (!a.startsWith("chaveExt")) return false;
  const l = S.licExt; if (a === "chaveExtCarregar") { await carregarChaveExt(S, api, render); return true; }
  if (!l || l.carregando || l.erro) return true;
  if (a === "chaveExtVer") { l.ver = !l.ver; render(); return true; }
  if (a === "chaveExtCopiar") {
    try { await navigator.clipboard.writeText(l.chave); l.msg = "Chave copiada. Cole no Companion e marque “Manter logado neste computador”."; } catch { l.ver = true; l.msg = "Não consegui copiar sozinho. A chave está visível: copie na mão."; }
    render(); return true;
  }
  if (a === "chaveExtNova") {
    if (!l.confirmaNova) { l.confirmaNova = true; l.msg = "Isso desativa a chave atual em todos os computadores. Clique em Gerar nova chave de novo para confirmar."; render(); return true; }
    l.confirmaNova = false;
    try { S.licExt = { ...(await api("extensao-licenca/regenerar", { metodo: "POST", corpo: {} })), ver: true, msg: "Nova chave gerada. A anterior parou de funcionar." }; } catch (e) { l.msg = e.message; }
    render(); return true;
  }
  if (a === "chaveExtAdminAbrir") {
    l.adminAberto = !l.adminAberto;
    if (l.adminAberto && !l.painel) { try { l.painel = (await api("extensao-licenca/admin")).chaves; } catch (e) { l.painel = []; aviso(e.message, true); } }
    render(); return true;
  }
  if (a === "chaveExtAdmin") {
    const id = el.dataset.id, op = el.dataset.op, valor = op === "limite" ? document.getElementById("licLim-" + id)?.value : undefined;
    try { await api("extensao-licenca/admin", { metodo: "POST", corpo: { id, acao: op === "limite" ? "limite" : op, valor } }); l.painel = (await api("extensao-licenca/admin")).chaves; aviso("Pronto."); } catch (e) { aviso(e.message, true); }
    render(); return true;
  }
  return true;
}
