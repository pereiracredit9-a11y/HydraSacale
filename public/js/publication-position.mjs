// Mantém os painéis independentes e o campo ativo quando uma alteração estrutural redesenha o modal.
export function capturarPublicacao(doc = document) {
  const root=doc.querySelector(".np-tela"); if(!root) return null;
  const ativo=doc.activeElement, editando=ativo && root.contains(ativo) && /^(INPUT|TEXTAREA|SELECT)$/.test(ativo.tagName);
  return { scrolls:[".np-corpo",".np-midias",".np-config",".np-lista"].map(s=>({s,top:root.querySelector(s)?.scrollTop || 0,left:root.querySelector(s)?.scrollLeft || 0})), foco:editando?ativo.id:null, inicio:editando?ativo.selectionStart:null, fim:editando?ativo.selectionEnd:null };
}
export function restaurarPublicacao(estado,doc=document) {
  if(!estado || !doc.querySelector(".np-tela")) return;
  const restaurar=()=>{for(const p of estado.scrolls){const e=doc.querySelector(".np-tela "+p.s);if(e){e.scrollTop=p.top;e.scrollLeft=p.left;}}};
  restaurar();
  const alvo=estado.foco && doc.getElementById(estado.foco);
  if(alvo && !alvo.disabled){alvo.focus({preventScroll:true});try{if(estado.inicio!=null)alvo.setSelectionRange(estado.inicio,estado.fim);}catch{}}
  restaurar();
  // Não disputa a rolagem posterior do usuário; apenas o primeiro layout do modal recriado.
  requestAnimationFrame(restaurar);
}
