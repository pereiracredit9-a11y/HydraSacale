// Somente leitura da sessão; exportação não altera perfis nem publica posts.
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
  if(m?.tipo!=='ESTUDIO_PERFIL_CAPTURA')return;
  if(sender.id!==chrome.runtime.id||!sender.url?.startsWith(chrome.runtime.getURL(''))){reply({ok:false,erro:'Origem não autorizada.'});return false;}
  const d=m.dados||{};
  if(!['profile','feed','reels','media','finish'].includes(d.section)){reply({ok:false,erro:'Operação inválida.'});return false;}
  EstudioStoryTransport.profileArchiveRead(d).then(r=>reply({ok:true,...r}),e=>reply({ok:false,erro:e.message}));return true;
});
