importScripts("licenca-gate.js", "licenca.js");
importScripts("atualizacao-check.js");
importScripts("companion-reconnect.js", "temp-email.js");
importScripts("email-reader.js");
importScripts("account-vault.js", "story-offscreen.js");
importScripts("aba-selo.js", "story-transport.js", "instagram-session.js", "story-scheduler.js", "maturador-core.js", "maturador-outlook.js", "maturador-email-usage.js", "maturador-cadastro.js", "maturador-zernio.js", "accountcenter-background.js", "maturador-background.js", "telegram-downloads.js", "telegram-direct-background.js", "funil-zip-background.js", "telegram-funil-originais.js");
importScripts("maturador-local.js");
importScripts("story-padrao.js");
const VERSAO = "1.1.7";
importScripts('profile-capture-background.js', 'instagram-workspace.js');
// Ícone da barra no tema do painel.
const vestirIcone = (tema) => { const icone = (tema || "monobots") === "monobots" ? "mono-icone.png" : "logo.png"; globalThis.chrome?.action?.setIcon?.({ path: { 128: icone } })?.catch?.(() => {}); };
globalThis.chrome?.storage?.local?.get?.("temaPlataforma")?.then?.((r) => vestirIcone(r?.temaPlataforma))?.catch?.(() => {});
globalThis.chrome?.storage?.onChanged?.addListener?.((mudancas, area) => { if (area === "local" && mudancas.temaPlataforma) vestirIcone(mudancas.temaPlataforma.newValue); });
const tipos = ["ESTUDIO_CHECK_INSTAGRAM_SESSION", "ESTUDIO_DIAGNOSTICAR_INSTAGRAM", "ESTUDIO_PREPARAR_STORY_COM_LINK", "ESTUDIO_PUBLICAR_STORY", "ESTUDIO_AGENDAR_STORY", "ESTUDIO_LISTAR_STORIES_AGENDADOS", "ESTUDIO_CANCELAR_STORY_AGENDADO"];
const limpo = u => String(u || "").replace(/^@/, "").trim().toLowerCase();
const memoria = new Map();
const publicacoesEmAndamento = new Set();
const prazo = (p, ms = 5000) => new Promise((resolve,reject) => { const t=setTimeout(()=>reject(Error("A aba não respondeu a tempo.")),ms); p.then(v=>{clearTimeout(t);resolve(v);},e=>{clearTimeout(t);reject(e);}); });
async function guardar(k,v) { memoria.set(k,v); if(chrome.storage?.session) await chrome.storage.session.set({[k]:v}); }
async function ler(k) { return chrome.storage?.session ? (await chrome.storage.session.get(k))[k] : memoria.get(k); }
function remetentePermitido(sender) {
  try { const u=new URL(sender.url || sender.tab?.url); return u.protocol==="chrome-extension:" || ["https://hydrascale.com.br", "https://www.hydrascale.com.br", "https://hydrascale.vercel.app", "https://hydra-sacale.vercel.app","https://escallehot.vercel.app"].includes(u.origin) || u.protocol==="http:" && ["localhost","127.0.0.1"].includes(u.hostname); } catch { return false; }
}
async function verificarAba(tab) {
  try {
    let status;try{status=await prazo(chrome.tabs.sendMessage(tab.id,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'}));}catch{}
    if(status?.licenca==='bloqueada')return {id:tab.id,title:tab.title||'Instagram',url:tab.url,...status};
    if(!status?.versao||status.versao!==VERSAO){
      await chrome.scripting.executeScript({target:{tabId:tab.id},files:['licenca-gate.js','instagram-identity.js','story-draft.js','content-instagram.js','mono-desenho.js','mono-progresso.js','companion-dock.js','maturador-content.js']});
      status=await prazo(chrome.tabs.sendMessage(tab.id,{tipo:'ESTUDIO_CHECK_INSTAGRAM_SESSION'}));
    }
    return {id:tab.id,title:tab.title||'Instagram',url:tab.url,ativa:!!tab.active,...status};
  }catch(e){return {id:tab.id,title:'Instagram',url:tab.url,ok:false,sessionLooksActive:false,note:'Não foi possível reconectar o Companion nesta aba. Confira o acesso da extensão ao Instagram.',erro:e.message};}
}
async function diagnosticar(msg) {
  await globalThis.EstudioCompanionReconnect?.reconectarPainel();
  const tabs=(await chrome.tabs.query({url:["https://www.instagram.com/*","https://instagram.com/*"]})).slice(0,10);
  const expected=limpo(msg.expectedUsername);
  let confirmada=null,erroTroca='';
  if(expected && tabs.length && globalThis.EstudioInstagramSession){
    try{confirmada=await EstudioInstagramSession.ensure(tabs.find(t=>t.id===msg.tabId)?.id || tabs.find(t=>t.active)?.id || tabs[0].id,expected);}catch(e){erroTroca=e.message;} // a troca falhou, mas as abas achadas continuam na resposta (a tela precisa listá-las)
  }
  if(msg.listarContas===true){if(!tabs.length)throw Error('Abra o Instagram neste Chrome antes de identificar as contas.');const tab=tabs.find(t=>t.id===msg.tabId)||tabs.find(t=>t.active)||tabs[0];return {ok:true,versao:VERSAO,tabId:tab.id,...await EstudioInstagramWorkspace.listar(tab.id)};}
  if(msg.perfilOrigem){if(!tabs.length)throw Error('Abra o Instagram para ler a referência.');return {ok:true,versao:VERSAO,perfil:await EstudioInstagramWorkspace.perfil(tabs.find(t=>t.id===msg.tabId)?.id||tabs[0].id,msg.perfilOrigem)};}
  const abas=await Promise.all(tabs.map(verificarAba));
  if(confirmada){const a=abas.find(a=>a.id===confirmada.tabId);if(a)Object.assign(a,{username:confirmada.username,ok:true,sessionLooksActive:true});}
  if(abas.some(a=>!a.username)&&globalThis.EstudioStoryTransport?.identity){try{const actual=await EstudioStoryTransport.identity();for(const a of abas)if(!a.username){a.username=actual.username;a.sessionLooksActive=true;a.ok=true;a.note='Conta identificada pela sessao conectada.';}}catch{}}
  // Photo and display name of the connected profile, shown in the Maturador; failures are harmless.
  try{if(abas.some(a=>a.username)&&globalThis.EstudioStoryTransport?.identity){const who=await EstudioStoryTransport.identity();for(const a of abas)if(a.username&&limpo(a.username)===who.username){a.fotoUrl=who.fotoUrl||'';a.nome=who.nome||'';}}}catch{}
  const candidatas=abas.filter(a=>a.sessionLooksActive && (!expected || limpo(a.username)===expected));
  const selecionada=candidatas.find(a=>a.id===msg.tabId) || (candidatas.length===1?candidatas[0]:null);
  if(msg.marcar===true){const alvo=selecionada||abas.find(a=>a.ativa)||abas[0];if(alvo)globalThis.EstudioAbaSelo?.marcar(alvo.id,{conta:alvo.username||'',texto:'aba encontrada',estado:'ok',limparEm:10000});}
  return {ok:true,versao:VERSAO,abas,selecionada:selecionada?.id || null,instagramTab:abas.length>0,sessionLooksActive:!!selecionada?.sessionLooksActive,username:selecionada?.username || null,erroTroca:erroTroca||undefined,note:!abas.length?"Abra o Instagram no mesmo perfil do Chrome usado pelo Estúdio.":(erroTroca&&!selecionada)?erroTroca:selecionada?.username?`Perfil identificado: @${selecionada.username}.`:"Selecione a aba e confira o perfil aberto no Instagram."};
}
async function exigirConta(tab,msg) {
  const status=await verificarAba(tab);
  if(!status.sessionLooksActive) throw Error(status.note || "Entre no Instagram antes de continuar.");
  const expected=limpo(msg.expectedUsername), atual=limpo(status.username);
  if(expected && atual && expected!==atual) throw Error(`A aba está em @${atual}, mas o Estúdio selecionou @${expected}. Troque a conta no Instagram.`);
  if(!atual && !msg.confirmAccount) throw Error("Não consegui identificar o usuário desta aba. Confira a conta no Instagram e marque a confirmação no Estúdio.");
  return status;
}
chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{
  if(!tipos.includes(msg?.tipo) || !remetentePermitido(sender)) return false;
  const publicando = ["ESTUDIO_PUBLICAR_STORY", "ESTUDIO_AGENDAR_STORY"].includes(msg.tipo), lock = sender.tab?.id;
  if(publicando && publicacoesEmAndamento.has(lock)) { sendResponse({ok:false,published:false,note:"O envio deste Story já está em andamento."}); return false; }
  if(publicando) publicacoesEmAndamento.add(lock);
  const terminar = resultado => { if(publicando)publicacoesEmAndamento.delete(lock); sendResponse(resultado); };
  (async()=>{
    if(["ESTUDIO_CHECK_INSTAGRAM_SESSION","ESTUDIO_DIAGNOSTICAR_INSTAGRAM"].includes(msg.tipo)) return diagnosticar(msg);
    if(!sender.tab?.id) throw Error("Abra o Estúdio para preparar o Story.");
    const chave=`story-${sender.tab.id}`;
    const owner = {ownerOrigin:new URL(sender.url || sender.tab.url).origin, ownerKey:msg.ownerKey};
    if(msg.tipo === "ESTUDIO_LISTAR_STORIES_AGENDADOS") return EstudioStoryScheduler.list(owner);
    if(msg.tipo === "ESTUDIO_CANCELAR_STORY_AGENDADO") return EstudioStoryScheduler.cancel(msg.jobId, owner);
    if(msg.tipo === "ESTUDIO_AGENDAR_STORY") {
      const salvo = await ler(chave);
      if(!salvo || salvo.draftId!==msg.draftId || salvo.status!=="preparado") throw Error("Prepare e confira o Story antes de agendar.");
      const r = await EstudioStoryScheduler.schedule({...owner,tabId:salvo.tabId,draftId:salvo.draftId,expectedUsername:salvo.expectedUsername,when:msg.when,repeatEveryMs:msg.repeatEveryMs,campaignId:msg.campaignId,campaignName:msg.campaignName});
      if(r.scheduled) {
        await guardar(chave,{...salvo,status:"agendado",jobId:r.job.id});
        chrome.tabs.sendMessage(salvo.tabId,{tipo:"ESTUDIO_STORY_AGENDADO",when:r.job.when}).catch(()=>{});
      }
      return r;
    }
    if(msg.tipo==="ESTUDIO_PUBLICAR_STORY") {
      const salvo=await ler(chave);
      if(!salvo || salvo.draftId!==msg.draftId || salvo.status!=="preparado") throw Error("O rascunho não corresponde a esta aba. Confira o estado no Instagram antes de preparar outro.");
      if(salvo.modo==="cofre") {
        await guardar(chave,{...salvo,status:"envio-solicitado"});
        let r;try{r=await EstudioStoryTransport.publish(sender.tab?.id||0,{...msg,expectedUsername:salvo.expectedUsername});}
        catch(e){await guardar(chave,{...salvo,status:"indefinido"});throw e;}
        await guardar(chave,{...salvo,status:r?.published?"publicado":r?.uncertain?"indefinido":"revisar"});
        return r;
      }
      const tab=await chrome.tabs.get(salvo.tabId); await exigirConta(tab,{...msg,expectedUsername:salvo.expectedUsername});
      await guardar(chave,{...salvo,status:"envio-solicitado"}); // a aba não precisa ir para o primeiro plano: o envio sai pela sessão, sem clicar na página.
      let r;try{r=await chrome.tabs.sendMessage(tab.id,{...msg,expectedUsername:salvo.expectedUsername});}catch{
        await guardar(chave,{...salvo,status:"indefinido"});return {ok:false,published:false,uncertain:true,note:"A comunicação caiu durante o envio. Confira o perfil antes de tentar novamente."};
      }
      await guardar(chave,{...salvo,status:r?.published?"publicado":r?.uncertain?"indefinido":"revisar"}); return r;
    }
    // Conta no cofre: monta a mídia aqui e publica pela sessão guardada — sem aba do Instagram.
    const cofre=globalThis.EstudioContaCofre;
    if(cofre && msg.expectedUsername && await cofre.obter(msg.expectedUsername)){
      const anterior=await ler(chave);
      if(["envio-solicitado","indefinido"].includes(anterior?.status)) throw Error("Existe um envio sem confirmação. Confira o perfil antes de preparar outra publicação.");
      if(!globalThis.EstudioStoryOffscreen) throw Error("Recarregue a extensão: o modo sem aba não foi carregado.");
      const composto=await globalThis.EstudioStoryOffscreen.compor(msg.draft);
      const r=await EstudioStoryTransport.prepare(sender.tab?.id||0,{...msg,draftId:msg.requestId,draft:{...msg.draft,...composto}});
      if(r?.prepared){await guardar(chave,{tabId:sender.tab?.id||0,draftId:msg.requestId,expectedUsername:msg.expectedUsername,modo:"cofre",status:"preparado",em:Date.now()});return {...r,tabId:sender.tab?.id||0,draftId:msg.requestId};}
      return r;
    }
    const tabs=await chrome.tabs.query({url:["https://www.instagram.com/*","https://instagram.com/*"]});
    let tab=tabs.find(t=>t.id===msg.tabId);
    if(!tab) { const diag=await diagnosticar(msg); tab=tabs.find(t=>t.id===diag.selecionada); }
    if(!tab&&!tabs.length){
      // Sem aba do Instagram aberta: abre uma em segundo plano (sem tirar você da tela) e espera carregar.
      tab=await chrome.tabs.create({url:"https://www.instagram.com/",active:false});
      await chrome.tabs.update(tab.id,{autoDiscardable:false}).catch(()=>{});
      for(let i=0;i<40;i++){const t=await chrome.tabs.get(tab.id);if(t.status==="complete")break;await new Promise(r=>setTimeout(r,500));}
      await new Promise(r=>setTimeout(r,2500));
    }
    if(!tab) throw Error("Selecione a aba correta no teste de conexão antes de preparar o Story.");
    await exigirConta(tab,msg);
    const anterior=await ler(chave);
    if(["envio-solicitado","indefinido"].includes(anterior?.status)) throw Error("Existe um envio sem confirmação. Confira o perfil antes de preparar outra publicação.");
    // Não rouba o foco: a prévia é montada na aba do Instagram mesmo em segundo plano.
    await guardar(`story-auth-${tab.id}`, {draftId:msg.requestId, ownerTabId:sender.tab.id, expectedUsername:msg.expectedUsername});
    // Uma tentativa de preparar; repetição automática é somente do teste de leitura.
    const r=await prazo(chrome.tabs.sendMessage(tab.id,{...msg,draftId:msg.requestId}),75000);
    if(!r) throw Error("O Instagram não confirmou o início da preparação. Recarregue a aba e confira se a extensão foi atualizada.");
    if(r?.prepared) { await guardar(chave,{tabId:tab.id,draftId:msg.requestId,expectedUsername:msg.expectedUsername,status:"preparado",em:Date.now()}); return {...r,tabId:tab.id,draftId:msg.requestId}; }
    return r;
  })().then(terminar,e=>terminar({ok:false,published:false,note:e?.message || "Falha ao comunicar com o Instagram."}));
  return true;
});

// Only the Instagram content script may call the transport, and only for a
// preparation/publication already authorized by its originating Studio tab.
chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{
  if(!["ESTUDIO_TRANSPORT_PREPARE","ESTUDIO_TRANSPORT_PUBLISH"].includes(msg?.tipo)) return false;
  (async()=>{
    const origin=new URL(sender.url || sender.tab?.url || "").origin;
    if(origin!=="https://www.instagram.com" || !sender.tab?.id) throw Error("Origem do Story inválida.");
    const auth=await ler(`story-auth-${sender.tab.id}`);
    if(!auth || auth.draftId!==msg.draftId) throw Error("O rascunho não foi solicitado pelo Estúdio.");
    if(msg.tipo==="ESTUDIO_TRANSPORT_PREPARE") {
      return EstudioStoryTransport.prepare(sender.tab.id,{...msg,expectedUsername:auth.expectedUsername});
    }
    const owner=await ler(`story-${auth.ownerTabId}`);
    if(owner?.status!=="envio-solicitado" || owner.draftId!==auth.draftId) throw Error("Confirme a publicação no Estúdio.");
    return EstudioStoryTransport.publish(sender.tab.id,{...msg,expectedUsername:auth.expectedUsername});
  })().then(sendResponse,e=>sendResponse({ok:false,published:false,note:e.message}));
  return true;
});

// Cofre de contas: importar / listar / selecionar / remover / testar.
// Só páginas da própria extensão falam com o cofre (o painel não toca em cookie).
chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{
  const tipo=String(msg?.tipo||"");
  if(!tipo.startsWith("ESTUDIO_CONTAS_")) return false;
  if(sender.id!==chrome.runtime.id) return false;
  (async()=>{
    const cofre=globalThis.EstudioContaCofre;
    if(!cofre) throw Error("Cofre de contas indisponível. Recarregue a extensão.");
    if(tipo==="ESTUDIO_CONTAS_LISTAR") return {ok:true,contas:await cofre.listar(),selecionada:await cofre.selecionada()};
    if(tipo==="ESTUDIO_CONTAS_IMPORTAR") return {ok:true,...await cofre.importar(msg.entrada)};
    if(tipo==="ESTUDIO_CONTAS_SELECIONAR") return {ok:true,...await cofre.selecionar(msg.username)};
    if(tipo==="ESTUDIO_CONTAS_REMOVER") return {ok:true,...await cofre.remover(msg.username)};
    if(tipo==="ESTUDIO_CONTAS_VERIFICAR") return {ok:true,...await cofre.verificar(msg.username)};
    throw Error("Ação do cofre inválida.");
  })().then(sendResponse,e=>sendResponse({ok:false,erro:e?.message||"Falha no cofre de contas."}));
  return true;
});

// Prospecção por engajamento: o painel pede alvos (curtidas/comentários) e envia DM 1 a 1; o ritmo é do painel.
chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{
  if(!["ESTUDIO_PROSPECT_ALVOS","ESTUDIO_PROSPECT_ENVIAR"].includes(msg?.tipo) || !remetentePermitido(sender)) return false;
  (async()=>{
    const conta=limpo(msg.conta);
    if(!conta||!(await globalThis.EstudioContaCofre?.obter(conta))) throw Error("Escolha uma conta que esteja no cofre do Companion.");
    return EstudioStoryTransport.prospeccao(msg.tipo==="ESTUDIO_PROSPECT_ALVOS"?"alvos":"enviar",conta,msg.dados||{});
  })().then(sendResponse,e=>sendResponse({ok:false,note:e?.message||"Falha na prospecção."}));
  return true;
});

// Aviso de versão nova nas abas do Instagram/Telegram/Sharkbot: abre a página que baixa e grava
// a versão nova direto na pasta da extensão (atualizar.html). O content script não pode abrir
// chrome-extension:// sozinho, então quem abre a aba é o background.
chrome.runtime.onMessage.addListener((msg,sender,sendResponse)=>{
  if(msg?.tipo!=="ESTUDIO_ABRIR_ATUALIZACAO") return false;
  if(sender.id!==chrome.runtime.id) return false;
  chrome.tabs.create({url:chrome.runtime.getURL("atualizar.html")})
    .then(tab=>sendResponse({ok:true,tabId:tab?.id}),e=>sendResponse({ok:false,erro:e?.message||"Não foi possível abrir a página de atualização."}));
  return true;
});
