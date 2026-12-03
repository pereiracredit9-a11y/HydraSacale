// Leitura pela sessão web e troca explícita entre contas já disponíveis no Chrome.
(() => {
  const clean=s=>String(s||'').replace(/^@/,'').trim().toLowerCase();
  let switching=false;
  async function read(path,{method='GET',form={},actor,tabId}={}) {
    if(!/^\/api\/v1\/(clips\/user\/|feed\/user\/\d+\/|media\/\d+(?:_\d+)?\/info\/|accounts\/current_user\/|users\/web_profile_info\/\?username=[a-z0-9._]{1,30}$)/.test(path))throw Error('Rota de leitura inválida.');
    const tabs=await chrome.tabs.query({url:['https://www.instagram.com/*','https://instagram.com/*']});
    const tab=tabId?tabs.find(t=>t.id===tabId):tabs.find(t=>t.active)||tabs[0];
    if(!tab)throw Object.assign(Error('Abra o Instagram neste Chrome para ler os Reels.'),{codigo:'IG_TAB_MISSING'});
    const [{result:r}]=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:async(path,method,form,actor)=>{
      const cookie=n=>document.cookie.split(';').map(x=>x.trim()).find(x=>x.startsWith(n+'='))?.slice(n.length+1)||'';
      const before=cookie('ds_user_id');if(actor&&before!==actor)return {erro:'A conta mudou durante a captura.',codigo:'IG_ACTOR_CHANGED'};
      try{
        const claim=(()=>{try{return sessionStorage.getItem('www-claim-v2')||'0';}catch{return '0';}})();
        // 'follow' (não 'error'): o Instagram redireciona a rota de Reels em alguns perfis e o redirect barrado virava "Failed to fetch".
        const response=await fetch(path,{method,credentials:'same-origin',redirect:'follow',headers:{'X-IG-App-ID':'936619743392459','X-ASBD-ID':'129477','X-IG-WWW-Claim':claim,'X-Requested-With':'XMLHttpRequest','X-CSRFToken':cookie('csrftoken'),...(method==='POST'?{'Content-Type':'application/x-www-form-urlencoded'}:{})},...(method==='POST'?{body:new URLSearchParams(form).toString()}:{}),signal:AbortSignal.timeout(25000)});
        if(before!==cookie('ds_user_id'))return {erro:'A conta mudou durante a captura.',codigo:'IG_ACTOR_CHANGED'};
        if(response.redirected&&!/^https:\/\/(www\.)?instagram\.com\/api\/v1\//.test(response.url)){
          let checkpoint=false;try{checkpoint=/\/(challenge|checkpoint|accounts\/suspended|accounts\/confirm_email)(\/|$)/.test(new URL(response.url).pathname);}catch{}
          return {erro:checkpoint?'O Instagram pediu uma verificação de segurança. Conclua a verificação no Instagram antes de continuar.':'A rota web de leitura dos Reels foi redirecionada pelo Instagram.',codigo:checkpoint?'IG_CHECKPOINT':'IG_WEB_REDIRECT'};
        }
        let data;try{data=await response.json();}catch{return {erro:'O Instagram não retornou dados de mídia nesta leitura web.',codigo:'IG_WEB_RESPONSE'};}
        if(before!==cookie('ds_user_id'))return {erro:'A conta mudou durante a captura.',codigo:'IG_ACTOR_CHANGED'};
        if(!response.ok||data.status==='fail'){const message=String(data.message||'Leitura recusada').slice(0,180);return {erro:'Instagram web ('+response.status+'): '+message,codigo:/challenge_required|checkpoint_required/i.test(message)||data.challenge?'IG_CHECKPOINT':'IG_WEB_REJECTED'};}
        return {data};
      }catch(e){return {erro:e.message};}
    },args:[path,method,form,actor||'']});
    if(!r?.data)throw Object.assign(Error(r?.erro||'A aba não confirmou a leitura.'),{codigo:r?.codigo||'IG_WEB_RESPONSE'});return r.data;
  }
  // As trocas entram numa fila (uma por vez) e cada uma tem limite de tempo: antes, uma troca lenta fazia todas as outras falharem na hora
  // com um aviso de troca em andamento.
  let fila=Promise.resolve();const LIMITE_TROCA=50000;
  function ensure(tabId,username){
    const u=clean(username),selo=globalThis.EstudioAbaSelo;
    const exec=fila.catch(()=>{}).then(async()=>{
      selo?.marcar(tabId,{conta:u,texto:'identificando e trocando de conta…'});
      let timer;try{
        const r=await Promise.race([garantir(tabId,username),new Promise((_,rej)=>{timer=setTimeout(()=>rej(Error('A troca para @'+u+' passou de '+LIMITE_TROCA/1000+' segundos. Confira o Instagram nesta aba e tente de novo.')),LIMITE_TROCA);})]);
        selo?.marcar(tabId,{conta:u,texto:'conta confirmada',estado:'ok',limparEm:12000});return r;
      }catch(e){selo?.marcar(tabId,{conta:u,texto:String(e.message||e).slice(0,100),estado:'erro',limparEm:25000});throw e;}
      finally{clearTimeout(timer);}
    });
    fila=exec;return exec;
  }
  async function garantir(tabId,username) {
    username=clean(username);if(!/^[a-z0-9._]{1,30}$/.test(username))throw Error('Escolha o usuário de destino.');
    switching=true;
    try{
      const who=async()=>{
        try{const r=await read('/api/v1/accounts/current_user/?edit=true',{tabId}),u=clean(r.user?.username);if(u)return u;}catch{}
        try{const a=await globalThis.EstudioStoryTransport?.identity?.(),u=clean(a?.username);if(u)return u;}catch{} // identidade pela sessão (cookie), caso a leitura web falhe
        try{const s=await chrome.tabs.sendMessage(tabId,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'}),u=clean(s?.username);if(u)return u;}catch{}
        return '';
      };
      try{if(await who()===username)return {username,tabId};}catch{}
      if(chrome.tabs.get&&chrome.tabs.update){const tab=await chrome.tabs.get(tabId);if(new URL(tab.url).pathname!=='/'){await chrome.tabs.update(tabId,{url:'https://www.instagram.com/'});for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,250));if((await chrome.tabs.get(tabId)).status==='complete')break;}}}
      const [{result:r}]=await chrome.scripting.executeScript({target:{tabId},func:async username=>{
        const norm=s=>String(s||'').trim().toLowerCase(),visible=e=>!!e.getClientRects().length,espera=ms=>new Promise(r=>setTimeout(r,ms));
        const CLICAVEL='button,[role="button"],[role="menuitem"],[role="link"],a,div[tabindex],span[tabindex]';
        // Clique "real": o Instagram novo ignora o .click() simples em várias telas; manda a sequência completa de ponteiro e mouse.
        const clicar=e=>{try{e.scrollIntoView?.({block:'center'});if(typeof e.dispatchEvent==='function'&&typeof MouseEvent==='function'){const r=e.getBoundingClientRect?.()||{left:0,top:0,width:0,height:0},o={bubbles:true,cancelable:true,view:window,clientX:r.left+r.width/2,clientY:r.top+r.height/2,button:0};for(const t of ['pointerdown','mousedown','pointerup','mouseup']){const E=t.startsWith('pointer')&&typeof PointerEvent==='function'?PointerEvent:MouseEvent;e.dispatchEvent(new E(t,o));}}}catch{}e.click();};
        const rotulos=e=>[e.textContent,e.getAttribute?.('aria-label'),e.getAttribute?.('title'),e.querySelector?.('svg[aria-label]')?.getAttribute('aria-label')].filter(Boolean).map(s=>s.trim());
        // Procura por texto em qualquer elemento visível (menus novos do Instagram nem sempre usam <button>/<a>) e clica no pai clicável.
        const procura=re=>{const lista=[...document.querySelectorAll(CLICAVEL+',div,span,svg')].filter(visible).filter(e=>rotulos(e).some(s=>s.length<40&&re.test(s)));if(!lista.length)return null;const menor=Math.min(...lista.map(e=>(e.textContent||'').length)),empate=lista.filter(e=>(e.textContent||'').length===menor),fundo=empate[empate.length-1];return {fundo,clicavel:fundo.closest(CLICAVEL)||fundo};}; // empate: o mais interno (o mais externo é só um contêiner e o clique caía no lugar errado)
        const acha=re=>procura(re)?.clicavel||null;
        const descreve=e=>e?(e.tagName||'?').toLowerCase()+(e.getAttribute?.('role')?'[role='+e.getAttribute('role')+']':'')+':'+String(e.textContent||'').trim().slice(0,20):'nenhum';
        const TROCAR=/^(trocar|trocar de conta|trocar de contas|trocar conta|alternar contas?|mudar de conta|trocar perfil|switch accounts?|switch)$/i;
        const MAIS=/^(mais|more|opções|options|configurações|settings|menu)$/i;
        // Só vale o diálogo que é de fato o seletor (título "Trocar de conta" ou com o @ procurado). Outro diálogo aberto
        // (Novo, Nota, notificações…) é fechado antes, senão a troca olha o lugar errado e conclui que o seletor está vazio.
        const SELETOR=/(trocar de contas?|switch accounts?)/i;
        const ehSeletor=d=>SELETOR.test((d.textContent||'').slice(0,240))||[...d.querySelectorAll('span,div')].some(e=>visible(e)&&norm(e.textContent)===username);
        const dialogos=()=>[...document.querySelectorAll('[role="dialog"]')].filter(visible);
        let alvoClique=null,dialog=dialogos().find(ehSeletor);
        if(!dialog){
          for(let k=0;k<3&&dialogos().length;k++){
            const fechar=dialogos().map(d=>d.querySelector('[aria-label="Fechar"],[aria-label="Close"]')).find(Boolean);
            if(fechar)(fechar.closest('button,[role="button"]')||fechar).click();else document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
            await espera(350);
          }
        }
        if(!dialog){
          let open=procura(TROCAR);
          if(!open){const more=acha(MAIS);if(more){clicar(more);for(let i=0;i<14&&!open;i++){await espera(250);open=procura(TROCAR);}}}
          if(!open){const vistos=[...new Set([...document.querySelectorAll('a,button,[role="button"],[role="menuitem"]')].filter(visible).flatMap(rotulos).filter(s=>s&&s.length<30))].slice(0,14).join(' | ');return {erro:'Abra o seletor Trocar de conta no Instagram; o botão não foi localizado. Na tela: '+vistos};}
          // abre o seletor e confere que o diálogo apareceu; se não, tenta de novo clicando no link, no ancestral clicável e no pai
          for(let t=0;t<3&&!dialogos().some(ehSeletor);t++){
            alvoClique=t===0?open.fundo:t===1?open.clicavel:(open.clicavel.parentElement||open.clicavel);clicar(alvoClique);
            for(let i=0;i<10&&!dialogos().some(ehSeletor);i++)await espera(250);
          }
        }
        for(let i=0;i<24;i++){
          const scopes=[...document.querySelectorAll('[role="dialog"]')].filter(visible);
          if(i>=4&&!scopes.length)scopes.push(document.body); // o seletor nem sempre é role=dialog: procura o @ na página (a conta de destino só aparece ali)
          for(const scope of scopes){const labels=[...scope.querySelectorAll('span,div,a,button')].filter(e=>visible(e)&&norm(e.textContent)===username);for(const label of labels){if(scope===document.body&&label.closest('main,article,header,nav a[href^="/"]'))continue;const row=label.closest('button,[role="button"],[role="menuitem"],[role="link"],div[tabindex],a:not([href^="/"])')||label;clicar(row);return {clicked:true};}}
          // a lista de contas rola: se o @ não apareceu, desce a lista (a conta pode estar mais abaixo) e procura de novo
          if(i>=2)for(const sc of scopes)for(const el of [sc,...sc.querySelectorAll('div,ul')])if(el.scrollHeight>el.clientHeight+20)el.scrollTop=Math.min(el.scrollTop+Math.max(200,el.clientHeight*0.7),el.scrollHeight);
          await espera(250);
        }
        const nomes=[...new Set([...document.querySelectorAll('[role="dialog"] span,[role="menu"] span,[role="listbox"] span')].filter(visible).map(e=>e.textContent.trim()).filter(s=>s&&s.length<40))].slice(0,40).join(' | ');
        return {erro:'A conta @'+username+' não aparece no seletor ('+(nomes||'seletor vazio')+'; diálogos abertos: '+dialogos().length+'; clique em: '+descreve(alvoClique)+'). Adicione-a ao Instagram neste Chrome.'};      },args:[username]});
      if(!r?.clicked)throw Error(r?.erro||'Troca não confirmada.');
      for(let i=0;i<40;i++){await new Promise(r=>setTimeout(r,500));try{if(await who()===username)return {username,tabId};}catch{}} // até 20 s: a troca recarrega a página
      let atual='',tela='';try{atual=await who();}catch{}
      try{const [{result}]=await chrome.scripting.executeScript({target:{tabId},func:()=>{const v=e=>!!e.getClientRects().length,d=[...document.querySelectorAll('[role="dialog"]')].filter(v).map(x=>(x.textContent||'').trim().slice(0,90));return ([...document.querySelectorAll('input[type="password"]')].some(v)?'o Instagram pede a senha; ':'')+(d.length?'diálogo aberto: '+d.join(' | '):'nenhum diálogo aberto');}});tela=result||'';}catch{}
      throw Error('O Instagram não confirmou a troca para @'+username+' (a conta ativa continua @'+(atual||'?')+'; '+(tela||'tela não lida')+').');
    }finally{switching=false;}
  }
  async function criarAbaReservada(url){if(chrome.windows?.create){const w=await chrome.windows.create({url,focused:false,type:'popup',width:1100,height:800});return w.tabs?.[0]||(await chrome.tabs.query({windowId:w.id}))[0];}return chrome.tabs.create({url,active:false});}
  async function readReelsPage({username,userId,actor,cursor=''}){
    username=clean(username);if(!/^[a-z0-9._]{1,30}$/.test(username)||!/^\d+$/.test(userId||''))throw Error('Perfil de origem inválido.');
    const offset=cursor.startsWith('web:')?Number(cursor.slice(4)):0;if(!Number.isSafeInteger(offset)||offset<0)throw Error('Continuação de Reels inválida.');
    const key='reels-web-v3-'+actor+'-'+username,scriptId='estudio-reels-'+username.replace(/[^a-z0-9]/g,'-'),base='https://www.instagram.com/'+username+'/reels/',url=base+'?__estudio_uid='+userId;
    let saved=(await chrome.storage.session.get(key))[key],tab;
    if(saved)try{tab=await chrome.tabs.get(saved.tabId);if(tab.url!==url)tab=null;}catch{}
    if(!tab){
      try{await chrome.scripting.unregisterContentScripts({ids:[scriptId]});}catch{}
      await chrome.scripting.registerContentScripts([{id:scriptId,matches:[base+'*','https://www.instagram.com/reel/*','https://www.instagram.com/*/reel/*'],js:['instagram-reels-page.js'],runAt:'document_start',world:'MAIN',persistAcrossSessions:false}]);
      tab=await criarAbaReservada(url);await chrome.storage.session.set({[key]:{tabId:tab.id}});
    }
    let snapshot;
    for(let i=0;i<35;i++){
      await new Promise(r=>setTimeout(r,i?700:300));
      try{const [{result:r}]=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:(username,actor,offset)=>{
        if(location.protocol!=='https:'||!/(^|\.)instagram\.com$/.test(location.hostname))return null;
        if(/\/(challenge|checkpoint)\//.test(location.pathname))return {erro:'Conclua a verificação de segurança no Instagram.',codigo:'IG_CHECKPOINT'};
        if(location.pathname!=='/'+username+'/reels/')return document.readyState==='loading'?null:{erro:'O Instagram não abriu a página de Reels deste perfil.'};
        const id=document.cookie.split(';').map(s=>s.trim()).find(s=>s.startsWith('ds_user_id='))?.slice(11);
        if(actor&&id!==actor)return {erro:'A conta mudou durante a captura.',codigo:'IG_ACTOR_CHANGED'};
        const s=window.__ESTUDIO_REELS_PAGE__;if(!s)return null;
        const covers=new Map();for(const a of document.querySelectorAll('a[href*="/reel/"]')){const code=a.getAttribute('href')?.match(/\/reel\/([^/?#]+)\//)?.[1],img=a.querySelector('img'),src=img?.currentSrc||img?.src;if(code&&src)covers.set(code,src);}
        for(const m of s.items)if(!m.image_versions2?.candidates?.length&&covers.has(m.code)){try{const u=new URL(covers.get(m.code));if(u.protocol==='https:'&&/(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(u.hostname))m.image_versions2={candidates:[{url:u.href}]};}catch{}}
        if(s.items.length<=offset&&s.more!==false)window.scrollTo(0,Math.max(document.body.scrollHeight,document.documentElement.scrollHeight));
        return {items:s.items,more:s.more,pending:s.pending,diagnostico:s.diagnostico};
      },args:[username,actor,offset]});snapshot=r;}catch{continue;}
      if(snapshot?.erro)throw Object.assign(Error(snapshot.erro),{codigo:snapshot.codigo});
      if(snapshot?.items?.length>offset&&(i>=4||snapshot.items.slice(offset,offset+50).every(m=>!m.pendente||m.image_versions2?.candidates?.length))||snapshot?.more===false)break;
    }
    if(!snapshot?.items?.length&&snapshot?.more!==false){console.info('EstudioReelsPagina '+JSON.stringify(snapshot?.diagnostico||{observer:false}));throw Error('Não foi possível identificar os arquivos de vídeo recebidos pela página de Reels. A captura está incompleta.');}
    const items=(snapshot.items||[]).slice(offset,offset+50).filter(m=>!m.user?.pk||m.user.pk===userId);
    const end=offset+items.length,more=end<(snapshot.items||[]).length||snapshot.more!==false;
    if(!items.length&&more)throw Error('O Instagram não confirmou a próxima página de Reels. A lista encontrada foi preservada.');
    if(!more){await chrome.tabs.remove(tab.id);await chrome.storage.session.remove(key);try{await chrome.scripting.unregisterContentScripts({ids:[scriptId]});}catch{}}
    return {items,_pagina:true,paging_info:{more_available:more,max_id:more?'web:'+end:''}};

  }
  async function readReelFile({username,userId,actor,mediaId,code}){
    username=clean(username);if(!/^[a-z0-9._]{1,30}$/.test(username)||!/^\d+$/.test(userId||'')||!/^\d+(?:_\d+)?$/.test(mediaId||'')||!/^[a-zA-Z0-9_-]{3,30}$/.test(code||''))throw Error('Identificação do Reel inválida.');
    const scriptId='estudio-reels-'+username.replace(/[^a-z0-9]/g,'-'),key='reels-file-v3-'+actor+'-'+username,url='https://www.instagram.com/reel/'+code+'/?__estudio_target='+username+'&__estudio_uid='+userId;
    if(!(await chrome.scripting.getRegisteredContentScripts({ids:[scriptId]})).length)await chrome.scripting.registerContentScripts([{id:scriptId,matches:['https://www.instagram.com/'+username+'/reels/*','https://www.instagram.com/reel/*','https://www.instagram.com/*/reel/*'],js:['instagram-reels-page.js'],runAt:'document_start',world:'MAIN',persistAcrossSessions:false}]);
    let tab,saved=(await chrome.storage.session.get(key))[key];if(saved)try{tab=await chrome.tabs.get(saved.tabId);}catch{}
    if(tab)await chrome.tabs.update(tab.id,{url});else{tab=await criarAbaReservada(url);await chrome.storage.session.set({[key]:{tabId:tab.id}});}
    for(let i=0;i<35;i++){
      await new Promise(r=>setTimeout(r,700));let result;
      try{result=(await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:(actor,mediaId,code)=>{
        if(location.protocol!=='https:'||!/(^|\.)instagram\.com$/.test(location.hostname))return null;
        if(/\/(challenge|checkpoint)\//.test(location.pathname))return {erro:'Conclua a verificação de segurança no Instagram.',codigo:'IG_CHECKPOINT'};
        if(!location.pathname.endsWith('/reel/'+code+'/'))return null;
        const id=document.cookie.split(';').map(s=>s.trim()).find(s=>s.startsWith('ds_user_id='))?.slice(11);if(id!==actor)return {erro:'A conta mudou durante a captura.',codigo:'IG_ACTOR_CHANGED'};
        const m=window.__ESTUDIO_REELS_PAGE__?.items?.find(x=>x.pk.split('_')[0]===mediaId.split('_')[0]);if(!m)return null;
        if(m.video_versions?.length)return {media:m};
        const src=document.querySelector('video')?.currentSrc||document.querySelector('video')?.src;try{const u=new URL(src);if(u.protocol==='https:'&&/(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(u.hostname))return {media:{...m,pendente:false,video_versions:[{url:u.href}]}};}catch{}return null;
      },args:[actor,mediaId,code]}))[0]?.result;}catch{continue;}
      if(result?.erro)throw Object.assign(Error(result.erro),{codigo:result.codigo});
      if(result?.media)return {items:[result.media],_pagina:true};
    }
    throw Error('O Instagram não forneceu o vídeo completo do Reel '+code+'. O arquivo não foi substituído por uma capa.');

  }
  async function closeReelsPages({username,actor}){username=clean(username);for(const kind of ['reels-web-','reels-file-','reels-web-v2-','reels-file-v2-','reels-web-v3-','reels-file-v3-']){const key=kind+actor+'-'+username,saved=(await chrome.storage.session.get(key))[key];if(saved?.tabId)try{await chrome.tabs.remove(saved.tabId);}catch{}await chrome.storage.session.remove(key);}try{await chrome.scripting.unregisterContentScripts({ids:['estudio-reels-'+username.replace(/[^a-z0-9]/g,'-')]});}catch{}}
  globalThis.EstudioInstagramSession={read,ensure,readReelsPage,readReelFile,closeReelsPages};
})();
