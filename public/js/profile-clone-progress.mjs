const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function novoProgressoClonagem(total=0){return {total,concluidos:0,enviados:0,existentes:0,falhas:0,status:'ativo',fase:'preparo',etapa:'Validando a clonagem…',conta:'',midia:0,midias:0,percentual:0,eventos:[],resolvidos:{},contas:{},inicio:Date.now()};}
const linha=(usuario,identidade)=>({usuario,identidade,identidadeNota:'',total:0,enviados:0,existentes:0,falhas:0,etapa:'',fim:false});
// Uma linha por conta de destino: o que será feito (foto/bio, posts) e o que já aconteceu.
export function iniciarContas(p,plano,comIdentidade){
  p.contas={};
  for(const x of plano){const k=x.conta.integracao+'/'+x.conta.conta;(p.contas[k]||=linha(x.conta.usuario,comIdentidade?'pendente':'pulada')).total++;}
  p.fase=comIdentidade?'identidade':'posts';return p;
}
export function atualizarProgressoClonagem(p,e){
  Object.assign(p,{etapa:e.etapa||p.etapa,conta:e.conta||p.conta,midia:e.midia||0,midias:e.midias||0,percentual:e.percentual||0});if(e.total!==undefined)p.total=e.total;
  if(e.fase)p.fase=e.fase;
  const c=e.destino?(p.contas[e.destino]||=linha(e.conta||'',e.identidade||'pulada')):null;
  if(c){if(e.usuarioFinal){c.usuarioFinal=e.usuarioFinal;c.usuario=e.usuarioFinal;}if(e.identidade){c.identidade=e.identidade;c.identidadeNota=e.mensagem||'';}if(e.etapa)c.etapa=e.etapa;}
  if(e.resultado){const key=(e.chave||e.conta)+'/'+e.postId;if(!p.resolvidos[key]){p.resolvidos[key]=e.resultado;p.concluidos++;if(e.resultado==='enviado')p.enviados++;else if(e.resultado==='existente')p.existentes++;else p.falhas++;
    if(c){if(e.resultado==='enviado')c.enviados++;else if(e.resultado==='existente')c.existentes++;else c.falhas++;if(c.enviados+c.existentes+c.falhas>=c.total)c.fim=true;}}}
  if(e.mensagem){p.eventos.push({conta:e.conta||p.conta,texto:e.mensagem,tipo:e.resultado||(e.identidade==='erro'?'erro':'info')});p.eventos=p.eventos.slice(-60);}
  if(e.status)p.status=e.status;return p;
}
const duracao=s=>{s=Math.max(0,Math.round(s));const m=Math.floor(s/60);return m>=60?Math.floor(m/60)+'h '+m%60+'min':m?m+'min '+String(s%60).padStart(2,'0')+'s':s+'s';};
// Tempo restante estimado pela velocidade média até aqui (só depois de alguns posts, para não chutar).
export function estimativa(p,agora=Date.now()){
  const gasto=(agora-(p.inicio??agora))/1000;if(p.status!=='ativo'||p.concluidos<2||p.fase==='identidade')return {gasto,restante:null};
  return {gasto,restante:Math.max(0,p.total-p.concluidos)*(gasto/p.concluidos)};
}
const ID={pendente:['Na fila','espera'],ativa:['Aplicando…','atencao'],ok:['Aplicadas','ok'],erro:['Falhou','ruim'],pulada:['Não solicitada','neutro']};
function passoPosts(c){
  const feitos=c.enviados+c.existentes+c.falhas,pct=c.total?Math.round(feitos/c.total*100):0;
  const tom=c.falhas?'ruim':c.fim?'ok':feitos?'atencao':'espera';
  return `<div class="cc-passo ${tom}"><div class="cc-barra"><i style="width:${pct}%"></i></div><small>${feitos}/${c.total} posts${c.falhas?` · ${c.falhas} com falha`:''}${c.existentes?` · ${c.existentes} já existiam`:''}</small></div>`;
}
export function vProgressoClonagem(p,agora=Date.now()){
  if(!p)return '<div data-clone-progress></div>';
  const falta=Math.max(0,p.total-p.concluidos),pct=p.total?Math.round(p.concluidos/p.total*100):0,est=estimativa(p,agora);
  const contas=Object.values(p.contas||{});
  const fase=p.fase==='identidade'?'Etapa 1 de 2 · foto de perfil e bio':p.fase==='posts'?'Etapa 2 de 2 · publicando os posts':'Preparando';
  const tabela=contas.length?`<div class="cc-tabela" role="table" aria-label="Situação por conta"><div class="cc-cab" role="row"><span>Conta</span><span>1 · Foto e bio</span><span>2 · Posts</span></div>${contas.map(c=>{const [rot,tom]=ID[c.identidade]||ID.pulada;return `<div class="cc-linha ${c.falhas?'ruim':c.fim?'ok':''}" role="row"><b>@${esc(c.usuario)}</b><span class="cc-chip ${tom}" title="${esc(c.identidadeNota)}">${rot}</span>${passoPosts(c)}</div>`;}).join('')}</div>`:'';
  return `<section data-clone-progress class="clone-progress central-clonagem" role="status" aria-live="polite"><header><div><span class="rotulo">CENTRAL DA CLONAGEM</span><small class="cc-fase">${fase}</small></div><b>${p.status==='ativo'?'Em andamento':p.status==='concluido'?'Clonagem encerrada':'Clonagem interrompida'}</b></header><div class="clone-progress-counts"><div><b>${p.enviados}</b><span>Enviados / agendados</span></div><div><b>${falta}</b><span>Faltam</span></div><div><b>${p.falhas}</b><span>Com falha</span></div><div><b>${p.existentes}</b><span>Já existentes</span></div></div><progress max="100" value="${pct}"></progress><p class="cc-tempo">${pct}% · tempo ${duracao(est.gasto)}${est.restante!==null?` · faltam cerca de ${duracao(est.restante)}`:''}</p>${tabela}<p>${p.conta?`<strong>@${esc(p.conta)}</strong> · `:''}${esc(p.etapa)}</p>${p.midias?`<small>Mídia ${p.midia} de ${p.midias}${p.percentual?' · '+p.percentual+'%':''}</small>`:''}<small>${p.concluidos} de ${p.total} postagens processadas. O resultado final da publicação aparece em Posts.</small>${p.eventos.length?`<details ${p.status==='ativo'?'':'open'}><summary>Ver eventos e falhas (${p.eventos.length})</summary><ol>${p.eventos.slice(-15).map(e=>`<li>${e.conta?'@'+esc(e.conta)+' · ':''}${esc(e.texto)}</li>`).join('')}</ol></details>`:''}</section>`;
}
