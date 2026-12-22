// Instagram session stays in Chrome. Never send credentials to the platform.
(() => {
  const API = "https://i.instagram.com";
  const RULE = 88771;
  const USER_AGENT = "Instagram 449.0.0.52.84 Android (34/14; 480dpi; 1344x2992; Google/google; Pixel 8 Pro; husky; husky; en_US; 1079242191)";
  const clean = value => String(value || "").replace(/^@/, "").toLowerCase();
  const storageKey = (tabId, draftId) => `story-transport-${tabId}-${draftId}`;
  const cookie = name => chrome.cookies.get({ url: "https://www.instagram.com/", name });

  // Conta do cofre: a sessão vem do armazenamento da extensão, não do navegador.
  // É por aqui que publicar deixa de exigir conta logada e aba do Instagram.
  async function contaPreferida(expected) {
    const alvo = clean(expected);
    if (alvo) return alvo;
    try { return clean(await globalThis.EstudioContaCofre?.selecionada?.()); } catch { return ""; }
  }

  async function session(prefer) {
    const cofre = globalThis.EstudioContaCofre, alvo = await contaPreferida(prefer);
    if (cofre && alvo) {
      try { const s = await cofre.sessao(alvo); if (s?.headers) return { ...s, origem: "cofre" }; } catch { /* cai para a sessão do navegador */ }
    }
    const [auth, uid, csrf, saved] = await Promise.all([cookie("sessionid"), cookie("ds_user_id"), cookie("csrftoken"), chrome.storage.local.get("storyDeviceId")]);
    if (!auth?.value || !uid?.value) throw Error(alvo
      ? "Não encontrei a sessão de @" + alvo + " no cofre, e o Instagram não está logado neste Chrome. Abra Contas do cofre e adicione a sessão desta conta."
      : "Nenhuma conta no cofre e o Instagram não está logado neste Chrome. Abra Hydra Scale → Contas do cofre e adicione a sessão da conta.");
    let deviceId = saved.storyDeviceId;
    if (!deviceId) { deviceId = crypto.randomUUID(); await chrome.storage.local.set({ storyDeviceId: deviceId }); }
    await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [RULE], addRules: [{
      id: RULE, priority: 1,
      condition: { urlFilter: "||i.instagram.com/", initiatorDomains: [chrome.runtime.id], resourceTypes: ["xmlhttprequest"] },
      action: { type: "modifyHeaders", requestHeaders: [{ header: "User-Agent", operation: "set", value: USER_AGENT }] },
    }] });
    return {
      uid: uid.value, deviceId, origem: "navegador",
      headers: {
        Authorization: "Bearer IGT:2:" + btoa(JSON.stringify({ ds_user_id: uid.value, sessionid: auth.value, should_use_header_over_cookies: true })),
        "X-IG-App-ID": "567067343352427", "X-IG-Capabilities": "3brTv10=", "X-IG-WWW-Claim": "0",
        "X-IG-Device-ID": deviceId, "X-CSRFToken": csrf?.value || "", "Accept-Language": "pt-BR,en-US;q=0.8",
      },
    };
  }

  async function request(s, path, { data, form, blob, headers = {}, signal, timeoutMs = 18000 } = {}) {
    if (!/^\/(api\/v1\/|rupload_igphoto\/|rupload_igvideo\/)/.test(path)) throw Error("Rota de Story inválida.");
    const body = blob || (form ? new URLSearchParams(form) : data ? new URLSearchParams({ signed_body: "SIGNATURE." + JSON.stringify({ _uid: s.uid, _uuid: s.deviceId, ...data }) }) : undefined);
    const response = await fetch(API + path, {
      method: body ? "POST" : "GET", credentials: "omit", redirect: "error",
      headers: { ...s.headers, ...(form ? { "content-type": "application/x-www-form-urlencoded" } : {}), ...headers }, body, signal: signal || AbortSignal.timeout(timeoutMs),
    });
    let result;
    try { result = await response.json(); } catch { throw Error(`O Instagram retornou uma resposta inesperada (${response.status}).`); }
    if (!response.ok || result.status === "fail") {
      const message = typeof result.message === "string" ? result.message.slice(0, 180) : "Solicitação não aceita";
      const error = Error(`Instagram (${response.status}): ${message}`);
      error.rejected = true;
      if(/challenge_required|checkpoint_required/i.test(message)||result.challenge)error.codigo='IG_CHECKPOINT';
      throw error;
    }
    return result;
  }

  async function checkAccount(s, expected) {
    if (!clean(expected)) throw Error("Selecione a conta do Instagram no Estúdio.");
    let result;try{result=await request(s, "/api/v1/accounts/current_user/?edit=true");}catch(e){if(!globalThis.EstudioInstagramSession)throw e;result=await EstudioInstagramSession.read("/api/v1/accounts/current_user/?edit=true",{actor:s.uid});}
    if (!result.user?.username || clean(result.user.username) !== clean(expected) || String(result.user.pk || result.user.pk_id) !== s.uid) {
      throw Error("A conta conectada mudou. Confira a conta e teste a conexão novamente.");
    }
    return result.user.username;
  }

  function validateDraft(draft) {
    // Story sem link: quando o Instagram não libera o sticker de link para a conta,
    // a imagem ainda é publicada (e o destaque criado). O link fica para depois.
    const semLink = draft?.semLink === true;
    let url = null;
    if (!semLink) {
      url = new URL(draft.link);
      if (url.protocol !== "https:" || url.username || url.password) throw Error("Informe um link HTTPS válido.");
      if (!draft.buttonText?.trim() || draft.buttonText.trim().length > 30) throw Error("Informe um texto de até 30 caracteres.");
      const g = draft.geometry;
      if (!g || ![g.x, g.y, g.width, g.height].every(Number.isFinite) || g.width <= 0 || g.height <= 0 || g.x - g.width / 2 < 0 || g.x + g.width / 2 > 1 || g.y - g.height / 2 < 0 || g.y + g.height / 2 > 1) {
        throw Error("O botão precisa ficar inteiro dentro do Story.");
      }
    }
    const video=draft.mediaType==='video/mp4';
    if (!new RegExp(video?'^data:video/mp4;base64,':'^data:image/jpeg;base64,').test(draft.imageDataUrl || "")) throw Error(video?"Selecione um vídeo MP4.":"Selecione uma imagem JPEG.");
    if(video&&(!Number.isFinite(draft.duration)||draft.duration<=0||draft.duration>60||!Number.isFinite(draft.width)||!Number.isFinite(draft.height)))throw Error('Vídeo inválido ou acima de 60 segundos.');
    if(draft.mention){const m=draft.mention;if(!/^[a-z0-9._]{1,30}$/i.test(String(m.username||'').replace(/^@/,'')))throw Error('Informe um @usuário válido para a menção.');if(![m.x,m.y,m.width,m.height].every(Number.isFinite)||m.width<=0||m.height<=0||m.x-m.width/2<0||m.x+m.width/2>1||m.y-m.height/2<0||m.y+m.height/2>1)throw Error('A menção precisa ficar inteira dentro do Story.');}
    return url ? url.href : "";
  }

  async function prepare(tabId, msg) {
    const draft = msg.draft;
    const link = validateDraft(draft);
    const s = await session(msg.expectedUsername);
    const username = await checkAccount(s, msg.expectedUsername);
    if (link) {
      const validation = await request(s, "/api/v1/media/validate_reel_url/", { data: { url: link } });
      if (validation.is_valid === false || validation.valid === false) throw Error("O Instagram não aceitou este link.");
    }
    let mention=null;
    if(draft.mention){const target=clean(draft.mention.username);const result=await request(s,`/api/v1/users/${encodeURIComponent(target)}/usernameinfo/`);const uid=String(result.user?.pk||result.user?.pk_id||'');if(!/^\d+$/.test(uid)||clean(result.user?.username)!==target)throw Error('Não foi possível identificar o perfil da menção. Confira o @usuário.');mention={...draft.mention,username:target,userId:uid};}
    const blob = await (await fetch(draft.imageDataUrl)).blob();
    const video=draft.mediaType==='video/mp4';
    if (blob.size > (video?30:8) * 1024 * 1024) throw Error(video?"O vídeo ultrapassa 30 MB.":"A imagem preparada ultrapassa 8 MB.");
    const uploadId = String(Date.now());
    const entity = `${uploadId}_0_${Math.floor(Math.random() * 9e9 + 1e9)}`;
    const ruploadParams={ upload_id: uploadId, media_type: video?"2":"1", xsharing_user_ids: video?JSON.stringify([s.uid]):"[]", retry_context: JSON.stringify({ num_step_auto_retry: 0, num_reupload: 0, num_step_manual_retry: 0 }) };
    if(video)Object.assign(ruploadParams,{extract_cover_frame:"1",content_tags:"has-overlay",for_album:"1",upload_media_duration_ms:String(Math.round(draft.duration*1000)),upload_media_width:String(draft.width),upload_media_height:String(draft.height)});
    const uploadHeaders={"X-Instagram-Rupload-Params":JSON.stringify(ruploadParams),...(video?{"X_FB_VIDEO_WATERFALL_ID":crypto.randomUUID()}:{})};
    if(video)await request(s,`/rupload_igvideo/${entity}`,{headers:uploadHeaders,timeoutMs:30000});
    const upload = await request(s, `/${video?'rupload_igvideo':'rupload_igphoto'}/${entity}`, { blob, timeoutMs: video?120000:30000, headers: {
      "Content-Type": "application/octet-stream", "X-Entity-Type": video?"video/mp4":"image/jpeg", "X-Entity-Name": entity,
      "X-Entity-Length": String(blob.size), Offset: "0",
      ...uploadHeaders,
    } });
    if (upload.upload_id && String(upload.upload_id) !== uploadId) throw Error("O Instagram não confirmou o recebimento da mídia.");
    // Story de vídeo: o Instagram aceita o configure sem capa, mas descarta o Story depois. A capa vai com o mesmo upload_id.
    if (video) {
      if (!/^data:image\/jpeg;base64,/.test(draft.coverDataUrl || "")) throw Error("Recarregue a aba do Instagram depois de atualizar a extensão (falta a capa do vídeo).");
      const cover = await (await fetch(draft.coverDataUrl)).blob(), coverEntity = `${uploadId}_0_${Math.floor(Math.random() * 9e9 + 1e9)}`;
      const coverUpload = await request(s, `/rupload_igphoto/${coverEntity}`, { blob: cover, timeoutMs: 30000, headers: {
        "Content-Type": "application/octet-stream", "X-Entity-Type": "image/jpeg", "X-Entity-Name": coverEntity, "X-Entity-Length": String(cover.size), Offset: "0",
        "X-Instagram-Rupload-Params": JSON.stringify({ upload_id: uploadId, media_type: "2", xsharing_user_ids: "[]", image_compression: JSON.stringify({ lib_name: "moz", lib_version: "3.1.m", quality: "80" }), retry_context: JSON.stringify({ num_step_auto_retry: 0, num_reupload: 0, num_step_manual_retry: 0 }) }),
      } });
      if (coverUpload.upload_id && String(coverUpload.upload_id) !== uploadId) throw Error("O Instagram não confirmou a capa do vídeo.");
    }
    const key = storageKey(tabId, msg.draftId);
    await chrome.storage.local.set({ [key + "-image"]: { draft: { ...draft, link }, createdAt: Date.now() } });
    await chrome.storage.session.set({ [key]: { uploadId, username, uid: s.uid, link, semLink: !link, text: draft.buttonText.trim(), highlightTitle: String(draft.highlight || draft.tituloDestaque || "").trim().slice(0, 16), highlightCover: /^data:image\/jpeg;base64,/.test(String(draft.highlightCover || "")) ? draft.highlightCover : "", geometry: draft.geometry,mention,mediaType:draft.mediaType||'image/jpeg',width:draft.width||1080,height:draft.height||1920,duration:draft.duration||0, createdAt: Date.now(), status: "prepared" } });
    return { ok: true, prepared: true, published: false, username, linkValidated: !!link, imageUploaded: true,mentionUsername:mention?.username||null };
  }

  function linkInMedia(media, link) {
    const candidates = [media?.tap_models, media?.story_link_stickers, media?.story_cta].filter(Array.isArray).flat();
    return candidates.some(item => {
      const values = [item.url, item.story_link?.url, ...(item.links || []).map(l => l.webUri)];
      return values.some(value => { try { return new URL(value).href === new URL(link).href; } catch { return false; } });
    });
  }

  function mentionInMedia(media,mention){return ['reel_mentions','story_mentions','tap_models'].some(k=>{let values=media?.[k];if(typeof values==='string'){try{values=JSON.parse(values);}catch{return false;}}return Array.isArray(values)&&values.some(m=>(k!=='tap_models'||m.type==='mention')&&String(m.user_id||m.user?.pk||m.user?.id||'')===String(mention.userId));});}
  // O create_reel às vezes responde 200 sem criar o destaque, e às vezes cria sem
  // devolver o id. Antes de repetir, confere a bandeja para não duplicar o destaque.
  async function destaquesDaConta(s) {
    const tray = await request(s, `/api/v1/highlights/${encodeURIComponent(s.uid)}/highlights_tray/`);
    return [...(tray?.tray || []), ...(tray?.highlights || [])].filter(Boolean);
  }
  const mesmoTitulo = (item, titulo) => String(item?.title || "").trim().toLowerCase() === String(titulo || "").trim().toLowerCase();
  // Capa personalizada do destaque: sobe a foto escolhida e aplica no destaque já criado.
  // Sem isso o Instagram usa a própria imagem do Story como capa em toda conta.
  async function aplicarCapaDestaque(s, destaqueId, dataUrl) {
    if (!/^data:image\/jpeg;base64,/.test(String(dataUrl || ""))) return { ok: false, erro: "capa inválida" };
    const id = String(destaqueId).split("_")[0];
    if (!/^\d+$/.test(id)) return { ok: false, erro: "destaque sem id" };
    const blob = await (await fetch(dataUrl)).blob();
    if (blob.size > 8 * 1024 * 1024) return { ok: false, erro: "capa acima de 8 MB" };
    const uploadId = String(Date.now());
    const entity = `${uploadId}_0_${Math.floor(Math.random() * 9e9 + 1e9)}`;
    await request(s, `/rupload_igphoto/${entity}`, { blob, timeoutMs: 30000, headers: {
      "Content-Type": "application/octet-stream", "X-Entity-Type": "image/jpeg", "X-Entity-Name": entity, "X-Entity-Length": String(blob.size), Offset: "0",
      "X-Instagram-Rupload-Params": JSON.stringify({ upload_id: uploadId, media_type: "1", image_compression: JSON.stringify({ lib_name: "moz", lib_version: "3.1.m", quality: "80" }) }),
    } });
    await request(s, `/api/v1/highlights/highlight:${id}/edit_reel/`, { form: {
      source: "self_profile", creation_id: String(Date.now()), _uid: s.uid, _uuid: s.deviceId,
      cover: JSON.stringify({ upload_id: uploadId, crop_rect: "[0.0,0.0,1.0,1.0]" }),
    }, timeoutMs: 20000 });
    return { ok: true };
  }
  async function criarDestaque(s, mediaId, titulo) {
    const bruto = String(mediaId).split("_")[0];
    let ultimoErro = "";
    for (let tentativa = 1; tentativa <= 3; tentativa++) {
      if (tentativa === 1) await new Promise(ok => setTimeout(ok, 4500 + Math.floor(Math.random() * 2000)));
      else await new Promise(ok => setTimeout(ok, 6000));
      try {
        const hl = await request(s, "/api/v1/highlights/create_reel/", {
          form: {
            source: "self_profile",
            creation_id: String(Date.now()) + String(tentativa),
            _uid: s.uid,
            cover: JSON.stringify({ media_id: bruto }),
            title: titulo,
            media_ids: JSON.stringify([bruto]),
          },
          timeoutMs: 20000,
        });
        const reel = hl?.reel || hl;
        const id = String(reel?.id || reel?.pk || "");
        if (id) return { ok: true, id, titulo, tentativas: tentativa };
        ultimoErro = "O Instagram aceitou o pedido, mas não devolveu o destaque.";
      } catch (error) {
        ultimoErro = error.message;
        // Checkpoint/sessão derrubada: repetir não resolve.
        if (/challenge|checkpoint|login_required/i.test(String(error.message || ""))) break;
      }
      try {
        const achado = (await destaquesDaConta(s)).find(item => mesmoTitulo(item, titulo));
        if (achado) return { ok: true, id: String(achado.id || achado.pk || ""), titulo, tentativas: tentativa, verificado: true };
      } catch { /* bandeja indisponível: tenta de novo */ }
    }
    return { ok: false, erro: ultimoErro || "O Instagram não confirmou o destaque.", titulo };
  }

  async function publish(tabId, msg) {
    const key = storageKey(tabId, msg.draftId);
    const saved = (await chrome.storage.session.get(key))[key];
    if (!saved || saved.status !== "prepared" || Date.now() - saved.createdAt > 60 * 60 * 1000) throw Error("Prepare e confira o Story novamente antes de publicar.");
    const s = await session(saved.username);
    await checkAccount(s, saved.username);
    if (s.uid !== saved.uid || clean(msg.expectedUsername) !== clean(saved.username)) throw Error("A conta do rascunho mudou.");
    saved.status = "sending";
    await chrome.storage.session.set({ [key]: saved });
    const sticker = saved.link ? { ...saved.geometry, z: 0, rotation: 0, type: "story_link", is_sticker: true, selected_index: 0, tap_state: 0, tap_state_str_id: "link_sticker_default", link_type: "web", url: saved.link, link_title: saved.text, display_url: saved.text } : null;
    // Mention metadata follows photo_configure_to_story in the upstream implementation:
    // https://github.com/subzeroid/instagrapi/blob/master/instagrapi/mixins/photo.py
    const mention=saved.mention?{x:saved.mention.x,y:saved.mention.y,width:saved.mention.width,height:saved.mention.height,z:0,rotation:0,type:'mention',user_id:saved.mention.userId,is_sticker:false,display_type:'mention_username'}:null;
    const tapModels=[sticker,mention].filter(Boolean);
    let result;
    try {
      const video=saved.mediaType==='video/mp4',timestamp=String(Math.floor(Date.now()/1000));
      const data={upload_id:saved.uploadId,source_type:video?'3':'4',configure_mode:'1',creation_surface:'camera',capture_type:'normal',client_timestamp:timestamp,timezone_offset:String(-new Date().getTimezoneOffset()*60),original_media_type:video?'video':'photo',...(sticker?{story_sticker_ids:'link_sticker_default'}:{}),...(tapModels.length?{tap_models:JSON.stringify(tapModels)}:{}),...(mention?{reel_mentions:JSON.stringify([mention])}:{})};
      if(video)Object.assign(data,{length:saved.duration,clips:[{length:saved.duration,source_type:'3',camera_position:'back'}],video_result:'',has_original_sound:'1',audio_muted:false,poster_frame_index:0,media_transformation_info:JSON.stringify({width:String(saved.width),height:String(saved.height),x_transform:'0',y_transform:'0',zoom:'1.0',rotation:'0.0',background_coverage:'0.0'}),extra:{source_width:saved.width,source_height:saved.height}});
      else Object.assign(data,{edits:{crop_original_size:[1080,1920],crop_center:[0,0],crop_zoom:1},extra:{source_width:1080,source_height:1920}});
      for(let attempt=0;attempt<(video?12:1);attempt++){
        try{result=await request(s,video?'/api/v1/media/configure_to_story/?video=1':'/api/v1/media/configure_to_story/',{timeoutMs:30000,data});break;}
        catch(e){if(!video||!/Transcode not finished yet/i.test(e.message)||attempt===11)throw e;await new Promise(resolve=>setTimeout(resolve,5000));}
      }
    } catch (error) {
      saved.status = error.rejected ? "rejected" : "uncertain";
      await chrome.storage.session.set({ [key]: saved });
      return { ok: false, published: false, uncertain: !error.rejected, note: error.rejected ? error.message : "O envio não foi confirmado. Confira seus Stories antes de repetir." };
    }
    const media = result.media;
    const id = media?.id || media?.pk;
    saved.status = id ? "published" : "uncertain";
    saved.mediaId = id;
    await chrome.storage.session.set({ [key]: saved });
    if (!id) return { ok: false, published: false, uncertain: true, note: "O Instagram recebeu a solicitação sem retornar o Story. Confira o perfil antes de repetir." };
    // O configure devolver um id não garante que o Story ficou no ar (o Instagram pode descartar depois).
    // Só conta como publicado quando o Story aparece na lista de Stories da própria conta.
    const mesmoId = item => String(item?.id || item?.pk || "").split("_")[0] === String(id).split("_")[0];
    const tentativas = saved.mediaType === "video/mp4" ? 12 : 5;
    let noAr = null, leituras = 0;
    for (let i = 0; i < tentativas && !noAr; i++) {
      if (i) await new Promise(resolve => setTimeout(resolve, 5000));
      try { const feed = await request(s, `/api/v1/feed/user/${encodeURIComponent(s.uid)}/story/`); leituras++; noAr = feed.reel?.items?.find(mesmoId) || null; } catch {}
    }
    await chrome.storage.local.set({ storyUltimoEnvio: { em: Date.now(), username: saved.username, mediaType: saved.mediaType, mediaId: String(id), apareceu: !!noAr, leituras } });
    if (!noAr) {
      saved.status = leituras ? "missing" : "uncertain";
      await chrome.storage.session.set({ [key]: saved });
      return leituras
        ? { ok: false, published: false, uncertain: false, naoApareceu: true, mediaId: String(id), note: "O Instagram aceitou o envio, mas o Story não apareceu na sua conta. Ele foi descartado pelo Instagram: espere alguns minutos e tente de novo (contas novas podem ter o link bloqueado)." }
        : { ok: false, published: false, uncertain: true, mediaId: String(id), note: "O Instagram recebeu o Story, mas não consegui conferir se ele está no ar. Abra seu perfil antes de repetir." };
    }
    let confirmedMedia = noAr;
    if (saved.link && !linkInMedia(confirmedMedia, saved.link) || saved.mention && !mentionInMedia(confirmedMedia, saved.mention)) {
      try { confirmedMedia = (await request(s, `/api/v1/media/${encodeURIComponent(id)}/info/`)).items?.[0] || confirmedMedia; } catch {}
    }
    const linkVerified = saved.link ? linkInMedia(confirmedMedia, saved.link) : null;
    const mentionVerified=saved.mention?mentionInMedia(confirmedMedia,saved.mention):null;
    // Destaque: só depois de o Story aparecer, com o mesmo media_id, como o Instagram exige.
    const destaque = saved.highlightTitle ? await criarDestaque(s, id, saved.highlightTitle) : null;
    // Capa personalizada (foto diferente por conta) aplicada no destaque recém-criado.
    const capaDestaque = destaque?.ok && saved.highlightCover
      ? await aplicarCapaDestaque(s, destaque.id, saved.highlightCover).catch(e => ({ ok: false, erro: String(e.message || e).slice(0, 100) }))
      : null;
    await chrome.storage.local.remove(key + "-image");
    const nota = !saved.link
      ? "O Instagram confirmou o Story com a figurinha do link desenhada na imagem. Esta conta ainda não liberou o sticker clicável do Instagram; o botão continua visível no Story."
      : saved.mention && !mentionVerified
        ? 'O Instagram confirmou o Story. Confira o link e a menção no visualizador; a menção ainda não foi confirmada na leitura.'
        : linkVerified
          ? (saved.mention ? 'O Instagram confirmou o Story, o link e a menção.' : "O Instagram confirmou o Story e o link clicável.")
          : "O Instagram confirmou o Story. Confira o link no visualizador antes de considerar o teste concluído.";
    const notaDestaque = (destaque && !destaque.ok
      ? ` O Story está no ar, mas o destaque "${destaque.titulo}" não foi criado: ${destaque.erro}`
      : destaque?.ok
        ? ` Destaque "${destaque.titulo}" criado${destaque.verificado ? " e confirmado na conta" : ""}.`
        : "") + (capaDestaque && !capaDestaque.ok
          ? ` A capa personalizada não foi aplicada: ${capaDestaque.erro}.`
          : capaDestaque?.ok ? " Capa personalizada aplicada no destaque." : "");
    return { ok: true, published: true, mediaId: String(id), linkVerified, mentionVerified, semLink: !saved.link, destaque, capaDestaque, note: nota + notaDestaque };
  }

  const busy = new Set();
  const exclusive = fn => async (tabId, msg) => {
    const key = storageKey(tabId, msg.draftId);
    if (busy.has(key)) throw Error("Já existe uma operação em andamento para este Story.");
    busy.add(key);
    try { return await fn(tabId, msg); } finally { busy.delete(key); }
  };
  async function getPrepared(tabId, draftId) {
    // O preparo pode ter sido feito pelo job da rotina ("routine"), pelo agendador
    // ("schedule") ou pela aba. Procura nas três chaves antes de recusar: antes a
    // repetição do Story falhava porque preparo e agendamento usavam nomes diferentes.
    const chaves = [storageKey(tabId, draftId), storageKey("routine", draftId), storageKey("schedule", draftId)];
    let saved = null, image = null;
    for (const k of chaves) {
      const s = (await chrome.storage.session.get(k))[k];
      if (!s) continue;
      const i = (await chrome.storage.local.get(k + "-image"))[k + "-image"];
      if (s.status === "prepared" && i?.draft) { saved = s; image = i; break; }
      if (!saved) { saved = s; image = i; }
    }
    if (saved?.status !== "prepared" || !image?.draft || Date.now() - saved.createdAt > 3600000) throw Error("Prepare e confira o Story novamente antes de agendar.");
    return { ...saved, draft: image.draft };
  }
  async function markScheduled(tabId, draftId) {
    for (const k of [storageKey(tabId, draftId), storageKey("routine", draftId), storageKey("schedule", draftId)]) {
      const saved = (await chrome.storage.session.get(k))[k];
      if (saved?.status === "prepared") await chrome.storage.session.set({ [k]: { ...saved, status: "scheduled" } });
      await chrome.storage.local.remove(k + "-image");
    }
  }
  async function identity(expected){const s=await session(expected);let result;try{result=await request(s,'/api/v1/accounts/current_user/?edit=true');}catch(e){if(!globalThis.EstudioInstagramSession)throw e;result=await EstudioInstagramSession.read('/api/v1/accounts/current_user/?edit=true',{actor:s.uid});}const u=result.user;if(!u?.username||String(u.pk||u.pk_id)!==s.uid)throw Error('Sessão do Instagram não confirmada.');if(expected&&clean(u.username)!==clean(expected))throw Error('A conta conectada mudou. Confira o perfil antes de continuar.');return {username:clean(u.username),userId:s.uid,biography:u.biography,accountType:u.account_type,nome:String(u.full_name||'').slice(0,80),fotoUrl:/^https:\/\/[^/]*(?:cdninstagram\.com|fbcdn\.net)\//.test(String(u.profile_pic_url||''))?String(u.profile_pic_url):'',checkedAt:Date.now(),temLink:!!(u.is_business||u.is_professional||u.show_link_sticker||u.link_sticker_available)};}
  const dmLocks=new Set();
  async function selfMessage(operationId,expected,text){
    if(!/^[a-z0-9-]{1,100}$/i.test(operationId)||!text?.trim()||text.length>400)throw Error('Mensagem de teste inválida.');
    const key='estudio-self-dm-'+operationId;if(dmLocks.has(key))return {ok:false,uncertain:true,note:'Envio da mensagem já iniciado.'};dmLocks.add(key);
    try{const old=(await chrome.storage.local.get(key))[key];if(old){if(old.username!==clean(expected))throw Error('Esta mensagem pertence a outra conta.');return old.result||{ok:false,uncertain:true,note:'Envio anterior sem confirmação. Não será repetido.'};}
      const s=await session(expected);await checkAccount(s,expected);const token=String(Date.now())+String(Math.floor(Math.random()*1e6)).padStart(6,'0');await chrome.storage.local.set({[key]:{status:'sending',username:clean(expected),createdAt:Date.now()}});
      let result;try{
        const body=new URLSearchParams({_uid:s.uid,_uuid:s.deviceId,action:'send_item',text:text.trim(),recipient_users:JSON.stringify([[s.uid]]),client_context:token,mutation_token:token,offline_threading_id:token,send_attribution:'inbox',is_shh_mode:'0',device_id:s.deviceId});
        const res=await fetch(API+'/api/v1/direct_v2/threads/broadcast/text/',{method:'POST',credentials:'omit',redirect:'error',headers:s.headers,body,signal:AbortSignal.timeout(18000)});const data=await res.json();const id=data.payload?.item_id||data.payload?.id;
        result=res.ok&&data.status==='ok'&&id?{ok:true,itemId:String(id),threadId:data.payload?.thread_id?String(data.payload.thread_id):null,note:'Mensagem confirmada na própria conta.'}:{ok:false,uncertain:!res.ok?res.status>=500:true,note:'O Instagram não confirmou a mensagem para você. Não haverá repetição automática.'};
      }catch{result={ok:false,uncertain:true,note:'Envio da mensagem sem confirmação. Confira o Direct; não será reenviado.'};}
      await chrome.storage.local.set({[key]:{status:result.ok?'sent':'uncertain',username:clean(expected),result,createdAt:Date.now()}});return result;
    }finally{dmLocks.delete(key);}
  }
  async function profileArchiveRead(d){
    const s=await session();if(d.actor&&d.actor!==s.uid)throw Error('A conta do Instagram mudou. A captura foi interrompida.');
    const username=clean(d.username);if(!/^[a-z0-9._]{1,30}$/.test(username))throw Error('Informe um @usuário válido.');
    if(d.section==='finish'){await globalThis.EstudioInstagramSession?.closeReelsPages({username,actor:s.uid});return {actor:s.uid};}
    if(d.section==='profile'){
      let u=null,erroPerfil;
      try{u=(await request(s,`/api/v1/users/${encodeURIComponent(username)}/usernameinfo/`)).user;}catch(e){erroPerfil=e;}
      if(!u||!/^\d+$/.test(String(u.pk||u.pk_id||u.id||''))){
        // Alternativa pela rota web (lida pela aba do Instagram) quando a rota do app não devolve a identificação.
        try{const w=globalThis.EstudioInstagramSession?await EstudioInstagramSession.read('/api/v1/users/web_profile_info/?username='+encodeURIComponent(username),{actor:s.uid}):null,wu=w?.data?.user||w?.user;if(wu&&clean(wu.username)===username)u={...(u||{}),username:wu.username,full_name:wu.full_name,biography:wu.biography,hd_profile_pic_url_info:{url:wu.profile_pic_url_hd||wu.profile_pic_url},pk:wu.id||wu.pk,media_count:wu.edge_owner_to_timeline_media?.count};}catch(e){erroPerfil||=e;}
      }
      if(!u)throw Error('O Instagram não confirmou este perfil.'+(erroPerfil?' '+erroPerfil.message:''));
      if(clean(u.username)!==username)throw Error('O Instagram não confirmou este perfil.');
      if(s.origem!=="cofre"&&(await cookie('ds_user_id'))?.value!==s.uid)throw Error('A conta mudou durante a captura.');
      return{actor:s.uid,perfil:{usuario:username,nome:String(u.full_name||''),bio:String(u.biography||''),fotoUrl:u.hd_profile_pic_url_info?.url||u.profile_pic_url||'',id:String(u.pk||u.pk_id||u.id||''),total:Number(u.media_count)||0}};
    }
    if(!/^\d+$/.test(d.userId||''))throw Error('Carregue o perfil primeiro.');
    const lerMidia=async id=>{
      const path='/api/v1/media/'+encodeURIComponent(id)+'/info/';
      if(globalThis.EstudioInstagramSession)try{return await EstudioInstagramSession.read(path,{actor:s.uid});}catch(e){if(['IG_ACTOR_CHANGED','IG_CHECKPOINT'].includes(e.codigo)||/conta.*mudou/i.test(e.message))throw e;}
      return request(s,path);
    };
    let r;
    if(d.section==='media'){
      if(!/^\d+(?:_\d+)?$/.test(d.mediaId||''))throw Error('Identificação da mídia inválida.');
      if(d.codigo&&globalThis.EstudioInstagramSession?.readReelFile){
        try{const info=await EstudioInstagramSession.read('/api/v1/media/'+encodeURIComponent(d.mediaId)+'/info/',{actor:s.uid});if(info.items?.some(m=>m.video_versions?.length||m.video_url))r=info;}catch(e){if(['IG_ACTOR_CHANGED','IG_CHECKPOINT'].includes(e.codigo))throw e;}
        r ||= await EstudioInstagramSession.readReelFile({username,userId:d.userId,actor:s.uid,mediaId:d.mediaId,code:d.codigo});
      }else r=await lerMidia(d.mediaId);
    }
    else if(d.section==='reels'){
      const form={target_user_id:d.userId,page_size:'50',include_feed_video:'true',...(d.cursor?{max_id:String(d.cursor)}:{})};
      const viaToken=()=>request(s,'/api/v1/clips/user/',{data:form});
      if(d.cursor?.startsWith('web:')&&globalThis.EstudioInstagramSession?.readReelsPage)r=await EstudioInstagramSession.readReelsPage({username,userId:d.userId,actor:s.uid,cursor:d.cursor});
      else if(globalThis.EstudioInstagramSession){
        try{r=await EstudioInstagramSession.read('/api/v1/clips/user/',{method:'POST',form,actor:s.uid});if(!Array.isArray(r?.items))throw Error('A rota web não retornou uma lista de Reels.');}
        catch(e){ // falha de rede na leitura pela aba: tenta pelo token da sessão antes de desistir
          if(['IG_ACTOR_CHANGED','IG_CHECKPOINT'].includes(e.codigo)||/conta.*mudou/i.test(e.message))throw e;
          let pageError;
          if(EstudioInstagramSession.readReelsPage)try{r=await EstudioInstagramSession.readReelsPage({username,userId:d.userId,actor:s.uid});}catch(err){if(['IG_ACTOR_CHANGED','IG_CHECKPOINT'].includes(err.codigo))throw err;pageError=err;}
          if(pageError)throw pageError;
          if(!r?.items)try{r=await viaToken();}catch(e2){if(e2.codigo==='IG_CHECKPOINT')throw e2;throw Error('A leitura dos Reels não foi concluída. '+(pageError?.message||e.message)+' / '+e2.message);}
        }
      } else r=await viaToken();
    }
    else{
      const q=new URLSearchParams({count:'50',...(d.cursor?{max_id:String(d.cursor)}:{})}),path=`/api/v1/feed/user/${d.userId}/?${q}`;
      try{r=await request(s,path);}
      catch(e){
        // A rota direta falhou: lê pela aba do Instagram já aberta, como a busca de perfil e os Reels.
        if(e.codigo==='IG_CHECKPOINT'||!globalThis.EstudioInstagramSession)throw e;
        try{r=await EstudioInstagramSession.read(path,{actor:s.uid});}
        catch(e2){if(['IG_ACTOR_CHANGED','IG_CHECKPOINT'].includes(e2.codigo))throw e2;throw Error('A leitura do Feed não foi concluída. '+e.message+' / '+e2.message);}
      }
    }
    if(!Array.isArray(r.items))throw Error('O Instagram não retornou uma listagem reconhecida. Nenhum conteúdo indisponível será incluído como concluído.');
    const posts=[];
    for(const item of r.items||[]){let m=item.media||item;const id=String(typeof m.pk==='string'?m.pk:typeof m.id==='string'?m.id.split('_')[0]:m.pk||m.id||'');if(!id)continue;if(d.section==='media'&&m.user?.pk&&String(m.user.pk)!==String(d.userId))throw Error('A mídia retornada pertence a outro perfil.');
      const videoMissing=a=>(Number(a.media_type)===2||a.is_video===true)&&!a.video_versions?.length&&!a.video_url;
      if((m.carousel_media||[m]).some(videoMissing)&&!(r._pagina&&m.pendente&&m.code)){try{const detail=await lerMidia(id);m=detail.items?.[0]||m;}catch(e){throw Object.assign(Error('Reel '+id+': '+e.message),{codigo:e.codigo});}}
      const midias=[];
      for(const a of m.carousel_media||[m]){const video=(a.video_versions?.length?a.video_versions:a.video_url?[{url:a.video_url}]:[]).slice().sort((a,b)=>(b.width||0)*(b.height||0)-(a.width||0)*(a.height||0))[0],foto=(a.image_versions2?.candidates||[]).slice().sort((a,b)=>(b.width||0)*(b.height||0)-(a.width||0)*(a.height||0))[0];if(video?.url)midias.push({url:video.url,tipo:'video'});else if(!videoMissing(a)&&foto?.url)midias.push({url:foto.url,tipo:'image'});}
      if((m.carousel_media||[m]).some(videoMissing)){if(r._pagina&&m.pendente&&m.code)midias.push({tipo:'video',url:null,pendente:true});else throw Error('Reel '+id+': o Instagram retornou a capa sem o arquivo de vídeo. A captura está incompleta.');}
      if(midias.length)posts.push({id,codigo:String(m.code||''),capa:(m.image_versions2?.candidates||[]).slice().sort((a,b)=>(b.width||0)*(b.height||0)-(a.width||0)*(a.height||0))[0]?.url||'',legenda:String(m.caption?.text||''),data:Number(m.taken_at)||0,tipo:'post',reel:d.section==='reels'||m.product_type==='clips',midias});
    }
    const cursor=String(r.next_max_id||r.paging_info?.max_id||''),more=!!(r.more_available??r.paging_info?.more_available??cursor);
    if(more&&!cursor)throw Error('O Instagram informou mais publicações, mas não liberou a continuação. Tente novamente mais tarde.');
    const atual=s.origem==="cofre"?null:await cookie('ds_user_id');if(atual&&atual.value!==s.uid)throw Error('A conta mudou durante a captura.');
    return{actor:s.uid,posts,more,cursor};
  }
  // Prospecção por engajamento: lê curtidas/comentários de um post/reel e envia DM 1 a 1 pela sessão do cofre.
  const ALFA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  function codigoParaId(codigo) { let n = 0n; for (const c of codigo) { const i = ALFA.indexOf(c); if (i < 0) throw Error("Link do post inválido."); n = n * 64n + BigInt(i); } return n.toString(); }
  function codigoDoLink(entrada) {
    const m = String(entrada || "").trim().match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]{5,40})/i) || String(entrada || "").trim().match(/^([\w-]{5,40})$/);
    if (!m) throw Error("Cole o link de um post ou reel do Instagram.");
    return m[1];
  }
  async function prospeccao(op, expected, d = {}) {
    const s = await session(expected);
    if (op === "alvos") {
      const codigo = codigoDoLink(d.link), id = codigoParaId(codigo), mapa = new Map();
      const add = (u, origem, texto) => { const pk = String(u?.pk || u?.pk_id || u?.id || ""); if (!/^\d+$/.test(pk) || pk === s.uid) return; const username = clean(u.username); if (!username) return; const x = mapa.get(pk) || { pk, username, nome: String(u.full_name || ""), origens: [], comentario: "" }; if (!x.origens.includes(origem)) x.origens.push(origem); if (texto && !x.comentario) x.comentario = String(texto).slice(0, 200); mapa.set(pk, x); };
      const limite = Math.max(1, Math.min(500, Number(d.limite) || 100)), erros = [];
      if (d.curtidas !== false) { try { const r = await request(s, `/api/v1/media/${id}/likers/`); for (const u of r.users || []) add(u, "curtida"); } catch (e) { erros.push("Curtidas: " + e.message); } }
      if (d.comentarios !== false) {
        try { let cursor = "", paginas = 0; do { const q = new URLSearchParams({ can_support_threading: "true", ...(cursor ? { min_id: cursor } : {}) }); const r = await request(s, `/api/v1/media/${id}/comments/?${q}`); for (const c of r.comments || []) add(c.user, "comentário", c.text); cursor = r.next_min_id ? (typeof r.next_min_id === "string" ? r.next_min_id : JSON.stringify(r.next_min_id)) : ""; paginas++; if (cursor) await new Promise(ok => setTimeout(ok, 1200 + Math.random() * 1500)); } while (cursor && mapa.size < limite && paginas < 10); }
        catch (e) { erros.push("Comentários: " + e.message); }
      }
      if (!mapa.size && erros.length) throw Error(erros.join(" "));
      return { ok: true, actor: s.uid, mediaId: id, alvos: [...mapa.values()].slice(0, limite), avisos: erros };
    }
    if (op === "enviar") {
      const pk = String(d.pk || ""), texto = String(d.texto || "").trim();
      if (!/^\d+$/.test(pk) || !texto || texto.length > 900) throw Error("Destinatário ou mensagem inválidos.");
      const token = String(Date.now()) + String(Math.floor(Math.random() * 1e6)).padStart(6, "0");
      const body = new URLSearchParams({ _uid: s.uid, _uuid: s.deviceId, action: "send_item", text: texto, recipient_users: JSON.stringify([[pk]]), client_context: token, mutation_token: token, offline_threading_id: token, send_attribution: "inbox", is_shh_mode: "0", device_id: s.deviceId });
      const res = await fetch(API + "/api/v1/direct_v2/threads/broadcast/text/", { method: "POST", credentials: "omit", redirect: "error", headers: s.headers, body, signal: AbortSignal.timeout(18000) });
      let data = {}; try { data = await res.json(); } catch { /* resposta sem JSON */ }
      const ok = res.ok && data.status === "ok";
      const msg = String(data.message || "").slice(0, 160);
      const bloqueio = /spam|wait a few minutes|try again later|feedback_required|challenge|login_required/i.test(msg + (data.error_type || "") + (data.spam ? "spam" : "")) || res.status === 429 || res.status === 400 && data.spam === true;
      return { ok, enviado: ok, bloqueio, status: res.status, note: ok ? "Enviado." : (msg || "O Instagram recusou a mensagem.") };
    }
    throw Error("Operação de prospecção inválida.");
  }
  globalThis.EstudioStoryTransport = { prepare: exclusive(prepare), publish: exclusive(publish), getPrepared, markScheduled, validateDraft, linkInMedia,mentionInMedia,identity,selfMessage,profileArchiveRead,prospeccao };
})();
