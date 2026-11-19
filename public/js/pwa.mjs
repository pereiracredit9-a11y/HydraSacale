import { vLogoAnimada } from "./brand-logo.mjs";
let instalar, registro;
async function registroAtivo(){
  if(!('serviceWorker' in navigator))throw Error('Este navegador não suporta o aplicativo com notificações.');
  let timer;try{return await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('O aplicativo não ficou pronto para os avisos. Recarregue a página e tente novamente.')),15000);})]);}finally{clearTimeout(timer);}
}
let aberturaIniciada = false;
function animarAbertura() {
  const splash = document.querySelector("#appSplash");
  if (!splash || aberturaIniciada) return;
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
  await instalar.prompt(); await instalar.userChoice; instalar = null; return "Use o ícone do Estúdio na tela inicial para abrir o aplicativo.";
}
export async function ativarNotificacoes(api) {
  if (!window.isSecureContext || !("PushManager" in window) || !("Notification" in window)) throw Error("Abra o Estúdio em HTTPS e use um navegador com notificações. No iPhone, instale na tela de início antes de ativar.");
  if (await Notification.requestPermission() !== "granted") throw Error("Permita as notificações nas configurações do navegador para ativar.");
  const status = await api("notificacoes");
  if(typeof status.publicKey!=='string'||!/^[A-Za-z0-9_-]{87}$/.test(status.publicKey))throw Error('O servidor não disponibilizou uma chave válida para notificações.');
  const r = await registroAtivo();
  const texto = status.publicKey.replace(/-/g, "+").replace(/_/g, "/"), chave = Uint8Array.from(atob(texto + "=".repeat((4 - texto.length % 4) % 4)), c => c.charCodeAt(0));
  let subscription = await r.pushManager.getSubscription();
  if(subscription?.options?.applicationServerKey){const antiga=new Uint8Array(subscription.options.applicationServerKey);if(antiga.length!==chave.length||antiga.some((v,i)=>v!==chave[i])){await subscription.unsubscribe();subscription=null;}}
  subscription ||= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
  await api("notificacoes", { metodo: "POST", corpo: { subscription: subscription.toJSON() } });
  try{await api('notificacoes/eventos',{metodo:'POST'});}catch(e){return 'Avisos ativados neste dispositivo. Não foi possível conectar os eventos automáticos: '+e.message+' Abra Alertas desta conta para tentar novamente.';}
  return "Notificações ativadas para esta conta. Escolha os avisos na seção Alertas desta conta.";
}
export async function desativarNotificacoes(api) {
  const r = await registroAtivo(), sub = await r.pushManager.getSubscription();
  if (sub) await api("notificacoes", { metodo: "DELETE", corpo: { subscription: sub.toJSON() } });
  return "Notificações desativadas para esta conta neste dispositivo.";
}
export function vPwa() {
  return `<section class="cartao secao"><span class="rotulo">SEU ESTÚDIO COM VOCÊ</span><h2>Aplicativo e notificações</h2><p class="desc">Instale no celular e receba os alertas da conta selecionada. Configure cada tipo de aviso e consulte o histórico logo abaixo.</p><div class="acoes"><button class="btn" data-acao="instalarPwa">Instalar aplicativo</button><button class="btn prim" data-acao="ativarNotificacoes">Ativar avisos desta conta</button><button class="btn" data-acao="desativarNotificacoes">Desativar neste dispositivo</button></div><p class="ajuda">Requer permissão do navegador, conexão com a internet e servidor ou agendador ativo. No iPhone, instale pelo Safari antes de ativar.</p></section>`;
}
