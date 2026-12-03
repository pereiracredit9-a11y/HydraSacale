// Integração Orion: conectar a chave e acompanhar vendas, robôs e cobranças (somente leitura).
const PERIODOS=[['today','Hoje'],['yesterday','Ontem'],['7d','7 dias'],['30d','30 dias'],['90d','90 dias'],['this_month','Este mês'],['last_month','Mês passado'],['total','Tudo']];
const brl=c=>(Number(c||0)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const num=n=>Number(n||0).toLocaleString('pt-BR');
const pct=n=>Number(n||0).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
const quando=iso=>iso?new Date(iso).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'—';
const STATUS_COBRANCA={paid:'Paga',pending:'Aguardando',expired:'Vencida',refunded:'Estornada',failed:'Falhou'};
const STATUS_BOT={active:'Ativo',paused:'Pausado',archived:'Arquivado'};
export const orionEstado=p=>p.orion||(p.orion={status:null,periodo:'30d',resumo:null,bots:[],cobrancas:[],carregando:false,erro:null,seq:0});
export const orionRegistros=p=>p.orion?.status?.conectada?[{id:'orion',nome:'Orion',provedor:'orion',ativa:true,conta:p.orion.status.conta}]:[];

export async function carregarOrion(p,api,{dados=false}={}){
 const o=orionEstado(p),seq=++o.seq;o.carregando=true;o.erro=null;
 try{
  o.status=await api('orion');
  if(dados&&o.status.conectada){
   const q='period='+encodeURIComponent(o.periodo);
   const [resumo,bots,cobrancas]=await Promise.all([api('orion/dados/metrics/summary?'+q),api('orion/dados/bots?per_page=50&'+q),api('orion/dados/charges?per_page=10&'+q)]);
   if(o.seq!==seq)return;
   o.resumo=resumo;o.bots=bots.data||[];o.cobrancas=cobrancas.data||[];
  }
 }catch(e){if(o.seq===seq){o.erro=e.message;if(/chave da Orion n/i.test(e.message))o.status={conectada:false};}}
 finally{if(o.seq===seq)o.carregando=false;}
}

const variacao=(atual,antes)=>{if(antes==null)return'';const a=Number(atual||0),b=Number(antes||0);if(!b)return a?'<small class="orion-var up">novo</small>':'';const d=(a-b)/b*100;return`<small class="orion-var ${d>=0?'up':'down'}">${d>=0?'▲':'▼'} ${Math.abs(d).toLocaleString('pt-BR',{maximumFractionDigits:0})}% vs. período anterior</small>`;};

function conectar(o,esc){
 const s=o.status;
 return `<section class="pagamentos-conexao cartao"><div class="hub-section-cab"><div><h2>Conecte a sua conta Orion</h2><p>A chave só permite leitura. Ela fica cifrada no servidor e nunca volta para esta tela.</p></div><span class="hub-status ${s?.conectada?'conectada':''}"><i></i>${s?.conectada?'Conectada':'Não conectada'}</span></div>
 <div class="pagamentos-onboarding"><div><b>01 · Gere a chave</b><p>No painel da Orion, abra Configurações, API e documentação, Chave de API, e toque em Gerar chave. Ela aparece uma única vez.</p></div><div><b>02 · Cole aqui</b><p>Cole a chave completa, sem alterar o início ou o final. Ela será conferida diretamente com a Orion.</p></div><div><b>03 · Acompanhe</b><p>Vendas, robôs, leads e cobranças aparecem na aba Painel, atualizados a cada 30 segundos.</p></div></div>
 <form class="pagamentos-form" onsubmit="return false"><label class="hub-full">Chave da Orion<input id="orionChave" type="password" autocomplete="new-password" spellcheck="false" maxlength="8192" placeholder="${s?.conectada?'Cole outra chave para substituir a salva':'Cole a chave completa gerada na Orion'}"></label><button class="btn prim" data-orion="salvar">${s?.conectada?'Substituir chave':'Conectar'}</button>${s?.conectada?`<button class="btn" data-orion="desconectar">Desconectar</button>`:''}</form>
 ${s?.conectada?`<div class="pagamentos-salva"><div><span>CONTA</span><b>${esc(s.conta||'Conta Orion')}</b><small>Conectada em ${esc(quando(s.conectada_em))}</small></div></div>`:''}</section>`;
}

function kpi(t,v,extra=''){return`<article><span>${t}</span><b>${v}</b>${extra}</article>`;}
function painel(o,esc){
 if(!o.status?.conectada)return `<section class="cartao pagamentos-vazio"><h2>Conecte a Orion para ver seus números.</h2><button class="btn prim" data-orion="aba" data-aba="config">Conectar agora</button></section>`;
 const m=o.resumo?.metrics,a=o.resumo?.previous?.metrics,u=o.resumo?.users;
 const tipos=m?.sale_types;
 return `<section class="pagamentos-painel cartao"><div class="pagamentos-painel-cab"><div><span class="hub-eyebrow">ORION / ${esc(o.status.conta||'CONTA')}</span><h2>Seus robôs de venda, em um lugar.</h2><p>${o.resumo?.range?.from?`De ${esc(o.resumo.range.from)} a ${esc(o.resumo.range.to)} · `:''}Fuso ${esc(o.resumo?.range?.timezone||'America/Sao_Paulo')}. Somente leitura.</p></div><button class="btn" data-orion="atualizar">↻ Atualizar</button></div>
 <div class="pagamentos-filtros"><select id="orionPeriodo" aria-label="Período">${PERIODOS.map(([id,n])=>`<option value="${id}" ${o.periodo===id?'selected':''}>${n}</option>`).join('')}</select></div>
 ${o.carregando&&!m?'<p class="pagamentos-atualizando" role="status">Buscando na Orion…</p>':''}
 ${m?`<div class="pagamentos-metricas">${kpi('Faturamento aprovado',brl(m.paid_cents),variacao(m.paid_cents,a?.paid_cents))}${kpi('Vendas pagas',num(m.paid_count),variacao(m.paid_count,a?.paid_count))}${kpi('Pix gerados',num(m.pix_count)+' · '+brl(m.pix_cents),variacao(m.pix_count,a?.pix_count))}${kpi('Conversão Pix → pago',pct(m.conversion_pix_paid))}${kpi('Starts',num(m.starts),variacao(m.starts,a?.starts))}${kpi('Novos leads',num(m.new_leads),variacao(m.new_leads,a?.new_leads))}${kpi('Ticket médio',brl(m.ticket_cents))}${kpi('Estornos',num(m.chargeback_count)+' · '+brl(m.chargeback_cents))}${u?kpi('Leads na base',num(u.total)+(u.premium?` · ${num(u.premium)} Premium`:'')):''}</div>
 ${tipos?`<p class="ajuda">Origem do faturamento: fluxo principal ${brl(tipos.initial_cents)} · upsell ${brl(tipos.upsell_cents)} · downsell ${brl(tipos.downsell_cents)} · inclui ${brl(tipos.order_bump_cents)} de order bump.</p>`:''}`:''}</section>
 <section class="cartao pagamentos-conexao"><div class="hub-section-cab"><div><h2>Robôs</h2><p>Números do período escolhido.</p></div></div>${o.bots.length?`<div class="pagamentos-tabela"><table><thead><tr><th>Robô</th><th>Status</th><th>Leads</th><th>Starts</th><th>Pix</th><th>Pagos</th><th>Faturamento</th><th>Conversão</th></tr></thead><tbody>${o.bots.map(b=>`<tr><td><b>${esc(b.name)}</b>${b.username?`<small>@${esc(b.username)}</small>`:''}</td><td>${esc(STATUS_BOT[b.status]||b.status)}</td><td>${num(b.users?.total)}</td><td>${num(b.metrics?.starts)}</td><td>${num(b.metrics?.pix_count)}</td><td>${num(b.metrics?.paid_count)}</td><td>${brl(b.metrics?.paid_cents)}</td><td>${pct(b.metrics?.conversion_start_paid)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="ajuda">Nenhum robô encontrado nesta conta.</p>'}</section>
 <section class="cartao pagamentos-conexao"><div class="hub-section-cab"><div><h2>Cobranças recentes</h2><p>As 10 mais novas do período.</p></div></div>${o.cobrancas.length?`<div class="pagamentos-tabela"><table><thead><tr><th>Quando</th><th>Lead</th><th>Robô</th><th>Plano</th><th>Valor</th><th>Status</th></tr></thead><tbody>${o.cobrancas.map(c=>`<tr><td>${esc(quando(c.paid_at||c.created_at))}</td><td><b>${esc(c.lead?.name||'—')}</b>${c.lead?.username?`<small>@${esc(c.lead.username)}</small>`:''}</td><td>${esc(c.bot?.name||'—')}</td><td>${esc(c.plan_name||'—')}${c.sale_origin&&c.sale_origin!=='initial'?`<small>${esc(c.sale_origin)}</small>`:''}</td><td>${brl(c.paid_amount_cents??c.amount_cents)}</td><td><b>${esc(STATUS_COBRANCA[c.status]||c.status)}</b></td></tr>`).join('')}</tbody></table></div>`:'<p class="ajuda">Nenhuma cobrança neste período.</p>'}</section>`;
}

export function vOrion(p,esc){
 const o=orionEstado(p),aba=p.aba==='painel'?'painel':'config';
 return `<nav class="hub-tabs" aria-label="Área da integração">${[['painel','Painel'],['config','Configuração']].map(([id,n])=>`<button class="btn ${aba===id?'ativa':''}" data-orion="aba" data-aba="${id}" aria-pressed="${aba===id}">${n}</button>`).join('')}</nav>${aba==='painel'?painel(o,esc):conectar(o,esc)}`;
}

// Cliques da Orion. `refresh` recarrega o hub; `render` redesenha.
export function instalarOrion(S,{api,render,aviso,estado}){
 document.addEventListener('change',async e=>{
  if(e.target.id!=='orionPeriodo')return;const p=estado(),o=orionEstado(p);o.periodo=e.target.value;o.resumo=null;render();await carregarOrion(p,api,{dados:true});render();
 });
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-orion]');if(!b)return;const p=estado(),o=orionEstado(p),acao=b.dataset.orion;
  try{
   if(acao==='aba'){p.aba=b.dataset.aba;render();if(p.aba==='painel'&&!o.resumo){await carregarOrion(p,api,{dados:true});render();}return;}
   if(acao==='atualizar'){o.resumo=null;render();await carregarOrion(p,api,{dados:true});return render();}
   b.disabled=true;
   if(acao==='salvar'){
    const campo=document.getElementById('orionChave'),valor=campo.value.trim();if(!valor)throw Error('Cole a chave da Orion.');
    o.status=await api('orion',{metodo:'PUT',corpo:{chave:valor}});campo.value='';o.resumo=null;aviso('Orion conectada.');p.aba='painel';render();await carregarOrion(p,api,{dados:true});render();return;
   }
   if(acao==='desconectar'){
    if(!confirm('Desconectar a Orion? A chave salva será apagada.'))return;
    o.status=await api('orion',{metodo:'DELETE'});o.resumo=null;o.bots=[];o.cobrancas=[];aviso('Orion desconectada.');p.aba='config';render();
   }
  }catch(err){aviso(err.message,true);}finally{if(b.isConnected)b.disabled=false;}
 });
}
