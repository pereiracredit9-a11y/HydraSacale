// Bots de Telegram: cadastre o bot, monte o funil (mensagem, mídia, botões, Pix, follow-up, grupo VIP) e acompanhe as vendas.
const TIPOS = {
  mensagem: ["💬", "Mensagem", "Texto simples"],
  midia: ["🖼️", "Foto / vídeo / áudio", "Entrega mídia"],
  botoes: ["🔘", "Botões", "Espera o clique e faz follow-up"],
  espera: ["⏱️", "Espera", "Pausa antes da próxima etapa"],
  pix: ["💸", "Cobrança Pix", "Gera o código e espera o pagamento"],
  vip: ["👑", "Liberar grupo VIP", "Convite de uso único"],
};
const STATUS = { novo: "Novo", rodando: "Em andamento", clique: "Aguardando clique", pix: "Aguardando Pix", espera: "Em espera", fim: "Concluído", bloqueado: "Bloqueou o bot" };
const MODELO = () => [
  { tipo: "mensagem", texto: "Oi {nome}! Seja bem-vindo(a) 👋" },
  { tipo: "midia", texto: "Veja o que você vai encontrar lá dentro:", midia: { tipo: "video", url: "", fileId: "" } },
  { tipo: "botoes", texto: "Quer entrar no grupo VIP?", botoes: [{ texto: "Quero entrar 🔥" }], followups: [{ minutos: 10, texto: "{nome}, ainda dá tempo de garantir sua vaga 👀" }] },
  { tipo: "pix", titulo: "Acesso VIP", centavos: 4990, texto: "Pague o Pix abaixo para liberar seu acesso na hora.", followups: [{ minutos: 15, texto: "Seu Pix ainda está aberto. Falta pouco!" }, { minutos: 120, texto: "Última chance: o Pix expira em breve." }] },
  { tipo: "vip", texto: "Pagamento confirmado ✅\nEntre no grupo por aqui:\n{link}\n\nO link é só seu e expira em 24 horas." },
];
const tg = { carregado: false, carregando: false, erro: null, bots: [], integracaoPix: false, id: null, rascunho: null, sujo: false, aba: "funil", leads: null, ocupado: "" };
const reais = (c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ativo = () => tg.bots.find((b) => b.id === tg.id) || null;
const uid = () => "e" + Math.random().toString(36).slice(2, 10);

export function vTelegram() { return `<div class="tg-pagina"><div id="tgRaiz" class="tg-raiz"><p class="tg-vazio">Carregando os bots…</p></div></div>`; }

export async function montarTelegram(S, api, aviso) {
  if (!tg.carregado && !tg.carregando) {
    tg.carregando = true;
    try { const r = await api("telegram"); tg.bots = r.bots; tg.integracaoPix = r.integracaoPix; tg.carregado = true; tg.erro = null; tg.id = tg.bots.some((b) => b.id === tg.id) ? tg.id : tg.bots[0]?.id || null; copiar(); }
    catch (e) { tg.erro = e.message; }
    tg.carregando = false;
  }
  desenhar(S, api, aviso);
}
function copiar() { const b = ativo(); tg.rascunho = b ? JSON.parse(JSON.stringify({ nome: b.nome, fluxo: b.fluxo })) : null; tg.sujo = false; tg.leads = null; }
const sujar = () => { tg.sujo = true; const el = document.getElementById("tgSalvar"); if (el) { el.disabled = false; el.textContent = "Salvar funil"; } };

function desenhar(S, api, aviso) {
  const raiz = document.getElementById("tgRaiz"); if (!raiz) return;
  if (tg.erro) { raiz.innerHTML = `<div class="tg-cartao tg-novo"><h2>Falta criar as tabelas do bot</h2><p class="tg-ajuda">${esc(tg.erro)}</p><ol class="tg-passos"><li>Abra o <b>Supabase</b> → seu projeto → <b>SQL Editor</b> → <b>New query</b>.</li><li>Cole o conteúdo do arquivo <code>supabase/migracao-010-telegram.sql</code> e clique em <b>Run</b>.</li><li>Volte aqui e clique em <b>Tentar de novo</b>.</li></ol><div><button class="btn sm" data-tg="recarregar">Tentar de novo</button></div></div>`; return ligar(raiz, S, api, aviso); }
  const b = ativo();
  raiz.innerHTML = `
    <div class="tg-topo">
      <select id="tgBot" aria-label="Bot">${tg.bots.map((x) => `<option value="${x.id}" ${x.id === tg.id ? "selected" : ""}>${esc(x.nome)} ${x.username ? "· @" + esc(x.username) : ""}</option>`).join("") || "<option>Nenhum bot ainda</option>"}</select>
      <button class="btn sm" data-tg="novo">+ Novo bot</button>
      ${b ? `<button class="btn sm" data-tg="excluir">Excluir</button>` : ""}
      <span class="tg-espaco"></span>
      ${b ? `<span class="tg-chip ${b.ativo ? "on" : ""}">${b.ativo ? "● Bot ativo" : "○ Bot desligado"}</span>
      <button class="btn" data-tg="testar" ${tg.ocupado ? "disabled" : ""}>Testar no meu Telegram</button>
      <button class="btn ${b.ativo ? "" : "prim"}" data-tg="ligar" ${tg.ocupado ? "disabled" : ""}>${b.ativo ? "Desligar bot" : "Ativar bot"}</button>` : ""}
    </div>
    ${b ? corpo(b) : vazio()}`;
  ligar(raiz, S, api, aviso);
}

const vazio = () => `<div class="tg-cartao tg-novo"><h2>Crie seu bot de vendas no Telegram</h2>
  <ol class="tg-passos"><li>No Telegram, abra o <b>@BotFather</b> e envie <code>/newbot</code>.</li><li>Escolha um nome e um usuário que termine em <code>bot</code>.</li><li>Copie o <b>token</b> que ele enviar e cole abaixo.</li></ol>
  <form id="tgForm" class="tg-linha"><input id="tgToken" type="password" autocomplete="off" placeholder="123456789:ABC-DEF…" required><input id="tgNome" type="text" maxlength="80" placeholder="Nome interno (opcional)"><button class="btn prim" type="submit" ${tg.ocupado ? "disabled" : ""}>${tg.ocupado === "criar" ? "Conectando…" : "Conectar bot"}</button></form>
  <p class="tg-ajuda">O token fica guardado criptografado no servidor e nunca é exibido de novo.</p></div>`;

function corpo(b) {
  const f = tg.rascunho.fluxo, p = b.problemas;
  const passos = [
    [true, "Bot conectado", `@${esc(b.username)}`],
    [b.adminVinculado, "Vincular o seu Telegram", b.adminVinculado ? "Vinculado — dá para testar e enviar mídias" : `Abra o bot e envie <code>/admin ${esc(b.codigoAdmin)}</code>`],
    [b.vipVinculado, "Vincular o grupo VIP", b.vipVinculado ? "Grupo vinculado" : `Adicione o bot como <b>administrador</b> do grupo e envie lá <code>/vincular ${esc(b.codigoAdmin)}</code>`],
    [tg.integracaoPix, "NxGate (Pix) conectada", tg.integracaoPix ? "Pronta para cobrar" : "Conecte em Integrações para cobrar por Pix"],
  ];
  return `
    <div class="tg-grade">
      <aside class="tg-lado">
        <div class="tg-cartao"><h3>Configuração</h3>
          <ul class="tg-check">${passos.map(([ok, t, d]) => `<li class="${ok ? "ok" : ""}"><span>${ok ? "✓" : "○"}</span><div><b>${t}</b><small>${d}</small></div></li>`).join("")}</ul>
          ${b.link ? `<a class="btn sm" href="${esc(b.link)}" target="_blank" rel="noopener noreferrer">Abrir o bot no Telegram</a>` : ""}
          <button class="btn sm" data-tg="codigo">Gerar novo código</button>
        </div>
        <div class="tg-cartao"><h3>Adicionar etapa</h3>
          ${Object.entries(TIPOS).map(([t, [ic, nome, desc]]) => `<button class="tg-add" data-tg="add" data-tipo="${t}"><span>${ic}</span><span><b>${nome}</b><small>${desc}</small></span></button>`).join("")}
          ${f.etapas.length ? "" : `<button class="btn sm prim" data-tg="modelo">Usar funil pronto</button>`}
        </div>
        <div class="tg-cartao"><h3>Follow-up automático</h3><p class="tg-ajuda">Para as mensagens de follow-up e a expiração do VIP saírem na hora certa, chame <code>/api/telegram/cron</code> a cada minuto com o cabeçalho <code>Authorization: Bearer SEU_CRON_SECRET</code> (ex.: cron-job.org). Sem isso, o follow-up só roda 1 vez por dia.</p></div>
      </aside>
      <section class="tg-centro">
        <nav class="tg-abas"><button class="${tg.aba === "funil" ? "sel" : ""}" data-tg="aba" data-a="funil">Funil</button><button class="${tg.aba === "vendas" ? "sel" : ""}" data-tg="aba" data-a="vendas">Contatos e vendas</button></nav>
        ${tg.aba === "funil" ? funil(b, f, p) : vendas()}
      </section>
    </div>`;
}

function funil(b, f, p) {
  return `${p.length ? `<div class="tg-aviso"><b>Antes de ativar:</b><ul>${p.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><small>Salve o funil para atualizar esta lista.</small></div>` : ""}
    <div class="tg-cartao tg-cfg"><label>Nome interno<input data-tg-geral="nome" value="${esc(tg.rascunho.nome)}" maxlength="80"></label>
      <label>Duração do acesso VIP (dias, 0 = vitalício)<input type="number" min="0" max="3650" data-tg-geral="vipDias" value="${f.vipDias}"></label>
      <label class="tg-largo">Mensagem quando o acesso expira<input data-tg-geral="mensagemExpirou" value="${esc(f.mensagemExpirou)}" maxlength="1000"></label></div>
    <div class="tg-etapas">${f.etapas.map((e, i) => etapa(e, i, f.etapas.length)).join("") || '<p class="tg-vazio">Nenhuma etapa. Adicione na coluna da esquerda ou use o funil pronto.</p>'}</div>
    <div class="tg-rodape"><button class="btn prim" id="tgSalvar" data-tg="salvar" ${tg.sujo ? "" : "disabled"}>${tg.sujo ? "Salvar funil" : "Funil salvo"}</button>
    <span class="tg-ajuda">Variáveis nos textos: <code>{nome}</code> primeiro nome · <code>{valor}</code> preço · <code>{link}</code> convite do VIP</span></div>`;
}

function etapa(e, i, total) {
  const [ic, nome] = TIPOS[e.tipo];
  let campos = "";
  const c = (k, rotulo, v, extra = "") => `<label>${rotulo}<input data-tg-campo="${k}" value="${esc(v)}" ${extra}></label>`;
  const area = (k, rotulo, v, ph = "") => `<label class="tg-largo">${rotulo}<textarea rows="3" maxlength="4000" data-tg-campo="${k}" placeholder="${esc(ph)}">${esc(v)}</textarea></label>`;
  if (e.tipo === "mensagem") campos = area("texto", "Texto", e.texto, "Escreva a mensagem…");
  if (e.tipo === "midia") campos = `<label>Tipo<select data-tg-campo="midia.tipo">${[["foto", "Foto"], ["video", "Vídeo"], ["audio", "Áudio"], ["documento", "Arquivo"]].map(([v, n]) => `<option value="${v}" ${e.midia.tipo === v ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <label>Link público (https)<input data-tg-campo="midia.url" value="${esc(e.midia.url)}" placeholder="https://…/video.mp4"></label>
    <label class="tg-envio">${e.midia.fileId ? "✓ Arquivo enviado — trocar" : "Ou envie o arquivo"}<input type="file" data-tg-arquivo="${i}" accept="image/*,video/*,audio/*,.pdf,.zip"></label>
    ${area("texto", "Legenda (opcional)", e.texto)}`;
  if (e.tipo === "botoes") campos = `${area("texto", "Texto acima dos botões", e.texto)}
    <div class="tg-largo tg-botoes"><b>Botões</b> <small>sem link = espera o clique e segue o funil · com link = abre o site</small>${e.botoes.map((x, k) => `<div class="tg-linha"><input data-tg-botao="${k}" data-f="texto" value="${esc(x.texto)}" placeholder="Texto do botão" maxlength="40"><input data-tg-botao="${k}" data-f="url" value="${esc(x.url)}" placeholder="https:// (opcional)"><button class="btn sm" data-tg="rm-botao" data-k="${k}" aria-label="Remover botão">×</button></div>`).join("")}${e.botoes.length < 6 ? `<button class="btn sm" data-tg="add-botao">+ Botão</button>` : ""}</div>${follow(e)}`;
  if (e.tipo === "espera") campos = c("minutos", "Esperar (minutos)", e.minutos, 'type="number" min="1" max="43200"');
  if (e.tipo === "pix") campos = `${c("titulo", "Nome do produto", e.titulo, 'maxlength="80"')}${c("reais", "Valor (R$)", (e.centavos / 100).toFixed(2).replace(".", ","), 'inputmode="decimal"')}${area("texto", "Mensagem antes do Pix", e.texto, "Padrão: instruções para copiar e pagar")}${follow(e, "O Pix é reenviado junto de cada lembrete enquanto não for pago.")}`;
  if (e.tipo === "vip") campos = area("texto", "Mensagem com o convite", e.texto, "Use {link} onde o convite deve aparecer");
  return `<article class="tg-etapa tg-t-${e.tipo}" data-i="${i}"><header><span class="tg-n">${i + 1}</span><span class="tg-ic">${ic}</span><b>${nome}</b><span class="tg-espaco"></span>
    <button class="btn sm" data-tg="sobe" ${i === 0 ? "disabled" : ""} aria-label="Subir">↑</button><button class="btn sm" data-tg="desce" ${i === total - 1 ? "disabled" : ""} aria-label="Descer">↓</button><button class="btn sm" data-tg="rm" aria-label="Remover etapa">Remover</button></header>
    <div class="tg-campos">${campos}</div></article>`;
}

const follow = (e, dica = "") => `<div class="tg-largo tg-follow"><b>Follow-up</b> <small>se a pessoa não agir. ${dica}</small>${(e.followups || []).map((x, k) => `<div class="tg-linha"><input type="number" min="1" max="43200" data-tg-follow="${k}" data-f="minutos" value="${x.minutos}" aria-label="Minutos"><span>min depois →</span><input data-tg-follow="${k}" data-f="texto" value="${esc(x.texto)}" placeholder="Mensagem de lembrete" maxlength="1000"><button class="btn sm" data-tg="rm-follow" data-k="${k}" aria-label="Remover">×</button></div>`).join("")}${(e.followups || []).length < 6 ? `<button class="btn sm" data-tg="add-follow">+ Follow-up</button>` : ""}</div>`;

function vendas() {
  const l = tg.leads;
  if (!l) return '<p class="tg-vazio">Carregando contatos…</p>';
  return `<div class="tg-resumo"><div><b>${l.resumo.leads}</b><small>Contatos</small></div><div><b>${l.resumo.aguardando}</b><small>Aguardando Pix</small></div><div><b>${l.resumo.pagos}</b><small>Vendas</small></div><div><b>${reais(l.resumo.receitaCentavos)}</b><small>Receita</small></div></div>
    <div class="tg-cartao tg-tabela"><table><thead><tr><th>Contato</th><th>Situação</th><th>Etapa</th><th>Último movimento</th></tr></thead><tbody>${l.leads.map((x) => `<tr><td>${esc(x.nome || "—")}${x.username ? ` <small>@${esc(x.username)}</small>` : ""}</td><td><span class="tg-st tg-st-${x.status}">${STATUS[x.status] || x.status}</span>${x.erro ? `<small class="tg-erro"> ${esc(x.erro)}</small>` : ""}</td><td>${x.etapa}</td><td>${new Date(x.atualizadoEm).toLocaleString("pt-BR")}</td></tr>`).join("") || '<tr><td colspan="4">Ninguém falou com o bot ainda.</td></tr>'}</tbody></table></div>`;
}

function ligar(raiz, S, api, aviso) {
  raiz.onclick = (e) => acao(e, S, api, aviso);
  raiz.onchange = (e) => campo(e, S, api, aviso, true);
  raiz.oninput = (e) => campo(e, S, api, aviso, false);
  raiz.onsubmit = (e) => { if (e.target.id === "tgForm") { e.preventDefault(); criar(S, api, aviso); } };
}

async function criar(S, api, aviso) {
  const token = document.getElementById("tgToken").value.trim(), nome = document.getElementById("tgNome").value.trim();
  tg.ocupado = "criar"; desenhar(S, api, aviso);
  try { const r = await api("telegram/bots", { metodo: "POST", corpo: { token, nome } }); tg.bots.push(r.bot); tg.id = r.bot.id; copiar(); aviso("Bot conectado. Agora monte o funil."); }
  catch (e) { aviso(e.message, true); }
  tg.ocupado = ""; desenhar(S, api, aviso);
}

async function atualizar(S, api, aviso, fn, ok) {
  tg.ocupado = "x"; desenhar(S, api, aviso);
  try { await fn(); if (ok) aviso(ok); } catch (e) { aviso(e.message, true); }
  tg.ocupado = ""; desenhar(S, api, aviso);
}
const substituir = (bot) => { const i = tg.bots.findIndex((x) => x.id === bot.id); if (i >= 0) tg.bots[i] = bot; };
async function gravar(api) { const b = ativo(); const r = await api(`telegram/bots/${b.id}`, { metodo: "PUT", corpo: { nome: tg.rascunho.nome, fluxo: tg.rascunho.fluxo } }); substituir(r.bot); tg.rascunho = JSON.parse(JSON.stringify({ nome: r.bot.nome, fluxo: r.bot.fluxo })); tg.sujo = false; }

async function acao(e, S, api, aviso) {
  const el = e.target.closest("[data-tg]"); if (!el) return;
  const a = el.dataset.tg, b = ativo(), f = tg.rascunho?.fluxo, art = el.closest(".tg-etapa"), i = art ? Number(art.dataset.i) : -1;
  if (a === "recarregar") { tg.carregado = false; return montarTelegram(S, api, aviso); }
  if (a === "novo") { tg.id = null; tg.rascunho = null; return desenhar(S, api, aviso); }
  if (a === "aba") { tg.aba = el.dataset.a; desenhar(S, api, aviso); if (tg.aba === "vendas" && !tg.leads) { try { tg.leads = await api(`telegram/bots/${b.id}/leads`); } catch (err) { aviso(err.message, true); } desenhar(S, api, aviso); } return; }
  if (a === "add") { f.etapas.push(novaEtapa(el.dataset.tipo)); sujar(); return desenhar(S, api, aviso); }
  if (a === "modelo") { f.etapas = MODELO().map((x) => ({ id: uid(), ...x })); sujar(); return desenhar(S, api, aviso); }
  if (a === "sobe" && i > 0) { [f.etapas[i - 1], f.etapas[i]] = [f.etapas[i], f.etapas[i - 1]]; sujar(); return desenhar(S, api, aviso); }
  if (a === "desce" && i < f.etapas.length - 1) { [f.etapas[i + 1], f.etapas[i]] = [f.etapas[i], f.etapas[i + 1]]; sujar(); return desenhar(S, api, aviso); }
  if (a === "rm") { f.etapas.splice(i, 1); sujar(); return desenhar(S, api, aviso); }
  if (a === "add-botao") { f.etapas[i].botoes.push({ texto: "Novo botão", url: "" }); sujar(); return desenhar(S, api, aviso); }
  if (a === "rm-botao") { f.etapas[i].botoes.splice(Number(el.dataset.k), 1); sujar(); return desenhar(S, api, aviso); }
  if (a === "add-follow") { (f.etapas[i].followups ||= []).push({ minutos: 30, texto: "" }); sujar(); return desenhar(S, api, aviso); }
  if (a === "rm-follow") { f.etapas[i].followups.splice(Number(el.dataset.k), 1); sujar(); return desenhar(S, api, aviso); }
  if (a === "salvar") return atualizar(S, api, aviso, () => gravar(api), "Funil salvo.");
  if (a === "ligar") return atualizar(S, api, aviso, async () => { if (tg.sujo) await gravar(api); const r = await api(`telegram/bots/${b.id}`, { metodo: "PUT", corpo: { ativo: !b.ativo } }); substituir(r.bot); }, b.ativo ? "Bot desligado." : "Bot ativo! Quem enviar /start já entra no funil.");
  if (a === "testar") return atualizar(S, api, aviso, async () => { if (tg.sujo) await gravar(api); await api(`telegram/bots/${b.id}/testar`, { metodo: "POST", corpo: {} }); }, "Funil enviado para o seu Telegram.");
  if (a === "codigo") { if (!confirm("Gerar um novo código desvincula o seu Telegram deste bot. Continuar?")) return; return atualizar(S, api, aviso, async () => { substituir((await api(`telegram/bots/${b.id}/codigo`, { metodo: "POST", corpo: {} })).bot); }); }
  if (a === "excluir") { if (!confirm(`Excluir o bot “${b.nome}” e todos os contatos dele?`)) return; return atualizar(S, api, aviso, async () => { await api(`telegram/bots/${b.id}`, { metodo: "DELETE" }); tg.bots = tg.bots.filter((x) => x.id !== b.id); tg.id = tg.bots[0]?.id || null; copiar(); }, "Bot excluído."); }
}

function novaEtapa(t) {
  const base = { id: uid(), tipo: t };
  if (t === "mensagem" || t === "vip") return { ...base, texto: t === "vip" ? "Pagamento confirmado ✅\nEntre no grupo por aqui:\n{link}" : "" };
  if (t === "midia") return { ...base, texto: "", midia: { tipo: "foto", url: "", fileId: "" } };
  if (t === "botoes") return { ...base, texto: "", botoes: [{ texto: "Quero!", url: "" }], followups: [] };
  if (t === "espera") return { ...base, minutos: 10 };
  return { ...base, titulo: "Acesso VIP", centavos: 4990, texto: "", followups: [] };
}

function campo(e, S, api, aviso, final) {
  const t = e.target;
  if (t.id === "tgBot" && final) { tg.id = t.value; tg.aba = "funil"; copiar(); return desenhar(S, api, aviso); }
  const f = tg.rascunho?.fluxo; if (!f) return;
  if (t.dataset.tgGeral) { const k = t.dataset.tgGeral; if (k === "nome") tg.rascunho.nome = t.value; else f[k] = k === "vipDias" ? Math.max(0, Math.round(Number(t.value) || 0)) : t.value; return sujar(); }
  const art = t.closest(".tg-etapa"); if (!art) return;
  const et = f.etapas[Number(art.dataset.i)]; if (!et) return;
  if (t.dataset.tgArquivo !== undefined) { if (final && t.files?.[0]) enviarArquivo(t, et, S, api, aviso); return; }
  if (t.dataset.tgBotao !== undefined) { et.botoes[Number(t.dataset.tgBotao)][t.dataset.f] = t.value; return sujar(); }
  if (t.dataset.tgFollow !== undefined) { const x = et.followups[Number(t.dataset.tgFollow)]; x[t.dataset.f] = t.dataset.f === "minutos" ? Math.max(1, Math.round(Number(t.value) || 1)) : t.value; return sujar(); }
  const k = t.dataset.tgCampo; if (!k) return;
  if (k === "midia.tipo") { et.midia.tipo = t.value; et.midia.fileId = ""; } // trocar o tipo invalida o arquivo já enviado
  else if (k === "midia.url") { et.midia.url = t.value; if (t.value) et.midia.fileId = ""; }
  else if (k === "reais") et.centavos = Math.max(100, Math.round((parseFloat(String(t.value).replace(/\./g, "").replace(",", ".")) || 0) * 100));
  else if (k === "minutos") et.minutos = Math.max(1, Math.round(Number(t.value) || 1));
  else et[k] = t.value;
  sujar();
}

async function enviarArquivo(input, et, S, api, aviso) {
  const file = input.files[0], tipo = et.midia.tipo;
  if (file.size > 48 * 1024 * 1024) return aviso("Arquivos grandes: use o campo de link. O envio direto funciona até cerca de 4 MB na versão publicada (48 MB no computador local).", true);
  input.disabled = true;
  try {
    const r = await api(`telegram/bots/${tg.id}/midia?tipo=${tipo}&nome=${encodeURIComponent(file.name)}`, { metodo: "POST", bruto: file, tipo: file.type || "application/octet-stream" });
    et.midia.fileId = r.fileId; et.midia.url = ""; sujar(); aviso("Arquivo enviado ao Telegram.");
  } catch (e) { aviso(e.message, true); }
  desenhar(S, api, aviso);
}
