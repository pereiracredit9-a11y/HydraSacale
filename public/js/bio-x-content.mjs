// Identidade, mídias e números pertencem à mesma configuração nos dois temas.
export function conteudoCompartilhadoX(c={}){
  const m=c.midias||{},previas=(c.previas||[]).filter(p=>p.processada===true);
  const total=k=>{const n=Number(m[k]);return Number.isFinite(n)&&n>=0?Math.floor(n):0;};
  const fotos=m.fotos==null?previas.filter(p=>p.tipo!=='video').length:total('fotos');
  const videos=m.videos==null?previas.filter(p=>p.tipo==='video').length:total('videos');
  const bloqueados=total('bloqueados'),abas=c.abas||{};
  const postagens=abas.vinculado||abas.postagens==null?fotos+videos+bloqueados:Number(abas.postagens)||0;
  const midias=abas.vinculado||abas.midias==null?fotos+videos:Number(abas.midias)||0;
  return{fotos,videos,bloqueados,curtidas:m.curtidas??'',postagens,midias,ativo:m.ativo!==false};
}
