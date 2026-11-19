const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function novoProgressoClonagem(total=0){return {total,concluidos:0,enviados:0,existentes:0,falhas:0,status:'ativo',etapa:'Validando a clonagem…',conta:'',midia:0,midias:0,percentual:0,eventos:[],resolvidos:{}};}
export function atualizarProgressoClonagem(p,e){
  Object.assign(p,{etapa:e.etapa||p.etapa,conta:e.conta||p.conta,midia:e.midia||0,midias:e.midias||0,percentual:e.percentual||0});if(e.total!==undefined)p.total=e.total;
  if(e.resultado){const key=(e.chave||e.conta)+'/'+e.postId;if(!p.resolvidos[key]){p.resolvidos[key]=e.resultado;p.concluidos++;if(e.resultado==='enviado')p.enviados++;else if(e.resultado==='existente')p.existentes++;else p.falhas++;}}
  if(e.mensagem){p.eventos.push({conta:e.conta||p.conta,texto:e.mensagem,tipo:e.resultado||'info'});p.eventos=p.eventos.slice(-60);}
  if(e.status)p.status=e.status;return p;
}
export function vProgressoClonagem(p){
  if(!p)return '<div data-clone-progress></div>';
  const falta=Math.max(0,p.total-p.concluidos),pct=p.total?Math.round(p.concluidos/p.total*100):0;
  return `<section data-clone-progress class="clone-progress" role="status" aria-live="polite"><header><span class="rotulo">ANDAMENTO DA CLONAGEM</span><b>${p.status==='ativo'?'Em andamento':p.status==='concluido'?'Clonagem encerrada':'Clonagem interrompida'}</b></header><div class="clone-progress-counts"><div><b>${p.enviados}</b><span>Enviados / agendados</span></div><div><b>${falta}</b><span>Faltam</span></div><div><b>${p.falhas}</b><span>Com falha</span></div><div><b>${p.existentes}</b><span>Já existentes</span></div></div><progress max="100" value="${pct}"></progress><p>${p.conta?`<strong>@${esc(p.conta)}</strong> · `:''}${esc(p.etapa)}</p>${p.midias?`<small>Mídia ${p.midia} de ${p.midias}${p.percentual?' · '+p.percentual+'%':''}</small>`:''}<small>${p.concluidos} de ${p.total} postagens processadas. O resultado final da publicação aparece em Posts.</small>${p.eventos.length?`<details ${p.status==='ativo'?'':'open'}><summary>Ver eventos e falhas (${p.eventos.length})</summary><ol>${p.eventos.slice(-15).map(e=>`<li>${e.conta?'@'+esc(e.conta)+' · ':''}${esc(e.texto)}</li>`).join('')}</ol></details>`:''}</section>`;
}
