import {vOpcoesPlataformas} from "./platform-options-view.mjs";
import {vVariacoesLegenda} from './caption-variations.mjs';
import {vMetadadosVideo} from './video-metadata-options.mjs';
import {planoPublicacao,vResumoAgenda} from "./publication-schedule.mjs";
﻿import { vCalendario } from "./publication-options.mjs";
import { vProgresso } from "./publication-progress.mjs";
export function vPublicacao(np, contas, esc, automacoes = []) {
  const bloqueado = !!np.publicando;
  let revisado=false;try{revisado=!!np.revisao && np.revisao===planoPublicacao(np).assinatura;}catch{}
  const redes = ["instagram", "tiktok", "youtube"].filter((r) => np.redes[r]);
  const selecionadas = redes.map((r) => contas.find((c) => c.rede === r && c.ativa));
  const podeEnviar = np.itens.some((it) => !it.enviado) && redes.length > 0 && selecionadas.every(Boolean) && (np.modo !== "agendar" || !!np.comecarEm);
  const itens = np.itens.map((it, i) => `<article class="np-item ${it.enviado ? "np-enviado" : ""}">
    <div class="np-item-media">${it.tipoMidia === "video" ? `<video controls playsinline preload="metadata" src="${esc(it.urlLocal)}"></video>` : `<img src="${esc(it.urlLocal)}" alt="Prévia de ${esc(it.nome)}">`}</div>
    <div class="np-item-info"><div class="np-item-titulo"><span class="np-num">${i + 1}</span><b>${esc(it.nome)}</b></div>
      ${np.redes.youtube ? `<label for="npYtTitulo${i}">Título no YouTube</label><input id="npYtTitulo${i}" data-np-yt-title="${i}" maxlength="100" value="${esc(it.tituloYoutube || it.nome.replace(/\.[^.]+$/, ""))}" ${bloqueado || it.enviado ? "disabled" : ""}>` : ""}
      ${np.redes.instagram && np.instagram?.trial && it.tipoMidia==="video" ? '<span class="np-trial-badge">Reel de teste</span>' : ""}<label for="np-leg-${i}">Legenda deste post</label><textarea id="np-leg-${i}" rows="5" placeholder="Escreva aqui ou use a legenda padrão ao lado" maxlength="${np.redes.youtube&&!np.redes.instagram&&!np.redes.tiktok?5000:2200}" data-np-leg="${i}" ${bloqueado || it.enviado ? "disabled" : ""}>${esc(it.legenda || "")}</textarea>
      <label for="np-tags-${i}">Hashtags deste post</label><input class="np-tags-input" id="np-tags-${i}" data-np-tags="${i}" value="${esc(it.hashtags ?? np.hashtags ?? "")}" placeholder="#conteudo #seunicho" maxlength="500" ${bloqueado || it.enviado ? "disabled" : ""}>
      ${it.tipoMidia === 'video' ? vMetadadosVideo(it,i,bloqueado) : ''}
      ${it.ajusteFeed ? `<p class="np-ajuste">${esc(it.ajusteFeed)}</p>` : ""}
      <div class="np-item-rodape"><span>${it.enviado ? "✓ Enviado ao provedor" : it.erro ? esc(it.erro) : "Uma publicação por arquivo"}</span><div>
        <button class="btn sm" data-acao="npMover" data-i="${i}" data-direcao="-1" aria-label="Mover para cima" ${i === 0 || bloqueado || it.enviado ? "disabled" : ""}>↑</button>
        <button class="btn sm" data-acao="npMover" data-i="${i}" data-direcao="1" aria-label="Mover para baixo" ${i === np.itens.length - 1 || bloqueado || it.enviado ? "disabled" : ""}>↓</button>
        <button class="btn sm" data-acao="npTirar" data-i="${i}" ${bloqueado ? "disabled" : ""}>Remover</button></div></div>
    </div></article>`).join("");
  return `<div class="np-tela"><section class="modal-nova-pub" role="dialog" aria-modal="true" aria-labelledby="npTitulo">
    <header class="np-cab"><div><span class="rotulo">CRIAR CONTEÚDO</span><h1 id="npTitulo">Nova publicação</h1><p>Revise as mídias, escreva as legendas e escolha quando publicar.</p></div><button class="btn" data-acao="npFecharModal" ${bloqueado ? "disabled" : ""}>Fechar ×</button></header>
    <div class="np-corpo"><section class="np-midias"><div class="np-secao-cab"><h2>1. Mídias e legendas</h2><span>${np.itens.length} arquivo${np.itens.length === 1 ? "" : "s"}</span></div>
      <button class="np-drop" data-acao="npEscolher" ${bloqueado ? "disabled" : ""}><b>+ Adicionar fotos ou vídeos</b><span>JPG, PNG, MP4 ou MOV · até 400 MB por arquivo</span></button><input type="file" id="npArquivos" accept="video/mp4,video/quicktime,image/jpeg,image/png" multiple hidden>
      <div class="np-lista">${itens || `<div class="np-vazio"><span>↑</span><h3>Comece escolhendo seus arquivos</h3><p>Você poderá conferir cada mídia, editar sua legenda e mudar a ordem.</p></div>`}</div>
    </section><aside class="np-config"><h2>2. Conta e publicação</h2><div class="campo"><label>Publicar em</label><div class="np-contas">${["instagram", "tiktok", "youtube"].map((r) => {
      const c = contas.find((a) => a.rede === r && a.ativa);
      return `<button class="np-conta" data-acao="npRede" data-r="${r}" aria-pressed="${!!np.redes[r]}" ${!c || bloqueado ? "disabled" : ""}><b>${r === "instagram" ? "Instagram" : r === "youtube" ? "YouTube" : "TikTok"}</b><span>${c ? "@" + esc(c.usuario) : "Não conectado"}</span></button>`;
    }).join("")}</div></div>
    ${vOpcoesPlataformas(np,np.criadorTikTok,esc)}${vVariacoesLegenda(np.variacoes,'np',bloqueado?'disabled':'')}
    ${np.redes.instagram ? `<section class="campo np-auto"><label for="npAutoModo">Automação para este post (opcional)</label><select id="npAutoModo" ${bloqueado ? "disabled" : ""}><option value="nenhuma" ${np.automacaoModo==="nenhuma"?"selected":""}>Sem automação</option><option value="modelo" ${np.automacaoModo==="modelo"?"selected":""}>Criar pelo modelo e editar</option></select>${np.automacaoModo==="modelo"?`<input id="npAutoPalavra" maxlength="40" placeholder="Palavra-chave, ex.: QUERO" value="${esc(np.automacaoModelo.palavra)}"><textarea id="npAutoMensagem" maxlength="1000" placeholder="Mensagem enviada no Direct">${esc(np.automacaoModelo.mensagem)}</textarea><input id="npAutoLink" type="url" placeholder="Link para entregar o material (opcional)" value="${esc(np.automacaoModelo.link)}"><input id="npAutoBotao" maxlength="20" placeholder="Texto do botão" value="${esc(np.automacaoModelo.textoBotao)}"><small>Confira a palavra na legenda e peça para comentá-la.</small>`:""}</section>`:""}    <div class="campo"><label for="npLegendaUnica">Legenda padrão (opcional)</label><textarea rows="5" id="npLegendaUnica" maxlength="2200" placeholder="Usada nos arquivos sem legenda própria" ${bloqueado ? "disabled" : ""}>${esc(np.legendaUnica)}</textarea><button class="btn sm" data-acao="npAplicarLegenda" ${bloqueado ? "disabled" : ""}>Repetir legenda em todos</button><span class="ajuda">A legenda individual tem prioridade.</span></div>
    <div class="campo np-tags-padrao"><label for="npHashtags">Hashtags padrão</label><textarea id="npHashtags" rows="2" maxlength="500" placeholder="#seunicho #conteudo" ${bloqueado ? "disabled" : ""}>${esc(np.hashtags || "")}</textarea><button class="btn sm" data-acao="npAplicarHashtags" ${bloqueado ? "disabled" : ""}>Repetir hashtags em todos</button><span class="ajuda">Aplica aos arquivos que ainda não foram enviados.</span></div>
    <div class="campo"><label>Quando publicar</label><div class="seg"><button data-acao="npModo" data-m="agendar" aria-pressed="${np.modo === "agendar"}" ${bloqueado ? "disabled" : ""}>Agendar</button><button data-acao="npModo" data-m="agora" aria-pressed="${np.modo === "agora"}" ${bloqueado ? "disabled" : ""}>Publicar agora</button></div></div>
    ${np.modo === "agora" ? `<p class="ajuda">Os arquivos serão enviados em sequência para publicação imediata.</p>` : `${vCalendario(np, esc)}<div class="campo"><label for="npEspValor">Intervalo entre as publicações</label><div class="np-espaco"><input type="number" id="npEspValor" min="1" max="720" value="${np.espacamento.valor}" ${bloqueado ? "disabled" : ""}><select id="npEspUnidade" ${bloqueado ? "disabled" : ""}><option value="minutos" ${np.espacamento.unidade === "minutos" ? "selected" : ""}>minutos</option><option value="horas" ${np.espacamento.unidade === "horas" ? "selected" : ""}>horas</option></select></div></div>`}
    <section id="npAgendaPreview" tabindex="-1" aria-label="Revisão dos horários de publicação" aria-live="polite">${vResumoAgenda(np,esc)}</section>
    ${revisado && !bloqueado ? `<p class="np-confirmacao-aviso" role="status">Confira a conta e ${np.modo==="agora"?"o envio imediato de todos os arquivos":"o horário de cada arquivo"}. O próximo clique confirma o envio ao provedor.</p><button class="btn sm" data-acao="npVoltarRevisao">Voltar à edição</button>` : ""}
    ${np.erro ? `<div class="login-erro" role="alert">${esc(np.erro)}</div>` : ""}
    ${np.resultado ? `<div class="np-resultado" role="status"><b>${np.resultado.ok.length} enviado(s) · ${np.resultado.falhas.length} com erro</b><p>${np.resultado.falhas.map(esc).join("<br>") || "Acompanhe o resultado da publicação no feed."}</p></div>` : ""}
    </aside></div><footer class="np-rodape">${vProgresso(np, esc)}<button class="btn prim" data-acao="${revisado?"npConfirmarEnvio":"npPublicar"}" ${bloqueado || !podeEnviar ? "disabled" : ""}>${bloqueado ? "Enviando…" : revisado ? (np.modo === "agora" ? "Confirmar: publicar todos agora" : "Confirmar os horários acima") : "Revisar envio"}</button></footer>
  </section></div>`;
}
