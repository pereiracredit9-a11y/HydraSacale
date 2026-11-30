// Leitura explícita do seletor oficial. Nenhuma conta é trocada nesta etapa.
(() => {
  async function listar(tabId) {
    const [{result}] = await chrome.scripting.executeScript({target:{tabId},func:async()=>{
      const visible=e=>!!e.getClientRects().length,wait=ms=>new Promise(r=>setTimeout(r,ms));
      const selector=()=>[...document.querySelectorAll('[role="dialog"],dialog')].filter(visible).find(d=>/trocar de contas?|switch accounts?/i.test((d.textContent||'').slice(0,180)));
      const find=re=>[...document.querySelectorAll('button,a,[role="button"],span,[aria-label]')].filter(visible).reverse().find(e=>[e.textContent,e.getAttribute('aria-label')].some(t=>re.test((t||'').trim())));
      let d=selector(),opened=false;
      if(!d){
        if([...document.querySelectorAll('[role="dialog"],dialog')].some(visible))return {erro:'Feche o diálogo aberto no Instagram e tente identificar novamente.'};
        let b=find(/^(trocar|trocar de conta|switch|switch accounts?)$/i);
        if(!b){const more=find(/^(mais|more)$/i);more?.click();await wait(350);b=find(/^(trocar de conta|switch accounts?)$/i);}
        if(!b)return {erro:'Abra “Trocar de conta” no Instagram e clique em Identificar novamente.'};
        (b.closest('button,a,[role="button"]')||b).click();opened=true;
        for(let i=0;i<20&&!d;i++){await wait(250);d=selector();}
      }
      if(!d)return {erro:'O seletor de contas não abriu. Abra “Trocar de conta” no Instagram e tente novamente.'};
      const contas=new Map();
      for(let n=0;n<12;n++){
        for(const e of d.querySelectorAll('span,a')){
          const username=(e.textContent||'').trim().replace(/^@/,'').toLowerCase();
          if(!visible(e)||e.children.length||!/^[a-z0-9._]{1,30}$/.test(username))continue;
          let row=e.parentElement;
          for(let i=0;i<5&&row&&row!==d&&!row.querySelector('img');i++)row=row.parentElement;
          if(!row||row===d||!row.querySelector('img')||(row.textContent||'').trim().length>120)continue;
          const img=row.querySelector('img'),raw=img.currentSrc||img.src||'';
          let fotoUrl='';try{const u=new URL(raw);if(u.protocol==='https:'&&/(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(u.hostname))fotoUrl=u.href;}catch{}
          contas.set(username,{username,fotoUrl});
        }
        const scrollers=[d,...d.querySelectorAll('div,ul')].filter(e=>e.scrollHeight>e.clientHeight+20);
        if(!scrollers.length)break;
        let changed=false;for(const el of scrollers){const before=el.scrollTop;el.scrollTop=Math.min(el.scrollTop+Math.max(200,el.clientHeight),el.scrollHeight);changed ||= el.scrollTop!==before;}
        if(!changed)break;await wait(200);
      }
      if(opened){const close=d.querySelector('[aria-label="Fechar"],[aria-label="Close"]');if(close)(close.closest('button,[role="button"]')||close).click();else document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));}
      return {contas:[...contas.values()],completo:contas.size>0};
    }});
    if(result?.erro)throw Error(result.erro);return result||{contas:[],completo:false};
  }
  async function perfil(tabId,username) {
    username=String(username||'').trim().replace(/^@/,'').toLowerCase();
    if(!/^[a-z0-9._]{1,30}$/.test(username))throw Error('Informe um @ válido para a referência.');
    const data=await EstudioInstagramSession.read('/api/v1/users/web_profile_info/?username='+username,{tabId});
    const p=data.data?.user||data.user;
    if(!p||String(p.username).toLowerCase()!==username)throw Error('O Instagram não confirmou o perfil de referência.');
    let foto='';const url=p.profile_pic_url_hd||p.profile_pic_url;
    if(url){const u=new URL(url);if(u.protocol!=='https:'||!/(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(u.hostname))throw Error('A foto de referência tem uma origem inválida.');
      const response=await fetch(u.href,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000)});
      if(!response.ok)throw Error('Não foi possível ler a foto de referência.');
      const blob=await response.blob();if(blob.size>5*1024**2||!['image/jpeg','image/png'].includes(blob.type))throw Error('Use uma foto JPG ou PNG de até 5 MB.');
      const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));foto='data:'+blob.type+';base64,'+btoa(binary);
    }
    return {usuario:username,nome:String(p.full_name||''),bio:String(p.biography||''),foto};
  }
  globalThis.EstudioInstagramWorkspace={listar,perfil};
})();
