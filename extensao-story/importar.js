const el=id=>document.getElementById(id);let perfil=null;
const status=t=>el("status").textContent=t;
async function ler(){
  const tabs=await chrome.tabs.query({url:["https://www.instagram.com/*","https://instagram.com/*"]});
  const candidatas=tabs.filter(t=>{try{return /^\/[a-zA-Z0-9._]+\/?$/.test(new URL(t.url).pathname)&&!/^\/(explore|reels|direct|accounts|stories)\/?$/.test(new URL(t.url).pathname);}catch{return false;}});
  const tab=candidatas.find(t=>t.active)||(candidatas.length===1?candidatas[0]:null);
  if(!tab)throw Error("Abra o perfil desejado em uma aba do Instagram. Se houver várias, mantenha o perfil desejado ativo.");
  const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
    const usuario=location.pathname.split("/").filter(Boolean)[0],header=document.querySelector("main header"),meta=document.querySelector('meta[property="og:description"]')?.content||"";
    const bio=header?.querySelector('h1')?.innerText || meta.match(/Instagram:\s*["“]([\s\S]*)["”]$/)?.[1] || "";
    const foto=header?.querySelector('img[alt*="profile picture"],img[alt*="foto do perfil"],img')?.src || document.querySelector('meta[property="og:image"]')?.content || "";
    return{usuario,bio,foto};
  }});if(!r?.result?.usuario)throw Error("Não foi possível ler o perfil desta aba.");perfil=r.result;el("origem").value="@"+perfil.usuario;status("Perfil aberto: @"+perfil.usuario+". Para bio completa e foto original, use o importador Instaloader.");
}
el("lerPerfil").onclick=()=>ler().catch(e=>status(e.message));
el("tudo").onclick=()=>document.querySelectorAll("[data-opcao]").forEach(e=>e.checked=true);
el("foto").onclick=async()=>{try{await ler();const u=new URL(perfil.foto);if(u.protocol!=="https:"||!/(^|\.)(cdninstagram\.com|fbcdn\.net|instagram\.com)$/.test(u.hostname))throw Error("A foto visível não está disponível. Use o importador para baixar a foto do perfil.");await chrome.downloads.download({url:u.href,filename:"Seu-Estudio/"+perfil.usuario+"-perfil.jpg",saveAs:true});status("Download da foto visível solicitado.");}catch(e){status(e.message);}};
el("bio").onclick=async()=>{try{await ler();if(!perfil.bio)throw Error("A bio completa não está visível nesta página. Use o importador Instaloader.");await navigator.clipboard.writeText(perfil.bio);status("Texto visível da bio copiado. Confira antes de usar na sua plataforma.");}catch(e){status(e.message);}};
el("preparar").onclick=async()=>{try{const origem=el("origem").value.trim();if(!origem)throw Error("Informe um perfil ou link de um post.");const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),3000);try{const r=await fetch("http://127.0.0.1:4769/health",{signal:controller.signal});if(!r.ok)throw Error("Importador indisponível.");}finally{clearTimeout(timer);}const opcoes=Object.fromEntries([...document.querySelectorAll("[data-opcao]")].map(e=>[e.dataset.opcao,e.checked]));const url=new URL("http://127.0.0.1:4769/");url.searchParams.set("perfil",origem);url.searchParams.set("opcoes",JSON.stringify(opcoes));await chrome.tabs.create({url:url.href});status("Confira e inicie o download na página do importador local.");}catch{status("Abra Iniciar-Importador.bat no computador. Se ainda não instalou, baixe o kit abaixo e execute Preparar-Importador.bat.");}};
