/* Executado no MAIN world apenas por chrome.scripting. Usa os gerenciadores do Web K. */
(() => {
  if(globalThis.EstudioTelegramDireto?.versao==='4.134.0')return;
  let contextoAtual='',peers=new Map();
  const falhar=t=>{throw Error(t);};
  // Marca o erro como ocorrido ANTES de publicar (nada foi enviado): o serviço de fundo pode pular a mídia ou esperar, sem tratar como envio incerto.
  const antes=async fn=>{try{return await fn();}catch(e){if(e&&typeof e==='object')e.pre=true;throw e;}};
  const filtro=t=>({video:'inputMessagesFilterVideo',imagem:'inputMessagesFilterPhotos',ambos:'inputMessagesFilterPhotoVideo'}[t]||falhar('Filtro inválido.'));
  function id(v){const n=Number(v);if(!Number.isSafeInteger(n)||n===0)falhar('Grupo inválido.');return n;}
  function media(m){
    if(m?._!=='message')return null;
    if(m.media?._==='messageMediaPhoto'&&m.media.photo?._==='photo')return{tipo:'imagem',arquivo:m.media.photo};
    const d=m.media?.document;
    if(m.media?._==='messageMediaDocument'&&d?._==='document'&&(d.mime_type?.startsWith('video/')||d.attributes?.some(a=>a._==='documentAttributeVideo'&&!a.pFlags?.round_message)))return{tipo:'video',arquivo:d};
    return null;
  }
  function registrar(p){if(p?._==='user'&&(p.pFlags?.bot||p.bot)&&!p.pFlags?.deleted){peers.set(String(Number(p.id)),p);return;}if(!['channel','chat'].includes(p?._)||p.pFlags?.left||p.pFlags?.kicked||!p.title)return;peers.set(String(-Number(p.id)),p);}
  async function ambiente(esperado){
    const r=globalThis.rootScope,m=r?.managers;
    if(!r?.myId||!m?.apiManager||!m.appPeersManager)falhar('Aguarde o Telegram Web K terminar de carregar e conecte novamente.');
    const conta=await m.apiManager.getAccountNumber();
    const contexto=[String(r.myId),conta,location.pathname,location.search].join(':');
    if(esperado&&contexto!==esperado)falhar('A conta do Telegram mudou. Inicie uma nova transferência.');
    if(contextoAtual!==contexto){contextoAtual=contexto;peers=new Map();}
    for(const p of Object.values(globalThis.apiManagerProxy?.mirrors?.peers||{}))registrar(p);
    const identidade=String(r.myId),caminho=location.pathname,busca=location.search;
    const conferir=()=>{if(globalThis.rootScope!==r||String(r.myId)!==identidade||r.managers!==m||location.pathname!==caminho||location.search!==busca)falhar('A conta ou página mudou durante a operação.');};
    const api=async(nome,dados)=>{conferir();const v=await m.apiManager.invokeApi(nome,dados,{noErrorBox:true,noRetry:true,rawError:true,floodMaxTimeout:0});conferir();return v;};
    return{r,m,conta,contexto,conferir,api};
  }
  async function input(a,valor){
    const n=id(valor),p=peers.get(String(n));
    if(p?._==='user'&&(p.pFlags?.bot||p.bot)&&p.access_hash!=null)return{_:'inputPeerUser',user_id:p.id,access_hash:p.access_hash};
    if(p?._==='chat')return{_:'inputPeerChat',chat_id:p.id};
    if(p?._==='channel'&&p.access_hash!=null)return{_:'inputPeerChannel',channel_id:p.id,access_hash:p.access_hash};
    const v=await a.m.appPeersManager.getInputPeerById(n);
    if(!v||!['inputPeerChat','inputPeerChannel','inputPeerUser'].includes(v._))falhar('Não consegui identificar este grupo. Abra-o no Telegram e conecte novamente.');
    return v;
  }
  const canal=p=>({_:'inputChannel',channel_id:p.channel_id,access_hash:p.access_hash});
  async function origemPermitida(a,p){
    if(p._==='inputPeerUser'){const users=await a.api('users.getUsers',{id:[{_:'inputUser',user_id:p.user_id,access_hash:p.access_hash}]});const bot=users.find(u=>String(u.id)===String(p.user_id));if(!bot||(bot._!=='user')||!(bot.pFlags?.bot||bot.bot)||bot.pFlags?.deleted)falhar('A origem deve ser um grupo, canal ou bot disponível nesta conta.');registrar(bot);return;}
    const v=p._==='inputPeerChannel'?await a.api('channels.getChannels',{id:[canal(p)]}):await a.api('messages.getChats',{id:[p.chat_id]});
    const entidade=v.chats?.find(c=>String(c.id)===String(p.channel_id??p.chat_id));
    if(!entidade||!['channel','chat'].includes(entidade._))falhar('A origem não está disponível para esta conta.');
    if(entidade.pFlags?.noforwards)falhar('Esta origem restringe salvar/copiar mídias. A operação foi interrompida.');
    registrar(entidade);
  }
  async function lerMensagem(a,p,mid){
    const n=Number(mid);if(!Number.isSafeInteger(n)||n<=0)falhar('Mídia inválida.');
    const v=p._==='inputPeerChannel'?await a.api('channels.getMessages',{channel:canal(p),id:[{_:'inputMessageID',id:n}]}):await a.api('messages.getMessages',{id:[{_:'inputMessageID',id:n}]});
    return v.messages?.find(m=>m.id===n);
  }
  async function preparar(a,d){
    if(Number(d.destino)>=0)falhar('Escolha um grupo ou canal de destino.');
    if(d.origem===d.destino)falhar('Escolha grupos diferentes.');
    const origem=await input(a,d.origem),destino=await input(a,d.destino);
    await origemPermitida(a,origem);
    const msg=await lerMensagem(a,origem,d.mid),v=media(msg);
    if(!v||!peerIgual(msg.peer_id,origem))falhar('A mídia não está mais disponível nesta origem.');
    if(msg.pFlags?.noforwards||msg.media?.ttl_seconds||msg.media?.pFlags?.ttl_seconds)falhar('Esta mídia possui restrição de cópia.');
    if(d.filtro!=='ambos'&&v.tipo!==d.filtro)falhar('O tipo da mídia mudou. Carregue a lista novamente.');
    if(!await a.m.appMessagesManager.canSendToPeer(id(d.destino),undefined,v.tipo==='video'?'send_videos':'send_photos'))falhar('Sua conta não pode enviar este tipo de mídia no destino.');
    let legenda=String(d.legenda||'');
    if(d.legendaModo==='original'){const L=globalThis.EstudioLegenda;if(!L)falhar('Atualize a extensão e recarregue o Telegram para copiar legendas.');legenda=L.montar(msg.message,msg.entities,d.limpar,d.legenda);}
    if(legenda.length>1024)falhar('A legenda deve ter até 1024 caracteres.');
    return{origem,destino,msg,legenda,...v};
  }
  const inputMediaDe=(tipo,f)=>tipo==='video'?{_:'inputMediaDocument',id:{_:'inputDocument',id:f.id,access_hash:f.access_hash,file_reference:f.file_reference},pFlags:{}}:{_:'inputMediaPhoto',id:{_:'inputPhoto',id:f.id,access_hash:f.access_hash,file_reference:f.file_reference},pFlags:{}};
  // Álbum = mensagens com o mesmo grouped_id, quase sempre com ids vizinhos. Busca a vizinhança e junta as do mesmo grupo (fotos e vídeos).
  async function membros(a,p,mid,grupo){
    const base=Number(mid),ids=[];for(let i=base-25;i<=base+25;i++)if(i>0)ids.push({_:'inputMessageID',id:i});
    const v=p._==='inputPeerChannel'?await a.api('channels.getMessages',{channel:canal(p),id:ids}):await a.api('messages.getMessages',{id:ids});
    return (v.messages||[]).filter(m=>m?._==='message'&&String(m.grouped_id)===String(grupo)&&media(m)&&peerIgual(m.peer_id,p)).sort((x,y)=>x.id-y.id);
  }
  async function prepararGrupo(a,d){
    if(Number(d.destino)>=0)falhar('Escolha um grupo ou canal de destino.');
    if(d.origem===d.destino)falhar('Escolha grupos diferentes.');
    const origem=await input(a,d.origem),destino=await input(a,d.destino);await origemPermitida(a,origem);
    const m0=await lerMensagem(a,origem,d.mid);if(!m0||!peerIgual(m0.peer_id,origem)||!media(m0))falhar('A mídia não está mais disponível nesta origem.');
    // Imagens primeiro, vídeos embaixo (dentro de cada tipo, a ordem original).
    const lista=[...(m0.grouped_id?await membros(a,origem,d.mid,m0.grouped_id):[m0])].sort((x,y)=>(media(x).tipo==='imagem'?0:1)-(media(y).tipo==='imagem'?0:1)||x.id-y.id);
    if(!lista.length)falhar('Não consegui montar o álbum desta mídia.');
    if(lista.length>10)falhar('Este álbum tem mais de 10 mídias e não dá para enviar junto.');
    for(const m of lista){
      const v=media(m);
      if(m.pFlags?.noforwards||m.media?.ttl_seconds||m.media?.pFlags?.ttl_seconds)falhar('Esta mídia possui restrição de cópia.');
      if(!await a.m.appMessagesManager.canSendToPeer(id(d.destino),undefined,v.tipo==='video'?'send_videos':'send_photos'))falhar('Sua conta não pode enviar este tipo de mídia no destino.');
    }
    const comTexto=lista.find(m=>String(m.message||'').trim());
    let legenda=String(d.legenda||'');
    if(d.legendaModo==='original'){const L=globalThis.EstudioLegenda;if(!L)falhar('Atualize a extensão e recarregue o Telegram para copiar legendas.');legenda=L.montar(comTexto?.message||'',comTexto?.entities,d.limpar,d.legenda);}
    if(legenda.length>1024)falhar('A legenda deve ter até 1024 caracteres.');
    return{origem,destino,lista,legenda};
  }
  // Plano B do álbum: cada mídia como mensagem própria, na ordem (imagens primeiro, vídeos embaixo), legenda só na primeira.
  async function enviarUmaAUma(a,p,d,ids){
    const novas=[];
    for(let i=0;i<p.lista.length;i++){
      const v=media(p.lista[i]);a.conferir();
      const r=await a.api('messages.sendMedia',{peer:p.destino,media:inputMediaDe(v.tipo,v.arquivo),message:i===0?p.legenda:'',random_id:String(ids[i]),entities:[]});
      const up=r.updates||[],mapa=up.find(u=>u._==='updateMessageID'&&String(u.random_id)===String(ids[i]));
      let msg=up.map(u=>u.message).find(m=>m&&(!mapa||m.id===mapa.id)&&peerIgual(m.peer_id,p.destino));
      if(!msg&&mapa)msg=await lerMensagem(a,p.destino,mapa.id);
      const rec=media(msg);
      if(!msg?.id||!rec||String(rec.arquivo.id)!==String(v.arquivo.id)||msg.fwd_from||(i===0&&msg.message!==p.legenda))falhar('O envio não pôde ser confirmado no destino. Confira o grupo antes de tentar outra vez.');
      try{await a.m.apiUpdatesManager.processUpdateMessage(r);}catch{}
      novas.push(msg);
    }
    return{ok:true,ids:p.lista.map(m=>String(m.id)),destinoIds:novas.map(m=>m.id),destino:d.destino,n:p.lista.length,umaAUma:true,legenda:p.legenda};
  }
  function peerIgual(p,input){if(input._==='inputPeerUser')return p?._==='peerUser'&&String(p.user_id)===String(input.user_id);return input._==='inputPeerChannel'?p?._==='peerChannel'&&String(p.channel_id)===String(input.channel_id):p?._==='peerChat'&&String(p.chat_id)===String(input.chat_id);}
  async function executar(acao,d={}){
    try{
      const a=await ambiente(d.contexto);
      if(acao==='conectar')return{ok:true,contexto:a.contexto,grupos:[...peers].map(([id,p])=>({id,nome:p.title||p.first_name||p.username||'Bot',...(p._==='user'?{tipo:'bot'}:{})})).sort((x,y)=>x.nome.localeCompare(y.nome))};
      if(acao==='aberto'){
        const roots=[...document.querySelectorAll('.bubbles')].filter(e=>e.getClientRects().length);
        const ids=[...new Set(roots.flatMap(e=>[e.dataset.peerId,...[...e.querySelectorAll('.bubble[data-peer-id]')].map(b=>b.dataset.peerId)]).filter(x=>/^-?[0-9]+$/.test(x||'')&&Number(x)!==0))];
        if(ids.length!==1)falhar('Abra o grupo de origem e aguarde as mensagens carregarem.');
        const p=peers.get(ids[0])||await a.m.appPeersManager.getPeer(id(ids[0]));registrar(p);
        if(!p?.title&&!(p?._==='user'&&(p.pFlags?.bot||p.bot)))falhar('Não identifiquei o nome do grupo aberto.');return{ok:true,grupo:{id:ids[0],nome:p.title||p.first_name||p.username,tipo:p._==='user'?'bot':'grupo'},contexto:a.contexto};
      }
      if(acao==='pagina'){
        const p=await input(a,d.origem);await origemPermitida(a,p);
        const v=await a.api('messages.search',{peer:p,q:'',filter:{_:filtro(d.filtro)},min_date:0,max_date:0,offset_id:Number(d.offset)||0,add_offset:0,limit:100,max_id:0,min_id:0,hash:'0'});
        const lista=(v.messages||[]).filter(m=>m._==='message');
        return{ok:true,contexto:a.contexto,total:Number(v.count??lista.length),itens:lista.filter(m=>media(m)).map(m=>({id:String(m.id),tipo:media(m).tipo,...(m.grouped_id?{grupo:String(m.grouped_id)}:{})})),offset:lista.length?Math.min(...lista.map(m=>m.id)):0};
      }
      if(acao==='validar'){const p=await preparar(a,d);return{ok:true,tipo:p.tipo,contexto:a.contexto};}
      if(acao==='enviar'){
        if(!/^-?\d{1,20}$/.test(d.randomId||''))falhar('Identificador de envio inválido.');
        const p=await antes(()=>preparar(a,d)),f=p.arquivo;
        const inputMedia=p.tipo==='video'?{_:'inputMediaDocument',id:{_:'inputDocument',id:f.id,access_hash:f.access_hash,file_reference:f.file_reference},pFlags:{}}:{_:'inputMediaPhoto',id:{_:'inputPhoto',id:f.id,access_hash:f.access_hash,file_reference:f.file_reference},pFlags:{}};
        a.conferir();
        // Nova mensagem com a mídia existente no Telegram. Não usa forwardMessages nem fwd_from.
        const result=await a.api('messages.sendMedia',{peer:p.destino,media:inputMedia,message:p.legenda,random_id:d.randomId,entities:[]});
        const updates=result.updates||[];
        const mapa=updates.find(u=>u._==='updateMessageID'&&String(u.random_id)===d.randomId);
        let msg=updates.map(u=>u.message).find(m=>m&&(!mapa||m.id===mapa.id)&&peerIgual(m.peer_id,p.destino));
        if(!msg&&mapa)msg=await lerMensagem(a,p.destino,mapa.id);
        const recebido=media(msg);
        if(!msg?.id||!peerIgual(msg.peer_id,p.destino)||!recebido||String(recebido.arquivo.id)!==String(f.id)||msg.message!==p.legenda||msg.fwd_from)falhar('O envio não pôde ser confirmado no destino. Confira o grupo antes de tentar outra vez.');
        try{await a.m.apiUpdatesManager.processUpdateMessage(result);}catch{}
        return{ok:true,id:msg.id,destino:d.destino,tipo:p.tipo,legenda:p.legenda};
      }
      if(acao==='legendas'){ // amostras reais de legenda da origem, só para a prévia da limpeza (nada é enviado)
        const p=await input(a,d.origem);await origemPermitida(a,p);
        const ids=[...new Set((Array.isArray(d.mids)?d.mids:[]).map(Number).filter(n=>Number.isSafeInteger(n)&&n>0))].slice(0,60).map(n=>({_:'inputMessageID',id:n}));
        if(!ids.length)falhar('Carregue as mídias primeiro.');
        const v=p._==='inputPeerChannel'?await a.api('channels.getMessages',{channel:canal(p),id:ids}):await a.api('messages.getMessages',{id:ids});
        const itens=(v.messages||[]).filter(m=>m?._==='message'&&peerIgual(m.peer_id,p)&&String(m.message||'').trim()).slice(0,6).map(m=>({id:String(m.id),texto:String(m.message),entidades:(m.entities||[]).map(e=>({_:e._,offset:e.offset,length:e.length}))}));
        return{ok:true,contexto:a.contexto,itens};
      }
      if(acao==='enviarGrupo'){
        const ids=d.randomIds;if(!Array.isArray(ids)||!ids.length||ids.length>10||ids.some(x=>!/^-?\d{1,20}$/.test(String(x||''))))falhar('Identificadores de envio inválidos.');
        const p=await antes(()=>prepararGrupo(a,d));if(ids.length<p.lista.length)falhar('Identificadores de envio insuficientes para o álbum.');
        const multi=p.lista.map((m,i)=>{const v=media(m);return{_:'inputSingleMedia',media:inputMediaDe(v.tipo,v.arquivo),random_id:String(ids[i]),message:i===0?p.legenda:'',entities:[]};});
        a.conferir();
        // Álbum novo no destino, com as mídias já existentes no Telegram. Não encaminha (sem fwd_from).
        let result;
        try{result=await a.api('messages.sendMultiMedia',{peer:p.destino,multi_media:multi});}
        catch(e){
          // O Telegram recusou o álbum (antes de publicar qualquer coisa): manda uma a uma, imagens primeiro e vídeos embaixo.
          if(p.lista.length<2||!['MEDIA_INVALID','MEDIA_EMPTY','MULTI_MEDIA_TOO_MUCH','PHOTO_INVALID_DIMENSIONS','MEDIA_TYPE_INVALID'].includes(e?.type))throw e;
          return await enviarUmaAUma(a,p,d,ids);
        }
        const updates=result.updates||[],porRandom=new Map(updates.filter(u=>u._==='updateMessageID').map(u=>[String(u.random_id),u.id]));
        const novas=updates.map(u=>u.message).filter(m=>m&&peerIgual(m.peer_id,p.destino));
        const recebidas=multi.map(x=>novas.find(m=>m.id===porRandom.get(String(x.random_id))));
        const ok=recebidas.every((m,i)=>{const r=m&&media(m);return r&&String(r.arquivo.id)===String(media(p.lista[i]).arquivo.id)&&!m.fwd_from;})&&recebidas[0]?.message===p.legenda;
        if(!ok)falhar('O envio do álbum não pôde ser confirmado no destino. Confira o grupo antes de tentar outra vez.');
        try{await a.m.apiUpdatesManager.processUpdateMessage(result);}catch{}
        return{ok:true,ids:p.lista.map(m=>String(m.id)),destinoIds:recebidas.map(m=>m.id),destino:d.destino,n:p.lista.length,legenda:p.legenda};
      }
      falhar('Comando desconhecido.');
    }catch(e){
      // O Telegram avisa limite de envios como FLOOD_WAIT_n / SLOWMODE_WAIT_n (n = segundos): a extensão espera e repete sozinha.
      const t=String(e?.type||e?.message||''),m=/(?:FLOOD_WAIT|SLOWMODE_WAIT|FLOOD_PREMIUM_WAIT)_?(\d{1,6})/.exec(t),espera=m?Number(m[1]):0,msg=e?.message||e?.type||'O Telegram não concluiu a operação.';
      const peer=/PEER_FLOOD/.test(t),rejeitado=!!espera||peer||/CHAT_WRITE_FORBIDDEN|CHAT_SEND_MEDIA_FORBIDDEN|USER_BANNED_IN_CHANNEL|CHAT_ADMIN_REQUIRED/.test(t);
      return{ok:false,erro:espera?`O Telegram pediu uma pausa de ${espera}s (limite de envios).`:peer?'O Telegram limitou os envios desta conta por um tempo (PEER_FLOOD). Aguarde algumas horas e continue.':msg,espera,rejeitado,carregando:/terminar de carregar/.test(msg),pre:!!e?.pre};
    }
  }
  globalThis.EstudioTelegramDireto={versao:'4.134.0',executar};
})();
