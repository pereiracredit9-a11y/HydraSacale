function mostrarStatus(texto, erro = false) {
  const status = document.getElementById("status");
  status.textContent = texto;
  status.dataset.error = String(erro);
}

async function abrir(url) {
  try {
    await (globalThis.EstudioPopupAbrir ? EstudioPopupAbrir(url) : chrome.tabs.create({ url }));
  } catch {
    mostrarStatus("Não foi possível abrir a página. Tente novamente.", true);
  }
}

async function verificarSessao() {
  const text = document.getElementById("sessionText");
  const dot = document.getElementById("sessionDot");
  text.textContent = "Verificando…";
  dot.style.background = "#f6b94b";
  try {
    const result = await chrome.runtime.sendMessage({ tipo: "ESTUDIO_CHECK_INSTAGRAM_SESSION", tabId:Number(document.getElementById("instagramTab").value) || undefined });
    const select=document.getElementById("instagramTab"); select.replaceChildren();
    for(const a of result?.abas || []) { const o=document.createElement("option");o.value=a.id;o.textContent=(a.username?"@"+a.username:"Perfil não identificado")+" · aba "+a.id;select.append(o); }
    if(result?.selecionada) select.value=result.selecionada;
    document.getElementById("perfil").textContent=result?.username?"@"+result.username:result?.abas?.length?"Confira o perfil no Instagram":"Instagram não encontrado";
    text.textContent = result?.note || "Abra Instagram para verificar a sessão.";
    dot.style.background = result?.sessionLooksActive ? "#36ce91" : "#f6b94b";
  } catch {
    text.textContent = "Não foi possível verificar. Abra Instagram e tente novamente.";
    dot.style.background = "#ff7070";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("abrirInstagram").addEventListener("click", () => abrir("https://www.instagram.com/"));
  document.getElementById("verificar").addEventListener("click", verificarSessao);
  document.getElementById("instagramTab").addEventListener("change", verificarSessao);
  document.getElementById("abrirEstudio").addEventListener("click", () => abrir("https://seuestudio.vercel.app/#storylink"));
  verificarSessao();
});

// ---------- modos: Criador (Instagram) e Clonador de funil (Telegram Web / Shark Bot) ----------
const SITES = { telegram: "web.telegram.org", shark: "sharkbot.com.br" };
function status2(t, erro = false) { const s = document.getElementById("status2"); s.textContent = t; s.dataset.error = String(erro); }
async function abaAtiva() { if (globalThis.EstudioPopupAba) return EstudioPopupAba(); const [t] = await chrome.tabs.query({ active: true, currentWindow: true }); return t; }
async function pedir(site, acao) {
  const t = await abaAtiva();
  if (!t?.url || !t.url.includes(SITES[site])) throw new Error(site === "telegram" ? "Abra a conversa com o bot no Telegram Web e tente de novo." : "Abra o Shark Bot (Meus Fluxos ou um fluxo) e tente de novo.");
  try { return await chrome.tabs.sendMessage(t.id, { alvo: "estudio", acao }); }
  catch { throw new Error("A página ainda não carregou a extensão. Recarregue a aba (F5) e tente de novo."); }
}
async function copiarTexto(texto) { await navigator.clipboard.writeText(texto); }
async function atualizarClonador() {
  const t = await abaAtiva(), url = t?.url || "", site = document.getElementById("clSite"), txt = document.getElementById("clTexto"), dot = document.getElementById("clDot");
  const tel = url.includes(SITES.telegram), shk = url.includes(SITES.shark);
  site.textContent = tel ? "Telegram Web" : shk ? "Shark Bot" : "Abra o Telegram Web ou o Shark Bot";
  txt.textContent = tel ? "Grave o funil e copie o código. As etapas ficam em Etapas e arquivo." : shk ? "Abra um fluxo para copiar só ele, ou use Baixar todos em Meus Fluxos." : "Esta aba precisa ser uma conversa com o bot no Telegram Web, ou o seu painel do Shark Bot.";
  dot.style.background = tel || shk ? "#36ce91" : "#f6b94b";
  if (tel) { try { const r = await chrome.tabs.sendMessage(t.id, { alvo: "estudio", acao: "estado" }); document.getElementById("tgGravar").textContent = r?.gravando ? "Parar gravação" : "Iniciar gravação"; if (r?.secao) document.getElementById("tgSecao").value = r.secao; } catch { /* sem painel ainda */ } }
}
function trocarModo(m) {
  document.getElementById("modoCriador").hidden = m !== "criador"; document.getElementById("modoClonador").hidden = m !== "clonador";
  const midias = document.getElementById("modoMidias"); if (midias) midias.hidden = m !== "midias";
  document.querySelectorAll(".modos button").forEach((b) => b.classList.toggle("sel", b.dataset.modo === m));
  try { chrome.storage.local.set({ modoPopup: m }); } catch { /* sem armazenamento */ }
  if (m === "clonador") atualizarClonador().catch(e => status2(e.message, true));
  if (m === "midias") window.dispatchEvent(new CustomEvent("estudio-modo-midias"));
}
document.querySelectorAll(".modos button").forEach((b) => b.addEventListener("click", () => trocarModo(b.dataset.modo)));
try { chrome.storage.local.get("modoPopup", (r) => { if (r?.modoPopup === "clonador") trocarModo("clonador"); }); } catch { /* ignora */ }
const agir = (id, fn) => document.getElementById(id).addEventListener("click", async () => { try { status2(""); await fn(); } catch (e) { status2(e.message || "Não consegui concluir.", true); } });
agir("tgGravar", async () => { const r = await pedir("telegram", "gravar"); document.getElementById("tgGravar").textContent = r?.gravando ? "Parar gravação" : "Iniciar gravação"; status2(r?.gravando ? "Gravando: use o bot normalmente." : "Gravação parada."); });
agir("tgTela", async () => { const r = await pedir("telegram", "tela"); status2(`Capturado: ${r?.itens ?? 0} itens no total.`); });
agir("tgCopiar", async () => { const r = await pedir("telegram", "codigo"); if (!r?.codigo) throw new Error("Nada gravado ainda. Inicie a gravação ou capture a tela."); await copiarTexto(r.codigo); status2(`Código copiado (${r.itens} itens). Cole em Fluxos > Importar de outro bot.`); });
agir("shCopiar", async () => { const r = await pedir("shark", "codigo"); if (r?.erro) throw new Error(r.erro); await copiarTexto(r.codigo); status2(`Código copiado: ${r.blocos} blocos. Cole em Fluxos > Importar de outro bot.`); });
agir("shTodos", async () => { const r = await pedir("shark", "todos"); status2(r?.mensagem || "Baixando o arquivo com todos os fluxos…"); });
agir("abrirTelegram", () => abrir("https://web.telegram.org/k/")); agir("abrirShark", () => abrir("https://sharkbot.com.br/fluxos"));
agir("abrirImportar", () => abrir("https://seuestudio.vercel.app/painel#telegram"));

document.getElementById("importarPerfil").addEventListener("click",()=>abrir(chrome.runtime.getURL("importar.html")));
document.getElementById('trackerPerfil').addEventListener('click',async()=>{const t=await abaAtiva(),win=await EstudioPopupBrowserWindowId();const u=new URL(chrome.runtime.getURL('importar.html'));u.searchParams.set('origem',win);if(t?.id)u.searchParams.set('tab',t.id);await abrir(u.href);});
document.getElementById('abrirMaturador').addEventListener('click',()=>abrir('https://seuestudio.vercel.app/painel#maturador'));
document.getElementById('permitirGmail').addEventListener('click',async()=>{
  try {
    // Scope: Gmail (read the Instagram confirmation code) and the official Google sign-in page.
    const permitido=await chrome.permissions.request({origins:['https://mail.google.com/*','https://accounts.google.com/*']});
    mostrarStatus(permitido?'Acesso permitido apenas ao Gmail e ao login do Google. A extensão só abre o Gmail das contas da sua lista e lê o código do Instagram.':'Permissão não concedida. Você pode colar o código no Maturador.');
  } catch {mostrarStatus('Não foi possível habilitar a leitura. Você pode colar o código no Maturador.',true);}
});

// Controles que antes ficavam sobre a conversa.
document.getElementById("tgSecao").addEventListener("change", async e => { try { const t=await abaAtiva(); if(new URL(t.url).hostname!=="web.telegram.org")throw Error("Abra o Telegram Web."); await chrome.tabs.sendMessage(t.id,{alvo:"estudio",acao:"secao",sec:e.target.value});status2("Etapa marcada."); }catch(e){status2(e.message,true);} });
agir("tgLimpar", async()=>{if(!confirm("Limpar apenas a captura local deste funil?"))return;await pedir("telegram","limpar");status2("Captura local limpa.");});
agir("tgBaixar",async()=>{const r=await pedir("telegram","codigo");if(!r?.codigo)throw Error("Capture mensagens antes de baixar.");await chrome.downloads.download({url:"data:text/plain;charset=utf-8,"+encodeURIComponent(r.codigo),filename:"fluxo-telegram.txt",saveAs:true});status2("Arquivo do funil preparado.");});
