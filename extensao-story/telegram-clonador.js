// Gravador de funil: grava a conversa com um bot no Telegram Web (K ou A), extrai mensagens, botões, tempos de pausa e as
// mídias (fotos, vídeos, áudios) que o Telegram já carregou na tela, e gera (a) um código STG1… para importar em
// "Bot Telegram > Fluxos > Importar de outro bot" e (b) um ZIP com tudo organizado para você guardar numa pasta.
// Tudo acontece localmente, no seu navegador: nada é enviado para servidor nenhum.
(async () => { if (!(await globalThis.EstudioLicenca?.liberado())) return;
  "use strict";
  document.getElementById("stg-clonador")?.remove();
  if (window.__stgClonador) return;
  window.__stgClonador = true;

  const CHAVE = "stgCaptura";
  const originais=new Map();
  async function lerOriginais(baixar=false,lista=ler()){
    if(!location.pathname?.startsWith('/k/'))return;
    const mensagens=lista.filter(v=>v.id.startsWith('k')&&v.el?.closest?.('.bubble[data-peer-id]')).map(v=>({mid:v.id.slice(1),peer:v.el.closest('.bubble[data-peer-id]').dataset.peerId}));
    if(!mensagens.length)return;
    const resposta=await chrome.runtime.sendMessage({tipo:'ESTUDIO_FUNIL_ORIGINAIS',mensagens,chat:est.chat,baixar,identidade:!est.botNome||(baixar&&!est.fotoOriginal)});
    if(!resposta?.ok)throw Error(resposta?.erro||'Recarregue a extensão e o Telegram para capturar os originais.');
    if(resposta.bot){est.botNome=resposta.bot.nome||est.botNome;est.usuario=resposta.bot.usuario||est.usuario;
      if(resposta.bot.foto){const r=await fetch(resposta.bot.foto);const blob=await r.blob();if(r.ok&&blob.size&&blob.size<=3000000&&blob.type.startsWith('image/')){est.foto={blob,ext:EXT_FOTO[blob.type]||'jpg',largura:resposta.bot.largura||0};est.fotoOriginal=true;}}}
    for(const m of resposta.itens){const anterior=originais.get(m.id);originais.set(m.id,{...m,urls:m.urls.length?m.urls:anterior?.urls||[]});const item=est.porId.get(m.id);if(item){if(m.botoes){item.botoes=m.botoes;item.teclado=m.teclado;}if(m.midia)item.midia=m.midia;item.esperados=m.esperados;if(m.ts){item.t=m.ts;item.horarioFonte='telegram';}if(m.nomeOriginal)item.nomeOriginal=m.nomeOriginal;if(m.erro)item.erroMidia=m.erro;}}
  }
  const SECOES = [["boas", "Boas-vindas"], ["previas", "Prévias"], ["planos", "Planos"], ["bump", "Order bump"], ["upsell", "Upsell"], ["downsell", "Downsell"], ["packs", "Packs"], ["entrega", "Entrega"], ["assinatura", "Assinatura"]];
  const LIMITE_ARQUIVO = 150 * 1024 * 1024, LIMITE_TOTAL = 600 * 1024 * 1024;
  const est = { gravando: false, sec: "boas", itens: [], vistos: new Map(), min: false, seq: 0, porId: new Map(), midias: new Map(), fila: Promise.resolve(), bytes: 0, foto: null, fotoUrl: "", usuario: "", chat: "", geracao: 0, capturando: false, progresso: "", historicoLimitado: false, identificado:null, explorando:false, pararExploracao:false, raiz:[], ramos:[] };
  const chatAtual=()=>String(typeof location!=='undefined'?location.hash||nomeDoBot():nomeDoBot());
  function conferirChat(){const atual=chatAtual();if(est.chat&&est.chat!==atual&&est.itens.length)throw Error('A conversa mudou. Baixe a captura anterior ou limpe a captura antes de mudar de bot.');est.chat=atual;}
  async function capturarHistorico(carregar=true){
    if(est.capturando)throw Error('A captura do histórico já está em andamento.');conferirChat();
    const msg=document.querySelector('.bubble[data-mid],.Message[id^="message-"]');let scroll=msg?.parentElement;
    while(scroll&&scroll!==document.documentElement&&scroll.scrollHeight<=scroll.clientHeight+40)scroll=scroll.parentElement;
    if(!scroll||scroll===document.documentElement)throw Error('Abra a conversa e aguarde o histórico carregar antes de capturar.');
    const antes=scroll.scrollTop,chat=est.chat,geracao=est.geracao;est.capturando=true;est.historicoLimitado=false;
    est.carregando=carregar;est.cancelarMidias=false;
    const checar=()=>{if(chatAtual()!==chat||est.geracao!==geracao)throw Error('Captura interrompida: a conversa ou a captura mudou.');if(est.cancelarMidias)throw Error('Coleta interrompida. Os arquivos já salvos foram mantidos.');};
    const lerAgora=async()=>{checar();await lerOriginais();checar();const lista=ler();for(const m of lista){if(est.vistos.get(m.id)!==assinatura(m))registrar(m,m.ts||0);coletar(m);}return lista.map(m=>m.id).join(',');};
    const wait=()=>new Promise(r=>setTimeout(r,650));
    try{
      let igual=0,ultimo='';
      for(let i=0;i<100;i++){est.progresso='Lendo início da conversa… '+est.itens.length+' etapas';const ids=await lerAgora();igual=ids===ultimo?igual+1:0;ultimo=ids;if(igual>=5)break;scroll.scrollTop=0;scroll.dispatchEvent(new Event('scroll',{bubbles:true}));await wait();if(i===99)est.historicoLimitado=true;}
      igual=0;ultimo='';
      const tentadas=new Set();
      for(let i=0;i<200;i++){est.progresso='Capturando histórico e mídias… '+est.itens.length+' etapas';const ids=await lerAgora();if(carregar)await carregarVisiveis(tentadas,checar);igual=ids===ultimo?igual+1:0;ultimo=ids;if(igual>=5&&scroll.scrollTop+scroll.clientHeight>=scroll.scrollHeight-10)break;scroll.scrollTop=Math.min(scroll.scrollTop+Math.max(200,scroll.clientHeight*.7),scroll.scrollHeight);scroll.dispatchEvent(new Event('scroll',{bubbles:true}));await wait();if(i===199)est.historicoLimitado=true;}
      checar();est.itens.sort((a,b)=>(a.t||0)-(b.t||0)||(Number(a.id?.match(/(\d+)$/)?.[1])||a.n)-(Number(b.id?.match(/(\d+)$/)?.[1])||b.n));salvar();await est.fila;
      const r=resumo();est.progresso=est.historicoLimitado?'Limite da leitura atingido. Confira onde a captura começa e termina.':carregar?`${r.midiasSalvas} de ${r.midias} mídias salvas. ${r.semArquivo?'Confira as pendências abaixo.':'Pacote pronto para revisar.'}`:'Histórico lido. Confira as mídias pendentes antes de baixar.';
    }catch(e){est.progresso=e.message;throw e;}finally{est.capturando=false;est.carregando=false;if(chatAtual()===chat)scroll.scrollTop=antes;}
  }
  function metaPrevia(){const pz=pausas();return {bot:{nome:nomeDoBot(),usuario:est.usuario,foto:est.foto?'foto-bot.'+est.foto.ext:''},ramos:est.ramos,passos:est.itens.map(i=>({tipo:i.d==='in'?'bot':i.d==='out'?'voce':i.d==='click'?'clique':'marca',texto:i.texto,botao:i.texto,botoes:i.botoes,tipoMidia:i.midia,arquivos:i.arquivos,erroMidia:i.erroMidia,teclado:i.teclado,pausaSegundos:pz.get(i)||0,horario:i.t?new Date(i.t).toISOString():null,secao:i.sec}))};}
  async function revisar(){conferirChat();await est.fila;if(!globalThis.EstudioFunilVisual)throw Error('Atualize a extensão e recarregue o Telegram para abrir a prévia.');const urls=new Map();for(const r of est.midias.values())if(r.blob&&r.estado==='ok'){r.previewUrl ||= URL.createObjectURL(r.blob);urls.set(r.nome,r.previewUrl);}if(est.foto){est.foto.previewUrl ||= URL.createObjectURL(est.foto.blob);urls.set('foto-bot.'+est.foto.ext,est.foto.previewUrl);}EstudioFunilVisual.abrir(metaPrevia(),n=>urls.get(n)||'');}

  // ---------- leitura da página ----------
  const limpar = (s) => String(s || "").replace(/​/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  function textoDe(el, remover) {
    if (!el) return "";
    const c = el.cloneNode(true);
    c.querySelectorAll(remover).forEach((n) => n.remove());
    c.querySelectorAll("br").forEach((b) => b.replaceWith("\n"));
    return limpar(c.textContent);
  }
  function tipoMidia(el) {
    if (el.matches?.("video, .media-video, .video, .video-message") || el.querySelector("video, .media-video, .video-time, .MediaViewerButton video, .Video, .video-player, .video-play, .video-duration")) return "video";
    if (el.querySelector("audio-element, audio, .audio, .voice, .Audio, .voice-message, .media-voice")) return "audio";
    if (el.querySelector(".document, .Document, .document-wrapper")) return "documento";
    if (el.matches?.(".photo,.Photo,.media-photo") || el.querySelector(".media-photo, .attachment img, .media-inner img, img.full-media, .Photo, .photo, .Album img")) return "foto";
    return "";
  }
  // Endereços de mídia já carregados pelo Telegram nesta mensagem (blob: ou do próprio web.telegram.org).
  function urlsDe(el, tipo) {
    const seletor = 'video[src], video source[src], audio[src], audio source[src], video:not([src]), audio:not([src]), img.media-photo[src], .media-photo img[src], .attachment img[src], .media-inner img[src], img.full-media[src], .Photo img[src], .document a[download][href], .Document a[download][href]';
    if (!seletor) return [];
    const urls = new Set();
    el.querySelectorAll(seletor).forEach((n) => {
      if (n.closest(".reply, .reply-markup, .avatar, .forward, .emoji, .reactions, .peer-title")) return;
      if(n.tagName==='IMG'&&n.closest('.media-video,.Video,.video-player,.video-preview'))return;
      const u = n.currentSrc || n.src || n.getAttribute("src") || n.getAttribute("href") || "";
      if (/^(blob:|https:\/\/web\.telegram\.org\/)/.test(u)) urls.add(u);
    });
    return [...urls];
  }
  function botoesDe(el, seletor, rotulo) {
    return [...el.querySelectorAll(seletor)].map((b) => {
      const t = limpar(rotulo ? (b.querySelector(rotulo)?.textContent ?? b.textContent) : b.textContent), url = b.tagName === "A" ? b.href : b.querySelector("a")?.href || "";
      return { texto: t, url: /^https?:/.test(url) && !/^https?:\/\/web\.telegram\.org/.test(url) ? url : "" };
    }).filter((b) => b.texto);
  }
  // Telegram Web K: .bubble[data-mid] · Telegram Web A: .Message[id^=message-]
  function lerK() {
    return [...document.querySelectorAll(".bubble[data-mid]")].filter((el) => el.querySelector(".bubble-content") && !el.classList.contains("service")).flatMap((bubble)=>{const album=[...bubble.querySelectorAll(".grouped-item[data-mid]")];return album.length?album:[bubble];}).map((el) => {
      const bubble=el.closest?.(".bubble[data-mid]")||el;
      const legenda=el===bubble||bubble.querySelectorAll(".grouped-item[data-mid]")[0]===el?bubble:el;
      const original=originais.get("k"+el.dataset.mid),midia = original?.midia||tipoMidia(el);
      return {
        id: "k" + el.dataset.mid, d: bubble.classList.contains("is-out") ? "out" : "in", ts: original?.ts || Number(bubble.dataset.timestamp) * 1000 || 0,
        texto: original?.texto ?? textoDe(legenda.querySelector(".message"), ".time, .reactions, .reply-markup, .reply, .forward, .name, .peer-title, .bubble-beside-button"),
        botoes: original?.botoes??botoesDe(legenda, ".reply-markup-button", ".reply-markup-button-text"), teclado:original?.teclado, erroMidia:original?.erro, midia, urls: original?.urls?.length?original.urls:(!original||midia!=='foto'?urlsDe(el, midia):[]), nomeOriginal:original?.nomeOriginal||'', esperadoBytes:original?.bytes||0, el,
      };
    });
  }
  function lerA() {
    return [...document.querySelectorAll('.Message[id^="message-"], .message-list-item .Message')].map((el, i) => {
      const midia = tipoMidia(el);
      return {
        id: "a" + (el.id || i), d: el.classList.contains("own") ? "out" : "in", ts: Number((el.closest("[data-message-id]") || el).dataset?.timestamp) * 1000 || 0,
        texto: textoDe(el.querySelector(".text-content"), ".MessageMeta, .message-time, .Reactions, .InlineButtons, .reply-message"),
        botoes: botoesDe(el.closest(".message-list-item") || el, ".InlineButtons .Button"), midia, urls: urlsDe(el, midia), el,
      };
    });
  }
  const ler = () => { const k = lerK(); return k.length ? k : lerA(); };
  const assinatura = (m) => [m.d, m.texto, m.botoes.map((b) => b.texto+":"+b.url).join(","), m.midia].join("|");

  // Só controles de mídia dentro da mensagem; nunca botões de resposta do bot.
  async function carregarVisiveis(tentadas,checar){
    for(const m of ler()){
      checar();const item=est.porId.get(m.id);
      if(!item?.midia||tentadas.has(m.id)||(item.arquivos?.length||0)>=Math.max(1,item.esperados||0))continue;
      tentadas.add(m.id);est.progresso=`Carregando ${item.midia} · mensagem ${item.n}…`;
      for(const [url,r] of est.midias)if(r.estado==='erro'&&r.itens?.has(item))est.midias.delete(url);
      item.erroMidia='';
      const tocadas=[];
      try{
        if(originais.has(m.id)){
          await lerOriginais(true,[m]);checar();
          const atual=ler().find(v=>v.id===m.id);if(atual)coletar(atual);
          await est.fila;checar();if(item.arquivos?.length)continue;
        }
        const controles=[...m.el.querySelectorAll('.video-play, .btn-play, .audio-toggle, .voice-play, .media-video .preloader, .audio .preloader, .media-photo .preloader, .Audio .play-button')];
        for(const b of controles){checar();if(!controles.some(outro=>outro!==b&&outro.contains?.(b))&&!b.closest('.reply-markup,.InlineButtons,a,.reply,.forward')&&!b.classList?.contains('is-playing'))b.click();}
        for(let passo=0;passo<20;passo++){
          checar();
          for(const media of m.el.querySelectorAll('video,audio'))if(media.paused&&!tocadas.some(t=>t.media===media)){
            const t={media,muted:media.muted,pos:media.currentTime};tocadas.push(t);media.muted=true;
            try{if(!media.currentSrc&&!media.src)media.load?.();const p=media.play();p?.catch(()=>{item.erroMidia='O navegador bloqueou o play automático. Dê play nesta mídia para continuar.';});}catch{item.erroMidia='Não foi possível iniciar o player desta mídia.';}
          }
          const atual=ler().find(v=>v.id===m.id);if(atual)coletar(atual);
          if((item.arquivos?.length||0)>=Math.max(1,item.esperados||0))break;
          await new Promise(r=>setTimeout(r,400));
        }
        await est.fila;checar();
        if(!item.arquivos?.length&&originais.has(m.id)){await lerOriginais(true,[m]);checar();const atual=ler().find(v=>v.id===m.id);if(atual)coletar(atual);await est.fila;}
        if(!(item.arquivos?.length)&&!item.erroMidia)item.erroMidia='O Telegram não disponibilizou o arquivo. Abra esta mídia e tente carregar novamente.';
      }finally{for(const t of tocadas){t.media.pause?.();t.media.muted=t.muted;try{t.media.currentTime=t.pos;}catch{/* player removido */}}}
    }
  }

  // ---------- mídias: baixa o que o Telegram já carregou, na hora, antes de o endereço expirar ----------
  const EXT = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/webm": "webm", "audio/x-m4a": "m4a", "audio/aac": "aac" };
  const PADRAO = { video: "mp4", audio: "ogg", foto: "jpg", documento: "bin" };
  async function respostaMidia(url,headers){
    const controller=typeof AbortController==='function'?new AbortController():null;let tempo;
    try{return await Promise.race([(async()=>{const r=await fetch(url,{headers,...(controller?{signal:controller.signal}:{})});const b=await r.blob();return {ok:r.ok,status:r.status,headers:r.headers,blob:async()=>b};})(),new Promise((_,falha)=>{tempo=setTimeout(()=>{controller?.abort();falha(Error('Tempo esgotado ao carregar o arquivo. Tente novamente.'));},30000);})]);}
    finally{clearTimeout(tempo);}
  }
  async function baixarCompleto(url) {
    const r = await respostaMidia(url, { Range: "bytes=0-4194303" });
    if (!r.ok) throw Error("HTTP " + r.status);
    const tipo = (r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const primeira = await r.blob();
    if(primeira.size>LIMITE_ARQUIVO)throw Error('arquivo muito grande');
    if (r.status !== 206){if(r.status!==200)throw Error('Resposta de mídia inválida.');const declarado=r.headers.get('content-length');if(declarado!==null&&declarado!==undefined&&declarado!==''&&(!Number.isSafeInteger(Number(declarado))||Number(declarado)!==primeira.size))throw Error('O Telegram retornou um arquivo incompleto.');return { blob: primeira, tipo };}
    const total = Number(/\/(\d+)\s*$/.exec(r.headers.get("content-range") || "")?.[1]) || 0, partes = [primeira];
    const faixa=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(r.headers.get('content-range')||'');
    if(!faixa||Number(faixa[1])!==0||Number(faixa[2])+1!==primeira.size)throw Error('Faixa inicial incompleta ou inválida.');
    let pos = primeira.size;
    if (total > LIMITE_ARQUIVO) throw Error("arquivo muito grande");
    while (total && pos < total) {
      const rr = await respostaMidia(url, { Range: `bytes=${pos}-${Math.min(total, pos + 4 * 1024 * 1024) - 1}` });
      if (!rr.ok) throw Error("HTTP " + rr.status);
      const range=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(rr.headers.get('content-range')||'');
      const b = await rr.blob();
      if((rr.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!==tipo)throw Error('O tipo do arquivo mudou durante o download.');
      if(rr.status!==206||!range||Number(range[1])!==pos||Number(range[3])!==total||Number(range[2])-pos+1!==b.size||!b.size||pos+b.size>total)throw Error('O Telegram retornou uma parte incompleta. Carregue a mídia e tente de novo.');
      partes.push(b); pos += b.size;
    }
    if(!total||pos!==total)throw Error('Mídia incompleta.');return { blob: new Blob(partes, { type: tipo }), tipo };
  }
  function coletar(m) {
    const item = est.porId.get(m.id); if (!item || !m.urls?.length) return;
    for (const url of m.urls) {
      if (est.midias.has(url)){const r=est.midias.get(url);r.itens ||= new Set([r.item]);r.itens.add(item);if(r.estado==='ok'&&!(item.arquivos||[]).includes(r.nome))(item.arquivos||=[]).push(r.nome);continue;}
      item.esperados=Math.max(item.esperados||0,m.urls.length);
      const reg = { estado: "baixando", item, nome: "" }; est.midias.set(url, reg);
      const geracao=est.geracao;reg.itens=new Set([item]);
      est.fila = est.fila.then(async () => {
        try {
          if (est.bytes >= LIMITE_TOTAL) throw Error("limite de memória");
          const { blob, tipo } = await baixarCompleto(url);
          if(geracao!==est.geracao)return;
          if (!blob.size) throw Error("arquivo vazio");
          if(m.esperadoBytes&&blob.size!==m.esperadoBytes)throw Error('O arquivo retornado não tem o tamanho completo informado pelo Telegram.');
          if(/^(text\/|application\/(json|x-mpegurl)|application\/vnd\.apple\.mpegurl)/.test(tipo))throw Error('O endereço retornou uma página ou playlist, não o arquivo completo.');
          const esperado={video:'video/',audio:'audio/',foto:'image/'}[item.midia];if(esperado&&tipo&&tipo!=='application/octet-stream'&&!tipo.startsWith(esperado))throw Error('O tipo recebido não corresponde à mídia da mensagem.');
          if (blob.size > LIMITE_ARQUIVO || est.bytes + blob.size > LIMITE_TOTAL) throw Error("limite de memória");
          const ext = EXT[tipo] || PADRAO[item.midia] || "bin", k = (item.arquivos?.length || 0) + 1;
          reg.nome = `midias/${String(item.n).padStart(3, "0")}-${item.midia}${k > 1 ? "-" + k : ""}.${ext}`; reg.blob = blob; reg.estado = "ok"; est.bytes += blob.size;
          for(const i of reg.itens){i.erroMidia='';if(!(i.arquivos||[]).includes(reg.nome))(i.arquivos||=[]).push(reg.nome);}salvar();
        } catch (e) { if(geracao===est.geracao){reg.estado = "erro"; reg.erro = e.message;for(const i of reg.itens)i.erroMidia=e.message;} }
      });
    }
  }

  // ---------- gravação ----------
  function registrar(m, t) {
    if (!m.texto && !m.botoes.length && !m.midia) return false;
    const anterior=est.vistos.get(m.id);est.vistos.set(m.id, assinatura(m));
    const existente=est.porId.get(m.id);
    if(existente){if(est.explorando&&anterior!==assinatura(m))est.itens.push({...existente,id:m.id+'#'+(++est.seq),versaoAnterior:true});Object.assign(existente,{texto:m.texto,botoes:m.botoes,teclado:m.teclado,midia:m.midia,...(m.ts?{t:m.ts,horarioFonte:'telegram'}:{}),...(m.nomeOriginal?{nomeOriginal:m.nomeOriginal}:{})});return true;}
    const n = ++est.seq;
    const item = m.d === "out" ? { n, id:m.id, d: "out", t, texto: m.texto } : { n, id:m.id, d: "in", t, texto: m.texto, botoes: m.botoes, midia: m.midia, esperados:m.urls?.length||0 };
    Object.assign(item,{teclado:m.teclado,erroMidia:m.erroMidia||'',horarioFonte:m.ts?'telegram':t?'observado':'desconhecido',...(m.nomeOriginal?{nomeOriginal:m.nomeOriginal}:{}),...(m.midia?{midia:m.midia,esperados:m.urls?.length||1}:{})});
    est.itens.push(item); est.porId.set(m.id, item);
    return true;
  }
  function varrer() {
    if (est.capturando||(!est.gravando&&!est.itens.length)) return;
    try{conferirChat();}catch{est.gravando=false;return;}
    let novo = false;
    for (const m of ler()) { if (est.gravando&&est.vistos.get(m.id) !== assinatura(m)) novo = registrar(m, Date.now()) || novo; coletar(m); }
    if (novo) { salvar(); pintar(); }
  }
  function iniciar() { conferirChat();capturarIdentidade(); est.vistos.clear(); for (const m of ler()) est.vistos.set(m.id, assinatura(m)); est.gravando = true; pintar(); }
  async function capturarVisivel() {
    conferirChat();capturarIdentidade();
    await lerOriginais(true);
    const base = Date.now(), lista = ler(); let n = 0;
    lista.forEach((m, i) => { if (est.vistos.get(m.id) !== assinatura(m) || !est.itens.length) if (registrar(m, m.ts || base + i)) n++; coletar(m); });
    salvar(); pintar(n ? `${n} mensagens capturadas da tela` : "Nenhuma mensagem nova na tela");
  }
  const explorador=globalThis.EstudioTelegramExplorador;
  const dormir=ms=>new Promise(r=>setTimeout(r,ms));
  function identificarBot(){
    conferirChat();
    const cabecalho=document.querySelector('.chat-info, .ChatInfo, #MiddleColumn .chat-info, #column-center .chat-info');
    const info=explorador.bot({nome:nomeDoBot(),usuario:usuarioDoBot()||est.usuario,descricao:[cabecalho?.textContent,document.querySelector('.sidebar-right, #column-right, .RightColumn')?.textContent].filter(Boolean).join(' ')});
    if(!info.confirmado)throw Error('Abra a conversa de um bot no Telegram Web. Não consegui confirmar o @usuario terminado em bot ou a identificação de bot no cabeçalho.');
    est.identificado={...info,chat:chatAtual()};est.usuario=info.usuario||est.usuario;est.botNome=info.nome;
    capturarIdentidade();salvar();return est.identificado;
  }
  function conferirExploracao(chat,geracao){
    if(est.pararExploracao||est.geracao!==geracao)throw Error('Exploração interrompida. Os caminhos já coletados foram guardados.');
    if(chatAtual()!==chat)throw Error('A conversa mudou. A exploração foi interrompida para não misturar bots.');
  }
  function fotoDoEstado(){return ler().filter(m=>m.d==='in').map(m=>({id:m.id,texto:m.texto,midia:m.midia,botoes:m.botoes,assinatura:assinatura(m)}));}
  async function guardarEstado(){
    await lerOriginais(false);const lista=ler();let mudou=false;for(const m of lista){if(est.vistos.get(m.id)!==assinatura(m))mudou=registrar(m,m.ts||Date.now())||mudou;coletar(m);}if(mudou)salvar();return fotoDoEstado();
  }
  const assinaturaEstado=lista=>new Map(lista.map(m=>[m.id,m.assinatura]));
  async function esperarResposta(antes,chat,geracao){
    let mudouEm=0,atual=[];for(let i=0;i<24;i++){
      conferirExploracao(chat,geracao);await dormir(500);atual=await guardarEstado();
      const mudou=atual.some(m=>antes.get(m.id)!==m.assinatura);
      if(mudou&&!mudouEm)mudouEm=Date.now();if(mudouEm&&Date.now()-mudouEm>=900)break;
    }
    return atual.filter(m=>antes.get(m.id)!==m.assinatura);
  }
  function botaoNoChat(passo){
    for(const m of ler().filter(x=>x.d==='in').reverse()){
      if(limpar(m.texto).replace(/\s+/g,' ').slice(0,240)!==passo.mensagem)continue;
      const controles=[...m.el.closest('.message-list-item')?.querySelectorAll('.InlineButtons .Button')||m.el.querySelectorAll('.reply-markup-button')];
      const b=controles[passo.indice];if(b&&limpar(b.querySelector('.reply-markup-button-text')?.textContent??b.textContent).replace(/\s+/g,' ')===passo.texto)return b;
    }
    return null;
  }
  async function enviarInicio(chat,geracao){
    conferirExploracao(chat,geracao);
    const iniciar=[...document.querySelectorAll('#MiddleColumn button,#column-center button')].find(b=>/^(start|iniciar|começar)$/i.test(limpar(b.textContent)));
    if(iniciar){iniciar.click();return;}
    const campo=document.querySelector('#editable-message-text,.input-message-input[contenteditable="true"],.composer_rich_textarea[contenteditable="true"],#MiddleColumn [contenteditable="true"],#column-center [contenteditable="true"]');
    if(!campo)throw Error('Não achei o campo de mensagem do bot. Abra a conversa completa no Telegram Web.');
    if(limpar(campo.textContent))throw Error('Há uma mensagem em edição no Telegram. Envie ou apague o rascunho antes de percorrer o funil.');
    campo.focus();document.execCommand('insertText',false,'/start');campo.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:'/start'}));
    const enviar=document.querySelector('#MiddleColumn .btn-send,#MiddleColumn .send,#column-center .btn-send,#column-center .send,button[aria-label="Send"],button[aria-label="Enviar"]');
    if(enviar)enviar.click();else campo.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true}));
    for(let i=0;i<8&&limpar(campo.textContent)==='/start';i++)await dormir(250);
    if(limpar(campo.textContent)==='/start')throw Error('O Telegram não confirmou o envio de /start. Inicie o bot manualmente e tente de novo.');
  }
  async function clicarPasso(passo,chat,geracao){
    let b;for(let i=0;i<12;i++){conferirExploracao(chat,geracao);b=botaoNoChat(passo);if(b)break;await dormir(500);}
    if(!b)throw Error('O botão “'+passo.texto+'” não apareceu depois de reiniciar este caminho.');
    const antes=assinaturaEstado(await guardarEstado());b.scrollIntoView?.({block:'center'});b.click();
    est.itens.push({n:++est.seq,d:'click',t:Date.now(),texto:passo.texto,automatico:true});salvar();
    return esperarResposta(antes,chat,geracao);
  }
  async function percorrerFunil(){
    if(est.explorando)throw Error('O funil já está sendo percorrido.');
    const bot=identificarBot(),chat=bot.chat,geracao=est.geracao,feitos=new Set(est.ramos.filter(r=>!['pendente','não concluído'].includes(r.estado)).map(r=>explorador.chave(r.caminho))),fila=[],midiasTentadas=new Set();
    est.explorando=true;est.pararExploracao=false;est.gravando=false;
    try{
      est.progresso='Iniciando @'+(bot.usuario||bot.nome)+' e lendo as primeiras opções…';
      const antes=assinaturaEstado(await guardarEstado());await enviarInicio(chat,geracao);
      let raiz=await esperarResposta(antes,chat,geracao);if(!raiz.length)raiz=await guardarEstado();
      await carregarVisiveis(midiasTentadas,()=>conferirExploracao(chat,geracao));await est.fila;
      est.raiz=raiz.map(m=>({texto:m.texto,midia:m.midia,botoes:m.botoes,id:m.id}));salvar();
      fila.push(...explorador.acoes(raiz));
      if(!fila.length)throw Error('O bot não mostrou botões após /start. O que apareceu foi guardado; confira se ele exige uma resposta escrita.');
      while(fila.length&&est.ramos.length<100){
        conferirExploracao(chat,geracao);const acao=fila.shift(),chave=explorador.chave(acao.caminho);if(feitos.has(chave))continue;feitos.add(chave);
        const ramo=est.ramos.find(r=>explorador.chave(r.caminho)===chave)||{caminho:acao.caminho,botao:acao.texto,url:acao.url||'',origem:acao.mensagemId,estado:'pendente',respostas:[]};if(!est.ramos.includes(ramo))est.ramos.push(ramo);ramo.estado='pendente';salvar();
        if(acao.url){ramo.estado='link externo';salvar();continue;}
        if(acao.caminho.length>10){ramo.estado='limite de profundidade';salvar();continue;}
        try{
          est.progresso='Percorrendo '+est.ramos.length+' caminhos · '+acao.caminho.map(p=>p.texto).join(' → ');
          const inicio=assinaturaEstado(await guardarEstado());await enviarInicio(chat,geracao);await esperarResposta(inicio,chat,geracao);
          let resposta=[];for(const passo of acao.caminho){resposta=await clicarPasso(passo,chat,geracao);await carregarVisiveis(midiasTentadas,()=>conferirExploracao(chat,geracao));await est.fila;}
          ramo.respostas=resposta.map(m=>({texto:m.texto,midia:m.midia,botoes:m.botoes,id:m.id}));ramo.estado=resposta.length?'coletado':'sem resposta visível';
          fila.push(...explorador.acoes(resposta,acao.caminho));salvar();
        }catch(e){if(est.pararExploracao||chatAtual()!==chat)throw e;ramo.estado='não concluído';ramo.erro=e.message;salvar();}
      }
      est.progresso=fila.length?'Limite de 100 caminhos atingido. Os caminhos coletados foram salvos.':'Exploração concluída: '+est.ramos.length+' caminhos, '+resumo().mensagens+' mensagens. Revise e baixe o ZIP.';
    }catch(e){est.progresso=e.message;throw e;}finally{est.explorando=false;est.pararExploracao=false;salvar();}
  }
  function marcar(sec) { est.sec = sec; est.itens.push({ n: ++est.seq, d: "marca", t: Date.now(), sec }); salvar(); pintar(); }

  document.addEventListener("click", (e) => {
    if (!est.gravando) return;
    const b = e.target.closest?.(".reply-markup-button, .InlineButtons .Button"); if (!b) return;
    const texto = limpar(b.querySelector(".reply-markup-button-text")?.textContent ?? b.textContent);
    if (texto) { est.itens.push({ n: ++est.seq, d: "click", t: Date.now(), texto }); salvar(); pintar(); }
  }, true);

  let tempo = 0;
  const agendarMidias=()=>{clearTimeout(tempo);tempo=setTimeout(varrer,450);};
  new MutationObserver(agendarMidias).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes:true,attributeFilter:['src'] });
  for(const evento of ['play','loadeddata','loadedmetadata','canplay','load'])document.addEventListener(evento,agendarMidias,true);

  // ---------- código ----------
  const nomeDoBot = () => est.botNome || limpar((document.querySelector(".chat-info .peer-title, .ChatInfo .fullName, .chat-info .title, #MiddleColumn .title h3") || {}).textContent);
  function b64(bytes) { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  const gerarCodigo = () => "STG1." + b64(new TextEncoder().encode(JSON.stringify({ v: 1, origem: "extensao", bot: nomeDoBot(), itens: est.itens.map(({ n, arquivos, ...resto }) => resto),raiz:est.raiz,ramos:est.ramos })));
  function limparTudo() { for(const r of est.midias.values())if(r.previewUrl)URL.revokeObjectURL(r.previewUrl);if(est.foto?.previewUrl)URL.revokeObjectURL(est.foto.previewUrl);est.geracao++;est.gravando=false;est.pararExploracao=true;est.explorando=false;est.identificado=null;est.raiz=[];est.ramos=[];est.chat="";est.usuario="";est.botNome="";est.fotoOriginal=false;est.foto=null;est.fotoUrl="";est.itens = []; originais.clear(); est.vistos.clear(); est.porId.clear(); est.midias.clear(); est.bytes = 0; est.seq = 0; salvar(); pintar("Gravação limpa"); }

  // ---------- identidade do bot: @usuario e foto de perfil ----------
  const usuarioDoBot = () => {
    const h = typeof location !== "undefined" ? decodeURIComponent(location.hash || "") : "", m = /@([A-Za-z][A-Za-z0-9_]{3,31})/.exec(h);
    if (m) return m[1];
    const lado = document.querySelector(".sidebar-right, #column-right, .RightColumn"), k = /@([A-Za-z][A-Za-z0-9_]{2,28}bot)\b/i.exec(lado?.textContent || "");
    return k ? k[1] : "";
  };
  const avatarImg = () => document.querySelector(".chat-info img.avatar-photo, .chat-info .avatar img, .chat-info avatar-element img, .ChatInfo .Avatar img, .MiddleHeader .Avatar img, #column-center .chat-info img");
  const EXT_FOTO = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  // Prefere a foto grande do painel "Dados do bot" (clique no nome do bot); o cabeçalho do chat só tem uma miniatura de ~160 px.
  const SEL_AVATAR = ".sidebar-right .profile-avatars img, .sidebar-right .profile-avatars-avatar img, .sidebar-right avatar-element img, .sidebar-right .avatar img, #column-right avatar-element img, .RightColumn .ProfileInfo .Avatar img, .RightColumn .Avatar img, .chat-info img.avatar-photo, .chat-info .avatar img, .chat-info avatar-element img, .ChatInfo .Avatar img, .MiddleHeader .Avatar img, #column-center .chat-info img";
  async function capturarIdentidade() {
    const geracao=est.geracao;
    if(est.fotoOriginal)return;
    if(!est.botNome)est.usuario = usuarioDoBot() || est.usuario;
    let lista = [...document.querySelectorAll(SEL_AVATAR)]; if (!lista.length) { const u = avatarImg(); if (u) lista = [u]; }
    let melhor = null, larg = 0;
    for (const img of lista) { const src = img?.currentSrc || img?.src || ""; if (!/^(blob:|data:image|https:\/\/web\.telegram\.org\/)/.test(src)) continue; const w = Number(img.naturalWidth) || 0; if (!melhor || w > larg) { melhor = img; larg = w; } }
    if (!melhor || (est.foto && larg <= est.foto.largura)) return;
    try {
      const r = await fetch(melhor.currentSrc || melhor.src); if (!r.ok) return;
      const blob = await r.blob(); if (!blob.size || blob.size > 3_000_000) return;
      if(geracao!==est.geracao)return;
      est.foto = { blob, ext: EXT_FOTO[blob.type] || "jpg", largura: larg };
      const fotoUrl = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result || "")); fr.onerror = () => ok(""); fr.readAsDataURL(blob); });if(geracao===est.geracao)est.fotoUrl=fotoUrl;
    } catch { /* sem foto: segue sem ela */ }
  }
  // ---------- resumo e ZIP ----------
  function resumo() {
    const msgs = est.itens.filter((i) => i.d === "in" || i.d === "out"), comMidia = msgs.filter((i) => i.midia);
    const prontos = comMidia.filter((i) => (i.arquivos?.length||0)>=Math.max(1,i.esperados||0)), baixando = [...est.midias.values()].filter((r) => r.estado === "baixando").length;
    return { bot: nomeDoBot(), mensagens: msgs.length, caminhos:est.ramos.length,midias: comMidia.length, midiasSalvas: prontos.length, semArquivo: comMidia.length - prontos.length, baixando, bytes: est.bytes,pendencias:comMidia.filter(i=>!prontos.includes(i)).map(i=>({mensagem:i.n,tipo:i.midia,motivo:i.erroMidia||'Aguardando o arquivo carregar no Telegram.'})) };
  }
  function pausas() {
    const itens = est.itens.filter((i) => i.d !== "marca"); let ant = 0; const mapa = new Map();
    for (const i of itens) { mapa.set(i, ant && i.t ? Math.max(0, Math.round((i.t - ant) / 100) / 10) : 0); ant = i.t || 0; }
    return mapa;
  }
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  async function montarZip(arquivos) {
    const enc = new TextEncoder(), d = new Date(), hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), data = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const partes = [], central = []; let desloc = 0;
    for (const [nome, conteudo] of arquivos) {
      const u8 = conteudo instanceof Blob ? new Uint8Array(await conteudo.arrayBuffer()) : enc.encode(String(conteudo)), nm = enc.encode(nome), crc = crc32(u8);
      const lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true); lh.setUint16(10, hora, true); lh.setUint16(12, data, true); lh.setUint32(14, crc, true); lh.setUint32(18, u8.length, true); lh.setUint32(22, u8.length, true); lh.setUint16(26, nm.length, true); lh.setUint16(28, 0, true);
      const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, hora, true); ch.setUint16(14, data, true); ch.setUint32(16, crc, true); ch.setUint32(20, u8.length, true); ch.setUint32(24, u8.length, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, desloc, true);
      partes.push(lh, nm, u8); central.push(ch, nm); desloc += 30 + nm.length + u8.length;
    }
    const tamCentral = central.reduce((s, p) => s + (p.byteLength ?? p.length), 0), fim = new DataView(new ArrayBuffer(22));
    fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true); fim.setUint32(12, tamCentral, true); fim.setUint32(16, desloc, true);
    return new Blob([...partes, ...central, fim], { type: "application/zip" });
  }
  const medianaSeg = (v) => { if (!v.length) return 0; const s = [...v].sort((a, b) => a - b), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  async function gerarZip() {
    conferirChat();
    if (!est.itens.some((i) => i.d === "in" || i.d === "out")) throw Error("Nada gravado ainda. Inicie a gravação e rode o funil.");
    est.gravando=false;await est.fila; await capturarIdentidade();
    // Normaliza a numeração após percorrer o histórico (o DOM começa nas mensagens recentes).
    let numero=0;for(const item of est.itens)if(item.d!=='marca')item.n=++numero;
    const novosNomes=new Map(),usados=new Map();
    for(const reg of est.midias.values())if(reg.estado==='ok'&&reg.blob){const item=[...reg.itens].sort((a,b)=>a.n-b.n)[0],k=(usados.get(item.n)||0)+1;usados.set(item.n,k);const nome='midias/'+String(item.n).padStart(3,'0')+'-'+item.midia+(k>1?'-'+k:'')+'.'+reg.nome.split('.').pop();novosNomes.set(reg.nome,nome);reg.nome=nome;}
    for(const item of est.itens)if(item.arquivos)item.arquivos=item.arquivos.map(n=>novosNomes.get(n)||n);
    const r = resumo(), pz = pausas(), arquivos = [], passos = [], lat = [];
    if(r.semArquivo)throw Error(r.semArquivo+" mídia(s) ainda incompleta(s). Abra/carregue as mídias e capture novamente antes de baixar o ZIP completo.");
    let ordem = 0, ant = null;
    for (const i of est.itens) {
      if (i.d === "marca") { passos.push({ tipo: "marca", secao: i.sec, marca: (SECOES.find(([k]) => k === i.sec) || [, i.sec])[1] }); continue; }
      ordem++;
      const aposAcao = !!ant && (ant.d === "out" || ant.d === "click"), pausa = pz.get(i);
      if (i.d === "in" && aposAcao && ant.t && i.t) lat.push(pausa);
      if (i.d === "click") passos.push({ ordem, tipo: "clique", origem: "você clicou", botao: i.texto, pausaSegundos: pausa });
      else passos.push({ ordem, id:i.id||undefined, tipo: i.d === "in" ? "bot" : "voce", origem: i.d === "in" ? "bot" : "você", pausaSegundos: pausa, horario: i.t?new Date(i.t).toISOString():null, horarioFonte:i.horarioFonte||'desconhecido', nomeOriginal:i.nomeOriginal||undefined, pausaConhecida:!ant||!!(ant.t&&i.t), aposAcaoDoUsuario: aposAcao, texto: i.texto || "", ...(i.botoes?.length ? { botoes: i.botoes, teclado:i.teclado||'inline' } : {}), ...(i.midia ? { tipoMidia: i.midia, arquivos: i.arquivos || [] } : {}) });
      ant = i;
    }
    for (const reg of est.midias.values()) if (reg.estado === "ok" && reg.blob) arquivos.push([reg.nome, reg.blob]);
    const fotoNome = est.foto ? "foto-bot." + est.foto.ext : null; if (est.foto) arquivos.push([fotoNome, est.foto.blob]);
    const mediana = medianaSeg(lat), primeira = passos.find((p) => p.tipo === "bot");
    const faltam = r.semArquivo ? `\r\n\r\nATENÇÃO: ${r.semArquivo} mídia(s) não tinham arquivo carregado no momento da gravação (vídeos e áudios só existem depois que o Telegram os carrega: dê play ou abra a mídia durante a gravação). Elas aparecem em funil.json sem arquivo.` : "";
    const meta = { formato: "estudio-funil-telegram", versao: 4, modo: "fiel", escopo: est.ramos.length?"ramificações exploradas":"caminhos visitados", historicoLimitado: est.historicoLimitado, mensagensSemHorario: est.itens.filter(i=>(i.d==='in'||i.d==='out')&&!i.t).length, gravadoEm: new Date().toISOString(), bot: { nome: r.bot || "", usuario: est.usuario || "", foto: fotoNome, fotoLargura: est.foto?.largura || 0 }, respostaImediata: lat.length ? mediana <= 2.5 : null, latenciaMedianaSeg: Number(mediana.toFixed(1)), primeiraMensagem: primeira ? { texto: primeira.texto, botoes: primeira.botoes || [], tipoMidia: primeira.tipoMidia || "", arquivos: primeira.arquivos || [] } : null, resumo: { mensagens: r.mensagens, caminhos:r.caminhos, midias: r.midias, midiasSalvas: r.midiasSalvas, midiasSemArquivo: r.semArquivo }, raiz:est.raiz,ramos:est.ramos, passos };
    const inventario=[...est.midias.values()].filter(r=>r.estado==='ok'&&r.blob).map(r=>({arquivo:r.nome,bytes:r.blob.size,mime:r.blob.type||'',mensagens:[...r.itens].map(i=>i.n),nomesOriginais:[...r.itens].map(i=>i.nomeOriginal).filter(Boolean)}));
    arquivos.push(['indice-midias.json',JSON.stringify(inventario,null,2)],['mensagens.txt',passos.map(p=>p.tipo==='marca'?'\n['+p.marca+']':('['+String(p.ordem).padStart(3,'0')+'] '+p.origem+' | '+(p.horario||'horário indisponível')+' | intervalo: '+(p.pausaConhecida===false?'desconhecido':p.pausaSegundos+'s')+'\n'+(p.texto||p.botao||'')+(p.botoes?.length?'\nBotões: '+p.botoes.map(b=>b.texto+(b.url?' ('+b.url+')':'')).join(' | '):'')+(p.arquivos?.length?'\nArquivos: '+p.arquivos.join(', '):''))).join('\n\n')]);
    meta.validacao={arquivosCompletos:r.semArquivo===0,historicoLimitado:est.historicoLimitado,fotoIncluida:!!est.foto,horariosTelegram:est.itens.filter(i=>i.horarioFonte==='telegram').length,horariosObservados:est.itens.filter(i=>i.horarioFonte==='observado').length,horariosDesconhecidos:meta.mensagensSemHorario};
    if(globalThis.EstudioFunilVisual)arquivos.push(["visualizar-fluxo.html",EstudioFunilVisual.html(meta)]);
    arquivos.unshift(["funil.json", JSON.stringify(meta, null, 2)], ["codigo-stg1.txt", gerarCodigo()], ["LEIA-ME.txt", `Funil gravado do bot "${r.bot || "bot"}"${est.usuario ? " (@" + est.usuario + ")" : ""} pelo Hydra Scale Companion.\r\n\r\nPara clonar: no Hydra Scale, vá em Bot Telegram > Fluxos > Clonar fluxo Telegram e escolha este ZIP.\r\n\r\n- funil.json: nome e @ do bot, foto, se ele responde na hora, todas as mensagens na ordem, pausas (em segundos), botões e os arquivos de cada mídia.\r\n- foto-bot: foto de perfil do bot.\r\n- codigo-stg1.txt: alternativa em texto (Fluxos > Importar de outro bot).\r\n- mensagens.txt: transcrição com horários, intervalos, botões e caminhos dos arquivos.\r\n- indice-midias.json: tamanho, tipo e mensagens associadas a cada arquivo.\r\n- midias/: fotos, vídeos e áudios, numerados pela ordem da conversa.\r\n\r\nUse apenas conteúdo que você tem direito de usar.${faltam}`]);
    const blob = await montarZip(arquivos), url = URL.createObjectURL(blob);
    const nome = `Funil Telegram - ${r.bot || "bot sem nome"}${est.usuario ? " (@" + est.usuario + ")" : ""}`;
    let resp; try { resp = await chrome.runtime.sendMessage({ tipo: "ESTUDIO_FUNIL_ZIP", url, nome }); } catch { /* sem resposta */ }
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
    if (!resp?.ok) throw Error(resp?.erro || "Não consegui abrir a janela de salvar. Atualize a extensão e recarregue o Telegram.");
    return { ok: true, arquivos: arquivos.length, midias: r.midiasSalvas, semArquivo: r.semArquivo, bytes: blob.size, bot: r.bot, usuario: est.usuario, foto: !!est.foto, respostaImediata: meta.respostaImediata, nomeArquivo: nome + ".zip" };
  }
  // ---------- persistência (sobrevive a recarregar a página; os arquivos de mídia ficam só na memória desta aba) ----------
  const arm = typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;
  function salvar() { try { if (arm) chrome.storage.local.set({ [CHAVE]: { itens: est.itens.slice(-1500), sec: est.sec, chat:est.chat,identificado:est.identificado,raiz:est.raiz,ramos:est.ramos.slice(-100) } }); } catch { /* sem armazenamento */ } }
  try { if (arm) chrome.storage.local.get(CHAVE, (r) => { const s = r && r[CHAVE]; if (s && Array.isArray(s.itens)) { est.itens = s.itens.map(i=>({...i,arquivos:[]}));est.chat=s.chat||"legado:conversa-não-identificada";est.identificado=s.identificado?.chat===est.chat?s.identificado:null;est.raiz=Array.isArray(s.raiz)?s.raiz:[];est.ramos=Array.isArray(s.ramos)?s.ramos:[];for(const i of est.itens)if(i.id&&!i.versaoAnterior){est.porId.set(i.id,i);est.vistos.set(i.id,assinatura({...i,botoes:i.botoes||[]}));} est.sec = s.sec || "boas"; est.seq = s.itens.reduce((a, i) => Math.max(a, Number(i.n) || 0), 0); pintar(); } }); } catch { /* ignora */ }

  // O popup da extensão é a única interface de captura. Não cria painel na página.
  function pintar() {}
  // comandos vindos do popup da extensão (Telegram Funil)
  if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) chrome.runtime.onMessage.addListener((m,_s,responder)=>{
    if(m?.alvo!=="estudio")return;
    (async()=>{
      if(m.acao==='estado'){await capturarIdentidade();return {ok:true,gravando:est.gravando,capturando:est.capturando,explorando:est.explorando,identificado:est.identificado?.chat===chatAtual()?est.identificado:null,progresso:est.progresso,itens:est.itens.length,secao:est.sec,usuario:est.usuario,foto:est.fotoUrl,fotoLargura:est.foto?.largura||0,...resumo()};}
      if(m.acao==='parar-exploracao'){est.pararExploracao=true;return {ok:true};}
      if(m.acao==='identificar')return {ok:true,identificado:identificarBot(),...resumo()};
      if(m.acao==='explorar'){if(est.capturando)throw Error('Aguarde a captura do histórico terminar.');identificarBot();if(est.explorando)throw Error('A exploração já está em andamento.');void percorrerFunil().catch(()=>{});return {ok:true,iniciado:true};}
      if(m.acao==='parar-midias'){est.cancelarMidias=true;return {ok:true};}
      if(est.capturando||est.explorando)throw Error('Aguarde a coleta em andamento terminar.');
      if(m.acao==='zip')return gerarZip();
      if(m.acao==='midias')await capturarHistorico(true);
      else if(m.acao==='historico')await capturarHistorico();
      else if(m.acao==='revisar')await revisar();
      else if(m.acao==='gravar'){if(est.gravando)est.gravando=false;else iniciar();}
      else if(m.acao==='tela')await capturarVisivel();
      else if(m.acao==='secao'&&SECOES.some(([k])=>k===m.sec))marcar(m.sec);
      else if(m.acao==='limpar')limparTudo();
      else if(m.acao==='codigo'){conferirChat();return {ok:true,codigo:gerarCodigo(),itens:est.itens.length};}
      await capturarIdentidade();return {ok:true,gravando:est.gravando,itens:est.itens.length,secao:est.sec,usuario:est.usuario,...resumo()};
    })().then(responder,e=>responder({ok:false,erro:e.message}));return true;
  });
})();
