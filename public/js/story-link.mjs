// Tela de preparação assistida do Story com sticker nativo de link.
import { estiloSticker, contrasteSticker, VERSAO_COMPANION } from "./story-editor.mjs";
export function podePrepararStory(d) {
  const linkSeguro = /^https:\/\/\S+$/i.test(d?.link || "");
  const textoValido = !!d?.textoBotao?.trim() && d.textoBotao.trim().length <= 30;
  const bloqueado = d?.aguardandoPublicacao || d?.publicacaoIndefinida || d?.publicado || d?.editorIndisponivel;
  return !bloqueado && !!d?.extensaoInstalada && !!d.arquivo && linkSeguro && textoValido;
}

export function vStoryLink(S, esc, IC) {
  const d = S.storyLink;
  const extInstalada = !!d.extensaoInstalada;
  const estilo = estiloSticker(d), abas = d.diagnostico?.abas || [];
  const alvo = abas.find(a => a.id === d.instagramTabId), esperado = (S.estado?.contas?.find(c => c.id === S.contaId && c.rede === "instagram") || S.estado?.contas?.find(c => c.rede === "instagram"))?.usuario || "conta selecionada";
  const podePreparar = podePrepararStory(d);
  const aguardando = !!d.aguardandoPublicacao;
  const bloqueado = aguardando || !!d.publicacaoIndefinida || !!d.publicado;
  const estadoPills = [
    extInstalada ? { ok: true, texto: "Companion instalado" } : { ok: false, texto: "Companion não instalado" },
    d.arquivo ? { ok: true, texto: "Imagem escolhida" } : { ok: false, texto: "Falta a imagem" },
    /^https:\/\/\S+$/i.test(d.link || "") ? { ok: true, texto: "Link válido" } : { ok: false, texto: "Falta o link" },
    d.textoBotao?.trim() && d.textoBotao.length <= 30 ? { ok: true, texto: "Texto do sticker ok" } : { ok: false, texto: "Texto do sticker" },
  ].map((x) => `<span class="sl-pill ${x.ok ? "ok" : ""}">${x.ok ? "✓" : "○"} ${esc(x.texto)}</span>`).join("");
  const textoTopo = d.publicado
    ? "O Instagram confirmou a publicação do Story."
    : d.publicacaoIndefinida
      ? "A publicação não foi confirmada pelo Instagram."
      : aguardando
        ? "Revise o rascunho no Instagram antes de publicar."
        : "Prepare a imagem e o link. A preparação automática depende de esta aba do Instagram oferecer o editor de Story com a figurinha Link.";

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
          <p class="ajuda">A prévia atualiza na hora. O Instagram pode limitar cores e ajustes do sticker nativo; o Companion informa o que precisa de revisão no editor.</p>
        </fieldset>

        <div class="campo">
          <label for="stTextoBotao">Texto do sticker</label>
          <input type="text" id="stTextoBotao" value="${esc(d.textoBotao)}" placeholder="Ex.: Ver mais" maxlength="30" ${bloqueado ? "disabled" : ""}>
          <span class="ajuda">Até 30 caracteres. Aparece dentro do sticker do Instagram.</span>
        </div>

        <div style="display:flex;gap:10px;margin-top:8px;flex-wrap:wrap">
          ${d.publicado ? `<div class="pill st-publicado" role="status">Publicado no Instagram</div>` : d.publicacaoIndefinida ? `
            <div class="erro-post" role="alert">O Instagram não confirmou o envio. Confira seu perfil antes de tentar novamente; não clique em publicar outra vez enquanto não verificar.</div>
          ` : aguardando ? `
            <div class="ajuda" style="flex-basis:100%">Você confirma a publicação. O clique abaixo envia o Story pela sessão atualmente aberta no Instagram.</div>
            ${d.ajustesManuais ? `<label class="story-confirmar"><input id="stConfirmarAjustes" type="checkbox" ${d.estiloConfirmado?"checked":""}> Conferi posição, cor, tamanho e link no editor do Instagram.</label>` : ""}
            <button class="btn prim" data-acao="storyPublicar" ${d.ajustesManuais && !d.estiloConfirmado?"disabled":""}>Publicar Story</button>
          ` : `
            <button class="btn prim" data-acao="storyPreparar" ${podePreparar ? "" : "disabled"} title="${podePreparar ? "Preparar o rascunho no Instagram" : "Instale a extensão, escolha uma imagem e informe um link HTTPS"}">Preparar no Instagram</button>
          `}
          <button class="btn" data-acao="storyLimpar">Limpar</button>
        </div>
        <section class="sl-passos" aria-label="Concluir Story no aplicativo">
          <b>${d.editorIndisponivel ? "Editor de Story com Link indisponível nesta aba" : "Concluir no aplicativo do Instagram"}</b>
          <p>${d.editorIndisponivel ? "A conexão com o Companion funciona, mas esta interface não abriu o editor necessário. Nenhum Story foi publicado." : "Se esta aba não oferecer Story com a figurinha Link, use a imagem original no aplicativo do Instagram."}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm" data-acao="storyBaixarOriginal" ${d.arquivo ? "" : "disabled"}>Baixar imagem original</button><button type="button" class="btn sm" data-acao="storyCopiarLink" ${/^https:\/\/\S+$/i.test(d.link || "") ? "" : "disabled"}>Copiar link</button>${d.editorIndisponivel ? '<button type="button" class="btn sm" data-acao="storyReverEditor">Verificar editor novamente</button>' : ""}</div>
          <p>No celular: abra a imagem em um Story, escolha Figurinhas → Link, cole o endereço e confira antes de publicar. O botão desenhado na prévia é ilustrativo; o link clicável precisa ser adicionado no editor do Instagram.</p>
        </section>
        <div class="sl-passos">
          <div><b>1.</b> Baixe e extraia o ZIP. Em chrome://extensions, ative Modo do desenvolvedor e escolha Carregar sem compactação.</div>
          <div>Selecione a pasta com manifest.json, entre no Instagram no Chrome e recarregue o Estúdio.</div>
          <div><b>2.</b> Escolha a imagem, o link e o texto aqui</div>
          <div><b>3.</b> Preparar no Instagram → confira o rascunho lá</div>
          <div><b>4.</b> Volte e clique em Publicar Story pra confirmar</div>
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
            </button>
          ` : `
            <div class="story-drop-placeholder">
              ${IC.upload || "↑"}
              <b>Escolha um JPEG vertical</b>
              <span>9:16, até 10 MB</span>
            </div>
          `}
        </div>
        <p class="story-arrastar-dica">Segure o botão e arraste para onde quiser.</p><p class="ajuda">Prévia ilustrativa. O sticker final é desenhado pelo Instagram e precisa ser conferido lá.</p>
      </section>
    </div>
  </div>`;
}
