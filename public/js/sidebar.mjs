const topo = document.querySelector(".topo"), menu = document.querySelector("#menuLateral"), toggle = document.querySelector("#abrirMenuLateral"), fundo = document.querySelector("#fundoMenuLateral"), main = document.querySelector("#tela");
const mobile = window.matchMedia("(max-width: 800px)");
const abas = [...menu.querySelectorAll(".aba")];
const conta = topo.querySelector(".topo-dir");
const recolher=document.getElementById("recolherMenuLateral");
let compacto=false;try{compacto=localStorage.getItem("estudio-menu-recolhido")==="true";}catch{}
function compactar(valor){compacto=valor;document.body.classList.toggle("menu-recolhido",valor);recolher?.setAttribute("aria-expanded",String(!valor));recolher?.setAttribute("aria-label",valor?"Expandir menu lateral":"Recolher menu lateral");if(recolher)recolher.title=valor?"Expandir menu":"Recolher menu";try{localStorage.setItem("estudio-menu-recolhido",String(valor));}catch{}}
recolher?.addEventListener("click",()=>compactar(!compacto));compactar(compacto);
document.addEventListener("click",ev=>{const b=ev.target.closest("[data-config-destino]");if(b)document.getElementById(b.dataset.configDestino)?.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth",block:"start"});});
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
menu.addEventListener("keydown", ev => {
  const atual = abas.indexOf(document.activeElement);
  if (atual < 0 || !["ArrowUp", "ArrowDown", "Home", "End"].includes(ev.key)) return;
  ev.preventDefault();
  const i = ev.key === "Home" ? 0 : ev.key === "End" ? abas.length - 1 : (atual + (ev.key === "ArrowDown" ? 1 : -1) + abas.length) % abas.length;
  abas.forEach((b, n) => b.tabIndex = n === i ? 0 : -1); abas[i].focus();
});
function focoAtual() {
  const hash = location.hash.slice(1).split("/")[0];
  const atual = ["direct", "comentarios", "mensagens"].includes(hash) ? "direct" : hash === "feed" ? "posts" : hash || "semana";
  abas.forEach(b => b.tabIndex = b.dataset.aba === atual ? 0 : -1);
}
window.addEventListener("hashchange", focoAtual);
mobile.addEventListener("change", () => abrir(false));
focoAtual(); abrir(false);
