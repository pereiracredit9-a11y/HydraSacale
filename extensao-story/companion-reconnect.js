// Reconnects only the already-authorized content scripts. Never starts a job or publishes.
(() => {
  const painel=u=>['https://hydrascale.com.br','https://www.hydrascale.com.br','https://hydrascale.vercel.app','https://hydra-sacale.vercel.app','https://escallehot.vercel.app'].includes(u.origin)||u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname);
  const instagram=u=>u.protocol==='https:'&&['instagram.com','www.instagram.com'].includes(u.hostname);
  const pending=new Map();
  function recuperarAba(tab){
    let u;try{u=new URL(tab.url||'');}catch{return Promise.resolve({ok:false});}
    if(!tab.id||!painel(u)&&!instagram(u))return Promise.resolve({ok:false});
    if(pending.has(tab.id))return pending.get(tab.id);
    const files=painel(u)?['licenca-gate.js','story-draft.js','content-bridge.js']:['licenca-gate.js','instagram-identity.js','story-draft.js','content-instagram.js','mono-desenho.js','mono-progresso.js','companion-dock.js','maturador-content.js'];
    const op=Promise.resolve().then(()=>chrome.scripting.executeScript({target:{tabId:tab.id},files})).then(()=>({ok:true,tabId:tab.id}),()=>({ok:false,tabId:tab.id})).finally(()=>pending.delete(tab.id));pending.set(tab.id,op);return op;
  }
  async function reconectarAbas(soPainel=false){
    const urls=['https://hydrascale.com.br/*','https://www.hydrascale.com.br/*','https://hydrascale.vercel.app/*','https://hydra-sacale.vercel.app/*','https://escallehot.vercel.app/*','http://localhost/*','http://127.0.0.1/*',...(soPainel?[]:['https://www.instagram.com/*','https://instagram.com/*'])];
    return Promise.all((await chrome.tabs.query({url:urls})).map(recuperarAba));
  }
  const iniciar=()=>reconectarAbas().catch(()=>{});
  globalThis.EstudioCompanionReconnect={recuperarAba,reconectarAbas,reconectarPainel:()=>reconectarAbas(true)};
  chrome.runtime.onInstalled?.addListener(iniciar);chrome.runtime.onStartup?.addListener(iniciar);
  chrome.tabs.onUpdated?.addListener((id,change,tab)=>{if(change.status==='complete')recuperarAba({...tab,id});});
  iniciar();
})();
