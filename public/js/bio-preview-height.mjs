// A prévia acompanha o conteúdo; só o documento do editor precisa rolar.
export function expandirPreviaBio(frame) {
  frame.__bioAlturaDispose?.();
  const doc=frame.contentDocument,win=frame.ownerDocument.defaultView;
  if(!doc?.body||!win)return;
  const style=doc.createElement('style');
  style.textContent='html,body{height:auto!important;min-height:0!important;overflow:hidden!important}.bio-pagina{min-height:0!important}dialog[open]{top:var(--bio-preview-modal-top,16px);bottom:auto;max-height:var(--bio-preview-modal-height,80vh);margin:0 auto}';
  doc.head.append(style);
  let pedido=0,fechado=false;
  const posicionarModal=()=>{
    doc.documentElement.style.setProperty('--bio-preview-modal-top',Math.max(16,24-frame.getBoundingClientRect().top)+'px');
    doc.documentElement.style.setProperty('--bio-preview-modal-height',Math.max(200,win.innerHeight-48)+'px');
  };
  const medir=()=>{
    pedido=0;if(fechado||!frame.isConnected)return;
    const altura=Math.ceil(doc.body.getBoundingClientRect().height);
    if(altura>0&&Math.abs(frame.getBoundingClientRect().height-altura)>1)frame.style.height=altura+'px';
    posicionarModal();
  };
  const agendar=()=>{if(!fechado&&!pedido)pedido=win.requestAnimationFrame(medir);};
  const observer=new win.ResizeObserver(agendar);
  observer.observe(doc.body);
  const pagina=doc.querySelector('.bio-pagina');if(pagina)observer.observe(pagina);
  doc.addEventListener('load',agendar,true);
  doc.fonts?.ready.then(agendar);
  win.addEventListener('resize',agendar);
  win.addEventListener('scroll',posicionarModal,true);
  const dispose=()=>{fechado=true;observer.disconnect();if(pedido)win.cancelAnimationFrame(pedido);doc.removeEventListener('load',agendar,true);win.removeEventListener('resize',agendar);win.removeEventListener('scroll',posicionarModal,true);};
  frame.__bioAlturaDispose=dispose;
  doc.defaultView.addEventListener('pagehide',dispose,{once:true});
  agendar();
}
