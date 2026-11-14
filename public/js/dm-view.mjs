const svg = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const icons = {
  mic: svg('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>'),
  send: svg('<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>'),
  reply: svg('<path d="m9 5-7 7 7 7M2 12h11a8 8 0 0 1 8 8"/>'),
  smile: svg('<circle cx="12" cy="12" r="9"/><path d="M8 14s1 3 4 3 4-3 4-3M8 9h.01M16 9h.01"/>'),
  back: svg('<path d="m15 5-7 7 7 7"/>'),
  refresh: svg('<path d="M20 7v5h-5M4 17v-5h5M6 6a8 8 0 0 1 13 2M18 18a8 8 0 0 1-13-2"/>'),
  search: svg('<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>'),
  clip: svg('<path d="M21.4 11.6 12 21a6 6 0 0 1-8.5-8.5l9-9a4 4 0 0 1 5.7 5.7l-9 9a2 2 0 0 1-2.8-2.8l8.3-8.3"/>'),
  check: svg('<path d="m5 13 4 4L19 7"/>'),
  check2: svg('<path d="m2 13 4 4 8-8M12 13l4 4 6-7"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
};
import { urlEmbedInstagram } from './instagram-embed.mjs';
export function textoComLinks(texto, esc) {
  return String(texto || "").split(/(https?:\/\/[^\s<>]+)/gi).map((p) => /^https?:\/\//i.test(p) ? `<a href="${esc(p)}" target="_blank" rel="noopener noreferrer">${esc(p)}</a>` : esc(p)).join("");
}
const avatar = (p, esc) => p?.foto ? `<img src="${esc(p.foto)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : esc((p?.nome || "?").slice(0, 1).toUpperCase());
const preview = (m) => m?.texto || (m?.anexos?.some((a) => a.tipo === "audio") ? "Mensagem de áudio" : "Anexo");
const hora = (t) => t && Number.isFinite(Date.parse(t)) ? new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
const SEGUE = { true: ["segue", "Segue você"], false: ["nao-segue", "Não segue"] };
function seloSeguidor(seguindoVoce, esc) {
  if (seguindoVoce !== true && seguindoVoce !== false) return "";
  const [classe, texto] = SEGUE[seguindoVoce];
  return `<span class="dm-selo ${classe}" title="${esc(texto)}">${seguindoVoce ? "✓ " : ""}${esc(texto)}</span>`;
}
export function urlConversaInstagram(S) {
  try {
    const u = new URL(S.dmSel?.conversa?.url);
    if (u.protocol === "https:" && /(^|\.)instagram\.com$/.test(u.hostname)) return u.href;
  } catch {}
  return "https://www.instagram.com/direct/inbox/";
}
function anexos(m, esc) {
  return (m.anexos || []).map((a,indice) => {
    const acao=`data-acao="dmAbrirAnexo" data-mid="${esc(m.platformId||m.id)}" data-indice="${indice}"`;
    if(a.tipo==="share") {
      const video = a.midiaUrl && a.tipoMidia === 'video';
      const permalink = a.link || a.url;
      const embed = a.tipoMidia === 'video' && urlEmbedInstagram(permalink);
      const quadro = embed ? `<div class="dm-reel-embed" ${video?'hidden':''}><iframe ${video?'data-src':'src'}="${esc(embed)}" data-permalink="${esc(permalink)}" title="Reel compartilhado no Instagram" loading="lazy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>` : '';
      return `<div class="dm-compartilhado-card">${video ? `<div class="dm-previa-media"><video class="dm-previa-video" controls playsinline preload="metadata" ${a.capa?`poster="${esc(a.capa)}"`:''} src="${esc(a.midiaUrl)}"></video><span class="dm-previa-falha">Prévia indisponível. A mídia pode ter expirado.</span></div>` : ''}${quadro}<button type="button" class="dm-compartilhado" ${acao}>${!video && (a.capa || a.midiaUrl)?`<img class="dm-previa-imagem" src="${esc(a.capa || a.midiaUrl)}" alt="Prévia da publicação compartilhada" loading="lazy" referrerpolicy="no-referrer">`:!video?`<span class="dm-compartilhado-icone">${icons.clip}</span>`:''}<span><b>${esc(a.titulo||"Publicação compartilhada")}</b><small>Ver mídia no Estúdio</small></span></button></div>`;
    }
    if(!a.url)return '<span class="dm-conteudo-ausente">Anexo indisponível</span>';
    const u=esc(a.url);
    if(/audio/.test(a.tipo))return `<div class="dm-audio-recebido"><span>Mensagem de áudio</span><audio controls preload="none" playsinline src="${u}"></audio></div>`;
    if(/video/.test(a.tipo))return `<div class="dm-anexo-video"><video class="dm-anexo dm-video" controls playsinline webkit-playsinline preload="metadata" src="${u}" ${a.capa?`poster="${esc(a.capa)}"`:""}></video><span class="dm-video-falha">Vídeo indisponível no momento. Atualize a conversa para tentar novamente.</span></div>`;
    if(/image|imagem|sticker/.test(a.tipo))return `<button type="button" class="dm-imagem-abrir" ${acao} aria-label="Ampliar imagem"><img class="dm-anexo" src="${u}" alt="Imagem da conversa" loading="lazy" referrerpolicy="no-referrer"></button>`;
    return `<span class="dm-conteudo-ausente">${esc(a.titulo||"Arquivo sem prévia disponível")}</span>`;
  }).join("");
}
function selosContexto(m, esc) {
  const itens = [];
  if (m.respostaStory) itens.push(`<span class="dm-selo story" title="Esta mensagem respondeu a um story seu">${icons.reply} Respondeu seu story</span>`);
  if (m.reacaoStory) itens.push(`<span class="dm-selo story" title="Reagiu a um story seu">🔥 Reagiu ao seu story</span>`);
  if (m.mencaoStory) itens.push(`<span class="dm-selo story" title="Marcou você em um story">✨ Marcou você no story</span>`);
  const previa = (m.respostaStory || m.reacaoStory || m.mencaoStory) ? m.storyMidia
    ? `<div class="dm-story-media dm-previa-media">${m.storyTipo === 'video' ? `<video class="dm-previa-video" controls playsinline preload="metadata" ${m.storyCapa?`poster="${esc(m.storyCapa)}"`:''} src="${esc(m.storyMidia)}"></video>` : `<img class="dm-previa-imagem" src="${esc(m.storyMidia)}" alt="Prévia do Story respondido" loading="lazy" referrerpolicy="no-referrer">`}<span class="dm-previa-falha">Story indisponível ou expirado.</span></div>`
    : '<span class="dm-story-ausente">Prévia do Story indisponível ou expirada.</span>' : '';
  return itens.length ? `<div class="dm-msg-topo">${itens.join("")}${previa}</div>` : "";
}
function entrega(m) {
  if (m.pendente) return m.erroEnvio ? `<span class="dm-entrega falhou" title="Não enviado">${icons.clock} Não enviado</span>` : m.naFila ? `<span class="dm-entrega enviando" title="Aguardando na fila">${icons.clock} Na fila</span>` : `<span class="dm-entrega enviando" title="Enviando">${icons.clock} Enviando</span>`;
  if (!m.meu) return "";
  const rotulo = { sent: "Enviado", delivered: "Entregue", read: "Visualizado" }[m.statusEntrega];
  if (!rotulo) return "";
  return `<span class="dm-entrega ${m.statusEntrega}" title="${rotulo}" aria-label="${rotulo}">${m.statusEntrega === "sent" ? icons.check : icons.check2}</span>`;
}
export function mensagemHtml(m, S, esc, extra = {}) {
  const id = m.platformId || m.id;
  const habilitado = !!id && !id.startsWith("local-") && !m.pendente;
  const picker = S.dmReacaoPara === id;
  const reacoes = (m.reacoes || []).map((r) => `<button class="dm-reacao ${r.minha ? "minha" : ""}" data-acao="dmReagir" data-mid="${esc(id)}" data-emoji="${esc(r.emoji)}" title="${r.minha ? "Remover sua reação" : "Reagir com " + esc(r.emoji)}" ${S.dmReagindo ? "disabled" : ""}>${esc(r.emoji)}</button>`).join("");
  const classes = ["dm-linha", m.meu ? "enviada" : "recebida", extra.continuacao ? "continuacao" : "", extra.grupo ? "grupo-novo" : "", m.pendente ? "pendente" : "", m.erroEnvio ? "com-erro" : ""].filter(Boolean).join(" ");
  const erro = m.erroEnvio ? `<div class="dm-erro-envio"><span>${esc(m.erroEnvio)}</span><button class="dm-erro-acao" data-acao="dmReenviarPendente" data-chave="${esc(m.id)}">Tentar de novo</button><button class="dm-erro-acao" data-acao="dmDescartarPendente" data-chave="${esc(m.id)}">Descartar</button></div>` : "";
  const conversaUrl = urlConversaInstagram(S);
  const resposta = `<button type="button" class="dm-responder" data-acao="dmResponderMensagem" data-mid="${esc(id)}" title="Responder nesta conversa" ${!habilitado ? "disabled" : ""}>${icons.reply}<span>Responder</span></button>`;
  const rodape = m.pendente ? erro : `<div class="dm-msg-rodape">
      <div class="dm-msg-acoes">${resposta}<button data-acao="dmReacoes" data-mid="${esc(id)}" title="Reagir à mensagem" aria-label="Reagir à mensagem" ${!habilitado ? "disabled" : ""}>${icons.smile}</button></div>
    </div>`;
  return `<article class="${classes}" data-mensagem="${esc(m.id)}">
    ${selosContexto(m, esc)}
    <div class="dm-balao-grupo"><div class="dm-balao">${m.citacao ? `<blockquote>${esc(m.citacao)}</blockquote>` : ""}${anexos(m, esc, conversaUrl)}${m.texto ? `<p>${textoComLinks(m.texto, esc)}</p>` : m.indisponivel ? '<p class="dm-conteudo-ausente">Conteúdo não disponibilizado pelo Instagram.</p>' : ""}<div class="dm-balao-meta"><time datetime="${esc(m.quando || "")}">${hora(m.quando)}</time>${entrega(m)}</div></div>${reacoes ? `<div class="dm-reacoes" aria-label="Reações à mensagem">${reacoes}</div>` : ''}</div>
    ${rodape}${picker ? `<div class="dm-picker" role="group" aria-label="Escolher reação">${["❤️", "👍", "😂", "😮", "😢", "🔥"].map((e) => `<button data-acao="dmReagir" data-mid="${esc(id)}" data-emoji="${e}" ${S.dmReagindo ? "disabled" : ""}>${e}</button>`).join("")}</div>` : ""}
  </article>`;
}
const tamanho = (b) => !b ? "" : b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
function midiaPrevia(S, esc) {
  if (!S.dmMidia) return "";
  const m = S.dmMidia, url = esc(m.urlLocal || m.url || "");
  const visual = m.tipo === "video" ? `<video src="${url}" muted playsinline preload="metadata"></video>` : `<img src="${url}" alt="Mídia escolhida">`;
  return `<div class="dm-midia-previa">
    <span class="dm-midia-thumb">${visual}</span>
    <span class="dm-midia-info"><b>${esc(m.nome || (m.tipo === "video" ? "Vídeo" : "Foto"))}</b><span>${m.tipo === "video" ? "Vídeo" : "Foto"}${m.bytes ? ` · ${tamanho(m.bytes)}` : ""} · entra na próxima mensagem</span></span>
    <button class="btn sm" data-acao="dmSalvarMidiaGatilho" title="Guardar esta mídia para enviar quando alguém digitar um atalho">Salvar com gatilho</button>
    <button class="dm-icone" data-acao="dmRemoverMidia" aria-label="Remover mídia">×</button>
  </div>`;
}
function rapidas(S, esc) {
  const lista = (S.rapidas || []).map((r) => {
    const midia = r.midia?.url ? (r.midia.tipo === "video" ? `<video src="${esc(r.midia.url)}" muted playsinline preload="metadata"></video>` : `<img src="${esc(r.midia.url)}" alt="" loading="lazy">`) : `<span class="dm-rapida-letra">${esc((r.titulo || "?").slice(0, 1).toUpperCase())}</span>`;
    return `<button class="dm-rapida ${r.midia ? "com-midia" : ""}" data-acao="dmUsarRapida" data-r="${esc(r.id)}" data-t="${esc(r.texto)}" title="${esc(r.texto || r.titulo || "")}">
      <span class="dm-rapida-thumb">${midia}</span><span class="dm-rapida-texto"><b>${esc(r.titulo || "Sem nome")}</b>${r.texto ? `<span>${esc(r.texto)}</span>` : ""}${r.gatilho ? `<i>digite ${esc(r.gatilho)}</i>` : ""}</span>
    </button>`;
  }).join("");
  return `<div class="dm-respostas-rapidas"><div class="dm-rapidas-cab"><b>Respostas e mídias salvas</b><span>Digite o atalho e envie para mandar a mídia</span></div>${lista}<button class="dm-rapida nova" data-acao="dmSalvarRapida">+ Salvar resposta atual</button></div>`;
}
export function vCaixaDm(S, esc, conta) {
  const d = S.dms, sel = S.dmSel, conv = S.dmConv;
  if (!d || d.carregando) return '<div class="dm-estado vazio">Carregando conversas…</div>';
  if (d.erro) return `<div class="dm-estado vazio"><h3>Não foi possível carregar as conversas</h3><p>${esc(d.erro)}</p><button class="btn" data-acao="dmAtualizar">Tentar novamente</button></div>`;
  const busca = (S.dmBusca || "").toLocaleLowerCase("pt-BR");
  const conversas = (d.conversas || []).filter((c) => `${c.participante?.nome} ${c.participante?.usuario} ${c.ultima}`.toLocaleLowerCase("pt-BR").includes(busca));
  const lista = conversas.map((c) => {
    const contexto = c.respostaStory ? "Respondeu seu story: " : c.reacaoStory ? "Reagiu ao seu story: " : c.mencaoStory ? "Marcou você no story: " : "";
    const rotulo = { sent: "Enviado", delivered: "Entregue", read: "Visualizado" }[c.statusEntrega] || "";
    const tick = c.ultimaMinha && rotulo ? `<span class="dm-entrega ${c.statusEntrega}" title="${rotulo}" aria-label="${rotulo}">${c.statusEntrega === "sent" ? icons.check : icons.check2}</span>` : "";
    const aberta = sel?.conversaId === c.id && sel?.accountId === (c.accountId || conta?.id) && !!conv && !conv.erroTela;
    const naoLida = c.naoLida === true && !c.ultimaMinha && !aberta;
    return `<button class="dm-conversa ${naoLida ? "nao-lida" : ""}" data-acao="dmAbrir" data-c="${esc(c.id)}" data-a="${esc(c.accountId || conta?.id || "")}" data-r="${esc(c.rede)}" aria-current="${sel?.conversaId === c.id && sel?.accountId === (c.accountId || conta?.id)}">
    <span class="dm-avatar">${avatar(c.participante, esc)}</span><span class="dm-resumo"><span class="dm-nome">${esc(c.participante?.nome || c.participante?.usuario || "Pessoa")}${c.seguindoVoce === true ? '<span class="dm-selo segue">Segue você</span>' : ""}</span><span class="dm-previa">${c.ultimaMinha ? "Você: " : ""}${contexto}${esc(String(c.ultima || "Toque para abrir a conversa").replace(/^\[Attachment\]$/i, "Anexo"))} ${tick}</span></span>${naoLida ? '<span class="dm-nao-lida" aria-label="Não lida"></span>' : ""}
  </button>`;
  }).join("");
  const p = sel?.conversa?.participante;
  const audio = S.dmAudio;
  const pendentes = (S.dmPendentes || []).filter((x) => sel && x.conversaId === sel.conversaId && x.accountId === sel.accountId);
  const mensagens = [...(conv?.mensagens || []), ...pendentes.map((x) => ({
    id: x.chave, platformId: x.chave, texto: x.texto, meu: true, pendente: true, naFila: x.estado === "fila", erroEnvio: x.estado === "falhou" ? (x.erro || "Não enviado. Tente de novo.") : null,
    statusEntrega: null, quando: x.quando, reacoes: [], anexos: x.midia ? [{ tipo: x.midia.tipo, url: x.midia.urlLocal || x.midia.url }] : x.audio?.url ? [{ tipo: "audio", url: x.audio.url }] : [],
  }))];
  let anterior = null;
  const htmlMensagens = mensagens.map((m) => {
    const continuacao = !!anterior && anterior.meu === m.meu && Math.abs(Date.parse(m.quando || 0) - Date.parse(anterior.quando || 0)) < 5 * 60_000;
    const grupo = !!anterior && !continuacao;
    const html = mensagemHtml(m, S, esc, { continuacao, grupo });
    anterior = m;
    return html;
  }).join("");
  const podeEnviar = !!(String(S.dmTexto || "").trim() || S.dmMidia || audio?.blob);
  const bloqueado = !conv || !!conv.erroTela;
  const lado = !sel ? `<section class="dm-chat dm-chat-vazio"><div>${icons.send}<h2>Suas mensagens</h2><p>Selecione uma conversa para ler e responder.</p></div></section>` : `<section class="dm-chat">
    <header class="dm-chat-cab"><button class="dm-icone dm-voltar" data-acao="dmFechar" aria-label="Voltar às conversas">${icons.back}</button><span class="dm-avatar">${avatar(p, esc)}</span><div class="dm-cab-ident"><b>${esc(p?.nome || "Conversa")}</b><span>${p?.usuario ? `@${esc(p.usuario)}` : ""}</span><div class="dm-selos">${seloSeguidor(sel.conversa?.seguindoVoce ?? conv?.seguindoVoce, esc)}${(sel.conversa?.voceSegue ?? conv?.voceSegue) === true ? '<span class="dm-selo seguindo">Você segue</span>' : ""}${conv?.demo ? '<span class="dm-selo demo">Exemplo</span>' : ""}</div></div></header>
    <div class="dm-fluxo" role="log" aria-label="Histórico de mensagens" aria-live="polite">${conv?.cursor ? '<div class="dm-mais-wrap"><button class="dm-mais" data-acao="dmMaisMensagens">Carregar mensagens anteriores</button></div>' : ""}
      ${conv?.erroTela ? `<div class="vazio">${esc(conv.erroTela)}</div>` : !conv ? '<div class="vazio">Carregando mensagens…</div>' : htmlMensagens || '<div class="vazio">Nenhuma mensagem disponível.</div>'}
    </div>
    <footer class="dm-compositor">
      ${S.dmResposta ? `<div class="dm-resposta-alvo"><div><b>Responder nesta conversa</b><span>${esc(S.dmResposta.texto)}</span><small>Enviado como nova mensagem; o Instagram não permite citação pela integração.</small></div><button class="dm-icone" data-acao="dmCancelarResposta" aria-label="Cancelar contexto de resposta">×</button></div>` : ""}      ${S.dmRapidasAbertas ? rapidas(S, esc) : ""}
      ${midiaPrevia(S, esc)}
      ${audio ? `<div class="dm-audio-previa">${audio.gravando ? `<span class="dm-gravando">● Gravando <b id="dmAudioTempo">${esc(audio.tempo || "00:00")}</b></span><button class="btn sm" data-acao="dmPararAudio">Parar gravação</button>` : audio.preparando ? '<span>Aguardando acesso ao microfone…</span>' : `<audio controls src="${esc(audio.url)}"></audio><button class="dm-icone" data-acao="dmDescartarAudio" aria-label="Descartar áudio">×</button>`}</div>` : ""}
      <div class="dm-barra">
        <input id="dmArquivo" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime" hidden>
        <button class="dm-icone" data-acao="dmEscolherMidia" title="Enviar foto ou vídeo" aria-label="Enviar foto ou vídeo" ${bloqueado ? "disabled" : ""}>${icons.clip}</button>
        <textarea id="dmTexto" rows="1" placeholder="Mensagem…" aria-label="Escrever mensagem" maxlength="1000" ${bloqueado ? "disabled" : ""}>${esc(S.dmTexto || "")}</textarea>
        <button class="dm-icone" data-acao="dmMostrarRapidas" title="Respostas rápidas e mídias salvas" aria-label="Respostas rápidas" aria-expanded="${!!S.dmRapidasAbertas}">ϟ</button>
        <button class="dm-icone" data-acao="dmGravarAudio" title="Gravar áudio" aria-label="Gravar áudio" ${bloqueado || audio ? "disabled" : ""}>${icons.mic}</button>
        <button class="dm-enviar ${pendentes.length ? "com-fila" : ""}" data-acao="dmEnviar" aria-label="Enviar mensagem" title="Enviar (Enter)" ${bloqueado || !podeEnviar || audio?.gravando || audio?.preparando ? "disabled" : ""}>${icons.send}${pendentes.length ? `<span class="dm-fila-contador" aria-label="${pendentes.length} enviando">${pendentes.length}</span>` : ""}</button>
      </div>
      <div class="dm-compositor-dica">Enter envia · Shift + Enter quebra linha</div>
    </footer></section>`;
  return `<div class="dm-shell ${sel ? "dm-aberta" : ""}"><aside class="dm-sidebar"><div class="dm-sidebar-cab"><div><h1>Mensagens</h1><span>@${esc(conta?.usuario || "Instagram")}</span></div><button class="dm-icone" data-acao="dmAtualizar" title="Atualizar conversas" aria-label="Atualizar conversas">${icons.refresh}</button></div><label class="dm-busca">${icons.search}<input id="dmBusca" type="search" placeholder="Pesquisar conversas" aria-label="Pesquisar conversas" value="${esc(S.dmBusca || "")}"></label>${d.avisos?.length ? `<details class="dm-avisos"><summary>Avisos da conta</summary>${d.avisos.map((x) => `<p>${esc(x)}</p>`).join("")}</details>` : ""}<div class="dm-conversas">${lista || '<p class="dm-lista-vazia">Nenhuma conversa encontrada.</p>'}${d.cursor ? '<button class="dm-mais" data-acao="dmMaisConversas">Carregar mais conversas</button>' : ""}</div></aside>${lado}</div>`;
}
