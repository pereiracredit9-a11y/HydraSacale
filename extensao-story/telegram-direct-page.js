/* Executado no MAIN world apenas por chrome.scripting. Usa os gerenciadores do Web K. */
(() => {
  if(globalThis.EstudioTelegramDireto?.versao==='3.4.0')return;
  let contextoAtual='',peers=new Map();
  const falhar=t=>{throw Error(t);};
  const filtro=t=>({video:'inputMessagesFilterVideo',imagem:'inputMessagesFilterPhotos',ambos:'inputMessagesFilterPhotoVideo'}[t]||falhar('Filtro inválido.'));
  function id(v){const n=Number(v);if(!Number.isSafeInteger(n)||n>=0)falhar('Grupo inválido.');return n;}
  function media(m){
    if(m?._!=='message')return null;
    if(m.media?._==='messageMediaPhoto'&&m.media.photo?._==='photo')return{tipo:'imagem',arquivo:m.media.photo};
    const d=m.media?.document;
    if(m.media?._==='messageMediaDocument'&&d?._==='document'&&(d.mime_type?.startsWith('video/')||d.attributes?.some(a=>a._==='documentAttributeVideo'&&!a.pFlags?.round_message)))return{tipo:'video',arquivo:d};
    return null;
  }
  function registrar(p){if(!['channel','chat'].includes(p?._)||p.pFlags?.left||p.pFlags?.kicked||!p.title)return;peers.set(String(-Number(p.id)),p);}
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
    if(p?._==='chat')return{_:'inputPeerChat',chat_id:p.id};
    if(p?._==='channel'&&p.access_hash!=null)return{_:'inputPeerChannel',channel_id:p.id,access_hash:p.access_hash};
    const v=await a.m.appPeersManager.getInputPeerById(n);
    if(!v||!['inputPeerChat','inputPeerChannel'].includes(v._))falhar('Não consegui identificar este grupo. Abra-o no Telegram e conecte novamente.');
    return v;
  }
  const canal=p=>({_:'inputChannel',channel_id:p.channel_id,access_hash:p.access_hash});
  async function origemPermitida(a,p){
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
    if(d.origem===d.destino)falhar('Escolha grupos diferentes.');
    const origem=await input(a,d.origem),destino=await input(a,d.destino);
    await origemPermitida(a,origem);
    const msg=await lerMensagem(a,origem,d.mid),v=media(msg);
    if(!v||!peerIgual(msg.peer_id,origem))falhar('A mídia não está mais disponível nesta origem.');
    if(msg.pFlags?.noforwards||msg.media?.ttl_seconds||msg.media?.pFlags?.ttl_seconds)falhar('Esta mídia possui restrição de cópia.');
    if(d.filtro!=='ambos'&&v.tipo!==d.filtro)falhar('O tipo da mídia mudou. Carregue a lista novamente.');
    if(!await a.m.appMessagesManager.canSendToPeer(id(d.destino),undefined,v.tipo==='video'?'send_videos':'send_photos'))falhar('Sua conta não pode enviar este tipo de mídia no destino.');
    if(String(d.legenda||'').length>1024)falhar('A legenda deve ter até 1024 caracteres.');
    return{origem,destino,msg,...v};
  }
  function peerIgual(p,input){return input._==='inputPeerChannel'?p?._==='peerChannel'&&String(p.channel_id)===String(input.channel_id):p?._==='peerChat'&&String(p.chat_id)===String(input.chat_id);}
  async function executar(acao,d={}){
    try{
      const a=await ambiente(d.contexto);
      if(acao==='conectar')return{ok:true,contexto:a.contexto,grupos:[...peers].map(([id,p])=>({id,nome:p.title})).sort((x,y)=>x.nome.localeCompare(y.nome))};
      if(acao==='aberto'){
        const roots=[...document.querySelectorAll('.bubbles')].filter(e=>e.getClientRects().length);
        const ids=[...new Set(roots.flatMap(e=>[e.dataset.peerId,...[...e.querySelectorAll('.bubble[data-peer-id]')].map(b=>b.dataset.peerId)]).filter(x=>/^-[0-9]+$/.test(x||'')))];
        if(ids.length!==1)falhar('Abra o grupo de origem e aguarde as mensagens carregarem.');
        const p=peers.get(ids[0])||await a.m.appPeersManager.getPeer(id(ids[0]));registrar(p);
        if(!p?.title)falhar('Não identifiquei o nome do grupo aberto.');return{ok:true,grupo:{id:ids[0],nome:p.title},contexto:a.contexto};
      }
      if(acao==='pagina'){
        const p=await input(a,d.origem);await origemPermitida(a,p);
        const v=await a.api('messages.search',{peer:p,q:'',filter:{_:filtro(d.filtro)},min_date:0,max_date:0,offset_id:Number(d.offset)||0,add_offset:0,limit:100,max_id:0,min_id:0,hash:'0'});
        const lista=(v.messages||[]).filter(m=>m._==='message');
        return{ok:true,contexto:a.contexto,total:Number(v.count??lista.length),itens:lista.filter(m=>media(m)).map(m=>({id:String(m.id),tipo:media(m).tipo})),offset:lista.length?Math.min(...lista.map(m=>m.id)):0};
      }
      if(acao==='validar'){const p=await preparar(a,d);return{ok:true,tipo:p.tipo,contexto:a.contexto};}
      if(acao==='enviar'){
        if(!/^-?\d{1,20}$/.test(d.randomId||''))falhar('Identificador de envio inválido.');
        const p=await preparar(a,d),f=p.arquivo;
        const inputMedia=p.tipo==='video'?{_:'inputMediaDocument',id:{_:'inputDocument',id:f.id,access_hash:f.access_hash,file_reference:f.file_reference},pFlags:{}}:{_:'inputMediaPhoto',id:{_:'inputPhoto',id:f.id,access_hash:f.access_hash,file_reference:f.file_reference},pFlags:{}};
        a.conferir();
        // Nova mensagem com a mídia existente no Telegram. Não usa forwardMessages nem fwd_from.
        const result=await a.api('messages.sendMedia',{peer:p.destino,media:inputMedia,message:String(d.legenda||''),random_id:d.randomId,entities:[]});
        const updates=result.updates||[];
        const mapa=updates.find(u=>u._==='updateMessageID'&&String(u.random_id)===d.randomId);
        let msg=updates.map(u=>u.message).find(m=>m&&(!mapa||m.id===mapa.id)&&peerIgual(m.peer_id,p.destino));
        if(!msg&&mapa)msg=await lerMensagem(a,p.destino,mapa.id);
        const recebido=media(msg);
        if(!msg?.id||!peerIgual(msg.peer_id,p.destino)||!recebido||String(recebido.arquivo.id)!==String(f.id)||msg.message!==String(d.legenda||'')||msg.fwd_from)falhar('O envio não pôde ser confirmado no destino. Confira o grupo antes de tentar outra vez.');
        try{await a.m.apiUpdatesManager.processUpdateMessage(result);}catch{}
        return{ok:true,id:msg.id,destino:d.destino,tipo:p.tipo};
      }
      falhar('Comando desconhecido.');
    }catch(e){return{ok:false,erro:e.message||e.type||'O Telegram não concluiu a operação.'};}
  }
  globalThis.EstudioTelegramDireto={versao:'3.4.0',executar};
})();
