import { vChaveExtensao } from "./chave-extensao.mjs";
// Tela de preparação assistida do Story com sticker nativo de link.
import { estiloSticker, estiloMencao, contrasteSticker, VERSAO_COMPANION } from "./story-editor.mjs";
import {vSalvarRascunhoStory,vRascunhosStory} from './story-drafts.mjs';
import { vReplicasStory } from './story-replicas.mjs';
export function podePrepararStory(d) {
  const linkSeguro = /^https:\/\/\S+$/i.test(d?.link || "");
  const textoValido = !!d?.textoBotao?.trim() && d.textoBotao.trim().length <= 30;
  const bloqueado = d?.aguardandoPublicacao || d?.publicacaoIndefinida || d?.publicado || d?.agendado || d?.editorIndisponivel;
  const mencaoValida=!d?.mencao||/^[a-z0-9._]{1,30}$/i.test(d.mencao.trim().replace(/^@/,''));
  return !bloqueado && !!d?.extensaoInstalada && !!d.arquivo && linkSeguro && textoValido && mencaoValida;
}

export function vStoryLink(S, esc, IC) {
  if (S.estado?.linha === 'instagram') return `<section class="cartao secao"><h2>Publicar Story</h2><p>O Story será enviado pela API oficial para a conta selecionada no menu lateral. A Meta não disponibiliza sticker de link por essa API.</p><label for="officialStoryFile">Imagem ou vídeo</label><input id="officialStoryFile" type="file" accept="image/jpeg,image/png,video/mp4,video/quicktime" ${S.officialStorySending?'disabled':''}><label for="officialStoryWhen">Agendar (opcional)</label><input id="officialStoryWhen" type="datetime-local" ${S.officialStorySending?'disabled':''}><p class="ajuda">Deixe a data vazia para publicar agora. O horário usa o fuso configurado no Estúdio.</p><button class="btn prim" data-acao="officialStorySend" ${S.officialStorySending?'disabled':''}>${S.officialStorySending?'Enviando…':'Enviar Story'}</button></section>`;
  const d = S.storyLink;
  const extInstalada = !!d.extensaoInstalada;
  const estilo = estiloSticker(d),mencaoPos=estiloMencao(d),abas = d.diagnostico?.abas || [];
  const alvo = abas.find(a => a.id === d.instagramTabId), esperado = (S.estado?.contas?.find(c => c.id === S.contaId && c.rede === "instagram") || S.estado?.contas?.find(c => c.rede === "instagram"))?.usuario || "conta selecionada";
  const podePreparar = podePrepararStory(d);
  const aguardando = !!d.aguardandoPublicacao;
  const bloqueado = aguardando || !!d.publicacaoIndefinida || !!d.publicado || !!d.agendado;
  const estadoPills = [
    extInstalada ? { ok: true, texto: "Companion instalado" } : { ok: false, texto: "Companion não instalado" },
    d.arquivo ? { ok: true, texto: "Imagem escolhida" } : { ok: false, texto: "Falta a imagem" },
    /^https:\/\/\S+$/i.test(d.link || "") ? { ok: true, texto: "Link válido" } : { ok: false, texto: "Falta o link" },
    d.textoBotao?.trim() && d.textoBotao.length <= 30 ? { ok: true, texto: "Texto do sticker ok" } : { ok: false, texto: "Texto do sticker" },
  ].map((x) => `<span class="sl-pill ${x.ok ? "ok" : ""}">${x.ok ? "✓" : "○"} ${esc(x.texto)}</span>`).join("");
  const textoTopo = d.agendado ? "Story agendado neste Chrome. Acompanhe o envio e os resultados na lista abaixo." : d.publicado
    ? d.mencao&&!d.mencaoVerificada?'Story publicado. Confira a menção e o link no visualizador do Instagram.':d.linkVerificado ? "O Instagram confirmou o Story e o link clicável." : "O Instagram confirmou a publicação do Story. Confira o link no visualizador."
    : d.publicacaoIndefinida
      ? "A publicação não foi confirmada pelo Instagram."
      : aguardando
        ? "Revise o rascunho no Instagram antes de publicar."
        : "Prepare e revise seu Story no Chrome. O Companion usa a conta conectada ao Instagram e só publica depois da sua confirmação.";

  return `<div class="story-link-wrap">
    <div class="sl-hero">
      <div class="sl-hero-texto">
        <h1>Story com link</h1><span class="sl-pill">Companion disponível · v${VERSAO_COMPANION}</span>
        <p>${textoTopo}</p>
        <div class="sl-pills">${estadoPills}</div>
      </div>
      <div class="sl-hero-acoes">
        <a class="btn sm ${extInstalada ? "" : "prim"}" href="/api/extensao-story/download?v=${VERSAO_COMPANION}" download="Seu-Estudio-Story-Companion-${VERSAO_COMPANION}.zip">${extInstalada ? "Atualizar Companion" : "Baixar Companion"} · v${VERSAO_COMPANION}</a>
        <a class="btn sm" href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer">Abrir Instagram</a>
        <button class="btn sm" data-acao="storyChecarExtensao">${extInstalada ? "Atualizar verificação" : "Verificar instalação"}</button>
      </div>
    </div>
    ${vChaveExtensao(S, esc)}

    <div class="story-layout-grade">
      <section class="cartao story-form">
        <div class="story-conexao"><div><span class="rotulo">PUBLICANDO EM</span><p class="story-conta"><b>@${esc(esperado)}</b><span class="story-conta-status ${alvo?.sessionLooksActive && alvo.username?.replace(/^@/,"").toLowerCase()===esperado.replace(/^@/,"").toLowerCase()?"conectada":""}">${alvo?.sessionLooksActive && alvo.username?.replace(/^@/,"").toLowerCase()===esperado.replace(/^@/,"").toLowerCase()?"Conta identificada":"Verificar conta"}</span></p></div><button class="btn sm" data-acao="storyTestarConexao" ${d.conexaoTestando ? "disabled" : ""}>${d.conexaoTestando ? "Testando…" : "Testar conexão"}</button>
          <p role="status">${esc(d.diagnostico?.note || "Teste para identificar as abas e o perfil conectado neste navegador.")}</p>
          ${abas.length ? `<label for="stAbaInstagram">Aba que receberá o Story</label><select id="stAbaInstagram" ${bloqueado ? "disabled" : ""}><option value="">Selecione uma aba</option>${abas.map(a=>`<option value="${a.id}" ${d.instagramTabId===a.id?"selected":""}>${esc(a.username?"@"+a.username:"Perfil não identificado")} · aba ${a.id}${a.sessionLooksActive?"":" · entrar na conta"}</option>`).join("")}</select>` : ""}
          ${alvo && !alvo.username ? `<label class="story-confirmar"><input id="stConfirmarConta" type="checkbox" ${d.confirmarConta?"checked":""}> Conferi no Instagram que esta aba está em @${esc(esperado)}.</label>` : ""}
          ${d.diagnostico?.conferidoEm ? `<small>Último teste: ${esc(new Date(d.diagnostico.conferidoEm).toLocaleTimeString("pt-BR"))}</small>` : ""}
        </div>
        <div class="campo">
          <label for="stLink">Link de destino</label>
          <input type="url" id="stLink" value="${esc(d.link)}" placeholder="https://exemplo.com/material" maxlength="500" ${bloqueado ? "disabled" : ""}>
          <span class="ajuda">Onde quem tocar no sticker cai.</span>
        </div>
        <fieldset class="story-design" ${bloqueado ? "disabled" : ""}><legend>Aparência do sticker</legend><p class="ajuda">Arraste o botão na prévia ou use as setas do teclado. Shift + seta move mais rápido.</p>
          <div class="story-design-cor"><label for="stCor">Cor do botão</label><div class="story-paleta">${[["#ffffff","Branco"],["#1b1b1b","Preto"],["#246bfe","Azul"],["#d11960","Rosa"],["#1ec665","Verde"]].map(([cor,nome])=>`<button type="button" class="story-cor-preset" data-sticker-color="${cor}" aria-label="${nome}" aria-pressed="${estilo.cor.toLowerCase()===cor}" style="--cor-sticker:${cor}" ${bloqueado?"disabled":""}></button>`).join("")}<input id="stCor" type="color" data-sticker-campo="corBotao" value="${estilo.cor}" aria-label="Escolher outra cor do botão"></div></div>
          <label class="story-range" for="st-tamanhoBotao"><span>Tamanho do botão</span><output data-sticker-valor="tamanhoBotao">${Math.round(estilo.scale)}%</output><input id="st-tamanhoBotao" type="range" data-sticker-campo="tamanhoBotao" min="70" max="160" value="${estilo.scale}"></label>
          <div class="story-design-cor"><label for="stCorTexto">Cor do texto</label><input id="stCorTexto" type="color" data-sticker-campo="corTexto" value="${estilo.corTexto || contrasteSticker(estilo.cor)}"><button type="button" class="btn sm" data-sticker-contraste>Contraste automático</button></div>
          <details class="story-posicao"><summary>Ajustar posição com precisão</summary>${[["stickerX","Posição horizontal",estilo.x],["stickerY","Posição vertical",estilo.y]].map(([key,nome,v])=>`<label class="story-range" for="st-${key}"><span>${nome}</span><output data-sticker-valor="${key}">${Math.round(v)}%</output><input id="st-${key}" type="range" data-sticker-campo="${key}" min="5" max="95" value="${v}"></label>`).join("")}<button class="btn sm" data-acao="storyCentralizar">Centralizar botão</button></details>
          <p class="ajuda">A posição, as cores e o tamanho serão aplicados à imagem preparada. O botão recebe uma área clicável para o link informado.</p>
        </fieldset>

        <div class="campo">
          <label for="stTextoBotao">Texto do sticker</label>
          <input type="text" id="stTextoBotao" value="${esc(d.textoBotao)}" placeholder="Ex.: Ver mais" maxlength="30" ${bloqueado ? "disabled" : ""}>
          <span class="ajuda">Até 30 caracteres. Aparece dentro do sticker do Instagram.</span>
        </div>

        <fieldset class="story-design story-mention-config" ${bloqueado?'disabled':''}><legend>Mencionar um perfil · opcional</legend><label for="stMencao">Usuário do Instagram<input id="stMencao" value="${esc(d.mencao||'')}" placeholder="@perfil" maxlength="31" autocomplete="off"></label><p class="ajuda">A extensão identifica o perfil antes de preparar a menção clicável. Confira o resultado no Instagram depois de publicar.</p><details><summary>Posição da menção</summary>${[['mencaoX','Horizontal',mencaoPos.x],['mencaoY','Vertical',mencaoPos.y]].map(([k,l,v])=>`<label class="story-range"><span>${l}</span><output data-sticker-valor="${k}">${Math.round(v)}%</output><input type="range" data-sticker-campo="${k}" min="5" max="95" value="${v}"></label>`).join('')}</details></fieldset>
        ${vSalvarRascunhoStory(d,esc)}
        <div style="display:flex;gap:10px;margin-top:8px;flex-wrap:wrap">
          ${d.agendado ? `<div class="pill" role="status">Agendado para ${esc(new Date(d.agendadoQuando).toLocaleString("pt-BR"))}</div>` : d.publicado ? `<div class="pill st-publicado" role="status">Publicado no Instagram</div>` : d.publicacaoIndefinida ? `
            <div class="erro-post" role="alert">O Instagram não confirmou o envio. Confira seu perfil antes de tentar novamente; não clique em publicar outra vez enquanto não verificar.</div>
          ` : aguardando ? `
            <div class="ajuda" style="flex-basis:100%">Você confirma a publicação. Escolha enviar agora ou agendar para outro horário.</div>
            <fieldset style="flex-basis:100%;display:grid;gap:10px;border:1px solid #394052;border-radius:12px;padding:14px"><legend>Quando publicar?</legend>
              <label><input id="stModoAgora" type="radio" name="stModo" value="agora" ${d.modoEnvio!=="agendar"?"checked":""}> Publicar agora</label>
              <label><input id="stModoAgendar" type="radio" name="stModo" value="agendar" ${d.modoEnvio==="agendar"?"checked":""}> Agendar</label>
              ${d.modoEnvio==="agendar"?`<label for="stAgendarEm">Data e hora</label><input id="stAgendarEm" type="datetime-local" value="${esc(d.quando || "")}"><small>Horário deste computador: ${esc(Intl.DateTimeFormat().resolvedOptions().timeZone)}. Mantenha o computador ligado, o Chrome aberto e a conta conectada no horário escolhido.</small>`:""}
            </fieldset>
            ${d.ajustesManuais ? `<label class="story-confirmar"><input id="stConfirmarAjustes" type="checkbox" ${d.estiloConfirmado?"checked":""}> Conferi posição, cor, tamanho e link no editor do Instagram.</label>` : ""}
            ${d.modoEnvio==="agendar"?`<button class="btn prim" data-acao="storyAgendar" ${!(new Date(d.quando).getTime()>Date.now()+60000)?"disabled":""}>Confirmar agendamento</button>`:`<button class="btn prim" data-acao="storyPublicar" ${d.ajustesManuais && !d.estiloConfirmado?"disabled":""}>Publicar agora</button>`}
          ` : `
            <button class="btn prim" data-acao="storyPreparar" ${podePreparar ? "" : "disabled"} title="${podePreparar ? "Preparar o rascunho no Instagram" : "Instale a extensão, escolha uma imagem e informe um link HTTPS"}">Preparar no Instagram</button>
          `}
          <button class="btn" data-acao="storyLimpar">Limpar</button>
        </div>
        <section class="sl-passos" aria-label="Agendamentos neste Chrome"><b>Agendamentos neste Chrome</b><button class="btn sm" data-acao="storyAtualizarAgendamentos">Atualizar lista</button>
          ${S.storyAgendamentosErro?`<p role="alert">${esc(S.storyAgendamentosErro)}</p>`:""}
          ${(S.storyAgendamentos || []).length?(S.storyAgendamentos || []).map(job=>`<article style="margin-top:12px;padding:12px;border:1px solid #394052;border-radius:10px"><b>${esc(new Date(job.when).toLocaleString("pt-BR"))} · @${esc(job.username)}</b><p>${esc(({scheduled:"Agendado",preparing:"Preparando envio",sending:"Enviando",published:"Publicado",cancelled:"Cancelado",late:"Horário perdido — não publicado",failed:"Falhou — não publicado",uncertain:"Envio não confirmado — confira o Instagram"})[job.status] || job.status)}</p><small>${esc(job.link || "")}</small>${job.note?`<p>${esc(job.note)}</p>`:""}${["scheduled","late","failed"].includes(job.status)?`<button class="btn sm" data-acao="storyCancelarAgendamento" data-job-id="${esc(job.id)}">Cancelar agendamento</button>`:""}</article>`).join(""):'<p>Nenhum agendamento neste Chrome para esta conta.</p>'}
        </section>
        <section class="sl-passos" aria-label="Revisar Story no Chrome">
          <b>${d.editorIndisponivel ? "Atualize o Companion para preparar pelo Chrome" : "Preparação pelo Companion no Chrome"}</b>
          <p>${d.editorIndisponivel ? "A versão anterior dependia do editor nativo do Instagram. Atualize a extensão e recarregue as duas abas antes de testar novamente." : "O Companion abre uma prévia na aba Instagram, valida o link e envia a imagem sem publicá-la. Confira tudo e confirme a publicação aqui."}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm" data-acao="storyBaixarOriginal" ${d.arquivo ? "" : "disabled"}>Baixar imagem original</button><button type="button" class="btn sm" data-acao="storyCopiarLink" ${/^https:\/\/\S+$/i.test(d.link || "") ? "" : "disabled"}>Copiar link</button>${d.editorIndisponivel ? '<button type="button" class="btn sm" data-acao="storyReverEditor">Verificar editor novamente</button>' : ""}</div>
          <p>Depois de publicar, o Companion consulta o Story para conferir o link. Se o Instagram não confirmar o envio, confira o perfil antes de repetir.</p>
        </section>
        <div class="sl-passos">
          <div><b>1.</b> Baixe e extraia o ZIP. Em chrome://extensions, ative Modo do desenvolvedor e escolha Carregar sem compactação.</div>
          <div>Selecione a pasta com manifest.json, entre no Instagram no Chrome e recarregue o Estúdio.</div>
          <div><b>2.</b> Escolha a imagem, o link e o texto aqui</div>
          <div><b>3.</b> Preparar no Instagram → confira o rascunho lá</div>
          <div><b>4.</b> Volte, escolha Publicar agora ou Agendar e confirme</div>
        </div>
      </section>

      <section class="story-preview-lado">
        <div class="story-preview-cab"><b>Prévia do Story</b><span>Formato vertical · 9:16</span></div>
        <div class="story-dropzone" data-acao="storyEscolherArquivo" role="button" tabindex="0" aria-label="Escolher imagem do Story" ${bloqueado ? 'aria-disabled="true"' : ""}>
          <input type="file" id="stArquivoInput" accept="image/jpeg,.jpg,.jpeg" style="display:none" ${bloqueado ? "disabled" : ""}>
          ${d.midiaPreview ? `
            <img src="${esc(d.midiaPreview)}" alt="Prévia do Story">
            <button type="button" class="story-sticker-overlay" data-story-sticker aria-label="Arrastar sticker. Use as setas para ajustar a posição." style="left:${estilo.x}%;top:${estilo.y}%;transform:translate(-50%,-50%) scale(${estilo.scale/100});background:${estilo.cor};color:${estilo.corTexto || contrasteSticker(estilo.cor)}" ${bloqueado?"disabled":""}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10 13a5 5 0 0 0 7.54.54l-3 3a5 5 0 0 0-7.07-7.07l1.72-1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
              <span>${esc(d.textoBotao || "Ver mais")}</span>
            </button><button type="button" class="story-mention-overlay" data-story-mention aria-label="Arrastar menção. Use as setas para ajustar." ${!d.mencao?'hidden':''} style="left:${mencaoPos.x}%;top:${mencaoPos.y}%" ${bloqueado?'disabled':''}>@${esc(String(d.mencao||'').replace(/^@/,''))}</button>
          ` : `
            <div class="story-drop-placeholder">
              ${IC.upload || "↑"}
              <b>Escolha um JPEG vertical</b>
              <span>9:16, até 10 MB</span>
            </div>
          `}
        </div>
        <p class="story-arrastar-dica">Segure o botão e arraste para onde quiser.</p><p class="ajuda">Quando o Companion confirmar, publique por aqui: você não precisa abrir o Instagram.</p>
      </section>
    </div>${vReplicasStory(S.storyReplicas,esc)}${vRascunhosStory(S,esc)}
  </div>`;
}
