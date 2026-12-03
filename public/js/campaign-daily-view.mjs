const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function vLimitesDiarios(c,relatorio,contas=[],ocupado=false){
 if(!['agendada','parcial'].includes(c.status))return '';
 if(!relatorio)return '<p class="dash-daily-note" role="status">Conferindo o limite diário das contas…</p>';
 if(relatorio.erro)return '<p class="dash-daily-note" role="status">Não foi possível conferir o limite diário: '+esc(relatorio.erro)+'</p>';
 return '<div class="dash-daily-list">'+(relatorio.contas||[]).map(r=>{
  const conta=contas.find(a=>a.integracao+'/'+a.conta===r.destino),usuario=conta?.usuario||r.destino.split('/').pop();
  if(!r.atingido&&!r.pendente){if(r.erro)return '<p class="dash-daily-note">@'+esc(usuario)+': '+esc(r.erro)+'</p>';if(r.retomaEm&&Date.parse(r.retomaEm)>Date.now())return '<p class="dash-daily-note">@'+esc(usuario)+' · Retomada programada para '+esc(r.retomaEm.slice(8,10)+'/'+r.retomaEm.slice(5,7)+' às '+r.retomaEm.slice(11))+' ('+esc(r.fuso)+')</p>';return '';}
  const marco=r.pendente?r.decisao:{dia:r.dia,marco:r.marco};
  const botao=(modo,texto,principal=false)=>'<button type="button" class="'+(principal?'primary':'secondary')+'" data-dash-diario="'+esc(c.id)+'" data-destino="'+esc(r.destino)+'" data-dia="'+esc(marco.dia)+'" data-marco="'+marco.marco+'" data-modo="'+modo+'"'+(ocupado?' disabled':'')+'>'+texto+'</button>';
  return '<section class="dash-daily-card" aria-label="Limite diário de @'+esc(usuario)+'"><div class="dash-daily-head"><span class="dash-daily-check" aria-hidden="true">✓</span><div><span class="dash-daily-account">@'+esc(usuario)+'</span><h3>'+(r.pendente?'Ajustando a próxima sequência':'Limite diário alcançado')+'</h3></div><span class="dash-daily-count">'+r.limite+' / '+r.limite+'</span></div><p>'+ (r.pendente?'Sua escolha foi salva. Continue o ajuste para concluir os horários pendentes.':r.limite+' publicações do fluxo concluídas. Escolha quando começar a próxima sequência desta conta.')+'</p><div class="dash-daily-actions">'+(r.pendente?botao(r.modo,ocupado?'Ajustando horários…':'Concluir ajuste',true):botao('agora','Continuar agora',true)+botao('24h','Continuar em 24 horas'))+'</div><small>'+(r.pendente?'': 'Agora: primeiro post em cerca de 6 minutos. Em 24 horas: primeiro post daqui a um dia. Os intervalos são mantidos. Sem escolha, a agenda atual continua.')+'</small>'+(r.erro?'<p class="dash-daily-error" role="alert">'+esc(r.erro)+'</p>':'')+'</section>';
 }).join('')+'</div>';
}
export async function decidirLimiteDiario(c,decisao,api,{vigente=()=>true,progresso=()=>{},maxRodadas=100}={}){
 let r;
 for(let n=0;n<maxRodadas;n++){
  if(!vigente())throw Error('A sessão mudou. Abra a campanha para conferir o ajuste salvo.');
  r=await api('biblioteca/campanhas/'+encodeURIComponent(c.id)+'/limite-diario',{metodo:'POST',corpo:decisao});
  progresso(r);
  if(r.erro)throw Error(r.erro);
  if(!r.pendentes)return r;
 }
 throw Error('O ajuste foi salvo e ainda há horários pendentes. Toque em Concluir ajuste para terminar.');
}
