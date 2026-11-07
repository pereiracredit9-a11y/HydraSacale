const svg = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const icons = {
  mic: svg('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>'),
  send: svg('<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>'),
  reply: svg('<path d="m9 5-7 7 7 7M2 12h11a8 8 0 0 1 8 8"/>'),
  smile: svg('<circle cx="12" cy="12" r="9"/><path d="M8 14s1 3 4 3 4-3 4-3M8 9h.01M16 9h.01"/>'),
  back: svg('<path d="m15 5-7 7 7 7"/>'),
  refresh: svg('<path d="M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 13 2M18 18a8 8 0 0 1-13-2"/>'),
  search: svg('<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>'),
};
export function textoComLinks(texto, esc) {
  return String(texto || "").split(/(https?:\/\/[^\s<>]+)/gi).map((p) => /^https?:\/\//i.test(p) ? `<a href="${esc(p)}" target="_blank" rel="noopener noreferrer">${esc(p)}</a>` : esc(p)).join("");
}
const avatar = (p, esc) => p?.foto ? `<img src="${esc(p.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : esc((p?.nome || "?").slice(0, 1).toUpperCase());
const preview = (m) => m?.texto || (m?.anexos?.some((a) => a.tipo === "audio") ? "Mensagem de áudio" : "Anexo");
const hora = (t) => t && Number.isFinite(Date.parse(t)) ? new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
function anexos(m, esc) {
  return (m.anexos || []).map((a) => {
    if (!a.url) return `<span class="dm-conteudo-ausente">Anexo indisponível</span>`;
    const u = esc(a.url);
    if (/audio/.test(a.tipo)) return `<div class="dm-audio-recebido"><span>Mensagem de áudio</span><audio controls preload="none" src="${u}"></audio></div>`;
    if (/video/.test(a.tipo)) return `<video class="dm-anexo" controls playsinline preload="metadata" src="${u}"></video>`;
    if (/image|imagem|sticker/.test(a.tipo)) return `<a href="${u}" target="_blank" rel="noopener noreferrer"><img class="dm-anexo" src="${u}" alt="Imagem da conversa" loading="lazy" referrerpolicy="no-referrer"></a>`;
    return `<a class="dm-anexo-link" href="${u}" target="_blank" rel="noopener noreferrer">${esc(a.titulo || "Abrir anexo")} ↗</a>`;
  }).join("");
}
export function mensagemHtml(m, S, esc) {
  const id = m.platformId || m.id;
  const habilitado = !!id && !id.startsWith("local-");
  const picker = S.dmReacaoPara === id;
  const reacoes = (m.reacoes || []).map((r) => `<button class="dm-reacao ${r.minha ? "minha" : ""}" data-acao="dmReagir" data-mid="${esc(id)}" data-emoji="${esc(r.emoji)}" title="${r.minha ? "Remover sua reação" : "Reagir com " + esc(r.emoji)}" ${S.dmReagindo ? "disabled" : ""}>${esc(r.emoji)}</button>`).join("");
  return `<article class="dm-linha ${m.meu ? "enviada" : "recebida"}" data-mensagem="${esc(m.id)}">
    <div class="dm-balao">${m.citacao ? `<blockquote>${esc(m.citacao)}</blockquote>` : ""}${anexos(m, esc)}${m.texto ? `<p>${textoComLinks(m.texto, esc)}</p>` : m.indisponivel ? '<p class="dm-conteudo-ausente">Conteúdo não disponibilizado pelo Instagram.</p>' : ""}<div class="dm-balao-meta"><time datetime="${esc(m.quando || "")}">${hora(m.quando)}</time>${m.meu && ["sent", "delivered", "read"].includes(m.statusEntrega) ? `<span class="dm-entrega">${{ sent: "Enviado", delivered: "Entregue", read: "Visualizado" }[m.statusEntrega]}</span>` : ""}</div></div>
    <div class="dm-msg-rodape">${reacoes}
      <div class="dm-msg-acoes"><button data-acao="dmResponderMensagem" data-mid="${esc(id)}" title="Responder a esta mensagem" aria-label="Responder a esta mensagem" ${!habilitado ? "disabled" : ""}>${icons.reply}</button><button data-acao="dmReacoes" data-mid="${esc(id)}" title="Reagir à mensagem" aria-label="Reagir à mensagem" ${!habilitado ? "disabled" : ""}>${icons.smile}</button></div>
    </div>${picker ? `<div class="dm-picker" role="group" aria-label="Escolher reação">${["❤️", "👍", "😂", "😮", "😢", "🔥"].map((e) => `<button data-acao="dmReagir" data-mid="${esc(id)}" data-emoji="${e}" ${S.dmReagindo ? "disabled" : ""}>${e}</button>`).join("")}</div>` : ""}
  </article>`;
}
export function vCaixaDm(S, esc, conta) {
  const d = S.dms, sel = S.dmSel, conv = S.dmConv;
  if (!d || d.carregando) return '<div class="dm-estado vazio">Carregando conversas…</div>';
  if (d.erro) return `<div class="dm-estado vazio"><h3>Não foi possível carregar as conversas</h3><p>${esc(d.erro)}</p><button class="btn" data-acao="dmAtualizar">Tentar novamente</button></div>`;
  const busca = (S.dmBusca || "").toLocaleLowerCase("pt-BR");
  const conversas = (d.conversas || []).filter((c) => `${c.participante?.nome} ${c.participante?.usuario} ${c.ultima}`.toLocaleLowerCase("pt-BR").includes(busca));
  const lista = conversas.map((c) => `<button class="dm-conversa ${c.naoLida && !c.ultimaMinha ? "nao-lida" : ""}" data-acao="dmAbrir" data-c="${esc(c.id)}" data-a="${esc(c.accountId || conta?.id || "")}" data-r="${esc(c.rede)}" aria-current="${sel?.conversaId === c.id && sel?.accountId === (c.accountId || conta?.id)}">
    <span class="dm-avatar">${avatar(c.participante, esc)}</span><span class="dm-resumo"><span class="dm-nome">${esc(c.participante?.nome || c.participante?.usuario || "Pessoa")}</span><span class="dm-previa">${c.ultimaMinha ? "Você: " : ""}${esc(String(c.ultima || "Toque para abrir a conversa").replace(/^\[Attachment\]$/i, "Anexo"))}</span></span>${c.naoLida && !c.ultimaMinha ? '<span class="dm-nao-lida" aria-label="Não lida"></span>' : ""}
  </button>`).join("");
  const p = sel?.conversa?.participante;
  const bloqueado = !!S.dmEnviando || !conv || !!conv.erroTela;
  const audio = S.dmAudio;
  const rapidas = S.dmRapidasAbertas ? `<div class="dm-respostas-rapidas">${(S.rapidas || []).map((r) => `<button class="dm-rapida" data-acao="dmUsarRapida" data-t="${esc(r.texto)}">${esc(r.titulo)}</button>`).join("")}<button class="dm-rapida" data-acao="dmSalvarRapida">+ Salvar resposta atual</button></div>` : "";
  const lado = !sel ? `<section class="dm-chat dm-chat-vazio"><div>${icons.send}<h2>Suas mensagens</h2><p>Selecione uma conversa para ler e responder.</p></div></section>` : `<section class="dm-chat">
    <header class="dm-chat-cab"><button class="dm-icone dm-voltar" data-acao="dmFechar" aria-label="Voltar às conversas">${icons.back}</button><span class="dm-avatar">${avatar(p, esc)}</span><div><b>${esc(p?.nome || "Conversa")}</b>${p?.usuario ? `<span>@${esc(p.usuario)}</span>` : ""}</div>${sel.conversa?.url ? `<a class="dm-abrir-instagram" href="${esc(sel.conversa.url)}" target="_blank" rel="noopener noreferrer">Abrir no Instagram ↗</a>` : ""}</header>
    <div class="dm-fluxo" role="log" aria-label="Histórico de mensagens" aria-live="polite">${conv?.cursor ? '<div class="dm-mais-wrap"><button class="dm-mais" data-acao="dmMaisMensagens">Carregar mensagens anteriores</button></div>' : ""}
      ${conv?.erroTela ? `<div class="vazio">${esc(conv.erroTela)}</div>` : !conv ? '<div class="vazio">Carregando mensagens…</div>' : (conv.mensagens || []).map((m) => mensagemHtml(m, S, esc)).join("") || '<div class="vazio">Nenhuma mensagem disponível.</div>'}
    </div>
    <footer class="dm-compositor">${S.dmResposta ? `<div class="dm-resposta-alvo"><div><b>Respondendo a ${esc(S.dmResposta.autor)}</b><span>${esc(S.dmResposta.texto)}</span><small>A citação será incluída no texto da resposta.</small></div><button class="dm-icone" data-acao="dmCancelarResposta" aria-label="Cancelar resposta">×</button></div>` : ""}${rapidas}
      ${audio ? `<div class="dm-audio-previa">${audio.gravando ? `<span class="dm-gravando">● Gravando <b id="dmAudioTempo">${esc(audio.tempo || "00:00")}</b></span><button class="btn sm" data-acao="dmPararAudio">Parar gravação</button>` : audio.preparando ? '<span>Aguardando acesso ao microfone…</span>' : `<audio controls src="${esc(audio.url)}"></audio><button class="dm-icone" data-acao="dmDescartarAudio" aria-label="Descartar áudio" ${S.dmEnviando ? "disabled" : ""}>×</button>`}</div>` : ""}
      <div class="dm-barra"><textarea id="dmTexto" rows="1" placeholder="Mensagem…" aria-label="Escrever mensagem" maxlength="1000" ${bloqueado ? "disabled" : ""}>${esc(S.dmTexto || "")}</textarea><button class="dm-icone" data-acao="dmMostrarRapidas" title="Respostas rápidas" aria-label="Respostas rápidas" aria-expanded="${!!S.dmRapidasAbertas}">ϟ</button><button class="dm-icone" data-acao="dmGravarAudio" title="Gravar áudio" aria-label="Gravar áudio" ${bloqueado || audio ? "disabled" : ""}>${icons.mic}</button><button class="dm-enviar" data-acao="dmEnviar" aria-label="Enviar mensagem" ${bloqueado || audio?.gravando || audio?.preparando ? "disabled" : ""}>${S.dmEnviando ? "Enviando…" : icons.send}</button></div>
    </footer></section>`;
  return `<div class="dm-shell ${sel ? "dm-aberta" : ""}"><aside class="dm-sidebar"><div class="dm-sidebar-cab"><div><h1>Mensagens</h1><span>@${esc(conta?.usuario || "Instagram")}</span></div><button class="dm-icone" data-acao="dmAtualizar" title="Atualizar conversas" aria-label="Atualizar conversas">${icons.refresh}</button></div><label class="dm-busca">${icons.search}<input id="dmBusca" type="search" placeholder="Pesquisar conversas" aria-label="Pesquisar conversas" value="${esc(S.dmBusca || "")}"></label>${d.avisos?.length ? `<details class="dm-avisos"><summary>Avisos da conta</summary>${d.avisos.map((x) => `<p>${esc(x)}</p>`).join("")}</details>` : ""}<div class="dm-conversas">${lista || '<p class="dm-lista-vazia">Nenhuma conversa encontrada.</p>'}${d.cursor ? '<button class="dm-mais" data-acao="dmMaisConversas">Carregar mais conversas</button>' : ""}</div></aside>${lado}</div>`;
}
