// Mantém o gesto de segurar e arrastar disponível em telas de toque.
export function instalarLixeiraToque(mover) {
  let gesto, ignorarCliqueAte=0;
  const alvo=()=>document.querySelector("#arrastarLixeira");
  const limpar=()=>{ if(!gesto)return;clearTimeout(gesto.timer);gesto.el.classList.remove("arrastando");gesto.fantasma?.remove();if(alvo()){alvo().hidden=true;alvo().classList.remove("alvo");}gesto=null; };
  document.addEventListener("click",e=>{if(Date.now()<ignorarCliqueAte){e.preventDefault();e.stopImmediatePropagation();}},true);
  document.addEventListener("pointerdown",e=>{
    if(e.pointerType!=="touch"||!e.target.closest("[data-arrasta]"))return;
    limpar();const el=e.target.closest("[data-arrasta]");
    gesto={el,id:el.dataset.arrasta,pointer:e.pointerId,x:e.clientX,y:e.clientY,ativo:false};
    el.setPointerCapture(e.pointerId);
    gesto.timer=setTimeout(()=>{if(!gesto)return;gesto.ativo=true;ignorarCliqueAte=Date.now()+1500;alvo().hidden=false;el.classList.add("arrastando");const f=el.cloneNode(true);f.className="post-fantasma-toque";f.style.left=gesto.x+"px";f.style.top=gesto.y+"px";f.setAttribute("aria-hidden","true");document.body.append(f);gesto.fantasma=f;},450);
  });
  document.addEventListener("pointermove",e=>{
    if(!gesto||e.pointerId!==gesto.pointer)return;
    if(!gesto.ativo){if(Math.hypot(e.clientX-gesto.x,e.clientY-gesto.y)>12)limpar();return;}
    e.preventDefault();ignorarCliqueAte=Date.now()+1500;
    gesto.fantasma.style.left=e.clientX+"px";gesto.fantasma.style.top=e.clientY+"px";
    alvo().classList.toggle("alvo",!!document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-lixeira]"));
  },{passive:false});
  document.addEventListener("pointerup",async e=>{
    if(!gesto||e.pointerId!==gesto.pointer)return;
    const id=gesto.id,apagar=gesto.ativo&&document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-lixeira]");
    if(gesto.ativo)ignorarCliqueAte=Date.now()+800;limpar();if(apagar)await mover(id);
  });
  document.addEventListener("pointercancel",limpar);
  document.addEventListener("contextmenu",e=>{if(gesto?.ativo)e.preventDefault();});
  document.addEventListener("keydown",e=>{const el=e.target.closest("[data-arrasta]");if(el&&e.key==="Delete"){e.preventDefault();mover(el.dataset.arrasta);}});
}
