const MESES=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const ico=(nome)=>nome==='calendario'?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 3v4m10-4v4M3 11h18"/></svg>':`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="${nome==='prev'?'m14 6-6 6 6 6':'m10 6 6 6-6 6'}"/></svg>`;
export const hojeBrasilia=(agora=Date.now())=>new Date(agora-3*3600000).toISOString().slice(0,10);
export function diasCalendario(ano,mes){const primeiro=new Date(Date.UTC(ano,mes,1)),inicio=new Date(primeiro);inicio.setUTCDate(1-primeiro.getUTCDay());return Array.from({length:42},(_,i)=>{const d=new Date(inicio);d.setUTCDate(d.getUTCDate()+i);return{iso:d.toISOString().slice(0,10),dia:d.getUTCDate(),mes:d.getUTCMonth(),ano:d.getUTCFullYear()};});}
const formato=iso=>{const [y,m,d]=iso.split('-');return `${d} ${MESES[Number(m)-1].slice(0,3).toLowerCase()} ${y}`;};
const lerPeriodo=periodo=>{const m=String(periodo).match(/^(\d{4}-\d{2}-\d{2})(?:\.\.(\d{4}-\d{2}-\d{2}))?$/);return m?{inicio:m[1],fim:m[2]||null}:null;};
export const valorPeriodo=({inicio,fim})=>fim?inicio+'..'+fim:inicio;
const intervalo=({inicio,fim})=>!fim?formato(inicio):(inicio.slice(0,4)===fim.slice(0,4)?formato(inicio).slice(0,-5):formato(inicio))+' – '+formato(fim);
// 1º toque marca o início, 2º fecha o período (em qualquer ordem), 3º recomeça. Máximo de 366 dias, como no servidor.
export function proximaSelecao(s,dia){
 if(!s.aguardando||Math.abs(Date.parse(dia)-Date.parse(s.inicio))>365*86400000)return{inicio:dia,fim:null,aguardando:true};
 if(dia===s.inicio)return{inicio:dia,fim:null,aguardando:false};
 const [inicio,fim]=[s.inicio,dia].sort();return{inicio,fim,aguardando:false};
}
export function vPeriodoPriv(periodo){
 const especial=lerPeriodo(periodo);
 return `<div class="pv-filtros"><span class="pv-filtros-label">VISUALIZAR PERÍODO</span><div class="pv-filtros-linha"><div class="pv-seg pv-seg-v2" role="group" aria-label="Período">${[[1,'24 horas'],['ontem','Ontem'],[7,'7 dias'],[30,'30 dias']].map(([v,n])=>`<button type="button" class="${String(periodo)===String(v)?'sel':''}" data-acao="privPeriodo" data-dias="${v}" aria-pressed="${String(periodo)===String(v)}">${n}</button>`).join('')}</div><button type="button" class="pv-data-botao ${especial?'sel':''}" data-period-open popovertarget="privCalendario" aria-label="Escolher data ou período">${ico('calendario')}<span>${especial?intervalo(especial):'Escolher data'}</span><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m4 6 4 4 4-4"/></svg></button><button class="pv-refresh" data-acao="privAtualizar" aria-label="Atualizar indicadores" title="Atualizar indicadores"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 8a8 8 0 1 0 .6 6M20 3v5h-5"/></svg></button></div><div id="privCalendario" class="pv-datepicker" popover aria-label="Selecionar período" role="dialog"><div class="pv-datepicker-conteudo"></div></div></div>`;
}
export function iniciarPeriodoPriv(root,periodo,onSelect){
 const pop=root?.querySelector('#privCalendario'),open=root?.querySelector('[data-period-open]');if(!pop||!open)return ()=>{};
 const doc=pop.ownerDocument,win=doc.defaultView,abort=new AbortController(),signal=abort.signal;
 const hoje=hojeBrasilia();let sel={inicio:hoje,fim:null,...lerPeriodo(periodo),aguardando:false},foco=sel.fim||sel.inicio;
 let ano=Number(foco.slice(0,4)),mes=Number(foco.slice(5,7))-1,modo='dias';
 const classe=iso=>{const fim=sel.fim||sel.inicio;return iso===sel.inicio||iso===fim?'escolhido ':iso>sel.inicio&&iso<fim?'entre ':'';},marcado=iso=>classe(iso)!=='';
 const body=pop.querySelector('.pv-datepicker-conteudo');
 function pintar(){
  const maxMes=hoje.slice(0,7),proximo=new Date(Date.UTC(ano,mes+1,1)).toISOString().slice(0,7);
  body.innerHTML=`<div class="pv-datepicker-topo"><span>ESCOLHA O PERÍODO</span><button type="button" data-cal-close aria-label="Fechar calendário">×</button></div><div class="pv-datepicker-mes"><button type="button" data-cal-prev aria-label="${modo==='dias'?'Mês':'Ano'} anterior">${ico('prev')}</button><button type="button" data-cal-modo aria-label="${modo==='dias'?'Escolher mês e ano':'Voltar aos dias'}">${modo==='dias'?MESES[mes]+' <span>'+ano+'</span>':ano+' <span>Escolher mês</span>'}</button><button type="button" data-cal-next aria-label="${modo==='dias'?'Próximo mês':'Próximo ano'}" ${(modo==='dias'?proximo>maxMes:ano>=Number(hoje.slice(0,4)))?'disabled':''}>${ico('next')}</button></div>${modo==='dias'?`<div class="pv-datepicker-semana" aria-hidden="true">${['D','S','T','Q','Q','S','S'].map(n=>`<span>${n}</span>`).join('')}</div><div class="pv-datepicker-dias" role="group" aria-label="Dias de ${MESES[mes]} de ${ano}">${diasCalendario(ano,mes).map(d=>`<button type="button" data-cal-dia="${d.iso}" class="${d.mes!==mes?'outro ':''}${classe(d.iso)}${d.iso===hoje?'hoje':''}" aria-label="${d.dia} de ${MESES[d.mes]} de ${d.ano}" aria-pressed="${marcado(d.iso)}" ${d.iso>hoje?'disabled':''} ${d.iso===hoje?'aria-current="date"':''} tabindex="${d.iso===foco?'0':'-1'}">${d.dia}</button>`).join('')}</div>`:`<div class="pv-datepicker-meses">${MESES.map((m,i)=>`<button type="button" data-cal-mes="${i}" class="${i===mes?'escolhido':''}" ${ano===Number(hoje.slice(0,4))&&i>Number(hoje.slice(5,7))-1?'disabled':''}>${m.slice(0,3)}</button>`).join('')}</div>`}<div class="pv-datepicker-escolha"><span>${sel.aguardando?'Toque no último dia':sel.fim?'Período':'Data'}</span><b aria-live="polite">${intervalo(sel)}</b></div><div class="pv-datepicker-rodape"><button type="button" data-cal-hoje>Hoje</button><button type="button" data-cal-aplicar>Aplicar filtro ${ico('next')}</button></div>`;
 }
 function posicionar(){const r=open.getBoundingClientRect(),w=Math.min(272,win.innerWidth-24),h=Math.min(pop.offsetHeight||350,win.innerHeight-24);pop.style.width=w+'px';pop.style.left=Math.max(12,Math.min(win.innerWidth-w-12,r.right-w))+'px';pop.style.top=Math.max(12,Math.min(win.innerHeight-h-12,r.bottom+10))+'px';}
 pop.addEventListener('toggle',e=>{if(e.newState==='open'){pintar();posicionar();pop.querySelector('[data-cal-dia][tabindex="0"]')?.focus({preventScroll:true});}},{signal});
 pop.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.hasAttribute('data-cal-close')){pop.hidePopover();open.focus();return;}
  if(b.hasAttribute('data-cal-aplicar')){pop.hidePopover();onSelect(valorPeriodo(sel));return;}
  if(b.hasAttribute('data-cal-prev')||b.hasAttribute('data-cal-next')){const delta=b.hasAttribute('data-cal-prev')?-1:1;if(modo==='meses')ano+=delta;else{const d=new Date(Date.UTC(ano,mes+delta,1));ano=d.getUTCFullYear();mes=d.getUTCMonth();}pintar();pop.querySelector(b.hasAttribute('data-cal-prev')?'[data-cal-prev]':'[data-cal-next]')?.focus();}
  else if(b.hasAttribute('data-cal-modo')){modo=modo==='dias'?'meses':'dias';pintar();}
  else if(b.dataset.calMes!==undefined){mes=Number(b.dataset.calMes);modo='dias';pintar();}
  else if(b.hasAttribute('data-cal-hoje')||b.dataset.calDia){foco=b.dataset.calDia||hoje;sel=b.dataset.calDia?proximaSelecao(sel,foco):{inicio:hoje,fim:null,aguardando:false};ano=Number(foco.slice(0,4));mes=Number(foco.slice(5,7))-1;modo='dias';pintar();pop.querySelector(`[data-cal-dia="${foco}"]`)?.focus();}
  posicionar();
 },{signal});
 pop.addEventListener('keydown',e=>{const b=e.target.closest('[data-cal-dia]');if(!b)return;const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];if(delta===undefined)return;e.preventDefault();const d=new Date(b.dataset.calDia+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+delta);const iso=d.toISOString().slice(0,10);if(iso>hoje)return;ano=d.getUTCFullYear();mes=d.getUTCMonth();foco=iso;pintar();pop.querySelector(`[data-cal-dia="${iso}"]`)?.focus();},{signal});
 const mover=()=>{if(pop.matches(':popover-open'))posicionar();};win.addEventListener('resize',mover,{signal});win.addEventListener('scroll',mover,{signal,capture:true});pintar();
 return ()=>abort.abort();
}
