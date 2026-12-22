(() => {
  globalThis.__ESTUDIO_BRIDGE__?.dispose?.();
  const VERSAO = "1.1.7";
  const origemPermitida = ["https://escallehot.vercel.app", "https://hydrascale.vercel.app", "https://hydra-sacale.vercel.app", "https://hydrascale.com.br", "https://www.hydrascale.com.br"].includes(location.origin) ||
    (location.protocol === "http:" && ["localhost", "127.0.0.1"].includes(location.hostname));

  window.__ESTUDIO_COMPANION__ = { instalada: true, versao: VERSAO };
  // Diz à licença em que endereço este painel está aberto: a chave vale no servidor que a criou.
  try { if (origemPermitida) chrome.runtime.sendMessage({ tipo: "ESTUDIO_LICENCA_BASE", origem: location.origin })?.catch?.(() => {}); } catch {}
  const marcarInstalacao = () => { if (document.documentElement) document.documentElement.dataset.estudioCompanion = VERSAO; };
  marcarInstalacao();
  if (!document.documentElement) document.addEventListener("DOMContentLoaded", marcarInstalacao, { once: true });
  window.dispatchEvent(new CustomEvent("estudio-companion-ready", { detail: { versao: VERSAO } }));

  // A extensão segue o tema escolhido no painel.
  let observadorTema = null;
  const enviarTema = () => {
    const tema = document.documentElement?.getAttribute?.("data-theme");
    if (tema && origemPermitida) globalThis.chrome?.storage?.local?.set({ temaPlataforma: tema })?.catch?.(() => {});
  };
  const seguirTema = () => {
    // páginas públicas (bio, ranking, apresentação) têm tema próprio: só o painel decide
    if (!["/painel", "/painel/", "/index.html"].includes(location.pathname) || !origemPermitida || !document.documentElement || !globalThis.MutationObserver) return;
    enviarTema(); observadorTema = new MutationObserver(enviarTema);
    observadorTema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  };
  if (document.readyState === "loading") document.addEventListener?.("DOMContentLoaded", seguirTema, { once: true }); else seguirTema();

  function postar(tipo, payload) {
    window.postMessage({ tipo, ...payload }, location.origin);
  }

  function comoDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Não foi possível ler a imagem selecionada."));
      reader.readAsDataURL(file);
    });
  }
  function dimensoesVideo(file) {
    return new Promise((resolve,reject)=>{const video=document.createElement('video'),url=URL.createObjectURL(file),limpar=()=>{video.removeAttribute('src');video.load();URL.revokeObjectURL(url);},timer=setTimeout(()=>{limpar();reject(Error('Não foi possível ler o vídeo.'));},15000);video.preload='metadata';video.onloadedmetadata=()=>{const info={width:video.videoWidth,height:video.videoHeight,duration:video.duration};clearTimeout(timer);limpar();resolve(info);};video.onerror=()=>{clearTimeout(timer);limpar();reject(Error('Não foi possível ler o vídeo MP4.'));};video.src=url;});
  }

  async function preparar(event) {
    const { requestId, draft } = event.data;
    try {
      const file = draft?.file;
      if (!file || typeof file.size !== "number" || typeof file.slice !== "function") {
        throw new Error("Selecione a imagem novamente no painel.");
      }
      const video=file.type==='video/mp4',medidas=video?await dimensoesVideo(file):await createImageBitmap(file);
      const validation = EstudioStoryDraft.validar({
        mimeType: file.type,
        size: file.size,
        width: medidas.width,
        height: medidas.height,
        duration: medidas.duration,
        link: draft.link,
        buttonText: draft.buttonText,
        mention:draft.mention,
      });
      if(!video)medidas.close();
      if (!validation.ok) throw new Error(validation.errors.join(" "));

      const resultado = await chrome.runtime.sendMessage({
        tipo: "ESTUDIO_PREPARAR_STORY_COM_LINK",
        requestId, tabId: event.data.tabId, expectedUsername: event.data.expectedUsername, confirmAccount: event.data.confirmAccount,
        draft: {
          imageDataUrl: await comoDataUrl(file), mediaType:file.type,
          width:medidas.width,height:medidas.height,duration:medidas.duration,
          link: draft.link,
          buttonText: draft.buttonText,
          style: draft.style,
          mention:draft.mention,
        },
      });
      postar("ESTUDIO_STORY_PREPARAR_RESULT", { requestId, resultado });
    } catch (error) {
      postar("ESTUDIO_STORY_PREPARAR_RESULT", {
        requestId,
        resultado: { ok: false, published: false, note: error?.message || "Falha ao preparar o Story." },
      });
    }
  }

  // Miniatura pequena (108x192) do Story padrão para o popup da extensão.
  async function miniatura(file) {
    try {
      let fonte, fechar = () => {};
      if (file.type === 'video/mp4') {
        const video = document.createElement('video'), url = URL.createObjectURL(file);
        video.muted = true; video.preload = 'auto'; video.src = url;
        await new Promise((ok, no) => { const t = setTimeout(no, 8000); video.onloadeddata = () => { video.currentTime = Math.min(0.5, (video.duration || 1) / 2); }; video.onseeked = () => { clearTimeout(t); ok(); }; video.onerror = () => { clearTimeout(t); no(); }; });
        fonte = video; fechar = () => { video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url); };
      } else { fonte = await createImageBitmap(file); fechar = () => fonte.close(); }
      const c = document.createElement('canvas'); c.width = 108; c.height = 192;
      c.getContext('2d').drawImage(fonte, 0, 0, 108, 192); fechar();
      return c.toDataURL('image/jpeg', 0.7);
    } catch { return ''; }
  }
  // Guarda o Story configurado no painel como PADRÃO da extensão (o popup publica depois, na conta aberta).
  async function definirPadrao(event) {
    const { requestId, draft } = event.data;
    try {
      const file = draft?.file;
      if (!file || typeof file.size !== "number" || typeof file.slice !== "function") throw new Error("Selecione a mídia novamente no painel.");
      const video = file.type === 'video/mp4', medidas = video ? await dimensoesVideo(file) : await createImageBitmap(file);
      const validation = EstudioStoryDraft.validar({ mimeType: file.type, size: file.size, width: medidas.width, height: medidas.height, duration: medidas.duration, link: draft.link, buttonText: draft.buttonText, mention: draft.mention });
      if (!video) medidas.close();
      if (!validation.ok) throw new Error(validation.errors.join(" "));
      const resultado = await chrome.runtime.sendMessage({
        tipo: "ESTUDIO_STORY_PADRAO_SALVAR",
        padrao: {
          titulo: typeof draft.titulo === "string" ? draft.titulo.slice(0, 60) : "", imageDataUrl: await comoDataUrl(file), mediaType: file.type,
          width: medidas.width, height: medidas.height, duration: medidas.duration,
          link: draft.link, buttonText: draft.buttonText, style: draft.style, mention: draft.mention, thumb: await miniatura(file),
        },
      });
      postar("ESTUDIO_STORY_PADRAO_RESULT", { requestId, resultado });
    } catch (error) {
      postar("ESTUDIO_STORY_PADRAO_RESULT", { requestId, resultado: { ok: false, note: error?.message || "Não foi possível guardar o Story padrão." } });
    }
  }

  const receber = (event) => {
    try{if(!chrome.runtime.id)return;}catch{return;}
    if (event.source !== window || !origemPermitida || event.origin !== location.origin || !event.data) return;
    if (/^ESTUDIO_MAT_(LOCAL_PAIR|LOCAL_START|LOCAL_STATUS|LOCAL_CONTROL|STATUS|START|PAUSE|CANCEL|RESUME|GMAIL|GMAIL_OPEN|ZERNIO_OPEN|CONFIRM|OPEN|AUTO|CONTAS_CONECTADAS|CODIGOS_OPEN|EMAIL_ACCESS|EMAIL|TEMP_EMAIL)$/.test(event.data.tipo || "") && typeof event.data.requestId === "string") {
      const {tipo,requestId,ownerKey,jobId,config,senha,codigo,tabId,confirmado,confirmarLista,zernioPlan,limite,acao,filaId} = event.data;
      const ativo = event.data.ativo === true, emailSeguranca = typeof event.data.emailSeguranca === "string" ? event.data.emailSeguranca.slice(0, 120) : "";
      // Only plain strings reach the worker; extra fields in list items are dropped.
      const contas = Array.isArray(event.data.contas) && event.data.contas.length <= 50   // mesmo teto do maturador-cadastro.js
        ? event.data.contas.map(c => ({email: typeof c?.email === "string" ? c.email.slice(0, 254) : "", username: typeof c?.username === "string" ? c.username.slice(0, 40) : "", senha: typeof c?.senha === "string" ? c.senha.slice(0, 200) : "", pulaLogin: c?.pulaLogin === true, ...(c?.hydra === true ? { hydra: true } : {}), ...(c?.tempTf === true ? { tempTf: true } : {})}))
        : undefined;
      chrome.runtime.sendMessage({tipo,ownerKey,jobId,config,senha,codigo,tabId,confirmado,limite,acao,filaId,indice:event.data.indice,email:typeof event.data.email==='string'?event.data.email.slice(0,254):undefined,preparado:event.data.preparado===true,pedirNovoCodigo:event.data.pedirNovoCodigo===true,respostasApi:Array.isArray(event.data.respostasApi)?event.data.respostasApi.slice(0,20):undefined,contas,zernioPlan,ativo,emailSeguranca,confirmarLista:confirmarLista === true,provedor:['gmail','outlook','hotmail'].includes(event.data.provedor)?event.data.provedor:'gmail'}).then(
        resultado => postar("ESTUDIO_MAT_RESULT", {requestId,resultado}),
        () => postar("ESTUDIO_MAT_RESULT", {requestId,resultado:{ok:false,nota:"A extensão foi desconectada. Recarregue o Estúdio e o Instagram."}})
      ); return;
    }
    if (event.data.tipo === "ESTUDIO_COMPANION_PING") {
      postar("ESTUDIO_COMPANION_PONG", { versao: VERSAO });
      return;
    }
    if (event.data.tipo === "ESTUDIO_STORY_DIAGNOSTICAR" && typeof event.data.requestId === "string") {
      chrome.runtime.sendMessage({tipo:"ESTUDIO_DIAGNOSTICAR_INSTAGRAM",expectedUsername:event.data.expectedUsername,tabId:event.data.tabId,marcar:event.data.marcar===true,listarContas:event.data.listarContas===true,perfilOrigem:typeof event.data.perfilOrigem==='string'?event.data.perfilOrigem.slice(0,31):undefined}).then(
        resultado=>postar("ESTUDIO_STORY_DIAGNOSTICO_RESULT",{requestId:event.data.requestId,resultado}),
        e=>postar("ESTUDIO_STORY_DIAGNOSTICO_RESULT",{requestId:event.data.requestId,resultado:{ok:false,note:e.message}})
      ); return;
    }
    if (event.data.tipo === "ESTUDIO_STORY_DEFINIR_PADRAO" && typeof event.data.requestId === "string") {
      definirPadrao(event);
      return;
    }
    if (event.data.tipo === "ESTUDIO_STORY_COFRE_LISTAR" && typeof event.data.requestId === "string") {
      // Só o necessário para o Estúdio saber que a conta publica sem aba: usuário, link e seleção.
      chrome.runtime.sendMessage({ tipo: "ESTUDIO_CONTAS_LISTAR" }).then(
        (r) => postar("ESTUDIO_STORY_COFRE_RESULT", { requestId: event.data.requestId, resultado: { ok: true, contas: (r?.contas || []).map((c) => ({ usuario: c.username, temLink: !!c.temLink, selecionada: !!c.selecionada })), selecionada: r?.selecionada || "" } }),
        (e) => postar("ESTUDIO_STORY_COFRE_RESULT", { requestId: event.data.requestId, resultado: { ok: false, contas: [], note: e?.message || "Cofre de contas indisponível." } }),
      );
      return;
    }
    if (event.data.tipo === "ESTUDIO_STORY_PREPARAR" && typeof event.data.requestId === "string") {
      preparar(event);
      return;
    }
    if (event.data.tipo === "ESTUDIO_STORY_PUBLICAR" && typeof event.data.requestId === "string") {
      chrome.runtime.sendMessage({ tipo: "ESTUDIO_PUBLICAR_STORY", draftId:event.data.draftId, confirmAccount:event.data.confirmAccount }).then(
        (resultado) => postar("ESTUDIO_STORY_PUBLICAR_RESULT", { requestId: event.data.requestId, resultado }),
        (error) => postar("ESTUDIO_STORY_PUBLICAR_RESULT", {
          requestId: event.data.requestId,
          resultado: { ok: false, published: false, note: error?.message || "Falha ao solicitar publicação." },
        }),
      );
    }
    const prospect = { ESTUDIO_PROSPECT_ALVOS: "ESTUDIO_PROSPECT_ALVOS_RESULT", ESTUDIO_PROSPECT_ENVIAR: "ESTUDIO_PROSPECT_ENVIAR_RESULT" }[event.data.tipo];
    if (prospect && typeof event.data.requestId === "string") {
      const d = event.data.dados || {};
      const dados = { link: String(d.link || "").slice(0, 300), curtidas: d.curtidas !== false, comentarios: d.comentarios !== false, limite: Number(d.limite) || 100, pk: String(d.pk || "").slice(0, 30), texto: String(d.texto || "").slice(0, 900) };
      chrome.runtime.sendMessage({ tipo: event.data.tipo, conta: String(event.data.conta || "").slice(0, 40), dados }).then(
        resultado => postar(prospect, { requestId: event.data.requestId, resultado }),
        e => postar(prospect, { requestId: event.data.requestId, resultado: { ok: false, note: e?.message || "A extensão foi desconectada." } }),
      );
      return;
    }
    const scheduled = {
      ESTUDIO_STORY_AGENDAR:["ESTUDIO_AGENDAR_STORY","ESTUDIO_STORY_AGENDAR_RESULT"],
      ESTUDIO_STORY_LISTAR_AGENDADOS:["ESTUDIO_LISTAR_STORIES_AGENDADOS","ESTUDIO_STORY_AGENDADOS_RESULT"],
      ESTUDIO_STORY_CANCELAR_AGENDADO:["ESTUDIO_CANCELAR_STORY_AGENDADO","ESTUDIO_STORY_CANCELAR_RESULT"],
    }[event.data.tipo];
    if(scheduled && typeof event.data.requestId === "string") {
      chrome.runtime.sendMessage({tipo:scheduled[0],draftId:event.data.draftId,when:event.data.when,ownerKey:event.data.ownerKey,jobId:event.data.jobId,repeatEveryMs:event.data.repeatEveryMs,campaignId:event.data.campaignId,campaignName:event.data.campaignName}).then(
        resultado=>postar(scheduled[1],{requestId:event.data.requestId,resultado}),
        error=>postar(scheduled[1],{requestId:event.data.requestId,resultado:{ok:false,note:error.message}})
      );
    }
  };
  window.addEventListener('message',receber);
  globalThis.__ESTUDIO_BRIDGE__={dispose:()=>{observadorTema?.disconnect();window.removeEventListener?.('message',receber);}};
})();
