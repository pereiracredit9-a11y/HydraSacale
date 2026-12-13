import { vLogoAnimada } from "./brand-logo.mjs";
let instalar, registro;
async function registroAtivo(){
  if(!('serviceWorker' in navigator))throw Error('Este navegador não suporta o aplicativo com notificações.');
  let timer;try{return await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('O aplicativo não ficou pronto para os avisos. Recarregue a página e tente novamente.')),15000);})]);}finally{clearTimeout(timer);}
}
let aberturaIniciada = false;
async function animarAbertura() {
  const splash = document.querySelector("#appSplash");
  if (!splash || aberturaIniciada) return;
  aberturaIniciada = true;
  if (document.documentElement?.getAttribute('data-theme') === 'monobots') {
    // O limite também cobre uma falha ao baixar o módulo: a entrada nunca prende o painel.
    const seguro = setTimeout(() => splash.remove(), 16000);
    try {
      const {iniciarAberturaMono} = await import('./mono-abertura.mjs?v=10');
      await iniciarAberturaMono(splash);
      clearTimeout(seguro);
      return;
    } catch { clearTimeout(seguro); splash.remove(); return; }
  }
  const logo = splash.querySelector("[data-logo-splash]");
  if (logo) logo.innerHTML = vLogoAnimada();
  aberturaIniciada = true;
  const instalado = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  setTimeout(() => {
    splash.classList.add("saindo");
    setTimeout(() => splash.remove(), reduzido ? 0 : 550);
  }, reduzido ? 100 : instalado ? 2400 : 2150);
}
export async function iniciarPwa() {
  animarAbertura();
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); instalar = e; });
  if ("serviceWorker" in navigator && window.isSecureContext) registro = await navigator.serviceWorker.register("/sw.js").catch(() => null);
}
export async function instalarPwa() {
  if (!instalar) return "No menu do navegador, escolha Instalar aplicativo ou Adicionar à tela de início. No iPhone, use Compartilhar no Safari.";
  await instalar.prompt(); await instalar.userChoice; instalar = null; return "Use o ícone do Hydra Scale na tela inicial para abrir o aplicativo.";
}
export async function ativarNotificacoes(api) {
  if (!window.isSecureContext || !("PushManager" in window) || !("Notification" in window)) throw Error("Abra o Estúdio em HTTPS e use um navegador com notificações. No iPhone, instale na tela de início antes de ativar.");
  if (await Notification.requestPermission() !== "granted") throw Error("Permita as notificações nas configurações do navegador para ativar.");
  const status = await api("notificacoes/vendas");
  if(typeof status.publicKey!=='string'||!/^[A-Za-z0-9_-]{87}$/.test(status.publicKey))throw Error('O servidor não disponibilizou uma chave válida para notificações.');
  const r = await registroAtivo();
  const texto = status.publicKey.replace(/-/g, "+").replace(/_/g, "/"), chave = Uint8Array.from(atob(texto + "=".repeat((4 - texto.length % 4) % 4)), c => c.charCodeAt(0));
  let subscription = await r.pushManager.getSubscription();
  if(subscription?.options?.applicationServerKey){const antiga=new Uint8Array(subscription.options.applicationServerKey);if(antiga.length!==chave.length||antiga.some((v,i)=>v!==chave[i])){await subscription.unsubscribe();subscription=null;}}
  subscription ||= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
  await api("notificacoes/vendas/dispositivo", { metodo: "POST", corpo: { subscription: subscription.toJSON() } });
  try{await api("notificacoes", { metodo: "POST", corpo: { subscription: subscription.toJSON() } });}catch{}
  await mostrarNotificacaoSistema("Hydra Scale", {body:"Notificações ativadas. Os alertas desta conta chegam aqui, mesmo com o aplicativo fechado.",tag:"foxpriv-ativacao",url:"/painel#ajustes"});
  try{await api('notificacoes/eventos',{metodo:'POST'});}catch{}
  return "Notificações do sistema ativadas para esta conta. Escolha os tipos de alerta em Ajustes.";
}
export async function mostrarNotificacaoSistema(titulo,{body,tag,url="/painel#semana"}={},pedirPermissao=false){
  if(!window.isSecureContext||!("Notification" in window)||!("serviceWorker" in navigator))throw Error("Instale o Hydra Scale e use HTTPS para receber notificações do sistema.");
  if(pedirPermissao&&Notification.permission!=="granted")await Notification.requestPermission();
  if(Notification.permission!=="granted")throw Error("Ative as notificações do Hydra Scale para receber avisos na central do aparelho.");
  const r=await registroAtivo();
  await r.showNotification(titulo,{body,tag,icon:"/img/estudio-192.png?v=hydra-1",badge:"/img/hydra-badge.png?v=hydra-1",data:{url}});
}
export async function desativarNotificacoes(api) {
  const r = await registroAtivo(), sub = await r.pushManager.getSubscription();
  if (sub){await api("notificacoes/vendas/dispositivo", { metodo: "DELETE", corpo: { subscription: sub.toJSON() } });try{await api("notificacoes", { metodo: "DELETE", corpo: { subscription: sub.toJSON() } });}catch{}}
  return "Notificações desativadas para esta conta neste dispositivo.";
}
export async function registrarPushExistente(api){
 if(!("Notification" in window)||Notification.permission!=="granted"||!("serviceWorker" in navigator))return;
 const r=await registroAtivo();let sub=await r.pushManager.getSubscription();if(!sub)return;
 const status=await api("notificacoes/vendas");
 if(typeof status.publicKey!=='string'||!/^[A-Za-z0-9_-]{87}$/.test(status.publicKey))return;
 const texto=status.publicKey.replace(/-/g,'+').replace(/_/g,'/'),chave=Uint8Array.from(atob(texto+'='.repeat((4-texto.length%4)%4)),c=>c.charCodeAt(0));
 if(sub.options?.applicationServerKey){const antiga=new Uint8Array(sub.options.applicationServerKey);if(antiga.length!==chave.length||antiga.some((v,i)=>v!==chave[i])){await sub.unsubscribe();sub=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:chave});}}
 await api("notificacoes/vendas/dispositivo",{metodo:"POST",corpo:{subscription:sub.toJSON()}});
 try { await api("notificacoes",{metodo:"POST",corpo:{subscription:sub.toJSON()}}); } catch {}
}
export function vPwa() {
  return `<section class="cartao secao"><span class="rotulo">HYDRA SCALE COM VOCÊ</span><h2>Aplicativo e notificações</h2><p class="desc">Receba os alertas da conta na central de notificações do aparelho, inclusive com o Hydra Scale fechado.</p><div class="acoes"><button class="btn" data-acao="instalarPwa">Instalar aplicativo</button><button class="btn prim" data-acao="ativarNotificacoes">Ativar notificações no aparelho</button><button class="btn" data-acao="desativarNotificacoes">Desativar neste dispositivo</button><button class="btn" data-acao="testarAlertas">Testar push no aparelho</button></div><p class="ajuda">Requer permissão do navegador, conexão com a internet e servidor ou agendador ativo. No iPhone, instale pelo Safari antes de ativar.</p></section><div data-vendas-push-config></div>`;
}
