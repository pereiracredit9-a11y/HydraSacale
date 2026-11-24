// Remarketing da Hydra Priv: contatos que deram WhatsApp/Telegram e consentimento na própria página.
// O envio é manual, um a um, pelo seu WhatsApp/Telegram. Nada é enviado automaticamente.
export const SEGMENTOS = [
  ["pix_abandonado", "Pix gerado, não pagou", "Geraram o código e não finalizaram"],
  ["plano_sem_pix", "Viram os planos", "Abriram um plano mas não geraram Pix"],
  ["so_lead", "Só entraram na lista", "Deixaram o contato e pararam por aí"],
  ["cliente", "Clientes", "Já pagaram: bom para novidades e upsell"],
  ["todos", "Todos", "Todos os contatos com consentimento"],
];
export const MODELOS = {
  pix_abandonado: "Oi {nome}! Vi que você gerou o Pix do {plano} e ainda não finalizou. Ficou alguma dúvida? Se preferir, é só concluir por aqui: {link}",
  plano_sem_pix: "Oi {nome}! Vi que você olhou os planos. Posso te ajudar a escolher o melhor pra você? Aqui está de novo: {link}",
  so_lead: "Oi {nome}! Obrigado por entrar na lista. Tenho uma novidade pra você: {link}",
  cliente: "Oi {nome}! Obrigado pela confiança. Tenho um conteúdo novo que você vai gostar: {link}",
  todos: "Oi {nome}! Tenho uma novidade pra você: {link}",
};
const num = (n) => Number(n || 0).toLocaleString("pt-BR");
const brl = (c) => (Number(c || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const quando = (s) => (s ? new Date(s).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
export const mensagemPara = (modelo, c, origem) => String(modelo || "").replaceAll("{nome}", String(c.nome || "").split(/\s+/)[0] || "").replaceAll("{plano}", c.plano || "plano").replaceAll("{link}", c.slug ? origem.replace(/\/$/, "") + "/bio/" + c.slug : "").replace(/\s+/g, " ").trim();
export function linkContato(c, texto) {
  if (c.canal === "telegram") return "https://t.me/" + encodeURIComponent(String(c.contato).replace(/^@/, ""));
  const d = String(c.contato).replace(/\D/g, "");
  return "https://wa.me/" + (d.length <= 11 ? "55" : "") + d + "?text=" + encodeURIComponent(texto);
}
const seguroCsv = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replaceAll('"', '""') + '"'; };
export function csvRemarketing(contatos) {
  const nome = Object.fromEntries(SEGMENTOS.map(([k, n]) => [k, n]));
  return "\ufeff" + [["Nome", "Canal", "Contato", "Segmento", "Plano", "Entrada"].map(seguroCsv).join(";"), ...contatos.map((c) => [c.nome, c.canal, c.contato, nome[c.segmento] || c.segmento, c.plano, c.criado_em].map(seguroCsv).join(";"))].join("\r\n");
}
export function contatosDoSegmento(d, seg) { return (d?.contatos || []).filter((c) => seg === "todos" || c.segmento === seg); }
export function vRemarketing(S, esc) {
  const d = S.remarketing;
  if (!d || d.carregando) return `<div class="pv-wrap"><section class="cartao secao"><h1>Remarketing</h1><p>Carregando seus contatos…</p></section></div>`;
  if (d.erro) return `<div class="pv-wrap"><section class="cartao secao"><h1>Remarketing</h1><p role="alert">${esc(d.erro)}</p><button class="btn" data-acao="rmAtualizar">Tentar novamente</button></section></div>`;
  const seg = S.rmSeg || "pix_abandonado", lista = contatosDoSegmento(d, seg), feitos = S.rmFeitos || {}, origem = location.origin;
  const modelo = (S.rmModelos || {})[seg] ?? MODELOS[seg];
  return `<div class="pv-wrap rm-wrap">
  <header class="pv-cab"><div><span class="rotulo">HYDRA PRIV / REMARKETING</span><h1>Volte a falar com quem quase comprou.</h1><p>Contatos de WhatsApp e Telegram que a pessoa deixou na sua página, já com o consentimento dela.</p></div><div class="pv-acoes"><button class="btn" data-acao="rmAtualizar">↻ Atualizar</button><button class="btn" data-acao="rmExportar" ${lista.length ? "" : "disabled"}>Exportar CSV ↗</button></div></header>
  ${d.captura.paginasComCaptura ? "" : `<section class="cartao secao rm-aviso"><div><b>Ative a captura de contatos</b><p>Na Hydra Priv, abra <b>Ajustes → Presente e captura de contatos</b>, marque “Capturar WhatsApp / Telegram” e escolha “Só entrar na lista de avisos e ofertas”. Depois publique a página.</p></div><a class="btn prim" href="#bio-priv">Abrir a Hydra Priv</a></section>`}
  <nav class="rm-segs" aria-label="Segmentos">${SEGMENTOS.map(([k, nome, nota]) => `<button type="button" class="${seg === k ? "sel" : ""}" data-acao="rmSegmento" data-seg="${k}" aria-pressed="${seg === k}"><b>${num(d.contagem[k])}</b><span>${nome}</span><small>${nota}</small></button>`).join("")}</nav>
  <section class="cartao secao pv-cartao"><div class="pv-titulo"><div><span class="rotulo">MENSAGEM</span><h2>O que enviar para este grupo</h2></div></div><textarea id="rmModelo" rows="3" maxlength="600" aria-label="Modelo da mensagem" data-seg="${seg}">${esc(modelo)}</textarea><p class="ajuda">Use <code>{nome}</code>, <code>{plano}</code> e <code>{link}</code>. O texto é salvo neste navegador. Cada contato abre no seu WhatsApp ou Telegram para você conferir e enviar. Não há envio automático.</p></section>
  <section class="cartao secao pv-cartao"><div class="pv-titulo"><div><span class="rotulo">CONTATOS</span><h2>${lista.length ? num(lista.length) + " para falar agora" : "Ninguém neste grupo ainda"}</h2></div></div>
  ${lista.length ? `<ul class="rm-lista">${lista.map((c) => { const msg = mensagemPara(modelo, c, origem), feito = !!feitos[c.visitante]; return `<li class="${feito ? "feito" : ""}"><div class="rm-quem"><b>${esc(c.nome)}</b><small>${c.canal === "telegram" ? "Telegram" : "WhatsApp"} · ${esc(c.contato)}</small></div><div class="rm-info"><span>${c.plano ? esc(c.plano) + (c.valorCentavos ? " · " + brl(c.valorCentavos) : "") : esc(c.pagina)}</span><small>${esc(quando(c.ultimoEvento || c.criado_em))}</small></div><div class="rm-acoes"><a class="btn sm prim" href="${esc(linkContato(c, msg))}" target="_blank" rel="noopener noreferrer" data-acao="rmAbriu" data-visitante="${esc(c.visitante)}" ${c.canal === "telegram" ? `data-copiar="${esc(msg)}"` : ""}>${c.canal === "telegram" ? "Abrir Telegram" : "Chamar no WhatsApp"}</a><button class="btn sm" data-acao="rmCopiar" data-msg="${esc(msg)}">Copiar texto</button><button class="btn sm" data-acao="rmFeito" data-visitante="${esc(c.visitante)}" aria-pressed="${feito}">${feito ? "Contatado ✓" : "Marcar contatado"}</button></div></li>`; }).join("")}</ul>` : `<p class="ajuda">Quando alguém deixar o contato na sua página e se encaixar neste grupo, aparece aqui.</p>`}
  </section>
  <p class="ajuda pv-priv">Só entram contatos que a pessoa informou e autorizou. Envie com moderação e pare de falar com quem pedir. Mensagens em massa podem bloquear seu número.</p>
  </div>`;
}
