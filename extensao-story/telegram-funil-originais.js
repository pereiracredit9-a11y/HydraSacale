/* Leitura local dos arquivos originais do bot aberto no Telegram Web K. */
(() => {
  chrome.runtime.onMessage.addListener((pedido,sender,responder)=>{
    if(pedido?.tipo!=='ESTUDIO_FUNIL_ORIGINAIS')return;
    (async()=>{
      const u=new URL(sender.url||'');
      if(sender.id!==chrome.runtime.id||!sender.tab?.id||sender.frameId!==0||u.origin!=='https://web.telegram.org'||!u.pathname.startsWith('/k/'))throw Error('Abra o bot de origem no Telegram Web K.');
      if(!Array.isArray(pedido.mensagens)||pedido.mensagens.length>200)throw Error('Lista de mensagens inválida.');
      const [{result}]=await chrome.scripting.executeScript({target:{tabId:sender.tab.id},world:'MAIN',func:async(mensagens,chat,baixar,identidade)=>{
        try{
          const r=globalThis.rootScope,m=r?.managers;
          if(!m?.appMessagesManager||!m?.apiFileManager)throw Error('Aguarde o Telegram Web K carregar.');
          const conta=String(r.myId),hash=location.hash;
          const conferir=()=>{if(hash!==chat||location.hash!==hash||globalThis.rootScope!==r||String(r.myId)!==conta)throw Error('A conta ou conversa mudou durante a captura.');};
          conferir();const itens=[];let bot;
          for(const entrada of mensagens){
            conferir();const mid=Number(entrada.mid),peer=Number(entrada.peer);
            if(!Number.isSafeInteger(mid)||mid<=0||!Number.isSafeInteger(peer)||peer<=0)continue;
            const visivel=[...document.querySelectorAll('.bubble[data-mid][data-peer-id]')].some(el=>el.dataset.peerId===String(peer)&&(el.dataset.mid===String(mid)||[...el.querySelectorAll('.grouped-item[data-mid]')].some(n=>n.dataset.mid===String(mid))));
            if(!visivel)continue;
            const msg=await m.appMessagesManager.getMessageByPeer(peer,mid);conferir();
            if(!msg||String(msg.peerId)!==String(peer))continue;
            if(identidade&&!bot&&m.appUsersManager){
              const user=await m.appUsersManager.getUser(peer);conferir();
              if(user&&String(user.id)===String(peer)){
                bot={nome:[user.first_name,user.last_name].filter(Boolean).join(' '),usuario:user.username||user.usernames?.find(u=>u.pFlags?.active)?.username||''};
                if(baixar&&m.appProfileManager?.getFullPhoto)try{
                  const photo=await m.appProfileManager.getFullPhoto(peer);conferir();
                  const thumb=(photo?.sizes||[]).filter(s=>['photoSize','photoSizeProgressive'].includes(s._)).sort((a,b)=>b.w*b.h-a.w*a.h)[0];
                  if(photo?._==='photo'&&thumb){const blob=await m.apiFileManager.downloadMedia({media:photo,thumb});conferir();if(blob instanceof Blob&&blob.size>0&&blob.size<=3000000){bot.foto=URL.createObjectURL(blob);bot.largura=thumb.w||0;setTimeout(()=>URL.revokeObjectURL(bot.foto),300000);}}
                }catch(e){bot.erroFoto=String(e.message||e.type||'Foto indisponível');}
              }
            }
            const item={id:'k'+mid,ts:Number(msg.date)*1000||0,texto:typeof msg.message==='string'?msg.message:undefined,urls:[],esperados:0};itens.push(item);
            const markup=msg.reply_markup;
            if(markup&&['replyInlineMarkup','replyKeyboardMarkup'].includes(markup._)){
              item.teclado=markup._==='replyInlineMarkup'?'inline':'resposta';
              item.botoes=(markup.rows||[]).flatMap((row,linha)=>(row.buttons||[]).map((b,coluna)=>({texto:String(b.text||''),url:/^https?:\/\//i.test(b.url||'')?b.url:'',linha,coluna,tipo:b._,...(b.data?{dadosCallback:Array.from(b.data)}:{})}))).filter(b=>b.texto);
            }
            const externa=msg.media,media=externa?.webpage||externa?.game||externa;
            let arquivo=media?.document||media?.photo;
            if(arquivo&&typeof arquivo!=='object')arquivo=media.document?await m.appDocsManager?.getDoc(arquivo):await m.appPhotosManager?.getPhoto(arquivo);
            conferir();
            if(!arquivo||!['photo','document'].includes(arquivo._)){
              if(externa&&/Photo|Document|PaidMedia|Invoice/.test(externa._||'')){item.midia=/Photo/.test(externa._)?'foto':/Document/.test(externa._)?'video':'documento';item.esperados=1;item.erro='Mídia identificada, mas o Telegram não disponibilizou os dados do arquivo. Abra a mídia e tente novamente.';}
              continue;
            }
            const attrs=arquivo.attributes||[],mime=arquivo.mime_type||'';
            const tipo=arquivo._==='photo'?'foto':mime.startsWith('video/')||attrs.some(a=>a._==='documentAttributeVideo')?'video':mime.startsWith('audio/')||attrs.some(a=>a._==='documentAttributeAudio')?'audio':mime.startsWith('image/')?'foto':'documento';
            Object.assign(item,{midia:tipo,esperados:1,nomeOriginal:attrs.find(a=>a._==='documentAttributeFilename')?.file_name||'',mime});
            if(!baixar)continue;
            // Cópia autorizada pelo usuário: noforwards não impede a tentativa de obter o original.
            if(media.ttl_seconds||media.pFlags?.ttl_seconds){item.erro='Mídia temporária: o arquivo precisa estar disponível na sessão.';continue;}
            let thumb;
            if(arquivo._==='photo'){
              thumb=(arquivo.sizes||[]).filter(s=>['photoSize','photoSizeProgressive'].includes(s._)).sort((a,b)=>(b.w*b.h)-(a.w*a.h))[0];
              if(!thumb){item.erro='O Telegram não disponibilizou a foto original.';continue;}
            }
            const tamanho=Number(arquivo.size||thumb?.size||Math.max(0,...(thumb?.sizes||[])));item.bytes=tamanho;
            if(tamanho>150*1024*1024){item.erro='Arquivo maior que 150 MB.';continue;}
            try{
              let tempo;const transfer=m.apiFileManager.downloadMedia({media:arquivo,...(thumb?{thumb}:{})});
              let blob;try{blob=await Promise.race([transfer,new Promise((_,falha)=>{tempo=setTimeout(()=>{transfer.cancel?.();falha(Error('Tempo esgotado ao baixar o original. Tente novamente.'));},120000);})]);}finally{clearTimeout(tempo);}
              conferir();if(!(blob instanceof Blob)||!blob.size||blob.size>150*1024*1024||tamanho&&blob.size!==tamanho)throw Error('O Telegram retornou um arquivo incompleto.');
              const url=URL.createObjectURL(blob);item.urls.push(url);setTimeout(()=>URL.revokeObjectURL(url),300000);
             }catch(e){
              conferir();
              // A URL gerenciada também aproveita arquivos completos já presentes no cache do Web K.
              if(m.apiFileManager.downloadMediaURL)try{
                const url=await m.apiFileManager.downloadMediaURL({media:arquivo,...(thumb?{thumb}:{})});conferir();
                if(typeof url==='string'&&(url.startsWith('blob:https://web.telegram.org/')||url.startsWith('https://web.telegram.org/'))){item.urls=[url];item.fonte='cache-telegram';continue;}
              }catch{/* preserva o erro e tenta o player da própria mensagem */}
              // Alternativa de reprodução: vídeo da mensagem ou .audio do audio-element,
              // que no Web K pode ficar fora da árvore DOM. Nunca usa o player de outra mensagem.
              const bubble=[...document.querySelectorAll('.bubble[data-mid][data-peer-id]')].find(el=>el.dataset.peerId===String(peer)&&(el.dataset.mid===String(mid)||[...el.querySelectorAll('.grouped-item[data-mid]')].some(n=>n.dataset.mid===String(mid))));
              const alvo=bubble?.dataset.mid===String(mid)&&!bubble.querySelectorAll('.grouped-item[data-mid]').length?bubble:[...(bubble?.querySelectorAll('.grouped-item[data-mid]')||[])].find(n=>n.dataset.mid===String(mid));
              const players=[...(alvo?.querySelectorAll('video,audio')||[]),...[...(alvo?.querySelectorAll('audio-element')||[])].filter(n=>String(n.dataset?.mid||n.getAttribute?.('data-mid'))===String(mid)).map(n=>n.audio).filter(Boolean)];
              for(const player of players){
                const url=player.currentSrc||player.src||player.querySelector?.('source[src]')?.src;
                if((tipo==='video'&&player.tagName==='VIDEO'||tipo==='audio'&&player.tagName==='AUDIO')&&typeof url==='string'&&/^(blob:https:\/\/web\.telegram\.org\/|https:\/\/web\.telegram\.org\/)/.test(url)){item.urls=[url];item.reproducao=true;break;}
              }
              if(!item.urls.length)item.erro='Não foi possível obter o original: '+String(e.message||e.type||e.code||'o Telegram não retornou o arquivo')+'.';
            }
          }
          conferir();return{ok:true,itens,bot};
        }catch(e){return{ok:false,erro:e.message};}
      },args:[pedido.mensagens,String(pedido.chat||''),pedido.baixar===true,pedido.identidade===true]});
      return result;
    })().then(responder,e=>responder({ok:false,erro:e.message}));return true;
  });
})();
