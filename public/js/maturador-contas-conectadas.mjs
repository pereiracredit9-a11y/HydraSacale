import {canonicoEmail,provedorEmail,usuarioAutomatico,MAX_CONTAS} from './maturador-lote.mjs';

export function adicionarContaConectada(config,conta){
  const email=String(conta?.email||'').trim().toLowerCase();
  if(!['gmail','outlook'].includes(provedorEmail(email)))throw Error('Escolha um Gmail ou Outlook identificado pela extensão.');
  const anteriores=(config.contas||[]).map((c,i)=>({c,i})).filter(({c})=>c.email||c.username);
  if(anteriores.some(({c})=>canonicoEmail(c.email)===canonicoEmail(email)))throw Error('Este e-mail já está na lista.');
  if(anteriores.length>=MAX_CONTAS)throw Error('A lista aceita até '+MAX_CONTAS+' contas por vez.');
  const nova={email,username:usuarioAutomatico(email,new Set(anteriores.map(({c})=>c.username))),pulaLogin:true};
  config.contas=[...anteriores.map(({c})=>c),nova];config.modo='nova';
  return anteriores.map(({i})=>i);
}

export function vContasConectadas(a,esc){
  const contas=a.contasConectadas||[],lista=a.config.contas||[];
  return `<section class="mat-bulk mat-full" aria-label="Usar minhas contas"><div class="mat-bulk-head"><div><b>Usar minhas contas</b><small>Escolha um Gmail ou Outlook conectado neste Chrome. O código de confirmação será lido nessa caixa, sem comprar e-mail nem informar a senha dela.</small></div><button type="button" class="btn sm" data-mat-auto="identificar-emails" ${a.busy?'disabled':''}>${contas.length?'Atualizar contas':'Identificar Gmail / Outlook'}</button></div><p class="mat-ig-hint">Abra suas caixas de entrada em abas deste perfil do Chrome e permita o acesso no ícone da extensão.</p>${a.notaContasConectadas?`<p class="mat-ig-hint" role="status">${esc(a.notaContasConectadas)}</p>`:''}${contas.length?`<div class="mat-ig-tabs">${contas.map((c,i)=>{const usada=lista.some(x=>x.email&&canonicoEmail(x.email)===canonicoEmail(c.email));return `<button type="button" class="mat-ig-tab ${usada?'selected':''}" data-mat-auto="usar-email-conectado" data-i="${i}" ${usada?'disabled':''}><div><b>${esc(c.email)}</b><small>${c.provedor==='gmail'?'Gmail':'Outlook'} · ${usada?'Na lista':'Usar esta conta'}</small></div></button>`;}).join('')}</div>`:''}</section>`;
}
