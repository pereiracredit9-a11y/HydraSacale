const topo = document.querySelector(".topo"), menu = document.querySelector("#menuLateral"), toggle = document.querySelector("#abrirMenuLateral"), fundo = document.querySelector("#fundoMenuLateral"), main = document.querySelector("#tela");
const mobile = window.matchMedia("(max-width: 800px)");
const abas = [...menu.querySelectorAll(".aba")];
const conta = topo.querySelector(".topo-dir");
const recolher=document.getElementById("recolherMenuLateral");
let fixo=false;try{fixo=localStorage.getItem("estudio-menu-fixo")==="true";}catch{}
function aplicarModo(){document.body.classList.toggle("menu-fixo",fixo);document.body.classList.toggle("menu-auto",!fixo);document.body.classList.remove("menu-recolhido");recolher?.setAttribute("aria-pressed",String(fixo));recolher?.setAttribute("aria-label",fixo?"Ocultar o menu automaticamente":"Fixar o menu aberto");if(recolher){recolher.title=fixo?"Ocultar automático":"Fixar menu";const t=recolher.querySelector("span");if(t)t.textContent=fixo?"Ocultar automático":"Fixar menu";}try{localStorage.setItem("estudio-menu-fixo",String(fixo));}catch{}}
recolher?.addEventListener("click",()=>{fixo=!fixo;aplicarModo();atualizarDicas();});aplicarModo();
function atualizarDicas(){abas.forEach(b=>{if(!fixo&&!mobile.matches)b.title=b.getAttribute("aria-label")||b.textContent.trim();else b.removeAttribute("title");});}
atualizarDicas();
document.addEventListener("click",ev=>{const b=ev.target.closest("[data-config-destino]");if(b){const alvo=document.getElementById(b.dataset.configDestino),g=alvo?.closest(".ajt-g")?.dataset.g,aba=g&&document.querySelector(`.ajt-tab[data-g="${g}"]`);if(aba&&aba.getAttribute("aria-selected")!=="true"){aba.click();setTimeout(()=>document.getElementById(b.dataset.configDestino)?.scrollIntoView({behavior:"smooth",block:"start"}),80);return;}}if(b)document.getElementById(b.dataset.configDestino)?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth",block:"start"});});
document.addEventListener("click",ev=>{if(!ev.target.closest(".conta-seletor"))document.querySelectorAll(".conta-seletor[open]").forEach(e=>e.open=false);});
document.addEventListener("keydown",ev=>{if(ev.key==="Escape")document.querySelectorAll(".conta-seletor[open]").forEach(e=>{e.open=false;e.querySelector("summary")?.focus();});});
function abrir(aberto, devolverFoco = false) {
  const ativo = mobile.matches && aberto;
  document.body.classList.toggle("menu-aberto", ativo);
  toggle.setAttribute("aria-expanded", String(ativo));
  toggle.setAttribute("aria-label", ativo ? "Fechar menu" : "Abrir menu");
  menu.inert = conta.inert = mobile.matches && !ativo;
  main.inert = ativo;
  fundo.hidden = !ativo;
  if (ativo) requestAnimationFrame(() => { if (document.body.classList.contains("menu-aberto")) (abas.find(b => b.getAttribute("aria-selected") === "true") || abas[0]).focus(); });
  else if (devolverFoco) toggle.focus();
}
toggle.addEventListener("click", () => abrir(!document.body.classList.contains("menu-aberto")));
fundo.addEventListener("click", () => abrir(false, true));
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && document.body.classList.contains("menu-aberto")) { ev.preventDefault(); abrir(false, true); } });
menu.addEventListener("click", ev => { if (ev.target.closest(".aba") && mobile.matches) { abrir(false); main.focus({ preventScroll: true }); } });
conta.addEventListener("click", ev => { if (ev.target.closest('a[href="#ajustes"]') && mobile.matches) { abrir(false); main.focus({ preventScroll: true }); } });
// Grupos que abrem e fecham; o estado fica salvo neste navegador e a aba aberta nunca some.
const cabecas=[...menu.querySelectorAll("[data-grupo-toggle]")];
const CHAVE_GRUPOS="foxpriv-menu-grupos-v2";
let fechados=[];try{const salvo=JSON.parse(localStorage.getItem(CHAVE_GRUPOS)||"[]");if(Array.isArray(salvo))fechados=salvo.filter(x=>typeof x==="string");}catch{}
function aplicarGrupos(){
  abas.forEach(b=>b.classList.toggle("grupo-fechado",!!b.dataset.grupo&&fechados.includes(b.dataset.grupo)&&b.getAttribute("aria-selected")!=="true"));
  cabecas.forEach(c=>{
    const g=c.dataset.grupoToggle,aberto=!fechados.includes(g);
    if(c.getAttribute("aria-expanded")!==String(aberto))c.setAttribute("aria-expanded",String(aberto));
    const algum=abas.some(b=>b.dataset.grupo===g&&!b.hidden&&b.style.display!=="none");
    if(c.hidden===algum)c.hidden=!algum;
  });
}
menu.addEventListener("click",ev=>{
  const c=ev.target.closest("[data-grupo-toggle]");if(!c)return;
  const g=c.dataset.grupoToggle;
  fechados=fechados.includes(g)?fechados.filter(x=>x!==g):[...fechados,g];
  try{localStorage.setItem(CHAVE_GRUPOS,JSON.stringify(fechados));}catch{}
  aplicarGrupos();
});
new MutationObserver(aplicarGrupos).observe(menu,{subtree:true,attributes:true,attributeFilter:["hidden","style","aria-selected"]});
aplicarGrupos();
menu.addEventListener("keydown", ev => {
  const visiveis=abas.filter(b=>!b.hidden&&b.offsetParent!==null),atual = visiveis.indexOf(document.activeElement);
  if (atual < 0 || !["ArrowUp", "ArrowDown", "Home", "End"].includes(ev.key)) return;
  ev.preventDefault();
  const i = ev.key === "Home" ? 0 : ev.key === "End" ? visiveis.length - 1 : (atual + (ev.key === "ArrowDown" ? 1 : -1) + visiveis.length) % visiveis.length;
  abas.forEach(b=>b.tabIndex=-1);visiveis[i].tabIndex=0;visiveis[i].focus();
});
function focoAtual() {
  const hash = location.hash.slice(1).split("/")[0];
  const atual = ["direct", "comentarios", "mensagens"].includes(hash) ? "direct" : hash === "feed" ? "posts" : hash || "semana";
  abas.forEach(b => b.tabIndex = !b.hidden && b.dataset.aba === atual ? 0 : -1);
}
window.addEventListener("hashchange", focoAtual);
mobile.addEventListener("change", () => {abrir(false);atualizarDicas();});
topo.querySelector(".marca")?.addEventListener("click",()=>{if(mobile.matches)abrir(false);});
focoAtual(); abrir(false);

// O rodapé acompanha o seletor de conta, inclusive quando ele pede uma conexão.
new ResizeObserver(()=>{
  if(mobile.matches)document.documentElement.style.setProperty("--altura-conta-menu",`${Math.ceil(conta.getBoundingClientRect().height)}px`);
}).observe(conta);

document.addEventListener("keydown",ev=>{
  if(ev.key!=="Tab"||!mobile.matches||!document.body.classList.contains("menu-aberto"))return;
  const alvos=[toggle,...menu.querySelectorAll("button"),...conta.querySelectorAll("summary,button,a[href],input,select")].filter(el=>!el.disabled&&!el.closest("[inert]")&&el.getClientRects().length);
  const primeiro=alvos[0],ultimo=alvos.at(-1);
  if(ev.shiftKey&&document.activeElement===primeiro){ev.preventDefault();ultimo?.focus();}
  else if(!ev.shiftKey&&document.activeElement===ultimo){ev.preventDefault();primeiro?.focus();}
});
