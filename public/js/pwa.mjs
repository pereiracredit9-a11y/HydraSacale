import { vLogoAnimada } from "./brand-logo.mjs";
let instalar, registro;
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
  const status = await api("notificacoes");
  if (await Notification.requestPermission() !== "granted") throw Error("Permita as notificações nas configurações do navegador para ativar.");
  const r = registro || await navigator.serviceWorker.ready;
  const texto = status.publicKey.replace(/-/g, "+").replace(/_/g, "/"), chave = Uint8Array.from(atob(texto + "=".repeat((4 - texto.length % 4) % 4)), c => c.charCodeAt(0));
  const subscription = await r.pushManager.getSubscription() || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
  await api("notificacoes", { metodo: "POST", corpo: { subscription: subscription.toJSON() } });
  return "Notificações ativadas para esta conta. Os marcos acompanham o tamanho do perfil.";
}
export async function desativarNotificacoes(api) {
  const r = registro || await navigator.serviceWorker.ready, sub = await r.pushManager.getSubscription();
  if (sub) await api("notificacoes", { metodo: "DELETE", corpo: { subscription: sub.toJSON() } });
  return "Notificações desativadas para esta conta neste dispositivo.";
}
export function vPwa() {
  return `<section class="cartao secao"><span class="rotulo">SEU ESTÚDIO COM VOCÊ</span><h2>Aplicativo e notificações</h2><p class="desc">Instale no celular e receba avisos de novas DMs e marcos de visualizações proporcionais ao tamanho da conta selecionada. A primeira consulta registra o ponto de partida.</p><div class="acoes"><button class="btn" data-acao="instalarPwa">Instalar aplicativo</button><button class="btn prim" data-acao="ativarNotificacoes">Ativar avisos desta conta</button><button class="btn" data-acao="desativarNotificacoes">Desativar neste dispositivo</button></div><p class="ajuda">Requer permissão do navegador, conexão com a internet e servidor ativo. No iPhone, instale pelo Safari antes de ativar.</p></section>`;
}
