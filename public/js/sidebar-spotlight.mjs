// Posição do mouse dentro de cada item da sidebar, para o degradê seguir o cursor.
const menu=document.querySelector(".topo");
if(menu&&matchMedia("(hover:hover)").matches){
  menu.addEventListener("pointermove",e=>{const a=e.target.closest?.(".aba");if(!a)return;const r=a.getBoundingClientRect();a.style.setProperty("--mx",(e.clientX-r.left)+"px");a.style.setProperty("--my",(e.clientY-r.top)+"px");},{passive:true});
  menu.addEventListener("pointerleave",()=>{for(const a of menu.querySelectorAll(".aba"))a.style.removeProperty("--mx"),a.style.removeProperty("--my");},{passive:true});
}
