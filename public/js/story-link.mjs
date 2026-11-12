// Tela de preparação assistida do Story com sticker nativo de link.
export function podePrepararStory(d) {
  const linkSeguro = /^https:\/\/\S+$/i.test(d?.link || "");
  const textoValido = !!d?.textoBotao?.trim() && d.textoBotao.trim().length <= 30;
  const bloqueado = d?.aguardandoPublicacao || d?.publicacaoIndefinida || d?.publicado;
  return !bloqueado && !!d?.extensaoInstalada && !!d.arquivo && linkSeguro && textoValido;
}

export function vStoryLink(S, esc, IC) {
  const d = S.storyLink;
  const extInstalada = !!d.extensaoInstalada;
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
        : "Escolha a imagem, o link e o texto — o Companion monta o Story no Instagram por você.";

  return `<div class="story-link-wrap">
    <div class="sl-hero">
      <div class="sl-hero-texto">
        <h1>Story com link</h1><span class="sl-pill">Companion disponível · v1.2.1</span>
        <p>${textoTopo}</p>
        <div class="sl-pills">${estadoPills}</div>
      </div>
      <div class="sl-hero-acoes">
        <a class="btn sm ${extInstalada ? "" : "prim"}" href="/api/extensao-story/download?v=1.2.1" download="Seu-Estudio-Story-Companion-1.2.1.zip">${extInstalada ? "Atualizar Companion · v1.2.1" : "Baixar Companion · v1.2.1"}</a>
        <a class="btn sm" href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer">Abrir Instagram</a>
        <button class="btn sm" data-acao="storyChecarExtensao">${extInstalada ? "Atualizar verificação" : "Verificar instalação"}</button>
      </div>
    </div>

    <div class="story-layout-grade">
      <section class="cartao story-form">
        <div class="campo">
          <label for="stLink">Link de destino</label>
          <input type="url" id="stLink" value="${esc(d.link)}" placeholder="https://exemplo.com/material" maxlength="500" ${bloqueado ? "disabled" : ""}>
          <span class="ajuda">Onde quem tocar no sticker cai.</span>
        </div>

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
            <button class="btn prim" data-acao="storyPublicar">Publicar Story</button>
          ` : `
            <button class="btn prim" data-acao="storyPreparar" ${podePreparar ? "" : "disabled"} title="${podePreparar ? "Preparar o rascunho no Instagram" : "Instale a extensão, escolha uma imagem e informe um link HTTPS"}">Preparar no Instagram</button>
          `}
          <button class="btn" data-acao="storyLimpar">Limpar</button>
        </div>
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
            <div class="story-sticker-overlay" style="transform: scale(${d.tamanhoBotao / 100}); background:${esc(d.corBotao)}; color:${d.corBotao === "#ffffff" ? "#000" : "#fff"}">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10 13a5 5 0 0 0 7.54.54l-3 3a5 5 0 0 0-7.07-7.07l1.72-1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
              <span>${esc(d.textoBotao || "Ver mais")}</span>
            </div>
          ` : `
            <div class="story-drop-placeholder">
              ${IC.upload || "↑"}
              <b>Escolha um JPEG vertical</b>
              <span>9:16, até 10 MB</span>
            </div>
          `}
        </div>
        <p class="ajuda">Prévia ilustrativa. O sticker final é desenhado pelo Instagram e precisa ser conferido lá.</p>
      </section>
    </div>
  </div>`;
}
