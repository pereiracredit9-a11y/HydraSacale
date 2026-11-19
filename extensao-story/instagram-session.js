// Leitura pela sessão web e troca explícita entre contas já disponíveis no Chrome.
(() => {
  const clean=s=>String(s||'').replace(/^@/,'').trim().toLowerCase();
  let switching=false;
  async function read(path,{method='GET',form={},actor,tabId}={}) {
    if(!/^\/api\/v1\/(clips\/user\/|feed\/user\/\d+\/|media\/\d+(?:_\d+)?\/info\/|accounts\/current_user\/)/.test(path))throw Error('Rota de leitura inválida.');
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
  async function ensure(tabId,username) {
    username=clean(username);if(!/^[a-z0-9._]{1,30}$/.test(username))throw Error('Escolha o usuário de destino.');
    if(switching)throw Error('Aguarde a troca de conta em andamento.');switching=true;
    try{
      const who=async()=>{const r=await read('/api/v1/accounts/current_user/?edit=true',{tabId});return clean(r.user?.username);};
      try{if(await who()===username)return {username,tabId};}catch{}
      if(chrome.tabs.get&&chrome.tabs.update){const tab=await chrome.tabs.get(tabId);if(new URL(tab.url).pathname!=='/'){await chrome.tabs.update(tabId,{url:'https://www.instagram.com/'});for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,250));if((await chrome.tabs.get(tabId)).status==='complete')break;}}}
      const [{result:r}]=await chrome.scripting.executeScript({target:{tabId},func:async username=>{
        const norm=s=>String(s||'').trim().toLowerCase(),visible=e=>!!e.getClientRects().length;
        const elements=()=>[...document.querySelectorAll('button,[role="button"],a')].filter(visible);
        const label=e=>[e.textContent,e.getAttribute?.('aria-label'),e.getAttribute?.('title'),e.querySelector?.('svg[aria-label]')?.getAttribute('aria-label')].filter(Boolean).map(s=>s.trim()).join('|');
        const encontra=re=>elements().find(e=>label(e).split('|').some(s=>re.test(s)));
        let dialog=[...document.querySelectorAll('[role="dialog"]')].find(visible);
        if(!dialog){let open=encontra(/^(trocar|switch|trocar de conta|mudar de conta|switch accounts|switch account|alternar contas)$/i);if(!open){const more=encontra(/^(mais|more|opções|options|configurações|settings)$/i);if(more){more.click();await new Promise(r=>setTimeout(r,300));open=encontra(/^(trocar de conta|switch accounts|switch account)$/i);}}if(!open)return {erro:'Abra o seletor Trocar de conta no Instagram; o botão não foi localizado.'};open.click();}
        for(let i=0;i<20;i++){
          const scopes=[...document.querySelectorAll('[role="dialog"]')].filter(visible);
          for(const scope of scopes){const labels=[...scope.querySelectorAll('span,div,a,button')].filter(e=>visible(e)&&norm(e.textContent)===username);for(const label of labels){const row=label.closest('button,[role="button"],a')||label;if(row.matches('a')&&!row.closest('[role="dialog"]'))continue;row.click();return {clicked:true};}}
          await new Promise(r=>setTimeout(r,150));
        }
        return {erro:'A conta @'+username+' não aparece no seletor. Adicione-a ao Instagram neste Chrome.'};
      },args:[username]});
      if(!r?.clicked)throw Error(r?.erro||'Troca não confirmada.');
      for(let i=0;i<18;i++){await new Promise(r=>setTimeout(r,450));try{if(await who()===username)return {username,tabId};}catch{}}
      throw Error('O Instagram não confirmou a troca para @'+username+'. Confira o seletor antes de continuar.');
    }finally{switching=false;}
  }
  globalThis.EstudioInstagramSession={read,ensure};
})();
