import {agruparContas,temFalha,finalizado} from './maturador-historico.mjs';
const ROTULO={concluido:['OK','ok'],'concluido-com-erros':['ALERTA','bad'],ativo:['EM ANDAMENTO','run'],aguardando:['AGUARDANDO','warn'],pausado:['PAUSADO','warn'],cancelado:['CANCELADO','mut']};
const quando=ms=>new Date(ms).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const badge=s=>{const [t,c]=ROTULO[s]||[s,'mut'];return `<span class="mat-hist-badge ${c}">${t}</span>`;};
// "Contas e histórico": one row per account with warm-up day and totals, runs expandable, report and redo actions.
export function vHistoricoInstagram(a,esc,agora=Date.now()){
  const grupos=agruparContas(a.historico||[],agora),ocupado=a.job&&!finalizado(a.job.status);
  const linhas=grupos.map(g=>{
    const falha=g.execucoes.some(temFalha)&&temFalha(g.ultima);
    return `<article class="mat-hist-conta"><div class="mat-hist-main"><span class="mat-avatar"><span class="mat-avatar-fallback">${esc(g.username.charAt(0).toUpperCase())}</span></span><div><b>@${esc(g.username)}</b><small>${g.email?esc(g.email)+' · ':''}${g.execucoes.length} execução(ões) · último uso ${quando(g.ultima.atualizadoEm)}</small></div><span class="mat-hist-dia" title="Dias desde a primeira rotina">Dia ${g.dia}</span>${badge(g.ultima.status)}<span class="mat-hist-num"><b>${g.curtidas}</b> curtidas · <b>${g.salvos}</b> salvos</span>${falha?`<button type="button" class="btn sm" data-mat-auto="hist-refazer" data-chave="${esc(g.ultima.chave)}" ${ocupado?'disabled':''}>Refazer o que falhou</button>`:''}</div>
      <details class="mat-hist-runs"><summary>Execuções anteriores</summary>${g.execucoes.map(r=>`<div class="mat-hist-run">${badge(r.status)}<span>${quando(r.atualizadoEm)}</span><small>${r.etapas.filter(e=>e.status==='concluido').length}/${r.etapas.length} etapas · ${r.curtidas} curtidas · ${r.salvos} salvos</small><button type="button" class="btn sm" data-mat-auto="hist-relatorio" data-chave="${esc(r.chave)}">Relatório</button></div>`).join('')}</details></article>`;}).join('');
  return `<details class="mat-hist mat-panel" data-mat-hist ${a.histAberto?'open':''}><summary><b>Contas e histórico</b><small>${grupos.length} conta(s)</small></summary>${grupos.length?`<div class="mat-hist-lista">${linhas}</div><div class="mat-actions"><button type="button" class="btn sm" data-mat-auto="hist-limpar">Limpar histórico deste navegador</button></div>`:'<p class="mat-ig-hint">Ainda não há execuções. Cada rotina fica registrada aqui, só neste navegador e sem senhas.</p>'}</details>`;
}
